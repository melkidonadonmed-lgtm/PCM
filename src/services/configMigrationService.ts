import type { HospitalBedPatientRecord } from "../core/domain/clinicalEntities";
import {
  ACTIVE_CONTEXT_STORAGE_KEY,
  createDefaultNationalWorkContexts,
  isUntouchedLegacyPresetTemplate,
  LEGACY_ACTIVE_CONTEXT_STORAGE_KEY,
  normalizeSavedDocument,
  normalizeWorkContext,
} from "../utils/prescriptionConfig";
import { db } from "./db";

export interface BootMigrationSummary {
  migratedActiveContextKey: boolean;
  migratedHospitalBedsFromLocalStorage: number;
  normalizedContexts: number;
  seededDefaultContexts: boolean;
  normalizedDocuments: number;
  purgedLegacyTemplates: string[];
  migratedHospitalBedsClinicId: number;
  taggedDemoSeedBeds: number;
}

type TombstoneRecorder = (ids: string[]) => void;

let bootMigrationPromise: Promise<BootMigrationSummary> | null = null;
let tombstoneRecorder: TombstoneRecorder | null = null;
let migrationInFlight = false;

export function isBootMigrationRunning(): boolean {
  return migrationInFlight;
}

/**
 * Permite que o `cloudSyncManager` receba os IDs dos presets legados purgados
 * sem criar dependência circular de módulos.
 */
export function registerMigrationTombstoneRecorder(recorder: TombstoneRecorder): void {
  tombstoneRecorder = recorder;
}

/** Reseta o singleton (exclusivo para testes determinísticos). */
export function resetBootMigrationForTests(): void {
  bootMigrationPromise = null;
}

