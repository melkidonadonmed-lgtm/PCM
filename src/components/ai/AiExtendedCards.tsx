import type React from "react";
import { useMemo, useState } from "react";
import type {
  ClinicalScoreCardPayload,
  HospitalActionCardPayload,
  SusFormDraftCardPayload,
} from "../../../shared/contracts/ai";
import { AI_BRAND } from "../../config/aiBrand";
import {
  useClinicalSessionActions,
  useClinicalSessionState,
} from "../../contexts/ClinicalSessionContext";
import { useOptionalPatientsWorkspace } from "../../contexts/PatientsWorkspaceContext";
import type { SusFilledFormData } from "../../types";
import { type AiCardOriginToken, isCardOriginMismatched } from "../../utils/ai/a2uiCardOrigin";
import {
  validateClinicalScoreCard,
  validateHospitalActionCard,
  validateSusFormDraftCard,
} from "../../utils/ai/a2uiExtendedValidators";
import { loadSusSessionDraft } from "../../utils/susFormSync";
import { Icon } from "../Icon";
import {
  AI_CARD_FOCUS_RING,
  AiGroundingBadge,
  AiVerifiedExcerptsSection,
} from "./AiPrescriptionSafetyBanners";

const SUS_FIELD_LABELS: Partial<Record<keyof SusFilledFormData, string>> = {
  sigtapCode: "Código SIGTAP",
  procedureName: "Procedimento",
  procedureQuantity: "Quantidade",
  cid10Code: "CID-10 Principal",
  cid10Description: "Descrição CID-10",
  cid10Secondary: "CID-10 Secundário",
  cid10AssociatedCauses: "Causas Associadas",
  clinicalJustification: "Justificativa Clínica",
  renalCreatinine: "Creatinina sérica",
  renalEtfg: "eTFG",
  isContrastNeeded: "Uso de contraste",
  sinanNumber: "Nº SINAN",
  symptomsStartDate: "Início dos sintomas",
  gynecologyDum: "DUM",
  gynecologyPreviousExam: "Exame prévio",
  specimenType: "Tipo de amostra",
  tuberculosisSymptomsDuration: "Duração sintomas TB",
  lmeMedicationName: "Medicamento LME",
  lmeMedicationPosology: "Posologia LME",
  lmeMedicationQuantityMonthly: "Quantidade mensal",
  lmePreviousTreatment: "Tratamento prévio",
  lmePreviousTreatmentReport: "Relato de tratamento prévio",
  lmeIncapable: "Paciente incapaz",
};

function formatSusFieldPreview(key: string, value: unknown): string {
  if (typeof value === "boolean") return value ? "Sim" : "Não";
  if (key === "lmePreviousTreatment" || key === "lmeIncapable") {
    return value === "sim" ? "Sim" : value === "nao" ? "Não" : "";
  }
  if (typeof value === "string") return value;
  return "";
}

