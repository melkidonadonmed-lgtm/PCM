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

const SUS_OBJECTIVE_LAB_FIELD_ALIASES = {
  renalCreatinine: ["renalcreatinine", "creatinina", "cr"],
  renalEtfg: ["renaletfg", "etfg", "tfg", "clcr", "filtracao"],
  sinanNumber: ["sinannumber", "sinan", "notificacao"],
  symptomsStartDate: ["symptomsstartdate", "inicio", "sintomas"],
  gynecologyDum: ["gynecologydum", "dum", "menstruacao"],
} as const;

type SusObjectiveLabFieldKey = keyof typeof SUS_OBJECTIVE_LAB_FIELD_ALIASES;

const SUS_OBJECTIVE_LAB_KEYS = new Set<string>(Object.keys(SUS_OBJECTIVE_LAB_FIELD_ALIASES));

const INVALID_SUS_QUOTES = new Set<string>([
  "n/a",
  "na",
  "nao informado",
  "não informado",
  "nao consta",
  "não consta",
  "ausente",
  "desconhecido",
  "sem dados",
  "nenhum",
  "null",
  "undefined",
  "...",
  "---",
]);

const UNIT_GROUPS: ReadonlyArray<readonly string[]> = [
  ["mg", "mcg", "ug", "g", "kg"],
  ["ml", "l", "gotas", "gota"],
  ["mg/dl", "mmol/l", "ui/l", "meq/l", "ml/min"],
];

function stripHtmlTags(text: string): string {
  let prev = "";
  let cur = text;
  while (cur !== prev) {
    prev = cur;
    let out = "";
    let inTag = false;
    for (let i = 0; i < cur.length; i += 1) {
      const ch = cur[i];
      if (!inTag && ch === "<") {
        const next = cur[i + 1] ?? "";
        if (next === "/" || next === "!" || next === "?" || /[a-z]/i.test(next)) {
          inTag = true;
          continue;
        }
      }
      if (inTag) {
        if (ch === ">") inTag = false;
        continue;
      }
      out += ch;
    }
    cur = out;
  }
  return cur.replace(/\s+/g, " ").trim();
}

function normalizeMatchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function stripBrazilianThousands(text: string): string {
  return text.replace(/\b([1-9]\d{0,2}(?:\.\d{3})+)(?!\d)/g, (m) => m.replace(/\./g, ""));
}

function extractNormalizedNumbers(text: string): number[] {
  const withoutThousands = stripBrazilianThousands(text);
  const matches = withoutThousands.match(/\d+(?:[.,]\d+)?/g) ?? [];
  const nums: number[] = [];
  for (const token of matches) {
    const parsed = Number(token.replace(",", "."));
    if (Number.isFinite(parsed)) nums.push(parsed);
  }
  return nums;
}

const EXACT_DIGIT_OBJECTIVE_KEYS = new Set<SusObjectiveLabFieldKey>([
  "sinanNumber",
  "symptomsStartDate",
  "gynecologyDum",
]);

function numbersMatch(a: number, b: number, exact: boolean): boolean {
  if (exact) {
    return Math.abs(a - b) <= 1e-6;
  }
  const tol = Math.max(1e-6, Math.abs(b) * 0.005);
  return Math.abs(a - b) <= tol;
}

function isExactDigitExcerptField(rawField: string): boolean {
  const normExField = normalizeMatchText(rawField).replace(/[^a-z0-9]/g, "");
  for (const key of EXACT_DIGIT_OBJECTIVE_KEYS) {
    if (matchesSusObjectiveAlias(normExField, SUS_OBJECTIVE_LAB_FIELD_ALIASES[key])) {
      return true;
    }
  }
  return false;
}

function extractClinicalUnits(text: string): Set<string> {
  const norm = normalizeMatchText(text);
  const found = new Set<string>();
  const matches = norm.match(
    /\b(?:mg\/dl|mmol\/l|ui\/l|meq\/l|ml\/min|mcg|mg|ug|kg|ml|gotas|gota|g|l)\b/g,
  );
  if (matches) {
    for (const m of matches) found.add(m);
  }
  return found;
}

function hasClinicalUnitMismatch(value: string, sourceQuote: string): boolean {
  const valUnits = extractClinicalUnits(value);
  const quoteUnits = extractClinicalUnits(sourceQuote);
  if (valUnits.size === 0 || quoteUnits.size === 0) return false;
  for (const group of UNIT_GROUPS) {
    const vInGroup = group.filter((u) => valUnits.has(u));
    const qInGroup = group.filter((u) => quoteUnits.has(u));
    if (vInGroup.length > 0 && qInGroup.length > 0) {
      if (!vInGroup.some((u) => qInGroup.includes(u))) return true;
    }
  }
  return false;
}

