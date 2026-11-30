import { db } from './db';
import {
  ACTIVE_CONTEXT_STORAGE_KEY,
  LEGACY_ACTIVE_CONTEXT_STORAGE_KEY,
  createDefaultNationalWorkContexts,
  isUntouchedLegacyPresetTemplate,
  normalizeSavedDocument,
  normalizeWorkContext,
} from '../utils/prescriptionConfig';

export interface BootMigrationSummary {
  migratedActiveContextKey: boolean;
  normalizedContexts: number;
  seededDefaultContexts: boolean;
  normalizedDocuments: number;
  purgedLegacyTemplates: string[];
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
  if (typeof window === 'undefined' || !window.localStorage) return false;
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

async function runBootMigrationInternal(): Promise<BootMigrationSummary> {
  const summary: BootMigrationSummary = {
    migratedActiveContextKey: migrateActiveContextStorageKey(),
    normalizedContexts: 0,
    seededDefaultContexts: false,
    normalizedDocuments: 0,
    purgedLegacyTemplates: [],
  };

  if (typeof indexedDB === 'undefined') {
    return summary;
  }

  migrationInFlight = true;
  try {
    await db.open();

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
  } catch (err) {
    console.warn('[ConfigMigration] Falha controlada na migração inicial:', err);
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
