import React, { Suspense, useCallback, useEffect, useLayoutEffect, useState } from "react";
import { useAiAssistantUi } from "../../contexts/AiAssistantUiContext";
import {
  useClinicalSessionActions,
  useClinicalSessionState,
} from "../../contexts/ClinicalSessionContext";
import type { NavPatientsSubTab } from "../../contexts/PatientsWorkspaceContext";
import type { HospitalBedPatientRecord } from "../../core/domain/clinicalEntities";
import type { UnifiedMedication } from "../../data/medicationDatabase";
import { cloudAuthService, type DoctorUserProfile } from "../../services/cloud/cloudAuthService";
import { lgpdConsentService } from "../../services/lgpdConsentService";
import { storageService } from "../../services/storageService";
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

const CommandPaletteModal = React.lazy(() =>
  import("./CommandPaletteModal").then((m) => ({ default: m.CommandPaletteModal })),
);
const PatientModal = React.lazy(() => import("../PatientModal"));
const PrescriptionConfigModal = React.lazy(() => import("../settings/PrescriptionConfigModal"));
const BackupModal = React.lazy(() => import("../BackupModal"));
const LgpdSecurityModal = React.lazy(() => import("../lgpd/LgpdSecurityModal"));
const ClinicalAiAssistantPanel = React.lazy(() => import("../ai/ClinicalAiAssistantPanel"));

import { VaultModalsHost } from "../vault/VaultModalsHost";

const useIsomorphicLayoutEffect = typeof document !== "undefined" ? useLayoutEffect : useEffect;

export function useAppThemeAndSidebarViewport(onIdlePreload?: () => void) {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = storageService.loadRawString("prescmed_theme");
    return saved !== null ? saved === "dark" : false;
  });

  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      return window.innerWidth >= 1024;
    }
    return false;
  });

  useIsomorphicLayoutEffect(() => {
    storageService.saveRawString("prescmed_theme", darkMode ? "dark" : "light");
    if (typeof document === "undefined" || typeof window === "undefined") return;
    const root = document.documentElement;
    root.classList.add("theme-switching");
    root.setAttribute("data-theme", "satin");
    root.setAttribute("data-mode", darkMode ? "dark" : "light");
    if (darkMode) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    void root.offsetHeight;
    const rafId = window.requestAnimationFrame(() => {
      root.classList.remove("theme-switching");
    });
    return () => {
      window.cancelAnimationFrame(rafId);
      root.classList.remove("theme-switching");
    };
  }, [darkMode]);

  useEffect(() => {
    const DESKTOP_BREAKPOINT = 1024;
    let wasDesktop = window.innerWidth >= DESKTOP_BREAKPOINT;

    const handleBreakpointChange = () => {
      const isDesktop = window.innerWidth >= DESKTOP_BREAKPOINT;
      if (isDesktop !== wasDesktop) {
        wasDesktop = isDesktop;
        setSidebarOpen(isDesktop);
      }
    };

    handleBreakpointChange();
    window.addEventListener("resize", handleBreakpointChange);
    return () => window.removeEventListener("resize", handleBreakpointChange);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const isMobile = window.innerWidth < 1024;
    if (isMobile && sidebarOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
    return undefined;
  }, [sidebarOpen]);

  useEffect(() => {
    if (!onIdlePreload || typeof window === "undefined") return;
    const idleWin = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    };
    if (typeof idleWin.requestIdleCallback === "function") {
      idleWin.requestIdleCallback(onIdlePreload, { timeout: 2500 });
    } else {
      setTimeout(onIdlePreload, 1200);
    }
  }, [onIdlePreload]);

  return {
    darkMode,
    setDarkMode,
    sidebarOpen,
    setSidebarOpen,
  };
}

export interface UseAppLgpdAndCloudGovernanceParams {
  startNewConsultation: () => void;
  setDoctor: React.Dispatch<React.SetStateAction<DoctorProfile>>;
  loadContexts: () => Promise<void>;
  reloadHospitalBedsFromStorage: () => Promise<void>;
  onShowToast: (msg: string) => void;
}

