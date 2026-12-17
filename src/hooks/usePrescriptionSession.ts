import { useCallback, useEffect, useRef, useState } from "react";
import { evaluatePediatricWeightStatus } from "../core/domain/patientDomain";
import { ACTIVE_CONSULTATION_CLEARED_EVENT } from "../hooks/patientEncounterEventBus";
import { cloudSyncManager, DOCTOR_PROFILE_SYNCED_EVENT } from "../services/cloud/cloudSyncManager";
import { db } from "../services/db";
import { CLINICAL_DATA_CLEARED_EVENT } from "../services/lgpdConsentService";
import { storageService } from "../services/storageService";
import type {
  DoctorProfile,
  ExamItem,
  MedicalCertificate,
  MedicalReferral,
  Patient,
  PrescriptionItem,
} from "../types";
import { dataLocalISO } from "../utils/documentoClinico";

export const DEFAULT_DOCTOR: DoctorProfile = {
  name: "",
  crm: "",
  crmState: "SP",
  specialty: "Clínica Médica",
  rqe: "",
  clinicName: "",
  address: "",
  cityState: "",
  phone: "",
  email: "",
  showSignature: true,
  stampText: "",
  cnes: "",
  cpf: "",
  cns: "",
};

export const DEFAULT_PATIENT: Patient = {
  id: "",
  name: "",
  weightKg: 0,
  birthDate: "",
  ageText: "",
  gender: "male",
  sex: "",
  documentNumber: "",
  phone: "",
  allergies: [],
};

export const createDefaultCertificate = (cityState?: string): MedicalCertificate => {
  const hoje = new Date();
  const retorno = new Date(hoje);
  retorno.setDate(hoje.getDate() + 2);
  const today = dataLocalISO(hoje);
  const tomorrow = dataLocalISO(retorno);
  return {
    id: "cert-1",
    patientName: "",
    documentType: "CPF",
    documentNumber: "",
    daysOff: 2,
    startDate: today,
    endDate: tomorrow,
    periodText: "por motivo de doença e necessidade de repouso",
    // CID-10 só entra no atestado com autorização expressa do paciente
    // (Resolução CFM nº 2.381/2024, que revogou a 1.658/2002): começa desmarcado e sem diagnóstico pré-preenchido.
    includeCID: false,
    cid10Code: "",
    cid10Description: "",
    observations:
      "Paciente necessita de repouso e hidratação domiciliar durante o período estipulado.",
    cityDateText:
      (cityState || "Brasil") +
      ", " +
      new Date().toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" }),
  };
};

export const createDefaultReferral = (): MedicalReferral => {
  return {
    id: "ref-1",
    patientName: "",
    documentNumber: "",
    destinationSpecialty: "Cardiologia Ambulatorial",
    destinationInstitution: "Ambulatório de Especialidades",
    priority: "prioritario",
    reason: "Investigação diagnóstica e acompanhamento especializado.",
    clinicalSummary: "Paciente com indicação de avaliação especializada.",
    relevantExams: "",
    hypothesisCID: "",
    date: dataLocalISO(),
  };
};

export const DEFAULT_EXAM_INDICATION = "Investigação clínica de rotina e controle metabólico.";

export function syncPatientToDocuments(
  patient: Patient,
  certificate: MedicalCertificate,
  referral: MedicalReferral,
): { certificate: MedicalCertificate; referral: MedicalReferral } {
  const nextName = patient.name || "";
  const nextDoc = patient.documentNumber || "";
  const certUnchanged =
    certificate.patientName === nextName && certificate.documentNumber === nextDoc;
  const refUnchanged = referral.patientName === nextName && referral.documentNumber === nextDoc;
  return {
    certificate: certUnchanged
      ? certificate
      : {
          ...certificate,
          patientName: nextName,
          documentNumber: nextDoc,
        },
    referral: refUnchanged
      ? referral
      : {
          ...referral,
          patientName: nextName,
          documentNumber: nextDoc,
        },
  };
}

