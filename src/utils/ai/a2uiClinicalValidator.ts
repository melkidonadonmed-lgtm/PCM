import {
  AI_LIMITS,
  type AiGroundingSource,
  type AiPrescriptionDraftItem,
  type AiPrescriptionEditMode,
  type DocumentImportCardPayload,
  type ExamOrderCardPayload,
  type PrescriptionDraftCardPayload,
} from "../../../shared/contracts/ai";
import { PEDIATRIC_MEDICATIONS } from "../../data/pediatricMeds";
import { UNIFIED_CLINICAL_PROTOCOLS } from "../../data/protocols";
import type { Patient, PediatricMedication, PrescriptionItem } from "../../types";
import { dataLocalISO } from "../documentoClinico";
import { buildDosePrescriptionText, calculatePediatricDose } from "../doseCalculator";
import { classificarReceita, escalarRegimeItem } from "../isSpecialControlOrAntibiotic";
import {
  type AllergyConflictAlert,
  type AllergyMergeResult,
  detectAllergyConflicts,
  mergePatientAllergiesAppendOnly,
} from "./a2uiAllergySafety";
import {
  buildEffectiveImportPatient,
  buildReportedResultsHtml,
  type ClassifiedImportedExams,
  classifyImportedExams,
  createUniqueAiItemId,
  formatReportedResultsText,
  mergeImportedPatient,
  type ValidatedFreeDocumentResult,
  validateCertificateOrReferralCard,
  validateExamOrderCard,
  validateFreeDocumentA4Card,
} from "./a2uiDocumentHelpers";

export type {
  AllergyConflictAlert,
  AllergyMergeResult,
  ClassifiedImportedExams,
  DocumentImportCardPayload,
  ValidatedFreeDocumentResult,
};
export {
  AI_LIMITS,
  buildEffectiveImportPatient,
  buildReportedResultsHtml,
  classifyImportedExams,
  detectAllergyConflicts,
  formatReportedResultsText,
  mergeImportedPatient,
  mergePatientAllergiesAppendOnly,
  validateCertificateOrReferralCard,
  validateExamOrderCard,
  validateFreeDocumentA4Card,
};

export interface PrescriptionInlineEdit {
  quantity?: string;
  durationDays?: number | "" | null;
  doseCalculatedText?: string;
  instructions?: string;
  frequencyText?: string;
  route?: string;
  isContinuous?: boolean;
}

export interface ValidatedPrescriptionItemEntry {
  draft: AiPrescriptionDraftItem;
  item: PrescriptionItem;
  isPediatricMatched: boolean;
  unmappedPediatricItem: boolean;
  requiresManualDoseEntry: boolean;
}

