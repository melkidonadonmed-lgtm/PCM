import { dispatchVaultOutboxChangedEvent } from "../../hooks/patientEncounterEventBus";
import { ensureBootMigration, isBootMigrationRunning } from "../../services/configMigrationService";
import { db } from "../../services/db";
import { diffLocalCalendarDays } from "../../utils/clinical/pediatricAndIdGuards";
import { dataLocalISO } from "../../utils/documentoClinico";
import type { ClinicalEncounterEntity } from "../domain/clinicalEntities";
import {
  normalizePatientSearchName,
  type PatientEntity,
  type VaultEntityType,
  type VaultOutboxEntry,
} from "../domain/patientDomain";

export interface StoreMutationOptions {
  fromRemoteSync?: boolean;
  skipOutbox?: boolean;
}

export interface PatientEncounterBackend {
  listAllPatients(): Promise<PatientEntity[]>;
  listPatientsByClinic?(clinicId: string): Promise<PatientEntity[]>;
  findPatientByIdentifier?(params: {
    cpfNormalized?: string;
    cnsNormalized?: string;
  }): Promise<PatientEntity | undefined>;
  getPatient(id: string): Promise<PatientEntity | undefined>;
  putPatient(entity: PatientEntity): Promise<void>;
  deletePatient(id: string): Promise<void>;
  listEncountersByClinicDate(clinicId: string, dateIso: string): Promise<ClinicalEncounterEntity[]>;
  listOpenEncounters?(): Promise<ClinicalEncounterEntity[]>;
  listAllEncounters(): Promise<ClinicalEncounterEntity[]>;
  listEncountersByPatient(patientId: string): Promise<ClinicalEncounterEntity[]>;
  getEncounter(id: string): Promise<ClinicalEncounterEntity | undefined>;
  putEncounter(entity: ClinicalEncounterEntity): Promise<void>;
  deleteEncounter(id: string): Promise<void>;
  runFinalizeTransaction(
    encounter: ClinicalEncounterEntity,
    patient: PatientEntity | null,
    outboxItems: VaultOutboxEntry[],
  ): Promise<void>;
  putOutbox(entry: VaultOutboxEntry): Promise<void>;
  listOutbox(): Promise<VaultOutboxEntry[]>;
  deleteOutboxKeys(keys: readonly string[]): Promise<void>;
  clearOutbox(): Promise<void>;
}

export function buildOutboxKey(entityType: VaultEntityType, entityId: string): string {
  const prefix = entityType === "patient" ? "pat" : entityType === "encounter" ? "enc" : "bed";
  return `${prefix}_${entityId}`;
}

