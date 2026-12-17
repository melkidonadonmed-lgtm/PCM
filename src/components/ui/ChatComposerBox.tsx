import type React from "react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Icon, type IconName } from "../Icon";
import { ToggleSwitch } from "./ToggleSwitch";

export interface ChatComposerToggleItem {
  id: string;
  label: string;
  description: string;
  activeChipLabel: string;
  icon: IconName;
  checked: boolean;
  onToggle: () => void;
  showActiveChip?: boolean;
  showWarningChipWhenOff?: boolean;
  offChipLabel?: string;
  testId?: string;
  switchTestId?: string;
  tone?: "clinical" | "primary" | "warning";
}

export interface ChatComposerAttachAction {
  label: string;
  description: string;
  busyLabel?: string;
  isBusy?: boolean;
  disabled?: boolean;
  title?: string;
  onClick: () => void;
  testId?: string;
}

export interface ChatComposerDictationState {
  isRecording: boolean;
  isTranscribing: boolean;
  recordingSec: number;
  disabled?: boolean;
  title?: string;
  testId?: string;
  onToggle: () => void;
  onCancel: () => void;
}

export interface ChatComposerBoxProps {
  value: string;
  onChange: (value: string) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  textareaRef?: React.RefObject<HTMLTextAreaElement | null>;
  textareaId?: string;
  textareaName?: string;
  placeholder: string;
  ariaLabel: string;
  disabled?: boolean;
  rows?: number;
  containerSurfaceClass?: string;
  pendingAttachment?: { name: string; onRemove: () => void } | null;
  attachAction?: ChatComposerAttachAction;
  toggles: ChatComposerToggleItem[];
  dictation?: ChatComposerDictationState;
  isStreaming: boolean;
  canSend: boolean;
  sendTitle?: string;
  onSend: () => void;
  onAbort: () => void;
  toolsButtonTestId?: string;
  defaultToolsMenuOpen?: boolean;
}

const SINGLE_FOCUS_CLASS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)]";

/**
 * Unified Google AI Studio-style chat composer (`ui-kits` + Modern Web Guidance).
 * Pure UI primitive (zero imports from `ai/` or `services/api/`) so both Nüwa and
 * `#hospital/ia` share the exact same composer without leaking lazy AI chunks.
 */
