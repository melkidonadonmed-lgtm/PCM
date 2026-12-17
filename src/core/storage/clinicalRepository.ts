import { ensureBootMigration, isBootMigrationRunning } from "../../services/configMigrationService";
import { db } from "../../services/db";
import { STORAGE_QUOTA_EXCEEDED_EVENT, storageService } from "../../services/storageService";
import type {
  DoctorProfile,
  Patient,
  PrescriptionItem,
  SavedDocument,
  WorkContext,
} from "../../types";
import {
  CLINICAL_MODULES_REGISTRY,
  type ClinicalEncounterEntity,
  type ClinicalModuleDescriptor,
  type ClinicalModuleId,
  type EvolutionSoapEntity,
  type HospitalAdmissionEntity,
  type HospitalBedPatientRecord,
} from "../domain/clinicalEntities";
import type { PatientEntity } from "../domain/patientDomain";
import { patientEncounterStore, type StoreMutationOptions } from "./patientEncounterStore";

/**
 * Contrato de Persistência Clínica Desacoplada (Repository Pattern).
 *
 * Implementado sobre `localStorage` + `Dexie.js` (IndexedDB v5) 100% client-side,
 * com fila de sincronização opcional Zero-Knowledge (`vaultOutbox`).
 */
export interface IClinicalRepository {
  readonly driverName: "local-dexie-v5" | "encrypted-indexeddb" | "remote-secure-db";

  listModules(): readonly ClinicalModuleDescriptor[];
  getActiveModule(): ClinicalModuleId;

  loadDoctorProfile(fallback: DoctorProfile): DoctorProfile;
  saveDoctorProfile(doctor: DoctorProfile): boolean;

  loadActivePatient(fallback: Patient): Patient;
  saveActivePatient(patient: Patient): boolean;

  loadActivePrescription(fallback?: PrescriptionItem[]): PrescriptionItem[];
  saveActivePrescription(items: PrescriptionItem[]): boolean;

  listWorkContexts(): Promise<WorkContext[]>;
  saveWorkContext(context: WorkContext): Promise<void>;

  listSavedDocuments(contextId?: string): Promise<SavedDocument[]>;
  saveDocument(doc: SavedDocument): Promise<void>;

  /** Hooks preparados para os módulos de Evolução (PEP) e Hospitalar (MOD-03) */
  saveEncounterSnapshot?(encounter: ClinicalEncounterEntity): Promise<void>;
  listPatientEvolutions?(patientId: string): Promise<EvolutionSoapEntity[]>;
  savePatientEvolution?(entry: EvolutionSoapEntity): Promise<void>;
  listHospitalAdmissions?(wardFilter?: string): Promise<HospitalAdmissionEntity[]>;
  saveHospitalAdmission?(admission: HospitalAdmissionEntity): Promise<void>;
  listHospitalBeds?(wardFilter?: string): Promise<HospitalBedPatientRecord[]>;
  saveHospitalBed?(record: HospitalBedPatientRecord, options?: StoreMutationOptions): Promise<void>;
  deleteHospitalBed?(bedId: string, options?: StoreMutationOptions): Promise<void>;
  clearHospitalBedsSessionCache?(): void;

  listPatients?(options?: {
    clinicId?: string;
    query?: string;
    includeArchived?: boolean;
  }): Promise<PatientEntity[]>;
  findPatientByNormalizedIdentifier?(params: {
    cpfNormalized?: string;
    cnsNormalized?: string;
  }): Promise<PatientEntity | null>;
  getPatientById?(id: string): Promise<PatientEntity | null>;
  upsertPatient?(entity: PatientEntity, options?: StoreMutationOptions): Promise<PatientEntity>;
  deletePatient?(id: string, options?: StoreMutationOptions): Promise<void>;
  listEncountersByClinicAndDate?(
    clinicId: string,
    dateIso?: string,
  ): Promise<ClinicalEncounterEntity[]>;
  listCarryoverActiveEncounters?(
    clinicId: string,
    todayIso?: string,
  ): Promise<ClinicalEncounterEntity[]>;
  listEncountersByPatient?(
    patientId: string,
    options?: { clinicId?: string },
  ): Promise<ClinicalEncounterEntity[]>;
  getEncounterById?(id: string): Promise<ClinicalEncounterEntity | null>;
  saveEncounter?(
    encounter: ClinicalEncounterEntity,
    options?: StoreMutationOptions,
  ): Promise<ClinicalEncounterEntity>;
  finalizeEncounterAtomic?(
    encounter: ClinicalEncounterEntity,
    options?: StoreMutationOptions & { updatedPatient?: PatientEntity },
  ): Promise<ClinicalEncounterEntity>;
  voidEncounter?(
    id: string,
    reason: string,
    options?: StoreMutationOptions,
  ): Promise<ClinicalEncounterEntity | null>;
  deleteEncounter?(id: string, options?: StoreMutationOptions): Promise<void>;
}

