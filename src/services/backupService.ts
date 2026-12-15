import type {
  ClinicalEncounterEntity,
  HospitalBedPatientRecord,
} from "../core/domain/clinicalEntities";
import {
  normalizePatientSearchName,
  type PatientEntity,
  type VaultOutboxEntry,
} from "../core/domain/patientDomain";
import { clinicalRepository } from "../core/storage/clinicalRepository";
import { buildOutboxKey } from "../core/storage/patientEncounterStore";
import {
  dispatchHospitalBedsSyncedEvent,
  dispatchVaultOutboxChangedEvent,
} from "../hooks/patientEncounterEventBus";
import type { DoctorProfile, PrescriptionStyle, WorkContext } from "../types";
import {
  ACTIVE_CONTEXT_STORAGE_KEY,
  isUntouchedLegacyPresetTemplate,
  LEGACY_ACTIVE_CONTEXT_STORAGE_KEY,
  normalizeSavedDocument,
  normalizeWorkContext,
} from "../utils/prescriptionConfig";
import {
  decryptBackupEnvelope,
  encryptBackupPayload,
  isEncryptedBackupEnvelope,
} from "./backupCrypto";
import { cloudSyncManager, PRESCRIPTION_MODELS_SYNCED_EVENT } from "./cloud/cloudSyncManager";
import { db, type SavedDocument } from "./db";
import {
  mergeRemoteHospitalBed,
  mergeRemotePatientEntity,
  reconcileRemoteEncounter,
} from "./vault/vaultMergeHelpers";

export const ENCRYPTED_BACKUP_PASSPHRASE_REQUIRED = "ENCRYPTED_BACKUP_PASSPHRASE_REQUIRED";

export interface PresCMedBackup {
  version: number | string;
  exportedAt: string;
  system: "PresCMed";
  data: {
    workContexts: WorkContext[];
    savedDocuments: SavedDocument[];
    hospitalBeds?: HospitalBedPatientRecord[];
    patients?: PatientEntity[];
    encounters?: ClinicalEncounterEntity[];
    customStyles?: PrescriptionStyle[];
    activeContextId: string | null;
    doctorProfile?: DoctorProfile;
  };
}

export interface BackupStats {
  contextsCount: number;
  documentsCount: number;
  templatesCount: number;
  hospitalBedsCount: number;
  patientsCount: number;
  encountersCount: number;
}

function loadLocalCustomStyles(): PrescriptionStyle[] {
  if (typeof window === "undefined" || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem("prescmed_custom_styles");
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PrescriptionStyle[]) : [];
  } catch {
    return [];
  }
}