function hasDecimalFactorMismatch(value: string, sourceQuote: string, exact = false): boolean {
  if (hasClinicalUnitMismatch(value, sourceQuote)) return true;
  const quoteNums = extractNormalizedNumbers(sourceQuote);
  const valueNums = extractNormalizedNumbers(value);
  if (quoteNums.length === 0 || valueNums.length === 0) return false;
  return valueNums.some((vNum) => !quoteNums.some((qNum) => numbersMatch(vNum, qNum, exact)));
}

function sanitizeSusVerifiedExcerpts(
  rawExcerpts?: readonly DocumentImportVerifiedExcerpt[],
): DocumentImportVerifiedExcerpt[] {
  if (!rawExcerpts || rawExcerpts.length === 0) return [];
  const valid: DocumentImportVerifiedExcerpt[] = [];
  for (const ex of rawExcerpts) {
    const cleanField = stripHtmlTags(ex.field ?? "");
    const cleanValue = normalizeMgText(stripHtmlTags(ex.value ?? ""));
    const cleanQuote = stripHtmlTags(ex.sourceQuote ?? "");
    const normQuote = normalizeMatchText(cleanQuote);
    if (!cleanField || normQuote.length < 2 || INVALID_SUS_QUOTES.has(normQuote)) {
      continue;
    }
    const requireExact = isExactDigitExcerptField(cleanField);
    if (hasDecimalFactorMismatch(cleanValue, cleanQuote, requireExact)) {
      continue;
    }
    valid.push({
      field: cleanField,
      value: cleanValue,
      sourceQuote: cleanQuote,
      isCriticalNumeric:
        ex.isCriticalNumeric === true ||
        /\d+[.,]\d+/.test(stripBrazilianThousands(`${cleanValue} ${cleanQuote}`)),
    });
  }
  return valid;
}

function matchesSusObjectiveAlias(normExField: string, aliases: readonly string[]): boolean {
  if (normExField.length < 2) return false;
  if (normExField.length < 3) {
    return aliases.some((alias) => normExField === alias);
  }
  return aliases.some(
    (alias) => normExField === alias || (alias.length >= 3 && normExField.includes(alias)),
  );
}

function findMatchingSusObjectiveExcerpt(
  fieldKey: SusObjectiveLabFieldKey,
  fieldValue: string,
  excerpts: readonly DocumentImportVerifiedExcerpt[],
): DocumentImportVerifiedExcerpt | undefined {
  if (excerpts.length === 0) return undefined;
  const aliases = SUS_OBJECTIVE_LAB_FIELD_ALIASES[fieldKey];
  const requireExact = EXACT_DIGIT_OBJECTIVE_KEYS.has(fieldKey);
  const normVal = normalizeMatchText(fieldValue);
  const valNums = extractNormalizedNumbers(fieldValue);

  return excerpts.find((ex) => {
    const normExField = normalizeMatchText(ex.field).replace(/[^a-z0-9]/g, "");
    if (!matchesSusObjectiveAlias(normExField, aliases)) return false;
    if (hasDecimalFactorMismatch(fieldValue, ex.sourceQuote, requireExact)) return false;

    // Ancoragem estrita exclusivamente contra ex.sourceQuote (nunca permitir auto-atesto via ex.value)
    const normQuote = normalizeMatchText(ex.sourceQuote);
    if (valNums.length > 0) {
      const quoteNums = extractNormalizedNumbers(ex.sourceQuote);
      if (quoteNums.length === 0) return false;
      return valNums.every((vNum) =>
        quoteNums.some((qNum) => numbersMatch(vNum, qNum, requireExact)),
      );
    }

    return normVal.length >= 2 && normQuote.includes(normVal);
  });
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

  const bedMismatch = Boolean(requestedBedId && activeBedId && requestedBedId !== activeBedId);
  const targetBedId = activeBedId;
  const targetWardAndBed = activeBed?.wardAndBed || stripHtmlTags(card.wardAndBed ?? "");

  let blockReason: string | undefined;
  if (!activeBedId) {
    blockReason = "Nenhum leito hospitalar ativo selecionado para aplicar esta atualização.";
  } else if (bedMismatch) {
    blockReason = `Ação direcionada a outro leito (${requestedBedId}); selecione o leito correspondente antes de aplicar.`;
  } else if (!hasAction) {
    blockReason = "Nenhuma alteração válida de evolução, conduta ou pendência foi proposta.";
  }

  return {
    targetBedId,
    targetWardAndBed,
    patch,
    hasAction,
    bedMismatch,
    ...(blockReason ? { blockReason } : {}),
    canApply: !blockReason,
  };
}
