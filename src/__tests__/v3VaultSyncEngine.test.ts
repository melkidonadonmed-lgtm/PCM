import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  ClinicalEncounterEntity,
  HospitalBedPatientRecord,
} from "../core/domain/clinicalEntities";
import type {
  PatientEntity,
  VaultEntityType,
  VaultOutboxEntry,
} from "../core/domain/patientDomain";
import { HOSPITAL_BEDS_SYNCED_EVENT } from "../hooks/patientEncounterEventBus";
import {
  decryptVaultRecord,
  encryptVaultRecord,
  initializeNewVaultEnvelope,
  VAULT_PBKDF2_ITERATIONS,
} from "../services/vault/vaultCrypto";
import { compareVaultCursors } from "../services/vault/vaultMergeHelpers";
import { vaultSessionManager } from "../services/vault/vaultSessionManager";
import {
  createVaultSyncService,
  MAX_VAULT_BATCH_OPS,
  type VaultBlobDoc,
  type VaultLocalAdapter,
  type VaultRemoteTransport,
  type VaultSyncCursor,
} from "../services/vault/vaultSyncService";
import { createEmptyHospitalBedRecord } from "../utils/hospital/hospitalMultimodalIngestor";

const DOC_STUB = {
  name: "Dr. A",
  crm: "1",
  crmState: "SP",
  specialty: "",
  clinicName: "",
  address: "",
  cityState: "",
  phone: "",
  email: "",
  showSignature: true,
};

function makePatient(id: string, overrides: Partial<PatientEntity> = {}): PatientEntity {
  return {
    id,
    name: `Paciente ${id}`,
    normalizedName: `paciente ${id}`,
    gender: "other",
    weightKg: 70,
    allergies: [],
    primaryClinicId: "ctx-ubs",
    clinicIds: ["ctx-ubs"],
    schemaVersion: 1,
    createdAt: 1000,
    updatedAt: 1000,
    ...overrides,
  };
}

function makeEncounter(
  id: string,
  overrides: Partial<ClinicalEncounterEntity> = {},
): ClinicalEncounterEntity {
  return {
    id,
    module: "prescription",
    patient: { id: "pat-or", name: "Ana", weightKg: 60, gender: "female", allergies: [] },
    patientId: "pat-or",
    doctor: DOC_STUB,
    startedAt: 1000,
    updatedAt: 2000,
    finalizedAt: 2000,
    status: "finalized",
    prescriptionItems: [],
    selectedExams: [],
    ...overrides,
  };
}

async function makeEncryptedBlob(
  dek: CryptoKey,
  uid: string,
  entityType: VaultEntityType,
  entityId: string,
  payload: unknown,
  opts: { deleted?: boolean; updatedAt?: number; sec: number; ns: number },
): Promise<VaultBlobDoc> {
  const ct = await encryptVaultRecord({
    dek,
    uid,
    entityType,
    entityId,
    schemaVersion: 1,
    payload,
  });
  return {
    v: 1,
    entityType,
    iv: ct.iv,
    ct: ct.ct,
    deleted: Boolean(opts.deleted),
    schemaVersion: 1,
    updatedAt: opts.updatedAt ?? 1000,
    serverUpdatedAtSeconds: opts.sec,
    serverUpdatedAtNanoseconds: opts.ns,
  };
}

