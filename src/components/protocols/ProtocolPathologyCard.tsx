import type React from "react";
import { useState } from "react";
import type { UnifiedClinicalProtocol } from "../../types";
import { classificarReceita } from "../../utils/isSpecialControlOrAntibiotic";
import { notificacaoExigida } from "../../utils/notificacaoDeReceita";
import { resolveProtocolMedicationPreview } from "../../utils/protocolPrescriptionBuilder";
import { Icon } from "../Icon";
import { Badge, type BadgeTone } from "../ui/Badge";

const MAX_PREVIEW_MEDS = 3;

export interface ProtocolSanitaryBadge {
  label: string;
  tone: BadgeTone;
}

const NOTIF_PRIORITY: Record<string, number> = {
  C3: 1,
  C2: 2,
  A1: 3,
  A2: 4,
  A3: 5,
  B1: 6,
  B2: 7,
  C4: 8,
};

/**
 * Classifica o selo sanitário predominante do protocolo para sinalização imediata em plantão.
 * Receita simples retorna `null` para evitar ruído visual.
 */
export function resolveProtocolSanitaryBadge(
  protocol: UnifiedClinicalProtocol,
): ProtocolSanitaryBadge | null {
  let highestList: string | null = null;
  let highestPriority = Number.POSITIVE_INFINITY;

  for (const med of protocol.medications) {
    const notif = notificacaoExigida(med);
    if (!notif) continue;
    const priority = NOTIF_PRIORITY[notif.lista] ?? 99;
    if (priority < highestPriority) {
      highestPriority = priority;
      highestList = notif.lista;
    }
  }

  if (highestList === "C4") return { label: "ARV • C4 (SICLOM)", tone: "info" };
  if (highestList === "C3") return { label: "Lista C3", tone: "danger" };
  if (highestList === "C2") return { label: "Lista C2", tone: "danger" };
  if (highestList) return { label: `Notif. ${highestList}`, tone: "warning" };

  let hasAtb = false;
  for (const med of protocol.medications) {
    const regime = classificarReceita(med);
    if (regime === "controle_especial") {
      return { label: "Controle Especial • C1", tone: "warning" };
    }
    if (regime === "antimicrobiano") hasAtb = true;
  }

  return hasAtb ? { label: "RDC 471 (2 vias)", tone: "clinical" } : null;
}

function resolvePreviewMedIds(
  protocol: UnifiedClinicalProtocol,
  selectedMedIds: ReadonlySet<string>,
  expandedMeds: boolean,
): Set<string> {
  const ids = new Set<string>();
  if (expandedMeds || protocol.medications.length <= MAX_PREVIEW_MEDS) {
    for (const med of protocol.medications) ids.add(med.id);
    return ids;
  }
  for (const med of protocol.medications) {
    if (selectedMedIds.has(med.id)) ids.add(med.id);
  }
  for (const med of protocol.medications) {
    if (ids.size >= MAX_PREVIEW_MEDS) break;
    if (!ids.has(med.id)) ids.add(med.id);
  }
  return ids;
}

export interface ProtocolPathologyCardProps {
  protocol: UnifiedClinicalProtocol;
  patientWeight: number;
  selectedMedIds: ReadonlySet<string>;
  justAdded: boolean;
  defaultExpanded?: boolean;
  onToggleMed: (protocolId: string, medId: string) => void;
  onApplyProtocol: (protocol: UnifiedClinicalProtocol) => void;
  onOpenProtocol: (protocol: UnifiedClinicalProtocol) => void;
}