function triggerFileDownload(filename: string, contents: string): number {
  const blob = new Blob([contents], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return blob.size;
}

export async function getLocalDatabaseStats(): Promise<BackupStats> {
  await db.open();
  const [workContexts, savedDocuments, idbBeds, patients, encounters] = await Promise.all([
    db.workContexts.toArray(),
    db.savedDocuments.toArray(),
    db.hospitalBeds ? db.hospitalBeds.toArray().catch(() => []) : Promise.resolve([]),
    db.patients ? db.patients.toArray().catch(() => []) : Promise.resolve([]),
    db.encounters ? db.encounters.toArray().catch(() => []) : Promise.resolve([]),
  ]);
  const templatesCount = savedDocuments.filter((d) => d.isTemplate).length;

  return {
    contextsCount: workContexts.length,
    documentsCount: savedDocuments.length,
    templatesCount,
    hospitalBedsCount: idbBeds.length,
    patientsCount: patients.length,
    encountersCount: encounters.length,
  };
}

export async function buildCompleteBackupPayload(
  doctorProfile?: DoctorProfile,
): Promise<{ backupData: PresCMedBackup; dateStamp: string }> {
  await db.open();
  const [workContexts, savedDocuments, idbBeds, patients, encounters] = await Promise.all([
    db.workContexts.toArray(),
    db.savedDocuments.toArray(),
    db.hospitalBeds ? db.hospitalBeds.toArray().catch(() => []) : Promise.resolve([]),
    db.patients ? db.patients.toArray().catch(() => []) : Promise.resolve([]),
    db.encounters ? db.encounters.toArray().catch(() => []) : Promise.resolve([]),
  ]);
  const customStyles = loadLocalCustomStyles();
  const activeContextId =
    typeof localStorage !== "undefined"
      ? localStorage.getItem(ACTIVE_CONTEXT_STORAGE_KEY) ||
        localStorage.getItem(LEGACY_ACTIVE_CONTEXT_STORAGE_KEY)
      : null;

  const now = new Date();
  const pad = (n: number) => n.toString().padStart(2, "0");
  const dateStamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;

  const backupData: PresCMedBackup = {
    version: 3,
    exportedAt: now.toISOString(),
    system: "PresCMed",
    data: {
      workContexts,
      savedDocuments,
      hospitalBeds: idbBeds,
      patients,
      encounters,
      customStyles,
      activeContextId,
      doctorProfile,
    },
  };

  try {
    localStorage.setItem("prescmed_last_export_timestamp", now.toISOString());
  } catch {
    // Ignora falha de quota em modo privado
  }

  return { backupData, dateStamp };
}

export async function exportCompleteBackup(
  doctorProfile?: DoctorProfile,
): Promise<{ filename: string; sizeBytes: number }> {
  const { backupData, dateStamp } = await buildCompleteBackupPayload(doctorProfile);
  const filename = `prescmed_backup_${dateStamp}.pcm.json`;
  const sizeBytes = triggerFileDownload(filename, JSON.stringify(backupData, null, 2));
  return { filename, sizeBytes };
}

export async function exportEncryptedBackup(
  passphrase: string,
  doctorProfile?: DoctorProfile,
): Promise<{ filename: string; sizeBytes: number }> {
  const { backupData, dateStamp } = await buildCompleteBackupPayload(doctorProfile);
  const envelope = await encryptBackupPayload(backupData, passphrase);
  const filename = `prescmed_backup_${dateStamp}.pcm.enc.json`;
  const sizeBytes = triggerFileDownload(filename, JSON.stringify(envelope, null, 2));
  return { filename, sizeBytes };
}

export function validateParsedBackupObject(parsed: unknown): PresCMedBackup {
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Estrutura de dados inválida no arquivo.");
  }

  const json = parsed as Record<string, unknown>;
  if (json.system !== "PresCMed") {
    throw new Error("Arquivo não reconhecido como um backup legítimo do PresCMed (.pcm.json).");
  }
  if (!json.data || typeof json.data !== "object") {
    throw new Error("Conteúdo do backup vazio ou ilegível.");
  }

  const dataObj = json.data as Record<string, unknown>;
  const { workContexts, savedDocuments, hospitalBeds, patients, encounters, customStyles } =
    dataObj;

  if (!Array.isArray(workContexts) || !Array.isArray(savedDocuments)) {
    throw new Error("As tabelas institucionais e de modelos não estão em formato de lista válido.");
  }

  for (let i = 0; i < workContexts.length; i++) {
    const ctx = workContexts[i] as Record<string, unknown> | null;
    if (
      !ctx ||
      typeof ctx !== "object" ||
      typeof ctx.id !== "string" ||
      typeof ctx.name !== "string"
    ) {
      throw new Error(`O local de atendimento #${i + 1} contém campos obrigatórios ausentes.`);
    }
  }

  for (let i = 0; i < savedDocuments.length; i++) {
    const doc = savedDocuments[i] as Record<string, unknown> | null;
    if (
      !doc ||
      typeof doc !== "object" ||
      typeof doc.id !== "string" ||
      typeof doc.title !== "string"
    ) {
      throw new Error(`O documento #${i + 1} contém campos obrigatórios ausentes.`);
    }
  }

  if (hospitalBeds !== undefined && hospitalBeds !== null) {
    if (!Array.isArray(hospitalBeds)) {
      throw new Error("A lista de leitos hospitalares no backup contém formato inválido.");
    }
    for (let i = 0; i < hospitalBeds.length; i++) {
      const bed = hospitalBeds[i] as Record<string, unknown> | null;
      if (
        !bed ||
        typeof bed !== "object" ||
        typeof bed.id !== "string" ||
        typeof bed.wardAndBed !== "string"
      ) {
        throw new Error(
          `O registro de leito hospitalar #${i + 1} contém campos obrigatórios ausentes.`,
        );
      }
    }
  }

  if (patients !== undefined && patients !== null) {
    if (!Array.isArray(patients)) {
      throw new Error("A lista de pacientes no backup contém formato inválido.");
    }
    for (let i = 0; i < patients.length; i++) {
      const pat = patients[i] as Record<string, unknown> | null;
      if (
        !pat ||
        typeof pat !== "object" ||
        typeof pat.id !== "string" ||
        !pat.id.trim() ||
        typeof pat.name !== "string"
      ) {
        throw new Error(`O paciente #${i + 1} no backup contém campos obrigatórios ausentes.`);
      }
    }
  }
  if (encounters !== undefined && encounters !== null) {
    if (!Array.isArray(encounters)) {
      throw new Error("A lista de atendimentos no backup contém formato inválido.");
    }
    for (let i = 0; i < encounters.length; i++) {
      const enc = encounters[i] as Record<string, unknown> | null;
      if (
        !enc ||
        typeof enc !== "object" ||
        typeof enc.id !== "string" ||
        !enc.id.trim() ||
        !enc.patient ||
        typeof enc.patient !== "object" ||
        (enc.prescriptionItems !== undefined && !Array.isArray(enc.prescriptionItems)) ||
        (enc.selectedExams !== undefined && !Array.isArray(enc.selectedExams))
      ) {
        throw new Error(
          `O atendimento #${i + 1} no backup contém estrutura inválida ou campos obrigatórios ausentes.`,
        );
      }
    }
  }
  if (customStyles !== undefined && customStyles !== null && !Array.isArray(customStyles)) {
    throw new Error("A lista de estilos customizados no backup contém formato inválido.");
  }

  if (dataObj.doctorProfile !== undefined && dataObj.doctorProfile !== null) {
    const docProf = dataObj.doctorProfile as Record<string, unknown>;
    if (
      typeof docProf !== "object" ||
      Array.isArray(docProf) ||
      typeof docProf.name !== "string" ||
      typeof docProf.crm !== "string"
    ) {
      throw new Error("O perfil médico no backup contém estrutura inválida.");
    }
  }

  return json as unknown as PresCMedBackup;
}

