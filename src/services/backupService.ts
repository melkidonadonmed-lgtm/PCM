import type { HospitalBedPatientRecord } from "../core/domain/clinicalEntities";
import { CLINICAL_STORAGE_KEYS } from "../core/storage/clinicalRepository";
import type { DoctorProfile, PrescriptionStyle, WorkContext } from "../types";
import {
  ACTIVE_CONTEXT_STORAGE_KEY,
  isUntouchedLegacyPresetTemplate,
  LEGACY_ACTIVE_CONTEXT_STORAGE_KEY,
  normalizeSavedDocument,
  normalizeWorkContext,
} from "../utils/prescriptionConfig";
import { cloudSyncManager } from "./cloud/cloudSyncManager";
import { db, type SavedDocument } from "./db";

export interface PresCMedBackup {
  version: number | string;
  exportedAt: string;
  system: "PresCMed";
  data: {
    workContexts: WorkContext[];
    savedDocuments: SavedDocument[];
    hospitalBeds?: HospitalBedPatientRecord[];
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
}

function loadLocalHospitalBedsFallback(): HospitalBedPatientRecord[] {
  if (typeof window === "undefined" || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(CLINICAL_STORAGE_KEYS.HOSPITAL_BEDS_FALLBACK);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HospitalBedPatientRecord[]) : [];
  } catch {
    return [];
  }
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

/**
 * Coleta estatísticas atuais da base local do IndexedDB
 */
export async function getLocalDatabaseStats(): Promise<BackupStats> {
  await db.open();
  const [workContexts, savedDocuments, idbBeds] = await Promise.all([
    db.workContexts.toArray(),
    db.savedDocuments.toArray(),
    db.hospitalBeds ? db.hospitalBeds.toArray().catch(() => []) : Promise.resolve([]),
  ]);
  const templatesCount = savedDocuments.filter((d) => d.isTemplate).length;
  const hospitalBeds = idbBeds.length > 0 ? idbBeds : loadLocalHospitalBedsFallback();

  return {
    contextsCount: workContexts.length,
    documentsCount: savedDocuments.length,
    templatesCount,
    hospitalBedsCount: hospitalBeds.length,
  };
}

/**
 * Exporta a base completa do PresCMed em arquivo JSON íntegro (v2 com leitos e estilos)
 */
export async function exportCompleteBackup(
  doctorProfile?: DoctorProfile,
): Promise<{ filename: string; sizeBytes: number }> {
  await db.open();
  const [workContexts, savedDocuments, idbBeds] = await Promise.all([
    db.workContexts.toArray(),
    db.savedDocuments.toArray(),
    db.hospitalBeds ? db.hospitalBeds.toArray().catch(() => []) : Promise.resolve([]),
  ]);
  const hospitalBeds = idbBeds.length > 0 ? idbBeds : loadLocalHospitalBedsFallback();
  const customStyles = loadLocalCustomStyles();
  const activeContextId =
    localStorage.getItem(ACTIVE_CONTEXT_STORAGE_KEY) ||
    localStorage.getItem(LEGACY_ACTIVE_CONTEXT_STORAGE_KEY);

  const now = new Date();
  const pad = (n: number) => n.toString().padStart(2, "0");
  const dateStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;
  const filename = `prescmed_backup_${dateStr}.pcm.json`;

  const backupData: PresCMedBackup = {
    version: 2,
    exportedAt: now.toISOString(),
    system: "PresCMed",
    data: {
      workContexts,
      savedDocuments,
      hospitalBeds,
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

  const jsonString = JSON.stringify(backupData, null, 2);
  const blob = new Blob([jsonString], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return { filename, sizeBytes: blob.size };
}

/**
 * Analisa e valida defensivamente o arquivo de backup
 */
export async function parseAndValidateBackup(file: File): Promise<PresCMedBackup> {
  const text = await file.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("O arquivo selecionado não é um arquivo JSON válido ou está corrompido.");
  }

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
  const { workContexts, savedDocuments, hospitalBeds, customStyles } = dataObj;

  if (!Array.isArray(workContexts) || !Array.isArray(savedDocuments)) {
    throw new Error("As tabelas institucionais e de modelos não estão em formato de lista válido.");
  }

  // Validação de integridade dos WorkContexts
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

  // Validação de integridade dos SavedDocuments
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

  // Validação defensiva dos leitos hospitalares quando presentes no backup (v2+)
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

  // Validação defensiva de estilos customizados quando presentes
  if (customStyles !== undefined && customStyles !== null && !Array.isArray(customStyles)) {
    throw new Error("A lista de estilos customizados no backup contém formato inválido.");
  }

  // Validação defensiva do perfil médico quando presente no backup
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

/**
 * Aplica os dados do backup no IndexedDB seguindo a estratégia escolhida
 */
export async function importBackupData(
  backup: PresCMedBackup,
  strategy: "merge" | "replace",
): Promise<{
  importedContexts: number;
  importedDocs: number;
  importedBeds: number;
  doctorProfile?: DoctorProfile;
  activeContextId?: string | null;
}> {
  await db.open();
  const {
    workContexts,
    savedDocuments,
    hospitalBeds,
    customStyles,
    activeContextId,
    doctorProfile,
  } = backup.data;
  const bedsToImport = Array.isArray(hospitalBeds) ? hospitalBeds : [];

  const sanitizedContexts = workContexts.map((ctx) => normalizeWorkContext(ctx));
  const sanitizedDocs = savedDocuments
    .filter((doc) => !isUntouchedLegacyPresetTemplate(doc))
    .map((doc) => normalizeSavedDocument(doc));

  if (strategy === "replace") {
    const existingContexts = await db.workContexts.toArray();
    const existingDocs = await db.savedDocuments.toArray();
    const incomingContextIds = new Set(sanitizedContexts.map((c) => c.id));
    const incomingDocIds = new Set(sanitizedDocs.map((d) => d.id));

    existingContexts
      .filter((c) => !incomingContextIds.has(c.id))
      .forEach((c) => cloudSyncManager.recordPendingDelete("work_contexts", c.id));
    existingDocs
      .filter((d) => d.isTemplate && !incomingDocIds.has(d.id))
      .forEach((d) => cloudSyncManager.recordPendingDelete("prescription_models", d.id));

    await db.workContexts.clear();
    await db.savedDocuments.clear();
    if (db.hospitalBeds && Array.isArray(hospitalBeds)) {
      await db.hospitalBeds.clear();
    }
  }

  if (sanitizedContexts.length > 0) {
    await db.workContexts.bulkPut(sanitizedContexts);
  }

  if (sanitizedDocs.length > 0) {
    await db.savedDocuments.bulkPut(sanitizedDocs);
  }

  if (db.hospitalBeds && bedsToImport.length > 0) {
    await db.hospitalBeds.bulkPut(bedsToImport);
  }

  if (Array.isArray(hospitalBeds)) {
    try {
      const updatedBeds = db.hospitalBeds ? await db.hospitalBeds.toArray() : bedsToImport;
      localStorage.setItem(
        CLINICAL_STORAGE_KEYS.HOSPITAL_BEDS_FALLBACK,
        JSON.stringify(updatedBeds),
      );
    } catch (e) {
      console.warn("[BackupService] Falha ao sincronizar cache de leitos no localStorage:", e);
    }
  }

  if (Array.isArray(customStyles)) {
    try {
      if (strategy === "replace") {
        localStorage.setItem("prescmed_custom_styles", JSON.stringify(customStyles));
      } else if (customStyles.length > 0) {
        const existing = loadLocalCustomStyles();
        const mergedMap = new Map<string, PrescriptionStyle>();
        existing.forEach((s) => mergedMap.set(s.id, s));
        customStyles.forEach((s) => mergedMap.set(s.id, s));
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
    doctorProfile,
    activeContextId,
  };
}
