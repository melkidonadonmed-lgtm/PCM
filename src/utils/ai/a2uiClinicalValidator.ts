import {
  AI_LIMITS,
  type AiPrescriptionDraftItem,
  CERTIFICATE_PERIOD_OPTIONS,
  type CertificateReferralCardPayload,
  type DocumentImportCardPayload,
  type ExamOrderCardPayload,
  type FreeDocumentA4CardPayload,
  type PrescriptionDraftCardPayload,
} from "../../../shared/contracts/ai";
import { PEDIATRIC_MEDICATIONS } from "../../data/pediatricMeds";
import { UNIFIED_CLINICAL_PROTOCOLS } from "../../data/protocols";
import type {
  ExamItem,
  MedicalCertificate,
  MedicalReferral,
  Patient,
  PediatricMedication,
  PrescriptionItem,
} from "../../types";
import { dataLocalISO } from "../documentoClinico";
import { calculatePediatricDose } from "../doseCalculator";
import { classificarReceita, escalarRegimeItem } from "../isSpecialControlOrAntibiotic";
import {
  type AllergyConflictAlert,
  type AllergyMergeResult,
  detectAllergyConflicts,
  mergePatientAllergiesAppendOnly,
} from "./a2uiAllergySafety";

export type { AllergyConflictAlert, AllergyMergeResult };
export { detectAllergyConflicts, mergePatientAllergiesAppendOnly };

export interface ValidatedPrescriptionItemEntry {
  draft: AiPrescriptionDraftItem;
  item: PrescriptionItem;
  isPediatricMatched: boolean;
  unmappedPediatricItem: boolean;
  requiresManualDoseEntry: boolean;
}

export interface ValidatedPrescriptionDraftResult {
  isPediatric: boolean;
  hasValidWeight: boolean;
  missingWeightBlock: boolean;
  missingWeightMessage?: string;
  hasUnmappedPediatricItems: boolean;
  allergyConflicts: AllergyConflictAlert[];
  requiresHitlAllergyAck: boolean;
  hasControleEspecial: boolean;
  hasAntimicrobiano: boolean;
  entries: ValidatedPrescriptionItemEntry[];
  items: PrescriptionItem[];
  canApply: boolean;
}

export interface ValidatedFreeDocumentResult {
  blockedAsPrescription: boolean;
  blockReason?: string;
  safeHtml: string;
  title: string;
}

const CID10_UPPER_RE = /\b[A-Z]\d{2}(?:\.\d{1,2})?\b/g;
const CID10_EXPLICIT_RE = /\bcid(?:-?10)?\s*[:=]?\s*[a-z]\d{2}(?:\.\d{1,2})?\b/gi;
const NOTIFICATION_MENTION_RE =
  /(?:[^.!?\n]*?(?:notifica[cç][aã]o\s+de\s+receita|talon[aá]rio\s+(?:amarelo|azul|branco)|receita\s+(?:amarela|azul)(?:\s+(?:tipo\s+)?[ab])?)[^.!?\n]*[.!?]?)/gi;
const PEDIATRIC_HINT_RE =
  /(?:\/kg|mg\/kg|gotas|xarope|suspens[aã]o|solu[cç][aã]o\s+oral|pedi[aá]tric|lactente|rec[eé]m-?nascido|\brn\b|\bmeses\b)/i;
const PRESCRIPTION_BLOCK_RE =
  /\b(?:receitu[aá]rio|receita\s+(?:m[eé]dica|simples|especial|de\s+controle|antimicrobiana|branca|azul|amarela)|prescri[cç][aã]o\s+(?:m[eé]dica|de|pedi[aá]trica|ambulatorial|hospitalar|domiciliar)|notifica[cç][aã]o\s+de\s+receita)\b/i;

let aiItemSeq = 0;
function createUniqueAiItemId(prefix: string, idx: number): string {
  aiItemSeq += 1;
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().slice(0, 8)
      : Date.now().toString(36);
  return `${prefix}-${rand}-${aiItemSeq}-${idx + 1}`;
}

