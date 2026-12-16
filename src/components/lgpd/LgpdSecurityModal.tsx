import type React from "react";
import { useEffect, useRef, useState } from "react";
import { useOptionalPatientsWorkspace } from "../../contexts/PatientsWorkspaceContext";
import { useModalAccessibility } from "../../hooks/useModalAccessibility";
import { invokeVaultLockCallback, lgpdConsentService } from "../../services/lgpdConsentService";
import type { LgpdConsentPreferences } from "../../types";
import { ConfirmationModal } from "../ConfirmationModal";
import { Icon } from "../Icon";
import { VaultLgpdSection } from "../vault/VaultLgpdSection";

export interface LgpdSecurityModalProps {
  isOpen: boolean;
  darkMode: boolean;
  consent: LgpdConsentPreferences;
  isCloudAuthenticated: boolean;
  cloudUserEmail?: string | null;
  onSavePreferences: (prefs: {
    cloudAuthCookies: boolean;
    aiCloudProcessing?: boolean;
    vaultE2eeSync?: boolean;
    vaultAutoSync?: boolean;
    keepLocalPhiOnTrustedDevice?: boolean;
    sharedComputerMode: boolean;
    dismissedNoLoginNotice?: boolean;
  }) => void;
  onAcceptEssentialOnly: () => void;
  onAcceptAll: () => void;
  onClearActiveConsultation?: () => Promise<void> | void;
  onSanitizeShiftData: () => Promise<void> | void;
  onEraseAllLocalData: () => Promise<void>;
  onOpenBackupModal: () => void;
  onClose: () => void;
}

type LgpdConfirmAction = null | "clear_active" | "sanitize_shift" | "erase_all";

const LgpdSwitchCard: React.FC<{
  id: string;
  icon: string;
  iconClass: string;
  label: string;
  srLabel: string;
  checked: boolean;
  activeBgClass: string;
  onToggle: () => void;
  children: React.ReactNode;
}> = ({ id, icon, iconClass, label, srLabel, checked, activeBgClass, onToggle, children }) => (
  <div className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-modal-subbar)] space-y-2">
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <Icon name={icon} size={18} className={`${iconClass} shrink-0`} />
        <label
          htmlFor={id}
          className="text-xs sm:text-sm font-bold text-[var(--text-main)] cursor-pointer"
        >
          {label}
        </label>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onToggle}
        className="touch-target relative inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center cursor-pointer rounded-full focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
      >
        <span className="sr-only">{srLabel}</span>
        <span
          aria-hidden="true"
          className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ${
            checked ? activeBgClass : "bg-[var(--border-control)]"
          }`}
        >
          <span
            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition duration-200 ${
              checked ? "translate-x-5" : "translate-x-0"
            }`}
          />
        </span>
      </button>
    </div>
    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{children}</p>
  </div>
);

