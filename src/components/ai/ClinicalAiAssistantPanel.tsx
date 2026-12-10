import type React from "react";
import { useEffect, useRef, useState } from "react";
import { AI_BRAND } from "../../config/aiBrand";
import { useAiAssistantUi } from "../../contexts/AiAssistantUiContext";
import { useClinicalAiAssistant, type UiChatTurn } from "../../hooks/useClinicalAiAssistant";
import "../../styles/ai-acrylic.css";
import { Icon } from "../Icon";
import { AiAssistantCardRenderer } from "./AiAssistantCards";

export interface ClinicalAiAssistantPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ClinicalAiAssistantPanel: React.FC<ClinicalAiAssistantPanelProps> = ({
  isOpen,
  onClose,
}) => {
  const ai = useClinicalAiAssistant(isOpen);
  const { focusPanelOnOpenRef } = useAiAssistantUi();
  const [layoutMode, setLayoutMode] = useState<"drawer" | "docked">("drawer");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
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
      if (e.key === "Escape") {
        if (typeof document !== "undefined" && document.querySelector('[role="dialog"][aria-modal="true"]')) {
          return;
        }
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isSafeCitationUrl = (rawUrl: string): boolean => /^https?:\/\//i.test(rawUrl.trim());

  const canSendCloudAi =
    ai.isOnline && Boolean(ai.state.cloudUser) && Boolean(ai.state.lgpdConsent.aiCloudProcessing);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) {
      void ai.importDocument(file);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (canSendCloudAi) {
        void ai.sendMessage();
      }
    }
  };

  const panelPositionClass =
    layoutMode === "docked"
      ? "fixed inset-x-2 top-16 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] sm:inset-x-auto sm:right-0 sm:w-[min(420px,100vw)] lg:bottom-0 lg:h-[calc(100dvh-4rem)] z-[60] rounded-2xl lg:rounded-none"
      : "fixed inset-x-2 top-16 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] sm:inset-x-auto sm:top-[4.5rem] sm:right-4 lg:bottom-4 sm:w-[min(420px,calc(100vw-2rem))] z-[60] rounded-2xl";

  return (
    <section
      id={AI_BRAND.panelId}
      ref={panelRef}
      role="dialog"
      aria-modal="false"
      aria-labelledby={AI_BRAND.titleId}
      tabIndex={-1}
      className={`no-print flex flex-col surface-ai-acrylic text-[var(--ink-primary)] overflow-hidden ${panelPositionClass}`}
    >
      {/* Header compacto */}
      <header className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-[var(--border-subtle)] surface-ai-acrylic-header">
        <div className="flex items-center gap-2 min-w-0">
          <Icon name="auto_awesome" size={18} className="text-[var(--ink-clinical)] shrink-0" />
          <h2 id={AI_BRAND.titleId} className="text-sm font-semibold truncate text-[var(--ink-primary)]">
            {AI_BRAND.fullTitle}
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={ai.startNewSession}
            aria-label="Nova conversa"
            className="chip-neutral min-h-[44px] px-2.5 text-xs font-medium flex items-center gap-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
          >
            <Icon name="add" size={16} />
            <span>Nova</span>
          </button>
          <button
            type="button"
            onClick={() => setLayoutMode((m) => (m === "drawer" ? "docked" : "drawer"))}
            aria-label={layoutMode === "drawer" ? "Acoplar painel lateral" : "Modo janela flutuante"}
            className="hidden sm:inline-flex touch-target btn-tactile-icon min-h-[44px] min-w-[44px] text-[var(--ink-secondary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
          >
            {layoutMode === "drawer" ? (
              <Icon name="open_in_full" size={18} />
            ) : (
              <Icon name="close_fullscreen" size={18} />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={AI_BRAND.closeLabel}
            className="touch-target btn-tactile-icon min-h-[44px] min-w-[44px] text-[var(--ink-secondary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
          >
            <Icon name="close" size={18} />
          </button>
        </div>
      </header>

      {/* Controles de privacidade, sessão local e grounding */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border-b border-[var(--border-subtle)] surface-ai-acrylic-subbar text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => ai.setPiiRedactionEnabled((v) => !v)}
            aria-pressed={ai.piiRedactionEnabled}
            data-active={ai.piiRedactionEnabled}
            className="chip-neutral min-h-[44px] px-2.5 font-medium flex items-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
          >
            <Icon name="verified_user" size={14} />
            <span>{ai.piiRedactionEnabled ? "PII Oculta" : "PII Visível"}</span>
          </button>
          <button
            type="button"
            onClick={() => ai.setEnableGrounding((v) => !v)}
            aria-pressed={ai.enableGrounding}
            data-active={ai.enableGrounding}
            className="chip-neutral min-h-[44px] px-2.5 font-medium flex items-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
          >
            <Icon name="search" size={14} />
            <span>Fontes Web</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {ai.entitlements && (
            <span className="text-[var(--ink-muted)] font-medium">
              {ai.entitlements.monthlyRequestsUsed}/{ai.entitlements.monthlyRequestLimit}
            </span>
          )}
          {ai.sessions.length > 0 && (
            <button
              type="button"
              onClick={() => void ai.handleClearAllSessions()}
              aria-label="Apagar histórico local de conversas IA"
              className="touch-target chip-neutral min-h-[44px] min-w-[44px] px-2 text-[var(--ink-muted)] hover:text-[var(--status-danger)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
            >
              <Icon name="delete" size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Estado de pré-condição (Offline / Login / Consentimento LGPD Art. 11) */}
      {(!ai.isOnline || !ai.state.cloudUser || !ai.state.lgpdConsent.aiCloudProcessing) && (
        <div className="m-3 rounded-xl border border-[var(--border-medium)] surface-ai-acrylic-card p-3 text-xs space-y-2">
          {!ai.isOnline ? (
            <p className="text-[var(--ink-secondary)]">
              <strong>Modo Offline:</strong> prescrição e calculadoras locais seguem ativas; a {AI_BRAND.name} requer internet.
            </p>
          ) : !ai.state.cloudUser ? (
            <p className="text-[var(--ink-secondary)]">
              Faça login com sua conta Google (menu superior no computador ou menu Mais no celular) para usar a {AI_BRAND.name} com cota protegida.
            </p>
          ) : (
            <div className="space-y-2">
              <p className="text-[var(--ink-secondary)]">
                O processamento assistido por IA exige aceite específico na central LGPD (Art. 11).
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
        role="log"
        aria-live="polite"
        className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3"
      >
        {ai.activeSession.turns.length === 0 && !ai.isStreaming && (
          <div className="rounded-xl border border-[var(--border-subtle)] surface-ai-acrylic-card p-3 text-xs text-[var(--ink-secondary)] space-y-1.5">
            <p className="font-semibold text-[var(--ink-primary)]">
              Histórico salvo apenas neste navegador (Dexie v4)
            </p>
            <p>
              Solicite rascunhos de prescrição, exames, atestados (sem CID-10 por padrão), encaminhamentos ou importe PDF, foto ou DOCX clínico de até 15 MB.
            </p>
          </div>
        )}

        {ai.activeSession.turns.map((turn) => {
          const uiTurn = turn as UiChatTurn;
          const isUser = turn.role === "user";
          return (
            <div key={`${turn.createdAtIso}:${turn.role}:${turn.text.slice(0, 24)}`} className="space-y-2">
              <div
                className={`rounded-xl px-3 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                  isUser
                    ? "ml-6 surface-ai-acrylic-card text-[var(--ink-primary)] border border-[var(--border-subtle)]"
                    : "mr-2 surface-ai-acrylic-card text-[var(--ink-primary)] border border-[var(--border-medium)]"
                }`}
              >
                {turn.text}
              </div>
              {uiTurn.cards?.map((card) => (
                <AiAssistantCardRenderer
                  key={`${turn.createdAtIso}:${card.cardType}:${JSON.stringify(card).slice(0, 48)}`}
                  card={card}
                />
              ))}
              {uiTurn.citations && uiTurn.citations.filter((c) => isSafeCitationUrl(c.url)).length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {uiTurn.citations.filter((c) => isSafeCitationUrl(c.url)).map((cit) => (
                    <a
                      key={cit.url}
                      href={cit.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-md border border-[var(--border-subtle)] surface-ai-acrylic-card px-2 py-1 text-[11px] text-[var(--ink-clinical)] underline"
                    >
                      {cit.title}
                    </a>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {ai.isStreaming && (
          <div className="space-y-2">
            <div className="mr-2 rounded-xl border border-[var(--accent-emerald-border)] bg-[var(--surface-clinical-subtle)] px-3 py-2.5 text-xs text-[var(--ink-primary)] whitespace-pre-wrap">
              {ai.streamingText || "Elaborando conduta clínica..."}
            </div>
            {ai.streamingCards.map((card) => (
              <AiAssistantCardRenderer
                key={`stream:${card.cardType}:${JSON.stringify(card).slice(0, 48)}`}
                card={card}
              />
            ))}
            {ai.streamingCitations.filter((c) => isSafeCitationUrl(c.url)).length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {ai.streamingCitations.filter((c) => isSafeCitationUrl(c.url)).map((cit) => (
                  <a
                    key={cit.url}
                    href={cit.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-md border border-[var(--border-subtle)] surface-ai-acrylic-card px-2 py-1 text-[11px] text-[var(--ink-clinical)] underline"
                  >
                    {cit.title}
                  </a>
                ))}
              </div>
            )}
          </div>
        )}

        {ai.errorMessage && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--accent-rose-border)] bg-[var(--accent-rose-subtle)] p-2.5 text-xs text-[var(--status-danger)] flex items-center justify-between gap-2"
          >
            <span>{ai.errorMessage}</span>
            <button
              type="button"
              onClick={() => ai.setErrorMessage(null)}
              aria-label="Fechar aviso"
              className="touch-target btn-tactile-icon min-h-[44px] min-w-[44px] shrink-0"
            >
              <Icon name="close" size={16} />
            </button>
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
          disabled={!canSendCloudAi || ai.isStreaming}
          placeholder="Ex.: Prescrever amoxicilina adulto ou importar laudo em PDF..."
          aria-label="Mensagem para a assistente clínica Nüwa"
          className="w-full resize-none rounded-xl border border-[var(--border-control)] surface-ai-recessed px-3 py-2 text-base sm:text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
        />

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!canSendCloudAi || ai.isImportingDoc || ai.isStreaming}
              onClick={() => fileInputRef.current?.click()}
              aria-label="Importar documento clínico"
              className="btn-tactile-secondary min-h-[44px] px-2.5 rounded-xl text-xs font-medium flex items-center gap-1.5 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
            >
              <Icon name="upload" size={16} />
              <span>{ai.isImportingDoc ? "Lendo..." : "Anexo"}</span>
            </button>

            <button
              type="button"
              disabled={!canSendCloudAi || ai.isTranscribing || ai.isStreaming}
              onClick={() => void ai.toggleRecording()}
              aria-label={ai.isRecording ? "Parar ditado clínico" : "Iniciar ditado clínico"}
              className="btn-tactile-secondary min-h-[44px] px-2.5 rounded-xl text-xs font-medium flex items-center gap-1.5 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
            >
              <Icon
                name="clinical_notes"
                size={16}
                className={ai.isRecording ? "text-[var(--status-danger)]" : ""}
              />
              <span>
                {ai.isTranscribing
                  ? "Transcrevendo..."
                  : ai.isRecording
                    ? `Parar (${ai.recordingSec}s)`
                    : "Ditar"}
              </span>
            </button>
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
              className="btn-tactile-primary min-h-[44px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
            >
              <Icon name="send" size={16} />
              <span>Enviar</span>
            </button>
          )}
        </div>
      </footer>
    </section>
  );
};

export default ClinicalAiAssistantPanel;
