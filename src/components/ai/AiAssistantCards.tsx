import type React from "react";
import { useMemo, useState } from "react";
import type {
  A2uiCardPayload,
  CertificateReferralCardPayload,
  ExamOrderCardPayload,
  FreeDocumentA4CardPayload,
} from "../../../shared/contracts/ai";
import { AI_BRAND } from "../../config/aiBrand";
import {
  useClinicalSessionActions,
  useClinicalSessionState,
} from "../../contexts/ClinicalSessionContext";
import { useOptionalPatientsWorkspace } from "../../contexts/PatientsWorkspaceContext";
import { type AiCardOriginToken, isCardOriginMismatched } from "../../utils/ai/a2uiCardOrigin";
import {
  resolveCardGroundingLabel,
  validateCertificateOrReferralCard,
  validateExamOrderCard,
  validateFreeDocumentA4Card,
} from "../../utils/ai/a2uiClinicalValidator";
import { Icon } from "../Icon";
import { AiDocumentImportCard } from "./AiDocumentImportCard";
import {
  ClinicalScoreCardView,
  HospitalActionCardView,
  SusFormDraftCardView,
} from "./AiExtendedCards";
import { AiPrescriptionCard } from "./AiPrescriptionCard";

const ExamOrderCardView: React.FC<{
  card: ExamOrderCardPayload;
  originToken?: AiCardOriginToken;
}> = ({ card, originToken }) => {
  const { patient } = useClinicalSessionState();
  const actions = useClinicalSessionActions();
  const patientsWs = useOptionalPatientsWorkspace();
  const [applied, setApplied] = useState(false);
  const grounding = useMemo(() => resolveCardGroundingLabel(card), [card]);
  const originMismatch = isCardOriginMismatched(originToken, {
    encounterId: patientsWs?.activeEncounterId ?? null,
    revision: patientsWs?.encounterRevision ?? 0,
    patientId: patient.id || "",
  });

  const handleApply = () => {
    if (applied || originMismatch) {
      if (originMismatch) {
        actions.showToast("Paciente alterado: gere nova sugestão para o atendimento ativo.");
      }
      return;
    }
    const exams = validateExamOrderCard(card);
    actions.mergeExams(exams, card.clinicalIndication);
    setApplied(true);
    actions.showToast(`${exams.length} exame(s) adicionados ao pedido (${AI_BRAND.name}).`);
  };

  return (
    <div className="rounded-xl border border-[var(--border-medium)] bg-[var(--surface-card)] p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
          <Icon name="biotech" size={18} className="text-[var(--ink-clinical)]" />
          <span>Solicitação de Exames ({card.exams.length})</span>
        </div>
        <span
          className={`text-xs font-medium ${
            grounding.kind === "web_evidence"
              ? "rounded-full border border-[var(--accent-amber-border)] bg-[var(--accent-amber-subtle)] px-2 py-0.5 text-[var(--ink-warning)]"
              : "text-[var(--ink-muted)]"
          }`}
        >
          {grounding.label}
        </span>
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
      {originMismatch && (
        <div
          role="alert"
          className="rounded-lg border border-[var(--accent-rose-border)] bg-[var(--accent-rose-subtle)] p-2 text-xs text-[var(--status-danger)] font-medium"
        >
          Atendimento/paciente alterado: sugestão bloqueada para evitar aplicação cruzada.
        </div>
      )}
      <button
        type="button"
        disabled={applied || originMismatch}
        onClick={handleApply}
        className="w-full min-h-[44px] btn-tactile-primary rounded-xl px-3 py-2 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
      >
        {applied ? <Icon name="check_circle" size={16} /> : <Icon name="add" size={16} />}
        <span>{applied ? "Exames Adicionados" : "Adicionar aos Exames"}</span>
      </button>
    </div>
  );
};

