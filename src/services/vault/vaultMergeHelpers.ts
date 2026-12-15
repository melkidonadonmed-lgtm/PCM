import type {
  ClinicalEncounterEntity,
  HospitalBedPatientRecord,
} from "../../core/domain/clinicalEntities";
import type {
  PatientEntity,
  VaultEntityType,
  VaultOutboxEntry,
} from "../../core/domain/patientDomain";
import { buildOutboxKey } from "../../core/storage/patientEncounterStore";
import {
  normalizeAllergyKey,
  reconcileAllergiesOrSet,
} from "../../utils/clinical/allergySafetyCore";
import { parseBedAllergiesList } from "../../utils/hospital/hospitalBedPatientAdapter";
import { decryptVaultRecord, type VaultMetaConfigDoc } from "./vaultCrypto";

export function mergeRemotePatientEntity(
  local: PatientEntity | null,
  remote: PatientEntity,
): PatientEntity {
  if (!local) return remote;
  const clinicUnion = Array.from(
    new Set([...(local.clinicIds || []), ...(remote.clinicIds || [])].filter(Boolean)),
  ).sort();
  const { allergies, allergyTombstones } = reconcileAllergiesOrSet(
    local.allergies || [],
    local.allergyTombstones,
    remote.allergies || [],
    remote.allergyTombstones,
    local.updatedAt || 0,
    remote.updatedAt || 0,
  );
  const preferRemote = (remote.updatedAt || 0) >= (local.updatedAt || 0);
  const primary = preferRemote ? remote : local;
  const secondary = preferRemote ? local : remote;

  return {
    ...secondary,
    ...primary,
    allergies,
    ...(Object.keys(allergyTombstones).length > 0
      ? { allergyTombstones }
      : { allergyTombstones: undefined }),
    clinicIds: clinicUnion,
    cpfNormalized: primary.cpfNormalized || secondary.cpfNormalized,
    cnsNormalized: primary.cnsNormalized || secondary.cnsNormalized,
    birthDateIso: primary.birthDateIso || secondary.birthDateIso,
    documentNumber: primary.documentNumber || secondary.documentNumber,
    lastEncounterAt: Math.max(local.lastEncounterAt || 0, remote.lastEncounterAt || 0) || undefined,
    updatedAt: Math.max(local.updatedAt || 0, remote.updatedAt || 0),
  };
}

function encountersDifferClinically(
  a: ClinicalEncounterEntity,
  b: ClinicalEncounterEntity,
): boolean {
  const sig = (e: ClinicalEncounterEntity) =>
    JSON.stringify({
      rx: e.prescriptionItems,
      ex: e.selectedExams,
      examIndication: e.examIndication ?? "",
      cert: e.certificate ?? null,
      ref: e.referral ?? null,
      sus: e.susDraftSnapshot ?? null,
      editor: e.editorDocumentSnapshot ?? null,
      finalizedAt: e.finalizedAt ?? null,
    });
  return sig(a) !== sig(b);
}

export function reconcileRemoteEncounter(
  local: ClinicalEncounterEntity | null,
  remote: ClinicalEncounterEntity,
): { primary: ClinicalEncounterEntity; conflictSibling?: ClinicalEncounterEntity } {
  if (!local) return { primary: remote };

  // Anulação ("voided") propaga monotonicamente para preservar rastro médico-legal
  if (remote.status === "voided" && local.status !== "voided") {
    return {
      primary: {
        ...local,
        ...remote,
        status: "voided",
        voidedAt: remote.voidedAt ?? Date.now(),
        updatedAt: Math.max(local.updatedAt, remote.updatedAt),
      },
    };
  }
  if (local.status === "voided" && remote.status !== "voided") {
    return { primary: local };
  }

  const localFinal = local.status === "finalized" || local.status === "signed";
  const remoteFinal = remote.status === "finalized" || remote.status === "signed";

  // Imutabilidade de registros finalizados: divergências materializam cópia conflitante auditável
  if (localFinal && remoteFinal) {
    if (encountersDifferClinically(local, remote)) {
      const conflictId = `${remote.id}__conflict_${remote.updatedAt}`;
      return {
        primary: local,
        conflictSibling: {
          ...remote,
          id: conflictId,
          conflictOfId: remote.id,
        },
      };
    }
    return { primary: (remote.updatedAt || 0) > (local.updatedAt || 0) ? remote : local };
  }

  if (localFinal && !remoteFinal) return { primary: local };
  if (remoteFinal && !localFinal) return { primary: remote };

  return {
    primary: (remote.updatedAt || 0) >= (local.updatedAt || 0) ? remote : local,
  };
}

