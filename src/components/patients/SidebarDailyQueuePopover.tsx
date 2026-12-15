import type React from "react";
import { useEffect, useRef, useState } from "react";
import { useOptionalPatientsWorkspace } from "../../contexts/PatientsWorkspaceContext";
import { Icon } from "../Icon";

interface SidebarDailyQueuePopoverProps {
  onNavigateToPatientsHub: () => void;
  onNavigateToPrescription: () => void;
  hasActivePatientName?: boolean;
}

export const SidebarDailyQueuePopover: React.FC<SidebarDailyQueuePopoverProps> = ({
  onNavigateToPatientsHub,
  onNavigateToPrescription,
  hasActivePatientName = false,
}) => {
  const patientsWs = useOptionalPatientsWorkspace();
  const [isExpanded, setIsExpanded] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isExpanded || typeof document === "undefined") return undefined;
    const handlePointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsExpanded(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setIsExpanded(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isExpanded]);

  if (!patientsWs) return null;

  const {
    todayEncounters,
    activeEncounterId,
    isTransitioning,
    switchToEncounter,
    finalizeActiveEncounter,
  } = patientsWs;

  const openQueue = todayEncounters.filter((e) => e.status !== "voided");
  const canFinalize = Boolean(activeEncounterId || hasActivePatientName);

  return (
    <div ref={containerRef} className="mt-1.5 space-y-1">
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          aria-expanded={isExpanded}
          className="flex-1 min-h-[44px] px-2.5 py-1.5 rounded-lg bg-[var(--sidebar-chip-bg)] hover:bg-[var(--sidebar-chip-hover)] border border-[var(--sidebar-chip-border)] text-[11px] font-semibold text-[var(--sidebar-text-secondary)] hover:text-[var(--sidebar-text-primary)] flex items-center justify-between gap-1.5 cursor-pointer transition focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
        >
          <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
            <Icon name="groups" size={14} />
            <span className="truncate clinical-tabular-nums">
              Fila de hoje ({openQueue.length})
            </span>
          </span>
          <Icon name={isExpanded ? "expand_less" : "expand_more"} size={14} />
        </button>

        <button
          type="button"
          onClick={onNavigateToPatientsHub}
          title="Abrir painel completo de Pacientes (Alt+8)"
          aria-label="Abrir fila e histórico de pacientes"
          className="min-h-[44px] min-w-[44px] px-2 py-1.5 rounded-lg bg-[var(--sidebar-chip-bg)] hover:bg-[var(--sidebar-chip-hover)] border border-[var(--sidebar-chip-border)] text-[11px] font-semibold text-[var(--sidebar-text-secondary)] hover:text-[var(--sidebar-text-primary)] inline-flex items-center justify-center cursor-pointer shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
        >
          <Icon name="history" size={15} />
        </button>
      </div>

      {isExpanded && (
        <div className="rounded-lg border border-[var(--sidebar-chip-border)] bg-[var(--sidebar-surface-elevated)] p-1.5 space-y-1 max-h-56 overflow-y-auto">
          {openQueue.length === 0 ? (
            <button
              type="button"
              onClick={() => {
                setIsExpanded(false);
                onNavigateToPatientsHub();
              }}
              className="w-full min-h-[44px] text-left px-2.5 py-2 rounded-md text-[11px] text-[var(--sidebar-text-muted)] hover:text-[var(--sidebar-text-primary)] hover:bg-[var(--sidebar-chip-hover)] cursor-pointer"
            >
              Sem pacientes na fila. Abrir Pacientes →
            </button>
          ) : (
            openQueue.map((enc) => {
              const isCurrent = enc.id === activeEncounterId;
              return (
                <button
                  key={enc.id}
                  type="button"
                  disabled={enc.status === "finalized" || isTransitioning}
                  onClick={() => {
                    setIsExpanded(false);
                    void switchToEncounter(enc.id).then(() => onNavigateToPrescription());
                  }}
                  className={`w-full min-h-[44px] text-left px-2.5 py-2 rounded-md text-[11px] flex items-center justify-between gap-1.5 transition cursor-pointer disabled:opacity-60 ${
                    isCurrent
                      ? "bg-[var(--clinical)] text-white font-bold"
                      : "text-[var(--sidebar-text-secondary)] hover:text-[var(--sidebar-text-primary)] hover:bg-[var(--sidebar-chip-hover)]"
                  }`}
                >
                  <span className="truncate">{enc.patient.name}</span>
                  <span className="shrink-0 text-[10px] opacity-85">
                    {enc.status === "finalized" ? "OK" : isCurrent ? "Ativo" : "Abrir"}
                  </span>
                </button>
              );
            })
          )}

          {canFinalize && (
            <button
              type="button"
              disabled={isTransitioning}
              onClick={() => {
                setIsExpanded(false);
                void finalizeActiveEncounter();
              }}
              className="w-full min-h-[44px] mt-1 px-2.5 py-2 rounded-md bg-[var(--clinical)] text-white text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Icon name="check_circle" size={14} />
              <span>Finalizar e Salvar Consulta</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
