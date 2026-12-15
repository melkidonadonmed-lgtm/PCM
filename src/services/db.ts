import Dexie, { type Table } from "dexie";
import type { AiChatTurnStep } from "../../shared/contracts/ai";
import type {
  ClinicalEncounterEntity,
  HospitalBedPatientRecord,
} from "../core/domain/clinicalEntities";
import type { PatientEntity, VaultOutboxEntry } from "../core/domain/patientDomain";
import type { SavedDocument, WorkContext } from "../types";

export type { SavedDocument };

export interface LocalAiSessionRecord {
  id: string;
  title: string;
  turns: AiChatTurnStep[];
  createdAt: number;
  updatedAt: number;
}

export class PresCMedDatabase extends Dexie {
  declare workContexts: Table<WorkContext, string>;
  declare savedDocuments: Table<SavedDocument, string>;
  declare hospitalBeds: Table<HospitalBedPatientRecord, string>;
  declare aiSessions: Table<LocalAiSessionRecord, string>;
  declare patients: Table<PatientEntity, string>;
  declare encounters: Table<ClinicalEncounterEntity, string>;
  declare vaultOutbox: Table<VaultOutboxEntry, string>;

  constructor() {
    super("PresCMed_DB");
    this.version(1).stores({
      workContexts: "id, name, sphere, isDefault, updatedAt",
    });
    this.version(2).stores({
      workContexts: "id, name, sphere, isDefault, updatedAt",
      savedDocuments: "id, title, contextId, isTemplate, updatedAt",
    });
    this.version(3).stores({
      workContexts: "id, name, sphere, isDefault, updatedAt",
      savedDocuments: "id, title, contextId, isTemplate, updatedAt",
      hospitalBeds: "id, wardAndBed, wardName, specialtyTemplate, updatedAt",
    });
    this.version(4).stores({
      workContexts: "id, name, sphere, isDefault, updatedAt",
      savedDocuments: "id, title, contextId, isTemplate, updatedAt",
      hospitalBeds: "id, wardAndBed, wardName, specialtyTemplate, updatedAt",
      aiSessions: "id, updatedAt",
    });
    this.version(5).stores({
      workContexts: "id, name, sphere, isDefault, updatedAt",
      savedDocuments: "id, title, contextId, isTemplate, updatedAt",
      hospitalBeds: "id, clinicId, patientId, wardAndBed, wardName, specialtyTemplate, updatedAt",
      aiSessions: "id, updatedAt",
      patients:
        "id, normalizedName, cpfNormalized, cnsNormalized, primaryClinicId, *clinicIds, lastEncounterAt, updatedAt",
      encounters:
        "id, patientId, clinicId, dateIso, status, [clinicId+dateIso], [patientId+startedAt], updatedAt",
      vaultOutbox: "key, updatedAt",
    });

    this.on("versionchange", () => {
      this.close();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("prescmed:db-versionchange"));
      }
    });
  }
}

export const db = new PresCMedDatabase();