function createDexieBackend(): PatientEncounterBackend {
  const hasIdb = () => typeof indexedDB !== "undefined";
  return {
    listAllPatients: async () => {
      if (!hasIdb()) return [];
      await ensureBootMigration();
      return db.patients.toArray();
    },
    listPatientsByClinic: async (clinicId) => {
      if (!hasIdb()) return [];
      await ensureBootMigration();
      return db.patients.where("clinicIds").equals(clinicId).toArray();
    },
    findPatientByIdentifier: async ({ cpfNormalized, cnsNormalized }) => {
      if (!hasIdb()) return undefined;
      await ensureBootMigration();
      if (cnsNormalized) {
        const byCns = await db.patients.where("cnsNormalized").equals(cnsNormalized).first();
        if (byCns) return byCns;
      }
      if (cpfNormalized) {
        const byCpf = await db.patients.where("cpfNormalized").equals(cpfNormalized).first();
        if (byCpf) return byCpf;
      }
      return undefined;
    },
    getPatient: async (id) => {
      if (!hasIdb()) return undefined;
      await ensureBootMigration();
      return db.patients.get(id);
    },
    putPatient: async (entity) => {
      if (!hasIdb()) return;
      await ensureBootMigration();
      await db.patients.put(entity);
    },
    deletePatient: async (id) => {
      if (!hasIdb()) return;
      await ensureBootMigration();
      await db.patients.delete(id);
    },
    listEncountersByClinicDate: async (clinicId, dateIso) => {
      if (!hasIdb()) return [];
      await ensureBootMigration();
      return db.encounters.where("[clinicId+dateIso]").equals([clinicId, dateIso]).toArray();
    },
    listOpenEncounters: async () => {
      if (!hasIdb()) return [];
      await ensureBootMigration();
      return db.encounters.where("status").anyOf(["waiting", "in_progress"]).toArray();
    },
    listAllEncounters: async () => {
      if (!hasIdb()) return [];
      await ensureBootMigration();
      return db.encounters.toArray();
    },
    listEncountersByPatient: async (patientId) => {
      if (!hasIdb()) return [];
      await ensureBootMigration();
      return db.encounters
        .where("[patientId+startedAt]")
        .between([patientId, Number.MIN_SAFE_INTEGER], [patientId, Number.MAX_SAFE_INTEGER])
        .reverse()
        .toArray()
        .catch(() => db.encounters.where("patientId").equals(patientId).toArray());
    },
    getEncounter: (id) => (hasIdb() ? db.encounters.get(id) : Promise.resolve(undefined)),
    putEncounter: async (entity) => {
      if (hasIdb()) await db.encounters.put(entity);
    },
    deleteEncounter: async (id) => {
      if (hasIdb()) await db.encounters.delete(id);
    },
    runFinalizeTransaction: async (encounter, patient, outboxItems) => {
      if (!hasIdb()) return;
      await db.transaction("rw", db.encounters, db.patients, db.vaultOutbox, async () => {
        await db.encounters.put(encounter);
        if (patient) {
          await db.patients.put(patient);
        }
        if (outboxItems.length > 0) {
          await db.vaultOutbox.bulkPut(outboxItems);
        }
      });
    },
    putOutbox: async (entry) => {
      if (hasIdb()) await db.vaultOutbox.put(entry);
    },
    listOutbox: () =>
      hasIdb() ? db.vaultOutbox.orderBy("updatedAt").toArray() : Promise.resolve([]),
    deleteOutboxKeys: async (keys) => {
      if (hasIdb() && keys.length > 0) await db.vaultOutbox.bulkDelete([...keys]);
    },
    clearOutbox: async () => {
      if (hasIdb()) await db.vaultOutbox.clear();
    },
  };
}

export function createInMemoryPatientEncounterBackend(): PatientEncounterBackend {
  const patients = new Map<string, PatientEntity>();
  const encounters = new Map<string, ClinicalEncounterEntity>();
  const outbox = new Map<string, VaultOutboxEntry>();

  return {
    listAllPatients: async () => Array.from(patients.values()),
    getPatient: async (id) => patients.get(id),
    putPatient: async (entity) => {
      patients.set(entity.id, entity);
    },
    deletePatient: async (id) => {
      patients.delete(id);
    },
    listEncountersByClinicDate: async (clinicId, dateIso) =>
      Array.from(encounters.values()).filter(
        (e) => e.clinicId === clinicId && e.dateIso === dateIso,
      ),
    listAllEncounters: async () => Array.from(encounters.values()),
    listEncountersByPatient: async (patientId) =>
      Array.from(encounters.values()).filter((e) => (e.patientId ?? e.patient?.id) === patientId),
    getEncounter: async (id) => encounters.get(id),
    putEncounter: async (entity) => {
      encounters.set(entity.id, entity);
    },
    deleteEncounter: async (id) => {
      encounters.delete(id);
    },
    runFinalizeTransaction: async (encounter, patient, outboxItems) => {
      encounters.set(encounter.id, encounter);
      if (patient) patients.set(patient.id, patient);
      for (const item of outboxItems) {
        outbox.set(item.key, item);
      }
    },
    putOutbox: async (entry) => {
      outbox.set(entry.key, entry);
    },
    listOutbox: async () => Array.from(outbox.values()).sort((a, b) => a.updatedAt - b.updatedAt),
    deleteOutboxKeys: async (keys) => {
      for (const k of keys) outbox.delete(k);
    },
    clearOutbox: async () => {
      outbox.clear();
    },
  };
}