export const ProtocolPathologyCard: React.FC<ProtocolPathologyCardProps> = ({
  protocol,
  patientWeight,
  selectedMedIds,
  justAdded,
  defaultExpanded = false,
  onToggleMed,
  onApplyProtocol,
  onOpenProtocol,
}) => {
  const [isCardExpanded, setIsCardExpanded] = useState(defaultExpanded);
  const [expandedMeds, setExpandedMeds] = useState(false);

  const totalCount = protocol.medications.length;
  const selectedCount = protocol.medications.filter((m) => selectedMedIds.has(m.id)).length;
  const allSelected = selectedCount === totalCount;
  const sanitaryBadge = resolveProtocolSanitaryBadge(protocol);
  const previewIds = resolvePreviewMedIds(protocol, selectedMedIds, expandedMeds);
  const hiddenCount = totalCount - previewIds.size;
  const showToggleBtn = totalCount > MAX_PREVIEW_MEDS && (expandedMeds || hiddenCount > 0);
  const cardPanelId = `protocol-card-panel-${protocol.id}`;
  const medsListId = `protocol-meds-${protocol.id}`;

  return (
    <article
      data-protocol-id={protocol.id}
      data-expanded={isCardExpanded}
      className="cq-card card-surface surface-card-minimal protocol-card-cv rounded-2xl flex flex-col"
    >
      <h2 className="m-0">
        <button
          type="button"
          aria-expanded={isCardExpanded}
          aria-controls={cardPanelId}
          onClick={() => setIsCardExpanded((prev) => !prev)}
          className="w-full min-h-[52px] px-3.5 py-2.5 sm:px-4 text-left flex items-center justify-between gap-2.5 rounded-2xl cursor-pointer transition-colors hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
        >
          <span className="flex items-center gap-2 min-w-0 flex-1">
            <Icon
              name="expand_more"
              size={18}
              className={`shrink-0 text-[var(--ink-muted)] transition-transform duration-200 ${
                isCardExpanded ? "rotate-180 text-[var(--ink-primary)]" : "-rotate-90"
              }`}
            />
            <span className="text-sm font-semibold text-[var(--ink-primary)] leading-snug">
              {protocol.name}
            </span>
          </span>
          {protocol.cid10 && (
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-[6px] bg-[var(--surface-chip-muted)] border border-[var(--hairline)] text-[var(--ink-muted)] clinical-tabular-nums shrink-0">
              {protocol.cid10}
            </span>
          )}
        </button>
      </h2>

      <div
        id={cardPanelId}
        hidden={!isCardExpanded}
        className={
          isCardExpanded
            ? "px-3.5 pb-3.5 sm:px-4 sm:pb-4 pt-2.5 border-t border-[var(--hairline)] flex flex-col justify-between gap-3"
            : "hidden"
        }
      >
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
            <span className="text-[11px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-[6px] bg-[var(--surface-chip-muted)] border border-[var(--hairline)] text-[var(--ink-clinical)]">
              {protocol.category}
            </span>
            {protocol.pediatricRelevant && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-[6px] bg-[var(--surface-chip-muted)] border border-[var(--hairline)] text-[var(--ink-secondary)]">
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

          <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
            <span className="font-semibold text-[var(--ink-secondary)]">1ª linha: </span>
            {protocol.firstLineSummary}
          </p>

          <div className="space-y-1.5">
            <ul id={medsListId} className="satin-matte rounded-xl p-2 flex flex-col gap-1.5">
              {protocol.medications.map((med) => {
                const isSelected = selectedMedIds.has(med.id);
                const isCollapsedHidden = !expandedMeds && !previewIds.has(med.id);
                const preview = resolveProtocolMedicationPreview(med, patientWeight);
                const checkboxId = `prot-med-${protocol.id}-${med.id}`;

                return (
                  <li
                    key={med.id}
                    hidden={isCollapsedHidden}
                    className={isCollapsedHidden ? "hidden" : undefined}
                  >
                    <label
                      htmlFor={checkboxId}
                      className={`block rounded-[10px] border px-2.5 py-2 text-xs transition-colors duration-150 cursor-pointer select-none focus-within:ring-2 focus-within:ring-[var(--accent-focus)] ${
                        isSelected
                          ? "bg-[var(--surface-card)] border-[var(--accent-primary-border)]"
                          : "bg-[var(--surface-card)]/55 border-[var(--hairline)]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1 flex items-center gap-1.5 flex-wrap">
                          <span
                            className={
                              isSelected
                                ? "font-semibold text-[var(--ink-primary)] leading-snug"
                                : "font-medium text-[var(--ink-muted)] leading-snug"
                            }
                          >
                            {preview.resolvedName}
                          </span>
                          {med.lineTag && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-[6px] bg-[var(--surface-chip-muted)] border border-[var(--hairline)] text-[var(--ink-secondary)]">
                              {med.lineTag}
                            </span>
                          )}
                          {med.audience === "pediatric" && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-[6px] bg-[var(--surface-chip-muted)] border border-[var(--hairline)] text-[var(--ink-clinical)] clinical-tabular-nums">
                              {preview.hasCalculatedDose && preview.doseSummary
                                ? `Dose p/ ${patientWeight.toLocaleString("pt-BR")} kg: ${preview.doseSummary}`
                                : "Informar peso (kg)"}
                            </span>
                          )}
                        </div>

                        <span className="shrink-0 relative flex items-center justify-center min-w-[24px] min-h-[24px]">
                          <input
                            id={checkboxId}
                            name={checkboxId}
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => onToggleMed(protocol.id, med.id)}
                            aria-label={`Selecionar ${med.name}`}
                            className="sr-only peer"
                          />
                          <span
                            aria-hidden="true"
                            className={`w-[22px] h-[22px] rounded-[6px] border flex items-center justify-center transition-colors duration-150 ${
                              isSelected
                                ? "bg-[var(--clinical)] border-[var(--clinical)] text-white shadow-[inset_0_1px_0_oklch(1_0_0_/_0.22)]"
                                : "bg-[var(--surface-input-recessed)] border-[var(--border-control)] text-transparent"
                            }`}
                          >
                            <Icon name="check" size={14} />
                          </span>
                        </span>
                      </div>

                      <div className={`mt-1 space-y-0.5 ${isSelected ? "" : "opacity-60"}`}>
                        <p className="text-[11px] font-medium text-[var(--ink-clinical)] clinical-tabular-nums">
                          {preview.resolvedPresentation}
                        </p>
                        <p className="text-[11px] text-[var(--ink-secondary)] leading-snug clinical-tabular-nums">
                          {preview.resolvedPosology}
                        </p>
                        <p className="text-[11px] font-medium text-[var(--ink-muted)] clinical-tabular-nums">
                          Qtd: {med.quantity} • {med.route}
                        </p>
                      </div>
                    </label>
                  </li>
                );
              })}
            </ul>

            {showToggleBtn && (
              <button
                type="button"
                aria-expanded={expandedMeds}
                aria-controls={medsListId}
                onClick={() => setExpandedMeds((prev) => !prev)}
                className="chip-neutral touch-target min-h-[44px] w-full px-3 py-2 rounded-[10px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
              >
                <Icon name={expandedMeds ? "expand_less" : "expand_more"} size={16} />
                <span className="clinical-tabular-nums">
                  {expandedMeds
                    ? "Recolher opções"
                    : `Ver +${hiddenCount} ${hiddenCount === 1 ? "opção terapêutica" : "opções terapêuticas"}`}
                </span>
              </button>
            )}
          </div>

          {protocol.clinicalWarning && (
            <div className="p-2.5 rounded-xl bg-[var(--surface-card-lit)] border border-[var(--hairline)] border-l-[3px] border-l-[var(--accent-amber)] text-xs text-[var(--ink-secondary)] flex items-start gap-2">
              <span
                className="w-1.5 h-1.5 rounded-full bg-[var(--accent-amber)] shrink-0 mt-1.5"
                aria-hidden="true"
              />
              <span className="leading-snug">{protocol.clinicalWarning}</span>
            </div>
          )}
        </div>

        <div className="pt-2 border-t border-[var(--hairline)] flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <button
            type="button"
            disabled={selectedCount === 0}
            onClick={() => selectedCount > 0 && onApplyProtocol(protocol)}
            className={`touch-target flex-1 min-h-[44px] px-3 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 rounded-[10px] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none ${
              justAdded ? "pill-tactile-clinical" : "btn-tactile-clinical"
            }`}
          >
            <Icon name={justAdded ? "check" : "add_circle"} size={15} />
            <span>
              {justAdded
                ? "Adicionado!"
                : selectedCount === 0
                  ? "Selecione 1 item"
                  : allSelected
                    ? "Aplicar na Receita"
                    : `Aplicar na Receita (${selectedCount}/${totalCount})`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenProtocol(protocol)}
            className="btn-tactile-secondary touch-target min-h-[44px] px-3 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 rounded-[10px] cursor-pointer shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
            title={`Visualizar protocolo resumido de ${protocol.name}`}
          >
            <Icon name="clinical_notes" size={15} className="text-[var(--ink-clinical)]" />
            <span>Ver protocolo</span>
          </button>
        </div>
      </div>
    </article>
  );
};
