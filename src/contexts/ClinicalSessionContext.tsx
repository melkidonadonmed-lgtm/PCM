import type React from "react";
import { createContext, useContext, useLayoutEffect, useMemo, useRef } from "react";
import type { DoctorUserProfile } from "../services/cloud/cloudAuthService";
import type {
  ActiveTab,
  DoctorProfile,
  ExamItem,
  LgpdConsentPreferences,
  MedicalCertificate,
  MedicalReferral,
  Patient,
  PrescriptionItem,
  WorkContext,
} from "../types";
import type { TipoDocumento } from "../utils/documentoClinico";

export interface ClinicalSessionState {
  activeTab: ActiveTab;
  doctor: DoctorProfile;
  patient: Patient;
  activeContext: WorkContext | null;
  prescriptionItems: PrescriptionItem[];
  selectedExams: ExamItem[];
  examIndication: string;
  certificate: MedicalCertificate;
  referral: MedicalReferral;
  lgpdConsent: LgpdConsentPreferences;
  cloudUser: DoctorUserProfile | null;
}

export interface ClinicalSessionActions {
  setPatient: React.Dispatch<React.SetStateAction<Patient>>;
  setPrescriptionItems: React.Dispatch<React.SetStateAction<PrescriptionItem[]>>;
  addPrescriptionItems: (items: PrescriptionItem[], sourceLabel: string) => void;
  replacePrescriptionItems: (items: PrescriptionItem[], sourceLabel: string) => void;
  setSelectedExams: React.Dispatch<React.SetStateAction<ExamItem[]>>;
  mergeExams: (exams: ExamItem[], indication?: string) => void;
  setExamIndication: React.Dispatch<React.SetStateAction<string>>;
  setCertificate: React.Dispatch<React.SetStateAction<MedicalCertificate>>;
  setReferral: React.Dispatch<React.SetStateAction<MedicalReferral>>;
  selectTab: (tab: ActiveTab) => void;
  navigateToPrint: (type?: TipoDocumento) => void;
  navigateToEditor: () => void;
  navigateToEditorWithHtml: (
    html: string,
    title: string,
    type?: "prescription" | "referral" | "certificate" | "sus" | "custom",
  ) => void;
  openLgpdModal: () => void;
  showToast: (message: string) => void;
  startNewConsultation: () => void;
}

const ClinicalSessionStateContext = createContext<ClinicalSessionState | null>(null);
const ClinicalSessionActionsContext = createContext<ClinicalSessionActions | null>(null);