export function createCleanConsultationState(cityState?: string, nextPatientId = "pat-clean") {
  return {
    patient: { ...DEFAULT_PATIENT, id: nextPatientId },
    prescriptionItems: [] as PrescriptionItem[],
    selectedExams: [] as ExamItem[],
    examIndication: DEFAULT_EXAM_INDICATION,
    certificate: createDefaultCertificate(cityState),
    referral: createDefaultReferral(),
  };
}

export function syncDoctorCityToCertificate(
  nextDoctor: DoctorProfile,
  prevDoctor: DoctorProfile | null,
  certificate: MedicalCertificate,
): MedicalCertificate {
  const nextCity = (nextDoctor.cityState || "").trim();
  const prevCity = (prevDoctor?.cityState || "").trim();
  const currentText = certificate.cityDateText || "";
  const commaIdx = currentText.indexOf(",");
  if (commaIdx === -1) return certificate;

  const currentPrefix = currentText.slice(0, commaIdx).trim();
  const dateSuffix = currentText.slice(commaIdx);
  const targetPrefix = nextCity || "Brasil";

  if (currentPrefix === targetPrefix) return certificate;
  if (currentPrefix === "Brasil" || (prevCity && currentPrefix === prevCity)) {
    return {
      ...certificate,
      cityDateText: `${targetPrefix}${dateSuffix}`,
    };
  }
  return certificate;
}