function buildMemoryVaultHarness(opts?: {
  onBeforePushBatch?: (
    items: Array<{ blobId: string; blob: VaultBlobDoc }>,
  ) => Promise<void> | void;
}) {
  let remoteMeta: Awaited<ReturnType<VaultRemoteTransport["getMeta"]>> = null;
  const remoteBlobs = new Map<string, VaultBlobDoc>();
  const pushedBatches: number[] = [];
  const callOrder: string[] = [];
  let serverTickSec = 1_750_000_000;

  const transport: VaultRemoteTransport = {
    getMeta: async () => remoteMeta,
    createMetaOnce: async (_uid, meta) => {
      if (remoteMeta) throw new Error("Already exists");
      remoteMeta = meta;
    },
    updateMeta: async (_uid, meta) => {
      if (!remoteMeta) throw new Error("Meta missing");
      remoteMeta = meta;
    },
    pushBlobsBatch: async (_uid, items) => {
      callOrder.push("push");
      if (opts?.onBeforePushBatch) await opts.onBeforePushBatch(items);
      pushedBatches.push(items.length);
      serverTickSec += 1;
      items.forEach(({ blobId, blob }, idx) => {
        remoteBlobs.set(blobId, {
          ...blob,
          serverUpdatedAtSeconds: serverTickSec,
          serverUpdatedAtNanoseconds: idx * 1000,
          serverUpdatedAtMs: serverTickSec * 1000,
        });
      });
    },
    pullBlobsSince: async (_uid, cursor, pageSize = 200) => {
      callOrder.push("pull");
      const all = Array.from(remoteBlobs.entries())
        .map(([blobId, blob]) => ({
          blobId,
          blob,
          cur: {
            seconds: blob.serverUpdatedAtSeconds ?? 0,
            nanoseconds: blob.serverUpdatedAtNanoseconds ?? 0,
            lastDocId: blobId,
          },
        }))
        .sort((a, b) => compareVaultCursors(a.cur, b.cur));
      const filtered = cursor ? all.filter((r) => compareVaultCursors(r.cur, cursor) > 0) : all;
      const slice = filtered.slice(0, pageSize);
      return {
        blobs: slice.map(({ blobId, blob }) => ({ blobId, blob })),
        nextCursor: slice[slice.length - 1]?.cur ?? cursor,
        hasMore: slice.length === pageSize,
      };
    },
    deleteAllVaultDocs: async () => {
      remoteBlobs.clear();
      remoteMeta = null;
    },
  };

  const outbox = new Map<string, VaultOutboxEntry>();
  const patients = new Map<string, PatientEntity>();
  const encounters = new Map<string, ClinicalEncounterEntity>();
  const beds = new Map<string, HospitalBedPatientRecord>();
  const cursors = new Map<string, VaultSyncCursor>();
  let pinnedOwnerUid: string | null = null;

  const local: VaultLocalAdapter = {
    listOutbox: async () => Array.from(outbox.values()).sort((a, b) => a.updatedAt - b.updatedAt),
    putOutbox: async (e) => {
      outbox.set(e.key, e);
    },
    deleteOutboxKeys: async (keys) => {
      for (const k of keys) outbox.delete(k);
    },
    listAllPatients: async () => Array.from(patients.values()),
    getPatient: async (id) => patients.get(id) ?? null,
    putPatient: async (p) => {
      patients.set(p.id, p);
    },
    deletePatient: async (id) => {
      patients.delete(id);
    },
    listAllEncounters: async () => Array.from(encounters.values()),
    getEncounter: async (id) => encounters.get(id) ?? null,
    putEncounter: async (e) => {
      encounters.set(e.id, e);
    },
    deleteEncounter: async (id) => {
      encounters.delete(id);
    },
    listAllHospitalBeds: async () => Array.from(beds.values()),
    getHospitalBed: async (id) => beds.get(id) ?? null,
    putHospitalBed: async (b) => {
      beds.set(b.id, b);
    },
    deleteHospitalBed: async (id) => {
      beds.delete(id);
    },
    getCursor: (uid) => cursors.get(uid) ?? null,
    setCursor: (uid, c) => {
      cursors.set(uid, c);
    },
    clearCursor: (uid) => {
      cursors.delete(uid);
    },
    getVaultOwnerUid: () => pinnedOwnerUid,
    setVaultOwnerUid: (uid) => {
      pinnedOwnerUid = uid;
    },
  };

  return {
    syncService: createVaultSyncService(transport, local),
    state: {
      setMeta: (m: typeof remoteMeta) => {
        remoteMeta = m;
      },
      getMeta: () => remoteMeta,
      setPinnedOwnerUid: (uid: string | null) => {
        pinnedOwnerUid = uid;
      },
      callOrder,
      remoteBlobs,
      pushedBatches,
      outbox,
      patients,
      encounters,
      beds,
      cursors,
    },
  };
}

