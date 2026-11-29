import React, { useState } from 'react';
import { escapeHtml } from '../../utils/sanitizeHtml';
import {
  type BiradsCategory,
  type CervicalCytologyResult,
  evaluateBreastScreening,
  evaluateCervicalScreening,
  evaluateProstateScreening,
} from '../../utils/scores/eparadaAndScreeningEngine';

export interface OncologyScreeningSubPanelProps {
  initialAgeYears: number;
  onAddExamById?: (examId: string) => void;
  onSendToA4Editor?: (html: string, title?: string) => void;
}

export const OncologyScreeningSubPanel: React.FC<
  OncologyScreeningSubPanelProps
> = ({ initialAgeYears, onAddExamById, onSendToA4Editor }) => {
  const [screeningAge, setScreeningAge] = useState<number>(
    initialAgeYears > 0 ? initialAgeYears : 54
  );
  const [birads, setBirads] = useState<BiradsCategory>('SEM_EXAME_PREVIO');
  const [breastHighRisk, setBreastHighRisk] = useState<boolean>(false);
  const [breastRedFlag, setBreastRedFlag] = useState<boolean>(false);

  const [cervicalResult, setCervicalResult] =
    useState<CervicalCytologyResult>('NORMAL_BENIGNO');
  const [twoConsecutiveNormals, setTwoConsecutiveNormals] =
    useState<boolean>(true);
  const [cervicalImmunosuppressed, setCervicalImmunosuppressed] =
    useState<boolean>(false);

  const [psaTotal, setPsaTotal] = useState<number>(1.8);
  const [psaFreeRatio, setPsaFreeRatio] = useState<number>(22);
  const [prostateHighRisk, setProstateHighRisk] = useState<boolean>(false);
  const [abnormalDre, setAbnormalDre] = useState<boolean>(false);

  const breastRec = evaluateBreastScreening({
    ageYears: screeningAge,
    highFamilyOrGeneticRisk: breastHighRisk,
    palpableNoduleOrRedFlag: breastRedFlag,
    birads,
  });

  const cervicalRec = evaluateCervicalScreening({
    ageYears: screeningAge,
    twoConsecutiveAnnualNormals: twoConsecutiveNormals,
    immunosuppressedOrHiv: cervicalImmunosuppressed,
    cytologyResult: cervicalResult,
  });

  const prostateRec = evaluateProstateScreening({
    ageYears: screeningAge,
    highRiskFamilyOrAncestry: prostateHighRisk,
    psaTotalNgMl: psaTotal,
    freeToTotalRatioPct: psaFreeRatio,
    abnormalDigitalRectalExam: abnormalDre,
  });

  return (
    <div className="space-y-4">
      <div className="card-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--hairline)] p-3.5 sm:p-4">
        <div>
          <h3 className="text-sm font-bold text-[var(--ink-primary)]">
            Bancada de Rastreio Oncológico Rápido (Diretrizes INCA / Ministério
            da Saúde & SIGTAP SUS)
          </h3>
          <p className="text-xs text-[var(--ink-muted)]">
            Classificação imediata de BI-RADS Mamário, Citopatológico do Colo do
            Útero e PSA/Próstata com adição de exame em 1 clique.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label
            htmlFor="onco-screening-age"
            className="text-xs font-semibold text-[var(--ink-secondary)]"
          >
            Idade do(a) Paciente:
          </label>
          <input
            id="onco-screening-age"
            type="number"
            min={18}
            max={105}
            placeholder="Ex.: 54"
            value={screeningAge}
            onChange={(e) =>
              setScreeningAge(
                Math.max(18, parseInt(e.target.value, 10) || 50)
              )
            }
            className="tactile-input w-20 min-h-[44px] px-2.5 py-1 font-mono text-xs font-bold text-[var(--ink-primary)] clinical-tabular-nums"
          />
          <span className="font-mono text-xs text-[var(--ink-muted)] clinical-unit">
            anos
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* 1. Câncer de Mama (BI-RADS) */}
        <div className="card-surface flex flex-col justify-between rounded-2xl border border-[var(--hairline)] p-4 space-y-3">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--status-danger)]">
                1. Mama (Mamografia / BI-RADS)
              </span>
              <span className="rounded-[6px] bg-[var(--surface-chip-muted)] border border-[var(--hairline)] px-2 py-0.5 font-mono text-[11px] text-[var(--ink-secondary)] clinical-tabular-nums">
                {breastRec.sigtapCode}
              </span>
            </div>

            <div>
              <label
                htmlFor="birads-select"
                className="block text-[11px] font-semibold text-[var(--ink-secondary)]"
              >
                Categoria BI-RADS Atual
              </label>
              <select
                id="birads-select"
                aria-label="Categoria BI-RADS"
                value={birads}
                onChange={(e) => setBirads(e.target.value as BiradsCategory)}
                className="tactile-input pcm-select mt-1 w-full min-h-[44px] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-primary)]"
              >
                <option value="SEM_EXAME_PREVIO">
                  Sem exame prévio (Rastreio inicial)
                </option>
                <option value="1">BI-RADS 1 (Negativo / Normal)</option>
                <option value="2">BI-RADS 2 (Achado Benigno)</option>
                <option value="0">
                  BI-RADS 0 (Incompleto — Requer USG/Incidências)
                </option>
                <option value="3">
                  BI-RADS 3 (Provavelmente Benigno — 6 meses)
                </option>
                <option value="4">
                  BI-RADS 4 (Suspeito — Biópsia Obrigatória)
                </option>
                <option value="5">
                  BI-RADS 5 (Altamente Suspeito — Biópsia)
                </option>
                <option value="6">BI-RADS 6 (Malignidade já comprovada)</option>
              </select>
            </div>

            <div className="space-y-1 text-xs text-[var(--ink-secondary)]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  name="breastHighRisk"
                  type="checkbox"
                  checked={breastHighRisk}
                  onChange={(e) => setBreastHighRisk(e.target.checked)}
                />
                <span>
                  Alto risco familiar/genético (parente 1º grau &lt; 50a / BRCA)
                </span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  name="breastRedFlag"
                  type="checkbox"
                  checked={breastRedFlag}
                  onChange={(e) => setBreastRedFlag(e.target.checked)}
                />
                <span>
                  Nódulo palpável endurecido / descarga papilar / retração
                </span>
              </label>
            </div>

            <div className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-card-lit)] p-3 text-xs space-y-1">
              <div className="font-bold text-[var(--ink-primary)]">
                {breastRec.title}
              </div>
              <p className="text-[var(--ink-secondary)]">
                {breastRec.conductSummary}
              </p>
              <div className="pt-1 font-mono text-[11px] font-semibold text-[var(--ink-accent)]">
                Intervalo: {breastRec.followUpInterval}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            {onAddExamById ? (
              <button
                type="button"
                onClick={() => onAddExamById(breastRec.presetExamId)}
                className="touch-target btn-tactile-primary flex-1 min-h-[44px] px-3 py-1.5 text-xs font-bold inline-flex items-center justify-center focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
              >
                + Solicitar Exame ({breastRec.presetExamId})
              </button>
            ) : null}
            {onSendToA4Editor ? (
              <button
                type="button"
                onClick={() =>
                  onSendToA4Editor(
                    `<p>${escapeHtml(breastRec.soapSnippet)}</p>`,
                    'Rastreio Mamário'
                  )
                }
                className="touch-target btn-tactile-secondary min-h-[44px] px-3 py-1.5 text-xs font-semibold inline-flex items-center justify-center focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
              >
                Enviar A4
              </button>
            ) : null}
          </div>
        </div>

        {/* 2. Colo do Útero (Citopatológico / Papanicolaou) */}
        <div className="card-surface flex flex-col justify-between rounded-2xl border border-[var(--hairline)] p-4 space-y-3">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--ink-clinical)]">
                2. Colo do Útero (25–64 anos)
              </span>
              <span className="rounded-[6px] bg-[var(--surface-chip-muted)] border border-[var(--hairline)] px-2 py-0.5 font-mono text-[11px] text-[var(--ink-secondary)] clinical-tabular-nums">
                {cervicalRec.sigtapCode}
              </span>
            </div>

            <div>
              <label
                htmlFor="cervical-select"
                className="block text-[11px] font-semibold text-[var(--ink-secondary)]"
              >
                Resultado Citopatológico (Papanicolaou)
              </label>
              <select
                id="cervical-select"
                aria-label="Resultado do exame citopatológico"
                value={cervicalResult}
                onChange={(e) =>
                  setCervicalResult(e.target.value as CervicalCytologyResult)
                }
                className="tactile-input pcm-select mt-1 w-full min-h-[44px] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-primary)]"
              >
                <option value="NORMAL_BENIGNO">
                  Normal / Alteração Benigna
                </option>
                <option value="SEM_EXAME_PREVIO">Sem exame prévio</option>
                <option value="ASC_US">
                  ASC-US (Atipias de significado indeterminado)
                </option>
                <option value="LSIL">LSIL / NIC I (Lesão de baixo grau)</option>
                <option value="ASC_H">
                  ASC-H (Não podendo excluir alto grau)
                </option>
                <option value="HSIL">
                  HSIL / NIC II-III (Lesão de alto grau)
                </option>
                <option value="AGC">
                  AGC (Atipias em células glandulares)
                </option>
                <option value="CARCINOMA">Suspeita de Carcinoma Invasor</option>
              </select>
            </div>

            <div className="space-y-1 text-xs text-[var(--ink-secondary)]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  name="twoConsecutiveNormals"
                  type="checkbox"
                  checked={twoConsecutiveNormals}
                  onChange={(e) => setTwoConsecutiveNormals(e.target.checked)}
                />
                <span>
                  Possui 2 exames anuais consecutivos anteriores normais
                </span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  name="cervicalImmunosuppressed"
                  type="checkbox"
                  checked={cervicalImmunosuppressed}
                  onChange={(e) =>
                    setCervicalImmunosuppressed(e.target.checked)
                  }
                />
                <span>Imunossuprimida / Vivendo com HIV</span>
              </label>
            </div>

            <div className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-card-lit)] p-3 text-xs space-y-1">
              <div className="font-bold text-[var(--ink-primary)]">
                {cervicalRec.title}
              </div>
              <p className="text-[var(--ink-secondary)]">
                {cervicalRec.conductSummary}
              </p>
              <div className="pt-1 font-mono text-[11px] font-semibold text-[var(--ink-accent)]">
                Seguimento: {cervicalRec.followUpInterval}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            {onAddExamById ? (
              <button
                type="button"
                onClick={() => onAddExamById(cervicalRec.presetExamId)}
                className="touch-target btn-tactile-primary flex-1 min-h-[44px] px-3 py-1.5 text-xs font-bold inline-flex items-center justify-center focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
              >
                + Solicitar Papanicolaou
              </button>
            ) : null}
            {onSendToA4Editor ? (
              <button
                type="button"
                onClick={() =>
                  onSendToA4Editor(
                    `<p>${escapeHtml(cervicalRec.soapSnippet)}</p>`,
                    'Rastreio Cervical'
                  )
                }
                className="touch-target btn-tactile-secondary min-h-[44px] px-3 py-1.5 text-xs font-semibold inline-flex items-center justify-center focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
              >
                Enviar A4
              </button>
            ) : null}
          </div>
        </div>

        {/* 3. Próstata (Decisão Compartilhada PSA Total / Livre) */}
        <div className="card-surface flex flex-col justify-between rounded-2xl border border-[var(--hairline)] p-4 space-y-3">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--ink-accent)]">
                3. Próstata (PSA & Decisão Compartilhada)
              </span>
              <span className="rounded-[6px] bg-[var(--surface-chip-muted)] border border-[var(--hairline)] px-2 py-0.5 font-mono text-[11px] text-[var(--ink-secondary)] clinical-tabular-nums">
                {prostateRec.sigtapCode}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="psa-total-input"
                  className="block text-[11px] font-semibold text-[var(--ink-secondary)]"
                >
                  PSA Total (<span className="clinical-unit">ng/mL</span>)
                </label>
                <input
                  id="psa-total-input"
                  type="number"
                  step={0.1}
                  min={0}
                  placeholder="Ex.: 1.8"
                  value={psaTotal}
                  onChange={(e) => setPsaTotal(parseFloat(e.target.value) || 0)}
                  className="tactile-input mt-1 w-full min-h-[44px] px-2.5 py-1 font-mono text-xs font-bold text-[var(--ink-primary)] clinical-tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="psa-ratio-input"
                  className="block text-[11px] font-semibold text-[var(--ink-secondary)]"
                >
                  Relação L/T (<span className="clinical-unit">%</span>)
                </label>
                <input
                  id="psa-ratio-input"
                  type="number"
                  step={1}
                  min={1}
                  max={100}
                  placeholder="Ex.: 22"
                  value={psaFreeRatio}
                  onChange={(e) =>
                    setPsaFreeRatio(parseFloat(e.target.value) || 20)
                  }
                  className="tactile-input mt-1 w-full min-h-[44px] px-2.5 py-1 font-mono text-xs font-bold text-[var(--ink-primary)] clinical-tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-1 text-xs text-[var(--ink-secondary)]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  name="prostateHighRisk"
                  type="checkbox"
                  checked={prostateHighRisk}
                  onChange={(e) => setProstateHighRisk(e.target.checked)}
                />
                <span>
                  História familiar 1º grau (&lt; 65a) ou homem negro (&gt;=
                  45a)
                </span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  name="abnormalDre"
                  type="checkbox"
                  checked={abnormalDre}
                  onChange={(e) => setAbnormalDre(e.target.checked)}
                />
                <span>Toque retal suspeito (nódulo / endurecimento)</span>
              </label>
            </div>

            <div className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-card-lit)] p-3 text-xs space-y-1">
              <div className="font-bold text-[var(--ink-primary)]">
                {prostateRec.title}
              </div>
              <p className="text-[var(--ink-secondary)]">
                {prostateRec.conductSummary}
              </p>
              <div className="pt-1 font-mono text-[11px] font-semibold text-[var(--ink-accent)]">
                Conduta: {prostateRec.followUpInterval}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            {onAddExamById ? (
              <button
                type="button"
                onClick={() => onAddExamById(prostateRec.presetExamId)}
                className="touch-target btn-tactile-primary flex-1 min-h-[44px] px-3 py-1.5 text-xs font-bold inline-flex items-center justify-center focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
              >
                + Solicitar PSA ({prostateRec.presetExamId})
              </button>
            ) : null}
            {onSendToA4Editor ? (
              <button
                type="button"
                onClick={() =>
                  onSendToA4Editor(
                    `<p>${escapeHtml(prostateRec.soapSnippet)}</p>`,
                    'Avaliação Prostática'
                  )
                }
                className="touch-target btn-tactile-secondary min-h-[44px] px-3 py-1.5 text-xs font-semibold inline-flex items-center justify-center focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
              >
                Enviar A4
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};