function migrateActiveContextStorageKey(): boolean {
  if (typeof window === "undefined" || !window.localStorage) return false;
  try {
    const legacy = window.localStorage.getItem(LEGACY_ACTIVE_CONTEXT_STORAGE_KEY);
    const current = window.localStorage.getItem(ACTIVE_CONTEXT_STORAGE_KEY);
    if (legacy && !current) {
      window.localStorage.setItem(ACTIVE_CONTEXT_STORAGE_KEY, legacy);
      window.localStorage.removeItem(LEGACY_ACTIVE_CONTEXT_STORAGE_KEY);
      return true;
    }
    if (legacy) {
      window.localStorage.removeItem(LEGACY_ACTIVE_CONTEXT_STORAGE_KEY);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

const LEGACY_HOSPITAL_BEDS_STORAGE_KEY = "prescmed_hospital_beds_v3"; // gitleaks:allow

async function migrateHospitalBedsFromLocalStorage(): Promise<number> {
  if (typeof window === "undefined" || !window.localStorage || typeof indexedDB === "undefined") {
    return 0;
  }
  try {
    const raw = window.localStorage.getItem(LEGACY_HOSPITAL_BEDS_STORAGE_KEY);
    if (!raw) return 0;

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      window.localStorage.removeItem(LEGACY_HOSPITAL_BEDS_STORAGE_KEY);
      return 0;
    }

    const existingBeds = await db.hospitalBeds.toArray();
    const existingIds = new Set(existingBeds.map((b) => b.id));
    const toInsert = (parsed as HospitalBedPatientRecord[]).filter(
      (b) => b && typeof b === "object" && typeof b.id === "string" && !existingIds.has(b.id),
    );
    if (toInsert.length > 0) {
      await db.hospitalBeds.bulkPut(toInsert);
    }
    window.localStorage.removeItem(LEGACY_HOSPITAL_BEDS_STORAGE_KEY);
    return toInsert.length;
  } catch {
    return 0;
  }
}

async function runBootMigrationInternal(): Promise<BootMigrationSummary> {
  const summary: BootMigrationSummary = {
    migratedActiveContextKey: migrateActiveContextStorageKey(),
    migratedHospitalBedsFromLocalStorage: 0,
    normalizedContexts: 0,
    seededDefaultContexts: false,
    normalizedDocuments: 0,
    purgedLegacyTemplates: [],
    migratedHospitalBedsClinicId: 0,
    taggedDemoSeedBeds: 0,
  };

  if (typeof indexedDB === "undefined") {
    return summary;
  }

  migrationInFlight = true;
  try {
    await db.open();
    summary.migratedHospitalBedsFromLocalStorage = await migrateHospitalBedsFromLocalStorage();

    // 1. Normalizar WorkContexts preservando updatedAt original (não atropela LWW remoto)
    const rawContexts = await db.workContexts.toArray();
    if (rawContexts.length === 0) {
      const defaults = createDefaultNationalWorkContexts();
      await db.workContexts.bulkPut(defaults);
      summary.seededDefaultContexts = true;
    } else {
      const toUpdate = [];
      for (const ctx of rawContexts) {
        const normalized = normalizeWorkContext(ctx);
        if (JSON.stringify(normalized) !== JSON.stringify(ctx)) {
          toUpdate.push(normalized);
        }
      }
      if (toUpdate.length > 0) {
        // bulkPut direto com timestamps originais preservados (hooks suprimidos durante migração)
        await db.workContexts.bulkPut(toUpdate);
        summary.normalizedContexts = toUpdate.length;
      }
    }

    // 2. Purgar os 7 presets legados intactos (ID + createdAt <= 1727500000010 + hash estrutural)
    //    e normalizar documentKind / contextId nos documentos remanescentes.
    const rawDocs = await db.savedDocuments.toArray();
    const docsToDelete: string[] = [];
    const docsToNormalize = [];

    for (const doc of rawDocs) {
      if (isUntouchedLegacyPresetTemplate(doc)) {
        docsToDelete.push(doc.id);
        continue;
      }
      const normalized = normalizeSavedDocument(doc);
      if (JSON.stringify(normalized) !== JSON.stringify(doc)) {
        docsToNormalize.push(normalized);
      }
    }

    if (docsToDelete.length > 0) {
      await db.savedDocuments.bulkDelete(docsToDelete);
      summary.purgedLegacyTemplates = docsToDelete;
      if (tombstoneRecorder) {
        tombstoneRecorder(docsToDelete);
      }
    }

    if (docsToNormalize.length > 0) {
      await db.savedDocuments.bulkPut(docsToNormalize);
      summary.normalizedDocuments = docsToNormalize.length;
    }

    // 3. Backfill v5 em leitos hospitalares (estritamente APÓS normalização/seed de WorkContexts)
    //    Nunca atribui leitos hospitalares ao contexto padrão de UBS; usa primeiro contexto hospitalar/estadual ou "unassigned".
    const currentContexts = await db.workContexts.toArray();
    const hospitalFallbackCtx =
      currentContexts.find((c) => c.id === "ctx-hospital") ||
      currentContexts.find((c) => c.sphere === "state") ||
      currentContexts.find((c) => /hosp|enferm|upa|pronto/i.test(c.name || ""));
    const targetHospitalClinicId = hospitalFallbackCtx?.id || "unassigned";

    const existingBeds = await db.hospitalBeds.toArray();
    const bedsToUpdate: HospitalBedPatientRecord[] = [];
    for (const bed of existingBeds) {
      const looksLikeDemoSeed =
        (bed.id === "bed-110-15" &&
          bed.wardAndBed === "110-15" &&
          bed.patientNameOrInitials === "M. A. S. (Pront. 48291)") ||
        (bed.id === "bed-204-02" &&
          bed.wardAndBed === "204-02" &&
          bed.patientNameOrInitials === "R. F. O. (Pront. 51092)");
      const nextIsDemo = bed.isDemoSeed ?? (looksLikeDemoSeed ? true : undefined);
      const nextClinicId = bed.clinicId?.trim() || targetHospitalClinicId;

      const changed =
        bed.clinicId !== nextClinicId ||
        (nextIsDemo !== undefined && bed.isDemoSeed !== nextIsDemo);
      if (changed) {
        bedsToUpdate.push({
          ...bed,
          clinicId: nextClinicId,
          ...(nextIsDemo !== undefined ? { isDemoSeed: nextIsDemo } : {}),
        });
        if (!bed.clinicId?.trim()) summary.migratedHospitalBedsClinicId += 1;
        if (nextIsDemo && !bed.isDemoSeed) summary.taggedDemoSeedBeds += 1;
      }
    }
    if (bedsToUpdate.length > 0) {
      await db.hospitalBeds.bulkPut(bedsToUpdate);
    }
  } catch (err) {
    console.warn("[ConfigMigration] Falha controlada na migração inicial:", err);
  } finally {
    migrationInFlight = false;
  }

  return summary;
}

/**
 * Barreira idempotente de boot (Promise singleton).
 * Aguardada por `useWorkContext` e `cloudSyncManager.runFullSync()` antes de ler/sincronizar.
 */
export function ensureBootMigration(): Promise<BootMigrationSummary> {
  if (!bootMigrationPromise) {
    bootMigrationPromise = runBootMigrationInternal();
  }
  return bootMigrationPromise;
}
