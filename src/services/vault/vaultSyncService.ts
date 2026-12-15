import type { VaultEntityType } from "../../core/domain/patientDomain";
import { clinicalRepository } from "../../core/storage/clinicalRepository";
import { buildOutboxKey, patientEncounterStore } from "../../core/storage/patientEncounterStore";
import {
  dispatchHospitalBedsSyncedEvent,
  dispatchVaultOutboxChangedEvent,
} from "../../hooks/patientEncounterEventBus";
import { getFirebaseInstances } from "../cloud/firebaseClient";
import { db } from "../db";
import { VAULT_STATE_STORAGE_KEY } from "../lgpdConsentService";
import {
  encryptVaultRecord,
  initializeNewVaultEnvelope,
  rotateVaultPassphrase,
  unlockVaultWithPassphrase,
  unlockVaultWithRecoveryKey,
  type VaultMetaConfigDoc,
} from "./vaultCrypto";
import {
  compareVaultCursors,
  extractTimestampParts,
  getVaultEntityPrefix,
  parseStoredVaultCursor,
  persistLocalVaultOwnerUid,
  readLocalVaultOwnerUid,
  reconcilePulledVaultBlob,
  type VaultBlobDoc,
  type VaultLocalAdapter,
  type VaultPullPageResult,
  type VaultRemoteTransport,
  type VaultSyncCursor,
} from "./vaultMergeHelpers";
import { vaultSessionManager } from "./vaultSessionManager";

export type {
  VaultBlobDoc,
  VaultLocalAdapter,
  VaultPullPageResult,
  VaultRemoteTransport,
  VaultSyncCursor,
};
export { parseStoredVaultCursor };

export const MAX_VAULT_BATCH_OPS = 400;
export const MAX_VAULT_BATCH_BYTES = 4 * 1024 * 1024;
export const VAULT_CURSOR_PREFIX = "prescmed_vault_cursor_";
const VALID_BLOB_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

let inProcessSyncTail: Promise<void> = Promise.resolve();

async function runWithSyncLock<T>(fn: () => Promise<T>): Promise<T> {
  if (typeof navigator !== "undefined" && navigator.locks?.request) {
    return navigator.locks.request("prescmed-vault-sync", fn);
  }
  const prev = inProcessSyncTail;
  let release!: () => void;
  inProcessSyncTail = new Promise<void>((resolve) => {
    release = resolve;
  });
  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}

