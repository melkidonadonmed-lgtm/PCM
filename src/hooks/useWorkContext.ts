import { useCallback, useEffect, useState } from "react";
import type { VaultOutboxEntry } from "../core/domain/patientDomain";
import { clinicalRepository } from "../core/storage/clinicalRepository";
import { buildOutboxKey } from "../core/storage/patientEncounterStore";
import { dispatchHospitalBedsSyncedEvent } from "../hooks/patientEncounterEventBus";
import {
  PRESCRIPTION_MODELS_SYNCED_EVENT,
  WORK_CONTEXTS_SYNCED_EVENT,
} from "../services/cloud/cloudSyncManager";
import { ensureBootMigration } from "../services/configMigrationService";
import { db } from "../services/db";
import type { WorkContext } from "../types";
import {
  ACTIVE_CONTEXT_STORAGE_KEY,
  createDefaultNationalWorkContexts,
  normalizeWorkContext,
} from "../utils/prescriptionConfig";

export function useWorkContext(_doctorProfile?: {
  crm?: string;
  uf?: string;
  rqe?: string;
  specialty?: string;
}) {
  const [contexts, setContexts] = useState<WorkContext[]>([]);
  const [activeContext, setActiveContext] = useState<WorkContext | null>(null);
  const [loading, setLoading] = useState(true);

  const loadContexts = useCallback(async () => {
    try {
      await ensureBootMigration();
      await db.open();

      let allContexts = (await db.workContexts.toArray()).map((c) => normalizeWorkContext(c));

      if (allContexts.length === 0) {
        const defaults = createDefaultNationalWorkContexts();
        await db.workContexts.bulkPut(defaults);
        allContexts = defaults;
      }

      setContexts((prev) => {
        if (
          prev.length === allContexts.length &&
          prev.every(
            (c, idx) =>
              c.id === allContexts[idx]?.id && c.updatedAt === allContexts[idx]?.updatedAt,
          )
        ) {
          return prev;
        }
        return allContexts;
      });

      const savedActiveId =
        typeof window !== "undefined" && window.localStorage
          ? window.localStorage.getItem(ACTIVE_CONTEXT_STORAGE_KEY)
          : null;
      const matched =
        allContexts.find((c) => c.id === savedActiveId) ||
        allContexts.find((c) => c.isDefault) ||
        allContexts[0];

      setActiveContext((prev) => {
        if (prev && matched && prev.id === matched.id && prev.updatedAt === matched.updatedAt) {
          return prev;
        }
        return matched || null;
      });
    } catch (err) {
      console.error("Erro ao carregar WorkContexts do IndexedDB:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadContexts();
    if (typeof window === "undefined") return undefined;
    const handleRemoteSync = () => {
      void loadContexts();
    };
    window.addEventListener(WORK_CONTEXTS_SYNCED_EVENT, handleRemoteSync);
    return () => window.removeEventListener(WORK_CONTEXTS_SYNCED_EVENT, handleRemoteSync);
  }, [loadContexts]);

  const switchContext = useCallback(
    (contextId: string) => {
      const selected = contexts.find((c) => c.id === contextId);
      if (selected) {
        setActiveContext(selected);
        try {
          localStorage.setItem(ACTIVE_CONTEXT_STORAGE_KEY, selected.id);
        } catch {
          // Ignora falha em modo privado
        }
      }
    },
    [contexts],
  );

  const saveContext = useCallback(
    async (context: WorkContext): Promise<void> => {
      const now = Date.now();
      const normalized = normalizeWorkContext({
        ...context,
        updatedAt: now,
      });

      if (normalized.isDefault) {
        const others = (await db.workContexts.toArray())
          .filter((c) => c.id !== normalized.id && c.isDefault)
          .map((c) => normalizeWorkContext({ ...c, isDefault: false, updatedAt: now }));
        if (others.length > 0) {
          await db.workContexts.bulkPut(others);
        }
      }

      await db.workContexts.put(normalized);
      await loadContexts();
    },
    [loadContexts],
  );

  const createContext = useCallback(
    async (
      draft: Omit<WorkContext, "id" | "createdAt" | "updatedAt"> & { id?: string },
      options?: { activate?: boolean },
    ): Promise<WorkContext> => {
      const now = Date.now();
      const id = draft.id?.trim() || `ctx-${now}-${Math.random().toString(36).slice(2, 6)}`;
      const created = normalizeWorkContext({
        ...draft,
        id,
        createdAt: now,
        updatedAt: now,
      } as WorkContext);

      if (created.isDefault) {
        const others = (await db.workContexts.toArray())
          .filter((c) => c.isDefault)
          .map((c) => normalizeWorkContext({ ...c, isDefault: false, updatedAt: now }));
        if (others.length > 0) {
          await db.workContexts.bulkPut(others);
        }
      }

      await db.workContexts.put(created);
      if (options?.activate) {
        try {
          localStorage.setItem(ACTIVE_CONTEXT_STORAGE_KEY, created.id);
        } catch {
          // Ignora falha de quota
        }
      }
      await loadContexts();
      return created;
    },
    [loadContexts],
  );

  const deleteContext = useCallback(
    async (contextId: string): Promise<boolean> => {
      const existing = await db.workContexts.toArray();
      if (existing.length <= 1) {
        return false;
      }
      const target = existing.find((c) => c.id === contextId);
      if (!target) return false;

      const remaining = existing.filter((c) => c.id !== contextId);
      const nextFallback = remaining.find((c) => c.isDefault) || remaining[0];
      const fallbackClinicId = nextFallback?.id || "unassigned";

      const promotedAt = Date.now();
      let promotedModels = false;
      let reparentedBeds = false;

      await db.transaction(
        "rw",
        [
          db.workContexts,
          db.savedDocuments,
          db.hospitalBeds,
          db.patients,
          db.encounters,
          db.vaultOutbox,
        ],
        async () => {
          await db.workContexts.delete(contextId);
          const outboxEntries: VaultOutboxEntry[] = [];

          const orphanedDocs = await db.savedDocuments
            .where("contextId")
            .equals(contextId)
            .toArray();
          if (orphanedDocs.length > 0) {
            promotedModels = true;
            await db.savedDocuments.bulkPut(
              orphanedDocs.map((doc) => ({
                ...doc,
                contextId: "global",
                updatedAt: Math.max(doc.updatedAt || 0, promotedAt),
              })),
            );
          }

          const orphanedBeds = await db.hospitalBeds.where("clinicId").equals(contextId).toArray();
          if (orphanedBeds.length > 0) {
            reparentedBeds = true;
            const nextBeds = orphanedBeds.map((bed) => ({
              ...bed,
              clinicId: fallbackClinicId,
              updatedAt: Math.max(bed.updatedAt || 0, promotedAt),
            }));
            await db.hospitalBeds.bulkPut(nextBeds);
            for (const bed of nextBeds) {
              if (!bed.isDemoSeed) {
                outboxEntries.push({
                  key: buildOutboxKey("hospital_bed", bed.id),
                  entityType: "hospital_bed",
                  entityId: bed.id,
                  op: "upsert",
                  updatedAt: bed.updatedAt,
                });
              }
            }
          }

          const clinicPatients = await db.patients.where("clinicIds").equals(contextId).toArray();
          if (clinicPatients.length > 0) {
            const nextPatients = clinicPatients.map((pat) => {
              const nextClinicIds = pat.clinicIds.filter((cid) => cid !== contextId);
              if (nextClinicIds.length === 0) nextClinicIds.push(fallbackClinicId);
              return {
                ...pat,
                clinicIds: nextClinicIds,
                primaryClinicId:
                  pat.primaryClinicId === contextId ? nextClinicIds[0] : pat.primaryClinicId,
                updatedAt: Math.max(pat.updatedAt || 0, promotedAt),
              };
            });
            await db.patients.bulkPut(nextPatients);
            for (const pat of nextPatients) {
              outboxEntries.push({
                key: buildOutboxKey("patient", pat.id),
                entityType: "patient",
                entityId: pat.id,
                op: "upsert",
                updatedAt: pat.updatedAt,
              });
            }
          }

          const clinicEncounters = await db.encounters
            .filter((e) => (e.clinicId || e.workContextId) === contextId)
            .toArray();
          if (clinicEncounters.length > 0) {
            const nextEncounters = clinicEncounters.map((enc) => ({
              ...enc,
              clinicId: fallbackClinicId,
              workContextId: fallbackClinicId,
              updatedAt: Math.max(enc.updatedAt || 0, promotedAt),
            }));
            await db.encounters.bulkPut(nextEncounters);
            for (const enc of nextEncounters) {
              outboxEntries.push({
                key: buildOutboxKey("encounter", enc.id),
                entityType: "encounter",
                entityId: enc.id,
                op: "upsert",
                updatedAt: enc.updatedAt,
              });
            }
          }

          if (outboxEntries.length > 0) {
            await db.vaultOutbox.bulkPut(outboxEntries);
          }
        },
      );

      if (target.isDefault && nextFallback && !nextFallback.isDefault) {
        await db.workContexts.put(
          normalizeWorkContext({ ...nextFallback, isDefault: true, updatedAt: Date.now() }),
        );
      }

      if (promotedModels && typeof window !== "undefined" && typeof Event === "function") {
        window.dispatchEvent(new Event(PRESCRIPTION_MODELS_SYNCED_EVENT));
      }
      if (reparentedBeds) {
        clinicalRepository.clearHospitalBedsSessionCache?.();
        dispatchHospitalBedsSyncedEvent();
      }

      try {
        const currentSavedId = localStorage.getItem(ACTIVE_CONTEXT_STORAGE_KEY);
        if (currentSavedId === contextId && nextFallback) {
          localStorage.setItem(ACTIVE_CONTEXT_STORAGE_KEY, nextFallback.id);
        }
      } catch {
        // Ignora falha em modo privado
      }

      await loadContexts();
      return true;
    },
    [loadContexts],
  );

  const clearContextsState = useCallback(() => {
    setContexts([]);
    setActiveContext(null);
  }, []);

  return {
    contexts,
    activeContext,
    switchContext,
    saveContext,
    createContext,
    deleteContext,
    loadContexts,
    clearContextsState,
    loading,
  };
}
