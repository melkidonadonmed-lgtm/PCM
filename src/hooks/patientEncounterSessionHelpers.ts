import type { ClinicalEncounterEntity } from "../core/domain/clinicalEntities";
import {
  buildClinicSnapshot,
  buildDoctorSnapshot,
  mergeOutpatientIntoPatientEntity,
  toOutpatientPatient,
} from "../core/domain/patientAdapters";
import {
  evaluatePediatricWeightStatus,
  extractValidatedCns,
  extractValidatedCpf,
  type PatientEntity,
  type PediatricWeightGuardInfo,
  resolveAutomaticPatientMatch,
} from "../core/domain/patientDomain";
import { clinicalRepository } from "../core/storage/clinicalRepository";
import { db } from "../services/db";
import type {
  DoctorProfile,
  ExamItem,
  MedicalCertificate,
  MedicalReferral,
  Patient,
  PrescriptionItem,
  SusDocumentId,
  WorkContext,
} from "../types";
import { dataLocalISO } from "../utils/documentoClinico";
import { isDraftMismatchedForContext } from "../utils/editor/editorDraftSyncHelpers";
import { loadSusSessionDraft, saveSusSessionDraft } from "../utils/susFormSync";

export function buildBlankCertificate(): MedicalCertificate {
  const hoje = new Date();
  const retorno = new Date(hoje);
  retorno.setDate(hoje.getDate() + 1);
  return {
    patientName: "",
    documentNumber: "",
    daysOff: 1,
    startDate: dataLocalISO(hoje),
    endDate: dataLocalISO(retorno),
    periodText: "por motivo de doença e necessidade de repouso",
    includeCID: false,
    cid10Code: "",
    cid10Description: "",
    observations: "",
    cityDateText: "",
  };
}

export function buildBlankReferral(): MedicalReferral {
  return {
    patientName: "",
    documentNumber: "",
    destinationSpecialty: "",
    reason: "",
    clinicalSummary: "",
    relevantExams: "",
    hypothesisCID: "",
    priority: "eletivo",
    date: dataLocalISO(),
  };
}