function mergeBedAllergiesTextAppendOnly(
  localText: string | undefined,
  remoteText: string | undefined,
  preferRemote: boolean,
): string {
  const localAllergies = parseBedAllergiesList(localText);
  const remoteAllergies = parseBedAllergiesList(remoteText);
  if (localAllergies.length === 0 && remoteAllergies.length === 0) {
    const primaryText = (preferRemote ? remoteText : localText)?.trim() ?? "";
    const secondaryText = (preferRemote ? localText : remoteText)?.trim() ?? "";
    return primaryText || secondaryText;
  }

  const seen = new Set<string>();
  const merged: string[] = [];
  for (const allergen of [...localAllergies, ...remoteAllergies]) {
    const key = normalizeAllergyKey(allergen);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push(allergen);
  }
  return merged.join(", ");
}

export function mergeRemoteHospitalBed(
  local: HospitalBedPatientRecord | null,
  remote: HospitalBedPatientRecord,
): HospitalBedPatientRecord {
  if (!local) return remote;
  const preferRemote = (remote.updatedAt || 0) >= (local.updatedAt || 0);
  const primary = preferRemote ? remote : local;
  const secondary = preferRemote ? local : remote;

  const scoreMap = new Map(
    [...(secondary.scoreEntries || []), ...(primary.scoreEntries || [])].map((s) => [s.id, s]),
  );
  const sortedScores = Array.from(scoreMap.values()).sort(
    (a, b) =>
      (a.dateIso || "").localeCompare(b.dateIso || "") ||
      (a.recordedAtIso || "").localeCompare(b.recordedAtIso || "") ||
      a.id.localeCompare(b.id),
  );

  const hasScores =
    sortedScores.length > 0 ||
    local.scoreEntries !== undefined ||
    remote.scoreEntries !== undefined;

  return {
    ...secondary,
    ...primary,
    allergiesText: mergeBedAllergiesTextAppendOnly(
      local.allergiesText,
      remote.allergiesText,
      preferRemote,
    ),
    ...(hasScores ? { scoreEntries: sortedScores } : {}),
    updatedAt: Math.max(local.updatedAt || 0, remote.updatedAt || 0),
  };
}

