import {
  CERTIFICATE_PERIOD_OPTIONS,
  type CertificateReferralCardPayload,
  type DocumentImportExamItem,
  type DocumentImportPatientData,
  type ExamOrderCardPayload,
  type FreeDocumentA4CardPayload,
} from "../../../shared/contracts/ai";
import type { ExamItem, MedicalCertificate, MedicalReferral, Patient } from "../../types";
import { dataLocalISO } from "../documentoClinico";

export interface ValidatedFreeDocumentResult {
  blockedAsPrescription: boolean;
  blockReason?: string;
  safeHtml: string;
  title: string;
}

export interface ClassifiedImportedExams {
  orderableExams: DocumentImportExamItem[];
  reportedResults: DocumentImportExamItem[];
}

const CID10_UPPER_RE = /\b[A-Z]\d{2}(?:\.\d{1,2})?\b/g;
const CID10_EXPLICIT_RE = /\bcid(?:-?10)?\s*[:=]?\s*[a-z]\d{2}(?:\.\d{1,2})?\b/gi;
const PRESCRIPTION_BLOCK_RE =
  /\b(?:receitu[aá]rio|receita\s+(?:m[eé]dica|simples|especial|de\s+controle|antimicrobiana|branca|azul|amarela)|prescri[cç][aã]o\s+(?:m[eé]dica|de|pedi[aá]trica|ambulatorial|hospitalar|domiciliar)|notifica[cç][aã]o\s+de\s+receita)\b/i;

let aiItemSeq = 0;

