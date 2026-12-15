import type React from "react";
import { useEffect, useRef, useState } from "react";
import { AI_BRAND } from "../../config/aiBrand";
import { useAiAssistantUi } from "../../contexts/AiAssistantUiContext";
import { type UiChatTurn, useClinicalAiAssistant } from "../../hooks/useClinicalAiAssistant";
import { cloudAuthService, isBenignPopupAuthError } from "../../services/cloud/cloudAuthService";
import "../../styles/ai-acrylic.css";
import type { AiCardOriginToken } from "../../utils/ai/a2uiCardOrigin";
import { SafeClinicalMarkdown } from "../../utils/ai/safeMarkdown";
import { Icon } from "../Icon";
import { AiAssistantCardRenderer } from "./AiAssistantCards";
import { AiCitationsBar, AiGroundingWarningBanner } from "./AiCitationsBar";
import { AiSessionPicker } from "./AiSessionPicker";

export interface ClinicalAiAssistantPanelProps {
  isOpen: boolean;
  onClose: (opts?: { restoreFocus?: boolean }) => void;
}

const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]";
const PANEL_ICON_BTN_CLASS = `touch-target satin-soft min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer transition-colors ${FOCUS_RING}`;
const SUBBAR_CHIP_CLASS = `satin-soft min-h-[44px] px-2.5 font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] data-[active=true]:border-[var(--ink-accent)] data-[active=true]:text-[var(--ink-primary)] data-[active=true]:font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${FOCUS_RING}`;
const FOOTER_ACTION_BTN_CLASS = `satin-soft min-h-[44px] px-2.5 rounded-xl text-xs font-medium text-[var(--ink-primary)] flex items-center gap-1.5 disabled:opacity-50 cursor-pointer transition-colors ${FOCUS_RING}`;

