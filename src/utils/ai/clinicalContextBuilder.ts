import type {
  AiActiveDocumentSummary,
  AiActiveHospitalBedContext,
  AiActivePrescriptionItemSummary,
  AiClinicalContextSummary,
  AiSelectedExamSummary,
} from "../../../shared/contracts/ai";
import type { ActiveEditorSnapshot } from "../../contexts/ClinicalSessionContext";
import type { HospitalBedPatientRecord } from "../../core/domain/clinicalEntities";
import type {
  ActiveTab,
  ExamItem,
  MedicalCertificate,
  MedicalReferral,
  Patient,
  PrescriptionItem,
} from "../../types";
import { createPiiRedactionSession, type PiiRedactionSession } from "./piiRedactor";

export interface BuildAnonymousClinicalContextInput {
  activeTab: ActiveTab;
  patient: Patient;
  prescriptionItems: readonly PrescriptionItem[];
  selectedExams: readonly ExamItem[];
  examIndication?: string;
  certificate?: MedicalCertificate | null;
  referral?: MedicalReferral | null;
  activeHospitalBed?: HospitalBedPatientRecord | null;
  editorSnapshot?: ActiveEditorSnapshot | null;
  piiSession?: PiiRedactionSession | null;
}

const MAX_RX_ITEMS = 25;
const MAX_EXAMS = 30;
const MAX_ALLERGIES = 20;

function truncate(text: string, maxLen: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxLen) return trimmed;
  return trimmed.slice(0, maxLen).trimEnd();
}

function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function scrubLiteralSecret(text: string, value: string | undefined, placeholder: string): string {
  const trimmed = value?.trim();
  if (!trimmed || trimmed.length < 4) return text;
  const pattern = new RegExp(escapeRegExp(trimmed), "gi");
  let next = text.replace(pattern, placeholder);
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length >= 6 && digits !== trimmed) {
    next = next.replace(new RegExp(escapeRegExp(digits), "g"), placeholder);
  }
  return next;
}

function createTextRedactor(
  session: PiiRedactionSession,
  patient?: Partial<Patient> | null,
  bed?: HospitalBedPatientRecord | null,
): (raw: string | undefined, maxLen: number) => string {
  const bedAsPatient: Partial<Patient> | null = bed
    ? {
        name: bed.patientNameOrInitials,
        documentNumber: bed.medicalRecordNumber,
      }
    : null;

  return (raw: string | undefined, maxLen: number): string => {
    if (!raw?.trim()) return "";
    let clean = session.redact(raw, { enabled: true, patient }).redactedText;
    if (bedAsPatient) {
      clean = session.redact(clean, { enabled: true, patient: bedAsPatient }).redactedText;
    }
    clean = scrubLiteralSecret(clean, patient?.cns, "[CNS]");
    clean = scrubLiteralSecret(clean, patient?.phone, "[TELEFONE]");
    clean = scrubLiteralSecret(clean, patient?.documentNumber, "[DOC]");
    clean = scrubLiteralSecret(clean, bed?.cns, "[CNS]");
    clean = scrubLiteralSecret(clean, bed?.medicalRecordNumber, "[PRONTUARIO]");
    return truncate(clean, maxLen);
  };
}

function computeStayDaysFromBrDate(
  dihDateBr: string | undefined,
  now = new Date(),
): number | undefined {
  if (!dihDateBr) return undefined;
  const match = dihDateBr.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return undefined;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const start = new Date(year, month - 1, day);
  if (start.getFullYear() !== year || start.getMonth() !== month - 1 || start.getDate() !== day) {
    return undefined;
  }
  const todayLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.floor((todayLocal.getTime() - start.getTime()) / 86_400_000);
  if (diffDays < 0) return 0;
  return Math.min(3650, diffDays);
}

/**
 * Monta o resumo anônimo (Zero-PII/PHI) de um leito hospitalar para envio seguro ao BFF Gemini.
 * Nunca inclui `patientNameOrInitials`, `medicalRecordNumber` ou `cns`, e passa todos os campos
 * livres pelo `piiRedactor`.
 */