export async function parseBackupText(text: string, passphrase?: string): Promise<PresCMedBackup> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("O arquivo selecionado não é um arquivo JSON válido ou está corrompido.");
  }

  if (isEncryptedBackupEnvelope(parsed)) {
    if (!passphrase) {
      throw new Error(ENCRYPTED_BACKUP_PASSPHRASE_REQUIRED);
    }
    const decrypted = await decryptBackupEnvelope<unknown>(parsed, passphrase);
    return validateParsedBackupObject(decrypted);
  }
  if (
    parsed &&
    typeof parsed === "object" &&
    (parsed as Record<string, unknown>).format === "prescmed-encrypted-backup"
  ) {
    throw new Error("Envelope de backup criptografado (.pcm.enc.json) inválido ou corrompido.");
  }

  return validateParsedBackupObject(parsed);
}

export async function parseAndValidateBackup(
  file: File,
  passphrase?: string,
): Promise<PresCMedBackup> {
  const text = await file.text();
  return parseBackupText(text, passphrase);
}

export function mergeBackupPatientsList(
  existingPatients: PatientEntity[],
  incomingPatients: PatientEntity[],
): PatientEntity[] {
  const byId = new Map(existingPatients.map((p) => [p.id, p]));
  for (const inc of incomingPatients) {
    const cur = byId.get(inc.id) ?? null;
    byId.set(inc.id, mergeRemotePatientEntity(cur, inc));
  }
  return Array.from(byId.values());
}

export function mergeBackupEncountersList(
  existingEncounters: ClinicalEncounterEntity[],
  incomingEncounters: ClinicalEncounterEntity[],
): ClinicalEncounterEntity[] {
  const byId = new Map(existingEncounters.map((e) => [e.id, e]));
  for (const inc of incomingEncounters) {
    const cur = byId.get(inc.id) ?? null;
    const { primary, conflictSibling } = reconcileRemoteEncounter(cur, inc);
    byId.set(primary.id, primary);
    if (conflictSibling) {
      byId.set(conflictSibling.id, conflictSibling);
    }
  }
  return Array.from(byId.values());
}