export function useAppLgpdAndCloudGovernance({
  startNewConsultation,
  setDoctor,
  loadContexts,
  reloadHospitalBedsFromStorage,
  onShowToast,
}: UseAppLgpdAndCloudGovernanceParams) {
  const [lgpdConsent, setLgpdConsent] = useState<LgpdConsentPreferences>(() =>
    lgpdConsentService.loadConsent(),
  );
  const [cloudUser, setCloudUser] = useState<DoctorUserProfile | null>(() =>
    cloudAuthService.getCurrentUser(),
  );

  useEffect(() => {
    const unsubscribeLgpd = lgpdConsentService.subscribe((nextPrefs) => {
      setLgpdConsent(nextPrefs);
    });
    let unsubscribeAuth: (() => void) | undefined;
    cloudAuthService
      .subscribe((userProfile) => {
        setCloudUser(userProfile);
      })
      .then((unsub) => {
        unsubscribeAuth = unsub;
      });

    const handleDbVersionChange = () => {
      onShowToast("Banco local atualizado em outra aba. Recarregue a página para continuar.");
    };
    window.addEventListener("prescmed:db-versionchange", handleDbVersionChange);

    return () => {
      unsubscribeLgpd();
      if (unsubscribeAuth) unsubscribeAuth();
      window.removeEventListener("prescmed:db-versionchange", handleDbVersionChange);
    };
  }, [onShowToast]);

  const handleAcceptEssentialCookies = useCallback(() => {
    const updated = lgpdConsentService.acceptEssentialOnly();
    setLgpdConsent(updated);
    if (cloudUser) {
      cloudAuthService.logout().catch(() => {});
    }
    onShowToast("Modo 100% Local ativado: apenas armazenamento essencial offline permitido.");
  }, [cloudUser, onShowToast]);

  const handleAcceptAllCookies = useCallback(() => {
    const updated = lgpdConsentService.acceptAllCookies();
    setLgpdConsent(updated);
    onShowToast("Preferências LGPD salvas: armazenamento local e nuvem opcional habilitados.");
  }, [onShowToast]);

  const handleSaveLgpdPreferences = useCallback(
    (prefs: {
      cloudAuthCookies: boolean;
      aiCloudProcessing?: boolean;
      vaultE2eeSync?: boolean;
      vaultAutoSync?: boolean;
      keepLocalPhiOnTrustedDevice?: boolean;
      sharedComputerMode: boolean;
      dismissedNoLoginNotice?: boolean;
    }) => {
      const updated = lgpdConsentService.saveConsent(prefs, { markConsentedNow: true });
      setLgpdConsent(updated);
      if (!prefs.cloudAuthCookies && cloudUser) {
        cloudAuthService.logout().catch(() => {});
      }
      onShowToast("Configurações de segurança e cookies LGPD atualizadas.");
    },
    [cloudUser, onShowToast],
  );

  const handleClearActiveConsultationOnly = useCallback(async () => {
    await lgpdConsentService.clearActiveConsultationOnly();
    onShowToast("Consulta ativa limpa na tela. Diretório, histórico e leitos locais preservados.");
  }, [onShowToast]);

  const handleSanitizeShiftData = useCallback(async () => {
    await lgpdConsentService.sanitizeSharedShiftClinicalData();
    startNewConsultation();
    await reloadHospitalBedsFromStorage();
    onShowToast("Plantão encerrado: histórico local, fila e leitos removidos deste navegador.");
  }, [startNewConsultation, reloadHospitalBedsFromStorage, onShowToast]);

  const handleEraseAllLocalData = useCallback(async () => {
    if (cloudUser) await cloudAuthService.logout({ clearLocalSession: true });
    await lgpdConsentService.eraseAllLocalData();
    startNewConsultation();
    setDoctor({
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
    });
    await loadContexts();
    await reloadHospitalBedsFromStorage();
    onShowToast("Base local eliminada com sucesso conforme Art. 18, VI da LGPD.");
  }, [
    cloudUser,
    startNewConsultation,
    setDoctor,
    loadContexts,
    reloadHospitalBedsFromStorage,
    onShowToast,
  ]);

  const handleDismissNoLoginNotice = useCallback(() => {
    const updated = lgpdConsentService.setNoLoginNoticeDismissed(true);
    setLgpdConsent(updated);
  }, []);

  return {
    lgpdConsent,
    cloudUser,
    handleAcceptEssentialCookies,
    handleAcceptAllCookies,
    handleSaveLgpdPreferences,
    handleClearActiveConsultationOnly,
    handleSanitizeShiftData,
    handleEraseAllLocalData,
    handleDismissNoLoginNotice,
  };
}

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
  const { isAiOpen, closeAi } = useAiAssistantUi();
  const { canUndoAiAction } = useClinicalSessionState();
  const clinicalActions = useClinicalSessionActions();
  const [hasOpenedAi, setHasOpenedAi] = useState(isAiOpen);

  useEffect(() => {
    if (isAiOpen) {
      setHasOpenedAi(true);
    }
  }, [isAiOpen]);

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

      {hasOpenedAi && (
        <Suspense fallback={null}>
          <ClinicalAiAssistantPanel
            isOpen={isAiOpen}
            onClose={(opts) => closeAi(opts ?? { restoreFocus: true })}
          />
        </Suspense>
      )}

      <VaultModalsHost cloudUser={cloudUser} />

      {kitToast && (
        <div
          role="status"
          aria-live="polite"
          data-ai-open={isAiOpen ? "true" : "false"}
          className="ai-toast no-print flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[var(--sidebar-surface-elevated)] text-[var(--sidebar-text-primary)] text-xs font-semibold shadow-tactile-lg border border-[var(--surface-panel-border)]"
        >
          <span className="w-2 h-2 rounded-full bg-[var(--status-dot-clinical)] shrink-0" />
          <span>{kitToast}</span>
          {canUndoAiAction && (isKitToastUndoable ?? true) && (
            <button
              type="button"
              onClick={clinicalActions.undoLastAiAction}
              aria-label="Desfazer última alteração do assistente"
              className="ml-1 inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-panel)] text-[var(--ink-primary)] hover:bg-[var(--surface-hover)] text-xs font-semibold cursor-pointer shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
            >
              <Icon name="undo" size={15} />
              <span>Desfazer</span>
            </button>
          )}
        </div>
      )}
    </>
  );
};
