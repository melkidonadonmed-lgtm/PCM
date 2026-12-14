import type React from "react";
import { useMemo, useState } from "react";
import type { DocumentImportCardPayload } from "../../../shared/contracts/ai";
import { AI_BRAND } from "../../config/aiBrand";
import {
  useClinicalSessionActions,
  useClinicalSessionState,
} from "../../contexts/ClinicalSessionContext";
import {
  buildReportedResultsHtml,
  classifyImportedExams,
  formatReportedResultsText,
  mergeImportedPatient,
  mergePatientAllergiesAppendOnly,
  validateExamOrderCard,
  validatePrescriptionDraftCard,
} from "../../utils/ai/a2uiClinicalValidator";
import { Icon } from "../Icon";
import {
  AI_CARD_FOCUS_RING,
  AiAllergyConflictAlert,
  AiMissingWeightAlert,
  AiSanitaryRegimeBadges,
  AiUnmappedPediatricAckCheckbox,
  AiUnmappedPediatricInput,
  AiVerifiedExcerptsSection,
} from "./AiPrescriptionSafetyBanners";

export const AiDocumentImportCard: React.FC<{ card: DocumentImportCardPayload }> = ({ card }) => {
  const { patient, referral } = useClinicalSessionState();
  const actions = useClinicalSessionActions();

  const hasPatientData = Boolean(card.extractedPatient);
  const extractedMeds = card.extractedMedications ?? [];
  const classifiedExams = useMemo(
    () => classifyImportedExams(card.extractedExams),
    [card.extractedExams],
  );

  const [applyPatient, setApplyPatient] = useState(hasPatientData);
  const [applyMeds, setApplyMeds] = useState(extractedMeds.length > 0);
  const [applyOrderableExams, setApplyOrderableExams] = useState(
    classifiedExams.orderableExams.length > 0,
  );
  const [applyReportedResults, setApplyReportedResults] = useState(
    classifiedExams.reportedResults.length > 0,
  );
  const [reportedTarget, setReportedTarget] = useState<"referral" | "editor_a4">("referral");
  const [manualDoses, setManualDoses] = useState<Record<number, string>>({});
  const [medsAllergyAck, setMedsAllergyAck] = useState(false);
  const [medsUnmappedAck, setMedsUnmappedAck] = useState(false);
  const [numericAck, setNumericAck] = useState(false);
  const [applied, setApplied] = useState(false);

  const hasCriticalNumeric = useMemo(
    () => card.verifiedExcerpts.some((e) => e.isCriticalNumeric),
    [card.verifiedExcerpts],
  );
  const allergyMerge = useMemo(
    () => mergePatientAllergiesAppendOnly(patient.allergies ?? [], card.extractedPatient),
    [patient.allergies, card.extractedPatient],
  );
  const effectivePatient = useMemo(
    () => ({ ...patient, allergies: allergyMerge.mergedAllergies }),
    [patient, allergyMerge.mergedAllergies],
  );
  const medsValidation = useMemo(
    () =>
      extractedMeds.length > 0
        ? validatePrescriptionDraftCard(
            { cardType: "prescription_draft", mode: "append", items: extractedMeds },
            effectivePatient,
            manualDoses,
          )
        : null,
    [extractedMeds, effectivePatient, manualDoses],
  );

  const hasAnySelected =
    (hasPatientData && applyPatient) ||
    (extractedMeds.length > 0 && applyMeds) ||
    (classifiedExams.orderableExams.length > 0 && applyOrderableExams) ||
    (classifiedExams.reportedResults.length > 0 && applyReportedResults);

  const medsReady =
    !applyMeds ||
    !medsValidation ||
    (medsValidation.canApply &&
      (!medsValidation.requiresHitlAllergyAck || medsAllergyAck) &&
      (!medsValidation.hasUnmappedPediatricItems || medsUnmappedAck));

  const canApplyImport =
    !applied &&
    card.verifiedExcerpts.length > 0 &&
    hasAnySelected &&
    (!hasCriticalNumeric || numericAck) &&
    medsReady;

  const handleApply = () => {
    if (!canApplyImport) return;
    if (hasPatientData && applyPatient && card.extractedPatient) {
      actions.setPatient(
        mergeImportedPatient(patient, card.extractedPatient, allergyMerge.mergedAllergies),
      );
    }
    if (medsValidation && applyMeds) {
      actions.addPrescriptionItems(medsValidation.items, AI_BRAND.name);
    }
    if (classifiedExams.orderableExams.length > 0 && applyOrderableExams) {
      const orderItems = validateExamOrderCard({
        cardType: "exam_order",
        exams: classifiedExams.orderableExams.map((ex) => ({
          name: ex.name,
          category: ex.category || "Laboratorial",
          urgency: "routine",
        })),
        clinicalIndication: card.extractedSummary || card.sourceLabel,
      });
      actions.mergeExams(orderItems, card.extractedSummary || card.sourceLabel);
    }
    if (classifiedExams.reportedResults.length > 0 && applyReportedResults) {
      if (reportedTarget === "referral") {
        const formatted = formatReportedResultsText(classifiedExams.reportedResults);
        const existing = referral.relevantExams?.trim() ?? "";
        actions.setReferral({
          ...referral,
          relevantExams: existing ? `${existing}\n${formatted}` : formatted,
        });
      } else {
        const html = buildReportedResultsHtml(
          card.sourceLabel,
          classifiedExams.reportedResults,
          card.extractedSummary,
        );
        actions.navigateToEditorWithHtml(html, `Resumo de Exames — ${card.sourceLabel}`, "custom");
      }
    }
    setApplied(true);
    actions.showToast("Importação verificada aplicada ao prontuário.");
  };

  return (
    <div className="rounded-xl border border-[var(--border-medium)] bg-[var(--surface-card)] p-3.5 space-y-2.5">
      <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
        <Icon name="fact_check" size={18} className="text-[var(--ink-clinical)]" />
        <span>Importação Verificada — {card.sourceLabel}</span>
      </div>

      {allergyMerge.allergyConflictWithExisting && (
        <div
          role="alert"
          className="rounded-lg border border-[var(--accent-amber-border)] bg-[var(--accent-amber-subtle)] p-2 text-xs text-[var(--ink-primary)]"
        >
          <strong>Conflito de Alergias (Append-Only):</strong> o documento cita &ldquo;Nega
          alergias&rdquo;, mas alergias prévias no prontuário foram preservadas.
        </div>
      )}

      {hasPatientData && (
        <label className="min-h-[44px] flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-2.5 text-xs font-semibold text-[var(--ink-primary)] cursor-pointer">
          <input
            type="checkbox"
            checked={applyPatient}
            onChange={(e) => setApplyPatient(e.target.checked)}
            className="h-4 w-4 accent-[var(--accent-clinical)]"
          />
          <Icon name="person" size={14} className="text-[var(--ink-clinical)]" />
          <span>Dados do Paciente (Alergias Append-Only)</span>
        </label>
      )}

      {medsValidation && (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-2.5 space-y-2 text-xs">
          <label className="min-h-[44px] flex items-center gap-2 font-semibold text-[var(--ink-primary)] cursor-pointer">
            <input
              type="checkbox"
              checked={applyMeds}
              onChange={(e) => setApplyMeds(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent-clinical)]"
            />
            <Icon name="medication" size={14} className="text-[var(--ink-clinical)]" />
            <span>Medicamentos Extraídos ({medsValidation.entries.length})</span>
          </label>
          {applyMeds && (
            <div className="space-y-2">
              <AiSanitaryRegimeBadges
                hasControleEspecial={medsValidation.hasControleEspecial}
                hasAntimicrobiano={medsValidation.hasAntimicrobiano}
              />
              <AiMissingWeightAlert
                show={medsValidation.missingWeightBlock}
                message={medsValidation.missingWeightMessage}
              />
              <AiAllergyConflictAlert
                conflicts={medsValidation.allergyConflicts}
                acknowledged={medsAllergyAck}
                onAcknowledgeChange={setMedsAllergyAck}
              />
              {medsValidation.entries.map((entry, idx) =>
                entry.unmappedPediatricItem ? (
                  <AiUnmappedPediatricInput
                    key={`${entry.draft.name}:${entry.draft.presentation}:${entry.draft.frequencyText}`}
                    itemName={entry.item.name}
                    value={manualDoses[idx] ?? ""}
                    onChange={(val) => setManualDoses((p) => ({ ...p, [idx]: val }))}
                  />
                ) : null,
              )}
              <AiUnmappedPediatricAckCheckbox
                show={medsValidation.hasUnmappedPediatricItems}
                checked={medsUnmappedAck}
                onChange={setMedsUnmappedAck}
              />
            </div>
          )}
        </div>
      )}

      {classifiedExams.orderableExams.length > 0 && (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-2.5 text-xs space-y-1.5">
          <label className="min-h-[44px] flex items-center gap-2 font-semibold text-[var(--ink-primary)] cursor-pointer">
            <input
              type="checkbox"
              checked={applyOrderableExams}
              onChange={(e) => setApplyOrderableExams(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent-clinical)]"
            />
            <Icon name="biotech" size={14} className="text-[var(--ink-clinical)]" />
            <span>Pedidos de Exames ({classifiedExams.orderableExams.length})</span>
          </label>
          <p className="text-[var(--ink-secondary)]">
            {classifiedExams.orderableExams.map((e) => e.name).join(", ")}
          </p>
        </div>
      )}

      {classifiedExams.reportedResults.length > 0 && (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-2.5 text-xs space-y-2">
          <label className="min-h-[44px] flex items-center gap-2 font-semibold text-[var(--ink-primary)] cursor-pointer">
            <input
              type="checkbox"
              checked={applyReportedResults}
              onChange={(e) => setApplyReportedResults(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent-clinical)]"
            />
            <Icon name="description" size={14} className="text-[var(--ink-clinical)]" />
            <span>Resultados Laudados ({classifiedExams.reportedResults.length})</span>
          </label>
          <ul className="space-y-1 text-[var(--ink-secondary)]">
            {classifiedExams.reportedResults.map((ex) => (
              <li key={`${ex.name}:${ex.resultSummary}`}>
                <strong>{ex.name}:</strong> {ex.resultSummary}
              </li>
            ))}
          </ul>
          {applyReportedResults && (
            <div className="grid grid-cols-2 gap-1.5">
              {(["referral", "editor_a4"] as const).map((target) => (
                <button
                  key={target}
                  type="button"
                  aria-pressed={reportedTarget === target}
                  onClick={() => setReportedTarget(target)}
                  className={`min-h-[44px] rounded-lg border px-2 text-[11px] font-semibold ${AI_CARD_FOCUS_RING} ${
                    reportedTarget === target
                      ? "border-[var(--accent-emerald-border)] bg-[var(--accent-emerald-subtle)] text-[var(--ink-clinical)]"
                      : "border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)]"
                  }`}
                >
                  {target === "referral" ? "Anexar ao Encaminhamento" : "Abrir no Editor A4"}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <AiVerifiedExcerptsSection
        excerpts={card.verifiedExcerpts}
        hasCriticalNumeric={hasCriticalNumeric}
        numericAck={numericAck}
        onNumericAckChange={setNumericAck}
      />

      <button
        type="button"
        disabled={!canApplyImport}
        onClick={handleApply}
        className={`w-full min-h-[44px] btn-tactile-primary rounded-xl px-3 py-2 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed ${AI_CARD_FOCUS_RING}`}
      >
        <Icon name="check_circle" size={16} />
        <span>{applied ? "Importação Aplicada" : "Aplicar Selecionados ao Prontuário"}</span>
      </button>
    </div>
  );
};