export function buildTimeBrNow(): string {
  return new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

export interface EncounterDraftSnapshotState {
  doctor: DoctorProfile;
  patient: Patient;
  activeContext: WorkContext | null;
  prescriptionItems: PrescriptionItem[];
  selectedExams: ExamItem[];
  examIndication: string;
  certificate: MedicalCertificate;
  referral: MedicalReferral;
  activeEncounterId: string | null;
  encounterRevision?: number;
}

function isSubstantiveHtml(html?: string | null): boolean {
  if (!html) return false;
  const plain = html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .trim();
  return plain.length > 0;
}

async function readMatchingEditorDraft(
  activeEncounterId: string | null,
  currentPatientId?: string | null,
): Promise<ClinicalEncounterEntity["editorDocumentSnapshot"]> {
  if (typeof indexedDB === "undefined") return null;
  try {
    const draft = await db.savedDocuments.get("draft-current");
    if (!draft || !isSubstantiveHtml(draft.contentHtml)) return null;
    if (isDraftMismatchedForContext(draft, activeEncounterId, currentPatientId)) return null;
    return {
      title: draft.title || "Documento Clínico",
      contentHtml: draft.contentHtml,
      contentJson: draft.contentJson || null,
    };
  } catch {
    return null;
  }
}

function readMatchingSusDraft(
  patientId: string,
  encounterId: string | null,
  encounterRevision?: number,
): ClinicalEncounterEntity["susDraftSnapshot"] {
  const susDraft = loadSusSessionDraft(patientId, false, {
    encounterId,
    encounterRevision,
  });
  if (!susDraft) return null;
  const formData = susDraft.docsSpecificData[susDraft.activeFormDocId] || {};
  const hasAnyFilled = Object.values(formData).some(
    (v) => (typeof v === "string" && v.trim().length > 0) || (Array.isArray(v) && v.length > 0),
  );
  if (!hasAnyFilled && susDraft.selectedDocIds.length === 0) return null;
  return {
    docId: susDraft.activeFormDocId,
    formData,
  };
}

export async function restoreEncounterAuxDrafts(
  enc: ClinicalEncounterEntity,
  patientId: string,
  revision: number,
): Promise<void> {
  if (typeof indexedDB !== "undefined") {
    try {
      if (enc.editorDocumentSnapshot && isSubstantiveHtml(enc.editorDocumentSnapshot.contentHtml)) {
        const now = Date.now();
        await db.savedDocuments.put({
          id: "draft-current",
          title: enc.editorDocumentSnapshot.title || "Documento Livre (Rascunho)",
          contentHtml: enc.editorDocumentSnapshot.contentHtml,
          contentJson: enc.editorDocumentSnapshot.contentJson ?? null,
          contextId: enc.clinicId || enc.workContextId || "global",
          isTemplate: false,
          documentKind: "draft",
          encounterId: enc.id,
          patientId,
          createdAt: enc.startedAt || now,
          updatedAt: enc.updatedAt || now,
        });
      }
    } catch {
      // Ignore IDB write error on draft restore
    }
  }

  if (enc.susDraftSnapshot?.docId) {
    const docId = enc.susDraftSnapshot.docId as SusDocumentId;
    saveSusSessionDraft({
      patientId,
      encounterId: enc.id,
      encounterRevision: revision,
      viewMode: "form",
      selectedDocIds: [docId],
      activeFormDocId: docId,
      docsSpecificData: {
        [docId]: enc.susDraftSnapshot.formData as Record<string, unknown>,
      },
      susPatientExtras: {
        patientRaceColor: "",
        patientEthnicity: "",
        patientHeightCm: "",
        patientEmail: "",
      },
      clinicOverride: {},
    });
  }
}

export async function persistOpenEncounterDraft(cur: EncounterDraftSnapshotState): Promise<void> {
  if (
    !cur.activeEncounterId ||
    !clinicalRepository.getEncounterById ||
    !clinicalRepository.saveEncounter
  ) {
    return;
  }
  const existing = await clinicalRepository.getEncounterById(cur.activeEncounterId);
  if (
    !existing ||
    existing.status === "finalized" ||
    existing.status === "signed" ||
    existing.status === "voided"
  ) {
    return;
  }

  const now = Date.now();
  let updatedPatientId = existing.patientId || cur.patient.id || null;
  if (cur.patient.name.trim() && clinicalRepository.upsertPatient) {
    const prevEntity = updatedPatientId
      ? await clinicalRepository.getPatientById?.(updatedPatientId)
      : null;
    const mergedEntity = mergeOutpatientIntoPatientEntity(
      prevEntity ?? null,
      cur.patient,
      cur.activeContext?.id || existing.clinicId || "ctx-ubs",
      { allowManualAllergyRemoval: true, now },
    );
    await clinicalRepository.upsertPatient(mergedEntity);
    updatedPatientId = mergedEntity.id;
  }

  const [editorDocSnap] = await Promise.all([
    readMatchingEditorDraft(existing.id, updatedPatientId || cur.patient.id || ""),
  ]);
  const susSnap = readMatchingSusDraft(
    updatedPatientId || cur.patient.id || "",
    existing.id,
    cur.encounterRevision,
  );

  await clinicalRepository.saveEncounter({
    ...existing,
    patient: cur.patient,
    patientId: updatedPatientId,
    doctor: cur.doctor,
    prescriptionItems: cur.prescriptionItems,
    selectedExams: cur.selectedExams,
    examIndication: cur.examIndication,
    certificate: cur.certificate,
    referral: cur.referral,
    editorDocumentSnapshot: editorDocSnap ?? existing.editorDocumentSnapshot ?? null,
    susDraftSnapshot: susSnap ?? existing.susDraftSnapshot ?? null,
    updatedAt: now,
  });
}

export async function resolveActivatedEncounterState(
  enc: ClinicalEncounterEntity,
  activeClinicId: string,
): Promise<{
  nextPatient: Patient;
  weightGuard: PediatricWeightGuardInfo | null;
  certificate: MedicalCertificate;
  referral: MedicalReferral;
}> {
  const entity =
    enc.patientId && clinicalRepository.getPatientById
      ? await clinicalRepository.getPatientById(enc.patientId)
      : null;

  let nextPatient: Patient = enc.patient;
  let weightGuard: PediatricWeightGuardInfo | null = null;

  if (entity) {
    const adapted = toOutpatientPatient(entity, { enforceFailClosedPediatricWeight: true });
    nextPatient = adapted.patient;
    weightGuard = adapted.weightGuard;
  } else {
    const synthesized = mergeOutpatientIntoPatientEntity(
      null,
      enc.patient,
      enc.clinicId || activeClinicId,
      { stampWeightDate: false },
    );
    weightGuard = evaluatePediatricWeightStatus(synthesized);
    if (weightGuard.requiresConfirmation) {
      nextPatient = { ...enc.patient, weightKg: weightGuard.failClosedWeightKg };
    }
  }

  if (enc.status === "waiting" && clinicalRepository.saveEncounter) {
    await clinicalRepository.saveEncounter({
      ...enc,
      status: "in_progress",
      updatedAt: Date.now(),
    });
  }

  return {
    nextPatient,
    weightGuard,
    certificate: enc.certificate || {
      ...buildBlankCertificate(),
      patientName: nextPatient.name,
      documentNumber: nextPatient.documentNumber || "",
    },
    referral: enc.referral || {
      ...buildBlankReferral(),
      patientName: nextPatient.name,
      documentNumber: nextPatient.documentNumber || "",
    },
  };
}

export async function buildFinalizedEncounterAndPatient(
  cur: EncounterDraftSnapshotState,
  activeClinicId: string,
): Promise<{ finalizedEncounter: ClinicalEncounterEntity; updatedEntity: PatientEntity }> {
  const now = Date.now();
  const todayIso = dataLocalISO();

  const cpfNorm = extractValidatedCpf(cur.patient.documentNumber);
  const cnsNorm = extractValidatedCns(cur.patient.cns || cur.patient.documentNumber);
  let existingPatient: PatientEntity | null = null;
  if (cur.patient.id && clinicalRepository.getPatientById) {
    existingPatient = await clinicalRepository.getPatientById(cur.patient.id);
  }
  if (!existingPatient && (cpfNorm || cnsNorm)) {
    if (clinicalRepository.findPatientByNormalizedIdentifier) {
      existingPatient = await clinicalRepository.findPatientByNormalizedIdentifier({
        cpfNormalized: cpfNorm,
        cnsNormalized: cnsNorm,
      });
    } else {
      const allPatients = (await clinicalRepository.listPatients?.()) ?? [];
      existingPatient = resolveAutomaticPatientMatch(allPatients, {
        cpfNormalized: cpfNorm,
        cnsNormalized: cnsNorm,
      });
    }
  }

  const weightConfirmedToday =
    cur.patient.weightKg > 0 &&
    (cur.patient.weightMeasuredAtIso === todayIso ||
      (existingPatient !== null && cur.patient.weightKg !== existingPatient.weightKg));

  const updatedEntity = mergeOutpatientIntoPatientEntity(
    existingPatient,
    cur.patient,
    activeClinicId,
    {
      allowManualAllergyRemoval: true,
      now,
      todayIso,
      stampWeightDate: weightConfirmedToday,
    },
  );
  updatedEntity.lastEncounterAt = now;

  const rawExistingEnc = cur.activeEncounterId
    ? await clinicalRepository.getEncounterById?.(cur.activeEncounterId)
    : null;
  const existingEnc =
    rawExistingEnc &&
    rawExistingEnc.status !== "finalized" &&
    rawExistingEnc.status !== "signed" &&
    rawExistingEnc.status !== "voided"
      ? rawExistingEnc
      : null;

  const editorDocSnap =
    (await readMatchingEditorDraft(existingEnc?.id ?? null, cur.patient.id || updatedEntity.id)) ??
    existingEnc?.editorDocumentSnapshot ??
    null;

  const susSnap =
    readMatchingSusDraft(cur.patient.id || "", existingEnc?.id ?? null, cur.encounterRevision) ??
    readMatchingSusDraft(updatedEntity.id, existingEnc?.id ?? null, cur.encounterRevision) ??
    existingEnc?.susDraftSnapshot ??
    null;

  const finalizedEncounter: ClinicalEncounterEntity = {
    id: existingEnc?.id || `enc-${crypto.randomUUID()}`,
    module: existingEnc?.module || "prescription",
    patient: { ...cur.patient, id: updatedEntity.id },
    patientId: updatedEntity.id,
    patientSnapshot: { ...cur.patient, id: updatedEntity.id },
    doctor: cur.doctor,
    doctorSnapshot: buildDoctorSnapshot(cur.doctor),
    workContextId: activeClinicId,
    clinicId: activeClinicId,
    clinicSnapshot: buildClinicSnapshot(cur.activeContext),
    dateIso: existingEnc?.dateIso || todayIso,
    queueOrderIndex: existingEnc?.queueOrderIndex,
    arrivalTimeBr: existingEnc?.arrivalTimeBr || buildTimeBrNow(),
    chiefComplaintShort: existingEnc?.chiefComplaintShort,
    startedAt: existingEnc?.startedAt || now,
    updatedAt: now,
    closedAt: now,
    finalizedAt: now,
    status: "finalized",
    prescriptionItems: cur.prescriptionItems,
    selectedExams: cur.selectedExams,
    examIndication: cur.examIndication,
    certificate: cur.certificate,
    certificateCidConsent: {
      authorizedByPatient: Boolean(cur.certificate.includeCID),
      recordedAtIso: todayIso,
    },
    referral: cur.referral,
    susDraftSnapshot: susSnap,
    editorDocumentSnapshot: editorDocSnap,
  };

  return { finalizedEncounter, updatedEntity };
}
