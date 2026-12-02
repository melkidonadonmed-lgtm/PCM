import type React from "react";
import { useEffect, useState } from "react";
import {
  cloudAuthService,
  type DoctorUserProfile,
  isBenignPopupAuthError,
} from "../services/cloud/cloudAuthService";
import { cloudSyncManager, type SyncStatus } from "../services/cloud/cloudSyncManager";
import type { ActiveTab, DoctorProfile, Patient } from "../types";
import { BrandMark } from "./BrandMark";
import type { DocumentsSubTab } from "./ClinicalDocumentsHub";
import { Icon } from "./Icon";

/**
 * Global Application Header (Matte Mineral Surface).
 * Covered UI states: empty (no patient or doctor configured), loading (cloud sync active),
 * success (synced), and error (authentication or sync failure).
 */
interface HeaderProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onGoHome?: () => void;
  onToggleSidebar: () => void;
  isSidebarOpen?: boolean;
  activeTab?: ActiveTab;
  documentsSubTab?: DocumentsSubTab;
  onSelectTab?: (tab: ActiveTab) => void;
  doctor?: DoctorProfile;
  onOpenDoctorModal?: () => void;
  patient?: Patient;
  onOpenPatientModal?: () => void;
  onNavigateToEditor?: () => void;
  prescriptionCount?: number;
  selectedExamsCount?: number;
  isInstallable?: boolean;
  onInstallApp?: () => void;
  onOpenCommandPalette?: () => void;
  onOpenLgpdModal?: () => void;
}

const CloudAuthButton: React.FC = () => {
  const [user, setUser] = useState<DoctorUserProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");

  useEffect(() => {
    let unsubscribeAuth: (() => void) | undefined;
    cloudAuthService
      .subscribe((profile) => {
        setUser(profile);
      })
      .then((unsub) => {
        unsubscribeAuth = unsub;
      });

    const unsubscribeSync = cloudSyncManager.subscribe((status) => {
      setSyncStatus(status);
    });

    return () => {
      if (unsubscribeAuth) unsubscribeAuth();
      unsubscribeSync();
    };
  }, []);

  const handleToggleAuth = async () => {
    if (loading) return;
    setLoading(true);
    try {
      if (user) {
        await cloudAuthService.logout();
      } else {
        await cloudAuthService.loginWithGoogle();
      }
    } catch (error) {
      if (!isBenignPopupAuthError(error)) {
        console.error("Falha na autenticação Google:", error);
      }
    } finally {
      setLoading(false);
    }
  };

  if (user) {
    const cloudState =
      loading || syncStatus === "syncing" ? "loading" : syncStatus === "error" ? "error" : "idle";
    return (
      <div
        data-state={cloudState}
        aria-busy={cloudState === "loading"}
        className="hidden sm:flex items-center gap-1.5 pl-2.5 pr-1 min-h-[44px] rounded-[10px] border text-xs transition-colors duration-150 bg-[var(--surface-card)] border-[var(--border-control)] text-[var(--ink-primary)] shrink-0"
        title={`Conectado à nuvem: ${user.email || user.displayName} | Status: ${syncStatus}`}
      >
        <div className="relative flex-shrink-0">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || "Médico"}
              className="w-5 h-5 rounded-full object-cover flex-shrink-0"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="w-5 h-5 rounded-full bg-[var(--clinical)] flex items-center justify-center text-xs text-white font-bold flex-shrink-0">
              {user.displayName ? user.displayName[0].toUpperCase() : "M"}
            </div>
          )}
          <span
            aria-hidden="true"
            className={`w-2 h-2 rounded-full absolute -bottom-0.5 -right-0.5 ring-2 ring-[var(--surface-card)] ${
              syncStatus === "syncing"
                ? "bg-[var(--clinical)] animate-ping"
                : syncStatus === "error"
                  ? "bg-[var(--status-danger)]"
                  : syncStatus === "offline"
                    ? "bg-[var(--accent-amber)]"
                    : "bg-[var(--clinical)]"
            }`}
          />
        </div>
        <div className="hidden sm:flex lg:hidden 2xl:flex flex-col items-start leading-tight min-w-0">
          <span className="font-semibold text-xs max-w-[80px] 2xl:max-w-[96px] truncate">
            {user.displayName?.split(" ")[0] || "Dr(a)."}
          </span>
          <div className="hidden 2xl:flex items-center gap-1 text-[11px]">
            {syncStatus === "syncing" && (
              <span className="text-[var(--ink-clinical)] font-medium">Sincronizando...</span>
            )}
            {syncStatus === "synced" && (
              <span
                className="text-[var(--ink-clinical)] font-medium"
                title="Modelos e postos sincronizados"
              >
                Sincronizado
              </span>
            )}
            {syncStatus === "offline" && (
              <span className="text-[var(--accent-amber)] font-medium" title="Operando localmente">
                Modo Local
              </span>
            )}
            {syncStatus === "error" && (
              <span
                className="text-[var(--status-danger)] font-medium"
                title="Erro ao sincronizar na nuvem"
              >
                Erro Sync
              </span>
            )}
            {syncStatus === "idle" && (
              <span className="text-[var(--ink-muted)] font-normal">Pronto</span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={handleToggleAuth}
          className="touch-target w-11 h-11 min-w-[44px] min-h-[44px] inline-flex items-center justify-center hover:text-[var(--status-danger)] rounded-[10px] transition-colors duration-150 text-[var(--ink-muted)] cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--status-danger)] outline-none shrink-0"
          title="Desconectar da nuvem"
          aria-label="Desconectar da Nuvem"
        >
          <Icon name="close" size={14} />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={handleToggleAuth}
      disabled={loading}
      data-state={loading ? "loading" : "idle"}
      aria-busy={loading || undefined}
      className="touch-target btn-tactile-secondary hidden sm:flex items-center justify-center gap-1.5 w-11 h-11 2xl:w-auto 2xl:px-3 py-0 text-xs focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none shrink-0"
      title="Conectar Conta Google para sincronização em nuvem (opcional)"
      aria-label="Conectar Nuvem"
    >
      <Icon
        name="cloud"
        size={16}
        className={`text-[var(--icon-secondary)] ${loading ? "animate-pulse" : ""}`}
      />
      <span className="hidden 2xl:inline text-xs font-semibold">
        {loading ? "Conectando..." : "Nuvem"}
      </span>
    </button>
  );
};