function shouldEnqueueOutbox(options?: StoreMutationOptions): boolean {
  if (options?.fromRemoteSync || options?.skipOutbox || isBootMigrationRunning()) {
    return false;
  }
  return true;
}

export class PatientEncounterStore {
  constructor(private readonly backend: PatientEncounterBackend = createDexieBackend()) {}

  async enqueueOutbox(
    entityType: VaultEntityType,
    entityId: string,
    op: "upsert" | "delete",
    updatedAt = Date.now(),
  ): Promise<void> {
    await this.backend.putOutbox({
      key: buildOutboxKey(entityType, entityId),
      entityType,
      entityId,
      op,
      updatedAt,
    });
    dispatchVaultOutboxChangedEvent();
  }

  async findPatientByNormalizedIdentifier(params: {
    cpfNormalized?: string;
    cnsNormalized?: string;
  }): Promise<PatientEntity | null> {
    if (!params.cpfNormalized && !params.cnsNormalized) return null;
    if (this.backend.findPatientByIdentifier) {
      return (await this.backend.findPatientByIdentifier(params)) ?? null;
    }
    const all = await this.backend.listAllPatients();
    if (params.cnsNormalized) {
      const byCns = all.find((p) => p.cnsNormalized === params.cnsNormalized);
      if (byCns) return byCns;
    }
    if (params.cpfNormalized) {
      const byCpf = all.find((p) => p.cpfNormalized === params.cpfNormalized);
      if (byCpf) return byCpf;
    }
    return null;
  }

  async listPatients(options?: {
    clinicId?: string;
    query?: string;
    includeArchived?: boolean;
  }): Promise<PatientEntity[]> {
    const all =
      options?.clinicId && this.backend.listPatientsByClinic
        ? await this.backend.listPatientsByClinic(options.clinicId)
        : await this.backend.listAllPatients();
    const q = normalizePatientSearchName(options?.query ?? "");
    const qDigits = (options?.query ?? "").replace(/\D/g, "");
    return all
      .filter((p) => {
        if (!options?.includeArchived && p.archived) return false;
        if (options?.clinicId && !(p.clinicIds ?? []).includes(options.clinicId)) {
          return false;
        }
        if (!q && !qDigits) return true;
        if (q && p.normalizedName.includes(q)) return true;
        if (qDigits.length >= 3) {
          const docDigits = (p.documentNumber ?? "").replace(/\D/g, "");
          if (
            p.cpfNormalized?.includes(qDigits) ||
            p.cnsNormalized?.includes(qDigits) ||
            docDigits.includes(qDigits)
          ) {
            return true;
          }
        }
        return false;
      })
      .sort((a, b) => (b.lastEncounterAt ?? b.updatedAt) - (a.lastEncounterAt ?? a.updatedAt));
  }

  async getPatientById(id: string): Promise<PatientEntity | null> {
    return (await this.backend.getPatient(id)) ?? null;
  }

  async upsertPatient(
    entity: PatientEntity,
    options?: StoreMutationOptions,
  ): Promise<PatientEntity> {
    const stamped: PatientEntity = {
      ...entity,
      normalizedName: normalizePatientSearchName(entity.name),
      primaryClinicId: entity.primaryClinicId || "ctx-ubs",
      clinicIds:
        entity.clinicIds && entity.clinicIds.length > 0
          ? Array.from(new Set(entity.clinicIds))
          : [entity.primaryClinicId || "ctx-ubs"],
      updatedAt: entity.updatedAt || Date.now(),
    };
    await this.backend.putPatient(stamped);
    if (shouldEnqueueOutbox(options)) {
      await this.enqueueOutbox("patient", stamped.id, "upsert", stamped.updatedAt);
    }
    return stamped;
  }