export const CLINICAL_STORAGE_KEYS = {
  DOCTOR: "prescmed_doctor",
  PATIENT: "prescmed_patient",
  PRESCRIPTION: "prescmed_prescription",
  HOSPITAL_BEDS_FALLBACK: "prescmed_hospital_beds_v3",
} as const;

class LocalDexieClinicalRepository implements IClinicalRepository {
  public readonly driverName = "local-dexie-v5" as const;
  private memoryBedsFallback: HospitalBedPatientRecord[] = [];

  public listModules(): readonly ClinicalModuleDescriptor[] {
    return CLINICAL_MODULES_REGISTRY;
  }

  public getActiveModule(): ClinicalModuleId {
    return "prescription";
  }

  public loadDoctorProfile(fallback: DoctorProfile): DoctorProfile {
    return storageService.loadItem(CLINICAL_STORAGE_KEYS.DOCTOR, fallback);
  }

  public saveDoctorProfile(doctor: DoctorProfile): boolean {
    return storageService.saveItem(CLINICAL_STORAGE_KEYS.DOCTOR, doctor);
  }

  public loadActivePatient(fallback: Patient): Patient {
    return storageService.loadItem(CLINICAL_STORAGE_KEYS.PATIENT, fallback);
  }

  public saveActivePatient(patient: Patient): boolean {
    return storageService.saveItem(CLINICAL_STORAGE_KEYS.PATIENT, patient);
  }

  public loadActivePrescription(fallback: PrescriptionItem[] = []): PrescriptionItem[] {
    return storageService.loadItem(CLINICAL_STORAGE_KEYS.PRESCRIPTION, fallback);
  }

  public saveActivePrescription(items: PrescriptionItem[]): boolean {
    return storageService.saveItem(CLINICAL_STORAGE_KEYS.PRESCRIPTION, items);
  }

  public async listWorkContexts(): Promise<WorkContext[]> {
    return db.workContexts.orderBy("updatedAt").toArray();
  }

  public async saveWorkContext(context: WorkContext): Promise<void> {
    await db.workContexts.put(context);
  }

  public async listSavedDocuments(contextId?: string): Promise<SavedDocument[]> {
    if (contextId) {
      return db.savedDocuments.where("contextId").equals(contextId).reverse().sortBy("updatedAt");
    }
    return db.savedDocuments.orderBy("updatedAt").reverse().toArray();
  }

  public async saveDocument(doc: SavedDocument): Promise<void> {
    await db.savedDocuments.put(doc);
  }

  public async listHospitalBeds(wardFilter?: string): Promise<HospitalBedPatientRecord[]> {
    if (typeof indexedDB !== "undefined") {
      try {
        await ensureBootMigration();
        const all = await db.hospitalBeds.orderBy("wardAndBed").toArray();
        this.memoryBedsFallback = all;
        return wardFilter
          ? all.filter((b) => (b.wardName || "").toLowerCase().includes(wardFilter.toLowerCase()))
          : all;
      } catch {
        // Fallback estritamente em memória para ambientes sem IndexedDB funcional
      }
    }
    return wardFilter
      ? this.memoryBedsFallback.filter((b) =>
          (b.wardName || "").toLowerCase().includes(wardFilter.toLowerCase()),
        )
      : this.memoryBedsFallback;
  }