export function usePrescriptionSession() {
  // 1. Doctor Profile
  const [doctor, setDoctorState] = useState<DoctorProfile>(() =>
    storageService.loadItem("prescmed_doctor", DEFAULT_DOCTOR),
  );
  const doctorRef = useRef(doctor);
  doctorRef.current = doctor;

  // 2. Patient (com validação fail-closed pediátrica na hidratação pós-F5)
  const [patient, setPatientState] = useState<Patient>(() => {
    const loaded = storageService.loadItem("prescmed_patient", DEFAULT_PATIENT);
    if (loaded.weightKg > 0) {
      const guard = evaluatePediatricWeightStatus({
        birthDate: loaded.birthDate,
        ageText: loaded.ageText,
        weightKg: loaded.weightKg,
        weightMeasuredAtIso: loaded.weightMeasuredAtIso,
        weightCalcEnabled: loaded.weightCalcEnabled,
      });
      if (guard.isPediatric && guard.requiresConfirmation) {
        return { ...loaded, weightKg: 0 };
      }
    }
    return loaded;
  });
  const patientRef = useRef(patient);
  patientRef.current = patient;

  // 3. Prescription Items
  const [prescriptionItems, setPrescriptionItems] = useState<PrescriptionItem[]>(() =>
    storageService.loadItem("prescmed_prescription", []),
  );

  // 4. Selected Exams
  const [selectedExams, setSelectedExams] = useState<ExamItem[]>(() =>
    storageService.loadItem("prescmed_exams", []),
  );

  // 5. Exam Indication
  const [examIndication, setExamIndication] = useState<string>(() =>
    storageService.loadItem("prescmed_exam_indication", DEFAULT_EXAM_INDICATION),
  );

  // 6. Medical Certificate
  const [certificate, setCertificate] = useState<MedicalCertificate>(() => {
    const loaded = storageService.loadItem(
      "prescmed_certificate",
      createDefaultCertificate(doctor.cityState),
    );
    return syncDoctorCityToCertificate(
      doctor,
      null,
      syncPatientToDocuments(patient, loaded, createDefaultReferral()).certificate,
    );
  });

  // 7. Medical Referral
  const [referral, setReferral] = useState<MedicalReferral>(() => {
    const loaded = storageService.loadItem("prescmed_referral", createDefaultReferral());
    return syncPatientToDocuments(patient, createDefaultCertificate(doctor.cityState), loaded)
      .referral;
  });

  // Atualização em lote (batch React 19) para Médico fora da função updater (evita warning em unmount/mount de filhos)
  const setDoctor: React.Dispatch<React.SetStateAction<DoctorProfile>> = useCallback((action) => {
    const prevDoc = doctorRef.current;
    const nextDoc = typeof action === "function" ? action(prevDoc) : action;
    doctorRef.current = nextDoc;
    setDoctorState(nextDoc);
    setCertificate((prevCert) => syncDoctorCityToCertificate(nextDoc, prevDoc, prevCert));
  }, []);

  // Atualização em lote (batch React 19) para Paciente fora da função updater
  const setPatient: React.Dispatch<React.SetStateAction<Patient>> = useCallback((action) => {
    const prevPat = patientRef.current;
    const nextPat = typeof action === "function" ? action(prevPat) : action;
    patientRef.current = nextPat;
    setPatientState(nextPat);
    setCertificate(
      (prevCert) => syncPatientToDocuments(nextPat, prevCert, createDefaultReferral()).certificate,
    );
    setReferral(
      (prevRef) => syncPatientToDocuments(nextPat, createDefaultCertificate(), prevRef).referral,
    );
  }, []);

  const doctorMountRef = useRef(true);
  const isApplyingRemoteDoctorRef = useRef(false);

  // Sincronização automática com localStorage e disparo de CloudSync ao editar o perfil médico
  const suppressDoctorPersistRef = useRef(false);

  useEffect(() => {
    if (suppressDoctorPersistRef.current) {
      suppressDoctorPersistRef.current = false;
      return;
    }
    if (doctorMountRef.current) {
      doctorMountRef.current = false;
      storageService.saveItem("prescmed_doctor", doctor);
      return;
    }
    if (isApplyingRemoteDoctorRef.current) {
      isApplyingRemoteDoctorRef.current = false;
      storageService.saveItem("prescmed_doctor", doctor);
      return;
    }
    const stamped =
      typeof doctor.updatedAt === "number" && doctor.updatedAt > 0
        ? doctor
        : { ...doctor, updatedAt: Date.now() };
    storageService.saveItem("prescmed_doctor", stamped);
    cloudSyncManager.triggerSyncDebounced();
  }, [doctor]);

  // Recebe atualização do perfil médico vinda do Firestore (sync multi-dispositivo)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleRemoteDoctorSync = (event: Event) => {
      const synced = (event as CustomEvent<DoctorProfile>).detail;
      if (synced && typeof synced === "object") {
        isApplyingRemoteDoctorRef.current = true;
        setDoctor(synced);
      }
    };
    window.addEventListener(DOCTOR_PROFILE_SYNCED_EVENT, handleRemoteDoctorSync);
    return () => window.removeEventListener(DOCTOR_PROFILE_SYNCED_EVENT, handleRemoteDoctorSync);
  }, [setDoctor]);

  const suppressClinicalPersistRef = useRef(false);
  const [clearPersistEpoch, setClearPersistEpoch] = useState(0);

  useEffect(() => {
    if (suppressClinicalPersistRef.current) return;
    storageService.saveItem("prescmed_patient", patient);
  }, [patient]);

  useEffect(() => {
    if (suppressClinicalPersistRef.current) return;
    storageService.saveItem("prescmed_prescription", prescriptionItems);
  }, [prescriptionItems]);

  useEffect(() => {
    if (suppressClinicalPersistRef.current) return;
    storageService.saveItem("prescmed_exams", selectedExams);
  }, [selectedExams]);

  useEffect(() => {
    if (suppressClinicalPersistRef.current) return;
    storageService.saveItem("prescmed_exam_indication", examIndication);
  }, [examIndication]);

  useEffect(() => {
    if (suppressClinicalPersistRef.current) return;
    storageService.saveItem("prescmed_certificate", certificate);
  }, [certificate]);

  useEffect(() => {
    if (suppressClinicalPersistRef.current) return;
    storageService.saveItem("prescmed_referral", referral);
  }, [referral]);

  // Runs strictly after the 6 clinical persistence effects in the same commit
  // so LGPD/logout wipes never re-persist cleared state before React flushes effects.
  useEffect(() => {
    if (clearPersistEpoch > 0) {
      suppressClinicalPersistRef.current = false;
    }
  }, [clearPersistEpoch]);

  const clearPersistedConsultationStorage = useCallback(() => {
    storageService.removeItem("prescmed_patient");
    storageService.removeItem("prescmed_prescription");
    storageService.removeItem("prescmed_exams");
    storageService.removeItem("prescmed_exam_indication");
    storageService.removeItem("prescmed_certificate");
    storageService.removeItem("prescmed_referral");
    storageService.removeItem("prescmed_sus_draft");
    if (typeof indexedDB !== "undefined") {
      db.savedDocuments.delete("draft-current").catch(() => {});
    }
  }, []);

  const hydrateConsultationState = useCallback(
    (payload: {
      patient: Patient;
      prescriptionItems: PrescriptionItem[];
      selectedExams: ExamItem[];
      examIndication: string;
      certificate: MedicalCertificate;
      referral: MedicalReferral;
      clearDraftStorage?: boolean;
    }) => {
      suppressClinicalPersistRef.current = false;
      setPatient(payload.patient);
      setPrescriptionItems(payload.prescriptionItems);
      setSelectedExams(payload.selectedExams);
      setExamIndication(payload.examIndication);
      setCertificate(payload.certificate);
      setReferral(payload.referral);
      if (payload.clearDraftStorage !== false) {
        clearPersistedConsultationStorage();
      }
    },
    [clearPersistedConsultationStorage, setPatient],
  );

  // Limpa imediatamente o estado clínico React em logout/higienização LGPD sem regravar PHI no localStorage
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const handleClearClinicalReactState = () => {
      suppressClinicalPersistRef.current = true;
      const cleanState = createCleanConsultationState(doctorRef.current.cityState, "");
      patientRef.current = cleanState.patient;
      setPatientState(cleanState.patient);
      setPrescriptionItems(cleanState.prescriptionItems);
      setSelectedExams(cleanState.selectedExams);
      setExamIndication(cleanState.examIndication);
      setCertificate(cleanState.certificate);
      setReferral(cleanState.referral);
      clearPersistedConsultationStorage();
      setClearPersistEpoch((epoch) => epoch + 1);
    };
    window.addEventListener(CLINICAL_DATA_CLEARED_EVENT, handleClearClinicalReactState);
    window.addEventListener(ACTIVE_CONSULTATION_CLEARED_EVENT, handleClearClinicalReactState);
    return () => {
      window.removeEventListener(CLINICAL_DATA_CLEARED_EVENT, handleClearClinicalReactState);
      window.removeEventListener(ACTIVE_CONSULTATION_CLEARED_EVENT, handleClearClinicalReactState);
    };
  }, [clearPersistedConsultationStorage]);

  // Ação auxiliar: Iniciar Novo Atendimento (limpa paciente e dados clínicos, preservando perfil do médico)
  const startNewConsultation = useCallback(() => {
    const cleanState = createCleanConsultationState(doctor.cityState, `pat-${Date.now()}`);
    hydrateConsultationState({
      ...cleanState,
      clearDraftStorage: true,
    });
  }, [doctor.cityState, hydrateConsultationState]);

  const resetDoctorSilently = useCallback(() => {
    suppressDoctorPersistRef.current = true;
    const emptyDoctor: DoctorProfile = {
      name: "",
      crm: "",
      crmState: "SP",
      specialty: "",
      clinicName: "",
      address: "",
      cityState: "",
      phone: "",
      email: "",
      showSignature: true,
    };
    doctorRef.current = emptyDoctor;
    setDoctor(emptyDoctor);
  }, [setDoctor]);

  return {
    doctor,
    setDoctor,
    resetDoctorSilently,
    patient,
    setPatient,
    prescriptionItems,
    setPrescriptionItems,
    selectedExams,
    setSelectedExams,
    examIndication,
    setExamIndication,
    certificate,
    setCertificate,
    referral,
    setReferral,
    startNewConsultation,
    hydrateConsultationState,
  };
}
