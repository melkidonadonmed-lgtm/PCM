import React, { Suspense } from "react";
import type { NavPatientsSubTab } from "../../contexts/PatientsWorkspaceContext";
import type { HospitalBedPatientRecord } from "../../core/domain/clinicalEntities";
import type { UnifiedMedication } from "../../data/medicationDatabase";
import {
  type UseAppLgpdAndCloudGovernanceParams,
  useAppLgpdAndCloudGovernance,
  useAppThemeAndSidebarViewport,
} from "../../hooks/useAppThemeAndLgpdGovernance";
import type { DoctorUserProfile } from "../../services/cloud/cloudAuthService";
import type {
  ActiveTab,
  DoctorProfile,
  LgpdConsentPreferences,
  Patient,
  SusDocumentId,
  WorkContext,
} from "../../types";
import type { HospitalSubViewId } from "../hospital/HospitalWardModuleView";
import { Icon } from "../Icon";
import { LgpdConsentBanner } from "../lgpd/LgpdConsentBanner";
import type { ProtocolsSubTab } from "../PrescriptionsAndProtocolsView";
import type { PrescriptionConfigTab } from "../settings/PrescriptionConfigModal";
import { VaultModalsHost } from "../vault/VaultModalsHost";
import { NuwaOverlayAndToastHost } from "./NuwaOverlayAndToastHost";

export type { UseAppLgpdAndCloudGovernanceParams };
export { useAppLgpdAndCloudGovernance, useAppThemeAndSidebarViewport };

const CommandPaletteModal = React.lazy(() =>
  import("./CommandPaletteModal").then((m) => ({ default: m.CommandPaletteModal })),
);
const PatientModal = React.lazy(() => import("../PatientModal"));
const PrescriptionConfigModal = React.lazy(() => import("../settings/PrescriptionConfigModal"));
const BackupModal = React.lazy(() => import("../BackupModal"));
const LgpdSecurityModal = React.lazy(() => import("../lgpd/LgpdSecurityModal"));

export interface AppGlobalModalsAndOverlaysProps {
  darkMode: boolean;
  doctor: DoctorProfile;
  setDoctor: React.Dispatch<React.SetStateAction<DoctorProfile>>;
  patient: Patient;
  setPatient: React.Dispatch<React.SetStateAction<Patient>>;
  activeContext: WorkContext | null;
  contexts?: WorkContext[];
  saveContext: (ctx: WorkContext) => Promise<void>;
  createContext?: (
    draft: Omit<WorkContext, "id" | "createdAt" | "updatedAt"> & { id?: string },
    options?: { activate?: boolean },
  ) => Promise<WorkContext>;
  deleteContext?: (id: string) => Promise<boolean>;
  switchContext?: (id: string) => void;
  configModalTab?: PrescriptionConfigTab;
  hospitalBeds: HospitalBedPatientRecord[];
  setActiveHospitalBedId: React.Dispatch<React.SetStateAction<string>>;
  setHospitalSubView: React.Dispatch<React.SetStateAction<HospitalSubViewId>>;
  onSelectProtocolFromPalette: (target: {
    protocolId?: string;
    query?: string;
    subTab?: ProtocolsSubTab;
  }) => void;
  setActiveTab: React.Dispatch<React.SetStateAction<ActiveTab>>;
  isCommandPaletteOpen: boolean;
  handleCloseCommandPalette: () => void;
  handleSelectTab: (tab: ActiveTab) => void;
  onSelectPatientsSubTab?: (subTab: NavPatientsSubTab) => void;
  handleSelectSusDocFromPalette: (docId: SusDocumentId) => void;
  handleSelectScoreFromPalette: (calculatorId: string) => void;
  handleUsarMedicamento: (med: UnifiedMedication) => void;
  isPatientModalOpen: boolean;
  handleOpenPatientModal: () => void;
  handleClosePatientModal: () => void;
  handleClearPatient: () => void;
  isDoctorModalOpen: boolean;
  handleOpenDoctorModal: () => void;
  handleCloseDoctorModal: () => void;
  isBackupModalOpen: boolean;
  handleOpenBackupModal: () => void;
  handleCloseBackupModal: () => void;
  handleBackupRestored: () => Promise<void>;
  isLgpdModalOpen: boolean;
  handleOpenLgpdModal: () => void;
  handleCloseLgpdModal: () => void;
  lgpdConsent: LgpdConsentPreferences;
  cloudUser: DoctorUserProfile | null;
  handleSaveLgpdPreferences: (prefs: {
    cloudAuthCookies: boolean;
    aiCloudProcessing?: boolean;
    vaultE2eeSync?: boolean;
    vaultAutoSync?: boolean;
    keepLocalPhiOnTrustedDevice?: boolean;
    sharedComputerMode: boolean;
    dismissedNoLoginNotice?: boolean;
  }) => void;
  handleAcceptEssentialCookies: () => void;
  handleAcceptAllCookies: () => void;
  handleClearActiveConsultationOnly?: () => Promise<void> | void;
  handleSanitizeShiftData: () => Promise<void> | void;
  handleEraseAllLocalData: () => Promise<void>;
  showInstallHelp: boolean;
  closeInstallHelp: () => void;
  installHelpModalRef: React.RefObject<HTMLDivElement | null>;
  kitToast: string | null;
  isKitToastUndoable?: boolean;
}

