import React, { Suspense } from "react";
import { getNavigationLabel } from "../../config/navigation";
import type { NavPatientsSubTab } from "../../contexts/PatientsWorkspaceContext";
import type {
  HospitalBedPatientRecord,
  HospitalBedScoreEntry,
} from "../../core/domain/clinicalEntities";
import type { CloneEncounterResult } from "../../core/domain/patientAdapters";
import type { PatientEntity } from "../../core/domain/patientDomain";
import type { UnifiedMedication } from "../../data/medicationDatabase";
import type { DoctorUserProfile } from "../../services/cloud/cloudAuthService";
import type {
  ActiveTab,
  DoctorProfile,
  ExamItem,
  LgpdConsentPreferences,
  MedicalCertificate,
  MedicalReferral,
  Patient,
  PrescriptionItem,
  SusDocumentId,
  WorkContext,
} from "../../types";
import type { TipoDocumento } from "../../utils/documentoClinico";
import { AsyncErrorBoundary } from "../AsyncErrorBoundary";
import { ConsultationReadinessBar } from "../bento/ConsultationReadinessBar";
import type { DocumentsSubTab } from "../ClinicalDocumentsHub";
import type { DashboardMetricSource } from "../hospital/HospitalLabsAndAnalyticsPanel";
import type { HospitalSubViewId } from "../hospital/HospitalWardModuleView";
import { LgpdLocalModeNotice } from "../lgpd/LgpdLocalModeNotice";
import { PrescriptionBuilder } from "../PrescriptionBuilder";
import type { ProtocolNavigationRequest, ProtocolsSubTab } from "../PrescriptionsAndProtocolsView";
import {
  AppGlobalModalsAndOverlays,
  type AppGlobalModalsAndOverlaysProps,
  type UseAppLgpdAndCloudGovernanceParams,
  useAppLgpdAndCloudGovernance,
  useAppThemeAndSidebarViewport,
} from "./AppGlobalModalsAndOverlays";

export type { AppGlobalModalsAndOverlaysProps, UseAppLgpdAndCloudGovernanceParams };
export { AppGlobalModalsAndOverlays, useAppLgpdAndCloudGovernance, useAppThemeAndSidebarViewport };

// Carregamento sob demanda com retry resiliente contra falhas de rede ou cache antigo
export const loadDocumentEditor = (): Promise<typeof import("../DocumentEditorView")> =>
  import("../DocumentEditorView").catch((err) => {
    console.warn("[PresCMed] Tentando carregar Editor novamente após falha inicial:", err);
    return new Promise<typeof import("../DocumentEditorView")>((resolve) =>
      setTimeout(() => resolve(import("../DocumentEditorView")), 400),
    );
  });

const DocumentEditorView = React.lazy(loadDocumentEditor);
const PrintPreview = React.lazy(() => import("../PrintPreview"));
const PediatricCalculator = React.lazy(() =>
  import("../PediatricCalculator").then((m) => ({ default: m.PediatricCalculator })),
);
const ClinicalDocumentsHub = React.lazy(() =>
  import("../ClinicalDocumentsHub").then((m) => ({ default: m.ClinicalDocumentsHub })),
);
const PrescriptionsAndProtocolsView = React.lazy(() =>
  import("../PrescriptionsAndProtocolsView").then((m) => ({
    default: m.PrescriptionsAndProtocolsView,
  })),
);
export const loadScoreboardModule = () =>
  import("../scores/ScoreboardModuleView").then((m) => ({ default: m.ScoreboardModuleView }));

export const loadHospitalWardModule = () =>
  import("../hospital/HospitalWardModuleView").then((m) => ({ default: m.HospitalWardModuleView }));

const ScoreboardModuleView = React.lazy(loadScoreboardModule);
const HospitalWardModuleView = React.lazy(loadHospitalWardModule);
const PatientsHubView = React.lazy(() =>
  import("../patients/PatientsHubView").then((m) => ({ default: m.PatientsHubView })),
);

