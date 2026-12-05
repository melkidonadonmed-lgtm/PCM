import Dexie, { type Table } from "dexie";
import type { HospitalBedPatientRecord } from "../core/domain/clinicalEntities";
import type { SavedDocument, WorkContext } from "../types";

export type { SavedDocument };

export class PresCMedDatabase extends Dexie {
  declare workContexts: Table<WorkContext, string>;
  declare savedDocuments: Table<SavedDocument, string>;
  declare hospitalBeds: Table<HospitalBedPatientRecord, string>;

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
  }
}

export const db = new PresCMedDatabase();