export function stableSerializeForDiff(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableSerializeForDiff(item)).join(",")}]`;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record)
    .filter((k) => record[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableSerializeForDiff(record[k])}`).join(",")}}`;
}

export function vaultRecordsDiffer(a: unknown, b: unknown): boolean {
  return stableSerializeForDiff(a) !== stableSerializeForDiff(b);
}

export interface VaultSyncCursor {
  seconds: number;
  nanoseconds: number;
  lastDocId: string;
}

export function extractTimestampParts(
  val: unknown,
  fallbackMs = 0,
): { seconds: number; nanoseconds: number } {
  if (val && typeof val === "object") {
    const obj = val as { seconds?: unknown; nanoseconds?: unknown; toMillis?: () => number };
    if (
      typeof obj.seconds === "number" &&
      Number.isFinite(obj.seconds) &&
      typeof obj.nanoseconds === "number" &&
      Number.isFinite(obj.nanoseconds)
    ) {
      return { seconds: Math.trunc(obj.seconds), nanoseconds: Math.trunc(obj.nanoseconds) };
    }
    if (typeof obj.toMillis === "function") {
      const ms = obj.toMillis();
      if (Number.isFinite(ms) && ms > 0) {
        return {
          seconds: Math.floor(ms / 1000),
          nanoseconds: Math.round((ms % 1000) * 1_000_000),
        };
      }
    }
  }
  if (typeof val === "number" && Number.isFinite(val) && val > 0) {
    return {
      seconds: Math.floor(val / 1000),
      nanoseconds: Math.round((val % 1000) * 1_000_000),
    };
  }
  const safeMs = Number.isFinite(fallbackMs) && fallbackMs > 0 ? fallbackMs : 0;
  return {
    seconds: Math.floor(safeMs / 1000),
    nanoseconds: Math.round((safeMs % 1000) * 1_000_000),
  };
}

export function parseStoredVaultCursor(raw: string | null): VaultSyncCursor | null {
  if (!raw?.trim()) return null;
  const trimmed = raw.trim();
  if (/^\d+$/.test(trimmed)) {
    const ms = Number(trimmed);
    if (!Number.isFinite(ms) || ms <= 0) return null;
    return {
      seconds: Math.floor(ms / 1000),
      nanoseconds: Math.round((ms % 1000) * 1_000_000),
      lastDocId: "",
    };
  }
  try {
    const parsed = JSON.parse(trimmed) as Partial<VaultSyncCursor>;
    if (
      parsed &&
      typeof parsed === "object" &&
      typeof parsed.seconds === "number" &&
      Number.isFinite(parsed.seconds) &&
      typeof parsed.nanoseconds === "number" &&
      Number.isFinite(parsed.nanoseconds) &&
      typeof parsed.lastDocId === "string"
    ) {
      return {
        seconds: Math.trunc(parsed.seconds),
        nanoseconds: Math.trunc(parsed.nanoseconds),
        lastDocId: parsed.lastDocId,
      };
    }
  } catch {
    return null;
  }
  return null;
}

export function compareVaultCursors(a: VaultSyncCursor | null, b: VaultSyncCursor | null): number {
  if (!a && !b) return 0;
  if (!a) return -1;
  if (!b) return 1;
  if (a.seconds !== b.seconds) return a.seconds - b.seconds;
  if (a.nanoseconds !== b.nanoseconds) return a.nanoseconds - b.nanoseconds;
  return a.lastDocId.localeCompare(b.lastDocId);
}

export function readLocalVaultOwnerUid(storageKey: string): string | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { vaultOwnerUid?: unknown };
    return typeof parsed?.vaultOwnerUid === "string" && parsed.vaultOwnerUid.trim()
      ? parsed.vaultOwnerUid.trim()
      : null;
  } catch {
    return null;
  }
}

export function persistLocalVaultOwnerUid(storageKey: string, uid: string): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(storageKey, JSON.stringify({ vaultOwnerUid: uid, updatedAt: Date.now() }));
  } catch {
    // Ignore storage quota errors
  }
}

export interface VaultBlobDoc {
  v: 1;
  entityType: VaultEntityType;
  iv: string;
  ct: string;
  deleted: boolean;
  schemaVersion: number;
  updatedAt: number;
  serverUpdatedAt?: unknown;
  serverUpdatedAtMs?: number;
  serverUpdatedAtSeconds?: number;
  serverUpdatedAtNanoseconds?: number;
}

export interface VaultPullPageResult {
  blobs: Array<{ blobId: string; blob: VaultBlobDoc }>;
  nextCursor: VaultSyncCursor | null;
  lastDocSnap?: unknown;
  hasMore: boolean;
}

export interface VaultRemoteTransport {
  getMeta(uid: string): Promise<VaultMetaConfigDoc | null>;
  createMetaOnce(uid: string, meta: VaultMetaConfigDoc): Promise<void>;
  updateMeta?(uid: string, meta: VaultMetaConfigDoc): Promise<void>;
  pushBlobsBatch(uid: string, items: Array<{ blobId: string; blob: VaultBlobDoc }>): Promise<void>;
  pullBlobsSince(
    uid: string,
    cursor: VaultSyncCursor | null,
    pageSize?: number,
    startAfterDocSnap?: unknown,
  ): Promise<VaultPullPageResult>;
  deleteAllVaultDocs(uid: string): Promise<void>;
}

export interface VaultLocalAdapter {
  listOutbox(): Promise<VaultOutboxEntry[]>;
  putOutbox(entry: VaultOutboxEntry): Promise<void>;
  deleteOutboxKeys(keys: readonly string[]): Promise<void>;
  deleteOutboxKeysIfUnchanged?(
    entries: ReadonlyArray<{ key: string; updatedAt: number }>,
  ): Promise<void>;
  listAllPatients?(): Promise<PatientEntity[]>;
  getPatient(id: string): Promise<PatientEntity | null>;
  putPatient(entity: PatientEntity): Promise<void>;
  deletePatient(id: string): Promise<void>;
  listAllEncounters?(): Promise<ClinicalEncounterEntity[]>;
  getEncounter(id: string): Promise<ClinicalEncounterEntity | null>;
  putEncounter(entity: ClinicalEncounterEntity): Promise<void>;
  deleteEncounter(id: string): Promise<void>;
  listAllHospitalBeds?(): Promise<HospitalBedPatientRecord[]>;
  getHospitalBed(id: string): Promise<HospitalBedPatientRecord | null>;
  putHospitalBed(record: HospitalBedPatientRecord): Promise<void>;
  deleteHospitalBed(id: string): Promise<void>;
  getCursor(uid: string): VaultSyncCursor | null;
  setCursor(uid: string, cursor: VaultSyncCursor): void;
  clearCursor(uid: string): void;
  getVaultOwnerUid?(): string | null;
  setVaultOwnerUid?(uid: string): void;
}

export function getVaultEntityPrefix(entityType: VaultEntityType): "pat_" | "enc_" | "bed_" {
  return entityType === "patient" ? "pat_" : entityType === "encounter" ? "enc_" : "bed_";
}

export async function reconcilePulledVaultBlob(params: {
  local: VaultLocalAdapter;
  dek: CryptoKey;
  uid: string;
  blobId: string;
  blob: VaultBlobDoc;
  pendingDeleteByKey: Map<string, VaultOutboxEntry>;
  warnings: string[];
}): Promise<{ counted: boolean; touchedBed: boolean }> {
  const { local, dek, uid, blobId, blob, pendingDeleteByKey, warnings } = params;
  const prefix = getVaultEntityPrefix(blob.entityType);
  if (!blobId.startsWith(prefix)) {
    warnings.push(`Blob ignorado por prefixo inválido: ${blobId}.`);
    return { counted: false, touchedBed: false };
  }
  const entityId = blobId.slice(prefix.length);
  const enqueueUpsert = (entityType: VaultEntityType, id: string, updatedAt: number) =>
    local.putOutbox({
      key: buildOutboxKey(entityType, id),
      entityType,
      entityId: id,
      op: "upsert",
      updatedAt: Math.max(updatedAt || 0, Date.now()),
    });

  if (blob.deleted) {
    const tombstone = await decryptVaultRecord<{ deleted?: unknown; entityId?: unknown }>({
      dek,
      uid,
      entityType: blob.entityType,
      entityId,
      schemaVersion: blob.schemaVersion,
      iv: blob.iv,
      ct: blob.ct,
    });
    if (tombstone?.deleted !== true || tombstone?.entityId !== entityId) {
      warnings.push(`Tombstone remoto rejeitado por autenticação inválida: ${blobId}.`);
      return { counted: false, touchedBed: false };
    }
    if (blob.entityType === "patient") {
      const cur = await local.getPatient(entityId);
      if (!cur || blob.updatedAt >= (cur.updatedAt || 0)) await local.deletePatient(entityId);
    } else if (blob.entityType === "encounter") {
      const cur = await local.getEncounter(entityId);
      if (
        cur &&
        (cur.status === "finalized" || cur.status === "signed" || cur.status === "voided")
      ) {
        warnings.push(
          `Atendimento finalizado/anulado protegido contra exclusão remota: ${entityId}.`,
        );
        return { counted: false, touchedBed: false };
      }
      if (!cur || blob.updatedAt >= (cur.updatedAt || 0)) await local.deleteEncounter(entityId);
    } else if (blob.entityType === "hospital_bed") {
      const cur = await local.getHospitalBed(entityId);
      if (!cur || blob.updatedAt >= (cur.updatedAt || 0)) {
        await local.deleteHospitalBed(entityId);
        return { counted: true, touchedBed: true };
      }
    }
    return { counted: true, touchedBed: false };
  }

  const pendingDel = pendingDeleteByKey.get(blobId);
  if (pendingDel && pendingDel.updatedAt >= (blob.updatedAt || 0)) {
    return { counted: true, touchedBed: false };
  }

  if (blob.entityType === "patient") {
    const remote = await decryptVaultRecord<PatientEntity & { deleted?: unknown }>({
      dek,
      uid,
      entityType: "patient",
      entityId,
      schemaVersion: blob.schemaVersion,
      iv: blob.iv,
      ct: blob.ct,
    });
    if (!remote || remote.id !== entityId || remote.deleted === true) {
      warnings.push(`Payload de paciente inconsistente rejeitado: ${blobId}.`);
      return { counted: false, touchedBed: false };
    }
    const existing = await local.getPatient(remote.id);
    const merged = mergeRemotePatientEntity(existing, remote);
    await local.putPatient(merged);
    if (existing && vaultRecordsDiffer(merged, remote)) {
      await enqueueUpsert("patient", merged.id, merged.updatedAt);
    }
    return { counted: true, touchedBed: false };
  }

  if (blob.entityType === "encounter") {
    const remote = await decryptVaultRecord<ClinicalEncounterEntity & { deleted?: unknown }>({
      dek,
      uid,
      entityType: "encounter",
      entityId,
      schemaVersion: blob.schemaVersion,
      iv: blob.iv,
      ct: blob.ct,
    });
    if (!remote || remote.id !== entityId || remote.deleted === true) {
      warnings.push(`Payload de atendimento inconsistente rejeitado: ${blobId}.`);
      return { counted: false, touchedBed: false };
    }
    const existing = await local.getEncounter(remote.id);
    const { primary, conflictSibling } = reconcileRemoteEncounter(existing, remote);
    await local.putEncounter(primary);
    if (existing && vaultRecordsDiffer(primary, remote)) {
      await enqueueUpsert("encounter", primary.id, primary.updatedAt);
    }
    if (conflictSibling) {
      const existingConflict = await local.getEncounter(conflictSibling.id);
      await local.putEncounter(conflictSibling);
      if (!existingConflict || vaultRecordsDiffer(existingConflict, conflictSibling)) {
        await enqueueUpsert("encounter", conflictSibling.id, conflictSibling.updatedAt);
      }
    }
    return { counted: true, touchedBed: false };
  }

  const remote = await decryptVaultRecord<HospitalBedPatientRecord & { deleted?: unknown }>({
    dek,
    uid,
    entityType: "hospital_bed",
    entityId,
    schemaVersion: blob.schemaVersion,
    iv: blob.iv,
    ct: blob.ct,
  });
  if (!remote || remote.id !== entityId || remote.deleted === true) {
    warnings.push(`Payload de leito inconsistente rejeitado: ${blobId}.`);
    return { counted: false, touchedBed: false };
  }
  const existing = await local.getHospitalBed(remote.id);
  const merged = mergeRemoteHospitalBed(existing, remote);
  await local.putHospitalBed(merged);
  if (existing && vaultRecordsDiffer(merged, remote)) {
    await enqueueUpsert("hospital_bed", merged.id, merged.updatedAt);
  }
  return { counted: true, touchedBed: true };
}
