import type React from "react";
import type { WorkContext } from "../types";
import { resolveEffectiveSheetConfig, simpleRxLayoutShortBadge } from "../utils/prescriptionConfig";
import { Icon } from "./Icon";

/**
 * Seletor de Local de Atuação (Multi-Instituição).
 */
interface ContextSwitcherProps {
  contexts: WorkContext[];
  activeContext: WorkContext | null;
  onSwitchContext: (id: string) => void;
  onOpenConfigModal?: (tab?: "doctor" | "contexts" | "sheet") => void;
  collapsed?: boolean;
}

export const ContextSwitcher: React.FC<ContextSwitcherProps> = ({
  contexts,
  activeContext,
  onSwitchContext,
  onOpenConfigModal,
  collapsed = false,
}) => {
  if (!activeContext) return null;

  const effectiveSheet = resolveEffectiveSheetConfig(activeContext, "receita_simples");
  const layoutBadge = simpleRxLayoutShortBadge(effectiveSheet.simpleRxLayout);

  if (collapsed) {
    return (
      <div
        data-state="idle"
        aria-busy={false}
        className="w-11 h-11 min-w-[44px] min-h-[44px] mx-auto rounded-[10px] border border-[oklch(1_0_0/0.12)] bg-[var(--sidebar-chip-bg)] hover:bg-[var(--sidebar-chip-hover)] text-[var(--sidebar-text-secondary)] hover:text-[var(--sidebar-text-primary)] flex items-center justify-center relative group cursor-pointer transition-colors duration-150"
      >
        <Icon name="domain" size={18} className="pointer-events-none" />
        <select
          id="work-context-select"
          name="workContext"
          value={activeContext.id}
          onChange={(e) => onSwitchContext(e.target.value)}
          aria-label="Selecionar local de atuação institucional"
          className="opacity-0 absolute inset-0 w-full h-full cursor-pointer appearance-none"
        >
          {contexts.map((ctx) => (
            <option key={ctx.id} value={ctx.id}>
              {ctx.name}
            </option>
          ))}
        </select>
        <span className="absolute left-[calc(100%+10px)] bg-[var(--sidebar-surface-elevated)] border border-white/15 text-[var(--sidebar-text-primary)] text-xs px-2.5 py-1.5 rounded-[10px] opacity-0 pointer-events-none group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 whitespace-nowrap shadow-tactile-md z-50">
          {activeContext.name} • {layoutBadge}
        </span>
      </div>
    );
  }

  return (
    <div
      data-state="idle"
      aria-busy={false}
      title={
        activeContext.clinicName
          ? `${activeContext.name} — ${activeContext.clinicName}`
          : activeContext.name
      }
      className="w-full min-w-0 px-0.5 py-0.5"
    >
      <div className="flex items-center justify-between gap-2 mb-1 px-0.5 min-w-0">
        <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--sidebar-text-muted)] flex items-center gap-1 min-w-0 whitespace-nowrap">
          <Icon
            name="verified_user"
            size={12}
            className="text-[var(--sidebar-text-muted)] shrink-0"
          />
          <span className="truncate">Local de Atuação</span>
        </span>
        <span className="text-[11px] font-medium text-[var(--sidebar-text-muted)] shrink-0 whitespace-nowrap leading-none clinical-tabular-nums">
          {layoutBadge}
        </span>
      </div>

      <div className="flex items-center gap-1.5 w-full min-w-0">
        <div className="relative flex-1 min-w-0 overflow-hidden">
          <select
            id="work-context-select"
            name="workContext"
            value={activeContext.id}
            onChange={(e) => onSwitchContext(e.target.value)}
            aria-label="Selecionar local de atuação institucional"
            className="pcm-select w-full min-w-0 max-w-full overflow-hidden text-ellipsis whitespace-nowrap min-h-[44px] py-1 text-xs font-semibold rounded-[10px] bg-[var(--sidebar-chip-bg)] text-[var(--sidebar-text-primary)] border border-[oklch(1_0_0/0.12)] pl-2.5 pr-7 appearance-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:border-white/25 hover:bg-[var(--sidebar-chip-hover)] hover:border-white/20 transition-colors duration-150"
          >
            {contexts.map((ctx) => (
              <option key={ctx.id} value={ctx.id}>
                {ctx.name}
              </option>
            ))}
          </select>
          <Icon
            name="expand_more"
            size={16}
            className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--sidebar-text-muted)]"
          />
        </div>

        {onOpenConfigModal && (
          <button
            type="button"
            onClick={() => onOpenConfigModal("contexts")}
            aria-label="Configurar locais, timbres e folha A4"
            title="Configurar locais, timbres e folha A4"
            className="touch-target w-11 h-11 min-w-[44px] min-h-[44px] shrink-0 rounded-[10px] border border-[oklch(1_0_0/0.12)] bg-[var(--sidebar-chip-bg)] hover:bg-[var(--sidebar-chip-hover)] text-[var(--sidebar-text-secondary)] hover:text-[var(--sidebar-text-primary)] flex items-center justify-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40 transition-colors duration-150"
          >
            <Icon name="tune" size={18} />
          </button>
        )}
      </div>
    </div>
  );
};