function normalizeExamNameKey(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

/**
 * Mescla novos exames solicitados com a seleção atual sem duplicar por nome normalizado.
 */
export function mergeExamItemsDedup(current: ExamItem[], incoming: ExamItem[]): ExamItem[] {
  if (incoming.length === 0) return current;
  const seen = new Set(current.map((item) => normalizeExamNameKey(item.name)));
  const merged = [...current];
  for (const exam of incoming) {
    const key = normalizeExamNameKey(exam.name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push({ ...exam, selected: true });
  }
  return merged.length === current.length ? current : merged;
}

export interface ClinicalSessionProviderProps {
  state: ClinicalSessionState;
  actions: ClinicalSessionActions;
  children?: React.ReactNode;
}

export const ClinicalSessionProvider: React.FC<ClinicalSessionProviderProps> = ({
  state,
  actions,
  children,
}) => {
  return (
    <ClinicalSessionActionsContext.Provider value={actions}>
      <ClinicalSessionStateContext.Provider value={state}>
        {children}
      </ClinicalSessionStateContext.Provider>
    </ClinicalSessionActionsContext.Provider>
  );
};

export function useClinicalSessionState(): ClinicalSessionState {
  const ctx = useContext(ClinicalSessionStateContext);
  if (!ctx) {
    throw new Error("useClinicalSessionState deve ser usado dentro de ClinicalSessionProvider.");
  }
  return ctx;
}

export function useClinicalSessionActions(): ClinicalSessionActions {
  const ctx = useContext(ClinicalSessionActionsContext);
  if (!ctx) {
    throw new Error("useClinicalSessionActions deve ser usado dentro de ClinicalSessionProvider.");
  }
  return ctx;
}

export interface ClinicalSessionBridgeParams extends ClinicalSessionState {
  setPatient: React.Dispatch<React.SetStateAction<Patient>>;
  setPrescriptionItems: React.Dispatch<React.SetStateAction<PrescriptionItem[]>>;
  addPrescriptionItems: (items: PrescriptionItem[], sourceLabel: string) => void;
  setSelectedExams: React.Dispatch<React.SetStateAction<ExamItem[]>>;
  setExamIndication: React.Dispatch<React.SetStateAction<string>>;
  setCertificate: React.Dispatch<React.SetStateAction<MedicalCertificate>>;
  setReferral: React.Dispatch<React.SetStateAction<MedicalReferral>>;
  selectTab: (tab: ActiveTab) => void;
  navigateToPrint: (type?: TipoDocumento) => void;
  navigateToEditor: () => void;
  navigateToEditorWithHtml: (
    html: string,
    title: string,
    type?: "prescription" | "referral" | "certificate" | "sus" | "custom",
  ) => void;
  openLgpdModal: () => void;
  showToast: (message: string) => void;
  startNewConsultation: () => void;
}

/**
 * Conecta o estado e callbacks existentes de `App.tsx` aos dois contextos desacoplados,
 * mantendo identidade estável de `actions` para evitar re-renders em cascata durante SSE.
 */
export function useClinicalSessionBridge(params: ClinicalSessionBridgeParams): {
  state: ClinicalSessionState;
  actions: ClinicalSessionActions;
} {
  const latestRef = useRef(params);
  useLayoutEffect(() => {
    latestRef.current = params;
  });

  const state = useMemo<ClinicalSessionState>(
    () => ({
      activeTab: params.activeTab,
      doctor: params.doctor,
      patient: params.patient,
      activeContext: params.activeContext,
      prescriptionItems: params.prescriptionItems,
      selectedExams: params.selectedExams,
      examIndication: params.examIndication,
      certificate: params.certificate,
      referral: params.referral,
      lgpdConsent: params.lgpdConsent,
      cloudUser: params.cloudUser,
    }),
    [
      params.activeTab,
      params.doctor,
      params.patient,
      params.activeContext,
      params.prescriptionItems,
      params.selectedExams,
      params.examIndication,
      params.certificate,
      params.referral,
      params.lgpdConsent,
      params.cloudUser,
    ],
  );

  const actions = useMemo<ClinicalSessionActions>(
    () => ({
      setPatient: (val) => latestRef.current.setPatient(val),
      setPrescriptionItems: (val) => latestRef.current.setPrescriptionItems(val),
      addPrescriptionItems: (items, label) => latestRef.current.addPrescriptionItems(items, label),
      replacePrescriptionItems: (items, label) => {
        latestRef.current.setPrescriptionItems(items);
        latestRef.current.showToast(
          `Receita substituída por ${items.length} ${items.length === 1 ? "item" : "itens"} (${label}).`,
        );
      },
      setSelectedExams: (val) => latestRef.current.setSelectedExams(val),
      mergeExams: (exams, indication) => {
        latestRef.current.setSelectedExams((prev) => mergeExamItemsDedup(prev, exams));
        if (indication?.trim()) {
          latestRef.current.setExamIndication(indication.trim());
        }
      },
      setExamIndication: (val) => latestRef.current.setExamIndication(val),
      setCertificate: (val) => latestRef.current.setCertificate(val),
      setReferral: (val) => latestRef.current.setReferral(val),
      selectTab: (tab) => latestRef.current.selectTab(tab),
      navigateToPrint: (type) => latestRef.current.navigateToPrint(type),
      navigateToEditor: () => latestRef.current.navigateToEditor(),
      navigateToEditorWithHtml: (html, title, type) =>
        latestRef.current.navigateToEditorWithHtml(html, title, type),
      openLgpdModal: () => latestRef.current.openLgpdModal(),
      showToast: (msg) => latestRef.current.showToast(msg),
      startNewConsultation: () => latestRef.current.startNewConsultation(),
    }),
    [],
  );

  return { state, actions };
}
