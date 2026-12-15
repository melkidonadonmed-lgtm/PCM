import type React from "react";
import type { ClinicalEncounterEntity } from "../core/domain/clinicalEntities";
import { toOutpatientPatient } from "../core/domain/patientAdapters";
import {
  createPatientEntityId,
  normalizePatientSearchName,
  type PatientEntity,
  type PediatricWeightGuardInfo,
} from "../core/domain/patientDomain";
import { clinicalRepository } from "../core/storage/clinicalRepository";
import type {
  DoctorProfile,
  ExamItem,
  MedicalCertificate,
  MedicalReferral,
  Patient,
  PrescriptionItem,
  WorkContext,
} from "../types";
import { dataLocalISO } from "../utils/documentoClinico";
import {
  buildFinalizedEncounterAndPatient,
  buildTimeBrNow,
  type EncounterDraftSnapshotState,
} from "./patientEncounterSessionHelpers";

export interface UsePatientEncounterSessionParams {
  doctor: DoctorProfile;
  patient: Patient;
  setPatient: React.Dispatch<React.SetStateAction<Patient>>;
  activeContext: WorkContext | null;
  workContexts: WorkContext[];
  onSwitchContext: (contextId: string) => Promise<void> | void;
  prescriptionItems: PrescriptionItem[];
  selectedExams: ExamItem[];
  examIndication: string;
  certificate: MedicalCertificate;
  referral: MedicalReferral;
  hydrateConsultationState: (payload: {
    patient: Patient;
    prescriptionItems: PrescriptionItem[];
    selectedExams: ExamItem[];
    examIndication: string;
    certificate: MedicalCertificate;
    referral: MedicalReferral;
    clearDraftStorage?: boolean;
  }) => void;
  onShowToast: (message: string) => void;
}

const ACTIVE_ENCOUNTER_SESSION_KEY = "prescmed_active_encounter_id_v3";

export function readPersistedActiveEncounterId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage?.getItem(ACTIVE_ENCOUNTER_SESSION_KEY) || null;
  } catch {
    return null;
  }
}

export function writePersistedActiveEncounterId(id: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (id) {
      window.sessionStorage?.setItem(ACTIVE_ENCOUNTER_SESSION_KEY, id);
    } else {
      window.sessionStorage?.removeItem(ACTIVE_ENCOUNTER_SESSION_KEY);
    }
  } catch {
    // Ignora falha em modo privado
  }
}

export async function createEncounterRecordForPatient(params: {
  patientEntity: PatientEntity;
  clinicKey: string;
  doctor: DoctorProfile;
}): Promise<ClinicalEncounterEntity> {
  const { patientEntity, clinicKey, doctor } = params;
  const now = Date.now();
  const todayIso = dataLocalISO();

  if (!patientEntity.clinicIds.includes(clinicKey) && clinicalRepository.upsertPatient) {
    await clinicalRepository.upsertPatient({
      ...patientEntity,
      clinicIds: Array.from(new Set([...patientEntity.clinicIds, clinicKey])),
      updatedAt: now,
    });
  }

  const { patient: outpatient } = toOutpatientPatient(patientEntity, {
    enforceFailClosedPediatricWeight: true,
    todayIso,
  });
  const existingQueue =
    (await clinicalRepository.listEncountersByClinicAndDate?.(clinicKey, todayIso)) ?? [];

  const newEncounter: ClinicalEncounterEntity = {
    id: `enc-${crypto.randomUUID()}`,
    module: "prescription",
    patient: outpatient,
    patientId: patientEntity.id,
    doctor,
    workContextId: clinicKey,
    clinicId: clinicKey,
    dateIso: todayIso,
    queueOrderIndex: existingQueue.length + 1,
    arrivalTimeBr: buildTimeBrNow(),
    startedAt: now,
    updatedAt: now,
    status: "in_progress",
    prescriptionItems: [],
    selectedExams: [],
  };

  await clinicalRepository.saveEncounter?.(newEncounter);
  return newEncounter;
}

