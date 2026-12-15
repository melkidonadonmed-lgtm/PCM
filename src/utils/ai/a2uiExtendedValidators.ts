import type {
  AiSusDocumentId,
  ClinicalScoreCardPayload,
  DocumentImportVerifiedExcerpt,
  HospitalActionCardPayload,
  SusFormDraftCardPayload,
} from "../../../shared/contracts/ai";
import type { HospitalBedActionPatch } from "../../contexts/clinicalSessionBridgeHelpers";
import type { HospitalBedPatientRecord } from "../../core/domain/clinicalEntities";
import { getManifestItemByIdOrSlug } from "../../data/scores/scoreboardManifest";
import { SUS_DOCUMENTS_CATALOG } from "../../data/susDocumentsCatalog";
import type {
  ApacSecondaryProcedureRow,
  LmeMedicationRow,
  SusDocumentId,
  SusFilledFormData,
} from "../../types";
import type { ManifestItem } from "../scores/scoreTypes";
import { normalizeMgText } from "./a2uiClinicalValidator";
import {
  findMatchingSusObjectiveExcerpt,
  normalizeMatchText,
  SUS_OBJECTIVE_LAB_KEYS,
  type SusObjectiveLabFieldKey,
  sanitizeSusVerifiedExcerpts,
  stripHtmlTags,
} from "./susObjectiveMatcher";

export interface ValidatedSusFormDraftResult {
  docId: SusDocumentId;
  docTitle: string;
  docShortTitle: string;
  safeFields: Partial<SusFilledFormData>;
  safeLmeMedications: LmeMedicationRow[];
  verifiedExcerpts: DocumentImportVerifiedExcerpt[];
  strippedFields: string[];
  existingConflictKeys: string[];
  requiresNumericAck: boolean;
  canApply: boolean;
}

export interface ValidatedClinicalScoreResult {
  valid: boolean;
  canApply: boolean;
  calculatorId: string;
  acronym: string;
  name: string;
  rationale: string;
  suggestedInputs: Record<string, string | number | boolean>;
  manifestItem?: ManifestItem;
  errorReason?: string;
}

export interface ValidatedHospitalActionResult {
  targetBedId: string;
  targetWardAndBed: string;
  patch: HospitalBedActionPatch;
  hasAction: boolean;
  bedMismatch: boolean;
  missingBedReference: boolean;
  requiresBedBindingConfirmation: boolean;
  targetBindingWarning?: string;
  blockReason?: string;
  canApply: boolean;
}

const SUS_REGULATORY_STRING_KEYS = new Set<string>([
  "sigtapCode",
  "procedureName",
  "procedureQuantity",
  "cid10Code",
  "cid10Description",
  "cid10Secondary",
  "cid10AssociatedCauses",
  "clinicalJustification",
  "gynecologyPreviousExam",
  "specimenType",
  "tuberculosisSymptomsDuration",
  "lmeMedicationName",
  "lmeMedicationPosology",
  "lmeMedicationQuantityMonthly",
  "lmePreviousTreatmentReport",
]);