export function createUniqueAiItemId(prefix: string, idx: number): string {
  aiItemSeq += 1;
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().slice(0, 8)
      : Date.now().toString(36);
  return `${prefix}-${rand}-${aiItemSeq}-${idx + 1}`;
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Separa exames importados de documentos externos:
 * - Exames COM `resultSummary` não vazio vão exclusivamente para `reportedResults`
 *   (nunca geram novo pedido duplicado em `orderableExams` / `mergeExams`).
 * - Exames SEM `resultSummary` vão para `orderableExams`.
 */
export function classifyImportedExams(
  exams?: readonly DocumentImportExamItem[],
): ClassifiedImportedExams {
  const orderableExams: DocumentImportExamItem[] = [];
  const reportedResults: DocumentImportExamItem[] = [];

  for (const exam of exams ?? []) {
    const cleanName = exam.name?.trim();
    if (!cleanName) continue;
    const cleanSummary = exam.resultSummary?.trim() ?? "";
    const normalized: DocumentImportExamItem = {
      name: cleanName,
      ...(exam.category?.trim() ? { category: exam.category.trim() } : {}),
      ...(cleanSummary ? { resultSummary: cleanSummary } : {}),
      ...(exam.dateBr?.trim() ? { dateBr: exam.dateBr.trim() } : {}),
    };

    if (cleanSummary.length > 0) {
      reportedResults.push(normalized);
    } else {
      orderableExams.push(normalized);
    }
  }

  return { orderableExams, reportedResults };
}

export function formatReportedResultsText(results: readonly DocumentImportExamItem[]): string {
  return results
    .map((ex) => {
      const datePart = ex.dateBr?.trim() ? ` (${ex.dateBr.trim()})` : "";
      const summary = ex.resultSummary?.trim() ?? "";
      return `- ${ex.name.trim()}${datePart}: ${summary}`;
    })
    .join("\n");
}

export function buildReportedResultsHtml(
  sourceLabel: string,
  results: readonly DocumentImportExamItem[],
  summary?: string,
): string {
  const parts: string[] = [
    `<h2>Resumo de Exames Laudados — ${escapeHtml(sourceLabel.trim())}</h2>`,
  ];
  if (summary?.trim()) {
    parts.push(`<p>${escapeHtml(summary.trim())}</p>`);
  }
  if (results.length > 0) {
    const items = results
      .map((ex) => {
        const datePart = ex.dateBr?.trim() ? ` (${escapeHtml(ex.dateBr.trim())})` : "";
        const resultText = escapeHtml(ex.resultSummary?.trim() ?? "");
        return `<li><strong>${escapeHtml(ex.name.trim())}${datePart}:</strong> ${resultText}</li>`;
      })
      .join("");
    parts.push(`<ul>${items}</ul>`);
  }
  return parts.join("\n");
}

function isValidPositiveWeight(weightKg: number | undefined): weightKg is number {
  return (
    typeof weightKg === "number" && Number.isFinite(weightKg) && weightKg > 0 && weightKg <= 400
  );
}

function normIdentity(value?: string): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function computeImportAgeYears(birthDate?: string): number | null {
  if (!birthDate?.trim()) return null;
  const trimmed = birthDate.trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  const brMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  let y = 0;
  let m = 0;
  let d = 0;
  if (isoMatch) {
    y = Number(isoMatch[1]);
    m = Number(isoMatch[2]);
    d = Number(isoMatch[3]);
  } else if (brMatch) {
    d = Number(brMatch[1]);
    m = Number(brMatch[2]);
    y = Number(brMatch[3]);
  } else {
    return null;
  }
  const [ty, tm, td] = dataLocalISO().split("-").map(Number);
  let age = ty - y;
  if (tm < m || (tm === m && td < d)) age -= 1;
  return age;
}

function isExtractedPatientPediatric(ext: DocumentImportPatientData | undefined): boolean {
  if (!ext) return false;
  const birthAge = computeImportAgeYears(ext.birthDate);
  if (birthAge !== null && birthAge < 12) return true;
  if (ext.ageText?.trim()) {
    const nAge = normIdentity(ext.ageText);
    if (/\b(?:mes|meses|dia|dias|rn|recem-?nascido|lactente)\b/.test(nAge)) return true;
    const yearsMatch = /\b(\d{1,3})\s*(?:anos?|a)\b/.exec(nAge);
    if (yearsMatch && Number(yearsMatch[1]) < 12) return true;
  }
  return false;
}

function isDifferentPatientIdentity(
  base: Pick<Patient, "name">,
  ext: DocumentImportPatientData | undefined,
): boolean {
  const baseName = normIdentity(base.name);
  const extName = normIdentity(ext?.name);
  return Boolean(baseName && extName && baseName !== extName);
}

export function buildEffectiveImportPatient(
  patient: Patient,
  ext: DocumentImportPatientData | undefined,
  mergedAllergies: string[],
  opts: { applyPatient: boolean; numericConfirmed: boolean },
): Patient {
  const base: Patient = { ...patient, allergies: mergedAllergies };
  if (!ext) return base;

  const extIsPediatric = isExtractedPatientPediatric(ext);
  const differentPatient = isDifferentPatientIdentity(base, ext);
  const hasValidExtWeight = isValidPositiveWeight(ext.weightKg);

  // Sinais de idade pediátrica do documento sempre prevalecem para a trava "Sem peso, sem dose"
  const pediatricAgePatch: Partial<Patient> = extIsPediatric
    ? {
        ...(ext.birthDate?.trim() ? { birthDate: ext.birthDate.trim() } : {}),
        ...(ext.ageText?.trim() ? { ageText: ext.ageText.trim() } : {}),
      }
    : {};

  // Bloqueia herança de peso obsoleto (ex.: 75 kg de adulto anterior) em importação pediátrica ou de outro paciente
  const shouldZeroInheritedWeight =
    (extIsPediatric || differentPatient) &&
    (!opts.applyPatient || !opts.numericConfirmed || !hasValidExtWeight);

  if (!opts.applyPatient) {
    return {
      ...base,
      ...pediatricAgePatch,
      ...(shouldZeroInheritedWeight ? { weightKg: 0 } : {}),
    };
  }

  return {
    ...base,
    ...(ext.birthDate?.trim() ? { birthDate: ext.birthDate.trim() } : {}),
    ...(ext.ageText?.trim() ? { ageText: ext.ageText.trim() } : {}),
    ...(opts.numericConfirmed && hasValidExtWeight
      ? { weightKg: ext.weightKg }
      : shouldZeroInheritedWeight
        ? { weightKg: 0 }
        : {}),
  };
}

export function mergeImportedPatient(
  patient: Patient,
  ext: DocumentImportPatientData,
  mergedAllergies: string[],
): Patient {
  const extIsPediatric = isExtractedPatientPediatric(ext);
  const differentPatient = isDifferentPatientIdentity(patient, ext);
  const hasValidExtWeight = isValidPositiveWeight(ext.weightKg);
  const shouldZeroInheritedWeight = (extIsPediatric || differentPatient) && !hasValidExtWeight;

  return {
    ...patient,
    ...(ext.name ? { name: ext.name } : {}),
    ...(ext.birthDate ? { birthDate: ext.birthDate } : {}),
    ...(ext.ageText ? { ageText: ext.ageText } : {}),
    ...(hasValidExtWeight
      ? { weightKg: ext.weightKg, weightMeasuredAtIso: dataLocalISO() }
      : shouldZeroInheritedWeight
        ? { weightKg: 0, weightMeasuredAtIso: "" }
        : {}),
    ...(ext.sex ? { sex: ext.sex } : {}),
    ...(ext.documentNumber ? { documentNumber: ext.documentNumber } : {}),
    ...(ext.cns ? { cns: ext.cns } : {}),
    ...(ext.phone ? { phone: ext.phone } : {}),
    allergies: mergedAllergies,
  };
}

export function validateExamOrderCard(card: ExamOrderCardPayload): ExamItem[] {
  return card.exams.map((ex, idx) => ({
    id: createUniqueAiItemId("ai-ex", idx),
    category: ex.category || "Laboratorial",
    name: ex.name.trim(),
    selected: true,
    urgency: ex.urgency === "urgent" ? "urgent" : "routine",
    clinicalIndication: card.clinicalIndication.trim(),
  }));
}

export function validateCertificateOrReferralCard(
  card: CertificateReferralCardPayload,
  patient: Patient,
):
  | { kind: "certificate"; certificate: MedicalCertificate }
  | { kind: "referral"; referral: MedicalReferral } {
  const todayIso = dataLocalISO();

  if (card.kind === "certificate") {
    const daysOff = Math.max(0, Math.min(180, Math.round(card.daysOff)));
    const startIso =
      card.startDateIso && /^\d{4}-\d{2}-\d{2}$/.test(card.startDateIso)
        ? card.startDateIso
        : todayIso;
    const [y, m, d] = startIso.split("-").map(Number);
    const endDateObj = new Date(y, m - 1, d + daysOff);
    const endIso = dataLocalISO(endDateObj);
    const periodText = CERTIFICATE_PERIOD_OPTIONS.includes(card.periodText)
      ? card.periodText
      : CERTIFICATE_PERIOD_OPTIONS[0];
    const safeObservations = card.observations
      .replace(CID10_EXPLICIT_RE, "[CID OMITIDO — CFM 2.381/2024]")
      .replace(CID10_UPPER_RE, "[CID OMITIDO — CFM 2.381/2024]")
      .trim();

    return {
      kind: "certificate",
      certificate: {
        patientName: patient.name,
        documentNumber: patient.documentNumber || "",
        birthDate: patient.birthDate,
        daysOff,
        startDate: startIso,
        endDate: endIso,
        periodText,
        includeCID: false,
        cid10Code: card.suggestedCid10Code?.trim() ?? "",
        cid10Description: card.suggestedCid10Description?.trim() ?? "",
        observations: safeObservations,
      },
    };
  }

  return {
    kind: "referral",
    referral: {
      patientName: patient.name,
      documentNumber: patient.documentNumber || "",
      destinationSpecialty: card.destinationSpecialty.trim(),
      destinationInstitution: card.destinationInstitution?.trim() ?? "",
      priority: card.priority,
      reason: card.reason.trim(),
      clinicalSummary: card.clinicalSummary.trim(),
      relevantExams: card.relevantExams?.trim() ?? "",
      hypothesisCID: card.hypothesisCID?.trim() ?? "",
    },
  };
}

export function validateFreeDocumentA4Card(
  card: FreeDocumentA4CardPayload,
): ValidatedFreeDocumentResult {
  const allText = [
    card.title,
    ...card.sections.flatMap((s) => [s.heading ?? "", ...s.paragraphs, ...(s.bullets ?? [])]),
  ].join(" ");

  if (PRESCRIPTION_BLOCK_RE.test(allText)) {
    return {
      blockedAsPrescription: true,
      blockReason:
        "Receituários médicos não podem ser gerados como documento livre (exigem validação sanitária RDC 471/2021 e Portaria 344/98).",
      safeHtml: "",
      title: card.title,
    };
  }

  const isCertificateLike =
    card.documentKind === "declaration" || /\b(?:atestado|atesto|comparecimento)\b/i.test(allText);
  const sanitizeBlock = (value: string) =>
    escapeHtml(
      isCertificateLike
        ? value
            .replace(CID10_EXPLICIT_RE, "[CID OMITIDO — CFM 2.381/2024]")
            .replace(CID10_UPPER_RE, "[CID OMITIDO — CFM 2.381/2024]")
        : value,
    );

  const parts: string[] = [`<h2>${sanitizeBlock(card.title)}</h2>`];
  for (const section of card.sections) {
    if (section.heading?.trim()) {
      parts.push(`<h3>${sanitizeBlock(section.heading.trim())}</h3>`);
    }
    for (const paragraph of section.paragraphs) {
      if (paragraph.trim()) {
        parts.push(`<p>${sanitizeBlock(paragraph.trim())}</p>`);
      }
    }
    if (section.bullets && section.bullets.length > 0) {
      const itemsHtml = section.bullets
        .filter((b) => b.trim())
        .map((b) => `<li>${sanitizeBlock(b.trim())}</li>`)
        .join("");
      if (itemsHtml) parts.push(`<ul>${itemsHtml}</ul>`);
    }
  }

  return {
    blockedAsPrescription: false,
    safeHtml: parts.join("\n"),
    title: card.title,
  };
}
