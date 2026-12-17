import type React from "react";
import { useState } from "react";
import type { PrescriptionItem } from "../../types";
import { escapeHtml } from "../../utils/sanitizeHtml";
import { calculateInfusionRate, generateTitrationMatrix } from "../../utils/scores/infusionEngine";
import type { InfusionProtocol } from "../../utils/scores/scoreTypes";
import { Icon } from "../Icon";

interface ScoreBicInfusionCardProps {
  protocol: InfusionProtocol;
  patientWeightKg: number;
  isWeightStale?: boolean;
  weightStaleReason?: string;
  /** Quando true (bancada multi-droga), usa peso global do topo com ajuste sob demanda */
  useGlobalWeight?: boolean;
  onWeightChange?: (weight: number) => void;
  onAddPrescriptionItem?: (item: PrescriptionItem) => void;
  onSendToA4Editor?: (html: string, title?: string) => void;
}

export const ScoreBicInfusionCard: React.FC<ScoreBicInfusionCardProps> = ({
  protocol,
  patientWeightKg,
  isWeightStale = false,
  weightStaleReason,
  useGlobalWeight = false,
  onWeightChange,
  onAddPrescriptionItem,
  onSendToA4Editor,
}) => {
  const [useConcentrated, setUseConcentrated] = useState(false);
  const [dose, setDose] = useState<number>(protocol.defaultDose);
  const [copiedFeedback, setCopiedFeedback] = useState(false);
  const [showPerDrugWeight, setShowPerDrugWeight] = useState(false);
  const [localOverrideWeightKg, setLocalOverrideWeightKg] = useState<number | null>(null);

  const activeSolution =
    useConcentrated && protocol.concentratedSolution
      ? protocol.concentratedSolution
      : protocol.standardSolution;

  const isUsingLocalOverride = useGlobalWeight && localOverrideWeightKg !== null;
  const effectiveWeightKg = isUsingLocalOverride ? localOverrideWeightKg : patientWeightKg;
  const hasValidWeight = isUsingLocalOverride
    ? Number.isFinite(localOverrideWeightKg) && localOverrideWeightKg > 0
    : Number.isFinite(patientWeightKg) && patientWeightKg > 0 && !isWeightStale;
  const requiresWeightBlock = !protocol.isFixedDose && !hasValidWeight;
  const calcWeight = hasValidWeight ? effectiveWeightKg : 0;

  const calculation = requiresWeightBlock
    ? null
    : calculateInfusionRate({
        protocol,
        weightKg: calcWeight,
        dose,
        concentrationMcgPerMl: activeSolution.concentrationMcgMl,
        useConcentrated,
      });

  const titrationSteps = requiresWeightBlock
    ? []
    : generateTitrationMatrix({
        protocol,
        weightKg: calcWeight,
        useConcentrated,
      });

  const stepSize =
    protocol.doseUnit === "UI/min"
      ? 0.005
      : protocol.doseUnit === "mcg/min"
        ? 5
        : protocol.drugName.toLowerCase().includes("dobutamina")
          ? 0.5
          : 0.02;

  const handleCopyBicSummary = async () => {
    if (requiresWeightBlock || !calculation) return;
    const text = `[BIC — ${protocol.drugName}] Preparo: ${calculation.recommendedVehicle} (${calculation.concentrationFormatted}) | Dose Alvo: ${calculation.formattedDose}${!protocol.isFixedDose ? ` (Peso: ${calcWeight} kg)` : ""} => Vazão em Bomba: ${calculation.rateMlPerHour} mL/h. Via: ${protocol.administrationRoute}.`;
    try {
      if (!navigator.clipboard?.writeText) return;
      await navigator.clipboard.writeText(text);
      setCopiedFeedback(true);
      setTimeout(() => setCopiedFeedback(false), 2000);
    } catch {
      setCopiedFeedback(false);
    }
  };

  const handlePrescribeBic = () => {
    if (!onAddPrescriptionItem || requiresWeightBlock || !calculation) return;
    const item: PrescriptionItem = {
      id: `bic-${protocol.drugId ?? "dva"}-${Date.now()}`,
      name: `${protocol.drugName} — Infusão Contínua em BIC`,
      presentation: `${activeSolution.ampoules} + ${activeSolution.diluent} (${calculation.concentrationFormatted})`,
      route: "EV contínuo em BIC",
      quantity: "1 bolsa preparada (250 mL / 100 mL)",
      doseCalculatedText: `${calculation.formattedDose} (Vazão em BIC: ${calculation.rateMlPerHour} mL/h)`,
      frequencyText: "Infusão contínua guiada por meta hemodinâmica",
      scheduleInterval: "Uso Contínuo",
      scheduleTimes: [],
      instructions: `Preparo: ${calculation.recommendedVehicle} [Concentração: ${calculation.concentrationFormatted}]. Via: ${protocol.administrationRoute}. ${protocol.nursingPrecautions}`,
      isContinuous: true,
      calculatedFromWeight: !protocol.isFixedDose ? calcWeight : undefined,
    };
    onAddPrescriptionItem(item);
  };

  const handleSendBicToA4 = () => {
    if (!onSendToA4Editor || requiresWeightBlock || !calculation) return;
    const html = [
      `<h2>PRESCRIÇÃO DE INFUSÃO CONTÍNUA EM BOMBA (BIC) — ${escapeHtml(protocol.drugName)}</h2>`,
      `<p><strong>Fármaco:</strong> ${escapeHtml(protocol.drugName)} (${escapeHtml(useConcentrated ? "Solução Concentrada 2x" : "Solução Padrão")})</p>`,
      `<p><strong>Preparo e Diluição:</strong> ${escapeHtml(calculation.recommendedVehicle)} — Concentração Final: <strong>${escapeHtml(calculation.concentrationFormatted ?? "")}</strong></p>`,
      `<p><strong>Dose Alvo Selecionada:</strong> ${escapeHtml(calculation.formattedDose)}${!protocol.isFixedDose ? ` (Peso de cálculo: ${escapeHtml(String(calcWeight))} kg)` : " (Dose fixa independente do peso)"}</p>`,
      `<p><strong>Vazão Calculada na Bomba de Infusão:</strong> <strong>${escapeHtml(String(calculation.rateMlPerHour))} mL/h</strong></p>`,
      `<p><strong>Via de Administração:</strong> ${escapeHtml(protocol.administrationRoute)}</p>`,
      `<p><strong>Cuidados de Enfermagem e Estabilidade:</strong> ${escapeHtml(protocol.nursingPrecautions)}</p>`,
      calculation.safetyAlerts.length > 0
        ? `<h3>Alertas de Segurança Farmacotécnica</h3><ul>${calculation.safetyAlerts.map((a) => `<li>${escapeHtml(a)}</li>`).join("")}</ul>`
        : "",
    ]
      .filter(Boolean)
      .join("");
    onSendToA4Editor(html, `BIC — ${protocol.drugName}`);
  };

  return (
    <div
      className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface-card)] p-4 shadow-elevation-low"
      data-state="idle"
      aria-busy={false}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hairline)] pb-3">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--surface-chip-muted)] border border-[var(--hairline)] text-[var(--icon-clinical)]">
            <Icon name="vaccines" size={18} />
          </span>
          <div>
            <h4 className="text-sm font-bold text-[var(--ink-primary)]">{protocol.drugName}</h4>
            {!useGlobalWeight && (
              <p className="text-[11px] text-[var(--ink-muted)]">
                Bomba de infusão contínua (mL/h)
              </p>
            )}
          </div>
        </div>

        {protocol.concentratedSolution ? (
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl nav-segmented-tray text-xs">
            <button
              type="button"
              aria-pressed={!useConcentrated}
              onClick={() => setUseConcentrated(false)}
              className={`touch-target min-h-[44px] rounded-[10px] px-3 py-1.5 font-semibold cursor-pointer ${
                !useConcentrated
                  ? "nav-segmented-pill-active font-bold"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              Padrão ({protocol.standardSolution.concentrationMcgMl}{" "}
              <span className="clinical-unit">
                {protocol.doseUnit === "UI/min" ? "UI/mL" : "mcg/mL"}
              </span>
              )
            </button>
            <button
              type="button"
              aria-pressed={useConcentrated}
              onClick={() => setUseConcentrated(true)}
              className={`touch-target min-h-[44px] inline-flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 font-semibold cursor-pointer ${
                useConcentrated
                  ? "nav-segmented-pill-active font-bold"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 rounded-full bg-[var(--accent-amber)] shrink-0"
              />
              <span>
                Concentrada 2x ({protocol.concentratedSolution.concentrationMcgMl}{" "}
                <span className="clinical-unit">
                  {protocol.doseUnit === "UI/min" ? "UI/mL" : "mcg/mL"}
                </span>
                )
              </span>
            </button>
          </div>
        ) : null}
      </div>

      <div className="mt-3 rounded-xl border border-[var(--hairline)] bg-[var(--surface-card-lit)] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[var(--ink-secondary)]">
            Preparo Magistral:{" "}
            <span className="font-mono text-[var(--ink-clinical)]">
              {activeSolution.ampoules} + {activeSolution.diluent}
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--surface-chip-muted)] border border-[var(--hairline)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--ink-primary)] clinical-tabular-nums">
            <span
              aria-hidden="true"
              className="w-1.5 h-1.5 rounded-full bg-[var(--ink-clinical)] shrink-0"
            />
            Volume Total: {activeSolution.totalVolumeMl} mL (
            {calculation?.concentrationFormatted ??
              `${activeSolution.concentrationMcgMl} ${protocol.doseUnit === "UI/min" ? "UI/mL" : "mcg/mL"}`}
            )
          </span>
        </div>
        {activeSolution.mandatoryVehicleNotice ? (
          <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-[var(--ink-secondary)]">
            <Icon name="warning" size={14} className="shrink-0 text-[var(--icon-warning)]" />
            <span>{activeSolution.mandatoryVehicleNotice}</span>
          </p>
        ) : null}
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
        {!protocol.isFixedDose ? (
          useGlobalWeight && !showPerDrugWeight ? (
            <div className="flex flex-col justify-between gap-2 rounded-xl border border-[var(--hairline)] bg-[var(--surface-card-lit)] p-3">
              <div>
                <span className="text-[11px] font-medium text-[var(--ink-muted)] block">
                  Peso em uso
                </span>
                <span className="mt-0.5 block font-mono text-sm font-bold text-[var(--ink-primary)] clinical-tabular-nums">
                  {hasValidWeight ? `${calcWeight} kg` : "Sem peso"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowPerDrugWeight(true)}
                className="chip-neutral touch-target min-h-[44px] px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer self-start"
              >
                <Icon name="edit" size={13} />
                <span>Ajustar peso (esta droga)</span>
              </button>
            </div>
          ) : (
            <div className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-card-lit)] p-3">
              <div className="flex items-center justify-between gap-1">
                <label
                  htmlFor={`bic-weight-${protocol.drugId ?? protocol.drugName}`}
                  className="block text-[11px] font-medium text-[var(--ink-muted)]"
                >
                  {useGlobalWeight ? "Peso desta droga" : "Peso do Paciente"} (
                  <span className="clinical-unit">kg</span>)
                </label>
                {useGlobalWeight && (
                  <button
                    type="button"
                    onClick={() => {
                      setLocalOverrideWeightKg(null);
                      setShowPerDrugWeight(false);
                    }}
                    className="touch-target min-h-[44px] px-2 rounded-lg text-[11px] font-semibold text-[var(--ink-clinical)] hover:underline cursor-pointer"
                  >
                    Usar global
                  </button>
                )}
              </div>
              <div className="mt-1 flex items-center gap-2">
                <input
                  id={`bic-weight-${protocol.drugId ?? protocol.drugName}`}
                  type="number"
                  min={0}
                  max={300}
                  placeholder="Ex.: 70"
                  value={
                    useGlobalWeight
                      ? localOverrideWeightKg !== null
                        ? localOverrideWeightKg > 0
                          ? localOverrideWeightKg
                          : ""
                        : hasValidWeight
                          ? patientWeightKg
                          : ""
                      : hasValidWeight
                        ? patientWeightKg
                        : ""
                  }
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    const safeVal = Number.isFinite(v) && v > 0 ? Math.min(300, v) : 0;
                    if (useGlobalWeight) {
                      setLocalOverrideWeightKg(e.target.value.trim() === "" ? null : safeVal);
                    } else {
                      onWeightChange?.(safeVal);
                    }
                  }}
                  className="tactile-input w-full h-11 min-h-[44px] rounded-[10px] border border-[var(--border-control)] px-2.5 py-1.5 font-mono text-sm font-bold text-[var(--ink-primary)] clinical-tabular-nums"
                />
                <span className="font-mono text-xs text-[var(--ink-muted)] clinical-unit">kg</span>
              </div>
            </div>
          )
        ) : (
          <div className="flex flex-col justify-center rounded-xl border border-[var(--hairline)] bg-[var(--surface-card-lit)] p-3">
            <span className="text-[11px] font-medium text-[var(--ink-muted)]">
              Regime de Dosagem
            </span>
            <span className="mt-1 font-mono text-xs font-semibold text-[var(--ink-clinical)]">
              Dose Fixa (Independente do Peso)
            </span>
          </div>
        )}

        <div className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-card-lit)] p-3">
          <div className="flex items-center justify-between">
            <label
              htmlFor={`bic-dose-${protocol.drugId ?? protocol.drugName}`}
              className="text-[11px] font-medium text-[var(--ink-muted)]"
            >
              Dose Alvo (<span className="clinical-unit">{protocol.doseUnit}</span>)
            </label>
            <span className="font-mono text-xs font-bold text-[var(--ink-clinical)] clinical-tabular-nums">
              {dose} <span className="clinical-unit">{protocol.doseUnit}</span>
            </span>
          </div>
          <input
            id={`bic-dose-${protocol.drugId ?? protocol.drugName}`}
            type="range"
            aria-label={`Dose alvo de ${protocol.drugName}`}
            min={protocol.initialDose}
            max={protocol.maxDose}
            step={stepSize}
            value={dose}
            onChange={(e) => setDose(parseFloat(e.target.value))}
            className="mt-2 w-full accent-[var(--primary)] cursor-pointer"
          />
          <div className="mt-1 flex justify-between font-mono text-[11px] text-[var(--ink-muted)] clinical-tabular-nums">
            <span>Início: {protocol.initialDose}</span>
            <span>
              Alvo: {protocol.maintenanceDoseMin}–{protocol.maintenanceDoseMax}
            </span>
            <span>Máx: {protocol.maxDose}</span>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center rounded-xl border border-[var(--border-medium)] bg-[var(--surface-card-lit)] p-3 text-center">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-clinical)]">
            Vazão na Bomba (BIC)
          </span>
          <div className="mt-0.5 flex items-baseline gap-1">
            <span className="font-mono text-2xl font-extrabold text-[var(--ink-primary)] clinical-tabular-nums">
              {requiresWeightBlock || !calculation ? "—" : calculation.rateMlPerHour}
            </span>
            <span className="font-mono text-xs font-semibold text-[var(--ink-clinical)] clinical-unit">
              mL/h
            </span>
          </div>
          <span className="text-[11px] text-[var(--ink-muted)] clinical-tabular-nums">
            {requiresWeightBlock || !calculation
              ? "Informe o peso real"
              : `para ${calculation.formattedDose}`}
          </span>
        </div>
      </div>

      {requiresWeightBlock ? (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-xl border border-[var(--accent-rose-border)] bg-[var(--accent-rose-subtle)] px-3 py-2 text-xs font-semibold text-[var(--status-danger)]"
        >
          <Icon name="warning" size={14} className="mt-0.5 shrink-0" />
          <span>
            {(isWeightStale && weightStaleReason) ||
              "Sem peso, sem dose: informe o peso corporal real (> 0 kg) para calcular e prescrever a vazão em BIC."}
          </span>
        </div>
      ) : null}

      {calculation && calculation.safetyAlerts.length > 0 ? (
        <div className="mt-3 space-y-1.5">
          {calculation.safetyAlerts.map((alertText) => (
            <div
              key={alertText}
              className="flex items-start gap-2 rounded-xl border border-[var(--hairline)] border-l-[3px] border-l-[var(--accent-amber)] bg-[var(--surface-card-lit)] px-3 py-2 text-xs text-[var(--ink-secondary)]"
            >
              <Icon
                name="warning"
                size={14}
                className="mt-0.5 shrink-0 text-[var(--icon-warning)]"
              />
              <span>{alertText}</span>
            </div>
          ))}
        </div>
      ) : null}

      <div className="mt-3">
        <span className="mb-1.5 block text-[11px] font-semibold text-[var(--ink-muted)]">
          Matriz rápida de titulação à beira do leito (toque para selecionar)
        </span>
        <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5 md:grid-cols-8">
          {titrationSteps.map((step) => {
            const isActiveStep = Math.abs(dose - step.dose) < 0.001;
            return (
              <button
                key={step.dose}
                type="button"
                aria-pressed={isActiveStep}
                onClick={() => setDose(step.dose)}
                className={`touch-target min-h-[44px] flex flex-col items-center justify-center rounded-[10px] px-2 py-1.5 text-center font-mono cursor-pointer clinical-tabular-nums ${
                  isActiveStep
                    ? "nav-segmented-pill-active font-bold"
                    : step.isWarning
                      ? "btn-tactile-secondary border-[var(--accent-rose-border)]"
                      : "btn-tactile-secondary"
                }`}
              >
                <span className="text-[11px] opacity-80">{step.dose}</span>
                <span className="text-xs font-bold">
                  {requiresWeightBlock ? "— mL/h" : `${step.rateMlPerHour} mL/h`}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--hairline)] pt-2.5 text-[11px] text-[var(--ink-muted)]">
        <span>
          <strong className="text-[var(--ink-primary)]">Via:</strong> {protocol.administrationRoute}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={requiresWeightBlock}
            onClick={handleCopyBicSummary}
            className="touch-target btn-tactile-secondary min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Icon
              name={copiedFeedback ? "check" : "content_copy"}
              size={14}
              className="text-[var(--icon-clinical)]"
            />
            {copiedFeedback ? "Copiado!" : "Copiar Vazão PEP"}
          </button>
          {onAddPrescriptionItem ? (
            <button
              type="button"
              disabled={requiresWeightBlock}
              onClick={handlePrescribeBic}
              className="touch-target btn-tactile-secondary min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Icon name="add_circle" size={14} className="text-[var(--icon-clinical)]" />
              Prescrever na Receita
            </button>
          ) : null}
          {onSendToA4Editor ? (
            <button
              type="button"
              disabled={requiresWeightBlock}
              onClick={handleSendBicToA4}
              className="touch-target btn-tactile-clinical min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Icon name="description" size={14} />
              Enviar BIC ao Editor A4
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
};
