import type { Table } from "dexie";
import type {
  Firestore,
  collection as firestoreCollection,
  doc as firestoreDoc,
  getDoc as firestoreGetDoc,
  getDocs as firestoreGetDocs,
  setDoc as firestoreSetDoc,
  writeBatch as firestoreWriteBatch,
} from "firebase/firestore";
import type { DoctorProfile, SavedDocument, WorkContext } from "../../types";
import {
  createDefaultNationalWorkContexts,
  isUntouchedLegacyPresetTemplate,
  normalizeSavedDocument,
  normalizeWorkContext,
} from "../../utils/prescriptionConfig";
import {
  ensureBootMigration,
  isBootMigrationRunning,
  registerMigrationTombstoneRecorder,
} from "../configMigrationService";
import { db } from "../db";
import { invokeVaultLockCallback, lgpdConsentService } from "../lgpdConsentService";
import { storageService } from "../storageService";
import { cloudAuthService, type DoctorUserProfile } from "./cloudAuthService";
import {
  buildCollectionTombstone,
  buildSyncableDoctorProfilePayload,
  type SyncCollectionKey,
  sanitizeForFirestore,
  utf8ByteLength,
} from "./cloudSyncHelpers";
import { getFirebaseInstances } from "./firebaseClient";

export { buildSyncableDoctorProfilePayload, sanitizeForFirestore };

export type SyncStatus = "idle" | "syncing" | "synced" | "offline" | "error";
export type SyncStatusListener = (status: SyncStatus, pendingCount: number) => void;
export const DOCTOR_PROFILE_SYNCED_EVENT = "prescmed:doctor-profile-synced";
export const WORK_CONTEXTS_SYNCED_EVENT = "prescmed:work-contexts-synced";
export const PRESCRIPTION_MODELS_SYNCED_EVENT = "prescmed:prescription-models-synced";

interface SyncableEntity {
  id: string;
  updatedAt?: number;
  _deleted?: boolean;
}

const PENDING_DELETES_STORAGE_KEY = "prescmed_cloud_pending_deletes";
const LAST_SYNCED_UID_STORAGE_KEY = "prescmed_cloud_last_uid";
const DOCTOR_PROFILE_STORAGE_KEY = "prescmed_doctor";
const MAX_FIRESTORE_BATCH_OPS = 450;
const MAX_FIRESTORE_DOC_BYTES = 950_000;

class CloudSyncManager {
  private isSyncing = false;
  private isApplyingRemoteChanges = false;
  private currentStatus: SyncStatus = "idle";
  private lastSyncWarning: string | null = null;
  private pendingChangesCount = 0;
  private listeners: Set<SyncStatusListener> = new Set();
  private currentUser: DoctorUserProfile | null = null;
  private debounceTimer: number | null = null;
  private hooksRegistered = false;
  private pendingDeletedIds: Record<SyncCollectionKey, Set<string>> = {
    work_contexts: new Set<string>(),
    prescription_models: new Set<string>(),
  };

  constructor() {
    this.loadPendingDeletesFromStorage();
    registerMigrationTombstoneRecorder((ids) => {
      ids.forEach((id) => {
        this.recordPendingDelete("prescription_models", id);
      });
    });
    this.initListeners();
    this.registerDexieHooks();
  }

  private loadPendingDeletesFromStorage(): void {
    const parsed = storageService.loadItem<Partial<Record<SyncCollectionKey, string[]>> | null>(
      PENDING_DELETES_STORAGE_KEY,
      null,
    );
    if (!parsed) return;
    if (Array.isArray(parsed.work_contexts)) {
      parsed.work_contexts.forEach((id) => {
        this.pendingDeletedIds.work_contexts.add(String(id));
      });
    }
    if (Array.isArray(parsed.prescription_models)) {
      parsed.prescription_models.forEach((id) => {
        this.pendingDeletedIds.prescription_models.add(String(id));
      });
    }
    this.recalculatePendingCount();
  }

  private persistPendingDeletesToStorage(): void {
    this.recalculatePendingCount();
    storageService.saveItem(PENDING_DELETES_STORAGE_KEY, {
      work_contexts: Array.from(this.pendingDeletedIds.work_contexts),
      prescription_models: Array.from(this.pendingDeletedIds.prescription_models),
    });
  }

