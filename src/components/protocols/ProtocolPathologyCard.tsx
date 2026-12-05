import type React from "react";
import type { UnifiedClinicalProtocol } from "../../types";
import { resolveProtocolMedicationPreview } from "../../utils/protocolPrescriptionBuilder";
import { Icon } from "../Icon";

export interface ProtocolPathologyCardProps {
  protocol: UnifiedClinicalProtocol;
  patientWeight: number;
  selectedMedIds: ReadonlySet<string>;
  justAdded: boolean;
  onToggleMed: (protocolId: string, medId: string) => void;
  onApplyProtocol: (protocol: UnifiedClinicalProtocol) => void;
  onOpenProtocol: (protocol: UnifiedClinicalProtocol) => void;
}

export const ProtocolPathologyCard: React.FC<ProtocolPathologyCardProps> = ({
  protocol,
  patientWeight,
  selectedMedIds,
  justAdded,
  onToggleMed,
  onApplyProtocol,
  onOpenProtocol,
}) => {
  const totalCount = protocol.medications.length;
  const selectedCount = protocol.medications.filter((m) => selectedMedIds.has(m.id)).length;
  const allSelected = selectedCount === totalCount;

  return (
    <article
      data-protocol-id={protocol.id}
      className="cq-card card-surface surface-card-minimal p-3.5 sm:p-4 rounded-2xl flex flex-col justify-between gap-3"
    >
      <div className="space-y-2.5">
        {/* Cabeçalho do Card: Categoria, Pediatria e CID-10 */}
        <div className="flex items-start justify-between gap-2">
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
          </div>
          {protocol.cid10 && (
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-[6px] bg-[var(--surface-chip-muted)] border border-[var(--hairline)] text-[var(--ink-muted)] clinical-tabular-nums shrink-0">
              {protocol.cid10}
            </span>
          )}
        </div>

        {/* Nome da Patologia e Resumo 1ª Linha */}
        <div>
          <h2 className="text-sm font-semibold text-[var(--ink-primary)] leading-snug">
            {protocol.name}
          </h2>
          <p className="text-xs text-[var(--ink-muted)] leading-relaxed mt-1 line-clamp-2">
            <span className="font-semibold text-[var(--ink-secondary)]">1ª linha: </span>
            {protocol.firstLineSummary}
          </p>
        </div>

        {/* Checklist Direto de Prescrição */}
        <ul className="panel-recessed rounded-xl p-2 space-y-1.5">
          {protocol.medications.map((med) => {
            const isSelected = selectedMedIds.has(med.id);
            const preview = resolveProtocolMedicationPreview(med, patientWeight);
            const checkboxId = `prot-med-${protocol.id}-${med.id}`;

            return (
              <li key={med.id}>
                <label
                  htmlFor={checkboxId}
                  className={`block rounded-[10px] border px-2.5 py-2 text-xs transition-colors duration-150 cursor-pointer select-none focus-within:ring-2 focus-within:ring-[var(--accent-focus)] ${
                    isSelected
                      ? "bg-[var(--surface-card)] border-[var(--border-control)]"
                      : "bg-[var(--surface-card)]/55 border-[var(--hairline)]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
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

        {/* Aviso Clínico Compacto */}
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

      {/* Rodapé de Ações */}
      <div className="pt-2 border-t border-[var(--hairline)] flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <button
          type="button"
          disabled={selectedCount === 0}
          onClick={() => {
            if (selectedCount > 0) {
              onApplyProtocol(protocol);
            }
          }}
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
    </article>
  );
};