function normalizeWardAndBed(value: string): string {
  return normalizeMatchText(value)
    .replace(/^(?:ef\/lt|leito)\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeLmeQuantities(raw: readonly string[] | undefined): string[] {
  const out: string[] = [];
  for (let i = 0; i < 6; i += 1) {
    out.push(stripHtmlTags(raw?.[i] ?? ""));
  }
  return out;
}

/**
 * Valida rascunho A2UI de Guia SUS aplicando a trava YMYL `susSemDadosInventados`:
 * - Descarta SEMPRE chaves de PII/identificação (paciente, médico, responsável).
 * - Campos objetivos/lab/vigilância só passam quando ancorados literalmente em `verifiedExcerpts.sourceQuote`.
 * - Exige `requiresNumericAck: true` sempre que houver campo objetivo/numérico verificado.
 */
export function validateSusFormDraftCard(
  card: SusFormDraftCardPayload,
  currentSusData?: Partial<SusFilledFormData>,
): ValidatedSusFormDraftResult {
  const catalogDoc = SUS_DOCUMENTS_CATALOG.find((d) => d.id === card.docId);
  const resolvedDocId: SusDocumentId = catalogDoc?.id ?? (card.docId as AiSusDocumentId);

  if (!catalogDoc) {
    return {
      docId: resolvedDocId,
      docTitle: "Guia SUS não reconhecida",
      docShortTitle: "Guia SUS inválida",
      safeFields: {},
      safeLmeMedications: [],
      verifiedExcerpts: [],
      strippedFields: ["docId"],
      existingConflictKeys: [],
      requiresNumericAck: false,
      canApply: false,
    };
  }

  const strippedSet = new Set<string>();
  const safeFields: Partial<SusFilledFormData> = {};
  const survivingExcerpts = sanitizeSusVerifiedExcerpts(card.verifiedExcerpts);
  const backingExcerpts: DocumentImportVerifiedExcerpt[] = [];
  let hasVerifiedObjectiveField = false;

  const rawEntries = Object.entries((card.fields ?? {}) as Record<string, unknown>);
  for (const [key, rawVal] of rawEntries) {
    if (rawVal === undefined || rawVal === null) continue;

    if (SUS_OBJECTIVE_LAB_KEYS.has(key)) {
      if (typeof rawVal !== "string") {
        strippedSet.add(key);
        continue;
      }
      const cleanedVal = stripHtmlTags(rawVal);
      if (!cleanedVal) continue;
      const matchedExcerpt = findMatchingSusObjectiveExcerpt(
        key as SusObjectiveLabFieldKey,
        cleanedVal,
        survivingExcerpts,
      );
      if (matchedExcerpt) {
        (safeFields as Record<string, unknown>)[key] = cleanedVal;
        hasVerifiedObjectiveField = true;
        if (!backingExcerpts.includes(matchedExcerpt)) {
          backingExcerpts.push(matchedExcerpt);
        }
      } else {
        strippedSet.add(key);
      }
      continue;
    }

    if (SUS_REGULATORY_STRING_KEYS.has(key)) {
      if (typeof rawVal !== "string") {
        strippedSet.add(key);
        continue;
      }
      const cleaned =
        key === "lmeMedicationPosology"
          ? normalizeMgText(stripHtmlTags(rawVal))
          : stripHtmlTags(rawVal);
      if (cleaned) {
        (safeFields as Record<string, unknown>)[key] = cleaned;
      }
      continue;
    }

    if (key === "isContrastNeeded") {
      if (typeof rawVal === "boolean") {
        safeFields.isContrastNeeded = rawVal;
      } else {
        strippedSet.add(key);
      }
      continue;
    }

    if (key === "lmePreviousTreatment" || key === "lmeIncapable") {
      if (rawVal === "nao" || rawVal === "sim") {
        safeFields[key] = rawVal;
      } else if (rawVal !== "") {
        strippedSet.add(key);
      }
      continue;
    }

    if (key === "apacSecondaryProcedures") {
      if (Array.isArray(rawVal)) {
        const cleanRows: ApacSecondaryProcedureRow[] = [];
        for (const item of rawVal.slice(0, 5)) {
          if (!item || typeof item !== "object") continue;
          const rec = item as Record<string, unknown>;
          const sigtapCode =
            typeof rec.sigtapCode === "string" ? stripHtmlTags(rec.sigtapCode) : "";
          const procedureName =
            typeof rec.procedureName === "string" ? stripHtmlTags(rec.procedureName) : "";
          const quantity =
            typeof rec.quantity === "string" ? stripHtmlTags(rec.quantity) : undefined;
          if (sigtapCode || procedureName) {
            cleanRows.push({
              sigtapCode,
              procedureName,
              ...(quantity ? { quantity } : {}),
            });
          }
        }
        if (cleanRows.length > 0) {
          safeFields.apacSecondaryProcedures = cleanRows;
        }
      } else {
        strippedSet.add(key);
      }
      continue;
    }

    // Qualquer outra chave (PII como patientName, patientCns, patientCpf, lmeResponsibleName, etc.) é descartada
    strippedSet.add(key);
  }

  const safeLmeMedications: LmeMedicationRow[] = [];
  for (const row of (card.lmeMedications ?? []).slice(0, 12)) {
    const cleanName = normalizeMgText(stripHtmlTags(row.name ?? ""));
    if (!cleanName) continue;
    safeLmeMedications.push({
      name: cleanName,
      quantities: normalizeLmeQuantities(row.quantities),
    });
  }

  const existingConflictKeys: string[] = [];
  if (currentSusData) {
    for (const key of Object.keys(safeFields) as Array<keyof SusFilledFormData>) {
      const existingVal = currentSusData[key];
      if (typeof existingVal === "string" && existingVal.trim().length > 0) {
        existingConflictKeys.push(key);
      }
    }
  }

  const requiresNumericAck = hasVerifiedObjectiveField;
  const canApply = Object.keys(safeFields).length > 0 || safeLmeMedications.length > 0;

  return {
    docId: catalogDoc.id,
    docTitle: catalogDoc.title,
    docShortTitle: catalogDoc.shortTitle,
    safeFields,
    safeLmeMedications,
    verifiedExcerpts: backingExcerpts,
    strippedFields: Array.from(strippedSet),
    existingConflictKeys,
    requiresNumericAck,
    canApply,
  };
}

/**
 * Valida `calculatorId` de um card de Escore Clínico CDSS contra os 114 escores canônicos
 * de `SCOREBOARD_MANIFEST`.
 */
export function validateClinicalScoreCard(
  card: ClinicalScoreCardPayload,
): ValidatedClinicalScoreResult {
  const rawId = stripHtmlTags(card.calculatorId ?? "");
  const manifestItem = getManifestItemByIdOrSlug(rawId);

  if (!manifestItem) {
    return {
      valid: false,
      canApply: false,
      calculatorId: rawId,
      acronym: stripHtmlTags(card.acronym ?? ""),
      name: stripHtmlTags(card.name ?? ""),
      rationale: stripHtmlTags(card.rationale ?? ""),
      suggestedInputs: {},
      errorReason: `Calculadora "${rawId || "(vazio)"}" não encontrada no catálogo oficial de escores CDSS do PresCMed.`,
    };
  }

  const suggestedInputs: Record<string, string | number | boolean> = {};
  if (card.suggestedInputs && typeof card.suggestedInputs === "object") {
    for (const [k, v] of Object.entries(card.suggestedInputs).slice(0, 30)) {
      const cleanKey = stripHtmlTags(k);
      if (!cleanKey) continue;
      if (typeof v === "string") {
        const cleanVal = stripHtmlTags(v);
        if (cleanVal) suggestedInputs[cleanKey] = cleanVal;
      } else if (typeof v === "number" && Number.isFinite(v)) {
        suggestedInputs[cleanKey] = v;
      } else if (typeof v === "boolean") {
        suggestedInputs[cleanKey] = v;
      }
    }
  }

  return {
    valid: true,
    canApply: true,
    calculatorId: manifestItem.id,
    acronym: manifestItem.acronym,
    name: manifestItem.name,
    rationale: stripHtmlTags(card.rationale ?? ""),
    suggestedInputs,
    manifestItem,
  };
}

/**
 * Valida alterações propostas pela IA em um leito hospitalar (evolução, conduta e pendências),
 * impedindo mutação cross-patient e ações vazias.
 */
export function validateHospitalActionCard(
  card: HospitalActionCardPayload,
  activeBed?: HospitalBedPatientRecord | null,
): ValidatedHospitalActionResult {
  const requestedBedId = stripHtmlTags(card.bedId ?? "");
  const activeBedId = activeBed?.id ?? "";

  const evolutionAppendText = card.evolutionAppendText
    ? normalizeMgText(stripHtmlTags(card.evolutionAppendText))
    : undefined;
  const conductUpdateText = card.conductUpdateText
    ? card.conductUpdateText
        .split(/\r?\n/)
        .map((line) => normalizeMgText(stripHtmlTags(line)))
        .filter(Boolean)
        .join("\n")
    : undefined;
  const addPendingItems = (card.addPendingItems ?? [])
    .map((item) => normalizeMgText(stripHtmlTags(item)))
    .filter(Boolean);
  const completePendingItems = (card.completePendingItems ?? [])
    .map((item) => normalizeMgText(stripHtmlTags(item)))
    .filter(Boolean);

  const patch: HospitalBedActionPatch = {
    ...(evolutionAppendText ? { evolutionAppendText } : {}),
    ...(conductUpdateText ? { conductUpdateText } : {}),
    ...(addPendingItems.length > 0 ? { addPendingItems } : {}),
    ...(completePendingItems.length > 0 ? { completePendingItems } : {}),
  };

  const hasAction = Boolean(
    patch.evolutionAppendText ||
      patch.conductUpdateText ||
      (patch.addPendingItems && patch.addPendingItems.length > 0) ||
      (patch.completePendingItems && patch.completePendingItems.length > 0),
  );

  const requestedWardAndBed = stripHtmlTags(card.wardAndBed ?? "");
  const bedIdMismatch = Boolean(requestedBedId && activeBedId && requestedBedId !== activeBedId);
  const wardMismatch = Boolean(
    requestedWardAndBed &&
      activeBed?.wardAndBed &&
      normalizeWardAndBed(requestedWardAndBed) !== normalizeWardAndBed(activeBed.wardAndBed),
  );
  const bedMismatch = bedIdMismatch || wardMismatch;
  const missingBedReference = Boolean(activeBedId && !requestedBedId && !requestedWardAndBed);
  const targetBedId = activeBedId;
  const targetWardAndBed = activeBed?.wardAndBed || requestedWardAndBed;
  const targetBindingWarning = missingBedReference
    ? `A IA omitiu a identificação do leito de destino; confirme explicitamente que esta atualização pertence ao Leito ${activeBed?.wardAndBed || activeBedId} antes de aplicar.`
    : undefined;

  let blockReason: string | undefined;
  if (!activeBedId) {
    blockReason = "Nenhum leito hospitalar ativo selecionado para aplicar esta atualização.";
  } else if (bedMismatch) {
    const requestedRef =
      requestedWardAndBed && requestedBedId
        ? `${requestedWardAndBed} (${requestedBedId})`
        : requestedWardAndBed || requestedBedId;
    blockReason = `Ação direcionada a outro leito (${requestedRef}); selecione o leito correspondente antes de aplicar.`;
  } else if (!hasAction) {
    blockReason = "Nenhuma alteração válida de evolução, conduta ou pendência foi proposta.";
  }

  return {
    targetBedId,
    targetWardAndBed,
    patch,
    hasAction,
    bedMismatch,
    missingBedReference,
    requiresBedBindingConfirmation: missingBedReference,
    ...(targetBindingWarning ? { targetBindingWarning } : {}),
    ...(blockReason ? { blockReason } : {}),
    canApply: !blockReason,
  };
}