export const LgpdSecurityModal: React.FC<LgpdSecurityModalProps> = ({
  isOpen,
  darkMode,
  consent,
  isCloudAuthenticated,
  cloudUserEmail,
  onSavePreferences,
  onAcceptEssentialOnly,
  onAcceptAll,
  onClearActiveConsultation,
  onSanitizeShiftData,
  onEraseAllLocalData,
  onOpenBackupModal,
  onClose,
}) => {
  const modalRef = useRef<HTMLDivElement>(null);
  const patientsWs = useOptionalPatientsWorkspace();

  const [cloudCookiesEnabled, setCloudCookiesEnabled] = useState<boolean>(consent.cloudAuthCookies);
  const [aiProcessingEnabled, setAiProcessingEnabled] = useState<boolean>(
    Boolean(consent.aiCloudProcessing),
  );
  const [vaultE2eeEnabled, setVaultE2eeEnabled] = useState<boolean>(Boolean(consent.vaultE2eeSync));
  const [vaultAutoSyncEnabled, setVaultAutoSyncEnabled] = useState<boolean>(
    Boolean(consent.vaultAutoSync),
  );
  const [keepLocalPhiOnTrustedDevice, setKeepLocalPhiOnTrustedDevice] = useState<boolean>(
    Boolean(consent.keepLocalPhiOnTrustedDevice),
  );
  const [sharedPcEnabled, setSharedPcEnabled] = useState<boolean>(consent.sharedComputerMode);
  const [showNoLoginBanner, setShowNoLoginBanner] = useState<boolean>(
    !consent.dismissedNoLoginNotice,
  );
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [isProcessingAction, setIsProcessingAction] = useState<boolean>(false);
  const [confirmAction, setConfirmAction] = useState<LgpdConfirmAction>(null);

  const handleOuterClose = () => {
    if (confirmAction !== null) return;
    onClose();
  };

  useModalAccessibility({ isOpen, onClose: handleOuterClose, containerRef: modalRef });

  useEffect(() => {
    if (isOpen) {
      setCloudCookiesEnabled(consent.cloudAuthCookies);
      setAiProcessingEnabled(Boolean(consent.aiCloudProcessing));
      setVaultE2eeEnabled(Boolean(consent.vaultE2eeSync));
      setVaultAutoSyncEnabled(Boolean(consent.vaultAutoSync));
      setKeepLocalPhiOnTrustedDevice(Boolean(consent.keepLocalPhiOnTrustedDevice));
      setSharedPcEnabled(consent.sharedComputerMode);
      setShowNoLoginBanner(!consent.dismissedNoLoginNotice);
      setFeedbackMessage(null);
      setConfirmAction(null);
    }
  }, [isOpen, consent]);

  if (!isOpen) return null;

  const handleSaveCustom = () => {
    const nextVaultE2ee = cloudCookiesEnabled ? vaultE2eeEnabled : false;
    if (!nextVaultE2ee) {
      invokeVaultLockCallback();
    }
    onSavePreferences({
      cloudAuthCookies: cloudCookiesEnabled,
      aiCloudProcessing: aiProcessingEnabled,
      vaultE2eeSync: nextVaultE2ee,
      vaultAutoSync: nextVaultE2ee ? vaultAutoSyncEnabled : false,
      keepLocalPhiOnTrustedDevice: sharedPcEnabled ? false : keepLocalPhiOnTrustedDevice,
      sharedComputerMode: sharedPcEnabled,
      dismissedNoLoginNotice: !showNoLoginBanner,
    });
    setFeedbackMessage("Preferências de cookies e segurança LGPD salvas com sucesso.");
    setTimeout(() => {
      onClose();
    }, 600);
  };

  const handleOpenVaultFromSection = () => {
    lgpdConsentService.saveConsent(
      {
        cloudAuthCookies: true,
        vaultE2eeSync: true,
        vaultAutoSync: vaultAutoSyncEnabled,
        keepLocalPhiOnTrustedDevice: sharedPcEnabled ? false : keepLocalPhiOnTrustedDevice,
      },
      { markConsentedNow: true },
    );
    onClose();
    patientsWs?.setVaultModalOpen(true);
  };

  const handleConfirmedDestructiveAction = async () => {
    const action = confirmAction;
    setConfirmAction(null);
    if (!action) return;
    setIsProcessingAction(true);
    try {
      if (action === "clear_active") {
        if (onClearActiveConsultation) {
          await onClearActiveConsultation();
        } else {
          await lgpdConsentService.clearActiveConsultationOnly();
        }
        setFeedbackMessage(
          "Consulta ativa na tela limpa. Seu diretório local de pacientes, histórico longitudinal e leitos foram preservados.",
        );
      } else if (action === "sanitize_shift") {
        await onSanitizeShiftData();
        setFeedbackMessage(
          "Plantão encerrado: pacientes locais, fila do dia, histórico, leitos e sessões de IA foram apagados deste navegador.",
        );
      } else if (action === "erase_all") {
        await onEraseAllLocalData();
        setFeedbackMessage(
          "Toda a base local do PresCMed (localStorage e IndexedDB) foi eliminada deste navegador.",
        );
      }
    } finally {
      setIsProcessingAction(false);
    }
  };

  const confirmConfig =
    confirmAction === "clear_active"
      ? {
          title: "Limpar apenas a consulta ativa na tela?",
          description:
            "Remove apenas o paciente, receita, exames, atestado, encaminhamento, formulário SUS e rascunho abertos na tela agora. Seu diretório local de pacientes, histórico longitudinal e leitos hospitalares serão preservados.",
          confirmLabel: "Limpar Consulta Ativa",
          variant: "warning" as const,
        }
      : confirmAction === "sanitize_shift"
        ? {
            title: "Encerrar plantão em computador compartilhado?",
            description:
              "ATENÇÃO: esta ação apagará permanentemente TODOS os pacientes locais, histórico longitudinal, fila do dia, leitos hospitalares e sessões de IA salvos neste navegador (mantendo seu CRM, timbrados e o Cofre E2EE na nuvem intactos).",
            confirmLabel: "Apagar Todo Histórico Local",
            variant: "danger" as const,
          }
        : {
            title: "Eliminar Toda a Base Local deste Navegador?",
            description:
              "Esta ação exercerá a eliminação completa prevista no Art. 18, VI da LGPD: apagará todos os pacientes, receitas, leitos hospitalares, timbrados, modelos salvos e configurações deste navegador. Exporte seu backup (.pcm.enc.json) antes se desejar guardar seus dados.",
            confirmLabel: "Eliminar Todos os Dados Locais",
            variant: "danger" as const,
          };

  return (
    <div
      ref={modalRef}
      id="prescmed-lgpd-security-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lgpd-security-modal-title"
      data-state={isProcessingAction ? "loading" : "idle"}
      aria-busy={isProcessingAction}
      className="fixed inset-0 z-[1100] flex items-center justify-center p-3 sm:p-5 bg-[var(--modal-scrim-bg)] isolate animate-backdrop-fade no-print"
      onClick={(e) => {
        if (e.target === e.currentTarget && confirmAction === null) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && confirmAction === null) onClose();
      }}
    >
      <div className="w-full max-w-2xl tactile-modal modal-content text-[var(--text-main)] rounded-2xl overflow-hidden flex flex-col max-h-[92vh] modal-surface-spring">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[var(--hairline)] flex items-center justify-between bg-transparent">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--surface-chip-muted)] text-[var(--ink-clinical)] border border-[var(--hairline)] flex items-center justify-center shrink-0">
              <Icon name="shield" size={22} filled />
            </div>
            <div>
              <h2 id="lgpd-security-modal-title" className="text-base sm:text-lg font-bold">
                Segurança, Seleção de Cookies &amp; Conformidade LGPD
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Lei Geral de Proteção de Dados (Lei nº 13.709/2018) • Sigilo Médico CFM (Res.
                2.381/2024 e 1.821/2007)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOuterClose}
            aria-label="Fechar central de segurança e LGPD"
            className="btn-tactile-icon touch-target text-[var(--ink-muted)] hover:text-[var(--ink-primary)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 custom-scrollbar">
          {/* Status Atual dinâmico: Local vs Nuvem Timbrados vs Cofre E2EE */}
          <div className="p-3.5 rounded-2xl bg-[var(--surface-card-lit)] border border-[var(--border-medium)] flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 bg-[var(--surface-chip-muted)] text-[var(--ink-clinical)] border border-[var(--hairline)]">
              <Icon name={isCloudAuthenticated ? "cloud_done" : "lock"} size={18} />
            </div>
            <div className="space-y-1 text-xs leading-relaxed">
              <div className="flex flex-wrap items-center gap-2">
                <strong className="font-bold text-sm text-[var(--ink-primary)]">
                  {isCloudAuthenticated
                    ? `Nuvem Opcional Conectada (${cloudUserEmail || "Conta Google"})`
                    : "Operando em Modo 100% Local (Sem Login)"}
                </strong>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[var(--surface-chip-muted)] text-[var(--ink-secondary)] border border-[var(--hairline)]">
                  {consent.consentedAt
                    ? `Consentimento registrado em ${new Date(consent.consentedAt).toLocaleDateString("pt-BR")}`
                    : "Aguardando seleção de cookies"}
                </span>
              </div>
              <p className="text-[var(--ink-secondary)]">
                {isCloudAuthenticated
                  ? vaultE2eeEnabled
                    ? "Cofre E2EE Zero-Knowledge ativo: seus dados clínicos só trafegam cifrados (AES-GCM-256) com sua senha-mestra, além dos seus postos de trabalho (timbrados) e modelos."
                    : "Modo 100% local para dados nominais de pacientes: a sincronização em nuvem armazena apenas seus postos de trabalho (timbrados) e modelos reutilizáveis em branco. Pacientes, receitas e leitos permanecem apenas neste navegador."
                  : "Você não fez login. Todos os dados clínicos, receitas, timbrados e modelos estão gravados exclusivamente neste navegador (localStorage e IndexedDB), sem qualquer comunicação com servidores externos."}
              </p>
            </div>
          </div>

          {/* SEÇÃO 1: SELEÇÃO GRANULAR DE COOKIES E ARMAZENAMENTO */}
          <section aria-labelledby="lgpd-cookies-heading" className="space-y-3">
            <h3
              id="lgpd-cookies-heading"
              className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5"
            >
              <Icon name="tune" size={16} className="text-[var(--ink-clinical)]" />
              <span>1. Seleção de Cookies e Armazenamento no Navegador</span>
            </h3>

            {/* Categoria 1: Estritamente Necessários */}
            <div className="p-4 rounded-2xl border border-[var(--hairline)] bg-[var(--surface-modal-subbar)] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Icon
                    name="verified_user"
                    size={18}
                    className="text-[var(--ink-clinical)] shrink-0"
                  />
                  <span className="text-xs sm:text-sm font-bold text-[var(--text-main)]">
                    Cookies e Armazenamento Estritamente Necessários (Offline-First)
                  </span>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--surface-chip-muted)] text-[var(--ink-primary)] border border-[var(--hairline)] text-[11px] font-bold shrink-0">
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-[var(--ink-clinical)] shrink-0"
                    aria-hidden="true"
                  />
                  <span>Sempre Ativo</span>
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Indispensáveis para o funcionamento clínico 100% offline: prescrição ativa, cálculo
                pediátrico, folha A4, tema (<code className="font-mono">prescmed_theme</code>),{" "}
                <code className="font-mono">IndexedDB / PresCMed_DB</code>, cache PWA e esta escolha
                LGPD. <strong>Sem rastreadores publicitários ou analytics.</strong>
              </p>
            </div>

            <LgpdSwitchCard
              id="switch-cloud-cookies"
              icon="cloud"
              iconClass="text-[var(--ink-clinical)]"
              label="Cookies de Autenticação e Sincronização em Nuvem (Google Firebase)"
              srLabel="Permitir cookies de autenticação Google Firebase"
              checked={cloudCookiesEnabled}
              activeBgClass="bg-[var(--clinical)]"
              onToggle={() => setCloudCookiesEnabled((prev) => !prev)}
            >
              Autoriza carregamento sob demanda do{" "}
              <code className="font-mono">vendor-firebase</code> e cookies técnicos de sessão Google
              para sincronizar timbrados e modelos.
            </LgpdSwitchCard>

            <LgpdSwitchCard
              id="switch-ai-cloud-processing"
              icon="auto_awesome"
              iconClass="text-[var(--ink-clinical)]"
              label="Assistente IA e Importação Multimodal (Opt-in LGPD)"
              srLabel="Permitir processamento assistido por IA"
              checked={aiProcessingEnabled}
              activeBgClass="bg-[var(--clinical)]"
              onToggle={() => setAiProcessingEnabled((prev) => !prev)}
            >
              Opcional e exige login Google. Envia apenas o texto/anexo selecionado para{" "}
              <code className="font-mono">prescmed-api</code> em modo{" "}
              <code className="font-mono">store: false</code>.
            </LgpdSwitchCard>

            <VaultLgpdSection
              isCloudAuthenticated={isCloudAuthenticated}
              sharedComputerMode={sharedPcEnabled}
              vaultE2eeSync={vaultE2eeEnabled}
              onChangeVaultE2eeSync={(enabled) => {
                setVaultE2eeEnabled(enabled);
                if (enabled) {
                  setCloudCookiesEnabled(true);
                  setVaultAutoSyncEnabled(true);
                } else {
                  setVaultAutoSyncEnabled(false);
                }
              }}
              vaultAutoSync={vaultAutoSyncEnabled}
              onChangeVaultAutoSync={setVaultAutoSyncEnabled}
              keepLocalPhiOnTrustedDevice={keepLocalPhiOnTrustedDevice}
              onChangeKeepLocalPhiOnTrustedDevice={setKeepLocalPhiOnTrustedDevice}
              onOpenVaultModal={handleOpenVaultFromSection}
            />

            <LgpdSwitchCard
              id="switch-shared-pc-mode"
              icon="local_hospital"
              iconClass="text-[var(--accent-amber)]"
              label="Modo Computador Compartilhado de Plantão (UBS / UPA / Enfermaria)"
              srLabel="Ativar modo computador compartilhado de plantão"
              checked={sharedPcEnabled}
              activeBgClass="bg-[var(--accent-amber)]"
              onToggle={() => setSharedPcEnabled((prev) => !prev)}
            >
              Mantém visível a faixa rápida para encerrar o plantão e apagar todos os dados locais
              de pacientes ao final do turno (Art. 46 da LGPD).
            </LgpdSwitchCard>

            {!isCloudAuthenticated && !sharedPcEnabled && (
              <label className="flex items-center gap-2.5 px-3 py-2 min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] text-xs cursor-pointer">
                <input
                  id="lgpd-show-no-login-banner"
                  name="showNoLoginBanner"
                  type="checkbox"
                  checked={showNoLoginBanner}
                  onChange={(e) => setShowNoLoginBanner(e.target.checked)}
                  className="rounded cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
                />
                <span className="text-[var(--text-secondary)]">
                  Exibir faixa informativa de{" "}
                  <strong>&ldquo;Modo Local • Sem Login (LGPD)&rdquo;</strong> no topo
                </span>
              </label>
            )}
          </section>

          {/* SEÇÃO 2: HIGIENIZAÇÃO SEPARADA E DIREITOS LGPD */}
          <section aria-labelledby="lgpd-rights-heading" className="space-y-3 pt-1">
            <h3
              id="lgpd-rights-heading"
              className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5"
            >
              <Icon name="security" size={16} className="text-[var(--ink-clinical)]" />
              <span>2. Higienização de Plantão &amp; Direitos LGPD (Art. 18 e 46)</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Ação 1: Limpar APENAS Consulta Ativa */}
              <button
                id="btn-lgpd-modal-clear-active"
                type="button"
                onClick={() => setConfirmAction("clear_active")}
                className="p-3.5 min-h-[44px] rounded-2xl border border-[var(--accent-amber-border)] bg-[var(--surface-card-lit)] hover:border-[var(--border-control)] text-left flex flex-col justify-between gap-2 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
              >
                <div className="flex items-center gap-2 text-[var(--ink-primary)] font-bold text-xs">
                  <Icon
                    name="ink_eraser"
                    size={18}
                    className="text-[var(--accent-amber)] shrink-0"
                  />
                  <span>Limpar apenas consulta ativa na tela</span>
                </div>
                <p className="text-[11px] text-[var(--ink-secondary)] leading-snug">
                  Limpa paciente, receita, exames, atestado e rascunho abertos agora, preservando
                  seu diretório local de pacientes, histórico longitudinal e leitos.
                </p>
              </button>

              {/* Ação 2: Encerrar Plantão em Computador Compartilhado */}
              <button
                id="btn-lgpd-modal-sanitize-shift"
                type="button"
                onClick={() => setConfirmAction("sanitize_shift")}
                className="p-3.5 min-h-[44px] rounded-2xl border border-[var(--accent-rose-border)] bg-[var(--surface-card-lit)] hover:border-[var(--status-danger)]/50 text-left flex flex-col justify-between gap-2 transition-colors cursor-pointer group focus-visible:ring-2 focus-visible:ring-[var(--status-danger)] outline-none"
              >
                <div className="flex items-center gap-2 text-[var(--ink-primary)] group-hover:text-[var(--status-danger)] font-bold text-xs transition-colors">
                  <Icon name="warning" size={18} className="text-[var(--status-danger)] shrink-0" />
                  <span>
                    Encerrar plantão em computador compartilhado (apagar todo histórico local)
                  </span>
                </div>
                <p className="text-[11px] text-[var(--ink-secondary)] leading-snug">
                  Apaga todos os pacientes, fila, histórico, leitos e sessões de IA deste navegador,
                  mantendo CRM, timbrados e Cofre E2EE na nuvem intactos.
                </p>
              </button>

              {/* Ação 3: Portabilidade */}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenBackupModal();
                }}
                className="p-3.5 min-h-[44px] rounded-2xl border border-[var(--border-medium)] bg-[var(--surface-card-lit)] hover:border-[var(--border-control)] text-left flex flex-col justify-between gap-2 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
              >
                <div className="flex items-center gap-2 text-[var(--ink-primary)] font-bold text-xs">
                  <Icon
                    name="cloud_download"
                    size={18}
                    className="text-[var(--ink-clinical)] shrink-0"
                  />
                  <span>Portabilidade (.pcm.enc.json / .pcm.json)</span>
                </div>
                <p className="text-[11px] text-[var(--ink-secondary)] leading-snug">
                  Exporte ou restaure locais, modelos, pacientes, atendimentos e leitos em arquivo
                  local (Art. 18, V).
                </p>
              </button>

              {/* Ação 4: Eliminação Total */}
              <button
                id="btn-lgpd-modal-erase-all"
                type="button"
                onClick={() => setConfirmAction("erase_all")}
                className="p-3.5 min-h-[44px] rounded-2xl border border-[var(--accent-rose-border)] bg-[var(--surface-card-lit)] hover:border-[var(--status-danger)]/50 text-left flex flex-col justify-between gap-2 transition-colors cursor-pointer group focus-visible:ring-2 focus-visible:ring-[var(--status-danger)] outline-none"
              >
                <div className="flex items-center gap-2 text-[var(--ink-primary)] group-hover:text-[var(--status-danger)] font-bold text-xs transition-colors">
                  <Icon name="delete" size={18} className="text-[var(--status-danger)] shrink-0" />
                  <span>Eliminar Base Local</span>
                </div>
                <p className="text-[11px] text-[var(--ink-secondary)] leading-snug">
                  Apaga 100% dos dados do PresCMed (<code className="font-mono">localStorage</code>{" "}
                  + <code className="font-mono">IndexedDB</code>) deste navegador (Art. 18, VI).
                </p>
              </button>
            </div>
          </section>

          {feedbackMessage && (
            <div
              role="status"
              aria-live="polite"
              className="p-3 rounded-xl bg-[var(--surface-card-lit)] border border-[var(--border-medium)] text-[var(--ink-primary)] text-xs font-semibold flex items-center gap-2 animate-tab-fade"
            >
              <Icon name="check_circle" size={16} className="text-[var(--ink-clinical)] shrink-0" />
              <span>{feedbackMessage}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 border-t border-[var(--hairline)] bg-[var(--surface-modal-subbar)] flex flex-col sm:flex-row items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => {
                onAcceptEssentialOnly();
                onClose();
              }}
              className="btn-tactile-secondary touch-target flex-1 sm:flex-initial min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
            >
              Apenas Necessários
            </button>
            <button
              type="button"
              onClick={() => {
                onAcceptAll();
                onClose();
              }}
              className="btn-tactile-secondary touch-target flex-1 sm:flex-initial min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
            >
              Aceitar Todos
            </button>
          </div>

          <button
            id="btn-lgpd-save-preferences"
            type="button"
            onClick={handleSaveCustom}
            className="touch-target w-full sm:w-auto btn-tactile-primary min-h-[44px] px-5 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
          >
            <Icon name="check" size={16} />
            <span>Salvar Preferências LGPD</span>
          </button>
        </div>
      </div>

      <ConfirmationModal
        isOpen={confirmAction !== null}
        title={confirmConfig.title}
        description={confirmConfig.description}
        confirmLabel={confirmConfig.confirmLabel}
        cancelLabel="Cancelar"
        variant={confirmConfig.variant}
        darkMode={darkMode}
        onConfirm={() => void handleConfirmedDestructiveAction()}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
};

export default LgpdSecurityModal;