const CertificateReferralCardView: React.FC<{
  card: CertificateReferralCardPayload;
  originToken?: AiCardOriginToken;
}> = ({ card, originToken }) => {
  const { patient } = useClinicalSessionState();
  const actions = useClinicalSessionActions();
  const patientsWs = useOptionalPatientsWorkspace();
  const validated = useMemo(
    () => validateCertificateOrReferralCard(card, patient),
    [card, patient],
  );
  const originMismatch = isCardOriginMismatched(originToken, {
    encounterId: patientsWs?.activeEncounterId ?? null,
    revision: patientsWs?.encounterRevision ?? 0,
    patientId: patient.id || "",
  });

  const handleApply = () => {
    if (originMismatch) {
      actions.showToast("Paciente alterado: ação bloqueada para evitar troca indevida.");
      return;
    }
    if (validated.kind === "certificate") {
      actions.setCertificate(validated.certificate);
      actions.selectTab("certificate");
      actions.showToast("Atestado aplicado sem CID-10 (Resolução CFM 2.381/2024).");
    } else {
      actions.setReferral(validated.referral);
      actions.selectTab("referral");
      actions.showToast("Encaminhamento aplicado na aba Encaminhamentos.");
    }
  };

  const safePreviewObservations =
    validated.kind === "certificate" ? validated.certificate.observations : "";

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
            Sigilo CFM 2.381/2024 (Sem CID)
          </span>
        )}
      </div>
      {card.kind === "certificate" ? (
        <div className="text-xs text-[var(--ink-secondary)] space-y-1">
          <p>
            <strong>Afastamento:</strong> {card.daysOff} dia(s) — {card.periodText}
          </p>
          {safePreviewObservations && (
            <p>
              <strong>Observações:</strong> {safePreviewObservations}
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
      {originMismatch && (
        <div
          role="alert"
          className="rounded-lg border border-[var(--accent-rose-border)] bg-[var(--accent-rose-subtle)] p-2 text-xs text-[var(--status-danger)] font-medium"
        >
          Atendimento/paciente alterado: ação bloqueada para evitar aplicação cruzada.
        </div>
      )}
      <button
        type="button"
        disabled={originMismatch}
        onClick={handleApply}
        className="w-full min-h-[44px] btn-tactile-primary rounded-xl px-3 py-2 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
      >
        <Icon name="fact_check" size={16} />
        <span>
          {card.kind === "certificate" ? "Aplicar no Atestado" : "Aplicar Encaminhamento"}
        </span>
      </button>
    </div>
  );
};

const FreeDocumentCardView: React.FC<{
  card: FreeDocumentA4CardPayload;
  originToken?: AiCardOriginToken;
}> = ({ card, originToken }) => {
  const { patient } = useClinicalSessionState();
  const actions = useClinicalSessionActions();
  const patientsWs = useOptionalPatientsWorkspace();
  const validated = useMemo(() => validateFreeDocumentA4Card(card), [card]);
  const isRevision = card.mode === "revise_current";
  const originMismatch = isCardOriginMismatched(originToken, {
    encounterId: patientsWs?.activeEncounterId ?? null,
    revision: patientsWs?.encounterRevision ?? 0,
    patientId: patient.id || "",
  });

  return (
    <div className="rounded-xl border border-[var(--border-medium)] bg-[var(--surface-card)] p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
          <Icon name="description" size={18} className="text-[var(--ink-clinical)]" />
          <span>{card.title}</span>
        </div>
        {isRevision && (
          <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-2 py-0.5 text-xs font-medium text-[var(--ink-secondary)]">
            Revisão do Editor A4
          </span>
        )}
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
          {originMismatch && (
            <div
              role="alert"
              className="rounded-lg border border-[var(--accent-rose-border)] bg-[var(--accent-rose-subtle)] p-2 text-xs text-[var(--status-danger)] font-medium"
            >
              Atendimento/paciente alterado: gere o documento no atendimento ativo.
            </div>
          )}
          <button
            type="button"
            disabled={originMismatch}
            onClick={() => {
              if (originMismatch) {
                actions.showToast("Paciente alterado: gere o documento no atendimento atual.");
                return;
              }
              actions.navigateToEditorWithHtml(validated.safeHtml, validated.title, "custom");
            }}
            className="w-full min-h-[44px] btn-tactile-primary rounded-xl px-3 py-2 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
          >
            <Icon name="edit_document" size={16} />
            <span>{isRevision ? "Aplicar Revisão no Editor A4" : "Abrir no Editor A4"}</span>
          </button>
        </>
      )}
    </div>
  );
};

export const AiAssistantCardRenderer: React.FC<{
  card: A2uiCardPayload;
  patientOverride?: import("../../types").Patient;
  originToken?: AiCardOriginToken;
}> = ({ card, patientOverride, originToken }) => {
  const { patient: sessionPatient, activeHospitalBed } = useClinicalSessionState();
  const patientsWs = useOptionalPatientsWorkspace();
  const [fallbackOrigin] = useState<AiCardOriginToken>(() => ({
    encounterId: patientsWs?.activeEncounterId ?? null,
    revision: patientsWs?.encounterRevision ?? 0,
    patientId: patientOverride?.id ?? sessionPatient.id ?? "",
    ...(patientOverride
      ? { bedId: patientOverride.id }
      : activeHospitalBed && card.cardType === "hospital_action"
        ? { bedId: activeHospitalBed.id }
        : {}),
  }));
  const resolvedOrigin = originToken ?? fallbackOrigin;

  if (card.cardType === "prescription_draft") {
    return (
      <AiPrescriptionCard
        card={card}
        patientOverride={patientOverride}
        originToken={resolvedOrigin}
      />
    );
  }
  if (card.cardType === "exam_order") {
    return <ExamOrderCardView card={card} originToken={resolvedOrigin} />;
  }
  if (card.cardType === "certificate_or_referral") {
    return <CertificateReferralCardView card={card} originToken={resolvedOrigin} />;
  }
  if (card.cardType === "free_document_a4") {
    return <FreeDocumentCardView card={card} originToken={resolvedOrigin} />;
  }
  if (card.cardType === "document_import") {
    return (
      <AiDocumentImportCard
        card={card}
        originToken={resolvedOrigin}
        inHospitalScope={Boolean(patientOverride)}
      />
    );
  }
  if (card.cardType === "sus_form_draft") {
    return <SusFormDraftCardView card={card} originToken={resolvedOrigin} />;
  }
  if (card.cardType === "hospital_action") {
    return <HospitalActionCardView card={card} originToken={resolvedOrigin} />;
  }
  if (card.cardType === "clinical_score") {
    return <ClinicalScoreCardView card={card} />;
  }
  return null;
};