export async function createQuickQueueEncounter(params: {
  input: {
    name: string;
    weightKg?: number;
    ageText?: string;
    birthDateIso?: string;
    chiefComplaintShort?: string;
    existingPatientId?: string;
  };
  clinicKey: string;
  doctor: DoctorProfile;
  hasOngoingWork: boolean;
}): Promise<{ encounter: ClinicalEncounterEntity; cleanName: string } | null> {
  const { input, clinicKey, doctor, hasOngoingWork } = params;
  const cleanName = input.name.trim();
  if (!cleanName) return null;

  const now = Date.now();
  const todayIso = dataLocalISO();

  let targetEntity: PatientEntity | null = null;
  if (input.existingPatientId && clinicalRepository.getPatientById) {
    targetEntity = await clinicalRepository.getPatientById(input.existingPatientId);
  }

  if (!targetEntity) {
    const w = typeof input.weightKg === "number" && input.weightKg > 0 ? input.weightKg : 0;
    const entity: PatientEntity = {
      id: createPatientEntityId(),
      name: cleanName,
      normalizedName: normalizePatientSearchName(cleanName),
      birthDateIso: input.birthDateIso?.trim() || undefined,
      ageText: input.ageText?.trim() || undefined,
      gender: "other",
      weightKg: w,
      ...(w > 0 ? { weightMeasuredAtIso: todayIso } : {}),
      allergies: [],
      primaryClinicId: clinicKey,
      clinicIds: [clinicKey],
      schemaVersion: 1,
      createdAt: now,
      updatedAt: now,
    };
    targetEntity = (await clinicalRepository.upsertPatient?.(entity)) ?? entity;
  } else if (
    (typeof input.weightKg === "number" && input.weightKg > 0) ||
    !targetEntity.clinicIds.includes(clinicKey)
  ) {
    const nextW =
      typeof input.weightKg === "number" && input.weightKg > 0
        ? input.weightKg
        : targetEntity.weightKg;
    targetEntity =
      (await clinicalRepository.upsertPatient?.({
        ...targetEntity,
        weightKg: nextW,
        ...(typeof input.weightKg === "number" && input.weightKg > 0
          ? { weightMeasuredAtIso: todayIso }
          : {}),
        clinicIds: Array.from(new Set([...targetEntity.clinicIds, clinicKey])),
        updatedAt: now,
      })) ?? targetEntity;
  }

  const { patient: outpatient } = toOutpatientPatient(targetEntity, {
    enforceFailClosedPediatricWeight: true,
    todayIso,
  });
  const existingQueue =
    (await clinicalRepository.listEncountersByClinicAndDate?.(clinicKey, todayIso)) ?? [];

  const encounter: ClinicalEncounterEntity = {
    id: `enc-${crypto.randomUUID()}`,
    module: "prescription",
    patient: outpatient,
    patientId: targetEntity.id,
    doctor,
    workContextId: clinicKey,
    clinicId: clinicKey,
    dateIso: todayIso,
    queueOrderIndex: existingQueue.length + 1,
    arrivalTimeBr: buildTimeBrNow(),
    chiefComplaintShort: input.chiefComplaintShort?.trim() || undefined,
    startedAt: now,
    updatedAt: now,
    status: hasOngoingWork ? "waiting" : "in_progress",
    prescriptionItems: [],
    selectedExams: [],
  };

  await clinicalRepository.saveEncounter?.(encounter);
  return { encounter, cleanName };
}

