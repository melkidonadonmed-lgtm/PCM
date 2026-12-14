import type React from "react";
import { useMemo, useState } from "react";
import type {
  A2uiCardPayload,
  CertificateReferralCardPayload,
  DocumentImportCardPayload,
  ExamOrderCardPayload,
  FreeDocumentA4CardPayload,
  PrescriptionDraftCardPayload,
} from "../../../shared/contracts/ai";
import { AI_BRAND } from "../../config/aiBrand";
import {
  useClinicalSessionActions,
  useClinicalSessionState,
} from "../../contexts/ClinicalSessionContext";
import {
  mergePatientAllergiesAppendOnly,
  resolveCardGroundingLabel,
  validateCertificateOrReferralCard,
  validateExamOrderCard,
  validateFreeDocumentA4Card,
  validatePrescriptionDraftCard,
} from "../../utils/ai/a2uiClinicalValidator";
import { Icon } from "../Icon";

const PrescriptionCardView: React.FC<{ card: PrescriptionDraftCardPayload }> = ({ card }) => {
  const { patient } = useClinicalSessionState();
  const actions = useClinicalSessionActions();
  const [manualDoses, setManualDoses] = useState<Record<number, string>>({});
  const [allergyAck, setAllergyAck] = useState(false);
  const [unmappedAck, setUnmappedAck] = useState(false);
  const [applied, setApplied] = useState(false);

  const validation = useMemo(
    () => validatePrescriptionDraftCard(card, patient, manualDoses),
    [card, patient, manualDoses],
  );
  const grounding = useMemo(() => resolveCardGroundingLabel(card), [card]);

  const canConfirmApply =
    !applied &&
    validation.canApply &&
    (!validation.requiresHitlAllergyAck || allergyAck) &&
    (!validation.hasUnmappedPediatricItems || unmappedAck);

  const handleApply = () => {
    if (!canConfirmApply) return;
    actions.addPrescriptionItems(validation.items, AI_BRAND.name);
    setApplied(true);
    actions.showToast(`${validation.items.length} item(ns) aplicados à receita.`);
  };

  return (
    <div className="rounded-xl border border-[var(--border-medium)] bg-[var(--surface-card)] p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
          <Icon name="prescriptions" size={18} className="text-[var(--ink-clinical)]" />
          <span>Rascunho de Prescrição</span>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium border ${
            grounding.kind === "curated_protocol"
              ? "bg-[var(--accent-emerald-subtle)] border-[var(--accent-emerald-border)] text-[var(--ink-clinical)]"
              : "bg-[var(--surface-sunken)] border-[var(--border-subtle)] text-[var(--ink-secondary)]"
          }`}
        >
          {grounding.kind === "curated_protocol" ? (
            <Icon name="verified_user" size={14} />
          ) : (
            <Icon name="auto_awesome" size={14} />
          )}
          {grounding.label}
        </span>
      </div>

      {(validation.hasControleEspecial || validation.hasAntimicrobiano) && (
        <div className="flex flex-wrap gap-1.5">
          {validation.hasControleEspecial && (
            <span className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium bg-[var(--accent-amber-subtle)] border border-[var(--accent-amber-border)] text-[var(--ink-primary)]">
              <Icon name="lock" size={14} />
              Controle Especial (Portaria 344/98 • 2 vias)
            </span>
          )}
          {validation.hasAntimicrobiano && (
            <span className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium bg-[var(--accent-emerald-subtle)] border border-[var(--accent-emerald-border)] text-[var(--ink-clinical)]">
              <Icon name="shield" size={14} />
              Antimicrobiano (RDC 471/2021 • 2 vias)
            </span>
          )}
        </div>
      )}

      {validation.missingWeightBlock && (
        <div
          role="alert"
          className="rounded-lg border border-[var(--accent-rose-border)] bg-[var(--accent-rose-subtle)] p-2.5 text-xs text-[var(--status-danger)] flex items-start gap-2"
        >
          <Icon name="scale" size={16} className="shrink-0 mt-0.5" />
          <span className="font-semibold">{validation.missingWeightMessage}</span>
        </div>
      )}

      {validation.allergyConflicts.length > 0 && (
        <div
          role="alert"
          className="rounded-lg border border-[var(--accent-rose-border)] bg-[var(--accent-rose-subtle)] p-2.5 text-xs text-[var(--status-danger)] space-y-1.5"
        >
          <div className="flex items-center gap-1.5 font-bold">
            <Icon name="error" size={16} />
            <span>Alerta Crítico de Alergia / Reatividade Cruzada</span>
          </div>
          <ul className="list-disc pl-4 space-y-0.5 text-[var(--ink-primary)]">
            {validation.allergyConflicts.map((c) => (
              <li key={`${c.medicationName}:${c.matchedAllergy}:${c.severity}`}>
                <strong>{c.medicationName}:</strong> {c.reason}
              </li>
            ))}
          </ul>
          <label className="min-h-[44px] flex items-center gap-2 pt-1 font-semibold text-[var(--ink-primary)] cursor-pointer">
            <input
              type="checkbox"
              checked={allergyAck}
              onChange={(e) => setAllergyAck(e.target.checked)}
              className="h-4 w-4 accent-[var(--status-danger)]"
            />
            <span>
              Confirmo ciência do risco alergênico e desejo aplicar sob responsabilidade clínica.
            </span>
          </label>
        </div>
      )}

      <ul className="space-y-2">
        {validation.entries.map((entry, idx) => (
          <li
            key={entry.item.id}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-2.5 text-xs space-y-1"
          >
            <div className="flex items-center justify-between gap-2 font-semibold text-[var(--ink-primary)]">
              <span>{entry.item.name}</span>
              <span className="text-[var(--ink-muted)]">{entry.item.route}</span>
            </div>
            <p className="text-[var(--ink-secondary)]">
              {entry.item.doseCalculatedText || "Dose não preenchida"} — {entry.item.instructions}
            </p>
            {entry.unmappedPediatricItem && (
              <div className="mt-1.5 rounded border border-[var(--accent-amber-border)] bg-[var(--accent-amber-subtle)] p-2 space-y-1.5">
                <p className="font-semibold text-[var(--ink-primary)] flex items-center gap-1">
                  <Icon name="warning" size={14} />
                  Fármaco fora do catálogo pediátrico curado — dose não calculada pelo motor
                  PresCMed
                </p>
                <input
                  type="text"
                  value={manualDoses[idx] ?? ""}
                  onChange={(e) => setManualDoses((prev) => ({ ...prev, [idx]: e.target.value }))}
                  placeholder="Ex.: 5 mL VO 12/12h — dose manual conferida"
                  aria-label={`Dose manual conferida para ${entry.item.name}`}
                  className="w-full min-h-[44px] rounded-lg border border-[var(--border-control)] bg-[var(--surface-card)] px-2.5 text-xs text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
                />
              </div>
            )}
          </li>
        ))}
      </ul>

      {validation.hasUnmappedPediatricItems && (
        <label className="min-h-[44px] flex items-center gap-2 text-xs font-medium text-[var(--ink-primary)] cursor-pointer">
          <input
            type="checkbox"
            checked={unmappedAck}
            onChange={(e) => setUnmappedAck(e.target.checked)}
            className="h-4 w-4 accent-[var(--accent-clinical)]"
          />
          <span>Confirmo que conferi manualmente todas as doses pediátricas fora do catálogo.</span>
        </label>
      )}

      <button
        type="button"
        disabled={!canConfirmApply}
        onClick={handleApply}
        className="w-full min-h-[44px] btn-tactile-primary rounded-xl px-3 py-2 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
      >
        {applied ? <Icon name="check_circle" size={16} /> : <Icon name="add" size={16} />}
        <span>{applied ? "Aplicado na Receita" : "Aplicar na Receita"}</span>
      </button>
    </div>
  );
};

const ExamOrderCardView: React.FC<{ card: ExamOrderCardPayload }> = ({ card }) => {
  const actions = useClinicalSessionActions();
  const [applied, setApplied] = useState(false);
  const grounding = useMemo(() => resolveCardGroundingLabel(card), [card]);

  const handleApply = () => {
    if (applied) return;
    const exams = validateExamOrderCard(card);
    actions.mergeExams(exams, card.clinicalIndication);
    setApplied(true);
    actions.showToast(`${exams.length} exame(s) adicionados ao pedido.`);
  };

  return (
    <div className="rounded-xl border border-[var(--border-medium)] bg-[var(--surface-card)] p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
          <Icon name="biotech" size={18} className="text-[var(--ink-clinical)]" />
          <span>Solicitação de Exames ({card.exams.length})</span>
        </div>
        <span className="text-xs font-medium text-[var(--ink-muted)]">{grounding.label}</span>
      </div>
      <p className="text-xs text-[var(--ink-secondary)]">
        <strong>Indicação:</strong> {card.clinicalIndication}
      </p>
      <ul className="flex flex-wrap gap-1.5">
        {card.exams.map((ex) => (
          <li
            key={`${ex.name}:${ex.category}:${ex.urgency}`}
            className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-2 py-1 text-xs text-[var(--ink-primary)]"
          >
            {ex.name}
            {ex.urgency === "urgent" ? " (Urgente)" : ""}
          </li>
        ))}
      </ul>
      <button
        type="button"
        disabled={applied}
        onClick={handleApply}
        className="w-full min-h-[44px] btn-tactile-primary rounded-xl px-3 py-2 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
      >
        {applied ? <Icon name="check_circle" size={16} /> : <Icon name="add" size={16} />}
        <span>{applied ? "Exames Adicionados" : "Adicionar aos Exames"}</span>
      </button>
    </div>
  );
};

const CertificateReferralCardView: React.FC<{ card: CertificateReferralCardPayload }> = ({
  card,
}) => {
  const { patient } = useClinicalSessionState();
  const actions = useClinicalSessionActions();

  const handleApply = () => {
    const validated = validateCertificateOrReferralCard(card, patient);
    if (validated.kind === "certificate") {
      actions.setCertificate(validated.certificate);
      actions.selectTab("certificate");
      actions.showToast("Atestado aplicado sem CID-10 (CFM 1.658/2002).");
    } else {
      actions.setReferral(validated.referral);
      actions.selectTab("referral");
      actions.showToast("Encaminhamento aplicado na aba Encaminhamentos.");
    }
  };

  return (
    <div className="rounded-xl border border-[var(--border-medium)] bg-[var(--surface-card)] p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
          <Icon name="workspace_premium" size={18} className="text-[var(--ink-clinical)]" />
          <span>
            {card.kind === "certificate" ? "Rascunho de Atestado" : "Guia de Encaminhamento"}
          </span>
        </div>
        {card.kind === "certificate" && (
          <span className="rounded-md border border-[var(--accent-emerald-border)] bg-[var(--accent-emerald-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--ink-clinical)]">
            Sigilo CFM 1.658/2002 (Sem CID)
          </span>
        )}
      </div>
      {card.kind === "certificate" ? (
        <div className="text-xs text-[var(--ink-secondary)] space-y-1">
          <p>
            <strong>Afastamento:</strong> {card.daysOff} dia(s) — {card.periodText}
          </p>
          {card.observations && (
            <p>
              <strong>Observações:</strong> {card.observations}
            </p>
          )}
        </div>
      ) : (
        <div className="text-xs text-[var(--ink-secondary)] space-y-1">
          <p>
            <strong>Especialidade:</strong> {card.destinationSpecialty} ({card.priority})
          </p>
          <p>
            <strong>Motivo:</strong> {card.reason}
          </p>
        </div>
      )}
      <button
        type="button"
        onClick={handleApply}
        className="w-full min-h-[44px] btn-tactile-primary rounded-xl px-3 py-2 text-xs font-semibold flex items-center justify-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
      >
        <Icon name="fact_check" size={16} />
        <span>
          {card.kind === "certificate" ? "Aplicar no Atestado" : "Aplicar Encaminhamento"}
        </span>
      </button>
    </div>
  );
};

const FreeDocumentCardView: React.FC<{ card: FreeDocumentA4CardPayload }> = ({ card }) => {
  const actions = useClinicalSessionActions();
  const validated = useMemo(() => validateFreeDocumentA4Card(card), [card]);

  return (
    <div className="rounded-xl border border-[var(--border-medium)] bg-[var(--surface-card)] p-3.5 space-y-2.5">
      <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
        <Icon name="description" size={18} className="text-[var(--ink-clinical)]" />
        <span>{card.title}</span>
      </div>

      {validated.blockedAsPrescription ? (
        <div
          role="alert"
          className="rounded-lg border border-[var(--accent-rose-border)] bg-[var(--accent-rose-subtle)] p-2.5 text-xs text-[var(--status-danger)] font-medium"
        >
          {validated.blockReason}
        </div>
      ) : (
        <>
          <div className="text-xs text-[var(--ink-secondary)] space-y-1">
            {card.sections.slice(0, 2).map((sec) => (
              <p
                key={`${sec.heading ?? "sec"}:${sec.paragraphs[0]?.slice(0, 32) ?? ""}`}
                className="line-clamp-2"
              >
                {sec.heading ? <strong>{sec.heading}: </strong> : null}
                {sec.paragraphs[0]}
              </p>
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              actions.navigateToEditorWithHtml(validated.safeHtml, validated.title, "custom")
            }
            className="w-full min-h-[44px] btn-tactile-primary rounded-xl px-3 py-2 text-xs font-semibold flex items-center justify-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
          >
            <Icon name="edit_document" size={16} />
            <span>Abrir no Editor A4</span>
          </button>
        </>
      )}
    </div>
  );
};

const DocumentImportCardView: React.FC<{ card: DocumentImportCardPayload }> = ({ card }) => {
  const { patient } = useClinicalSessionState();
  const actions = useClinicalSessionActions();
  const [numericAck, setNumericAck] = useState(false);

  const hasCriticalNumeric = useMemo(
    () => card.verifiedExcerpts.some((e) => e.isCriticalNumeric),
    [card.verifiedExcerpts],
  );

  const allergyMerge = useMemo(
    () => mergePatientAllergiesAppendOnly(patient.allergies ?? [], card.extractedPatient),
    [patient.allergies, card.extractedPatient],
  );

  const canApplyImport = card.verifiedExcerpts.length > 0 && (!hasCriticalNumeric || numericAck);

  const handleApply = () => {
    if (!canApplyImport) return;
    const ext = card.extractedPatient;
    actions.setPatient({
      ...patient,
      ...(ext?.name ? { name: ext.name } : {}),
      ...(ext?.birthDate ? { birthDate: ext.birthDate } : {}),
      ...(ext?.ageText ? { ageText: ext.ageText } : {}),
      ...(ext?.weightKg !== undefined ? { weightKg: ext.weightKg } : {}),
      ...(ext?.sex ? { sex: ext.sex } : {}),
      ...(ext?.documentNumber ? { documentNumber: ext.documentNumber } : {}),
      ...(ext?.cns ? { cns: ext.cns } : {}),
      ...(ext?.phone ? { phone: ext.phone } : {}),
      allergies: allergyMerge.mergedAllergies,
    });
    actions.showToast("Dados verificados aplicados ao paciente (alergias Append-Only).");
  };

  return (
    <div className="rounded-xl border border-[var(--border-medium)] bg-[var(--surface-card)] p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
          <Icon name="fact_check" size={18} className="text-[var(--ink-clinical)]" />
          <span>Importação Verificada — {card.sourceLabel}</span>
        </div>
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

      {card.verifiedExcerpts.length > 0 ? (
        <ul className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
          {card.verifiedExcerpts.map((ex) => (
            <li
              key={`${ex.field}:${ex.value}:${ex.sourceQuote.slice(0, 24)}`}
              className={`rounded-lg border p-2 text-xs ${
                ex.isCriticalNumeric
                  ? "border-[var(--accent-amber-border)] bg-[var(--accent-amber-subtle)]"
                  : "border-[var(--border-subtle)] bg-[var(--surface-canvas)]"
              }`}
            >
              <div className="flex items-center justify-between gap-2 font-semibold text-[var(--ink-primary)]">
                <span>{ex.value}</span>
                {ex.isCriticalNumeric && (
                  <span className="text-[11px] font-bold text-[var(--ink-warning)]">
                    Conferir decimal
                  </span>
                )}
              </div>
              <p className="text-[var(--ink-muted)] italic">&ldquo;{ex.sourceQuote}&rdquo;</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-[var(--ink-muted)]">
          Nenhum campo com citação literal verificável foi encontrado.
        </p>
      )}

      {hasCriticalNumeric && (
        <label className="min-h-[44px] flex items-center gap-2 text-xs font-medium text-[var(--ink-primary)] cursor-pointer">
          <input
            type="checkbox"
            checked={numericAck}
            onChange={(e) => setNumericAck(e.target.checked)}
            className="h-4 w-4 accent-[var(--accent-amber)]"
          />
          <span>
            Conferi os valores numéricos e decimais críticos acima com o documento original.
          </span>
        </label>
      )}

      <button
        type="button"
        disabled={!canApplyImport}
        onClick={handleApply}
        className="w-full min-h-[44px] btn-tactile-primary rounded-xl px-3 py-2 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
      >
        <Icon name="check_circle" size={16} />
        <span>Aplicar ao Prontuário</span>
      </button>
    </div>
  );
};

export const AiAssistantCardRenderer: React.FC<{ card: A2uiCardPayload }> = ({ card }) => {
  if (card.cardType === "prescription_draft") {
    return <PrescriptionCardView card={card} />;
  }
  if (card.cardType === "exam_order") {
    return <ExamOrderCardView card={card} />;
  }
  if (card.cardType === "certificate_or_referral") {
    return <CertificateReferralCardView card={card} />;
  }
  if (card.cardType === "free_document_a4") {
    return <FreeDocumentCardView card={card} />;
  }
  if (card.cardType === "document_import") {
    return <DocumentImportCardView card={card} />;
  }
  return null;
};
