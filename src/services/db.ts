import Dexie, { type Table } from "dexie";
import type { AiChatTurnStep } from "../../shared/contracts/ai";
import type { HospitalBedPatientRecord } from "../core/domain/clinicalEntities";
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
  }
}

export const db = new PresCMedDatabase();