  private recalculatePendingCount(): void {
    this.pendingChangesCount =
      this.pendingDeletedIds.work_contexts.size + this.pendingDeletedIds.prescription_models.size;
  }

  public recordPendingDelete(collectionKey: SyncCollectionKey, id: string): void {
    if (!id) return;
    this.pendingDeletedIds[collectionKey].add(String(id));
    this.persistPendingDeletesToStorage();
  }

  public getPendingDeletedIds(collectionKey: SyncCollectionKey): string[] {
    return Array.from(this.pendingDeletedIds[collectionKey]);
  }

  public getLastSyncWarning(): string | null {
    return this.lastSyncWarning;
  }

  private initListeners(): void {
    if (typeof window === "undefined") return;

    cloudAuthService.subscribe((user) => {
      const hadUser = Boolean(this.currentUser);
      this.currentUser = user;
      if (user && navigator.onLine) {
        this.triggerSyncDebounced(1500);
      } else {
        if (!user && hadUser) {
          this.pendingDeletedIds.work_contexts.clear();
          this.pendingDeletedIds.prescription_models.clear();
          this.recalculatePendingCount();
        }
        if (!navigator.onLine) {
          this.setStatus("offline");
        } else {
          this.setStatus("idle");
        }
      }
    });

    window.addEventListener("online", () => {
      if (this.currentUser) {
        this.triggerSyncDebounced(1000);
      } else {
        this.setStatus("idle");
      }
    });

    window.addEventListener("offline", () => {
      this.setStatus("offline");
    });
  }

  private registerDexieHooks(): void {
    if (this.hooksRegistered) return;
    this.hooksRegistered = true;

    try {
      db.workContexts.hook("creating", (_primKey, obj) => {
        if (this.isApplyingRemoteChanges || isBootMigrationRunning()) return;
        obj.updatedAt = Date.now();
        if (obj?.id) {
          this.pendingDeletedIds.work_contexts.delete(String(obj.id));
          this.persistPendingDeletesToStorage();
        }
        this.triggerSyncDebounced();
      });

      db.workContexts.hook("updating", (modifications) => {
        if (this.isApplyingRemoteChanges || isBootMigrationRunning()) return;
        (modifications as Record<string, unknown>).updatedAt = Date.now();
        this.triggerSyncDebounced();
      });

      db.workContexts.hook("deleting", (primKey) => {
        if (this.isApplyingRemoteChanges || isBootMigrationRunning()) return;
        if (!this.currentUser && !storageService.loadRawString(LAST_SYNCED_UID_STORAGE_KEY, null)) {
          return;
        }
        this.recordPendingDelete("work_contexts", String(primKey));
        this.triggerSyncDebounced();
      });

      db.savedDocuments.hook("creating", (_primKey, obj) => {
        if (this.isApplyingRemoteChanges || isBootMigrationRunning()) return;
        obj.updatedAt = Date.now();
        if (obj.isTemplate) {
          if (obj.id) {
            this.pendingDeletedIds.prescription_models.delete(String(obj.id));
            this.persistPendingDeletesToStorage();
          }
          this.triggerSyncDebounced();
        }
      });

      db.savedDocuments.hook("updating", (modifications, _primKey, obj) => {
        if (this.isApplyingRemoteChanges || isBootMigrationRunning()) return;
        const mods = modifications as Record<string, unknown>;
        mods.updatedAt = Date.now();
        if (obj.isTemplate || mods.isTemplate) {
          this.triggerSyncDebounced();
        }
      });

      db.savedDocuments.hook("deleting", (primKey, obj) => {
        if (this.isApplyingRemoteChanges || isBootMigrationRunning()) return;
        if (obj?.isTemplate) {
          if (
            !this.currentUser &&
            !storageService.loadRawString(LAST_SYNCED_UID_STORAGE_KEY, null)
          ) {
            return;
          }
          this.recordPendingDelete("prescription_models", String(primKey));
          this.triggerSyncDebounced();
        }
      });
    } catch (err) {
      console.warn("[CloudSync] Falha ao registrar hooks do Dexie:", err);
    }
  }

