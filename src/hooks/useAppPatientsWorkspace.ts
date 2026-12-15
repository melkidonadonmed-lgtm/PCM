import { useCallback } from "react";
import type { CloneEncounterResult } from "../core/domain/patientAdapters";
import { toOutpatientPatient } from "../core/domain/patientAdapters";
import type { PatientEntity } from "../core/domain/patientDomain";
import { clinicalRepository } from "../core/storage/clinicalRepository";
import type {
  ActiveTab,
  DoctorProfile,
  ExamItem,
  MedicalCertificate,
  MedicalReferral,
  Patient,
  PrescriptionItem,
} from "../types";
import { dataLocalISO } from "../utils/documentoClinico";
import {
  type UsePatientEncounterSessionParams,
  usePatientEncounterSession,
} from "./usePatientEncounterSession";

export interface UseAppPatientsWorkspaceParams extends UsePatientEncounterSessionParams {
  setActiveTab: React.Dispatch<React.SetStateAction<ActiveTab>>;
}

export function useAppPatientsWorkspace(params: UseAppPatientsWorkspaceParams) {
  const { setActiveTab, ...encounterParams } = params;
  const { hydrateConsultationState } = encounterParams;
  const workspace = usePatientEncounterSession(encounterParams);

  const handleApplyClonedConsultation = useCallback(
    async (targetPatient: PatientEntity, cloneResult: CloneEncounterResult) => {
      const created = await workspace.startEncounterForPatient(targetPatient);
      if (!created) return;
      const { patient: outpatient } = toOutpatientPatient(targetPatient, {
        enforceFailClosedPediatricWeight: true,
        todayIso: dataLocalISO(),
      });
      const nextReferral = cloneResult.referral || {
        patientName: outpatient.name,
        documentNumber: outpatient.documentNumber || "",
        destinationSpecialty: "",
        reason: "",
        clinicalSummary: "",
        relevantExams: "",
        hypothesisCID: "",
        priority: "eletivo" as const,
        date: dataLocalISO(),
      };
      hydrateConsultationState({
        patient: outpatient,
        prescriptionItems: cloneResult.prescriptionItems,
        selectedExams: cloneResult.selectedExams,
        examIndication: cloneResult.examIndication || "",
        certificate: cloneResult.certificate,
        referral: nextReferral,
        clearDraftStorage: true,
      });
      await clinicalRepository.saveEncounter?.({
        ...created,
        patient: outpatient,
        prescriptionItems: cloneResult.prescriptionItems,
        selectedExams: cloneResult.selectedExams,
        examIndication: cloneResult.examIndication || "",
        certificate: cloneResult.certificate,
        referral: nextReferral,
        updatedAt: Date.now(),
      });
      setActiveTab("prescription");
    },
    [hydrateConsultationState, setActiveTab, workspace],
  );

  return {
    workspace,
    handleApplyClonedConsultation,
  };
}

export type AppClinicalCloneDoctor = DoctorProfile;
export type AppClinicalClonePatient = Patient;
export type AppClinicalClonePrescriptionItem = PrescriptionItem;
export type AppClinicalCloneExamItem = ExamItem;
export type AppClinicalCloneCertificate = MedicalCertificate;
export type AppClinicalCloneReferral = MedicalReferral;