  public clearHospitalBedsSessionCache(): void {
    this.memoryBedsFallback = [];
  }

  public async saveHospitalBed(
    record: HospitalBedPatientRecord,
    options?: StoreMutationOptions,
  ): Promise<void> {
    const next = this.memoryBedsFallback.some((item) => item.id === record.id)
      ? this.memoryBedsFallback.map((item) => (item.id === record.id ? record : item))
      : [...this.memoryBedsFallback, record];
    this.memoryBedsFallback = next;

    if (typeof indexedDB !== "undefined") {
      try {
        await db.hospitalBeds.put(record);
        if (
          !record.isDemoSeed &&
          !options?.fromRemoteSync &&
          !options?.skipOutbox &&
          !isBootMigrationRunning()
        ) {
          await patientEncounterStore.enqueueOutbox(
            "hospital_bed",
            record.id,
            "upsert",
            record.updatedAt || Date.now(),
          );
        }
      } catch (err) {
        const errName = err instanceof Error ? err.name : "";
        if (
          typeof window !== "undefined" &&
          (errName === "QuotaExceededError" || errName === "NS_ERROR_DOM_QUOTA_REACHED")
        ) {
          window.dispatchEvent(new Event(STORAGE_QUOTA_EXCEEDED_EVENT));
        }
      }
    }
  }

  public async deleteHospitalBed(bedId: string, options?: StoreMutationOptions): Promise<void> {
    const existing = this.memoryBedsFallback.find((item) => item.id === bedId);
    this.memoryBedsFallback = this.memoryBedsFallback.filter((item) => item.id !== bedId);

    if (typeof indexedDB !== "undefined") {
      try {
        const dbExisting = existing ?? (await db.hospitalBeds.get(bedId));
        await db.hospitalBeds.delete(bedId);
        if (
          !dbExisting?.isDemoSeed &&
          !options?.fromRemoteSync &&
          !options?.skipOutbox &&
          !isBootMigrationRunning()
        ) {
          await patientEncounterStore.enqueueOutbox("hospital_bed", bedId, "delete");
        }
      } catch (err) {
        const errName = err instanceof Error ? err.name : "";
        if (
          typeof window !== "undefined" &&
          (errName === "QuotaExceededError" || errName === "NS_ERROR_DOM_QUOTA_REACHED")
        ) {
          window.dispatchEvent(new Event(STORAGE_QUOTA_EXCEEDED_EVENT));
        }
      }
    }
  }

  public listPatients = patientEncounterStore.listPatients.bind(patientEncounterStore);
  public findPatientByNormalizedIdentifier =
    patientEncounterStore.findPatientByNormalizedIdentifier.bind(patientEncounterStore);
  public getPatientById = patientEncounterStore.getPatientById.bind(patientEncounterStore);
  public upsertPatient = patientEncounterStore.upsertPatient.bind(patientEncounterStore);
  public deletePatient = patientEncounterStore.deletePatient.bind(patientEncounterStore);
  public listEncountersByClinicAndDate =
    patientEncounterStore.listEncountersByClinicAndDate.bind(patientEncounterStore);
  public listCarryoverActiveEncounters =
    patientEncounterStore.listCarryoverActiveEncounters.bind(patientEncounterStore);
  public listEncountersByPatient =
    patientEncounterStore.listEncountersByPatient.bind(patientEncounterStore);
  public getEncounterById = patientEncounterStore.getEncounterById.bind(patientEncounterStore);
  public saveEncounter = patientEncounterStore.saveEncounter.bind(patientEncounterStore);
  public finalizeEncounterAtomic =
    patientEncounterStore.finalizeEncounterAtomic.bind(patientEncounterStore);
  public voidEncounter = patientEncounterStore.voidEncounter.bind(patientEncounterStore);
  public deleteEncounter = patientEncounterStore.deleteEncounter.bind(patientEncounterStore);
}

export const clinicalRepository: IClinicalRepository = new LocalDexieClinicalRepository();