  public triggerSyncDebounced(delayMs = 2000): void {
    if (!this.currentUser || !navigator.onLine) return;

    if (this.debounceTimer) {
      window.clearTimeout(this.debounceTimer);
    }

    this.debounceTimer = window.setTimeout(() => {
      this.runFullSync().catch((err) => {
        console.warn("[CloudSync] Falha na sincronização em segundo plano:", err);
      });
    }, delayMs);
  }

  public async runFullSync(): Promise<void> {
    if (this.isSyncing || !this.currentUser || !navigator.onLine) {
      return;
    }

    this.isSyncing = true;
    this.lastSyncWarning = null;
    this.setStatus("syncing");

    try {
      await ensureBootMigration();

      const { db: firestore } = await getFirebaseInstances();
      const { collection, doc, writeBatch, getDocs, getDoc, setDoc } = await import(
        "firebase/firestore"
      );
      const uid = this.currentUser.uid;
      const previousUid = storageService.loadRawString(LAST_SYNCED_UID_STORAGE_KEY);
      const isCrossAccountSwitch = Boolean(previousUid && previousUid !== uid);
      if (isCrossAccountSwitch) {
        invokeVaultLockCallback();
        await lgpdConsentService.sanitizeSharedShiftClinicalData();
        this.pendingDeletedIds.work_contexts.clear();
        this.pendingDeletedIds.prescription_models.clear();
        this.persistPendingDeletesToStorage();
      }
      let skippedOversizedCount = 0;

      // 1. WORK CONTEXTS (Postos de Trabalho / Timbrados)
      const wcRes = await this.syncGenericCollection<WorkContext>({
        collectionKey: "work_contexts",
        firestorePath: `users/${uid}/work_contexts`,
        localTable: db.workContexts,
        firestore,
        collection,
        doc,
        writeBatch,
        getDocs,
        skipUpstreamPush: isCrossAccountSwitch,
        getLocalItems: async () =>
          (await db.workContexts.toArray()).map((c) => normalizeWorkContext(c)),
        normalizeRemoteItem: (item) => normalizeWorkContext(item),
      });
      skippedOversizedCount += wcRes.skippedOversizedCount;

      if ((await db.workContexts.count()) === 0) {
        this.isApplyingRemoteChanges = true;
        try {
          await db.workContexts.bulkPut(createDefaultNationalWorkContexts());
        } finally {
          this.isApplyingRemoteChanges = false;
        }
      }
      if (wcRes.appliedRemoteChanges && typeof window !== "undefined") {
        window.dispatchEvent(new Event(WORK_CONTEXTS_SYNCED_EVENT));
      }

      // 2. MODELOS DE PRESCRIÇÃO / TEMPLATES (nunca rascunhos/prontuários — LGPD)
      const pmRes = await this.syncGenericCollection<SavedDocument>({
        collectionKey: "prescription_models",
        firestorePath: `users/${uid}/prescription_models`,
        localTable: db.savedDocuments,
        firestore,
        collection,
        doc,
        writeBatch,
        getDocs,
        skipUpstreamPush: isCrossAccountSwitch,
        getLocalItems: async () => {
          const allDocs = await db.savedDocuments.toArray();
          return allDocs
            .filter(
              (d: SavedDocument) => d.isTemplate === true && !isUntouchedLegacyPresetTemplate(d),
            )
            .map((d) => normalizeSavedDocument(d));
        },
        normalizeRemoteItem: (item) =>
          isUntouchedLegacyPresetTemplate(item) ? null : normalizeSavedDocument(item),
      });
      skippedOversizedCount += pmRes.skippedOversizedCount;
      if (pmRes.appliedRemoteChanges && typeof window !== "undefined") {
        window.dispatchEvent(new Event(PRESCRIPTION_MODELS_SYNCED_EVENT));
      }

      // 3. PERFIL PROFISSIONAL DO MÉDICO (users/{uid}/profile/doctor — zero dados de paciente)
      await this.syncDoctorProfile({
        firestore,
        doc,
        getDoc,
        setDoc,
        uid,
        skipUpstreamPush: isCrossAccountSwitch,
      });
      storageService.saveRawString(LAST_SYNCED_UID_STORAGE_KEY, uid);

      if (skippedOversizedCount > 0) {
        this.lastSyncWarning = `${skippedOversizedCount} item(ns) excederam 950 KB e não puderam ser enviados à nuvem. Reduza o tamanho dos logotipos.`;
        this.setStatus("error");
      } else {
        this.setStatus("synced");
      }
    } catch (error) {
      console.error("[CloudSync] Erro no processamento do lote Firestore:", error);
      this.setStatus("error");
    } finally {
      this.isSyncing = false;
    }
  }

