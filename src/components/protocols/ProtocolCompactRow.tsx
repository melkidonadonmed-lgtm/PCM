import type React from "react";
import type { UnifiedClinicalProtocol } from "../../types";
import { Icon } from "../Icon";
import { Badge } from "../ui/Badge";
import { resolveProtocolSanitaryBadge } from "./ProtocolPathologyCard";

export interface ProtocolCompactRowProps {
  protocol: UnifiedClinicalProtocol;
  selectedCount: number;
  justAdded: boolean;
  onApplyProtocol: (protocol: UnifiedClinicalProtocol) => void;
  onOpenProtocol: (protocol: UnifiedClinicalProtocol) => void;
}

/**
 * Linha compacta para o modo "Lista A–Z" em plantão:
 * permite varredura rápida das 57 patologias mantendo selo sanitário, CID-10 e aplicação em 1 toque.
 */
export const ProtocolCompactRow: React.FC<ProtocolCompactRowProps> = ({
  protocol,
  selectedCount,
  justAdded,
  onApplyProtocol,
  onOpenProtocol,
}) => {
  const sanitaryBadge = resolveProtocolSanitaryBadge(protocol);

  return (
    <article
      data-protocol-id={protocol.id}
      data-density="compact"
      className="card-surface surface-card-minimal protocol-card-cv px-3.5 py-2.5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
    >
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center gap-1.5 flex-wrap">
          <h2 className="text-sm font-semibold text-[var(--ink-primary)] leading-snug">
            {protocol.name}
          </h2>
          {protocol.cid10 && (
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-[6px] bg-[var(--surface-chip-muted)] border border-[var(--hairline)] text-[var(--ink-muted)] clinical-tabular-nums shrink-0">
              {protocol.cid10}
            </span>
          )}
          <span className="text-[11px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-[6px] bg-[var(--surface-chip-muted)] border border-[var(--hairline)] text-[var(--ink-clinical)] shrink-0">
            {protocol.category}
          </span>
          {protocol.pediatricRelevant && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-[6px] bg-[var(--surface-chip-muted)] border border-[var(--hairline)] text-[var(--ink-secondary)] shrink-0">
              <Icon name="child_care" size={12} />
              <span>Pediátrico</span>
            </span>
          )}
          {sanitaryBadge && (
            <Badge tone={sanitaryBadge.tone} tabular={false}>
              {sanitaryBadge.label}
            </Badge>
          )}
        </div>

        <p className="text-xs text-[var(--ink-muted)] leading-snug line-clamp-1">
          <span className="font-semibold text-[var(--ink-secondary)]">1ª linha: </span>
          {protocol.firstLineSummary}
        </p>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          disabled={selectedCount === 0}
          onClick={() => {
            if (selectedCount > 0) {
              onApplyProtocol(protocol);
            }
          }}
          className={`touch-target min-h-[44px] px-3 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 rounded-[10px] cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none ${
            justAdded ? "pill-tactile-clinical" : "btn-tactile-secondary"
          }`}
        >
          <Icon name={justAdded ? "check" : "add_circle"} size={15} />
          <span className="clinical-tabular-nums">
            {justAdded ? "Adicionado!" : `Aplicar (${selectedCount})`}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onOpenProtocol(protocol)}
          className="btn-tactile-secondary touch-target min-h-[44px] px-3 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 rounded-[10px] cursor-pointer whitespace-nowrap focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
          title={`Visualizar protocolo resumido de ${protocol.name}`}
        >
          <Icon name="clinical_notes" size={15} className="text-[var(--ink-clinical)]" />
          <span>Ver protocolo</span>
        </button>
      </div>
    </article>
  );
};