export interface ValidatedPrescriptionDraftResult {
  mode: AiPrescriptionEditMode;
  removeItemIds: string[];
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

const NOTIFICATION_MENTION_RE =
  /(?:[^.!?\n]*?(?:notifica[cç][aã]o\s+de\s+receita|talon[aá]rio\s+(?:amarelo|azul|branco)|receita\s+(?:amarela|azul)(?:\s+(?:tipo\s+)?[ab])?)[^.!?\n]*[.!?]?)/gi;
const PEDIATRIC_HINT_RE =
  /(?:\/kg|mg\/kg|gotas|xarope|suspens[aã]o|solu[cç][aã]o\s+oral|pedi[aá]tric|lactente|rec[eé]m-?nascido|\brn\b|\bmeses\b)/i;

function norm(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function resolveDurationDays(
  edited: number | "" | null | undefined,
  fallback: number | undefined,
): number | undefined {
  if (edited === "" || edited === null) {
    return undefined;
  }
  if (typeof edited === "number" && Number.isFinite(edited) && edited > 0) {
    return Math.min(365, Math.max(1, Math.round(edited)));
  }
  if (typeof fallback === "number" && Number.isFinite(fallback) && fallback > 0) {
    return Math.min(365, Math.max(1, Math.round(fallback)));
  }
  return undefined;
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
 * Valida rascunho de prescrição A2UI com todas as travas YMYL, modos de edição
 * (`append` | `replace` | `update_items` | `remove_items`), `inlineEdits` travados
 * para pediatria mapeada e decisões HITL #1 e #2.
 */
export function validatePrescriptionDraftCard(
  card: PrescriptionDraftCardPayload,
  patient: Patient,
  manualDoseOverrides: Record<number, string> = {},
  inlineEdits: Record<number, PrescriptionInlineEdit> = {},
): ValidatedPrescriptionDraftResult {
  const mode: AiPrescriptionEditMode = card.mode ?? "append";
  const removeItemIds = Array.from(
    new Set((card.removeItemIds ?? []).map((id) => id.trim()).filter(Boolean)),
  );
  const isRemoveMode = mode === "remove_items";

  const isPediatric = deriveIsPediatric(patient, isRemoveMode ? [] : card.items);
  const hasValidWeight =
    Number.isFinite(patient.weightKg) && patient.weightKg > 0 && patient.weightKg <= 400;

  if (isRemoveMode) {
    return {
      mode,
      removeItemIds,
      isPediatric,
      hasValidWeight,
      missingWeightBlock: false,
      hasUnmappedPediatricItems: false,
      allergyConflicts: [],
      requiresHitlAllergyAck: false,
      hasControleEspecial: false,
      hasAntimicrobiano: false,
      entries: [],
      items: [],
      canApply: removeItemIds.length > 0,
    };
  }

  const missingWeightBlock = isPediatric && !hasValidWeight;

  const entries: ValidatedPrescriptionItemEntry[] = [];
  let hasUnmappedPediatricItems = false;
  let hasControleEspecial = false;
  let hasAntimicrobiano = false;

  card.items.forEach((draft, idx) => {
    const edit = inlineEdits[idx];
    const activeIngredient = draft.activeIngredient.trim() || draft.name.trim();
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
      // Trava YMYL: em pediatria mapeada, doseCalculatedText vem exclusivamente de calculatePediatricDose;
      // inlineEdits pode alterar apenas quantity e durationDays (refletido nas instruções A4).
      const calc = calculatePediatricDose(curatedPed, patient.weightKg);
      const calculatedText =
        curatedPed.unitType === "drops" && calc.calculatedDrops !== undefined
          ? `${calc.calculatedDrops} ${calc.calculatedDrops === 1 ? "gota" : "gotas"} (${calc.volumeText})`
          : calc.volumeText !== "-"
            ? `${calc.volumeText} (${calc.rawDoseText})`
            : calc.rawDoseText;
      const resolvedDuration = resolveDurationDays(
        edit?.durationDays,
        curatedPed.defaultDays ?? draft.durationDays,
      );
      const formattedInstructions = buildDosePrescriptionText({
        dosePhrase: calc.dosePhrase,
        route: curatedPed.route,
        frequencyText: curatedPed.frequency,
        durationDays: resolvedDuration,
      });

      baseItem = {
        id: createUniqueAiItemId("ai-rx", idx),
        name: curatedPed.name,
        presentation: curatedPed.presentation,
        route: curatedPed.route,
        quantity: edit?.quantity?.trim() || draft.quantity.trim() || "1 frasco",
        doseCalculatedText: normalizeMgText(calculatedText),
        frequencyText: curatedPed.frequency,
        scheduleInterval: curatedPed.frequency,
        scheduleTimes: [],
        durationDays: resolvedDuration,
        instructions: formattedInstructions,
        isContinuous: Boolean(draft.isContinuous),
        isSpecialControl: curatedPed.isSpecialControl,
        calculatedFromWeight: patient.weightKg,
      };
    } else if (isUnmappedPed) {
      // Decisão HITL #1: fármaco fora do catálogo pediátrico curado -> zera cálculo da LLM
      hasUnmappedPediatricItems = true;
      const manualDose = missingWeightBlock ? "" : normalizeMgText(manualDoseOverrides[idx] ?? "");
      baseItem = {
        id: createUniqueAiItemId("ai-rx", idx),
        name: ensureNameIncludesDcb(draft.name),
        presentation: normalizeMgText(draft.presentation),
        route: draft.route || "Oral",
        quantity: edit?.quantity?.trim() || draft.quantity || "1 unidade",
        doseCalculatedText: manualDose,
        frequencyText: draft.frequencyText,
        scheduleInterval: "Conforme posologia",
        scheduleTimes: [],
        durationDays: resolveDurationDays(edit?.durationDays, draft.durationDays),
        instructions: missingWeightBlock
          ? "Peso ausente — informe o peso real (kg) antes de calcular ou aplicar a dose pediátrica."
          : manualDose
            ? edit?.instructions?.trim()
              ? sanitizeInstructions(edit.instructions)
              : `Dose conferida manualmente: ${manualDose}.`
            : "Dose pediátrica fora do catálogo curado — definir manualmente pelo prescritor.",
        isContinuous: Boolean(draft.isContinuous),
      };
    } else {
      const rawDose =
        edit?.doseCalculatedText !== undefined ? edit.doseCalculatedText : draft.doseCalculatedText;
      const rawInstructions =
        edit?.instructions !== undefined ? edit.instructions : draft.instructions;
      baseItem = {
        id: createUniqueAiItemId("ai-rx", idx),
        name: ensureNameIncludesDcb(draft.name),
        presentation: normalizeMgText(draft.presentation),
        route: missingWeightBlock
          ? draft.route || "Oral"
          : edit?.route?.trim() || draft.route || "Oral",
        quantity: edit?.quantity?.trim() || draft.quantity || "1 caixa",
        doseCalculatedText: missingWeightBlock ? "" : normalizeMgText(rawDose),
        frequencyText: missingWeightBlock
          ? draft.frequencyText
          : edit?.frequencyText?.trim() || draft.frequencyText,
        scheduleInterval: draft.scheduleInterval?.trim() || "Conforme posologia",
        scheduleTimes: [],
        durationDays: resolveDurationDays(edit?.durationDays, draft.durationDays),
        instructions: missingWeightBlock
          ? "Peso ausente — informe o peso real (kg) antes de calcular ou aplicar a dose pediátrica."
          : sanitizeInstructions(rawInstructions),
        isContinuous:
          edit?.isContinuous !== undefined
            ? Boolean(edit.isContinuous)
            : Boolean(draft.isContinuous),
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
  const canApply = isRemoveMode
    ? removeItemIds.length > 0
    : !missingWeightBlock && !missingManualDose && entries.length > 0;

  return {
    mode,
    removeItemIds,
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
    canApply,
  };
}

export function resolveCardGroundingLabel(
  card: PrescriptionDraftCardPayload | ExamOrderCardPayload,
): {
  kind: AiGroundingSource["kind"];
  label: string;
} {
  if (card.groundingSource?.kind === "curated_protocol") {
    return {
      kind: "curated_protocol",
      label: card.groundingSource.label || "Protocolo Curado PresCMed",
    };
  }
  if (card.groundingSource?.kind === "web_evidence") {
    return {
      kind: "web_evidence",
      label: "Baseado em busca web — conferir bula/protocolo",
    };
  }
  if (card.cardType === "prescription_draft") {
    const searchSpace = card.items.map((i) => norm(i.name)).join(" ");
    const curated = UNIFIED_CLINICAL_PROTOCOLS.find((p) => searchSpace.includes(norm(p.name)));
    if (curated) {
      return { kind: "curated_protocol", label: `Protocolo Curado: ${curated.name}` };
    }
  }
  return {
    kind: "ai_suggestion",
    label: card.groundingSource?.label || "Sugestão IA (Revisão Médica)",
  };
}