export const SusFormDraftCardView: React.FC<{
  card: SusFormDraftCardPayload;
  originToken?: AiCardOriginToken;
}> = ({ card, originToken }) => {
  const { patient } = useClinicalSessionState();
  const patientsWs = useOptionalPatientsWorkspace();
  const actions = useClinicalSessionActions();
  const [numericAck, setNumericAck] = useState(false);
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [applied, setApplied] = useState(false);

  const currentSusData = useMemo(() => {
    const draft = loadSusSessionDraft(patient.id || "", false, {
      encounterId: patientsWs?.activeEncounterId ?? null,
      encounterRevision: patientsWs?.encounterRevision ?? 0,
    });
    return draft?.docsSpecificData?.[card.docId];
  }, [card.docId, patient.id, patientsWs?.activeEncounterId, patientsWs?.encounterRevision]);

  const validated = useMemo(
    () => validateSusFormDraftCard(card, currentSusData),
    [card, currentSusData],
  );
  const originMismatch = isCardOriginMismatched(originToken, {
    encounterId: patientsWs?.activeEncounterId ?? null,
    revision: patientsWs?.encounterRevision ?? 0,
    patientId: patient.id || "",
  });

  const previewRows = useMemo(() => {
    const rows: Array<{ key: string; label: string; value: string }> = [];
    for (const [key, val] of Object.entries(validated.safeFields)) {
      if (key === "apacSecondaryProcedures") continue;
      const text = formatSusFieldPreview(key, val);
      if (!text) continue;
      rows.push({
        key,
        label: SUS_FIELD_LABELS[key as keyof SusFilledFormData] ?? key,
        value: text,
      });
    }
    return rows;
  }, [validated.safeFields]);

  const canConfirm =
    !applied &&
    !originMismatch &&
    validated.canApply &&
    (!validated.requiresNumericAck || numericAck);

  const handleApply = () => {
    if (!canConfirm || originMismatch) return;
    actions.applySusFormDraft(
      {
        docId: validated.docId,
        fields: validated.safeFields,
        ...(validated.safeLmeMedications.length > 0
          ? { lmeMedications: validated.safeLmeMedications }
          : {}),
      },
      { overwriteExisting, sourceLabel: AI_BRAND.name },
    );
    setApplied(true);
  };

  return (
    <div className="ai-a2ui-card rounded-xl border border-[var(--hairline)] bg-[var(--surface-card)] p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
          <Icon name="description" size={18} className="text-[var(--ink-clinical)]" />
          <span>{validated.docShortTitle}</span>
        </div>
        {card.groundingSource && (
          <AiGroundingBadge kind={card.groundingSource.kind} label={card.groundingSource.label} />
        )}
      </div>

      {card.clinicalRationale && (
        <p className="text-xs text-[var(--ink-secondary)]">{card.clinicalRationale}</p>
      )}

      {!validated.canApply ? (
        <div
          role="alert"
          className="rounded-lg border border-[var(--accent-rose-border)] bg-[var(--accent-rose-subtle)] p-2.5 text-xs text-[var(--status-danger)] font-medium"
        >
          Nenhum campo regulatório válido ou dado clínico verificado restou para aplicar nesta guia
          SUS.
        </div>
      ) : (
        <>
          {previewRows.length > 0 && (
            <dl className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-2.5 space-y-1.5 text-xs">
              {previewRows.map((row) => (
                <div key={row.key} className="flex flex-col gap-0.5">
                  <dt className="font-semibold text-[var(--ink-primary)]">{row.label}</dt>
                  <dd className="text-[var(--ink-secondary)] line-clamp-3">{row.value}</dd>
                </div>
              ))}
            </dl>
          )}

          {validated.safeFields.apacSecondaryProcedures &&
            validated.safeFields.apacSecondaryProcedures.length > 0 && (
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-2.5 text-xs space-y-1">
                <p className="font-semibold text-[var(--ink-primary)]">
                  Procedimentos secundários APAC (
                  {validated.safeFields.apacSecondaryProcedures.length})
                </p>
                <ul className="list-disc pl-4 space-y-0.5 text-[var(--ink-secondary)]">
                  {validated.safeFields.apacSecondaryProcedures.map((proc) => (
                    <li key={`${proc.sigtapCode}:${proc.procedureName}`}>
                      {proc.sigtapCode ? `${proc.sigtapCode} — ` : ""}
                      {proc.procedureName}
                      {proc.quantity ? ` (Qtd: ${proc.quantity})` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            )}

          {validated.safeLmeMedications.length > 0 && (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-2.5 text-xs space-y-1">
              <p className="font-semibold text-[var(--ink-primary)]">
                Medicamentos LME ({validated.safeLmeMedications.length})
              </p>
              <ul className="list-disc pl-4 space-y-0.5 text-[var(--ink-secondary)]">
                {validated.safeLmeMedications.map((med) => (
                  <li key={med.name}>{med.name}</li>
                ))}
              </ul>
            </div>
          )}

          {validated.strippedFields.length > 0 && (
            <div className="rounded-lg border border-[var(--accent-amber-border)] bg-[var(--accent-amber-subtle)] px-2.5 py-2 text-xs text-[var(--ink-primary)] flex items-start gap-2">
              <Icon
                name="warning"
                size={16}
                className="shrink-0 mt-0.5 text-[var(--ink-warning)]"
              />
              <span>
                Campos descartados pela trava <strong>susSemDadosInventados</strong> / zero-PII:{" "}
                <span className="font-mono text-[11px]">{validated.strippedFields.join(", ")}</span>
                .
              </span>
            </div>
          )}

          {validated.requiresNumericAck && (
            <AiVerifiedExcerptsSection
              excerpts={validated.verifiedExcerpts}
              hasCriticalNumeric={true}
              numericAck={numericAck}
              onNumericAckChange={setNumericAck}
            />
          )}

          <label className="min-h-[44px] flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-2.5 text-xs font-medium text-[var(--ink-primary)] cursor-pointer">
            <input
              type="checkbox"
              checked={overwriteExisting}
              onChange={(e) => setOverwriteExisting(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent-clinical)]"
            />
            <span>Sobrescrever campos já preenchidos</span>
          </label>

          {originMismatch && (
            <div
              role="alert"
              className="rounded-lg border border-[var(--accent-rose-border)] bg-[var(--accent-rose-subtle)] p-2.5 text-xs text-[var(--status-danger)] font-medium"
            >
              Paciente/atendimento alterado: aplicação na guia SUS bloqueada para evitar mistura de
              dados.
            </div>
          )}

          <button
            type="button"
            disabled={!canConfirm}
            onClick={handleApply}
            className={`w-full min-h-[44px] btn-tactile-primary rounded-xl px-3 py-2 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed ${AI_CARD_FOCUS_RING}`}
          >
            {applied ? (
              <Icon name="check_circle" size={16} />
            ) : (
              <Icon name="fact_check" size={16} />
            )}
            <span>{applied ? "Aplicado na Guia SUS" : "Aplicar na Guia SUS"}</span>
          </button>
        </>
      )}
    </div>
  );
};

export const ClinicalScoreCardView: React.FC<{ card: ClinicalScoreCardPayload }> = ({ card }) => {
  const actions = useClinicalSessionActions();
  const validated = useMemo(() => validateClinicalScoreCard(card), [card]);

  const inputEntries = useMemo(
    () => Object.entries(validated.suggestedInputs),
    [validated.suggestedInputs],
  );

  const handleOpen = () => {
    if (!validated.valid) return;
    actions.openScoreCalculator(validated.calculatorId);
    actions.showToast(`Abrindo calculadora ${validated.acronym} nos Escores CDSS.`);
  };

  return (
    <div className="ai-a2ui-card rounded-xl border border-[var(--hairline)] bg-[var(--surface-card)] p-3.5 space-y-2.5">
      <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
        <Icon name="calculate" size={18} className="text-[var(--ink-clinical)]" />
        <span>
          {validated.acronym || card.acronym}
          {validated.name && validated.name !== validated.acronym ? ` — ${validated.name}` : ""}
        </span>
      </div>

      {!validated.valid ? (
        <div
          role="alert"
          className="rounded-lg border border-[var(--accent-rose-border)] bg-[var(--accent-rose-subtle)] p-2.5 text-xs text-[var(--status-danger)] flex items-start gap-2 font-medium"
        >
          <Icon name="error" size={16} className="shrink-0 mt-0.5" />
          <span>{validated.errorReason}</span>
        </div>
      ) : (
        <>
          {validated.rationale && (
            <p className="text-xs text-[var(--ink-secondary)]">{validated.rationale}</p>
          )}

          {inputEntries.length > 0 && (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-2.5 space-y-1">
              <p className="text-[11px] font-semibold text-[var(--ink-primary)]">
                Parâmetros sugeridos para conferência
              </p>
              <ul className="flex flex-wrap gap-1.5 text-xs">
                {inputEntries.map(([key, val]) => (
                  <li
                    key={key}
                    className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-0.5 text-[var(--ink-secondary)]"
                  >
                    <strong className="text-[var(--ink-primary)]">{key}:</strong>{" "}
                    {typeof val === "boolean" ? (val ? "Sim" : "Não") : String(val)}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <button
            type="button"
            onClick={handleOpen}
            className={`w-full min-h-[44px] btn-tactile-primary rounded-xl px-3 py-2 text-xs font-semibold flex items-center justify-center gap-2 ${AI_CARD_FOCUS_RING}`}
          >
            <Icon name="arrow_forward" size={16} />
            <span>Abrir Calculadora no Escores</span>
          </button>
        </>
      )}
    </div>
  );
};

export const HospitalActionCardView: React.FC<{
  card: HospitalActionCardPayload;
  originToken?: AiCardOriginToken;
}> = ({ card, originToken }) => {
  const { activeHospitalBed, canUndoAiAction } = useClinicalSessionState();
  const actions = useClinicalSessionActions();
  const [applied, setApplied] = useState(false);
  const [bedBindingAck, setBedBindingAck] = useState(false);

  const validated = useMemo(
    () => validateHospitalActionCard(card, activeHospitalBed),
    [card, activeHospitalBed],
  );
  const originMismatch = Boolean(
    originToken?.bedId && activeHospitalBed?.id && originToken.bedId !== activeHospitalBed.id,
  );
  const canConfirmBedApply =
    validated.canApply &&
    !originMismatch &&
    !applied &&
    (!validated.requiresBedBindingConfirmation || bedBindingAck);

  const handleApply = () => {
    if (!canConfirmBedApply) return;
    actions.applyHospitalBedAction(validated.targetBedId, validated.patch, AI_BRAND.name);
    setApplied(true);
  };

  const handleUndo = () => {
    if (!canUndoAiAction) return;
    actions.undoLastAiAction();
    setApplied(false);
  };

  return (
    <div className="ai-a2ui-card rounded-xl border border-[var(--hairline)] bg-[var(--surface-card)] p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
          <Icon name="local_hospital" size={18} className="text-[var(--ink-clinical)]" />
          <span>
            Leito {validated.targetWardAndBed ? validated.targetWardAndBed : "Hospitalar"}
          </span>
        </div>
        {card.groundingSource && (
          <AiGroundingBadge kind={card.groundingSource.kind} label={card.groundingSource.label} />
        )}
      </div>

      {card.clinicalRationale && (
        <p className="text-xs text-[var(--ink-secondary)]">{card.clinicalRationale}</p>
      )}

      {!validated.canApply ? (
        <div
          role="alert"
          className="rounded-lg border border-[var(--accent-rose-border)] bg-[var(--accent-rose-subtle)] p-2.5 text-xs text-[var(--status-danger)] flex items-start gap-2 font-medium"
        >
          <Icon name="error" size={16} className="shrink-0 mt-0.5" />
          <span>{validated.blockReason}</span>
        </div>
      ) : (
        <>
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-2.5 space-y-2 text-xs">
            {validated.patch.evolutionAppendText && (
              <div className="space-y-0.5">
                <p className="font-semibold text-[var(--ink-primary)] flex items-center gap-1.5">
                  <Icon name="clinical_notes" size={14} className="text-[var(--ink-clinical)]" />
                  <span>Evolução 24h (acréscimo)</span>
                </p>
                <p className="text-[var(--ink-secondary)] whitespace-pre-line">
                  {validated.patch.evolutionAppendText}
                </p>
              </div>
            )}

            {validated.patch.conductUpdateText && (
              <div className="space-y-0.5">
                <p className="font-semibold text-[var(--ink-primary)]">Conduta (CD)</p>
                <p className="text-[var(--ink-secondary)] whitespace-pre-line">
                  {validated.patch.conductUpdateText}
                </p>
              </div>
            )}

            {validated.patch.addPendingItems && validated.patch.addPendingItems.length > 0 && (
              <div className="space-y-0.5">
                <p className="font-semibold text-[var(--ink-primary)]">Pendências a adicionar</p>
                <ul className="list-disc pl-4 text-[var(--ink-secondary)] space-y-0.5">
                  {validated.patch.addPendingItems.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            {validated.patch.completePendingItems &&
              validated.patch.completePendingItems.length > 0 && (
                <div className="space-y-0.5">
                  <p className="font-semibold text-[var(--ink-primary)]">Pendências a concluir</p>
                  <ul className="list-disc pl-4 text-[var(--ink-secondary)] space-y-0.5">
                    {validated.patch.completePendingItems.map((item) => (
                      <li key={item} className="line-through">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
          </div>

          {originMismatch && (
            <div
              role="alert"
              className="rounded-lg border border-[var(--accent-rose-border)] bg-[var(--accent-rose-subtle)] p-2.5 text-xs text-[var(--status-danger)] font-medium"
            >
              Leito alterado desde a geração desta sugestão: aplicação bloqueada.
            </div>
          )}

          {validated.requiresBedBindingConfirmation && validated.targetBindingWarning && (
            <div className="rounded-lg border border-[var(--accent-amber-border)] bg-[var(--accent-amber-subtle)] p-2.5 text-xs text-[var(--ink-primary)] space-y-2">
              <p className="font-medium">{validated.targetBindingWarning}</p>
              <label className="min-h-[44px] flex items-center gap-2 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={bedBindingAck}
                  onChange={(e) => setBedBindingAck(e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent-clinical)]"
                />
                <span>Confirmo aplicar no Leito {validated.targetWardAndBed}</span>
              </label>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!canConfirmBedApply}
              onClick={handleApply}
              className={`flex-1 min-h-[44px] btn-tactile-primary rounded-xl px-3 py-2 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed ${AI_CARD_FOCUS_RING}`}
            >
              {applied ? (
                <Icon name="check_circle" size={16} />
              ) : (
                <Icon name="fact_check" size={16} />
              )}
              <span>{applied ? "Aplicado no Leito" : "Aplicar no Leito"}</span>
            </button>

            {applied && canUndoAiAction && (
              <button
                type="button"
                onClick={handleUndo}
                className={`min-h-[44px] chip-neutral rounded-xl px-3 py-2 text-xs font-semibold flex items-center justify-center gap-1.5 ${AI_CARD_FOCUS_RING}`}
              >
                <Icon name="undo" size={16} />
                <span>Desfazer</span>
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
};
