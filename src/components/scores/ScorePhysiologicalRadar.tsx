import type React from "react";
import {
  generateAxisSpokes,
  generateBaselinePolygon,
  generateGridRings,
  generatePatientPolygon,
  getAxisLabelPositions,
  normalizeRadarValues,
  polarToCartesian,
} from "../../utils/scores/radarEngine";
import type { RadarAxisDefinition, RiskSeverityLevel } from "../../utils/scores/scoreTypes";

interface ScorePhysiologicalRadarProps {
  axes: RadarAxisDefinition[];
  values: Record<string, number>;
  severityLevel?: RiskSeverityLevel;
  size?: number;
}

const formatRadarAxisLabel = (label: string): string => {
  const compact = label
    .replace(/Pressão Arterial Sistólica/gi, "PA Sistólica")
    .replace(/Frequência Respiratória/gi, "Freq. Respiratória")
    .replace(/Frequência Cardíaca/gi, "Freq. Cardíaca")
    .replace(/Nível de Consciência/gi, "Consciência");
  return compact.length > 22 ? `${compact.slice(0, 20)}…` : compact;
};

const SEVERITY_COLORS: Record<
  RiskSeverityLevel,
  { stroke: string; fill: string; fillOpacity: number }
> = {
  low: {
    stroke: "var(--ink-clinical)",
    fill: "var(--ink-clinical)",
    fillOpacity: 0.2,
  },
  intermediate: {
    stroke: "var(--ink-warning)",
    fill: "var(--accent-amber)",
    fillOpacity: 0.22,
  },
  high: {
    stroke: "var(--accent-amber)",
    fill: "var(--accent-amber)",
    fillOpacity: 0.26,
  },
  critical: {
    stroke: "var(--status-danger)",
    fill: "var(--status-danger)",
    fillOpacity: 0.24,
  },
};

export const ScorePhysiologicalRadar: React.FC<ScorePhysiologicalRadarProps> = ({
  axes,
  values,
  severityLevel = "low",
  size = 300,
}) => {
  if (!axes || axes.length === 0) return null;

  const centerX = size / 2;
  const centerY = size / 2;
  const maxRadius = size * 0.27;
  const baselineRatio = 0.22;

  const gridRings = generateGridRings(axes, centerX, centerY, maxRadius, [0.22, 0.48, 0.74, 1.0]);
  const baselinePoints = generateBaselinePolygon(axes, centerX, centerY, maxRadius, baselineRatio);
  const patientPoints = generatePatientPolygon(
    axes,
    values,
    centerX,
    centerY,
    maxRadius,
    baselineRatio,
  );
  const spokes = generateAxisSpokes(axes, centerX, centerY, maxRadius, 22);
  const labels = getAxisLabelPositions(axes, centerX, centerY, maxRadius, 24);
  const normalizedValues = normalizeRadarValues(axes, values);

  const colors = SEVERITY_COLORS[severityLevel] ?? SEVERITY_COLORS.low;

  return (
    <div
      className="flex flex-col items-center justify-center rounded-2xl border border-[var(--hairline)] bg-[var(--surface-card-lit)] p-3"
      data-state="idle"
      aria-busy={false}
    >
      <div className="mb-1.5 flex w-full items-center justify-between px-1">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
          Radar Fisiológico
        </span>
        <div className="flex items-center gap-3 text-[11px] text-[var(--ink-muted)]">
          <span className="flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full bg-[var(--clinical)]/40 ring-1 ring-[var(--ink-clinical)]" />
            Basal
          </span>
          <span className="flex items-center gap-1">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: colors.stroke }}
            />
            Paciente
          </span>
        </div>
      </div>

      <svg
        width="100%"
        height="100%"
        viewBox={`-62 -18 ${size + 124} ${size + 42}`}
        className="max-h-64 w-full max-w-[340px] overflow-visible select-none"
        role="img"
        aria-label="Gráfico polar de desvio fisiológico multissistêmico"
      >
        {gridRings.map((ringPts, idx) => (
          <polygon
            key={`ring-${ringPts}`}
            points={ringPts}
            fill="none"
            stroke="var(--border-control)"
            strokeOpacity={idx === 0 ? 0.85 : 0.55}
            strokeWidth={idx === 0 ? 1.2 : 0.75}
            strokeDasharray={idx === 0 ? "3 2" : undefined}
          />
        ))}

        {spokes.map((spoke) => (
          <line
            key={`spoke-${spoke.axisId}`}
            x1={spoke.start.x}
            y1={spoke.start.y}
            x2={spoke.end.x}
            y2={spoke.end.y}
            stroke="var(--border-control)"
            strokeOpacity={0.65}
            strokeWidth={1}
          />
        ))}

        <polygon
          points={baselinePoints}
          fill="var(--ink-clinical)"
          fillOpacity={0.09}
          stroke="var(--ink-clinical)"
          strokeWidth={1.25}
          strokeDasharray="3 2"
        />

        <polygon
          points={patientPoints}
          fill={colors.fill}
          fillOpacity={colors.fillOpacity}
          stroke={colors.stroke}
          strokeWidth={2.25}
          style={{
            transition: "fill 200ms ease, stroke 200ms ease, opacity 200ms ease",
          }}
        />

        {axes.map((axis, idx) => {
          const val = normalizedValues[axis.id] ?? 0;
          const effectiveRatio = baselineRatio + val * (1 - baselineRatio);
          const angle = (360 / axes.length) * idx;
          const pt = polarToCartesian(centerX, centerY, maxRadius * effectiveRatio, angle);

          return (
            <circle
              key={`vertex-${axis.id}`}
              cx={pt.x}
              cy={pt.y}
              r={val > 0 ? 4 : 3}
              fill={val > 0 ? colors.stroke : "var(--ink-clinical)"}
              stroke="var(--surface-card)"
              strokeWidth={1.5}
              style={{
                transition: "cx 240ms ease, cy 240ms ease, fill 200ms ease",
              }}
            />
          );
        })}

        {labels.map((lbl) => {
          const valPct = Math.round((normalizedValues[lbl.axisId] ?? 0) * 100);
          return (
            <g key={`label-${lbl.axisId}`}>
              <text
                x={lbl.x}
                y={lbl.y}
                textAnchor={lbl.textAnchor}
                dominantBaseline={lbl.dominantBaseline}
                fill="var(--ink-primary)"
                className="text-[11px] font-semibold"
              >
                {formatRadarAxisLabel(lbl.label)}
              </text>
              <text
                x={lbl.x}
                y={lbl.y + 11}
                textAnchor={lbl.textAnchor}
                dominantBaseline={lbl.dominantBaseline}
                fill="var(--ink-secondary)"
                className="font-mono text-[11px] clinical-tabular-nums"
              >
                {lbl.system} ({valPct}%)
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