  async deletePatient(id: string, options?: StoreMutationOptions): Promise<void> {
    await this.backend.deletePatient(id);
    if (shouldEnqueueOutbox(options)) {
      await this.enqueueOutbox("patient", id, "delete");
    }
  }

  async listEncountersByClinicAndDate(
    clinicId: string,
    dateIso: string = dataLocalISO(),
  ): Promise<ClinicalEncounterEntity[]> {
    const safeClinic = clinicId || "unassigned";
    const rows = await this.backend.listEncountersByClinicDate(safeClinic, dateIso);
    return rows.sort((a, b) => {
      const orderDiff = (a.queueOrderIndex ?? 0) - (b.queueOrderIndex ?? 0);
      return orderDiff !== 0 ? orderDiff : a.startedAt - b.startedAt;
    });
  }

  async listCarryoverActiveEncounters(
    clinicId: string,
    todayIso: string = dataLocalISO(),
  ): Promise<ClinicalEncounterEntity[]> {
    const safeClinic = clinicId || "unassigned";
    const openRows = this.backend.listOpenEncounters
      ? await this.backend.listOpenEncounters()
      : await this.backend.listAllEncounters();
    return openRows
      .filter((e) => {
        if ((e.clinicId || e.workContextId) !== safeClinic) return false;
        if (e.status !== "waiting" && e.status !== "in_progress") return false;
        if (!e.dateIso || e.dateIso >= todayIso) return false;
        const diff = diffLocalCalendarDays(e.dateIso, todayIso);
        return diff !== null && diff >= 1 && diff <= 2;
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async listEncountersByPatient(
    patientId: string,
    options?: { clinicId?: string },
  ): Promise<ClinicalEncounterEntity[]> {
    const rows = await this.backend.listEncountersByPatient(patientId);
    return rows
      .filter((e) => {
        if (options?.clinicId && (e.clinicId || e.workContextId) !== options.clinicId) {
          return false;
        }
        const hasClinicalData =
          e.prescriptionItems.length > 0 ||
          e.selectedExams.length > 0 ||
          Boolean(e.certificate?.observations?.trim()) ||
          Boolean(e.referral?.reason?.trim()) ||
          Boolean(e.susDraftSnapshot) ||
          Boolean(e.editorDocumentSnapshot?.contentHtml?.trim());
        return e.status !== "waiting" || hasClinicalData;
      })
      .sort((a, b) => b.startedAt - a.startedAt);
  }

  async getEncounterById(id: string): Promise<ClinicalEncounterEntity | null> {
    return (await this.backend.getEncounter(id)) ?? null;
  }

  async saveEncounter(
    encounter: ClinicalEncounterEntity,
    options?: StoreMutationOptions,
  ): Promise<ClinicalEncounterEntity> {
    if (!options?.fromRemoteSync) {
      const existing = await this.backend.getEncounter(encounter.id);
      if (
        existing &&
        (existing.status === "finalized" ||
          existing.status === "signed" ||
          existing.status === "voided")
      ) {
        return existing;
      }
    }
    const now = Date.now();
    const normalized: ClinicalEncounterEntity = {
      ...encounter,
      clinicId: encounter.clinicId || encounter.workContextId || "unassigned",
      dateIso: encounter.dateIso || dataLocalISO(),
      startedAt: Number.isFinite(encounter.startedAt) ? encounter.startedAt : now,
      updatedAt: options?.fromRemoteSync ? encounter.updatedAt || now : now,
    };
    await this.backend.putEncounter(normalized);
    if (shouldEnqueueOutbox(options)) {
      await this.enqueueOutbox("encounter", normalized.id, "upsert", normalized.updatedAt);
    }
    return normalized;
  }

  async finalizeEncounterAtomic(
    encounter: ClinicalEncounterEntity,
    options?: StoreMutationOptions & { updatedPatient?: PatientEntity },
  ): Promise<ClinicalEncounterEntity> {
    const existingEnc = await this.backend.getEncounter(encounter.id);
    if (
      !options?.fromRemoteSync &&
      existingEnc &&
      (existingEnc.status === "finalized" ||
        existingEnc.status === "signed" ||
        existingEnc.status === "voided")
    ) {
      return existingEnc;
    }
    const now = Date.now();
    const finalized: ClinicalEncounterEntity = {
      ...encounter,
      clinicId: encounter.clinicId || encounter.workContextId || "unassigned",
      dateIso: encounter.dateIso || dataLocalISO(),
      startedAt: Number.isFinite(encounter.startedAt) ? encounter.startedAt : now,
      status: "finalized",
      finalizedAt: encounter.finalizedAt ?? now,
      closedAt: encounter.closedAt ?? now,
      updatedAt: now,
    };

    let updatedPatient: PatientEntity | null = options?.updatedPatient
      ? {
          ...options.updatedPatient,
          normalizedName: normalizePatientSearchName(options.updatedPatient.name),
          lastEncounterAt: now,
          updatedAt: now,
        }
      : null;
    if (!updatedPatient && finalized.patientId) {
      const existingPatient = await this.backend.getPatient(finalized.patientId);
      if (existingPatient) {
        updatedPatient = {
          ...existingPatient,
          lastEncounterAt: now,
          updatedAt: now,
        };
      }
    }

    const outboxItems: VaultOutboxEntry[] = [];
    if (shouldEnqueueOutbox(options)) {
      outboxItems.push({
        key: buildOutboxKey("encounter", finalized.id),
        entityType: "encounter",
        entityId: finalized.id,
        op: "upsert",
        updatedAt: now,
      });
      if (updatedPatient) {
        outboxItems.push({
          key: buildOutboxKey("patient", updatedPatient.id),
          entityType: "patient",
          entityId: updatedPatient.id,
          op: "upsert",
          updatedAt: now,
        });
      }
    }

    await this.backend.runFinalizeTransaction(finalized, updatedPatient, outboxItems);
    if (outboxItems.length > 0) {
      dispatchVaultOutboxChangedEvent();
    }
    return finalized;
  }

  async voidEncounter(
    id: string,
    reason: string,
    options?: StoreMutationOptions,
  ): Promise<ClinicalEncounterEntity | null> {
    const existing = await this.backend.getEncounter(id);
    if (!existing) return null;
    const now = Date.now();
    const voided: ClinicalEncounterEntity = {
      ...existing,
      status: "voided",
      voidedAt: now,
      voidReason: reason.trim(),
      updatedAt: now,
    };
    await this.backend.putEncounter(voided);
    if (shouldEnqueueOutbox(options)) {
      await this.enqueueOutbox("encounter", voided.id, "upsert", now);
    }
    return voided;
  }

  async deleteEncounter(id: string, options?: StoreMutationOptions): Promise<void> {
    const existing = await this.backend.getEncounter(id);
    if (
      existing &&
      (existing.status === "finalized" ||
        existing.status === "signed" ||
        existing.status === "voided")
    ) {
      throw new Error(
        "Atendimento finalizado ou anulado não pode ser excluído por rastreabilidade médico-legal.",
      );
    }
    await this.backend.deleteEncounter(id);
    if (shouldEnqueueOutbox(options)) {
      await this.enqueueOutbox("encounter", id, "delete");
    }
  }

  listOutboxEntries(): Promise<VaultOutboxEntry[]> {
    return this.backend.listOutbox();
  }

  clearOutboxKeys(keys: readonly string[]): Promise<void> {
    return this.backend.deleteOutboxKeys(keys);
  }
}

export const patientEncounterStore = new PatientEncounterStore();