export function createFirestoreVaultTransport(): VaultRemoteTransport {
  return {
    async getMeta(uid) {
      const { db: firestore } = await getFirebaseInstances();
      if (!firestore) return null;
      const { doc, getDoc } = await import("firebase/firestore");
      const snap = await getDoc(doc(firestore, "users", uid, "vault_meta", "config"));
      return snap.exists() ? (snap.data() as VaultMetaConfigDoc) : null;
    },
    async createMetaOnce(uid, meta) {
      const { db: firestore } = await getFirebaseInstances();
      if (!firestore) throw new Error("Firestore indisponível.");
      const { doc, runTransaction, serverTimestamp } = await import("firebase/firestore");
      const ref = doc(firestore, "users", uid, "vault_meta", "config");
      await runTransaction(firestore, async (tx) => {
        const existing = await tx.get(ref);
        if (existing.exists()) {
          throw new Error(
            "Cofre já foi inicializado em outro dispositivo. Desbloqueie com sua senha.",
          );
        }
        tx.set(ref, { ...meta, updatedAt: serverTimestamp() });
      });
    },
    async updateMeta(uid, meta) {
      const { db: firestore } = await getFirebaseInstances();
      if (!firestore) throw new Error("Firestore indisponível.");
      const { doc, runTransaction, serverTimestamp } = await import("firebase/firestore");
      const ref = doc(firestore, "users", uid, "vault_meta", "config");
      await runTransaction(firestore, async (tx) => {
        const existing = await tx.get(ref);
        if (!existing.exists()) throw new Error("Metadados do Cofre E2EE não encontrados.");
        const current = existing.data() as VaultMetaConfigDoc;
        if (current.vaultOwnerUid !== uid)
          throw new Error("Cofre pertence a outro UID autenticado.");
        tx.set(ref, { ...meta, createdAt: current.createdAt, updatedAt: serverTimestamp() });
      });
    },
    async pushBlobsBatch(uid, items) {
      const { db: firestore } = await getFirebaseInstances();
      if (!firestore || items.length === 0) return;
      const { doc, serverTimestamp, writeBatch } = await import("firebase/firestore");
      const batch = writeBatch(firestore);
      for (const { blobId, blob } of items) {
        batch.set(doc(firestore, "users", uid, "vault_blobs", blobId), {
          ...blob,
          serverUpdatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    },
    async pullBlobsSince(uid, cursor, pageSize = 200, startAfterDocSnap) {
      const { db: firestore } = await getFirebaseInstances();
      if (!firestore) return { blobs: [], nextCursor: cursor, hasMore: false };
      const { collection, documentId, getDocs, limit, orderBy, query, startAfter, Timestamp } =
        await import("firebase/firestore");
      const colRef = collection(firestore, "users", uid, "vault_blobs");
      const orderConstraints = [orderBy("serverUpdatedAt", "asc"), orderBy(documentId(), "asc")];
      const q = startAfterDocSnap
        ? query(colRef, ...orderConstraints, startAfter(startAfterDocSnap), limit(pageSize))
        : cursor
          ? cursor.lastDocId
            ? query(
                colRef,
                ...orderConstraints,
                startAfter(new Timestamp(cursor.seconds, cursor.nanoseconds), cursor.lastDocId),
                limit(pageSize),
              )
            : query(
                colRef,
                ...orderConstraints,
                startAfter(new Timestamp(cursor.seconds, cursor.nanoseconds)),
                limit(pageSize),
              )
          : query(colRef, ...orderConstraints, limit(pageSize));

      const snap = await getDocs(q);
      let nextCursor: VaultSyncCursor | null = cursor;
      const blobs: Array<{ blobId: string; blob: VaultBlobDoc }> = [];
      snap.docs.forEach((d) => {
        const data = d.data() as VaultBlobDoc;
        const parts = extractTimestampParts(data.serverUpdatedAt, data.updatedAt || 0);
        const ms = parts.seconds * 1000 + Math.floor(parts.nanoseconds / 1_000_000);
        nextCursor = { seconds: parts.seconds, nanoseconds: parts.nanoseconds, lastDocId: d.id };
        blobs.push({
          blobId: d.id,
          blob: {
            ...data,
            serverUpdatedAtSeconds: parts.seconds,
            serverUpdatedAtNanoseconds: parts.nanoseconds,
            serverUpdatedAtMs: ms,
          },
        });
      });
      return {
        blobs,
        nextCursor,
        lastDocSnap: snap.docs[snap.docs.length - 1],
        hasMore: snap.docs.length === pageSize,
      };
    },
    async deleteAllVaultDocs(uid) {
      const { db: firestore } = await getFirebaseInstances();
      if (!firestore) return;
      const { collection, doc, getDocs, writeBatch } = await import("firebase/firestore");
      const snap = await getDocs(collection(firestore, "users", uid, "vault_blobs"));
      for (let i = 0; i < snap.docs.length; i += MAX_VAULT_BATCH_OPS) {
        const batch = writeBatch(firestore);
        snap.docs.slice(i, i + MAX_VAULT_BATCH_OPS).forEach((d) => {
          batch.delete(d.ref);
        });
        await batch.commit();
      }
      const batchMeta = writeBatch(firestore);
      batchMeta.delete(doc(firestore, "users", uid, "vault_meta", "config"));
      await batchMeta.commit();
    },
  };
}

export function createDexieVaultLocalAdapter(): VaultLocalAdapter {
  const cursorMap = new Map<string, VaultSyncCursor>();
  const hasIdb = () => typeof indexedDB !== "undefined";
  return {
    listOutbox: () => patientEncounterStore.listOutboxEntries(),
    putOutbox: async (e) => {
      await patientEncounterStore.enqueueOutbox(e.entityType, e.entityId, e.op, e.updatedAt);
    },
    deleteOutboxKeys: (keys) => patientEncounterStore.clearOutboxKeys(keys),
    deleteOutboxKeysIfUnchanged: async (entries) => {
      if (!hasIdb() || entries.length === 0) return;
      await db.transaction("rw", db.vaultOutbox, async () => {
        for (const item of entries) {
          const cur = await db.vaultOutbox.get(item.key);
          if (cur && cur.updatedAt <= item.updatedAt) await db.vaultOutbox.delete(item.key);
        }
      });
    },
    listAllPatients: () => (hasIdb() ? db.patients.toArray() : Promise.resolve([])),
    getPatient: (id) => patientEncounterStore.getPatientById(id),
    putPatient: async (e) => {
      await patientEncounterStore.upsertPatient(e, { fromRemoteSync: true });
    },
    deletePatient: async (id) => {
      await patientEncounterStore.deletePatient(id, { fromRemoteSync: true });
    },
    listAllEncounters: () => (hasIdb() ? db.encounters.toArray() : Promise.resolve([])),
    getEncounter: (id) => patientEncounterStore.getEncounterById(id),
    putEncounter: async (e) => {
      await patientEncounterStore.saveEncounter(e, { fromRemoteSync: true });
    },
    deleteEncounter: async (id) => {
      await patientEncounterStore.deleteEncounter(id, { fromRemoteSync: true });
    },
    listAllHospitalBeds: () => (hasIdb() ? db.hospitalBeds.toArray() : Promise.resolve([])),
    getHospitalBed: async (id) => (hasIdb() ? ((await db.hospitalBeds.get(id)) ?? null) : null),
    putHospitalBed: async (r) => {
      if (hasIdb()) await db.hospitalBeds.put(r);
    },
    deleteHospitalBed: async (id) => {
      if (hasIdb()) await db.hospitalBeds.delete(id);
    },
    getCursor(uid) {
      if (typeof localStorage !== "undefined") {
        const raw = localStorage.getItem(`${VAULT_CURSOR_PREFIX}${uid}`);
        const parsed = parseStoredVaultCursor(raw);
        if (parsed && raw && /^\d+$/.test(raw.trim())) {
          localStorage.setItem(`${VAULT_CURSOR_PREFIX}${uid}`, JSON.stringify(parsed));
        }
        return parsed;
      }
      return cursorMap.get(uid) ?? null;
    },
    setCursor(uid, cursor) {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(`${VAULT_CURSOR_PREFIX}${uid}`, JSON.stringify(cursor));
      } else {
        cursorMap.set(uid, cursor);
      }
    },
    clearCursor(uid) {
      if (typeof localStorage !== "undefined") {
        localStorage.removeItem(`${VAULT_CURSOR_PREFIX}${uid}`);
      } else {
        cursorMap.delete(uid);
      }
    },
    getVaultOwnerUid: () => readLocalVaultOwnerUid(VAULT_STATE_STORAGE_KEY),
    setVaultOwnerUid: (uid) => persistLocalVaultOwnerUid(VAULT_STATE_STORAGE_KEY, uid),
  };
}

export function createVaultSyncService(
  transport: VaultRemoteTransport = createFirestoreVaultTransport(),
  local: VaultLocalAdapter = createDexieVaultLocalAdapter(),
) {
  const assertLocalOwner = (uid: string) => {
    const pinned = local.getVaultOwnerUid
      ? local.getVaultOwnerUid()
      : readLocalVaultOwnerUid(VAULT_STATE_STORAGE_KEY);
    if (pinned && pinned !== uid) {
      vaultSessionManager.lock("manual");
      throw new Error(
        "Bloqueio de segurança: os dados locais pertencem a outra conta de Cofre E2EE (UID divergente). Encerre o plantão local antes de sincronizar outra conta.",
      );
    }
  };

  const pinLocalOwner = (uid: string) => {
    if (local.setVaultOwnerUid) local.setVaultOwnerUid(uid);
    else persistLocalVaultOwnerUid(VAULT_STATE_STORAGE_KEY, uid);
  };

  const deleteOutboxIfUnchanged = async (
    entries: ReadonlyArray<{ key: string; updatedAt: number }>,
  ) => {
    if (entries.length === 0) return;
    if (local.deleteOutboxKeysIfUnchanged) {
      await local.deleteOutboxKeysIfUnchanged(entries);
      return;
    }
    const latest = await local.listOutbox();
    const byKey = new Map(latest.map((e) => [e.key, e]));
    const safeKeys = entries
      .filter((item) => {
        const cur = byKey.get(item.key);
        return !cur || cur.updatedAt <= item.updatedAt;
      })
      .map((item) => item.key);
    if (safeKeys.length > 0) await local.deleteOutboxKeys(safeKeys);
  };

  const enqueueFullLocalBackfill = async (): Promise<number> => {
    const outboxByKey = new Map((await local.listOutbox()).map((e) => [e.key, e]));
    const [patients, encounters, beds] = await Promise.all([
      local.listAllPatients ? local.listAllPatients() : Promise.resolve([]),
      local.listAllEncounters ? local.listAllEncounters() : Promise.resolve([]),
      local.listAllHospitalBeds ? local.listAllHospitalBeds() : Promise.resolve([]),
    ]);
    let queued = 0;
    const maybeAdd = async (type: VaultEntityType, id: string, updatedAt: number) => {
      const key = buildOutboxKey(type, id);
      const cur = outboxByKey.get(key);
      if (cur && cur.updatedAt >= updatedAt) return;
      await local.putOutbox({
        key,
        entityType: type,
        entityId: id,
        op: "upsert",
        updatedAt: updatedAt || Date.now(),
      });
      queued += 1;
    };
    for (const p of patients) await maybeAdd("patient", p.id, p.updatedAt || Date.now());
    for (const e of encounters) await maybeAdd("encounter", e.id, e.updatedAt || Date.now());
    for (const b of beds) {
      if (!b.isDemoSeed) await maybeAdd("hospital_bed", b.id, b.updatedAt || Date.now());
    }
    if (queued > 0) dispatchVaultOutboxChangedEvent();
    return queued;
  };

  return {
    enqueueFullLocalBackfill,

    async checkVaultStatus(uid: string): Promise<"unconfigured" | "locked" | "unlocked"> {
      if (vaultSessionManager.getActiveKey(uid)) return "unlocked";
      const meta = await transport.getMeta(uid);
      if (!meta) {
        vaultSessionManager.setUnconfigured();
        return "unconfigured";
      }
      if (meta.vaultOwnerUid !== uid) throw new Error("Conflito de UID do Cofre E2EE na nuvem.");
      vaultSessionManager.setLockedState(uid);
      return "locked";
    },

    async setupNewVault(
      uid: string,
      passphrase: string,
    ): Promise<{ recoveryKeyFormatted: string }> {
      assertLocalOwner(uid);
      const { metaConfig, recoveryKeyFormatted, nonExtractableDek } =
        await initializeNewVaultEnvelope({ uid, passphrase });
      await transport.createMetaOnce(uid, metaConfig);
      pinLocalOwner(uid);
      await enqueueFullLocalBackfill();
      vaultSessionManager.unlockWithKey(uid, nonExtractableDek);
      return { recoveryKeyFormatted };
    },

    async unlockWithPassphrase(uid: string, passphrase: string): Promise<void> {
      assertLocalOwner(uid);
      const meta = await transport.getMeta(uid);
      if (!meta) throw new Error("Cofre E2EE não configurado neste usuário.");
      const dek = await unlockVaultWithPassphrase(meta, uid, passphrase);
      pinLocalOwner(uid);
      vaultSessionManager.unlockWithKey(uid, dek);
    },

    async unlockWithRecoveryKey(uid: string, recoveryKey: string): Promise<void> {
      assertLocalOwner(uid);
      const meta = await transport.getMeta(uid);
      if (!meta) throw new Error("Cofre E2EE não configurado neste usuário.");
      const dek = await unlockVaultWithRecoveryKey(meta, uid, recoveryKey);
      pinLocalOwner(uid);
      vaultSessionManager.unlockWithKey(uid, dek);
    },

    async resetPassphraseWithRecoveryKey(
      uid: string,
      recoveryKey: string,
      newPassphrase: string,
    ): Promise<void> {
      assertLocalOwner(uid);
      const meta = await transport.getMeta(uid);
      if (!meta) throw new Error("Cofre E2EE não configurado neste usuário.");
      if (!transport.updateMeta) throw new Error("Transporte remoto não suporta rotação de senha.");
      const { metaConfig, nonExtractableDek } = await rotateVaultPassphrase(
        meta,
        uid,
        recoveryKey,
        newPassphrase,
      );
      await transport.updateMeta(uid, metaConfig);
      pinLocalOwner(uid);
      vaultSessionManager.unlockWithKey(uid, nonExtractableDek);
    },

    async syncNow(uid: string): Promise<{ pushed: number; pulled: number; warnings: string[] }> {
      return runWithSyncLock(async () => {
        const dek = vaultSessionManager.getActiveKey(uid);
        if (!dek) throw new Error("Desbloqueie o Cofre E2EE antes de sincronizar.");
        assertLocalOwner(uid);

        const meta = await transport.getMeta(uid);
        if (!meta) throw new Error("Metadados do Cofre E2EE não encontrados.");
        if (meta.vaultOwnerUid !== uid) {
          vaultSessionManager.lock("manual");
          throw new Error("Bloqueio de segurança: cofre pertence a outro UID.");
        }
        pinLocalOwner(uid);

        vaultSessionManager.setSyncing(true);
        const warnings: string[] = [];
        let pulled = 0;
        let pushed = 0;
        let touchedHospitalBeds = false;

        try {
          const pendingDeleteByKey = new Map(
            (await local.listOutbox()).filter((e) => e.op === "delete").map((e) => [e.key, e]),
          );

          // 1. PULL-BEFORE-PUSH com cursor exato (seconds, nanoseconds, lastDocId)
          let cursor = local.getCursor(uid);
          let lastDocSnap: unknown;
          const pageSize = 200;
          while (true) {
            const page = await transport.pullBlobsSince(uid, cursor, pageSize, lastDocSnap);
            if (page.blobs.length === 0) break;

            for (const { blobId, blob } of page.blobs) {
              try {
                const outcome = await reconcilePulledVaultBlob({
                  local,
                  dek,
                  uid,
                  blobId,
                  blob,
                  pendingDeleteByKey,
                  warnings,
                });
                if (outcome.counted) pulled += 1;
                if (outcome.touchedBed) touchedHospitalBeds = true;
              } catch {
                warnings.push(`Falha ao decifrar ou reconciliar blob remoto ${blobId} (isolado).`);
              }
            }
            if (page.nextCursor && compareVaultCursors(page.nextCursor, cursor) > 0) {
              cursor = page.nextCursor;
              local.setCursor(uid, cursor);
            } else {
              break;
            }
            if (!page.hasMore || page.blobs.length < pageSize) break;
            lastDocSnap = page.lastDocSnap;
          }

          if (touchedHospitalBeds) {
            clinicalRepository.clearHospitalBedsSessionCache?.();
            dispatchHospitalBedsSyncedEvent();
          }

          // 2. PUSH Outbox (<= 400 ops e <= 4MB; preserva edições concorrentes em voo)
          const outbox = await local.listOutbox();
          let batchItems: Array<{
            blobId: string;
            blob: VaultBlobDoc;
            key: string;
            entryUpdatedAt: number;
          }> = [];
          let batchBytes = 0;

          const flushBatch = async () => {
            if (batchItems.length === 0) return;
            await transport.pushBlobsBatch(
              uid,
              batchItems.map(({ blobId, blob }) => ({ blobId, blob })),
            );
            await deleteOutboxIfUnchanged(
              batchItems.map((i) => ({ key: i.key, updatedAt: i.entryUpdatedAt })),
            );
            pushed += batchItems.length;
            batchItems = [];
            batchBytes = 0;
          };

          for (const entry of outbox) {
            const expectedPrefix = getVaultEntityPrefix(entry.entityType);
            if (!VALID_BLOB_ID_RE.test(entry.key) || !entry.key.startsWith(expectedPrefix)) {
              warnings.push(`Registro com ID inválido ignorado na outbox: ${entry.key}.`);
              continue;
            }
            let payload: unknown = null;
            if (entry.op === "delete") {
              payload = { deleted: true, entityId: entry.entityId };
            } else if (entry.entityType === "patient") {
              payload = await local.getPatient(entry.entityId);
            } else if (entry.entityType === "encounter") {
              payload = await local.getEncounter(entry.entityId);
            } else if (entry.entityType === "hospital_bed") {
              payload = await local.getHospitalBed(entry.entityId);
            }
            if (entry.op === "upsert" && !payload) {
              await deleteOutboxIfUnchanged([{ key: entry.key, updatedAt: entry.updatedAt }]);
              continue;
            }
            try {
              const { iv, ct } = await encryptVaultRecord({
                dek,
                uid,
                entityType: entry.entityType,
                entityId: entry.entityId,
                schemaVersion: 1,
                payload,
              });
              if (ct.length > 900_000) {
                warnings.push(
                  `Registro ${entry.key} excede limite criptografado de 900 KB e foi isolado.`,
                );
                continue;
              }
              const blob: VaultBlobDoc = {
                v: 1,
                entityType: entry.entityType,
                iv,
                ct,
                deleted: entry.op === "delete",
                schemaVersion: 1,
                updatedAt: entry.updatedAt,
              };
              const approxBytes = iv.length + ct.length + 128;
              if (
                batchItems.length >= MAX_VAULT_BATCH_OPS ||
                (batchItems.length > 0 && batchBytes + approxBytes > MAX_VAULT_BATCH_BYTES)
              ) {
                await flushBatch();
              }
              batchItems.push({
                blobId: entry.key,
                blob,
                key: entry.key,
                entryUpdatedAt: entry.updatedAt,
              });
              batchBytes += approxBytes;
            } catch {
              warnings.push(`Falha ao cifrar registro ${entry.key} (isolado).`);
            }
          }
          await flushBatch();

          vaultSessionManager.markSynced(Date.now());
          return { pushed, pulled, warnings };
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Erro na sincronização E2EE.";
          vaultSessionManager.setError(msg);
          throw err;
        }
      });
    },

    async deleteCloudVault(uid: string): Promise<void> {
      await runWithSyncLock(async () => {
        await transport.deleteAllVaultDocs(uid);
        local.clearCursor(uid);
        vaultSessionManager.setUnconfigured();
      });
    },
  };
}

export const vaultSyncService = createVaultSyncService();