export const AppGlobalModalsAndOverlays: React.FC<AppGlobalModalsAndOverlaysProps> = ({
  darkMode,
  doctor,
  setDoctor,
  patient,
  setPatient,
  activeContext,
  contexts = [],
  saveContext,
  createContext,
  deleteContext,
  switchContext,
  configModalTab = "doctor",
  hospitalBeds,
  setActiveHospitalBedId,
  setHospitalSubView,
  onSelectProtocolFromPalette,
  setActiveTab,
  isCommandPaletteOpen,
  handleCloseCommandPalette,
  handleSelectTab,
  onSelectPatientsSubTab,
  handleSelectSusDocFromPalette,
  handleSelectScoreFromPalette,
  handleUsarMedicamento,
  isPatientModalOpen,
  handleOpenPatientModal,
  handleClosePatientModal,
  handleClearPatient,
  isDoctorModalOpen,
  handleOpenDoctorModal,
  handleCloseDoctorModal,
  isBackupModalOpen,
  handleOpenBackupModal,
  handleCloseBackupModal,
  handleBackupRestored,
  isLgpdModalOpen,
  handleOpenLgpdModal,
  handleCloseLgpdModal,
  lgpdConsent,
  cloudUser,
  handleSaveLgpdPreferences,
  handleAcceptEssentialCookies,
  handleAcceptAllCookies,
  handleClearActiveConsultationOnly,
  handleSanitizeShiftData,
  handleEraseAllLocalData,
  showInstallHelp,
  closeInstallHelp,
  installHelpModalRef,
  kitToast,
  isKitToastUndoable,
}) => {
  return (
    <>
      {isCommandPaletteOpen && (
        <Suspense fallback={null}>
          <CommandPaletteModal
            isOpen={isCommandPaletteOpen}
            onClose={handleCloseCommandPalette}
            onSelectTab={handleSelectTab}
            onSelectPatientsSubTab={onSelectPatientsSubTab}
            onSelectSusDoc={handleSelectSusDocFromPalette}
            onSelectScore={handleSelectScoreFromPalette}
            onUsarMedicamento={handleUsarMedicamento}
            onOpenPatientModal={handleOpenPatientModal}
            onOpenDoctorModal={handleOpenDoctorModal}
            hospitalBeds={hospitalBeds}
            onSelectHospitalBed={(bedId) => {
              setActiveHospitalBedId(bedId);
              setHospitalSubView("evolution_form");
              setActiveTab("hospital");
            }}
            onSelectProtocol={onSelectProtocolFromPalette}
          />
        </Suspense>
      )}

      {isPatientModalOpen && (
        <Suspense fallback={null}>
          <PatientModal
            darkMode={darkMode}
            patient={patient}
            onSavePatient={setPatient}
            onClearPatient={handleClearPatient}
            onClose={handleClosePatientModal}
          />
        </Suspense>
      )}

      {isDoctorModalOpen && (
        <Suspense fallback={null}>
          <PrescriptionConfigModal
            darkMode={darkMode}
            doctor={doctor}
            onSaveDoctor={setDoctor}
            onClose={handleCloseDoctorModal}
            contexts={contexts}
            activeContext={activeContext}
            onSaveContext={saveContext}
            onCreateContext={createContext}
            onDeleteContext={deleteContext}
            onSwitchContext={switchContext}
            initialTab={configModalTab}
          />
        </Suspense>
      )}

      {isBackupModalOpen && (
        <Suspense fallback={null}>
          <BackupModal
            isOpen={isBackupModalOpen}
            darkMode={darkMode}
            doctor={doctor}
            onUpdateDoctor={setDoctor}
            onBackupRestored={handleBackupRestored}
            onClose={handleCloseBackupModal}
          />
        </Suspense>
      )}

      {isLgpdModalOpen && (
        <Suspense fallback={null}>
          <LgpdSecurityModal
            isOpen={isLgpdModalOpen}
            darkMode={darkMode}
            consent={lgpdConsent}
            isCloudAuthenticated={Boolean(cloudUser)}
            cloudUserEmail={cloudUser?.email || cloudUser?.displayName}
            onSavePreferences={handleSaveLgpdPreferences}
            onAcceptEssentialOnly={handleAcceptEssentialCookies}
            onAcceptAll={handleAcceptAllCookies}
            onClearActiveConsultation={handleClearActiveConsultationOnly}
            onSanitizeShiftData={handleSanitizeShiftData}
            onEraseAllLocalData={handleEraseAllLocalData}
            onOpenBackupModal={handleOpenBackupModal}
            onClose={handleCloseLgpdModal}
          />
        </Suspense>
      )}

      <LgpdConsentBanner
        isOpen={lgpdConsent.consentedAt === null}
        onAcceptEssential={handleAcceptEssentialCookies}
        onAcceptAll={handleAcceptAllCookies}
        onOpenCustomizeModal={handleOpenLgpdModal}
      />

      {showInstallHelp && (
        <div
          role="dialog"
          aria-modal="true"
          data-state="idle"
          aria-busy={false}
          aria-labelledby="install-help-modal-title"
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[var(--modal-scrim-bg)] animate-backdrop-fade"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeInstallHelp();
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") closeInstallHelp();
          }}
        >
          <div
            ref={installHelpModalRef}
            className="w-full max-w-md rounded-2xl tactile-modal modal-content p-5 space-y-4 text-[var(--text-main)] modal-surface-spring"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h3 id="install-help-modal-title" className="text-sm font-bold">
                Instalar PresCMed no Dispositivo
              </h3>
              <button
                type="button"
                onClick={closeInstallHelp}
                aria-label="Fechar instruções de instalação"
                className="btn-tactile-icon touch-target text-[var(--ink-muted)] hover:text-[var(--ink-primary)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] focus-visible:outline-none"
              >
                <Icon name="close" size={18} />
              </button>
            </div>
            <div className="space-y-3 text-xs leading-relaxed text-[var(--text-secondary)]">
              <div className="p-3 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] space-y-1">
                <p className="font-bold text-[var(--text-main)]">
                  No Android (Chrome / Edge / Samsung):
                </p>
                <p>
                  Toque no ícone de menu{" "}
                  <Icon
                    name="more_vert"
                    size={14}
                    className="inline-block align-text-bottom text-[var(--text-main)]"
                  />{" "}
                  (canto superior ou inferior do navegador) e selecione{" "}
                  <strong>&ldquo;Instalar aplicativo&rdquo;</strong> ou{" "}
                  <strong>&ldquo;Adicionar à tela inicial&rdquo;</strong>.
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] space-y-1">
                <p className="font-bold text-[var(--text-main)]">No iPhone / iPad (Safari):</p>
                <p>
                  Toque no botão <strong>Compartilhar</strong> na barra do navegador e escolha{" "}
                  <strong>&ldquo;Adicionar à Tela de Início&rdquo;</strong>.
                </p>
              </div>
            </div>
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={closeInstallHelp}
                className="touch-target btn-tactile-primary min-h-[44px] px-4 rounded-xl text-xs font-semibold cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] focus-visible:outline-none"
              >
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}

      <VaultModalsHost cloudUser={cloudUser} />

      <NuwaOverlayAndToastHost kitToast={kitToast} isKitToastUndoable={isKitToastUndoable} />
    </>
  );
};