export function mergeBackupHospitalBedsList(
  existingBeds: HospitalBedPatientRecord[],
  incomingBeds: HospitalBedPatientRecord[],
): HospitalBedPatientRecord[] {
  const byId = new Map(existingBeds.map((b) => [b.id, b]));
  for (const inc of incomingBeds) {
    const cur = byId.get(inc.id) ?? null;
    byId.set(inc.id, mergeRemoteHospitalBed(cur, inc));
  }
  return Array.from(byId.values());
}

export async function importBackupData(
  backup: PresCMedBackup,
  strategy: "merge" | "replace",
): Promise<{
  importedContexts: number;
  importedDocs: number;
  importedBeds: number;
  importedPatients: number;
  importedEncounters: number;
  doctorProfile?: DoctorProfile;
  activeContextId?: string | null;
}> {
  await db.open();
  const {
    workContexts,
    savedDocuments,
    hospitalBeds,
    patients,
    encounters,
    customStyles,
    activeContextId,
    doctorProfile,
  } = backup.data;

  const bedsToImport: HospitalBedPatientRecord[] = Array.isArray(hospitalBeds)
    ? (hospitalBeds as HospitalBedPatientRecord[]).map((bed) => ({
        ...bed,
        wardName: typeof bed.wardName === "string" ? bed.wardName : "",
        patientNameOrInitials:
          typeof bed.patientNameOrInitials === "string" ? bed.patientNameOrInitials : "",
      }))
    : [];

  const sanitizedContexts = workContexts.map((ctx) => normalizeWorkContext(ctx));
  const sanitizedDocs = savedDocuments
    .filter((doc) => !isUntouchedLegacyPresetTemplate(doc))
    .map((doc) => normalizeSavedDocument(doc));
  const incomingPatients: PatientEntity[] = Array.isArray(patients)
    ? patients.map((p) => ({
        ...p,
        normalizedName: p.normalizedName || normalizePatientSearchName(p.name || ""),
        allergies: Array.isArray(p.allergies) ? p.allergies : [],
        primaryClinicId: p.primaryClinicId || "ctx-ubs",
        clinicIds:
          Array.isArray(p.clinicIds) && p.clinicIds.length > 0
            ? p.clinicIds
            : [p.primaryClinicId || "ctx-ubs"],
        schemaVersion: 1,
        createdAt: typeof p.createdAt === "number" ? p.createdAt : Date.now(),
        updatedAt: typeof p.updatedAt === "number" ? p.updatedAt : Date.now(),
      }))
    : [];
  const incomingEncounters: ClinicalEncounterEntity[] = Array.isArray(encounters)
    ? encounters.map((e) => ({
        ...e,
        prescriptionItems: Array.isArray(e.prescriptionItems) ? e.prescriptionItems : [],
        selectedExams: Array.isArray(e.selectedExams) ? e.selectedExams : [],
        startedAt: typeof e.startedAt === "number" ? e.startedAt : Date.now(),
        updatedAt: typeof e.updatedAt === "number" ? e.updatedAt : Date.now(),
      }))
    : [];

  if (strategy === "replace") {
    const existingContexts = await db.workContexts.toArray();
    const existingDocs = await db.savedDocuments.toArray();
    const incomingContextIds = new Set(sanitizedContexts.map((c) => c.id));
    const incomingDocIds = new Set(sanitizedDocs.map((d) => d.id));

    existingContexts
      .filter((c) => !incomingContextIds.has(c.id))
      .forEach((c) => {
        cloudSyncManager.recordPendingDelete("work_contexts", c.id);
      });
    existingDocs
      .filter((d) => d.isTemplate && !incomingDocIds.has(d.id))
      .forEach((d) => {
        cloudSyncManager.recordPendingDelete("prescription_models", d.id);
      });

    await db.workContexts.clear();
    await db.savedDocuments.clear();
    if (db.vaultOutbox) await db.vaultOutbox.clear();
    if (db.hospitalBeds && Array.isArray(hospitalBeds)) await db.hospitalBeds.clear();
    if (db.patients && Array.isArray(patients)) await db.patients.clear();
    if (db.encounters && Array.isArray(encounters)) await db.encounters.clear();
  }

  if (sanitizedContexts.length > 0) await db.workContexts.bulkPut(sanitizedContexts);
  if (sanitizedDocs.length > 0) await db.savedDocuments.bulkPut(sanitizedDocs);

  let persistedBeds: HospitalBedPatientRecord[] = [];
  if (db.hospitalBeds && bedsToImport.length > 0) {
    if (strategy === "replace") {
      persistedBeds = bedsToImport;
    } else {
      const existingBeds = await db.hospitalBeds.toArray();
      persistedBeds = mergeBackupHospitalBedsList(existingBeds, bedsToImport);
    }
    await db.hospitalBeds.bulkPut(persistedBeds);
  }

  let persistedPatients: PatientEntity[] = [];
  if (db.patients && incomingPatients.length > 0) {
    if (strategy === "replace") {
      persistedPatients = incomingPatients;
    } else {
      const existingPts = await db.patients.toArray();
      persistedPatients = mergeBackupPatientsList(existingPts, incomingPatients);
    }
    await db.patients.bulkPut(persistedPatients);
  }

  let persistedEncounters: ClinicalEncounterEntity[] = [];
  if (db.encounters && incomingEncounters.length > 0) {
    if (strategy === "replace") {
      persistedEncounters = incomingEncounters;
    } else {
      const existingEncs = await db.encounters.toArray();
      persistedEncounters = mergeBackupEncountersList(existingEncs, incomingEncounters);
    }
    await db.encounters.bulkPut(persistedEncounters);
  }

  if (db.vaultOutbox) {
    const outboxBatch: VaultOutboxEntry[] = [];
    for (const p of persistedPatients) {
      outboxBatch.push({
        key: buildOutboxKey("patient", p.id),
        entityType: "patient",
        entityId: p.id,
        op: "upsert",
        updatedAt: p.updatedAt || Date.now(),
      });
    }
    for (const e of persistedEncounters) {
      outboxBatch.push({
        key: buildOutboxKey("encounter", e.id),
        entityType: "encounter",
        entityId: e.id,
        op: "upsert",
        updatedAt: e.updatedAt || Date.now(),
      });
    }
    for (const b of persistedBeds) {
      if (!b.isDemoSeed) {
        outboxBatch.push({
          key: buildOutboxKey("hospital_bed", b.id),
          entityType: "hospital_bed",
          entityId: b.id,
          op: "upsert",
          updatedAt: b.updatedAt || Date.now(),
        });
      }
    }
    if (outboxBatch.length > 0) {
      await db.vaultOutbox.bulkPut(outboxBatch);
    }
  }

  clinicalRepository.clearHospitalBedsSessionCache?.();
  dispatchHospitalBedsSyncedEvent();
  dispatchVaultOutboxChangedEvent();
  if (typeof window !== "undefined" && typeof Event === "function") {
    window.dispatchEvent(new Event(PRESCRIPTION_MODELS_SYNCED_EVENT));
  }

  if (Array.isArray(customStyles)) {
    try {
      if (strategy === "replace") {
        localStorage.setItem("prescmed_custom_styles", JSON.stringify(customStyles));
      } else if (customStyles.length > 0) {
        const existing = loadLocalCustomStyles();
        const mergedMap = new Map<string, PrescriptionStyle>();
        existing.forEach((s) => {
          mergedMap.set(s.id, s);
        });
        customStyles.forEach((s) => {
          mergedMap.set(s.id, s);
        });
        localStorage.setItem(
          "prescmed_custom_styles",
          JSON.stringify(Array.from(mergedMap.values())),
        );
      }
    } catch (e) {
      console.warn("[BackupService] Falha ao persistir estilos customizados:", e);
    }
  }

  if (activeContextId) {
    try {
      localStorage.setItem(ACTIVE_CONTEXT_STORAGE_KEY, activeContextId);
      localStorage.removeItem(LEGACY_ACTIVE_CONTEXT_STORAGE_KEY);
    } catch (e) {
      console.warn("[BackupService] Falha ao persistir contexto ativo no localStorage:", e);
    }
  }

  return {
    importedContexts: sanitizedContexts.length,
    importedDocs: sanitizedDocs.length,
    importedBeds: bedsToImport.length,
    importedPatients: incomingPatients.length,
    importedEncounters: incomingEncounters.length,
    doctorProfile,
    activeContextId,
  };
}
