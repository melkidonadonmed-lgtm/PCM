import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { HospitalBedPatientRecord } from "../../core/domain/clinicalEntities";
import {
  analyzeConductVsEvolution,
  CANONICAL_LAB_MARKERS,
  computeLongitudinalScoreDeltas,
  formatScoreEntryCompactLine,
  sortLabPanelsChronologically,
  sortScoreEntriesChronologically,
} from "../../utils/hospital/hospitalEvolutionFormatter";
import { Icon } from "../Icon";
import { Badge } from "../ui/Badge";
import { SegmentedControl } from "../ui/SegmentedControl";
import type { DashboardMetricSource } from "./HospitalLabsAndAnalyticsPanel";

export interface HospitalAnalyticsDashboardSectionProps {
  bedRecord: HospitalBedPatientRecord;
  onUpdateBedRecord: (updated: HospitalBedPatientRecord) => void;
  initialMetricSource?: DashboardMetricSource;
  initialScoreAcronym?: string | null;
  onOpenScoreboardForBed?: (calculatorId?: string) => void;
}

export const HospitalAnalyticsDashboardSection: React.FC<
  HospitalAnalyticsDashboardSectionProps
> = ({
  bedRecord,
  onUpdateBedRecord,
  initialMetricSource = "labs",
  initialScoreAcronym = null,
  onOpenScoreboardForBed,
}) => {
  const [selectedTrendKey, setSelectedTrendKey] = useState<string>("PCR");
  const [metricSource, setMetricSource] = useState<DashboardMetricSource>(initialMetricSource);

  const sortedLabs = useMemo(
    () => sortLabPanelsChronologically(bedRecord.labPanels),
    [bedRecord.labPanels],
  );
  const sortedScores = useMemo(
    () => sortScoreEntriesChronologically(bedRecord.scoreEntries || []),
    [bedRecord.scoreEntries],
  );
  const scoreDeltas = useMemo(
    () => computeLongitudinalScoreDeltas(bedRecord.scoreEntries || []),
    [bedRecord.scoreEntries],
  );
  const correlations = useMemo(() => analyzeConductVsEvolution(bedRecord), [bedRecord]);

  const [selectedScoreAcronym, setSelectedScoreAcronym] = useState<string>(
    initialScoreAcronym || scoreDeltas[0]?.acronym || "CURB-65",
  );
  const lastAppliedInitialScoreRef = useRef<string | null>(initialScoreAcronym);

  useEffect(() => {
    if (initialMetricSource) {
      setMetricSource(initialMetricSource);
    }
  }, [initialMetricSource]);

  useEffect(() => {
    if (initialScoreAcronym && initialScoreAcronym !== lastAppliedInitialScoreRef.current) {
      lastAppliedInitialScoreRef.current = initialScoreAcronym;
      setSelectedScoreAcronym(initialScoreAcronym);
      setMetricSource("scores");
    } else if (!initialScoreAcronym) {
      lastAppliedInitialScoreRef.current = null;
    }
  }, [initialScoreAcronym]);

  useEffect(() => {
    void bedRecord.id;
    if (
      scoreDeltas.length > 0 &&
      !scoreDeltas.some((s) => s.acronym.toUpperCase() === selectedScoreAcronym.toUpperCase())
    ) {
      setSelectedScoreAcronym(scoreDeltas[0].acronym);
    }
  }, [bedRecord.id, scoreDeltas, selectedScoreAcronym]);

  const trendPoints = sortedLabs
    .map((p) => {
      const raw = p.markers[selectedTrendKey];
      const num = typeof raw === "number" ? raw : Number(String(raw ?? "").replace(",", "."));
      return Number.isNaN(num) || raw === undefined ? null : { dateBr: p.dateBr, value: num };
    })
    .filter((pt): pt is { dateBr: string; value: number } => pt !== null);

  const maxVal = trendPoints.length > 0 ? Math.max(...trendPoints.map((p) => p.value), 1) : 100;
  const minVal = trendPoints.length > 0 ? Math.min(...trendPoints.map((p) => p.value), 0) : 0;
  const range = Math.max(maxVal - minVal, 1);

  return (
    <div data-state="idle" aria-busy={false} className="flex flex-col gap-3">
      {/* Agente Analítico: Cruzamento Conduta x Evolução */}
      <section className="card-surface rounded-2xl border border-[var(--border-subtle)] p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
          <div className="flex items-center gap-2">
            <Icon name="monitor_heart" size={18} className="text-[var(--ink-clinical)] shrink-0" />
            <h3 className="text-sm font-semibold text-[var(--text-main)]">
              Agente Analítico — Cruzamento Conduta × Evolução (Leito {bedRecord.wardAndBed})
            </h3>
          </div>
          <Badge tone="clinical" tabular>
            {correlations.length} eixos avaliados
          </Badge>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {correlations.map((corr) => (
            <div
              key={corr.id}
              className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-clinical)]">
                  Eixo: {corr.domain.replace("_", " ")}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-[6px] bg-[var(--surface-chip-muted)] border border-[var(--hairline)] text-[var(--ink-primary)] clinical-tabular-nums">
                  <span
                    aria-hidden="true"
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      corr.efficacyStatus === "favorable"
                        ? "bg-[var(--ink-clinical)]"
                        : corr.efficacyStatus === "attention"
                          ? "bg-[var(--status-danger)]"
                          : "bg-[var(--ink-muted)]"
                    }`}
                  />
                  {corr.efficacyStatus === "favorable"
                    ? "Resposta Favorável"
                    : corr.efficacyStatus === "attention"
                      ? "Atenção Terapêutica"
                      : "Em Monitoramento"}
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                <strong className="text-[var(--text-main)]">Conduta Ativa:</strong>{" "}
                {corr.activeConductText}
              </p>
              <p className="text-xs text-[var(--text-secondary)] clinical-tabular-nums">
                <strong className="text-[var(--text-main)]">Resposta Evolutiva:</strong>{" "}
                {corr.evolutionResponseText}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Curva Longitudinal Vetorial SVG (Exames Lab + Escores Clínicos CDSS) */}
      <section className="card-surface rounded-2xl border border-[var(--border-subtle)] p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--border-subtle)] pb-2.5">
          <div>
            <div className="flex items-center gap-2">
              <Icon name="monitoring" size={18} className="text-[var(--ink-clinical)] shrink-0" />
              <h3 className="text-sm font-semibold text-[var(--text-main)]">
                Dashboard Analítico de Tendência Longitudinal — Exames & Escores Clínicos
              </h3>
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Alterne a métrica do Dashboard entre Marcadores Laboratoriais e Escores Clínicos
              (Scoreboard CDSS)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
            <SegmentedControl
              mode="toggle"
              ariaLabel="Fonte de métrica do Dashboard Hospitalar"
              value={metricSource}
              onChange={setMetricSource}
              options={[
                {
                  id: "labs",
                  label: `Marcadores Lab (${CANONICAL_LAB_MARKERS.length})`,
                  icon: "biotech",
                },
                {
                  id: "scores",
                  label: `Escores Clínicos CDSS (${scoreDeltas.length})`,
                  icon: "monitor_heart",
                },
              ]}
            />

            {onOpenScoreboardForBed && (
              <button
                type="button"
                onClick={() => onOpenScoreboardForBed()}
                className="btn-tactile-secondary touch-target min-h-[44px] px-3 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Icon name="calculate" size={14} className="text-[var(--ink-clinical)]" />
                <span>+ Calcular Escore p/ Leito</span>
              </button>
            )}
          </div>
        </div>

        {metricSource === "labs" ? (
          <>
            <div className="flex flex-wrap gap-1.5">
              {CANONICAL_LAB_MARKERS.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  aria-pressed={selectedTrendKey === m.key}
                  onClick={() => setSelectedTrendKey(m.key)}
                  className={`touch-target min-h-[44px] px-3 py-1.5 inline-flex items-center rounded-xl text-xs font-bold cursor-pointer clinical-tabular-nums ${
                    selectedTrendKey === m.key ? "pill-tactile-active" : "chip-neutral"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {trendPoints.length === 0 ? (
              <div className="p-4 rounded-xl bg-[var(--surface-inset)] text-center text-xs text-[var(--text-muted)]">
                Sem aferições seriadas para o marcador <strong>{selectedTrendKey}</strong> neste
                leito.
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)]">
                <svg
                  viewBox="0 0 520 150"
                  className="w-full h-36 overflow-visible"
                  role="img"
                  aria-label={`Curva de tendência de ${selectedTrendKey}`}
                >
                  {trendPoints.map((pt, idx) => {
                    const x =
                      trendPoints.length === 1 ? 260 : 50 + (idx / (trendPoints.length - 1)) * 420;
                    const y = 115 - ((pt.value - minVal) / range) * 80;
                    const nextPt = trendPoints[idx + 1];
                    const nextX =
                      nextPt && trendPoints.length > 1
                        ? 50 + ((idx + 1) / (trendPoints.length - 1)) * 420
                        : null;
                    const nextY = nextPt ? 115 - ((nextPt.value - minVal) / range) * 80 : null;
                    return (
                      <g key={`${selectedTrendKey}-${pt.dateBr}-${pt.value}-${x}`}>
                        {nextX !== null && nextY !== null && (
                          <line
                            x1={x}
                            y1={y}
                            x2={nextX}
                            y2={nextY}
                            stroke="var(--ink-clinical)"
                            strokeWidth="2.5"
                          />
                        )}
                        <circle cx={x} cy={y} r="5" fill="var(--ink-clinical)" />
                        <text
                          x={x}
                          y={y - 10}
                          textAnchor="middle"
                          className="fill-current text-[11px] font-bold"
                        >
                          {String(pt.value).replace(".", ",")}
                        </text>
                        <text
                          x={x}
                          y={138}
                          textAnchor="middle"
                          className="fill-current text-[11px] opacity-75"
                        >
                          {pt.dateBr}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}
          </>
        ) : (
          <div className="space-y-3">
            {scoreDeltas.length === 0 ? (
              <div className="p-4 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] text-center space-y-2">
                <p className="text-xs font-bold text-[var(--text-main)]">
                  Nenhum escore clínico seriado registrado ainda para o Leito {bedRecord.wardAndBed}
                  .
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Calcule SOFA, qSOFA, CURB-65, Glasgow-P, Pádua ou qualquer um dos 114 escores no
                  Scoreboard CDSS e clique em <strong>Registrar Escore no Leito</strong>.
                </p>
                {onOpenScoreboardForBed && (
                  <button
                    type="button"
                    onClick={() => onOpenScoreboardForBed("calc_qsofa")}
                    className="btn-tactile-secondary touch-target min-h-[44px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Icon name="calculate" size={14} />
                    <span>Abrir Scoreboard Vinculado ao Leito {bedRecord.wardAndBed}</span>
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {scoreDeltas.map((sd) => {
                    const isSelected =
                      sd.acronym.toUpperCase() === selectedScoreAcronym.toUpperCase();
                    const deltaText =
                      sd.deltaNumeric === null || sd.deltaNumeric === 0
                        ? "= Estável"
                        : sd.deltaNumeric > 0
                          ? `↑ +${String(sd.deltaNumeric).replace(".", ",")} pts`
                          : `↓ ${String(sd.deltaNumeric).replace(".", ",")} pts`;

                    return (
                      <div
                        key={sd.acronym}
                        className={`p-3 rounded-xl border text-left transition space-y-1.5 ${
                          isSelected
                            ? "border-[var(--border-control)] ring-1 ring-inset ring-[var(--border-control)] bg-[var(--surface-card-lit)] shadow-elevation-medium"
                            : "border-[var(--hairline)] bg-[var(--surface-card)] hover:border-[var(--border-control)]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedScoreAcronym(sd.acronym)}
                          aria-pressed={isSelected}
                          className="w-full min-h-[44px] text-left cursor-pointer space-y-1.5 rounded focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-[var(--ink-clinical)] font-mono">
                              {sd.acronym}
                            </span>
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-[6px] bg-[var(--surface-chip-muted)] border border-[var(--hairline)] text-[var(--ink-primary)] clinical-tabular-nums">
                              <span
                                aria-hidden="true"
                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                  sd.clinicalTrendStatus === "favorable"
                                    ? "bg-[var(--ink-clinical)]"
                                    : sd.clinicalTrendStatus === "attention"
                                      ? "bg-[var(--status-danger)]"
                                      : "bg-[var(--ink-muted)]"
                                }`}
                              />
                              {deltaText}
                            </span>
                          </div>
                          <p className="text-base font-extrabold text-[var(--text-main)] clinical-tabular-nums">
                            {sd.latestScoreFormatted}{" "}
                            <span className="text-[11px] font-normal text-[var(--text-muted)]">
                              pts (Escala {sd.minPossibleScore}..{sd.maxPossibleScore})
                            </span>
                          </p>
                          <p className="text-[11px] font-semibold text-[var(--text-secondary)] truncate">
                            {sd.latestRiskLabel}
                          </p>
                        </button>
                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <p className="text-[11px] text-[var(--text-muted)] clinical-tabular-nums truncate">
                            {sd.previousValue !== null
                              ? `Ant: ${String(sd.previousValue).replace(".", ",")} pts (${sd.previousDateBr}) -> Atual: ${sd.latestDateBr}`
                              : `Avaliado em ${sd.latestDateBr} (${sd.pointsCount} registro)`}
                          </p>
                          {onOpenScoreboardForBed && (
                            <button
                              type="button"
                              onClick={() => onOpenScoreboardForBed(sd.calculatorId)}
                              className="touch-target min-h-[44px] px-2 rounded-lg text-[11px] font-bold text-[var(--ink-accent)] hover:underline cursor-pointer shrink-0"
                            >
                              Recalcular
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {(() => {
                  const scoreSeries = sortedScores.filter(
                    (s) => s.acronym.toUpperCase() === selectedScoreAcronym.toUpperCase(),
                  );
                  const minScore = scoreSeries[0]?.minPossibleScore ?? 0;
                  const maxScore = Math.max(
                    scoreSeries[0]?.maxPossibleScore ?? 10,
                    ...scoreSeries.map((s) => s.scoreNumeric),
                    1,
                  );
                  const scoreRange = Math.max(maxScore - minScore, 1);

                  return (
                    <div className="p-3.5 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[var(--text-main)]">
                          Curva Seriada de Escore Clínico:{" "}
                          <span className="text-[var(--ink-clinical)] font-mono">
                            {selectedScoreAcronym}
                          </span>
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)] clinical-tabular-nums">
                          Faixa da Escala: {minScore} a {maxScore} pts ({scoreSeries.length}{" "}
                          aferições)
                        </span>
                      </div>
                      <svg
                        viewBox="0 0 520 155"
                        className="w-full h-36 overflow-visible"
                        role="img"
                        aria-label={`Curva longitudinal do escore ${selectedScoreAcronym}`}
                      >
                        {scoreSeries.map((pt, idx) => {
                          const x =
                            scoreSeries.length === 1
                              ? 260
                              : 55 + (idx / (scoreSeries.length - 1)) * 410;
                          const y = 115 - ((pt.scoreNumeric - minScore) / scoreRange) * 80;
                          const nextPt = scoreSeries[idx + 1];
                          const nextX =
                            nextPt && scoreSeries.length > 1
                              ? 55 + ((idx + 1) / (scoreSeries.length - 1)) * 410
                              : null;
                          const nextY = nextPt
                            ? 115 - ((nextPt.scoreNumeric - minScore) / scoreRange) * 80
                            : null;

                          return (
                            <g key={pt.id}>
                              {nextX !== null && nextY !== null && (
                                <line
                                  x1={x}
                                  y1={y}
                                  x2={nextX}
                                  y2={nextY}
                                  stroke="var(--ink-accent)"
                                  strokeWidth="2.5"
                                />
                              )}
                              <circle cx={x} cy={y} r="5.5" fill="var(--ink-accent)" />
                              <text
                                x={x}
                                y={y - 10}
                                textAnchor="middle"
                                className="fill-current text-[11px] font-bold"
                              >
                                {String(pt.scoreFormatted || pt.scoreNumeric).replace(".", ",")} pts
                              </text>
                              <text
                                x={x}
                                y={138}
                                textAnchor="middle"
                                className="fill-current text-[11px] opacity-75"
                              >
                                {pt.dateBr}
                              </text>
                            </g>
                          );
                        })}
                      </svg>
                    </div>
                  );
                })()}

                <div className="space-y-1.5 pt-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Histórico Seriado de Escores Clínicos do Leito ({sortedScores.length})
                  </p>
                  {sortedScores.map((entry) => (
                    <div
                      key={entry.id}
                      className="px-3 py-2 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] font-mono text-xs text-[var(--text-main)] clinical-tabular-nums flex items-center justify-between gap-2"
                    >
                      <div className="space-y-0.5">
                        <div>{formatScoreEntryCompactLine(entry)}</div>
                        {entry.findingsSummary && (
                          <div className="text-[11px] font-sans text-[var(--text-muted)]">
                            Critérios: {entry.findingsSummary}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateBedRecord({
                            ...bedRecord,
                            scoreEntries: (bedRecord.scoreEntries || []).filter(
                              (s) => s.id !== entry.id,
                            ),
                            updatedAt: Date.now(),
                          })
                        }
                        aria-label={`Remover registro do escore ${entry.acronym} de ${entry.dateBr}`}
                        className="touch-target btn-tactile-danger w-11 h-11 min-w-[44px] min-h-[44px] p-0 flex items-center justify-center rounded-xl cursor-pointer shrink-0"
                      >
                        <Icon name="delete" size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </section>

      {/* Histórico de Evolução por Leito (Linha do Tempo Auditável) */}
      <section className="card-surface rounded-2xl border border-[var(--border-subtle)] p-3.5 sm:p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[var(--text-main)] flex items-center gap-2">
            <Icon name="history" size={18} className="text-[var(--ink-clinical)] shrink-0" />
            <span>
              Histórico Auditável de Evoluções por Leito (
              {bedRecord.evolutionHistoryTimeline.length})
            </span>
          </h3>
        </div>
        {bedRecord.evolutionHistoryTimeline.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            Nenhuma evolução diária congelada ainda. Use o botão{" "}
            <strong>Registrar Evolução no Histórico do Leito</strong> na aba de Evolução Clínica
            para gravar snapshots diários auditáveis.
          </p>
        ) : (
          <div className="space-y-2">
            {bedRecord.evolutionHistoryTimeline.map((snap) => (
              <div
                key={snap.id}
                className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] space-y-1"
              >
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-[var(--ink-clinical)] clinical-tabular-nums">
                    {snap.dateBr} • D{snap.dayNumber} —{" "}
                    {snap.authorDoctorName || "Médico Assistente"}
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)] clinical-tabular-nums">
                    {snap.recordedAtIso.slice(0, 16).replace("T", " ")}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)]">{snap.evolution24hSummary}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