  private async syncDoctorProfile(params: {
    firestore: Firestore;
    doc: typeof firestoreDoc;
    getDoc: typeof firestoreGetDoc;
    setDoc: typeof firestoreSetDoc;
    uid: string;
    skipUpstreamPush?: boolean;
  }): Promise<void> {
    const { firestore, doc, getDoc, setDoc, uid, skipUpstreamPush } = params;
    const profileRef = doc(firestore, `users/${uid}/profile`, "doctor");
    const localProfile = storageService.loadItem<DoctorProfile | null>(
      DOCTOR_PROFILE_STORAGE_KEY,
      null,
    );

    const remoteSnap = await getDoc(profileRef);
    const remoteData = remoteSnap.exists() ? (remoteSnap.data() as Partial<DoctorProfile>) : null;

    const localTime = typeof localProfile?.updatedAt === "number" ? localProfile.updatedAt : 0;
    const remoteTime = typeof remoteData?.updatedAt === "number" ? remoteData.updatedAt : 0;
    const hasLocalIdentity = Boolean(localProfile?.name?.trim() || localProfile?.crm?.trim());

    if (remoteData && (skipUpstreamPush || !hasLocalIdentity || remoteTime > localTime)) {
      const merged: DoctorProfile = {
        ...(localProfile || {
          name: "",
          crm: "",
          crmState: "SP",
          specialty: "",
          cityState: "",
          phone: "",
          email: "",
        }),
        name: String(remoteData.name || ""),
        crm: String(remoteData.crm || ""),
        crmState: String(remoteData.crmState || "SP"),
        specialty: String(remoteData.specialty || ""),
        rqe: typeof remoteData.rqe === "string" ? remoteData.rqe : "",
        phone: String(remoteData.phone || ""),
        email: String(remoteData.email || ""),
        cpf: typeof remoteData.cpf === "string" ? remoteData.cpf : "",
        cns: typeof remoteData.cns === "string" ? remoteData.cns : "",
        cityState: String(remoteData.cityState || ""),
        updatedAt: remoteTime || Date.now(),
      };
      storageService.saveItem(DOCTOR_PROFILE_STORAGE_KEY, merged);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent(DOCTOR_PROFILE_SYNCED_EVENT, { detail: merged }));
      }
      return;
    }

    if (!skipUpstreamPush && hasLocalIdentity && (!remoteData || localTime > remoteTime)) {
      const payload = buildSyncableDoctorProfilePayload({
        ...localProfile,
        updatedAt: localTime || Date.now(),
      });
      await setDoc(profileRef, payload);
    }
  }

  private async syncGenericCollection<T extends SyncableEntity>(params: {
    collectionKey: SyncCollectionKey;
    firestorePath: string;
    localTable: Table<T, string>;
    firestore: Firestore;
    collection: typeof firestoreCollection;
    doc: typeof firestoreDoc;
    writeBatch: typeof firestoreWriteBatch;
    getDocs: typeof firestoreGetDocs;
    getLocalItems: () => Promise<T[]>;
    normalizeRemoteItem?: (item: T) => T | null;
    skipUpstreamPush?: boolean;
  }): Promise<{ skippedOversizedCount: number; appliedRemoteChanges: boolean }> {
    const {
      collectionKey,
      firestorePath,
      localTable,
      firestore,
      collection,
      doc,
      writeBatch,
      getDocs,
      getLocalItems,
      normalizeRemoteItem,
      skipUpstreamPush,
    } = params;

    const colRef = collection(firestore, firestorePath);
    const cloudSnapshot = await getDocs(colRef);
    const cloudMap = new Map<string, T & SyncableEntity>();
    cloudSnapshot.forEach((snap) => {
      cloudMap.set(snap.id, { id: snap.id, ...snap.data() } as T & SyncableEntity);
    });

    const localItems = await getLocalItems();
    const localMap = new Map<string, T>(localItems.map((item) => [String(item.id), item]));

    const pendingDeletesSet = this.pendingDeletedIds[collectionKey];
    const idsDeletedInThisRun: string[] = [];
    let skippedOversizedCount = 0;

    let currentBatch = writeBatch(firestore);
    let currentBatchOps = 0;
    const batchesToCommit: ReturnType<typeof writeBatch>[] = [];

    const enqueueBatchOp = (applyOp: (b: ReturnType<typeof writeBatch>) => void) => {
      if (currentBatchOps >= MAX_FIRESTORE_BATCH_OPS) {
        batchesToCommit.push(currentBatch);
        currentBatch = writeBatch(firestore);
        currentBatchOps = 0;
      }
      applyOp(currentBatch);
      currentBatchOps += 1;
    };

    // 2.1 Propagar exclusões locais via tombstone `_deleted: true` (anti-ressurreição multi-dispositivo)
    for (const deletedId of Array.from(pendingDeletesSet)) {
      if (!localMap.has(deletedId)) {
        const docRef = doc(firestore, firestorePath, deletedId);
        const tombstone = buildCollectionTombstone(collectionKey, deletedId);
        enqueueBatchOp((b) => b.set(docRef, tombstone));
        cloudMap.set(deletedId, tombstone as unknown as T & SyncableEntity);
      }
      idsDeletedInThisRun.push(deletedId);
    }

    // 3. Local -> Cloud (Upstream) com substituição limpa (bloqueado em troca de conta)
    if (!skipUpstreamPush) {
      for (const localItem of localItems) {
        const localId = String(localItem.id);
        const cloudItem = cloudMap.get(localId);

        const localTime = localItem.updatedAt || 0;
        const cloudTime = cloudItem?.updatedAt || 0;

        if (!cloudItem || localTime > cloudTime) {
          const payload = sanitizeForFirestore({
            ...localItem,
            updatedAt: localTime || Date.now(),
          });
          const approxBytes = utf8ByteLength(JSON.stringify(payload));
          if (approxBytes > MAX_FIRESTORE_DOC_BYTES) {
            skippedOversizedCount += 1;
            console.warn(
              `[CloudSync] Documento ${firestorePath}/${localId} excede limite seguro de 1 MiB (${approxBytes} bytes).`,
            );
            continue;
          }
          const docRef = doc(firestore, firestorePath, localId);
          enqueueBatchOp((b) => b.set(docRef, payload));
        }
      }
    }

    if (currentBatchOps > 0) {
      batchesToCommit.push(currentBatch);
    }

    for (const b of batchesToCommit) {
      await b.commit();
    }

    if (idsDeletedInThisRun.length > 0) {
      idsDeletedInThisRun.forEach((id) => {
        pendingDeletesSet.delete(id);
      });
      this.persistPendingDeletesToStorage();
    }

    // 4. Cloud -> Local (Downstream) com normalização e bloqueio de presets legados intactos
    let appliedRemoteChanges = false;
    this.isApplyingRemoteChanges = true;
    try {
      for (const [cloudId, cloudItem] of cloudMap.entries()) {
        if (pendingDeletesSet.has(cloudId)) {
          continue;
        }
        const localItem = localMap.get(cloudId);
        const localTime = localItem?.updatedAt || 0;
        const cloudTime = cloudItem.updatedAt || 0;

        if (skipUpstreamPush || !localItem || cloudTime > localTime) {
          if (cloudItem._deleted) {
            await localTable.delete(cloudId);
            appliedRemoteChanges = true;
          } else {
            const cleaned = normalizeRemoteItem ? normalizeRemoteItem(cloudItem) : cloudItem;
            if (cleaned) {
              await localTable.put(cleaned);
              appliedRemoteChanges = true;
            } else {
              this.recordPendingDelete(collectionKey, cloudId);
            }
          }
        }
      }
    } finally {
      this.isApplyingRemoteChanges = false;
    }

    return { skippedOversizedCount, appliedRemoteChanges };
  }

  public subscribe(listener: SyncStatusListener): () => void {
    this.listeners.add(listener);
    listener(this.currentStatus, this.pendingChangesCount);
    return () => this.listeners.delete(listener);
  }

  private setStatus(status: SyncStatus): void {
    this.currentStatus = status;
    this.listeners.forEach((listener) => {
      listener(status, this.pendingChangesCount);
    });
  }

  public getStatus(): SyncStatus {
    return this.currentStatus;
  }
}

export const cloudSyncManager = new CloudSyncManager();