export const Header: React.FC<HeaderProps> = ({
  darkMode,
  onToggleDarkMode,
  onGoHome,
  onToggleSidebar,
  isSidebarOpen = false,
  activeTab = "prescription",
  documentsSubTab,
  onSelectTab,
  patient,
  onNavigateToEditor,
  prescriptionCount = 0,
  selectedExamsCount = 0,
  isInstallable = false,
  onInstallApp,
  onOpenCommandPalette,
  onOpenLgpdModal,
}) => {
  const patientWeight = patient?.weightKg && patient.weightKg > 0 ? patient.weightKg : 0;

  const quickNavTabs: Array<{
    id: ActiveTab;
    label: string;
    icon: string;
    shortcut: string;
    shortKey: string;
    badge?: string;
  }> = [
    {
      id: "prescription",
      label: "Receitas",
      icon: "receita",
      shortcut: "Alt+1",
      shortKey: "1",
      badge: prescriptionCount > 0 ? `${prescriptionCount}` : undefined,
    },
    {
      id: "documents",
      label: "Documentos",
      icon: "documentos",
      shortcut: "Alt+2",
      shortKey: "2",
      badge: selectedExamsCount > 0 ? `${selectedExamsCount}` : undefined,
    },
    {
      id: "sus",
      label: "Guias SUS",
      icon: "sus",
      shortcut: "Alt+6",
      shortKey: "6",
    },
    {
      id: "pediatric_calc",
      label: "Doses",
      icon: "calculate",
      shortcut: "Alt+3",
      shortKey: "3",
      badge: patientWeight > 0 ? `${patientWeight}kg` : undefined,
    },
    {
      id: "hospital",
      label: "Hospitalar",
      icon: "local_hospital",
      shortcut: "Alt+7",
      shortKey: "7",
    },
    {
      id: "scores",
      label: "Escores",
      icon: "monitor_heart",
      shortcut: "Alt+8",
      shortKey: "8",
    },
  ];

  const totalAmbCount = prescriptionCount + selectedExamsCount;
  const isAmbMacroActive = activeTab !== "scores" && activeTab !== "hospital";

  const macroModuleTabs: Array<{
    id: ActiveTab;
    macroId: string;
    label: string;
    icon: string;
    shortcut: string;
    badge?: string;
    isActive: boolean;
  }> = [
    {
      id: "prescription",
      macroId: "mod-01",
      label: "Ambulatorial & SUS",
      icon: "receita",
      shortcut: "Alt+1..6",
      badge: totalAmbCount > 0 ? `${totalAmbCount}` : undefined,
      isActive: isAmbMacroActive,
    },
    {
      id: "scores",
      macroId: "mod-02",
      label: "Escores CDSS",
      icon: "monitor_heart",
      shortcut: "Alt+8",
      badge: "114",
      isActive: activeTab === "scores",
    },
    {
      id: "hospital",
      macroId: "mod-03",
      label: "Hospitalar",
      icon: "local_hospital",
      shortcut: "Alt+7",
      isActive: activeTab === "hospital",
    },
  ];

  return (
    <header
      id="prescmed-header"
      className="sticky top-0 z-50 w-full transition-colors duration-150 no-print isolate bg-[var(--surface-card)] panel-projected-bottom"
    >
      <div className="w-full max-w-screen-2xl container mx-auto min-h-16 py-1.5 px-2.5 sm:px-4 lg:px-4 xl:px-6 flex items-center justify-between gap-2">
        {/* Left side: Menu trigger & Unified Brand Home Button */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
          <button
            id="btn-toggle-sidebar"
            type="button"
            onClick={onToggleSidebar}
            aria-label="Abrir ou fechar menu lateral"
            className="touch-target btn-tactile-icon flex-shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
          >
            <Icon name="menu" size={18} />
          </button>

          {/* Brand Emblem + Swiss Clinical Wordmark / Home Button */}
          <button
            type="button"
            aria-label="PresCMed — Início"
            onClick={onGoHome}
            className="touch-target flex items-center justify-center gap-2 px-1.5 min-h-[44px] min-w-[44px] rounded-[10px] transition-colors duration-150 cursor-pointer active:translate-y-px focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none group"
            title="Voltar ao início (Receitas — Alt+1)"
          >
            <BrandMark className="w-8 h-8 xl:w-9 xl:h-9 shrink-0 shadow-tactile-sm rounded-[10px] transition-transform duration-150 group-hover:scale-[1.03]" />
            <div className="sm:hidden flex items-baseline font-extrabold text-sm tracking-tight text-[var(--ink-primary)]">
              <span>PC</span>
              <span className="text-[var(--ink-clinical)] dark:text-[var(--ink-secondary)]">M</span>
            </div>
            <div className="hidden sm:flex lg:hidden xl:flex flex-col items-start leading-none">
              <span className="text-sm xl:text-[15px] tracking-tight text-[var(--ink-primary)]">
                <span className="font-extrabold">PresC</span>
                <span className="font-bold text-[var(--ink-clinical)] dark:text-[var(--ink-secondary)]">
                  Med
                </span>
              </span>
              <span className="hidden 2xl:inline text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--ink-muted)] mt-0.5">
                PEC • CFM • A4
              </span>
            </div>
          </button>
        </div>

        {/* Desktop Fluid Segmented Workspace Navigation:
            - Expanded sidebar: renders only the 3 Macro-Modules (MOD-01..03) without duplicating the 8 rail routes
            - Collapsed sidebar: renders quick access to the 6 clinical areas (13px / gap 8px / min-h 44px) */}
        {onSelectTab && (
          <nav
            aria-label="Áreas clínicas"
            className="hidden lg:flex items-center gap-1.5 nav-segmented-track min-w-0 max-w-full overflow-x-auto scrollbar-none"
          >
            {isSidebarOpen
              ? macroModuleTabs.map((macro) => (
                  <button
                    key={macro.macroId}
                    type="button"
                    data-macro-module={macro.macroId}
                    onClick={() => onSelectTab(macro.id)}
                    aria-current={macro.isActive ? "page" : undefined}
                    title={`${macro.label} (${macro.shortcut})`}
                    className={`touch-target px-3 py-1.5 min-h-[44px] min-w-[44px] rounded-[10px] text-[13px] flex items-center gap-1.5 transition-colors duration-150 cursor-pointer active:translate-y-px focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none whitespace-nowrap shrink-0 ${
                      macro.isActive
                        ? "nav-segmented-pill-active font-bold"
                        : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-hover)] font-semibold border border-transparent"
                    }`}
                  >
                    <Icon
                      name={macro.icon}
                      size={16}
                      filled={macro.isActive}
                      className={
                        macro.isActive
                          ? "text-[var(--icon-clinical)]"
                          : "text-[var(--icon-secondary)]"
                      }
                    />
                    <span>{macro.label}</span>
                    {macro.badge && (
                      <span
                        className={`text-[11px] font-bold px-1.5 py-0.5 rounded-[6px] clinical-unit clinical-tabular-nums ${
                          macro.isActive
                            ? "bg-[var(--surface-chip-muted)] text-[var(--ink-primary)] border border-[var(--hairline)]"
                            : "bg-[var(--surface-chip-muted)] text-[var(--ink-secondary)] border border-[var(--hairline)]"
                        }`}
                      >
                        {macro.badge}
                      </span>
                    )}
                  </button>
                ))
              : quickNavTabs.map((tab) => {
                  const isSusActive =
                    activeTab === "sus" || (activeTab === "documents" && documentsSubTab === "sus");
                  const isActive =
                    tab.id === "documents"
                      ? (activeTab === "documents" && documentsSubTab !== "sus") ||
                        activeTab === "certificate" ||
                        activeTab === "referral" ||
                        activeTab === "exams"
                      : tab.id === "sus"
                        ? isSusActive
                        : activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => onSelectTab(tab.id)}
                      aria-current={isActive ? "page" : undefined}
                      title={`${tab.label} (${tab.shortcut})`}
                      className={`touch-target px-2.5 py-1.5 min-h-[44px] min-w-[44px] rounded-[10px] text-[13px] flex items-center gap-1.5 transition-colors duration-150 cursor-pointer active:translate-y-px focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none whitespace-nowrap shrink-0 ${
                        isActive
                          ? "nav-segmented-pill-active font-bold"
                          : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-card)]/70 dark:hover:bg-white/[0.06] font-semibold border border-transparent"
                      }`}
                    >
                      <Icon
                        name={tab.icon}
                        size={15}
                        filled={isActive}
                        className={`${isActive ? "text-[var(--icon-clinical)]" : "text-[var(--icon-secondary)]"} hidden xl:inline-flex`}
                      />
                      <span>{tab.label}</span>
                      {tab.badge ? (
                        <span
                          className={`text-[11px] font-extrabold px-1.5 py-0.5 rounded-[6px] clinical-unit clinical-tabular-nums ${
                            isActive
                              ? "bg-[var(--clinical)] text-white"
                              : "bg-[var(--surface-card)] text-[var(--ink-secondary)] border border-[var(--hairline)]"
                          }`}
                        >
                          {tab.badge}
                        </span>
                      ) : (
                        <span aria-hidden="true" className="sr-only kbd-shortcut-chip">
                          {tab.shortcut}
                        </span>
                      )}
                    </button>
                  );
                })}
          </nav>
        )}

        {/* Right Command & Context Cluster: Search Ctrl+K, Cloud, Install & Theme */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 justify-end">
          {onOpenCommandPalette && (
            <button
              id="btn-open-command-palette"
              type="button"
              onClick={onOpenCommandPalette}
              title="Busca rápida de medicamentos, kits, protocolos e guias SUS (Ctrl+K)"
              className="touch-target btn-tactile-secondary w-11 h-11 sm:w-auto sm:px-2.5 py-0 flex items-center justify-center gap-1.5 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none shrink-0"
            >
              <Icon name="search" size={16} className="text-[var(--icon-muted)]" />
              <span className="sr-only sm:not-sr-only text-xs font-semibold text-[var(--ink-primary)]">
                Buscar
              </span>
              <span className="hidden md:inline kbd-shortcut-chip font-bold text-[var(--ink-secondary)] bg-[var(--surface-chip-muted)] border border-[var(--hairline)] clinical-tabular-nums">
                Ctrl+K
              </span>
            </button>
          )}

          {onNavigateToEditor && !onSelectTab && (
            <button
              type="button"
              onClick={onNavigateToEditor}
              className="touch-target btn-tactile-secondary hidden md:flex items-center gap-1.5 px-2.5 py-0 text-xs focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none shrink-0"
              title="Abrir Editor Livre de Documentos A4"
            >
              <Icon name="editor" size={16} className="text-[var(--icon-muted)]" />
              <span>Editor</span>
            </button>
          )}

          <CloudAuthButton />

          {onOpenLgpdModal && (
            <button
              id="btn-header-lgpd-security"
              type="button"
              onClick={onOpenLgpdModal}
              aria-label="Segurança, Seleção de Cookies e LGPD"
              title="Central de Privacidade, Seleção de Cookies e Conformidade LGPD (Lei nº 13.709/2018)"
              className="touch-target btn-tactile-icon hidden sm:flex focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none shrink-0"
            >
              <Icon name="shield" size={16} className="text-[var(--icon-secondary)]" />
            </button>
          )}

          {isInstallable && onInstallApp && (
            <button
              id="btn-header-install-pwa"
              type="button"
              onClick={onInstallApp}
              className="touch-target btn-tactile-secondary hidden 2xl:flex items-center justify-center gap-1.5 px-3 py-0 text-xs focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none shrink-0"
              title="Baixar e instalar PresCMed como aplicativo offline no celular ou computador"
              aria-label="Instalar Aplicativo PresCMed"
            >
              <Icon name="download" size={15} className="text-[var(--icon-secondary)] shrink-0" />
              <span>Baixar App</span>
            </button>
          )}

          <button
            type="button"
            id="btn-toggle-theme"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? "Mudar para Modo Claro" : "Mudar para Modo Escuro"}
            className="touch-target btn-tactile-icon focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none shrink-0"
            title={darkMode ? "Ativar Modo Claro" : "Ativar Modo Escuro"}
          >
            {darkMode ? (
              <Icon name="light_mode" size={18} className="text-[var(--icon-sun)]" />
            ) : (
              <Icon name="dark_mode" size={18} className="text-[var(--icon-primary)]" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