const ONCOLOGY_SCREENING_EXAM_LABELS: Record<string, string> = {
  mamografia: "Mamografia Bilateral para Rastreamento (SIGTAP 02.04.03.018-8)",
  "usg-mamas": "Ultrassonografia de Mamas Bilateral (SIGTAP 02.05.02.009-7)",
  papanicolaou: "Exame Citopatológico Cervicovaginal / Papanicolaou (SIGTAP 02.03.01.008-6)",
  psa: "Dosagem de PSA Total e Livre (SIGTAP 02.02.03.010-5)",
};

export function buildOncologyScreeningExamItem(examId: string): ExamItem | null {
  const cleanId = (examId || "").trim().toLowerCase();
  const examName = ONCOLOGY_SCREENING_EXAM_LABELS[cleanId];
  if (!examName) return null;

  return {
    id: cleanId,
    category: "Rastreamento Oncológico (INCA/SUS)",
    name: examName,
    selected: true,
    urgency: "routine",
  };
}

export function resolveActiveDocumentsSubTab(
  activeTab: ActiveTab,
  documentsSubTab: DocumentsSubTab,
): DocumentsSubTab {
  if (activeTab === "certificate") return "certificate";
  if (activeTab === "referral") return "referral";
  if (activeTab === "exams") return "exams";
  if (activeTab === "sus") return "sus";
  return documentsSubTab;
}

export interface AppModuleWorkspaceSectionProps {
  darkMode: boolean;
  activeTab: ActiveTab;
  documentsSubTab: DocumentsSubTab;
  patientsSubTab?: NavPatientsSubTab;
  onPatientsSubTabChange?: (subTab: NavPatientsSubTab) => void;
  returnNavigationTab: ActiveTab;
  printDocType: TipoDocumento;
  doctor: DoctorProfile;
  setDoctor: React.Dispatch<React.SetStateAction<DoctorProfile>>;
  patient: Patient;
  setPatient: React.Dispatch<React.SetStateAction<Patient>>;
  activeContext: WorkContext | null;
  saveContext: (ctx: WorkContext) => Promise<void>;
  prescriptionItems: PrescriptionItem[];
  setPrescriptionItems: React.Dispatch<React.SetStateAction<PrescriptionItem[]>>;
  selectedExams: ExamItem[];
  setSelectedExams: React.Dispatch<React.SetStateAction<ExamItem[]>>;
  examIndication: string;
  setExamIndication: React.Dispatch<React.SetStateAction<string>>;
  certificate: MedicalCertificate;
  setCertificate: React.Dispatch<React.SetStateAction<MedicalCertificate>>;
  referral: MedicalReferral;
  setReferral: React.Dispatch<React.SetStateAction<MedicalReferral>>;
  lgpdConsent: LgpdConsentPreferences;
  cloudUser: DoctorUserProfile | null;
  documentsBadgeCount: number;
  initialSusDocId: SusDocumentId | null;
  susCatalogResetTrigger: number;
  editorInitialSyncTrigger: number;
  editorCustomDoc: {
    html: string;
    title: string;
    type?: "prescription" | "referral" | "certificate" | "sus" | "custom";
  } | null;
  selectedScoreboardId: string | null;
  medicamentoPendente: UnifiedMedication | null;
  setMedicamentoPendente: React.Dispatch<React.SetStateAction<UnifiedMedication | null>>;
  protocolInitialSubTab?: ProtocolsSubTab;
  onProtocolsSubTabChange?: (subTab: ProtocolsSubTab) => void;
  protocolNavigationRequest?: ProtocolNavigationRequest | null;
  onConsumeProtocolNavigation?: () => void;
  hospitalBeds: HospitalBedPatientRecord[];
  activeHospitalBedId: string;
  setActiveHospitalBedId: React.Dispatch<React.SetStateAction<string>>;
  hospitalSubView: HospitalSubViewId;
  setHospitalSubView: React.Dispatch<React.SetStateAction<HospitalSubViewId>>;
  hospitalDashboardMetricSource: DashboardMetricSource;
  hospitalDashboardScoreAcronym: string | null;
  hospitalClinicScopeProps?: {
    showAllClinicsBeds: boolean;
    onToggleShowAllClinicsBeds: () => void;
    totalAllClinicsBedsCount: number;
  };
  setActiveTab: React.Dispatch<React.SetStateAction<ActiveTab>>;
  handleSelectTab: (tab: ActiveTab) => void;
  handleDocumentsSubTabChange: (subTab: DocumentsSubTab) => void;
  handleNavigateToPrint: (type?: TipoDocumento) => void;
  handleNavigateToEditor: () => void;
  handleNavigateToCertificate: () => void;
  handleNavigateToReferral: () => void;
  handleNavigateToExams: () => void;
  handleNavigateToSus: () => void;
  handleNavigateToEditorWithHtml: (
    html: string,
    title: string,
    type?: "prescription" | "referral" | "certificate" | "sus" | "custom",
  ) => void;
  handleOpenDoctorModal: () => void;
  handleOpenConfigModal?: (tab?: "doctor" | "contexts" | "sheet") => void;
  handleOpenPatientModal: () => void;
  handleOpenBackupModal: () => void;
  handleOpenLgpdModal: () => void;
  handleOpenCommandPalette: () => void;
  handleSanitizeShiftData: () => void;
  handleDismissNoLoginNotice: () => void;
  handleToggleWeightCalc: (enabled: boolean) => void;
  handleUpdatePatientWeight: (newWeight: number) => void;
  handleAddPrescriptionItem: (newItem: PrescriptionItem) => void;
  handleClearPrescription: () => void;
  handleClearPatient: () => void;
  handleAddPrescriptionItems: (items: PrescriptionItem[], sourceLabel: string) => void;
  handleUsarMedicamento: (med: UnifiedMedication) => void;
  handleAddExamFromScoreboard: (examId: string) => void;
  handleUpdateHospitalBed: (updatedBed: HospitalBedPatientRecord) => void;
  handleCreateHospitalBed: (newBed: HospitalBedPatientRecord) => void;
  handleDeleteHospitalBed: (bedId: string) => void;
  handleRecordScoreToHospitalBed: (
    bedId: string,
    entry: HospitalBedScoreEntry,
    options?: { appendConductToBed?: boolean },
  ) => void;
  handleNavigateToHospitalDashboardFromScore: (bedId: string, scoreAcronym: string) => void;
  handleOpenScoreboardForBed: (bed: HospitalBedPatientRecord, calculatorId?: string) => void;
  onApplyClonedConsultation?: (
    targetPatient: PatientEntity,
    cloneResult: CloneEncounterResult,
  ) => Promise<void>;
  onShowToast: (msg: string) => void;
}

