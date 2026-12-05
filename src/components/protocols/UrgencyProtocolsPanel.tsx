import type React from "react";
import { CLINICAL_PROTOCOLS } from "../../data/pediatricMeds";
import { Icon } from "../Icon";
import { IconMedallion } from "../ui/IconMedallion";

export interface UrgencyProtocolsPanelProps {
  patientWeight: number;
  onNavigateToScores?: () => void;
}

export const UrgencyProtocolsPanel: React.FC<UrgencyProtocolsPanelProps> = ({
  patientWeight,
  onNavigateToScores,
}) => {
  const hasWeight = patientWeight > 0;

  return (
    <div id="urgency-protocols-panel" className="space-y-3">
      <div className="cq-card card-surface surface-card-minimal p-3.5 sm:p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
          <IconMedallion icon="emergency" tone="danger" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold tracking-tight text-[var(--ink-primary)]">
              Urgência e expansão volêmica por peso
            </h2>
            <p className="text-xs text-[var(--ink-muted)] clinical-tabular-nums">
              Dengue (Grupos A, C e D), choque séptico (Phoenix 2024 / SSC) e hipoglicemia — peso:{" "}
              <strong className="text-[var(--ink-clinical)]">
                {hasWeight ? `${patientWeight.toLocaleString("pt-BR")} kg` : "não informado"}
              </strong>
            </p>
          </div>
        </div>

        {onNavigateToScores && (
          <button
            type="button"
            onClick={onNavigateToScores}
            className="btn-tactile-secondary touch-target min-h-[44px] px-3 py-2 rounded-[10px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <Icon name="monitor_heart" size={15} className="text-[var(--ink-clinical)]" />
            <span>Escores & BIC (114)</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {CLINICAL_PROTOCOLS.map((protocol) => {
          const calc = hasWeight ? protocol.calculateVolume(patientWeight) : null;
          const isEmergency =
            protocol.id.includes("dengue-grupo-d") ||
            protocol.id.includes("choque") ||
            protocol.id.includes("hipoglicemia");

          return (
            <article
              key={protocol.id}
              className="cq-card card-surface surface-card-minimal p-3.5 sm:p-4 rounded-2xl flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-1">
                  <span
                    className={`text-xs uppercase font-bold px-2 py-0.5 rounded border ${
                      isEmergency
                        ? "bg-[var(--surface-chip-muted)] text-[var(--status-danger)] border-[var(--hairline)]"
                        : "bg-[var(--surface-chip-muted)] text-[var(--ink-clinical)] border-[var(--hairline)]"
                    }`}
                  >
                    {isEmergency ? "Emergência Crítica" : "Protocolo Clínico"}
                  </span>
                  <span className="text-xs font-semibold text-[var(--ink-muted)] clinical-tabular-nums text-right">
                    {protocol.ruleFormula}
                  </span>
                </div>
                <h3 className="text-sm font-bold tracking-tight text-[var(--ink-primary)]">
                  {protocol.title}
                </h3>
                <p className="text-xs font-medium text-[var(--ink-warning)] mt-0.5 leading-snug">
                  {protocol.condition}
                </p>
              </div>

              {calc ? (
                <div className="panel-recessed p-3 rounded-xl space-y-1 text-center">
                  <span className="text-xs font-bold uppercase text-[var(--ink-muted)] tracking-wider block clinical-tabular-nums">
                    Volume Calculado ({patientWeight.toLocaleString("pt-BR")} kg):
                  </span>
                  <div className="text-lg sm:text-xl font-bold text-[var(--ink-clinical)] clinical-tabular-nums">
                    {calc.volumeText}
                  </div>
                  <div className="text-xs font-semibold clinical-tabular-nums text-[var(--ink-secondary)]">
                    {calc.detail}
                  </div>
                  {calc.rate && (
                    <div className="text-xs font-semibold text-[var(--ink-clinical)] clinical-tabular-nums">
                      Taxa: {calc.rate}
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-3 rounded-xl border border-[var(--hairline)] bg-[var(--surface-card-lit)] space-y-1 text-center">
                  <span className="text-xs font-bold uppercase text-[var(--ink-muted)] tracking-wider block">
                    Volume Calculado:
                  </span>
                  <div className="text-xs font-medium py-1.5 text-[var(--ink-muted)]">
                    Informe o peso do paciente para calcular os volumes.
                  </div>
                </div>
              )}

              <div className="text-xs space-y-1.5 border-t border-[var(--hairline)] pt-2.5">
                <div className="flex items-start gap-1.5">
                  <Icon
                    name="water_drop"
                    size={14}
                    className="text-[var(--ink-clinical)] shrink-0 mt-0.5"
                  />
                  <div>
                    <span className="font-semibold text-[var(--ink-secondary)]">
                      Via / Diluição:{" "}
                    </span>
                    <span className="text-[var(--ink-muted)]">{protocol.routeDilution}</span>
                  </div>
                </div>

                <div className="flex items-start gap-1.5">
                  <Icon
                    name="schedule"
                    size={14}
                    className="text-[var(--icon-warning)] shrink-0 mt-0.5"
                  />
                  <div>
                    <span className="font-semibold text-[var(--ink-secondary)]">
                      Tempo / Frequência:{" "}
                    </span>
                    <span className="text-[var(--ink-muted)]">{protocol.frequencyTime}</span>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-[var(--surface-card-lit)] border border-[var(--hairline)] border-l-[3px] border-l-[var(--accent-amber)] text-xs font-medium text-[var(--ink-secondary)]">
                  <span className="font-semibold text-[var(--ink-primary)]">Atenção médica: </span>
                  {protocol.clinicalNotes}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