function norm(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Formata miligramas/unidades no padrão clínico PresCMed (vírgula decimal, zero separador de milhar).
 */
export function normalizeMgText(text: string): string {
  if (!text) return "";
  const noThousands = text.replace(
    /\b([1-9]\d{0,2}(?:\.\d{3})+)(?!\d)\s*(mg|mcg|g|ui|ml)\b/gi,
    (_m, num: string, unit: string) => `${num.replace(/\./g, "")} ${unit}`,
  );
  return noThousands.replace(/\b(\d+)\.(\d+)\s*(mg|mcg|g|ui|ml)\b/gi, "$1,$2 $3").trim();
}

function sanitizeInstructions(text: string): string {
  return normalizeMgText(text)
    .replace(NOTIFICATION_MENTION_RE, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function computeAgeYearsFromBirthDate(birthDate?: string): number | null {
  if (!birthDate?.trim()) return null;
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate.trim());
  const brMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(birthDate.trim());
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
  const todayIso = dataLocalISO();
  const [ty, tm, td] = todayIso.split("-").map(Number);
  let age = ty - y;
  if (tm < m || (tm === m && td < d)) age -= 1;
  return age;
}

export function deriveIsPediatric(
  patient: Pick<Patient, "weightCalcEnabled" | "birthDate" | "ageText">,
  items: readonly AiPrescriptionDraftItem[],
): boolean {
  if (patient.weightCalcEnabled === true) return true;
  const birthAge = computeAgeYearsFromBirthDate(patient.birthDate);
  if (birthAge !== null && birthAge < 12) return true;

  if (patient.ageText?.trim()) {
    const nAge = norm(patient.ageText);
    if (/\b(?:mes|meses|dia|dias|rn|recem-?nascido|lactente)\b/.test(nAge)) return true;
    const yearsMatch = /\b(\d{1,3})\s*anos?\b/.exec(nAge);
    if (yearsMatch && Number(yearsMatch[1]) < 12) return true;
  }

  return items.some((item) => {
    if (item.pediatricMedId || item.unmappedPediatricItem || item.requiresWeightVerification) {
      return true;
    }
    const text = norm(
      `${item.name} ${item.presentation} ${item.doseCalculatedText} ${item.instructions}`,
    );
    return PEDIATRIC_HINT_RE.test(text);
  });
}

function extractConcentrationMgPerMl(text: string): number | null {
  const m = /(\d+(?:[.,]\d+)?)\s*mg\s*\/\s*(?:(\d+(?:[.,]\d+)?)\s*)?ml\b/i.exec(text);
  if (!m) return null;
  const num = Number(m[1].replace(",", "."));
  const den = m[2] ? Number(m[2].replace(",", ".")) : 1;
  if (!Number.isFinite(num) || !Number.isFinite(den) || den <= 0) return null;
  return num / den;
}

function hasConcentrationConflict(
  item: AiPrescriptionDraftItem,
  med: PediatricMedication,
): boolean {
  if (med.concentrationMgPerMl <= 0) return false;
  const itemConc = extractConcentrationMgPerMl(`${item.name} ${item.presentation}`);
  if (itemConc === null) return false;
  return (
    Math.abs(itemConc - med.concentrationMgPerMl) > Math.max(0.05, med.concentrationMgPerMl * 0.02)
  );
}

function findCuratedPediatricMedication(
  item: AiPrescriptionDraftItem,
): PediatricMedication | undefined {
  if (item.pediatricMedId) {
    const byId = PEDIATRIC_MEDICATIONS.find((m) => m.id === item.pediatricMedId);
    if (byId && !hasConcentrationConflict(item, byId)) return byId;
  }
  const haystack = norm(`${item.name} ${item.activeIngredient} ${item.presentation}`);
  return PEDIATRIC_MEDICATIONS.find((med) => {
    if (hasConcentrationConflict(item, med)) return false;
    const medNorm = norm(med.name);
    if (haystack.includes(medNorm)) return true;
    const parts = medNorm.split(/[\s()/]+/).filter((p) => p.length >= 4 || /\d/.test(p));
    return parts.length >= 2 && parts.every((p) => haystack.includes(p));
  });
}

/**
 * Valida rascunho de prescrição A2UI com todas as travas YMYL e decisões HITL #1 e #2.
 */
export function validatePrescriptionDraftCard(
  card: PrescriptionDraftCardPayload,
  patient: Patient,
  manualDoseOverrides: Record<number, string> = {},
): ValidatedPrescriptionDraftResult {
  const isPediatric = deriveIsPediatric(patient, card.items);
  const hasValidWeight =
    Number.isFinite(patient.weightKg) && patient.weightKg > 0 && patient.weightKg <= 400;
  const missingWeightBlock = isPediatric && !hasValidWeight;

  const entries: ValidatedPrescriptionItemEntry[] = [];
  let hasUnmappedPediatricItems = false;
  let hasControleEspecial = false;
  let hasAntimicrobiano = false;

  card.items.forEach((draft, idx) => {
    const activeIngredient = draft.activeIngredient.trim() || draft.name.trim();
    const cleanedInstructions = sanitizeInstructions(draft.instructions);
    const curatedPed = isPediatric ? findCuratedPediatricMedication(draft) : undefined;
    const isUnmappedPed = isPediatric && !curatedPed;

    const ensureNameIncludesDcb = (rawName: string): string => {
      const normalizedName = normalizeMgText(rawName);
      if (
        activeIngredient &&
        !norm(normalizedName).includes(norm(activeIngredient)) &&
        activeIngredient.length >= 3
      ) {
        return `${normalizedName} (${activeIngredient})`;
      }
      return normalizedName;
    };

    let baseItem: PrescriptionItem;
    if (curatedPed && hasValidWeight) {
      const calc = calculatePediatricDose(curatedPed, patient.weightKg);
      const calculatedText =
        curatedPed.unitType === "drops" && calc.calculatedDrops !== undefined
          ? `${calc.calculatedDrops} ${calc.calculatedDrops === 1 ? "gota" : "gotas"} (${calc.volumeText})`
          : calc.volumeText !== "-"
            ? `${calc.volumeText} (${calc.rawDoseText})`
            : calc.rawDoseText;

      baseItem = {
        id: createUniqueAiItemId("ai-rx", idx),
        name: curatedPed.name,
        presentation: curatedPed.presentation,
        route: curatedPed.route,
        quantity: draft.quantity.trim() || "1 frasco",
        doseCalculatedText: normalizeMgText(calculatedText),
        frequencyText: curatedPed.frequency,
        scheduleInterval: curatedPed.frequency,
        scheduleTimes: [],
        durationDays: curatedPed.defaultDays ?? draft.durationDays,
        instructions: calc.formattedPrescriptionText,
        isContinuous: Boolean(draft.isContinuous),
        isSpecialControl: curatedPed.isSpecialControl,
        calculatedFromWeight: patient.weightKg,
      };
    } else if (isUnmappedPed) {
      // Decisão HITL #1: fármaco fora do catálogo pediátrico curado -> zera cálculo da LLM
      hasUnmappedPediatricItems = true;
      const manualDose = normalizeMgText(manualDoseOverrides[idx] ?? "");
      baseItem = {
        id: createUniqueAiItemId("ai-rx", idx),
        name: ensureNameIncludesDcb(draft.name),
        presentation: normalizeMgText(draft.presentation),
        route: draft.route || "Oral",
        quantity: draft.quantity || "1 unidade",
        doseCalculatedText: manualDose,
        frequencyText: draft.frequencyText,
        scheduleInterval: "Conforme posologia",
        scheduleTimes: [],
        durationDays: draft.durationDays,
        instructions: manualDose
          ? `Dose conferida manualmente: ${manualDose}.`
          : "Dose pediátrica fora do catálogo curado — definir manualmente pelo prescritor.",
        isContinuous: Boolean(draft.isContinuous),
      };
    } else {
      baseItem = {
        id: createUniqueAiItemId("ai-rx", idx),
        name: ensureNameIncludesDcb(draft.name),
        presentation: normalizeMgText(draft.presentation),
        route: draft.route || "Oral",
        quantity: draft.quantity || "1 caixa",
        doseCalculatedText: missingWeightBlock ? "" : normalizeMgText(draft.doseCalculatedText),
        frequencyText: draft.frequencyText,
        scheduleInterval: draft.scheduleInterval?.trim() || "Conforme posologia",
        scheduleTimes: [],
        durationDays: draft.durationDays,
        instructions: missingWeightBlock
          ? "Peso ausente — informe o peso real (kg) antes de calcular ou aplicar a dose pediátrica."
          : cleanedInstructions,
        isContinuous: Boolean(draft.isContinuous),
      };
    }

    const regime = classificarReceita({ name: baseItem.name, activeIngredient });
    const lockedItem = escalarRegimeItem(baseItem, regime);
    if (lockedItem.regimeReceita === "controle_especial") hasControleEspecial = true;
    if (lockedItem.regimeReceita === "antimicrobiano") hasAntimicrobiano = true;

    entries.push({
      draft: { ...draft, activeIngredient },
      item: lockedItem,
      isPediatricMatched: Boolean(curatedPed),
      unmappedPediatricItem: isUnmappedPed,
      requiresManualDoseEntry: isUnmappedPed && !baseItem.doseCalculatedText.trim(),
    });
  });

  const allergyConflicts = detectAllergyConflicts(
    entries.map((e) => ({ name: e.item.name, activeIngredient: e.draft.activeIngredient })),
    patient.allergies ?? [],
  );

  const missingManualDose = entries.some((e) => e.requiresManualDoseEntry);

  return {
    isPediatric,
    hasValidWeight,
    missingWeightBlock,
    ...(missingWeightBlock
      ? {
          missingWeightMessage:
            "Sem peso, sem dose: informe o peso real do paciente (kg) no prontuário antes de calcular ou aplicar doses pediátricas.",
        }
      : {}),
    hasUnmappedPediatricItems,
    allergyConflicts,
    requiresHitlAllergyAck: allergyConflicts.length > 0,
    hasControleEspecial,
    hasAntimicrobiano,
    entries,
    items: entries.map((e) => e.item),
    canApply: !missingWeightBlock && !missingManualDose && entries.length > 0,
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
    const daysOff = Math.max(1, Math.min(180, Math.round(card.daysOff)));
    const startIso =
      card.startDateIso && /^\d{4}-\d{2}-\d{2}$/.test(card.startDateIso)
        ? card.startDateIso
        : todayIso;
    const [y, m, d] = startIso.split("-").map(Number);
    const endDateObj = new Date(y, m - 1, d + (daysOff - 1));
    const endIso = dataLocalISO(endDateObj);
    const periodText = CERTIFICATE_PERIOD_OPTIONS.includes(card.periodText)
      ? card.periodText
      : CERTIFICATE_PERIOD_OPTIONS[0];
    const safeObservations = card.observations
      .replace(CID10_EXPLICIT_RE, "[CID OMITIDO — CFM 1.658/2002]")
      .replace(CID10_UPPER_RE, "[CID OMITIDO — CFM 1.658/2002]")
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
            .replace(CID10_EXPLICIT_RE, "[CID OMITIDO — CFM 1.658/2002]")
            .replace(CID10_UPPER_RE, "[CID OMITIDO — CFM 1.658/2002]")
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

export function resolveCardGroundingLabel(
  card: PrescriptionDraftCardPayload | ExamOrderCardPayload,
): {
  kind: "curated_protocol" | "ai_suggestion";
  label: string;
} {
  if (card.groundingSource?.kind === "curated_protocol") {
    return {
      kind: "curated_protocol",
      label: card.groundingSource.label || "Protocolo Curado PresCMed",
    };
  }
  const searchSpace =
    card.cardType === "prescription_draft"
      ? card.items.map((i) => norm(i.name)).join(" ")
      : norm(card.clinicalIndication);
  const curated = UNIFIED_CLINICAL_PROTOCOLS.find((p) => searchSpace.includes(norm(p.name)));
  if (curated) {
    return { kind: "curated_protocol", label: `Protocolo Curado: ${curated.name}` };
  }
  return {
    kind: "ai_suggestion",
    label: card.groundingSource?.label || "Sugestão IA (Revisão Médica)",
  };
}

export type { DocumentImportCardPayload };
export { AI_LIMITS };