export const ChatComposerBox: React.FC<ChatComposerBoxProps> = ({
  value,
  onChange,
  onKeyDown,
  textareaRef,
  textareaId,
  textareaName,
  placeholder,
  ariaLabel,
  disabled = false,
  rows = 2,
  containerSurfaceClass = "bg-[var(--surface-input-recessed)]",
  pendingAttachment = null,
  attachAction,
  toggles,
  dictation,
  isStreaming,
  canSend,
  sendTitle = "Enviar mensagem (Enter)",
  onSend,
  onAbort,
  toolsButtonTestId = "chat-composer-tools-btn",
  defaultToolsMenuOpen = false,
}) => {
  const [toolsOpen, setToolsOpen] = useState(defaultToolsMenuOpen);
  const popoverId = useId();
  const menuAnchorRef = useRef<HTMLDivElement | null>(null);
  const triggerBtnRef = useRef<HTMLButtonElement | null>(null);

  const closeMenu = useCallback((restoreFocus = false) => {
    setToolsOpen(false);
    if (restoreFocus) {
      triggerBtnRef.current?.focus();
    }
  }, []);

  useEffect(() => {
    if (!toolsOpen || typeof window === "undefined") return;

    const onKeyDownCapture = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeMenu(true);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target;
      if (target instanceof Node && !menuAnchorRef.current?.contains(target)) {
        closeMenu(false);
      }
    };

    window.addEventListener("keydown", onKeyDownCapture, true);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDownCapture, true);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [toolsOpen, closeMenu]);

  const inlineChips = toggles.filter(
    (item) =>
      (item.checked && item.showActiveChip !== false) ||
      (!item.checked && item.showWarningChipWhenOff),
  );

  return (
    <div
      className={`relative rounded-2xl border border-[var(--border-control)] ${containerSurfaceClass} transition-colors focus-within:border-[var(--accent-focus)] focus-within:ring-2 focus-within:ring-[var(--accent-focus)] focus-within:ring-offset-1`}
    >
      {pendingAttachment && (
        <div className="flex items-center justify-between gap-2 px-3 pt-2 pb-1 text-[11px] text-[var(--ink-secondary)] border-b border-[var(--hairline)]">
          <span className="inline-flex items-center gap-1.5 min-w-0 truncate font-medium">
            <Icon name="description" size={14} className="text-[var(--ink-clinical)] shrink-0" />
            <span className="truncate">Anexo: {pendingAttachment.name}</span>
          </span>
          <button
            type="button"
            onClick={pendingAttachment.onRemove}
            aria-label="Remover anexo pendente"
            className={`touch-target min-h-[44px] inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer shrink-0 rounded-lg px-2 ${SINGLE_FOCUS_CLASS}`}
          >
            <Icon name="close" size={13} />
            <span>Remover</span>
          </button>
        </div>
      )}

      <textarea
        ref={textareaRef}
        id={textareaId}
        name={textareaName}
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        disabled={disabled}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="w-full resize-none overflow-y-auto bg-transparent px-3 pt-2.5 pb-1 text-base sm:text-sm text-[var(--ink-primary)] placeholder:text-[var(--text-placeholder)] focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
      />

      {/* Toolbar integrada dentro da própria caixa de chat (estilo Google AI Studio) */}
      <div className="flex items-center justify-between gap-1.5 px-2 pb-2 pt-0.5">
        <div ref={menuAnchorRef} className="relative flex items-center gap-1.5 min-w-0 flex-wrap">
          <button
            ref={triggerBtnRef}
            type="button"
            data-testid={toolsButtonTestId}
            aria-haspopup="dialog"
            aria-expanded={toolsOpen}
            aria-controls={popoverId}
            aria-label="Ferramentas, anexo e modos do chat"
            title="Enviar arquivo e configurar modos (Web, Thinking)"
            data-active={toolsOpen ? "true" : "false"}
            onClick={() => setToolsOpen((prev) => !prev)}
            className={`touch-target min-h-[44px] min-w-[44px] rounded-xl inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors ${SINGLE_FOCUS_CLASS} ${
              toolsOpen
                ? "satin-latched text-[var(--ink-primary)]"
                : "chip-neutral text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            }`}
          >
            <Icon
              name="add"
              size={18}
              className={`transition-transform duration-150 motion-reduce:transition-none ${
                toolsOpen ? "rotate-45" : ""
              }`}
            />
          </button>

          {attachAction?.isBusy && (
            <span
              role="status"
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-clinical-subtle)] bg-[var(--surface-clinical-subtle)] px-2 py-1 text-[11px] font-semibold text-[var(--ink-clinical)]"
            >
              <Icon name="progress_activity" size={13} spin />
              <span>{attachAction.busyLabel ?? "Lendo..."}</span>
            </span>
          )}

          {inlineChips.map((item) => {
            const isOffWarning = !item.checked && Boolean(item.showWarningChipWhenOff);
            const chipLabel = isOffWarning
              ? (item.offChipLabel ?? item.label)
              : item.activeChipLabel;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={item.testId}
                aria-pressed={item.checked}
                data-active={item.checked ? "true" : "false"}
                title={
                  isOffWarning
                    ? `${item.label} desligado — clique para reativar`
                    : `${item.label} (${item.description}) — clique para desativar`
                }
                onClick={item.onToggle}
                className={`touch-target min-h-[44px] rounded-lg px-2.5 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${SINGLE_FOCUS_CLASS} ${
                  isOffWarning
                    ? "border border-[var(--accent-amber-border)] bg-[var(--accent-amber-subtle)] text-[var(--ink-warning)]"
                    : "satin-latched text-[var(--ink-primary)]"
                }`}
              >
                <Icon
                  name={isOffWarning ? "warning" : item.icon}
                  size={13}
                  className={
                    isOffWarning
                      ? "text-[var(--ink-warning)] shrink-0"
                      : "text-[var(--ink-clinical)] shrink-0"
                  }
                />
                <span>{chipLabel}</span>
                {!isOffWarning && (
                  <Icon name="close" size={12} className="text-[var(--ink-muted)] shrink-0" />
                )}
              </button>
            );
          })}

          {toolsOpen && (
            <div
              id={popoverId}
              role="dialog"
              aria-label="Ferramentas e modos do chat"
              data-testid="chat-composer-tools-menu"
              className="tactile-dropdown absolute left-0 bottom-full mb-2 z-[75] w-[min(300px,calc(100vw-2.5rem))] rounded-2xl p-2 space-y-1.5"
            >
              {attachAction && (
                <>
                  <button
                    type="button"
                    data-testid={attachAction.testId ?? "chat-composer-upload-btn"}
                    disabled={attachAction.disabled}
                    title={attachAction.title}
                    onClick={() => {
                      closeMenu(false);
                      attachAction.onClick();
                    }}
                    className={`w-full min-h-[44px] rounded-xl px-2.5 py-2 text-left flex items-center gap-2.5 hover:bg-[var(--surface-hover)] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-colors ${SINGLE_FOCUS_CLASS}`}
                  >
                    <span className="h-8 w-8 rounded-lg bg-[var(--surface-clinical-subtle)] border border-[var(--border-clinical-subtle)] inline-flex items-center justify-center text-[var(--ink-clinical)] shrink-0">
                      <Icon
                        name={attachAction.isBusy ? "progress_activity" : "upload"}
                        size={16}
                        spin={attachAction.isBusy}
                      />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-semibold text-[var(--ink-primary)] truncate">
                        {attachAction.isBusy
                          ? (attachAction.busyLabel ?? "Lendo arquivo...")
                          : attachAction.label}
                      </span>
                      <span className="block text-[11px] text-[var(--ink-muted)] truncate">
                        {attachAction.description}
                      </span>
                    </span>
                  </button>
                  <div className="h-px bg-[var(--hairline)] mx-1" />
                </>
              )}

              <div className="space-y-0.5">
                {toggles.map((item) => {
                  const switchId = `${popoverId}-${item.id}`;
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2.5 rounded-xl px-2.5 py-1.5 hover:bg-[var(--surface-hover)] transition-colors"
                    >
                      <label
                        htmlFor={switchId}
                        className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer py-0.5"
                      >
                        <Icon
                          name={item.icon}
                          size={16}
                          className={
                            item.checked
                              ? "text-[var(--ink-clinical)] shrink-0"
                              : "text-[var(--ink-muted)] shrink-0"
                          }
                        />
                        <span className="min-w-0">
                          <span className="block text-xs font-semibold text-[var(--ink-primary)] leading-tight">
                            {item.label}
                          </span>
                          <span className="block text-[11px] text-[var(--ink-muted)] leading-snug">
                            {item.description}
                          </span>
                        </span>
                      </label>
                      <ToggleSwitch
                        id={switchId}
                        size="sm"
                        checked={item.checked}
                        onChange={item.onToggle}
                        tone={item.tone ?? "clinical"}
                        ariaLabel={item.label}
                        testId={item.switchTestId}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Controles internos à direita: Ditar + Enviar/Parar */}
        <div className="flex items-center gap-1.5 shrink-0">
          {dictation && (
            <>
              <button
                type="button"
                data-testid={dictation.testId}
                disabled={dictation.disabled}
                onClick={dictation.onToggle}
                aria-pressed={dictation.isRecording}
                title={
                  dictation.title ??
                  (dictation.isRecording
                    ? "Finalizar gravação e transcrever"
                    : "Ditar por voz (até 2 min)")
                }
                aria-label={
                  dictation.isRecording ? "Parar ditado clínico" : "Iniciar ditado clínico por voz"
                }
                className={`touch-target min-h-[44px] rounded-xl px-3 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-colors ${SINGLE_FOCUS_CLASS} ${
                  dictation.isRecording
                    ? "border border-[var(--accent-rose-border)] bg-[var(--accent-rose-subtle)] text-[var(--status-danger)]"
                    : "chip-neutral text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {dictation.isTranscribing ? (
                  <Icon name="progress_activity" size={16} spin />
                ) : dictation.isRecording ? (
                  <>
                    <span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-full bg-[var(--status-danger)] animate-pulse shrink-0"
                    />
                    <Icon
                      name="stop_circle"
                      size={16}
                      filled
                      className="text-[var(--status-danger)]"
                    />
                  </>
                ) : (
                  <Icon name="mic" size={16} />
                )}
                <span className={dictation.isRecording ? "clinical-tabular-nums" : ""}>
                  {dictation.isTranscribing
                    ? "Transcrevendo..."
                    : dictation.isRecording
                      ? `Parar (${dictation.recordingSec}s)`
                      : "Ditar"}
                </span>
              </button>

              {dictation.isRecording && (
                <button
                  type="button"
                  onClick={dictation.onCancel}
                  aria-label="Cancelar gravação de áudio"
                  title="Cancelar gravação"
                  className={`touch-target min-h-[44px] min-w-[44px] rounded-xl chip-neutral inline-flex items-center justify-center text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer ${SINGLE_FOCUS_CLASS}`}
                >
                  <Icon name="close" size={15} />
                </button>
              )}
            </>
          )}

          {isStreaming ? (
            <button
              type="button"
              onClick={onAbort}
              aria-label="Parar resposta"
              title="Interromper geração"
              className={`btn-tactile-secondary touch-target min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${SINGLE_FOCUS_CLASS}`}
            >
              <Icon name="close" size={15} />
              <span>Parar</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={!canSend}
              onClick={onSend}
              title={sendTitle}
              aria-label="Enviar mensagem"
              className={`btn-tactile-primary touch-target min-h-[44px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${SINGLE_FOCUS_CLASS}`}
            >
              <Icon name="send" size={15} />
              <span>Enviar</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