export const ClinicalAiAssistantPanel: React.FC<ClinicalAiAssistantPanelProps> = ({
  isOpen,
  onClose,
}) => {
  const ai = useClinicalAiAssistant(isOpen);
  const {
    focusPanelOnOpenRef,
    triggerRef,
    layoutMode,
    setLayoutMode,
    isExpandedWidth,
    toggleExpandedWidth,
  } = useAiAssistantUi();
  const [isSigningIn, setIsSigningIn] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const logRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!isOpen || !focusPanelOnOpenRef.current) return;
    focusPanelOnOpenRef.current = false;
    if (textareaRef.current && !textareaRef.current.disabled) {
      textareaRef.current.focus();
      return;
    }
    panelRef.current?.focus();
  }, [isOpen, focusPanelOnOpenRef]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (
        typeof document !== "undefined" &&
        document.querySelector('[role="dialog"][aria-modal="true"]')
      )
        return;
      onClose({ restoreFocus: true });
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || layoutMode !== "drawer" || typeof document === "undefined") return;
    const lockBody = typeof window !== "undefined" && window.innerWidth < 1024;
    const prevOverflow = lockBody ? document.body.style.overflow : null;
    if (lockBody) document.body.style.overflow = "hidden";
    const onPointerDown = (e: PointerEvent) => {
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      const target = e.target;
      if (!(target instanceof Node)) return;
      if (panelRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      if (target instanceof Element && target.closest(".ai-toast")) return;
      onClose({ restoreFocus: false });
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      if (prevOverflow !== null) document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, layoutMode, onClose, triggerRef]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!isOpen || !el) return;
    if (!ai.composerText) {
      el.style.height = "";
      return;
    }
    el.style.height = "auto";
    const nextHeight = Math.min(140, Math.max(48, el.scrollHeight));
    el.style.height = `${nextHeight}px`;
  }, [ai.composerText, isOpen]);

  useEffect(() => {
    if (!isOpen || !logRef.current) return;
    if (
      ai.activeSession.turns.length === 0 &&
      !ai.streamingText &&
      !ai.streamingCards.length &&
      !ai.errorMessage
    )
      return;
    logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [
    isOpen,
    ai.activeSession.turns.length,
    ai.streamingText,
    ai.streamingCards.length,
    ai.errorMessage,
  ]);

  if (!isOpen) return null;

  const canSendCloudAi =
    ai.isOnline && Boolean(ai.state.cloudUser) && Boolean(ai.state.lgpdConsent.aiCloudProcessing);

  const missingPreconditionMessage = !ai.isOnline
    ? `Modo Offline: a ${AI_BRAND.name} requer conexão com a internet.`
    : !ai.state.cloudUser
      ? `Faça login com sua conta Google acima para enviar mensagens à ${AI_BRAND.name}.`
      : !ai.state.lgpdConsent.aiCloudProcessing
        ? "Ative o consentimento de Assistente IA (Art. 11) na central LGPD para enviar."
        : null;

  const handleGoogleLogin = async () => {
    if (isSigningIn) return;
    setIsSigningIn(true);
    try {
      await cloudAuthService.loginWithGoogle();
    } catch (error) {
      if (!isBenignPopupAuthError(error)) {
        ai.setErrorMessage("Não foi possível autenticar sua conta Google agora.");
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) void ai.importDocument(file);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing || e.key !== "Enter" || e.shiftKey) return;
    e.preventDefault();
    if (!canSendCloudAi) {
      if (missingPreconditionMessage) ai.setErrorMessage(missingPreconditionMessage);
      return;
    }
    if (ai.composerText.trim()) void ai.sendMessage();
  };

  const panelPositionClass =
    layoutMode === "docked"
      ? "fixed inset-x-2 top-16 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] sm:inset-x-auto sm:right-0 sm:w-[min(var(--nuwa-panel-width,480px),100vw)] lg:top-[65px] lg:bottom-0 lg:h-[calc(100dvh-65px)] z-[60] rounded-2xl lg:rounded-none"
      : "fixed inset-x-2 top-16 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] sm:inset-x-auto sm:top-[4.5rem] sm:right-4 lg:bottom-4 sm:w-[min(var(--nuwa-panel-width,480px),calc(100vw-2rem))] z-[60] rounded-2xl";

  return (
    <>
      {layoutMode === "drawer" && (
        <div
          data-testid="nuwa-drawer-backdrop"
          aria-hidden="true"
          onClick={() => onClose({ restoreFocus: false })}
          className="no-print fixed inset-x-0 top-16 bottom-0 z-[55] bg-transparent lg:pointer-events-none"
        />
      )}
      <section
        id={AI_BRAND.panelId}
        ref={panelRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby={AI_BRAND.titleId}
        tabIndex={-1}
        data-nuwa-expanded={isExpandedWidth ? "true" : "false"}
        className={`no-print flex flex-col overscroll-contain surface-ai-acrylic text-[var(--ink-primary)] overflow-hidden transition-[width] duration-150 ${panelPositionClass}`}
      >
        {/* Header compacto */}
        <header className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-[var(--border-subtle)] surface-ai-acrylic-header">
          <div className="flex items-center gap-2 min-w-0">
            <Icon name="auto_awesome" size={18} className="text-[var(--ink-clinical)] shrink-0" />
            <h2
              id={AI_BRAND.titleId}
              className="text-sm font-semibold truncate text-[var(--ink-primary)]"
            >
              {AI_BRAND.fullTitle}
            </h2>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={ai.startNewSession}
              aria-label="Nova conversa"
              className="satin-soft min-h-[44px] px-2.5 text-xs font-medium text-[var(--ink-primary)] flex items-center gap-1 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
            >
              <Icon name="add" size={16} />
              <span>Nova</span>
            </button>
            <button
              type="button"
              onClick={toggleExpandedWidth}
              aria-pressed={isExpandedWidth}
              aria-label={isExpandedWidth ? "Restaurar largura padrão" : "Ampliar largura do chat"}
              title={isExpandedWidth ? "Restaurar largura padrão" : "Ampliar largura do chat"}
              className={`hidden sm:inline-flex ${PANEL_ICON_BTN_CLASS}`}
            >
              {isExpandedWidth ? (
                <Icon name="close_fullscreen" size={18} />
              ) : (
                <Icon name="open_in_full" size={18} />
              )}
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode((m) => (m === "drawer" ? "docked" : "drawer"))}
              aria-label={
                layoutMode === "drawer" ? "Acoplar painel lateral" : "Modo janela flutuante"
              }
              title={layoutMode === "drawer" ? "Acoplar painel lateral" : "Modo janela flutuante"}
              className={`hidden xl:inline-flex ${PANEL_ICON_BTN_CLASS}`}
            >
              {layoutMode === "drawer" ? (
                <Icon name="menu_open" size={18} />
              ) : (
                <Icon name="layers" size={18} />
              )}
            </button>
            <button
              type="button"
              onClick={() => onClose({ restoreFocus: true })}
              aria-label={AI_BRAND.closeLabel}
              className={PANEL_ICON_BTN_CLASS}
            >
              <Icon name="close" size={18} />
            </button>
          </div>
        </header>

        {/* Controles compactos em 1 barra: privacidade, grounding, análise profunda, cota e sessões */}
        <div className="flex items-center justify-between gap-1.5 px-3 py-1.5 border-b border-[var(--border-subtle)] surface-ai-acrylic-subbar text-xs overflow-x-auto scrollbar-none">
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => ai.setPiiRedactionEnabled((v) => !v)}
              aria-pressed={ai.piiRedactionEnabled}
              data-active={ai.piiRedactionEnabled}
              title={ai.piiRedactionEnabled ? "PII Oculta (redação LGPD ativa)" : "PII Visível"}
              className={SUBBAR_CHIP_CLASS}
            >
              <Icon name="verified_user" size={14} />
              <span>{ai.piiRedactionEnabled ? "PII Oculta" : "PII Visível"}</span>
            </button>
            <button
              type="button"
              onClick={() => ai.setEnableGrounding((v) => !v)}
              aria-pressed={ai.enableGrounding}
              data-active={ai.enableGrounding}
              title="Fontes Web (Tier 1/2)"
              className={SUBBAR_CHIP_CLASS}
            >
              <Icon name="search" size={14} />
              <span>Web</span>
            </button>
            <button
              type="button"
              data-testid="nuwa-deep-mode-toggle"
              onClick={() => ai.setReasoningMode((m) => (m === "deep" ? "fast" : "deep"))}
              aria-pressed={ai.reasoningMode === "deep"}
              data-active={ai.reasoningMode === "deep"}
              title={
                ai.reasoningMode === "deep"
                  ? "Análise Profunda ativa (raciocínio clínico estendido)"
                  : "Ativar Análise Profunda (raciocínio clínico estendido)"
              }
              className={SUBBAR_CHIP_CLASS}
            >
              <Icon name="neurology" size={14} />
              <span>Profunda</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {ai.entitlements && (
              <span className="text-[var(--ink-muted)] font-medium tabular-nums">
                {ai.entitlements.monthlyRequestsUsed}/{ai.entitlements.monthlyRequestLimit}
              </span>
            )}
            <AiSessionPicker
              sessions={ai.sessions}
              activeSessionId={ai.activeSession.id}
              onSelectSession={(id) => void ai.selectSession(id)}
              onDeleteSession={(id) => void ai.deleteSession(id)}
              onNewSession={ai.startNewSession}
              onClearAll={() => void ai.handleClearAllSessions()}
            />
          </div>
        </div>

        {/* Estado de pré-condição (Offline / Login / Consentimento LGPD Art. 11) */}
        {(!ai.isOnline || !ai.state.cloudUser || !ai.state.lgpdConsent.aiCloudProcessing) && (
          <div className="m-3 rounded-xl border border-[var(--border-medium)] surface-ai-acrylic-card p-3 text-xs space-y-2">
            {!ai.isOnline ? (
              <p className="text-[var(--ink-secondary)]">
                <strong>Modo Offline:</strong> prescrição e calculadoras locais seguem ativas; a{" "}
                {AI_BRAND.name} requer internet.
              </p>
            ) : !ai.state.cloudUser ? (
              <div className="space-y-2">
                <p className="text-[var(--ink-secondary)]">
                  Faça login com sua conta Google para usar a {AI_BRAND.name} com cota protegida.
                </p>
                <button
                  type="button"
                  disabled={isSigningIn}
                  onClick={() => void handleGoogleLogin()}
                  className="min-h-[44px] btn-tactile-secondary rounded-xl px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
                >
                  <Icon name="cloud" size={16} />
                  <span>{isSigningIn ? "Conectando..." : "Entrar com Google"}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-[var(--ink-secondary)]">
                  O processamento assistido por IA exige aceite específico na central LGPD (Art.
                  11).
                </p>
                <button
                  type="button"
                  onClick={ai.actions.openLgpdModal}
                  className="min-h-[44px] btn-tactile-secondary rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
                >
                  Configurar Consentimento LGPD
                </button>
              </div>
            )}
          </div>
        )}

        {/* Feed de conversa em streaming */}
        <div
          ref={logRef}
          role="log"
          aria-live="polite"
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 space-y-3"
        >
          {ai.activeSession.turns.length === 0 && !ai.isStreaming && (
            <div className="rounded-xl border border-[var(--border-subtle)] surface-ai-acrylic-card p-3 text-xs text-[var(--ink-secondary)] space-y-1.5">
              <p className="font-semibold text-[var(--ink-primary)]">
                Histórico salvo apenas neste navegador (Dexie v5)
              </p>
              <p>
                Solicite rascunhos de prescrição, exames, atestados (sem CID-10 por padrão),
                encaminhamentos ou importe PDF, foto ou DOCX clínico de até 15 MB.
              </p>
            </div>
          )}

          {ai.activeSession.turns.map((turn) => {
            const uiTurn = turn as UiChatTurn;
            const isUser = turn.role === "user";
            return (
              <div
                key={`${turn.createdAtIso}:${turn.role}:${turn.text.slice(0, 24)}`}
                className="space-y-2"
              >
                <div
                  className={`rounded-xl px-3 py-2.5 text-xs leading-relaxed ${
                    isUser
                      ? "ml-6 whitespace-pre-wrap surface-ai-acrylic-card text-[var(--ink-primary)] border border-[var(--border-subtle)]"
                      : "mr-2 surface-ai-acrylic-card text-[var(--ink-primary)] border border-[var(--border-medium)]"
                  }`}
                >
                  {isUser ? turn.text : <SafeClinicalMarkdown content={turn.text} />}
                </div>
                {uiTurn.cards?.map((card) => (
                  <AiAssistantCardRenderer
                    key={`${turn.createdAtIso}:${card.cardType}:${JSON.stringify(card).slice(0, 48)}`}
                    card={card}
                    originToken={
                      (uiTurn as UiChatTurn & { originToken?: AiCardOriginToken }).originToken
                    }
                  />
                ))}
                <AiCitationsBar citations={uiTurn.citations} />
              </div>
            );
          })}

          {ai.isStreaming && (
            <div className="space-y-2">
              {ai.streamStatus && (
                <div
                  role="status"
                  data-testid="nuwa-stream-status-pill"
                  data-phase={ai.streamStatus.phase}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-emerald-border)] bg-[var(--surface-clinical-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-clinical)]"
                >
                  <Icon name="progress_activity" size={14} spin />
                  <span>{ai.streamStatus.label}</span>
                </div>
              )}
              <div className="mr-2 rounded-xl border border-[var(--accent-emerald-border)] bg-[var(--surface-clinical-subtle)] px-3 py-2.5 text-xs text-[var(--ink-primary)]">
                {ai.streamingText ? (
                  <SafeClinicalMarkdown content={ai.streamingText} />
                ) : (
                  <span>Elaborando conduta clínica...</span>
                )}
              </div>
              {ai.streamingCards.map((card) => (
                <AiAssistantCardRenderer
                  key={`stream:${card.cardType}:${JSON.stringify(card).slice(0, 48)}`}
                  card={card}
                  originToken={ai.streamingOriginToken}
                />
              ))}
              <AiCitationsBar citations={ai.streamingCitations} />
            </div>
          )}

          <AiGroundingWarningBanner warning={ai.groundingWarning} />

          {ai.errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--accent-rose-border)] bg-[var(--accent-rose-subtle)] p-2.5 text-xs text-[var(--status-danger)] flex items-center justify-between gap-2"
            >
              <span className="min-w-0 flex-1">{ai.errorMessage}</span>
              <div className="flex items-center gap-1 shrink-0">
                {ai.canRetryLastMessage && canSendCloudAi && !ai.isStreaming && (
                  <button
                    type="button"
                    onClick={() => void ai.retryLastMessage()}
                    className="btn-tactile-secondary min-h-[44px] px-2.5 rounded-xl text-xs font-semibold cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
                  >
                    Tentar novamente
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => ai.setErrorMessage(null)}
                  aria-label="Fechar aviso"
                  className="touch-target btn-tactile-icon min-h-[44px] min-w-[44px] shrink-0"
                >
                  <Icon name="close" size={16} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Barra inferior: anexo, ditado clínico e envio */}
        <footer className="border-t border-[var(--border-subtle)] surface-ai-acrylic-footer p-3 space-y-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.txt,image/png,image/jpeg,image/webp,image/heic,image/heif"
            onChange={handleFileChange}
            className="hidden"
            tabIndex={-1}
            aria-label="Selecionar arquivo clínico para importação"
          />

          <textarea
            ref={textareaRef}
            rows={2}
            value={ai.composerText}
            onChange={(e) => ai.setComposerText(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={ai.isStreaming}
            placeholder="Ex.: Prescrever amoxicilina adulto ou importar laudo em PDF..."
            aria-label="Mensagem para a assistente clínica Nüwa"
            className="w-full resize-none overflow-y-auto rounded-xl border border-[var(--border-control)] surface-ai-recessed px-3 py-2 text-base sm:text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
          />

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!canSendCloudAi || ai.isImportingDoc || ai.isStreaming}
                onClick={() => fileInputRef.current?.click()}
                title={
                  missingPreconditionMessage ?? "Importar documento clínico (PDF, DOCX ou foto)"
                }
                aria-label="Importar documento clínico"
                className={FOOTER_ACTION_BTN_CLASS}
              >
                <Icon name="upload" size={16} />
                <span>{ai.isImportingDoc ? "Lendo..." : "Anexo"}</span>
              </button>

              <button
                type="button"
                disabled={!canSendCloudAi || ai.isTranscribing || ai.isStreaming}
                onClick={() => void ai.toggleRecording()}
                aria-pressed={ai.isRecording}
                title={
                  missingPreconditionMessage ??
                  (ai.isRecording
                    ? "Finalizar gravação e transcrever"
                    : "Ditar por voz (até 2 min)")
                }
                aria-label={
                  ai.isRecording ? "Parar ditado clínico" : "Iniciar ditado clínico por voz"
                }
                className={`${FOOTER_ACTION_BTN_CLASS} ${
                  ai.isRecording
                    ? "border-[var(--accent-rose-border)] bg-[var(--accent-rose-subtle)] text-[var(--status-danger)]"
                    : ""
                }`}
              >
                {ai.isTranscribing ? (
                  <Icon name="progress_activity" size={18} spin />
                ) : ai.isRecording ? (
                  <>
                    <span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-full bg-[var(--status-danger)] animate-pulse shrink-0"
                    />
                    <Icon
                      name="stop_circle"
                      size={18}
                      filled
                      className="text-[var(--status-danger)]"
                    />
                  </>
                ) : (
                  <Icon name="mic" size={18} />
                )}
                <span className={ai.isRecording ? "tabular-nums" : ""}>
                  {ai.isTranscribing
                    ? "Transcrevendo..."
                    : ai.isRecording
                      ? `Parar (${ai.recordingSec}s)`
                      : "Ditar"}
                </span>
              </button>

              {ai.isRecording && (
                <button
                  type="button"
                  onClick={ai.cancelRecording}
                  aria-label="Cancelar gravação de áudio"
                  title="Cancelar gravação"
                  className={PANEL_ICON_BTN_CLASS}
                >
                  <Icon name="close" size={16} />
                </button>
              )}
            </div>

            {ai.isStreaming ? (
              <button
                type="button"
                onClick={ai.abortActiveStream}
                className="btn-tactile-secondary min-h-[44px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
              >
                <Icon name="close" size={16} />
                <span>Parar</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={!canSendCloudAi || !ai.composerText.trim()}
                onClick={() => void ai.sendMessage()}
                title={missingPreconditionMessage ?? "Enviar mensagem (Enter)"}
                className="btn-tactile-primary min-h-[44px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
              >
                <Icon name="send" size={16} />
                <span>Enviar</span>
              </button>
            )}
          </div>
        </footer>
      </section>
    </>
  );
};

export default ClinicalAiAssistantPanel;