export function buildAnonymousHospitalBedContext(
  bed: HospitalBedPatientRecord,
  piiSession?: PiiRedactionSession | null,
  patient?: Partial<Patient> | null,
): AiActiveHospitalBedContext {
  const ownsSession = !piiSession;
  const session = piiSession ?? createPiiRedactionSession();
  try {
    const redact = createTextRedactor(session, patient, bed);

    const wardAndBed = truncate(bed.wardAndBed || "Leito", 120);
    const stayDays = computeStayDaysFromBrDate(bed.dihDateBr);
    const allergiesText = redact(bed.allergiesText, 300) || undefined;

    const diagnosticHypotheses: string[] = [];
    for (const hd of bed.diagnosticHypotheses ?? []) {
      const mainLabel = `${hd.codeNumber} - ${hd.diseaseAndDate}${hd.cid10 ? ` (${hd.cid10})` : ""}`;
      const cleanMain = redact(mainLabel, 200);
      if (cleanMain) diagnosticHypotheses.push(cleanMain);
      for (const sub of hd.subItems ?? []) {
        const cleanSub = redact(`${sub.codeNumber} - ${sub.diseaseAndDate}`, 200);
        if (cleanSub) diagnosticHypotheses.push(cleanSub);
      }
    }

    const sortedLabs = [...(bed.labPanels ?? [])].sort((a, b) =>
      a.dateIso.localeCompare(b.dateIso),
    );
    const latestLabDeltas = sortedLabs
      .slice(-5)
      .map((panel) => {
        const body =
          panel.rawSummaryLine?.trim() ||
          Object.entries(panel.markers ?? {})
            .map(([k, v]) => `${k} ${v}`)
            .join(" | ");
        return redact(`${panel.dateBr}: ${body}`, 240);
      })
      .filter(Boolean)
      .slice(0, 25);

    const sortedScores = [...(bed.scoreEntries ?? [])].sort((a, b) =>
      a.recordedAtIso.localeCompare(b.recordedAtIso),
    );
    const latestScores = sortedScores
      .slice(-5)
      .map((sc) =>
        redact(`${sc.dateBr}: ${sc.acronym} ${sc.scoreFormatted} (${sc.riskLabel})`, 160),
      )
      .filter(Boolean)
      .slice(0, 15);

    const pendingItems = (bed.pendingItemsList ?? [])
      .map((item) => redact(item, 240))
      .filter(Boolean)
      .slice(0, 25);

    const conductParts: string[] = [];
    if (bed.conductList.length > 0) {
      conductParts.push(
        bed.conductList
          .map((c) => `- ${c.trim()}`)
          .filter((c) => c.length > 2)
          .join("\n"),
      );
    }
    if (bed.evolution24h?.trim()) {
      conductParts.push(`Evolução 24h: ${bed.evolution24h.trim()}`);
    }
    const activeConductSummary = redact(conductParts.join("\n"), 1500) || undefined;

    return {
      wardAndBed,
      ...(stayDays !== undefined ? { stayDays } : {}),
      ...(bed.specialtyTemplate ? { specialtyTemplate: truncate(bed.specialtyTemplate, 120) } : {}),
      ...(allergiesText ? { allergiesText } : {}),
      ...(diagnosticHypotheses.length > 0
        ? { diagnosticHypotheses: diagnosticHypotheses.slice(0, 15) }
        : {}),
      ...(latestLabDeltas.length > 0 ? { latestLabDeltas } : {}),
      ...(latestScores.length > 0 ? { latestScores } : {}),
      ...(pendingItems.length > 0 ? { pendingItems } : {}),
      ...(activeConductSummary ? { activeConductSummary } : {}),
    };
  } finally {
    if (ownsSession) {
      session.dispose();
    }
  }
}

function buildActiveDocumentSummary(
  input: BuildAnonymousClinicalContextInput,
  redact: (raw: string | undefined, maxLen: number) => string,
): AiActiveDocumentSummary | undefined {
  const { activeTab, editorSnapshot, certificate, referral, activeHospitalBed } = input;

  if (
    activeTab === "editor" &&
    editorSnapshot &&
    (editorSnapshot.title || editorSnapshot.plainText)
  ) {
    return {
      kind: "editor_a4",
      ...(editorSnapshot.documentId ? { id: truncate(editorSnapshot.documentId, 100) } : {}),
      ...(editorSnapshot.title ? { title: redact(editorSnapshot.title, 200) } : {}),
      ...(editorSnapshot.plainText ? { excerpt: redact(editorSnapshot.plainText, 3000) } : {}),
    };
  }

  if (activeTab === "certificate" && certificate) {
    const parts = [
      `Dias de afastamento: ${certificate.daysOff}`,
      certificate.periodText ? `Finalidade: ${certificate.periodText}` : "",
      certificate.includeCID && certificate.cid10Code
        ? `CID-10 autorizado: ${certificate.cid10Code}`
        : "",
      certificate.observations ? `Observações: ${certificate.observations}` : "",
    ].filter(Boolean);
    return {
      kind: "certificate",
      title: "Atestado Médico",
      excerpt: redact(parts.join(" | "), 3000),
    };
  }

  if (activeTab === "referral" && referral) {
    const parts = [
      referral.destinationSpecialty ? `Especialidade: ${referral.destinationSpecialty}` : "",
      referral.priority ? `Prioridade: ${referral.priority}` : "",
      referral.reason ? `Motivo: ${referral.reason}` : "",
      referral.clinicalSummary ? `Resumo: ${referral.clinicalSummary}` : "",
      referral.relevantExams ? `Exames: ${referral.relevantExams}` : "",
      referral.hypothesisCID ? `Hipótese CID-10: ${referral.hypothesisCID}` : "",
    ].filter(Boolean);
    return {
      kind: "referral",
      title: truncate(`Encaminhamento — ${referral.destinationSpecialty || "Especialidade"}`, 200),
      excerpt: redact(parts.join(" | "), 3000),
    };
  }

  if (activeTab === "sus") {
    return { kind: "sus", title: "Guias Oficiais SUS" };
  }

  if (activeTab === "hospital" && activeHospitalBed) {
    return {
      kind: "hospital_bed",
      id: truncate(activeHospitalBed.id, 100),
      title: truncate(`Leito ${activeHospitalBed.wardAndBed}`, 200),
      ...(activeHospitalBed.evolution24h?.trim()
        ? { excerpt: redact(activeHospitalBed.evolution24h, 3000) }
        : {}),
    };
  }

  if (activeTab === "scores") {
    return { kind: "score", title: "Escores Clínicos CDSS" };
  }

  if (editorSnapshot && (editorSnapshot.title || editorSnapshot.plainText)) {
    return {
      kind: "editor_a4",
      ...(editorSnapshot.documentId ? { id: truncate(editorSnapshot.documentId, 100) } : {}),
      ...(editorSnapshot.title ? { title: redact(editorSnapshot.title, 200) } : {}),
      ...(editorSnapshot.plainText ? { excerpt: redact(editorSnapshot.plainText, 3000) } : {}),
    };
  }

  return undefined;
}