export async function migrateOpenEncounterToClinic(
  activeEncounterId: string,
  targetClinicId: string,
): Promise<void> {
  const currentOpen = await clinicalRepository.getEncounterById?.(activeEncounterId);
  if (
    !currentOpen ||
    currentOpen.status === "finalized" ||
    currentOpen.status === "signed" ||
    currentOpen.status === "voided"
  ) {
    return;
  }
  await clinicalRepository.saveEncounter?.({
    ...currentOpen,
    clinicId: targetClinicId,
    workContextId: targetClinicId,
    updatedAt: Date.now(),
  });
  if (
    currentOpen.patientId &&
    clinicalRepository.getPatientById &&
    clinicalRepository.upsertPatient
  ) {
    const patEntity = await clinicalRepository.getPatientById(currentOpen.patientId);
    if (patEntity && !patEntity.clinicIds.includes(targetClinicId)) {
      await clinicalRepository.upsertPatient({
        ...patEntity,
        clinicIds: Array.from(new Set([...patEntity.clinicIds, targetClinicId])),
        updatedAt: Date.now(),
      });
    }
  }
}

export async function persistConfirmedPediatricWeight(
  patientId: string,
  weightKg: number,
  todayIso: string,
): Promise<void> {
  if (!patientId || !clinicalRepository.getPatientById || !clinicalRepository.upsertPatient) {
    return;
  }
  const entity = await clinicalRepository.getPatientById(patientId);
  if (entity) {
    await clinicalRepository.upsertPatient({
      ...entity,
      weightKg,
      weightMeasuredAtIso: todayIso,
      updatedAt: Date.now(),
    });
  }
}

export async function finalizeAndPersistActiveEncounter(
  snapshot: EncounterDraftSnapshotState,
  clinicKey: string,
): Promise<PatientEntity> {
  const { finalizedEncounter, updatedEntity } = await buildFinalizedEncounterAndPatient(
    snapshot,
    clinicKey,
  );
  if (clinicalRepository.finalizeEncounterAtomic) {
    await clinicalRepository.finalizeEncounterAtomic(finalizedEncounter, {
      updatedPatient: updatedEntity,
    });
  } else {
    await clinicalRepository.saveEncounter?.(finalizedEncounter);
    await clinicalRepository.upsertPatient?.(updatedEntity);
  }
  return updatedEntity;
}

export function buildConfirmedWeightGuard(
  guard: PediatricWeightGuardInfo | null,
  weightKg: number,
  todayIso: string,
): PediatricWeightGuardInfo | null {
  if (!guard) return null;
  return {
    ...guard,
    isStale: false,
    requiresConfirmation: false,
    failClosedWeightKg: weightKg,
    lastRecordedWeightKg: weightKg,
    lastWeightMeasuredAtIso: todayIso,
    weightAgeDays: 0,
  };
}

export function hasActiveEncounterWork(snapshot: EncounterDraftSnapshotState): boolean {
  return (
    Boolean(snapshot.patient.name.trim()) ||
    snapshot.prescriptionItems.length > 0 ||
    snapshot.selectedExams.length > 0 ||
    Boolean(snapshot.activeEncounterId)
  );
}

export async function loadClinicQueueAndPatients(targetClinic: string): Promise<{
  queue: ClinicalEncounterEntity[];
  carryover: ClinicalEncounterEntity[];
  patients: PatientEntity[];
}> {
  const todayIso = dataLocalISO();
  const [queue, carryover, patients] = await Promise.all([
    clinicalRepository.listEncountersByClinicAndDate?.(targetClinic, todayIso) ??
      Promise.resolve([]),
    clinicalRepository.listCarryoverActiveEncounters?.(targetClinic, todayIso) ??
      Promise.resolve([]),
    clinicalRepository.listPatients?.() ?? Promise.resolve([]),
  ]);
  return { queue, carryover, patients };
}

export async function isPersistedEncounterStillOpen(id: string): Promise<boolean> {
  if (!clinicalRepository.getEncounterById) return true;
  const enc = await clinicalRepository.getEncounterById(id);
  return Boolean(
    enc && enc.status !== "finalized" && enc.status !== "signed" && enc.status !== "voided",
  );
}