export const AppModuleWorkspaceSection: React.FC<AppModuleWorkspaceSectionProps> = ({
  darkMode,
  activeTab,
  documentsSubTab,
  patientsSubTab = "queue",
  onPatientsSubTabChange,
  returnNavigationTab,
  printDocType,
  doctor,
  setDoctor,
  patient,
  setPatient,
  activeContext,
  saveContext,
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
  lgpdConsent,
  cloudUser,
  documentsBadgeCount,
  initialSusDocId,
  susCatalogResetTrigger,
  editorInitialSyncTrigger,
  editorCustomDoc,
  selectedScoreboardId,
  medicamentoPendente,
  setMedicamentoPendente,
  protocolInitialSubTab = "patologias",
  onProtocolsSubTabChange,
  protocolNavigationRequest = null,
  onConsumeProtocolNavigation,
  hospitalBeds,
  activeHospitalBedId,
  setActiveHospitalBedId,
  hospitalSubView,
  setHospitalSubView,
  hospitalDashboardMetricSource,
  hospitalDashboardScoreAcronym,
  hospitalClinicScopeProps,
  setActiveTab,
  handleSelectTab,
  handleDocumentsSubTabChange,
  handleNavigateToPrint,
  handleNavigateToEditor,
  handleNavigateToCertificate,
  handleNavigateToReferral,
  handleNavigateToExams,
  handleNavigateToSus,
  handleNavigateToEditorWithHtml,
  handleOpenDoctorModal,
  handleOpenConfigModal,
  handleOpenPatientModal,
  handleOpenBackupModal,
  handleOpenLgpdModal,
  handleOpenCommandPalette,
  handleSanitizeShiftData,
  handleDismissNoLoginNotice,
  handleToggleWeightCalc,
  handleUpdatePatientWeight,
  handleAddPrescriptionItem,
  handleClearPrescription,
  handleClearPatient,
  handleAddPrescriptionItems,
  handleUsarMedicamento,
  handleAddExamFromScoreboard,
  handleUpdateHospitalBed,
  handleCreateHospitalBed,
  handleDeleteHospitalBed,
  handleRecordScoreToHospitalBed,
  handleNavigateToHospitalDashboardFromScore,
  handleOpenScoreboardForBed,
  onApplyClonedConsultation,
  onShowToast,
}) => {
  return (
    <main
      id="conteudo-principal"
      tabIndex={-1}
      className="@container/workspace flex-1 min-w-0 pb-28 lg:pb-6 focus:outline-none"
    >
      <LgpdLocalModeNotice
        isCloudAuthenticated={Boolean(cloudUser)}
        sharedComputerMode={lgpdConsent.sharedComputerMode}
        isDismissed={Boolean(lgpdConsent.dismissedNoLoginNotice)}
        hasActiveClinicalData={
          Boolean(patient?.name?.trim()) || prescriptionItems.length > 0 || selectedExams.length > 0
        }
        darkMode={darkMode}
        onOpenLgpdModal={handleOpenLgpdModal}
        onOpenBackupModal={handleOpenBackupModal}
        onSanitizeShiftData={handleSanitizeShiftData}
        onDismiss={handleDismissNoLoginNotice}
      />
      {activeTab !== "prescription" &&
        activeTab !== "pediatric_calc" &&
        activeTab !== "hospital" && (
          <ConsultationReadinessBar
            doctor={doctor}
            patient={patient}
            prescriptionCount={prescriptionItems.length}
            documentsCount={documentsBadgeCount}
            onOpenDoctorModal={handleOpenDoctorModal}
            onOpenPatientModal={handleOpenPatientModal}
            onOpenCommandPalette={handleOpenCommandPalette}
            compactOnDesktop={true}
            hideSearchTrigger={true}
          />
        )}
      <div key={activeTab} className="animate-tab-fade min-w-0 w-full">
        {activeTab === "prescription" && (
          <PrescriptionBuilder
            darkMode={darkMode}
            doctor={doctor}
            onUpdateDoctor={setDoctor}
            patient={patient}
            onUpdatePatient={setPatient}
            activeContext={activeContext}
            items={prescriptionItems}
            onUpdateItems={setPrescriptionItems}
            weightCalcEnabled={patient.weightCalcEnabled}
            onToggleWeightCalc={handleToggleWeightCalc}
            onClearPrescription={handleClearPrescription}
            onClearPatient={handleClearPatient}
            onNavigateToPrint={(type) => handleNavigateToPrint(type || "prescription")}
            onNavigateToPediatricCalc={() => handleSelectTab("pediatric_calc")}
            onNavigateToEditor={handleNavigateToEditor}
            onNavigateToCertificate={handleNavigateToCertificate}
            onNavigateToReferral={handleNavigateToReferral}
            onNavigateToExams={handleNavigateToExams}
            onNavigateToSus={handleNavigateToSus}
            onOpenDoctorModal={handleOpenDoctorModal}
            onOpenPatientModal={handleOpenPatientModal}
            medicamentoPendente={medicamentoPendente}
            onConsumirMedicamentoPendente={() => setMedicamentoPendente(null)}
            onAbrirPerfilMedico={handleOpenDoctorModal}
          />
        )}

        {(activeTab === "presc_comum" || activeTab === "protocols") && (
          <Suspense
            fallback={<div className="min-h-[60vh] bg-[var(--bg-main)]" aria-busy="true" />}
          >
            <PrescriptionsAndProtocolsView
              patient={patient}
              prescriptionCount={prescriptionItems.length}
              initialSubTab={protocolInitialSubTab}
              onSubTabChange={onProtocolsSubTabChange}
              navigationRequest={protocolNavigationRequest}
              onConsumeNavigationRequest={onConsumeProtocolNavigation}
              onAddPrescriptionItems={handleAddPrescriptionItems}
              onNavigateToPrescription={() => handleSelectTab("prescription")}
              onNavigateToScores={() => handleSelectTab("scores")}
            />
          </Suspense>
        )}

        {activeTab === "pediatric_calc" && (
          <Suspense
            fallback={<div className="min-h-[60vh] bg-[var(--bg-main)]" aria-busy="true" />}
          >
            <PediatricCalculator
              darkMode={darkMode}
              patient={patient}
              onUpdatePatientWeight={handleUpdatePatientWeight}
              onAddPrescriptionItem={handleAddPrescriptionItem}
              onNavigateToPrescription={() => handleSelectTab("prescription")}
            />
          </Suspense>
        )}

        {(activeTab === "documents" ||
          activeTab === "certificate" ||
          activeTab === "referral" ||
          activeTab === "exams" ||
          activeTab === "sus") && (
          <Suspense
            fallback={<div className="min-h-[60vh] bg-[var(--bg-main)]" aria-busy="true" />}
          >
            <ClinicalDocumentsHub
              darkMode={darkMode}
              patient={patient}
              onUpdatePatient={setPatient}
              doctor={doctor}
              onUpdateDoctor={setDoctor}
              activeContext={activeContext}
              certificate={certificate}
              onUpdateCertificate={setCertificate}
              referral={referral}
              onUpdateReferral={setReferral}
              selectedExams={selectedExams}
              onUpdateSelectedExams={setSelectedExams}
              clinicalIndication={examIndication}
              onUpdateClinicalIndication={setExamIndication}
              onNavigateToEditorWithHtml={handleNavigateToEditorWithHtml}
              initialSubTab={resolveActiveDocumentsSubTab(activeTab, documentsSubTab)}
              initialSusDocId={initialSusDocId}
              susCatalogResetTrigger={susCatalogResetTrigger}
              onSubTabChange={handleDocumentsSubTabChange}
              onNavigateToPrint={(type) => handleNavigateToPrint(type)}
            />
          </Suspense>
        )}

        {activeTab === "scores" && (
          <Suspense
            fallback={<div className="min-h-[60vh] bg-[var(--bg-main)]" aria-busy="true" />}
          >
            <ScoreboardModuleView
              patient={patient}
              initialCalculatorId={selectedScoreboardId}
              onUpdatePatientWeight={handleUpdatePatientWeight}
              onAddPrescriptionItem={(item) => {
                handleAddPrescriptionItem(item);
                onShowToast(`Item "${item.name}" adicionado à receita.`);
              }}
              onAddExamById={handleAddExamFromScoreboard}
              onSendToA4Editor={(html, title) =>
                handleNavigateToEditorWithHtml(html, title || "Escore Clínico", "custom")
              }
              hospitalBeds={hospitalBeds}
              activeHospitalBedId={activeHospitalBedId}
              onSelectHospitalBed={setActiveHospitalBedId}
              onRecordScoreToBed={handleRecordScoreToHospitalBed}
              onNavigateToHospitalDashboard={handleNavigateToHospitalDashboardFromScore}
              onReturnToHospitalBed={(bedId) => {
                setActiveHospitalBedId(bedId);
                setHospitalSubView("evolution_form");
                setActiveTab("hospital");
              }}
            />
          </Suspense>
        )}

        {activeTab === "patients" && (
          <Suspense
            fallback={<div className="min-h-[60vh] bg-[var(--bg-main)]" aria-busy="true" />}
          >
            <PatientsHubView
              doctor={doctor}
              initialSubTab={patientsSubTab}
              onSubTabChange={onPatientsSubTabChange}
              hasActivePatientName={Boolean(patient?.name?.trim())}
              onNavigateToPrescription={() => handleSelectTab("prescription")}
              onNavigateToHistoricalPrint={() => handleNavigateToPrint("prescription")}
              onApplyClonedConsultation={onApplyClonedConsultation || (async () => {})}
            />
          </Suspense>
        )}

        {activeTab === "hospital" && (
          <Suspense
            fallback={<div className="min-h-[60vh] bg-[var(--bg-main)]" aria-busy="true" />}
          >
            <HospitalWardModuleView
              darkMode={darkMode}
              doctor={doctor}
              patient={patient}
              onSendToA4Editor={(html, title) =>
                handleNavigateToEditorWithHtml(html, title, "custom")
              }
              beds={hospitalBeds}
              activeBedId={activeHospitalBedId}
              onSelectBedId={setActiveHospitalBedId}
              onUpdateBed={handleUpdateHospitalBed}
              onCreateBed={handleCreateHospitalBed}
              onDeleteBed={handleDeleteHospitalBed}
              initialSubView={hospitalSubView}
              onSubViewChange={setHospitalSubView}
              initialDashboardMetricSource={hospitalDashboardMetricSource}
              initialDashboardScoreAcronym={hospitalDashboardScoreAcronym}
              onOpenScoreboardForBed={handleOpenScoreboardForBed}
              activeClinicName={activeContext?.clinicName || activeContext?.name || null}
              {...(hospitalClinicScopeProps || {})}
            />
          </Suspense>
        )}

        {activeTab === "editor" && (
          <AsyncErrorBoundary moduleName="o Editor de Prescrições e Documentos">
            <Suspense
              fallback={
                <div
                  role="status"
                  aria-live="polite"
                  aria-busy="true"
                  data-state="loading"
                  className="flex flex-col items-center justify-center p-12 text-center text-sm opacity-80 gap-3.5"
                >
                  <div
                    className="w-8 h-8 border-3 border-[var(--clinical)] border-t-transparent rounded-full animate-spin"
                    aria-hidden="true"
                  ></div>
                  <span className="font-medium text-[var(--ink-secondary)]">
                    Carregando processador de texto clínico e canvas A4...
                  </span>
                </div>
              }
            >
              <DocumentEditorView
                darkMode={darkMode}
                doctor={doctor}
                patient={patient}
                prescriptionItems={prescriptionItems}
                onUpdatePrescriptionItems={setPrescriptionItems}
                referral={referral}
                certificate={certificate}
                initialDocumentToLoad={editorCustomDoc}
                activeContext={activeContext}
                onSaveContext={saveContext}
                onNavigateToPrint={() => handleNavigateToPrint("prescription")}
                onOpenDoctorModal={handleOpenDoctorModal}
                onOpenConfigModal={handleOpenConfigModal}
                editorInitialSyncTrigger={editorInitialSyncTrigger}
                returnTabLabel={getNavigationLabel(returnNavigationTab)}
                onNavigateBack={() => setActiveTab(returnNavigationTab)}
              />
            </Suspense>
          </AsyncErrorBoundary>
        )}

        {activeTab === "print_preview" && (
          <AsyncErrorBoundary moduleName="a Prévia de Impressão">
            <Suspense
              fallback={
                <div
                  role="status"
                  aria-live="polite"
                  aria-busy="true"
                  data-state="loading"
                  className="flex flex-col items-center justify-center p-12 text-center text-sm opacity-80 gap-3.5"
                >
                  <div
                    className="w-8 h-8 border-3 border-[var(--clinical)] border-t-transparent rounded-full animate-spin"
                    aria-hidden="true"
                  ></div>
                  <span className="font-medium text-[var(--ink-secondary)]">
                    Carregando visualização médica e módulos de exportação...
                  </span>
                </div>
              }
            >
              <PrintPreview
                doctor={doctor}
                patient={patient}
                prescriptionItems={prescriptionItems}
                exams={selectedExams}
                examIndication={examIndication}
                certificate={certificate}
                referral={referral}
                activeContext={activeContext}
                onSaveContext={saveContext}
                onOpenConfigModal={handleOpenConfigModal}
                initialDocType={printDocType}
                onBack={() => setActiveTab(returnNavigationTab)}
                onAbrirPerfilMedico={handleOpenDoctorModal}
              />
            </Suspense>
          </AsyncErrorBoundary>
        )}
      </div>
    </main>
  );
};