/**
 * Constrói o resumo clínico estritamente Zero-PII/PHI enviado ao endpoint `/api/v1/ai/chat/stream`.
 * Nunca inclui nome, CPF/RG, CNS, telefone, endereço, nome da mãe ou prontuário, e passa todos
 * os textos livres (instruções, editor A4, evolução hospitalar) pelo `piiRedactor`.
 */
export function buildAnonymousClinicalContext(
  input: BuildAnonymousClinicalContextInput,
): AiClinicalContextSummary {
  const ownsSession = !input.piiSession;
  const session = input.piiSession ?? createPiiRedactionSession();
  try {
    const redact = createTextRedactor(session, input.patient, input.activeHospitalBed);

    const patientAgeText = input.patient.ageText?.trim()
      ? truncate(input.patient.ageText, 40)
      : undefined;
    const patientWeightKg =
      Number.isFinite(input.patient.weightKg) &&
      input.patient.weightKg > 0 &&
      input.patient.weightKg <= 400
        ? input.patient.weightKg
        : undefined;
    const patientSex = input.patient.sex;
    const patientAllergies = (input.patient.allergies ?? [])
      .map((a) => redact(a, 80))
      .filter(Boolean)
      .slice(0, MAX_ALLERGIES);

    const activePrescriptionItems: AiActivePrescriptionItemSummary[] = input.prescriptionItems
      .slice(0, MAX_RX_ITEMS)
      .map((item) => {
        const cleanInstructions = redact(item.instructions, 600);
        return {
          id: truncate(item.id, 80),
          name: redact(item.name, 200) || truncate(item.name, 200),
          ...(item.presentation ? { presentation: truncate(item.presentation, 200) } : {}),
          ...(item.route ? { route: truncate(item.route, 80) } : {}),
          ...(item.quantity ? { quantity: truncate(item.quantity, 100) } : {}),
          ...(item.doseCalculatedText
            ? { doseCalculatedText: truncate(item.doseCalculatedText, 200) }
            : {}),
          ...(cleanInstructions ? { instructions: cleanInstructions } : {}),
          ...(item.regimeReceita ? { regimeReceita: truncate(item.regimeReceita, 60) } : {}),
        };
      });

    const selectedExams: AiSelectedExamSummary[] = input.selectedExams
      .filter((exam) => exam.selected !== false)
      .slice(0, MAX_EXAMS)
      .map((exam) => ({
        name: redact(exam.name, 200) || truncate(exam.name, 200),
        ...(exam.category ? { category: truncate(exam.category, 100) } : {}),
        ...(exam.urgency ? { urgency: truncate(exam.urgency, 40) } : {}),
      }));

    const activeDocumentSummary = buildActiveDocumentSummary(input, redact);
    const activeHospitalBedContext = input.activeHospitalBed
      ? buildAnonymousHospitalBedContext(input.activeHospitalBed, session, input.patient)
      : undefined;

    return {
      ...(patientAgeText ? { patientAgeText } : {}),
      ...(patientWeightKg !== undefined ? { patientWeightKg } : {}),
      ...(patientSex !== undefined ? { patientSex } : {}),
      patientAllergies,
      activePrescriptionCount: Math.min(50, input.prescriptionItems.length),
      activeTab: truncate(input.activeTab, 40),
      ...(activePrescriptionItems.length > 0 ? { activePrescriptionItems } : {}),
      ...(selectedExams.length > 0 ? { selectedExams } : {}),
      ...(activeDocumentSummary ? { activeDocumentSummary } : {}),
      ...(activeHospitalBedContext ? { activeHospitalBedContext } : {}),
    };
  } finally {
    if (ownsSession) {
      session.dispose();
    }
  }
}
