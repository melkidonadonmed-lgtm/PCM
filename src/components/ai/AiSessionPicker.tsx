import type React from "react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { LocalAiSessionRecord } from "../../services/db";
import { dataLocalISO } from "../../utils/documentoClinico";
import { Icon } from "../Icon";

export interface AiSessionPickerProps {
  sessions: LocalAiSessionRecord[];
  activeSessionId: string;
  onSelectSession: (sessionId: string) => void;
  onDeleteSession: (sessionId: string) => void;
  onNewSession?: () => void;
  onClearAll?: () => void;
  defaultOpen?: boolean;
}

export interface AiSessionPickerMenuProps {
  sessions: LocalAiSessionRecord[];
  activeSessionId: string;
  onSelectSession: (sessionId: string) => void;
  onDeleteSession: (sessionId: string) => void;
  onClose: () => void;
  onNewSession?: () => void;
  onClearAll?: () => void;
  popoverId?: string;
}

/**
 * Formata timestamp de sessão local usando `dataLocalISO` (sem desvio UTC) + hora local HH:mm.
 */
export function formatLocalSessionTimestamp(timestampMs: number): string {
  const date = new Date(timestampMs);
  if (Number.isNaN(date.getTime())) return "";
  const [year, month, day] = dataLocalISO(date).split("-");
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${day}/${month}/${year} ${hh}:${mm}`;
}

export function AiSessionPickerMenu({
  sessions,
  activeSessionId,
  onSelectSession,
  onDeleteSession,
  onClose,
  onNewSession,
  onClearAll,
  popoverId,
}: AiSessionPickerMenuProps): React.ReactElement {
  return (
    <section
      id={popoverId}
      aria-label="Conversas salvas neste navegador"
      className="absolute right-0 top-full mt-1.5 z-[70] w-[min(320px,calc(100vw-2.5rem))] rounded-xl border border-[var(--border-medium)] bg-[var(--surface-card)] shadow-[var(--elevation-2)] p-2 space-y-1.5"
    >
      <div className="flex items-center justify-between gap-2 px-1.5 pb-1 border-b border-[var(--border-subtle)]">
        <div className="flex items-center gap-1.5 min-w-0">
          <Icon name="history" size={16} className="text-[var(--ink-clinical)] shrink-0" />
          <span className="text-xs font-semibold text-[var(--ink-primary)] truncate">
            Sessões locais ({sessions.length})
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {onNewSession && (
            <button
              type="button"
              onClick={() => {
                onNewSession();
                onClose();
              }}
              aria-label="Iniciar nova conversa clínica"
              className="chip-neutral min-h-[44px] px-2 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
            >
              <Icon name="add" size={14} />
              <span>Nova</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar seletor de sessões"
            className="touch-target btn-tactile-icon min-h-[44px] min-w-[44px] text-[var(--ink-secondary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
          >
            <Icon name="close" size={16} />
          </button>
        </div>
      </div>

      {sessions.length === 0 ? (
        <p className="px-2 py-3 text-xs text-[var(--ink-muted)] text-center">
          Nenhuma conversa salva neste navegador.
        </p>
      ) : (
        <ul className="max-h-64 overflow-y-auto overscroll-contain space-y-1">
          {sessions.map((session) => {
            const isActive = session.id === activeSessionId;
            const label = session.title.trim() || "Nova conversa clínica";
            const formattedDate = formatLocalSessionTimestamp(session.updatedAt);
            return (
              <li
                key={session.id}
                className={`flex items-center gap-1 rounded-lg border transition-colors ${
                  isActive
                    ? "border-[var(--accent-emerald-border)] bg-[var(--surface-clinical-subtle)]"
                    : "border-[var(--border-subtle)] bg-[var(--surface-card-lit)] hover:bg-[var(--surface-hover)]"
                }`}
              >
                <button
                  type="button"
                  data-session-select={session.id}
                  aria-current={isActive ? "true" : undefined}
                  onClick={() => {
                    onSelectSession(session.id);
                    onClose();
                  }}
                  className="flex-1 min-w-0 min-h-[44px] px-2.5 py-1.5 text-left cursor-pointer rounded-l-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
                >
                  <div className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                    {label}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-[var(--ink-muted)] tabular-nums">
                    <span>{formattedDate}</span>
                    <span>·</span>
                    <span>{session.turns.length} msg</span>
                  </div>
                </button>
                <button
                  type="button"
                  data-session-delete={session.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteSession(session.id);
                  }}
                  aria-label={`Excluir conversa ${label}`}
                  title="Excluir esta conversa"
                  className="touch-target btn-tactile-icon min-h-[44px] min-w-[44px] shrink-0 text-[var(--ink-muted)] hover:text-[var(--status-danger)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
                >
                  <Icon name="delete" size={16} />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {sessions.length > 0 && onClearAll && (
        <div className="pt-1 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => {
              onClearAll();
              onClose();
            }}
            aria-label="Apagar histórico local de conversas IA"
            className="w-full min-h-[44px] px-2.5 rounded-lg text-xs font-medium text-[var(--status-danger)] hover:bg-[var(--accent-rose-subtle)] flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
          >
            <Icon name="delete" size={16} />
            <span>Apagar histórico local</span>
          </button>
        </div>
      )}
    </section>
  );
}

export const AiSessionPicker: React.FC<AiSessionPickerProps> = ({
  sessions,
  activeSessionId,
  onSelectSession,
  onDeleteSession,
  onNewSession,
  onClearAll,
  defaultOpen = false,
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const popoverId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const closeAndRestoreFocus = useCallback(() => {
    setIsOpen(false);
    triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!isOpen || typeof window === "undefined") return;

    const popoverEl = typeof document !== "undefined" ? document.getElementById(popoverId) : null;
    const firstFocusable = popoverEl?.querySelector<HTMLElement>("button");
    firstFocusable?.focus();

    // Captura Escape antes do listener do painel Nüwa para fechar apenas o popover
    const onKeyDownCapture = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeAndRestoreFocus();
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target;
      if (target instanceof Node && !containerRef.current?.contains(target)) {
        setIsOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDownCapture, true);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDownCapture, true);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [isOpen, popoverId, closeAndRestoreFocus]);

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        data-testid="nuwa-session-picker-trigger"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="true"
        aria-expanded={isOpen}
        aria-controls={popoverId}
        aria-label={`Histórico de conversas locais (${sessions.length})`}
        data-active={isOpen}
        className="chip-neutral min-h-[44px] px-2.5 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
      >
        <Icon name="history" size={16} />
        <span className="tabular-nums">{sessions.length}</span>
      </button>

      {isOpen && (
        <AiSessionPickerMenu
          popoverId={popoverId}
          sessions={sessions}
          activeSessionId={activeSessionId}
          onSelectSession={onSelectSession}
          onDeleteSession={onDeleteSession}
          onNewSession={onNewSession}
          onClearAll={onClearAll}
          onClose={closeAndRestoreFocus}
        />
      )}
    </div>
  );
};