describe("PresCMed v3 Wave 4+B — Vault Sync Engine (Pull-Before-Push, Exact Cursor, Pinning, Auth Tombstone)", () => {
  beforeEach(() => {
    vaultSessionManager.setUnconfigured();
  });

  it("executa Pull antes de Push, converge OR-Set e conflito finalized em lotes <= 400 e zera push na 2ª rodada", async () => {
    const h = buildMemoryVaultHarness();
    const uid = "uid-sync-1";
    const env = await initializeNewVaultEnvelope({
      uid,
      passphrase: "SyncPass@2026!",
      iterations: 5000,
    });
    h.state.setMeta(env.metaConfig);
    vaultSessionManager.unlockWithKey(uid, env.nonExtractableDek);

    for (let i = 0; i < MAX_VAULT_BATCH_OPS + 5; i += 1) {
      const id = `pat-batch-${i}`;
      h.state.patients.set(id, makePatient(id, { createdAt: 1000 + i, updatedAt: 1000 + i }));
      h.state.outbox.set(`pat_${id}`, {
        key: `pat_${id}`,
        entityType: "patient",
        entityId: id,
        op: "upsert",
        updatedAt: 1000 + i,
      });
    }

    h.state.encounters.set("enc-imm-1", makeEncounter("enc-imm-1"));
    const remoteEnc = makeEncounter("enc-imm-1", {
      updatedAt: 3000,
      finalizedAt: 3000,
      prescriptionItems: [
        {
          id: "rx-r",
          name: "Losartana 50 mg",
          presentation: "Comp",
          route: "Oral",
          quantity: "30",
          doseCalculatedText: "50 mg",
          frequencyText: "1x/d",
          scheduleInterval: "24/24h",
          scheduleTimes: [],
          instructions: "1x ao dia",
          isContinuous: true,
        },
      ],
    });
    h.state.remoteBlobs.set(
      "enc_enc-imm-1",
      await makeEncryptedBlob(env.nonExtractableDek, uid, "encounter", "enc-imm-1", remoteEnc, {
        updatedAt: 3000,
        sec: 1_749_999_000,
        ns: 100,
      }),
    );

    h.state.patients.set(
      "pat-or",
      makePatient("pat-or", {
        name: "Ana",
        normalizedName: "ana",
        gender: "female",
        weightKg: 60,
        allergyTombstones: { dipirona: 2500 },
        updatedAt: 2500,
      }),
    );
    const remotePat = makePatient("pat-or", {
      name: "Ana",
      normalizedName: "ana",
      gender: "female",
      weightKg: 60,
      allergies: ["Dipirona", "Amoxicilina"],
      clinicIds: ["ctx-priv"],
      updatedAt: 2000,
    });
    h.state.remoteBlobs.set(
      "pat_pat-or",
      await makeEncryptedBlob(env.nonExtractableDek, uid, "patient", "pat-or", remotePat, {
        updatedAt: 2000,
        sec: 1_749_999_000,
        ns: 200,
      }),
    );

    const result = await h.syncService.syncNow(uid);
    expect(h.state.callOrder[0]).toBe("pull");
    expect(result.pushed).toBe(408);
    expect(h.state.pushedBatches).toEqual([400, 8]);
    expect(h.state.outbox.size).toBe(0);

    const mergedPat = h.state.patients.get("pat-or");
    expect(mergedPat?.allergies).toEqual(["Amoxicilina"]);
    expect([...(mergedPat?.clinicIds ?? [])].sort()).toEqual(["ctx-priv", "ctx-ubs"]);
    expect(h.state.encounters.get("enc-imm-1")?.prescriptionItems.length).toBe(0);
    expect(h.state.encounters.get("enc-imm-1__conflict_3000")?.conflictOfId).toBe("enc-imm-1");
    expect(h.state.remoteBlobs.has("enc_enc-imm-1__conflict_3000")).toBe(true);

    expect((await h.syncService.syncNow(uid)).pushed).toBe(0);

    await h.syncService.deleteCloudVault(uid);
    expect(h.state.remoteBlobs.size).toBe(0);
    expect(vaultSessionManager.getSnapshot().status).toBe("unconfigured");
  });

  it("pagina exatamente 405 blobs com MESMO serverTimestamp sem truncar e sem re-pull infinito (P0-10)", async () => {
    const h = buildMemoryVaultHarness();
    const uid = "uid-page-1";
    const env = await initializeNewVaultEnvelope({
      uid,
      passphrase: "PagePass@2026!",
      iterations: 5000,
    });
    h.state.setMeta(env.metaConfig);
    vaultSessionManager.unlockWithKey(uid, env.nonExtractableDek);

    for (let i = 0; i < 405; i += 1) {
      const id = `p-${String(i).padStart(4, "0")}`;
      h.state.remoteBlobs.set(
        `pat_${id}`,
        await makeEncryptedBlob(env.nonExtractableDek, uid, "patient", id, makePatient(id), {
          sec: 1_750_100_000,
          ns: 123_456_789,
        }),
      );
    }

    const first = await h.syncService.syncNow(uid);
    expect(first.pulled).toBe(405);
    expect(h.state.patients.size).toBe(405);
    expect(h.state.cursors.get(uid)).toEqual({
      seconds: 1_750_100_000,
      nanoseconds: 123_456_789,
      lastDocId: "pat_p-0404",
    });
    expect((await h.syncService.syncNow(uid)).pulled).toBe(0);
  });

  it("preserva edição local concorrente na outbox durante o voo de rede do flushBatch (P0-09)", async () => {
    let edited = false;
    const h = buildMemoryVaultHarness({
      onBeforePushBatch: () => {
        if (!edited) {
          edited = true;
          h.state.outbox.set("pat_p-race", {
            key: "pat_p-race",
            entityType: "patient",
            entityId: "p-race",
            op: "upsert",
            updatedAt: 9999,
          });
        }
      },
    });
    const uid = "uid-race-1";
    const env = await initializeNewVaultEnvelope({
      uid,
      passphrase: "RacePass@2026!",
      iterations: 5000,
    });
    h.state.setMeta(env.metaConfig);
    vaultSessionManager.unlockWithKey(uid, env.nonExtractableDek);
    h.state.patients.set("p-race", makePatient("p-race", { updatedAt: 2000 }));
    h.state.outbox.set("pat_p-race", {
      key: "pat_p-race",
      entityType: "patient",
      entityId: "p-race",
      op: "upsert",
      updatedAt: 2000,
    });

    await h.syncService.syncNow(uid);
    expect(h.state.outbox.get("pat_p-race")?.updatedAt).toBe(9999);
  });

  it("bloqueia UID cruzado remoto/local, valida tombstones autenticados, protege finalized e isola poison-pill", async () => {
    const h = buildMemoryVaultHarness();
    const uid = "uid-a";
    const env = await initializeNewVaultEnvelope({
      uid,
      passphrase: "Pass@Strong2026",
      iterations: 5000,
    });
    h.state.setMeta({ ...env.metaConfig, vaultOwnerUid: "uid-outro-medico" });
    vaultSessionManager.unlockWithKey(uid, env.nonExtractableDek);
    await expect(h.syncService.syncNow(uid)).rejects.toThrow(/outro UID/);
    expect(vaultSessionManager.getSnapshot().status).toBe("locked");

    h.state.setMeta(env.metaConfig);
    h.state.setPinnedOwnerUid("uid-medico-anterior");
    vaultSessionManager.unlockWithKey(uid, env.nonExtractableDek);
    await expect(h.syncService.syncNow(uid)).rejects.toThrow(/outra conta|UID/);

    h.state.setPinnedOwnerUid(uid);
    vaultSessionManager.unlockWithKey(uid, env.nonExtractableDek);

    const localPat = makePatient("pat-safe", { name: "Paciente Protegido", updatedAt: 5000 });
    h.state.patients.set(localPat.id, localPat);
    h.state.remoteBlobs.set(
      `pat_${localPat.id}`,
      await makeEncryptedBlob(env.nonExtractableDek, uid, "patient", localPat.id, localPat, {
        deleted: true,
        updatedAt: 9000,
        sec: 1_750_200_000,
        ns: 1,
      }),
    );

    const finalizedEnc = makeEncounter("enc-fin-protected");
    h.state.encounters.set(finalizedEnc.id, finalizedEnc);
    h.state.remoteBlobs.set(
      `enc_${finalizedEnc.id}`,
      await makeEncryptedBlob(
        env.nonExtractableDek,
        uid,
        "encounter",
        finalizedEnc.id,
        { deleted: true, entityId: finalizedEnc.id },
        { deleted: true, updatedAt: 9999, sec: 1_750_200_000, ns: 2 },
      ),
    );

    h.state.remoteBlobs.set("pat_poison", {
      v: 1,
      entityType: "patient",
      iv: "AAAAAAAAAAAAAAAA",
      ct: "BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB",
      deleted: false,
      schemaVersion: 1,
      updatedAt: 3000,
      serverUpdatedAtSeconds: 1_750_200_000,
      serverUpdatedAtNanoseconds: 3,
    });
    const validPat = makePatient("pat-after-poison", { name: "Sobrevivente", updatedAt: 3000 });
    h.state.remoteBlobs.set(
      `pat_${validPat.id}`,
      await makeEncryptedBlob(env.nonExtractableDek, uid, "patient", validPat.id, validPat, {
        updatedAt: 3000,
        sec: 1_750_200_000,
        ns: 4,
      }),
    );

    const res = await h.syncService.syncNow(uid);
    expect(h.state.patients.get(localPat.id)?.name).toBe("Paciente Protegido");
    expect(h.state.encounters.get(finalizedEnc.id)?.status).toBe("finalized");
    expect(h.state.patients.get("pat-after-poison")?.name).toBe("Sobrevivente");
    expect(res.warnings.length).toBeGreaterThanOrEqual(2);
  });

  it("executa backfill local sem leitos demo, rotaciona senha via recovery key e dispara evento de leitos", async () => {
    const h = buildMemoryVaultHarness();
    h.state.beds.set("bed-demo", {
      ...createEmptyHospitalBedRecord("DEMO-1"),
      id: "bed-demo",
      isDemoSeed: true,
    });
    const realBed = {
      ...createEmptyHospitalBedRecord("110-05"),
      id: "bed-real",
      isDemoSeed: false,
    };
    h.state.beds.set(realBed.id, realBed);
    h.state.patients.set("pat-pre", makePatient("pat-pre"));

    const { recoveryKeyFormatted } = await h.syncService.setupNewVault(
      "uid-backfill",
      "SenhaInicial@2026!",
    );
    expect(h.state.outbox.has("pat_pat-pre")).toBe(true);
    expect(h.state.outbox.has("bed_bed-real")).toBe(true);
    expect(h.state.outbox.has("bed_bed-demo")).toBe(false);

    vaultSessionManager.lock("manual", false);
    await h.syncService.resetPassphraseWithRecoveryKey(
      "uid-backfill",
      recoveryKeyFormatted,
      "NovaSenhaRotacionada@2027!",
    );
    expect(vaultSessionManager.getSnapshot().status).toBe("unlocked");
    expect(h.state.getMeta()?.iterations).toBe(VAULT_PBKDF2_ITERATIONS);

    const events: string[] = [];
    const origWin = globalThis.window;
    Object.defineProperty(globalThis, "window", {
      value: {
        dispatchEvent: (ev: Event) => {
          events.push(ev.type);
          return true;
        },
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
      configurable: true,
      writable: true,
    });
    try {
      const dek = vaultSessionManager.getActiveKey("uid-backfill");
      expect(dek).not.toBeNull();
      if (!dek) return;
      const bedBlob = await makeEncryptedBlob(
        dek,
        "uid-backfill",
        "hospital_bed",
        "bed-remote-1",
        { ...realBed, id: "bed-remote-1" },
        { updatedAt: 5000, sec: 1_750_500_000, ns: 1 },
      );
      h.state.remoteBlobs.set("bed_bed-remote-1", bedBlob);
      await h.syncService.syncNow("uid-backfill");
      expect(events).toContain(HOSPITAL_BEDS_SYNCED_EVENT);
      const dec = await decryptVaultRecord<HospitalBedPatientRecord>({
        dek,
        uid: "uid-backfill",
        entityType: "hospital_bed",
        entityId: "bed-remote-1",
        schemaVersion: 1,
        iv: bedBlob.iv,
        ct: bedBlob.ct,
      });
      expect(dec.id).toBe("bed-remote-1");
    } finally {
      Object.defineProperty(globalThis, "window", {
        value: origWin,
        configurable: true,
        writable: true,
      });
    }
  });
});
