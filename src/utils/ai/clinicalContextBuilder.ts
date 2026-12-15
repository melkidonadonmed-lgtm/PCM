import type {
  AiActiveDocumentSummary,
  AiActiveHospitalBedContext,
  AiActivePrescriptionItemSummary,
  AiChatSurface,
  AiClinicalContextSummary,
  AiSelectedExamSummary,
} from "../../../shared/contracts/ai";
import type { DocumentsSubTab } from "../../components/ClinicalDocumentsHub";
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
import { parseBedAllergiesList } from "../hospital/hospitalBedPatientAdapter";
import { createPiiRedactionSession, type PiiRedactionSession } from "./piiRedactor";

export interface BuildAnonymousClinicalContextInput {
  activeTab: ActiveTab;
  surface?: AiChatSurface;
  documentsSubTab?: DocumentsSubTab;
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

export interface ClinicalRedactionContext {
  enabled?: boolean;
  patient?: Partial<Patient> | null;
  bed?: HospitalBedPatientRecord | null;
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

/**
 * Redige PII/PHI de texto livre (prompt, histórico ou campos clínicos) considerando
 * simultaneamente o paciente ambulatorial e o leito hospitalar ativo (quando presente).
 */
export function redactTextWithClinicalContext(
  raw: string,
  session: PiiRedactionSession | null | undefined,
  options: ClinicalRedactionContext,
): string {
  if (!raw || options.enabled === false) {
    return raw || "";
  }
  const ownsSession = !session;
  const activeSession = session ?? createPiiRedactionSession();
  try {
    const { patient, bed } = options;
    let clean = activeSession.redact(raw, { enabled: true, patient }).redactedText;
    if (bed) {
      clean = activeSession.redact(clean, {
        enabled: true,
        patient: {
          name: bed.patientNameOrInitials,
          documentNumber: bed.medicalRecordNumber,
        },
      }).redactedText;
    }
    clean = scrubLiteralSecret(clean, patient?.cns, "[CNS]");
    clean = scrubLiteralSecret(clean, patient?.phone, "[TELEFONE]");
    clean = scrubLiteralSecret(clean, patient?.documentNumber, "[DOC]");
    clean = scrubLiteralSecret(clean, bed?.cns, "[CNS]");
    clean = scrubLiteralSecret(clean, bed?.medicalRecordNumber, "[PRONTUARIO]");
    return clean;
  } finally {
    if (ownsSession) {
      activeSession.dispose();
    }
  }
}

function createTextRedactor(
  session: PiiRedactionSession,
  patient?: Partial<Patient> | null,
  bed?: HospitalBedPatientRecord | null,
): (raw: string | undefined, maxLen: number) => string {
  return (raw: string | undefined, maxLen: number): string => {
    if (!raw?.trim()) return "";
    const clean = redactTextWithClinicalContext(raw, session, {
      enabled: true,
      patient,
      bed,
    });
    return truncate(clean, maxLen);
  };
}

function resolveEffectiveActiveTab(
  activeTab: ActiveTab,
  documentsSubTab?: DocumentsSubTab,
): ActiveTab {
  if (activeTab === "documents" && documentsSubTab) {
    return documentsSubTab;
  }
  return activeTab;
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

    const wardAndBed = redact(bed.wardAndBed, 120) || "Leito";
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
  effectiveTab: ActiveTab,
  redact: (raw: string | undefined, maxLen: number) => string,
): AiActiveDocumentSummary | undefined {
  const { editorSnapshot, certificate, referral, activeHospitalBed } = input;

  if (
    effectiveTab === "editor" &&
    editorSnapshot &&
    (editorSnapshot.title?.trim() || editorSnapshot.plainText?.trim())
  ) {
    const cleanId = editorSnapshot.documentId ? truncate(editorSnapshot.documentId, 100) : "";
    const cleanTitle = redact(editorSnapshot.title, 200);
    const cleanExcerpt = redact(editorSnapshot.plainText, 3000);
    return {
      kind: "editor_a4",
      ...(cleanId ? { id: cleanId } : {}),
      ...(cleanTitle ? { title: cleanTitle } : {}),
      ...(cleanExcerpt ? { excerpt: cleanExcerpt } : {}),
    };
  }

  if (effectiveTab === "certificate" && certificate) {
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

  if (effectiveTab === "referral" && referral) {
    const parts = [
      referral.destinationSpecialty ? `Especialidade: ${referral.destinationSpecialty}` : "",
      referral.priority ? `Prioridade: ${referral.priority}` : "",
      referral.reason ? `Motivo: ${referral.reason}` : "",
      referral.clinicalSummary ? `Resumo: ${referral.clinicalSummary}` : "",
      referral.relevantExams ? `Exames: ${referral.relevantExams}` : "",
      referral.hypothesisCID ? `Hipótese CID-10: ${referral.hypothesisCID}` : "",
    ].filter(Boolean);
    const safeSpecialty = redact(referral.destinationSpecialty, 160) || "Especialidade";
    return {
      kind: "referral",
      title: truncate(`Encaminhamento — ${safeSpecialty}`, 200),
      excerpt: redact(parts.join(" | "), 3000),
    };
  }

  if (effectiveTab === "sus") {
    return { kind: "sus", title: "Guias Oficiais SUS" };
  }

  if (effectiveTab === "hospital" && activeHospitalBed) {
    const cleanBedId = truncate(activeHospitalBed.id ?? "", 100);
    const safeWard = redact(activeHospitalBed.wardAndBed, 120) || "Leito";
    const cleanExcerpt = redact(activeHospitalBed.evolution24h, 3000);
    return {
      kind: "hospital_bed",
      ...(cleanBedId ? { id: cleanBedId } : {}),
      title: truncate(`Leito ${safeWard}`, 200),
      ...(cleanExcerpt ? { excerpt: cleanExcerpt } : {}),
    };
  }

  if (effectiveTab === "scores") {
    return { kind: "score", title: "Escores Clínicos CDSS" };
  }

  if (editorSnapshot && (editorSnapshot.title?.trim() || editorSnapshot.plainText?.trim())) {
    const cleanId = editorSnapshot.documentId ? truncate(editorSnapshot.documentId, 100) : "";
    const cleanTitle = redact(editorSnapshot.title, 200);
    const cleanExcerpt = redact(editorSnapshot.plainText, 3000);
    return {
      kind: "editor_a4",
      ...(cleanId ? { id: cleanId } : {}),
      ...(cleanTitle ? { title: cleanTitle } : {}),
      ...(cleanExcerpt ? { excerpt: cleanExcerpt } : {}),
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
    const effectiveTab = resolveEffectiveActiveTab(input.activeTab, input.documentsSubTab);
    if (effectiveTab === "patients") {
      return {
        patientAllergies: [],
        activePrescriptionCount: 0,
        activeTab: "patients",
      };
    }
    const isHospitalBedScope = Boolean(
      input.activeHospitalBed && (input.surface === "hospital_bed" || effectiveTab === "hospital"),
    );
    const redact = createTextRedactor(
      session,
      isHospitalBedScope ? null : input.patient,
      input.activeHospitalBed,
    );

    if (isHospitalBedScope && input.activeHospitalBed) {
      const bed = input.activeHospitalBed;
      const bedAgeText = bed.ageYearsText?.trim() ? redact(bed.ageYearsText, 40) : undefined;
      const rawBedWeight = bed.vitalSignsLatest?.weightKg;
      const bedWeightKg =
        typeof rawBedWeight === "number" &&
        Number.isFinite(rawBedWeight) &&
        rawBedWeight > 0 &&
        rawBedWeight <= 400
          ? rawBedWeight
          : undefined;
      const bedSexRaw = (bed as HospitalBedPatientRecord & { sex?: "" | "M" | "F" }).sex;
      const bedSex = bedSexRaw === "M" || bedSexRaw === "F" ? bedSexRaw : undefined;
      const bedAllergies = parseBedAllergiesList(bed.allergiesText)
        .map((a) => redact(a, 80))
        .filter(Boolean)
        .slice(0, MAX_ALLERGIES);

      const activeDocumentSummary = buildActiveDocumentSummary(input, "hospital", redact);
      const activeHospitalBedContext = buildAnonymousHospitalBedContext(bed, session, null);

      return {
        ...(bedAgeText ? { patientAgeText: bedAgeText } : {}),
        ...(bedWeightKg !== undefined ? { patientWeightKg: bedWeightKg } : {}),
        ...(bedSex !== undefined ? { patientSex: bedSex } : {}),
        patientAllergies: bedAllergies,
        activePrescriptionCount: 0,
        activeTab: "hospital",
        ...(activeDocumentSummary ? { activeDocumentSummary } : {}),
        activeHospitalBedContext,
      };
    }

    const patientAgeText = input.patient.ageText?.trim()
      ? redact(input.patient.ageText, 40)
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

    const activePrescriptionItems: AiActivePrescriptionItemSummary[] = [];
    for (const item of input.prescriptionItems) {
      if (activePrescriptionItems.length >= MAX_RX_ITEMS) break;
      const cleanId = truncate(item.id ?? "", 80);
      const cleanName = redact(item.name, 200);
      if (!cleanId || !cleanName) continue;
      const cleanInstructions = redact(item.instructions, 600);
      activePrescriptionItems.push({
        id: cleanId,
        name: cleanName,
        ...(item.presentation?.trim() ? { presentation: redact(item.presentation, 200) } : {}),
        ...(item.route?.trim() ? { route: redact(item.route, 80) } : {}),
        ...(item.quantity?.trim() ? { quantity: redact(item.quantity, 100) } : {}),
        ...(item.doseCalculatedText?.trim()
          ? { doseCalculatedText: redact(item.doseCalculatedText, 200) }
          : {}),
        ...(cleanInstructions ? { instructions: cleanInstructions } : {}),
        ...(item.regimeReceita?.trim() ? { regimeReceita: truncate(item.regimeReceita, 60) } : {}),
      });
    }

    const selectedExams: AiSelectedExamSummary[] = [];
    for (const exam of input.selectedExams) {
      if (selectedExams.length >= MAX_EXAMS) break;
      if (exam.selected === false) continue;
      const cleanName = redact(exam.name, 200);
      if (!cleanName) continue;
      selectedExams.push({
        name: cleanName,
        ...(exam.category?.trim() ? { category: truncate(exam.category, 100) } : {}),
        ...(exam.urgency?.trim() ? { urgency: truncate(exam.urgency, 40) } : {}),
      });
    }

    const activeDocumentSummary = buildActiveDocumentSummary(input, effectiveTab, redact);
    const activeHospitalBedContext = input.activeHospitalBed
      ? buildAnonymousHospitalBedContext(input.activeHospitalBed, session, input.patient)
      : undefined;

    return {
      ...(patientAgeText ? { patientAgeText } : {}),
      ...(patientWeightKg !== undefined ? { patientWeightKg } : {}),
      ...(patientSex !== undefined ? { patientSex } : {}),
      patientAllergies,
      activePrescriptionCount: Math.min(50, input.prescriptionItems.length),
      activeTab: truncate(effectiveTab, 40),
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
