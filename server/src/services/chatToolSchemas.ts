import { z } from "zod";
import {
  type A2uiCardPayload,
  AI_LIMITS,
  type AiChatStreamRequest,
  type AiChatTurnStep,
  type AiGroundingSource,
  type AiSusDocumentId,
  type AiSusFormFields,
  CERTIFICATE_PERIOD_OPTIONS,
  type CertificateReferralCardPayload,
  type ClinicalScoreCardPayload,
  type DocumentImportVerifiedExcerpt,
  type ExamOrderCardPayload,
  type FreeDocumentA4CardPayload,
  type HospitalActionCardPayload,
  type PrescriptionDraftCardPayload,
  type SusFormDraftCardPayload,
} from "../../../shared/contracts/ai.js";
import { lookupClinicalScores } from "../data/clinicalCatalogIndex.js";
import { ApiError } from "../middleware/errors.js";
import {
  hasDecimalFactorMismatch,
  normalizeClinicalDosageText,
  validateDocumentImportResult,
} from "./documentImportValidator.js";

export type ValidateToolCallResult =
  | { ok: true; card: A2uiCardPayload; strippedFields?: string[] }
  | { ok: false; errorSummary: string };

export interface ValidateToolCallOptions {
  enableGrounding?: boolean;
  hasCuratedCatalogMatch?: boolean;
}

const SUS_DOCUMENT_IDS = [
  "apac_principal",
  "apac_complementar",
  "sisreg_guia",
  "lme_medicamentos",
  "siscan_citopatologico",
  "gal_lacen_geral",
  "siscan_histopatologico",
  "siscan_mamografia",
  "gal_trm_tb",
] as const satisfies readonly AiSusDocumentId[];

const historyTurnSchema = z.object({
  role: z.enum(["user", "model"]),
  text: z.string().max(AI_LIMITS.MAX_HISTORY_CHARS),
  createdAtIso: z.string().min(1).max(60),
  cards: z.array(z.record(z.string(), z.unknown())).max(10).optional(),
});

const activePrescriptionItemSummarySchema = z.object({
  id: z.string().trim().min(1).max(80),
  name: z.string().trim().min(1).max(200),
  presentation: z.string().trim().max(200).optional(),
  route: z.string().trim().max(80).optional(),
  quantity: z.string().trim().max(100).optional(),
  doseCalculatedText: z.string().trim().max(200).optional(),
  instructions: z.string().trim().max(600).optional(),
  regimeReceita: z.string().trim().max(60).optional(),
});

const selectedExamSummarySchema = z.object({
  name: z.string().trim().min(1).max(200),
  category: z.string().trim().max(100).optional(),
  urgency: z.string().trim().max(40).optional(),
});

const activeDocumentSummarySchema = z.object({
  kind: z.enum(["certificate", "referral", "editor_a4", "sus", "hospital_bed", "score"]),
  id: z.string().trim().max(100).optional(),
  title: z.string().trim().max(200).optional(),
  excerpt: z.string().trim().max(3000).optional(),
});

const activeHospitalBedContextSchema = z.object({
  wardAndBed: z.string().trim().min(1).max(120),
  stayDays: z.number().int().min(0).max(3650).optional(),
  specialtyTemplate: z.string().trim().max(120).optional(),
  allergiesText: z.string().trim().max(300).optional(),
  diagnosticHypotheses: z.array(z.string().trim().min(1).max(200)).max(15).optional(),
  latestLabDeltas: z.array(z.string().trim().min(1).max(240)).max(25).optional(),
  latestScores: z.array(z.string().trim().min(1).max(160)).max(15).optional(),
  pendingItems: z.array(z.string().trim().min(1).max(240)).max(25).optional(),
  activeConductSummary: z.string().trim().max(1500).optional(),
});

const clinicalContextSchema = z
  .object({
    patientAgeText: z.string().trim().max(40).optional(),
    patientWeightKg: z.number().finite().positive().max(400).optional(),
    patientSex: z.enum(["", "M", "F"]).optional(),
    patientAllergies: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
    activePrescriptionCount: z.number().int().min(0).max(50).optional(),
    activeTab: z.string().trim().max(40).optional(),
    activePrescriptionItems: z.array(activePrescriptionItemSummarySchema).max(25).optional(),
    selectedExams: z.array(selectedExamSummarySchema).max(30).optional(),
    activeDocumentSummary: activeDocumentSummarySchema.optional(),
    activeHospitalBedContext: activeHospitalBedContextSchema.optional(),
  })
  .optional();

const chatStreamRequestSchema = z.object({
  sessionId: z.string().trim().min(1).max(80),
  message: z.string().trim().min(1).max(8000),
  history: z.array(historyTurnSchema).max(40).default([]),
  enableGrounding: z.boolean().optional().default(false),
  reasoningMode: z.enum(["fast", "deep"]).optional().default("fast"),
  surface: z.enum(["nuwa_global", "hospital_bed"]).optional().default("nuwa_global"),
  clinicalContext: clinicalContextSchema,
});

const groundingSourceSchema = z
  .object({
    kind: z.enum(["curated_protocol", "web_evidence", "ai_suggestion"]),
    label: z.string().trim().min(1).max(160),
    reference: z.string().trim().max(240).optional(),
  })
  .optional();

const prescriptionItemToolSchema = z.object({
  targetItemId: z.string().trim().min(1).max(80).optional(),
  name: z.string().trim().min(1).max(200),
  activeIngredient: z.string().trim().max(200).optional().default(""),
  presentation: z.string().trim().max(200).optional().default(""),
  route: z.string().trim().max(80).optional().default("Oral"),
  quantity: z.string().trim().max(100).optional().default("1 unidade"),
  doseCalculatedText: z.string().trim().max(200).optional().default(""),
  frequencyText: z.string().trim().max(200).optional().default(""),
  scheduleInterval: z.string().trim().max(80).optional().default("Conforme posologia"),
  durationDays: z.number().int().min(1).max(365).optional(),
  instructions: z.string().trim().max(1000).optional().default(""),
  isContinuous: z.boolean().optional().default(false),
  pediatricMedId: z.string().trim().max(100).optional(),
  unmappedPediatricItem: z.boolean().optional(),
  requiresWeightVerification: z.boolean().optional(),
});

const prescriptionDraftToolSchema = z.object({
  mode: z.enum(["append", "replace", "update_items", "remove_items"]).optional(),
  removeItemIds: z.array(z.string().trim().min(1).max(80)).max(25).optional(),
  items: z.array(prescriptionItemToolSchema).max(25),
  clinicalRationale: z.string().trim().max(600).optional(),
  groundingSource: groundingSourceSchema,
});

const examOrderToolSchema = z.object({
  exams: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(200),
        category: z.string().trim().max(100).optional().default("Laboratorial"),
        urgency: z.enum(["routine", "urgent"]).optional().default("routine"),
      }),
    )
    .min(1)
    .max(30),
  clinicalIndication: z.string().trim().min(1).max(600),
  groundingSource: groundingSourceSchema,
});

const certificateToolSchema = z.object({
  kind: z.literal("certificate"),
  daysOff: z.number().int().min(1).max(180),
  startDateIso: z.string().trim().max(20).optional(),
  periodText: z.string().trim().max(200).optional(),
  suggestedCid10Code: z.string().trim().max(20).optional(),
  suggestedCid10Description: z.string().trim().max(200).optional(),
  observations: z.string().trim().max(800).optional().default(""),
});

const referralToolSchema = z.object({
  kind: z.literal("referral"),
  destinationSpecialty: z.string().trim().min(1).max(160),
  destinationInstitution: z.string().trim().max(200).optional(),
  priority: z.enum(["eletivo", "prioritario", "urgente"]).optional().default("eletivo"),
  reason: z.string().trim().min(1).max(500),
  clinicalSummary: z.string().trim().min(1).max(1200),
  relevantExams: z.string().trim().max(600).optional(),
  hypothesisCID: z.string().trim().max(20).optional(),
});

const certificateOrReferralToolSchema = z.discriminatedUnion("kind", [
  certificateToolSchema,
  referralToolSchema,
]);

const freeDocumentA4ToolSchema = z.object({
  mode: z.enum(["new", "revise_current"]).optional(),
  title: z.string().trim().min(1).max(160),
  documentKind: z
    .enum(["report", "declaration", "medical_opinion", "other"])
    .optional()
    .default("other"),
  sections: z
    .array(
      z.object({
        heading: z.string().trim().max(160).optional(),
        paragraphs: z.array(z.string().trim().min(1).max(1500)).min(1).max(20),
        bullets: z.array(z.string().trim().min(1).max(400)).max(25).optional(),
      }),
    )
    .min(1)
    .max(15),
});

const verifiedExcerptSchema = z.object({
  field: z.string().trim().min(1).max(120),
  value: z.string().trim().min(1).max(400),
  sourceQuote: z.string().trim().min(2).max(500),
  isCriticalNumeric: z.boolean().optional(),
});

const susSecondaryProcedureSchema = z.object({
  sigtapCode: z.string().trim().min(1).max(30),
  procedureName: z.string().trim().min(1).max(240),
  quantity: z.string().trim().max(20).optional(),
});

const susLmeMedicationRowSchema = z.object({
  name: z.string().trim().min(1).max(200),
  quantities: z.array(z.string().trim().max(30)).max(12),
});

const susFormFieldsSchema = z.object({
  sigtapCode: z.string().trim().max(30).optional(),
  procedureName: z.string().trim().max(240).optional(),
  procedureQuantity: z.string().trim().max(20).optional(),
  cid10Code: z.string().trim().max(20).optional(),
  cid10Description: z.string().trim().max(240).optional(),
  cid10Secondary: z.string().trim().max(40).optional(),
  cid10AssociatedCauses: z.string().trim().max(160).optional(),
  clinicalJustification: z.string().trim().max(2500).optional(),
  sinanNumber: z.string().trim().max(60).optional(),
  symptomsStartDate: z.string().trim().max(40).optional(),
  renalCreatinine: z.string().trim().max(60).optional(),
  renalEtfg: z.string().trim().max(60).optional(),
  isContrastNeeded: z.boolean().optional(),
  gynecologyDum: z.string().trim().max(40).optional(),
  gynecologyPreviousExam: z.string().trim().max(200).optional(),
  specimenType: z.string().trim().max(200).optional(),
  tuberculosisSymptomsDuration: z.string().trim().max(120).optional(),
  lmeMedicationName: z.string().trim().max(200).optional(),
  lmeMedicationPosology: z.string().trim().max(500).optional(),
  lmeMedicationQuantityMonthly: z.string().trim().max(60).optional(),
  lmePreviousTreatment: z.enum(["", "nao", "sim"]).optional(),
  lmePreviousTreatmentReport: z.string().trim().max(1000).optional(),
  lmeIncapable: z.enum(["", "nao", "sim"]).optional(),
  lmeResponsibleName: z.string().trim().max(160).optional(),
  apacSecondaryProcedures: z.array(susSecondaryProcedureSchema).max(10).optional(),
});

const susFormToolSchema = z.object({
  docId: z.enum(SUS_DOCUMENT_IDS),
  fields: susFormFieldsSchema.default({}),
  lmeMedications: z.array(susLmeMedicationRowSchema).max(12).optional(),
  verifiedExcerpts: z.array(verifiedExcerptSchema).max(60).optional(),
  clinicalRationale: z.string().trim().max(600).optional(),
  groundingSource: groundingSourceSchema,
});

const hospitalActionToolSchema = z.object({
  bedId: z.string().trim().min(1).max(80).optional(),
  wardAndBed: z.string().trim().min(1).max(120).optional(),
  evolutionAppendText: z.string().trim().min(1).max(3000).optional(),
  conductUpdateText: z.string().trim().min(1).max(3000).optional(),
  addPendingItems: z.array(z.string().trim().min(1).max(240)).max(20).optional(),
  completePendingItems: z.array(z.string().trim().min(1).max(240)).max(20).optional(),
  clinicalRationale: z.string().trim().max(600).optional(),
  groundingSource: groundingSourceSchema,
});

const clinicalScoreToolSchema = z.object({
  calculatorId: z.string().trim().min(1).max(100),
  acronym: z.string().trim().max(80).optional(),
  name: z.string().trim().max(180).optional(),
  rationale: z.string().trim().min(1).max(800),
  suggestedInputs: z
    .record(
      z.string().trim().min(1).max(80),
      z.union([z.string().trim().max(200), z.number().finite(), z.boolean()]),
    )
    .optional(),
});

const ALLOWED_SUS_FIELD_KEYS = new Set<string>(Object.keys(susFormFieldsSchema.shape));

const SUS_OBJECTIVE_LAB_FIELD_ALIASES = {
  renalCreatinine: ["renalcreatinine", "creatinina", "cr"],
  renalEtfg: ["renaletfg", "etfg", "tfg", "clcr", "filtracao"],
  sinanNumber: ["sinannumber", "sinan", "notificacao"],
  symptomsStartDate: ["symptomsstartdate", "inicio", "sintomas"],
  gynecologyDum: ["gynecologydum", "dum", "menstruacao"],
} as const;

type SusObjectiveLabFieldKey = keyof typeof SUS_OBJECTIVE_LAB_FIELD_ALIASES;

const INVALID_SUS_QUOTES = new Set([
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

const CID10_UPPER_RE = /\b[A-Z]\d{2}(?:\.\d{1,2})?\b/g;
const CID10_EXPLICIT_RE = /\bcid(?:-?10)?\s*[:=]?\s*[a-z]\d{2}(?:\.\d{1,2})?\b/gi;
const NOTIFICATION_MENTION_RE =
  /(?:[^.!?\n]*?(?:notifica[cç][aã]o\s+de\s+receita|talon[aá]rio\s+(?:amarelo|azul|branco)|receita\s+(?:amarela|azul)(?:\s+(?:tipo\s+)?[ab])?)[^.!?\n]*[.!?]?)/gi;
const PRESCRIPTION_REDIRECT_RE =
  /\b(?:receitu[aá]rio|receita\s+(?:m[eé]dica|simples|especial|de\s+controle|antimicrobiana|branca|azul|amarela)|prescri[cç][aã]o\s+(?:m[eé]dica|de|pedi[aá]trica|ambulatorial|hospitalar|domiciliar)|notifica[cç][aã]o\s+de\s+receita)\b/i;
const CERTIFICATE_LIKE_TITLE_RE = /\b(?:atestado|atesto|comparecimento)\b/i;

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === "object" && !Array.isArray(val);
}

function normalizeMatchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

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
        if (ch === ">") {
          inTag = false;
        }
        continue;
      }
      out += ch;
    }
    cur = out;
  }
  return cur.trim();
}

function coerceBooleanValue(val: unknown): unknown {
  if (typeof val === "boolean") return val;
  if (typeof val === "string") {
    const norm = val.trim().toLowerCase();
    if (norm === "true") return true;
    if (norm === "false") return false;
  }
  return val;
}

function coerceOptionalDurationDays(val: unknown): unknown {
  if (val === null || val === undefined || val === "") return undefined;
  let parsedNum: number | undefined;
  if (typeof val === "number" && Number.isFinite(val)) {
    parsedNum = val;
  } else if (typeof val === "string") {
    const trimmed = val.trim();
    if (/^-?\d+(?:[.,]\d+)?$/.test(trimmed)) {
      const n = Number(trimmed.replace(",", "."));
      if (Number.isFinite(n)) parsedNum = n;
    }
  }
  if (parsedNum === undefined) return val;
  if (parsedNum <= 0) return undefined;
  return Math.min(365, Math.round(parsedNum));
}

function coercePositiveIntValue(val: unknown): unknown {
  if (typeof val === "number" && Number.isFinite(val)) {
    return Math.round(val);
  }
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (/^\d+(?:[.,]\d+)?$/.test(trimmed)) {
      const n = Number(trimmed.replace(",", "."));
      if (Number.isFinite(n)) return Math.round(n);
    }
  }
  return val;
}

function formatZodErrorSummary(err: z.ZodError): string {
  return err.issues
    .slice(0, 6)
    .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
    .join("; ");
}

function applyWebGroundingSource(
  current: AiGroundingSource | undefined,
  opts?: ValidateToolCallOptions,
): AiGroundingSource | undefined {
  if (current?.kind === "curated_protocol" && opts?.hasCuratedCatalogMatch !== true) {
    if (opts?.enableGrounding) {
      return {
        kind: "web_evidence",
        label: "Baseado em busca web — conferir bula/protocolo",
        ...(current.reference ? { reference: current.reference } : {}),
      };
    }
    return {
      kind: "ai_suggestion",
      label: "Sugestão IA (Revisão Médica)",
    };
  }
  if (!opts?.enableGrounding) return current;
  if (current?.kind === "curated_protocol" && opts.hasCuratedCatalogMatch === true) {
    return current;
  }
  return {
    kind: "web_evidence",
    label: current?.label || "Baseado em busca web — conferir bula/protocolo",
    ...(current?.reference ? { reference: current.reference } : {}),
  };
}

function extractNormalizedNumbers(text: string): number[] {
  const withoutThousands = text.replace(/\b([1-9]\d{0,2}(?:\.\d{3})+)(?!\d)/g, (m) =>
    m.replace(/\./g, ""),
  );
  const matches = withoutThousands.match(/\d+(?:[.,]\d+)?/g) ?? [];
  const nums: number[] = [];
  for (const token of matches) {
    const parsed = Number(token.replace(",", "."));
    if (Number.isFinite(parsed)) {
      nums.push(parsed);
    }
  }
  return nums;
}

const EXACT_DATE_OBJECTIVE_KEYS = new Set<SusObjectiveLabFieldKey>([
  "symptomsStartDate",
  "gynecologyDum",
]);

const EXACT_DIGIT_OBJECTIVE_KEYS = new Set<SusObjectiveLabFieldKey>([
  "sinanNumber",
  "symptomsStartDate",
  "gynecologyDum",
]);

function numbersMatchWithinTolerance(a: number, b: number, exact = false): boolean {
  if (exact) {
    return Math.abs(a - b) <= 1e-6;
  }
  const tol = Math.max(1e-6, Math.abs(b) * 0.005);
  return Math.abs(a - b) <= tol;
}

function extractCanonicalDates(text: string): Array<[number, number, number]> {
  const dates: Array<[number, number, number]> = [];
  for (const m of text.matchAll(/\b(\d{4})[/-](\d{1,2})[/-](\d{1,2})\b/g)) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      dates.push([y, mo, d]);
    }
  }
  for (const m of text.matchAll(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{4})\b/g)) {
    const d = Number(m[1]);
    const mo = Number(m[2]);
    const y = Number(m[3]);
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      dates.push([y, mo, d]);
    }
  }
  return dates;
}

function hasOrderedContiguousIntSubsequence(
  needle: readonly number[],
  haystack: readonly number[],
): boolean {
  if (needle.length === 0 || needle.length > haystack.length) return false;
  for (let start = 0; start <= haystack.length - needle.length; start += 1) {
    let ok = true;
    for (let i = 0; i < needle.length; i += 1) {
      if (haystack[start + i] !== needle[i]) {
        ok = false;
        break;
      }
    }
    if (ok) return true;
  }
  return false;
}

function matchesExactDateInQuote(fieldValue: string, sourceQuote: string): boolean {
  const valDates = extractCanonicalDates(fieldValue);
  if (valDates.length > 0) {
    const quoteDates = extractCanonicalDates(sourceQuote);
    if (quoteDates.length === 0) return false;
    return valDates.every(([vy, vm, vd]) =>
      quoteDates.some(([qy, qm, qd]) => vy === qy && vm === qm && vd === qd),
    );
  }
  const valParts = (fieldValue.match(/\d+/g) ?? []).map(Number);
  const quoteParts = (sourceQuote.match(/\d+/g) ?? []).map(Number);
  return hasOrderedContiguousIntSubsequence(valParts, quoteParts);
}

function extractContiguousDigitIds(text: string): string[] {
  const matches = text.match(/\d+(?:[.-]\d+)*/g) ?? [];
  return matches.map((token) => token.replace(/[.-]/g, "")).filter((digits) => digits.length > 0);
}

function matchesExactSinanInQuote(fieldValue: string, sourceQuote: string): boolean {
  const valIds = extractContiguousDigitIds(fieldValue);
  const quoteIds = extractContiguousDigitIds(sourceQuote);
  if (valIds.length === 0 || quoteIds.length === 0) return false;
  return valIds.every((id) => quoteIds.includes(id));
}

function detectExactObjectiveKind(rawField: string): "date" | "sinan" | null {
  const normExField = normalizeMatchText(rawField).replace(/[^a-z0-9]/g, "");
  for (const key of EXACT_DATE_OBJECTIVE_KEYS) {
    if (matchesSusObjectiveAlias(normExField, SUS_OBJECTIVE_LAB_FIELD_ALIASES[key])) {
      return "date";
    }
  }
  if (matchesSusObjectiveAlias(normExField, SUS_OBJECTIVE_LAB_FIELD_ALIASES.sinanNumber)) {
    return "sinan";
  }
  return null;
}

function sanitizeSusVerifiedExcerpts(
  rawExcerpts?: z.infer<typeof verifiedExcerptSchema>[],
): DocumentImportVerifiedExcerpt[] {
  if (!rawExcerpts || rawExcerpts.length === 0) return [];
  const valid: DocumentImportVerifiedExcerpt[] = [];
  for (const ex of rawExcerpts) {
    const normQuote = normalizeMatchText(ex.sourceQuote);
    if (normQuote.length < 2 || INVALID_SUS_QUOTES.has(normQuote)) {
      continue;
    }
    const normalizedValue = normalizeClinicalDosageText(ex.value);
    const exactKind = detectExactObjectiveKind(ex.field);
    if (exactKind === "date") {
      if (!matchesExactDateInQuote(normalizedValue, ex.sourceQuote)) continue;
    } else if (exactKind === "sinan") {
      if (!matchesExactSinanInQuote(normalizedValue, ex.sourceQuote)) continue;
    } else if (hasDecimalFactorMismatch(normalizedValue, ex.sourceQuote)) {
      continue;
    }
    valid.push({
      field: ex.field,
      value: normalizedValue,
      sourceQuote: ex.sourceQuote,
      isCriticalNumeric:
        ex.isCriticalNumeric === true || /\d+[.,]\d+/.test(`${normalizedValue} ${ex.sourceQuote}`),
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

function isSusObjectiveFieldVerified(
  fieldKey: SusObjectiveLabFieldKey,
  fieldValue: string,
  excerpts: DocumentImportVerifiedExcerpt[],
): boolean {
  if (excerpts.length === 0) return false;
  const aliases = SUS_OBJECTIVE_LAB_FIELD_ALIASES[fieldKey];
  const isDateKey = EXACT_DATE_OBJECTIVE_KEYS.has(fieldKey);
  const isExactKey = EXACT_DIGIT_OBJECTIVE_KEYS.has(fieldKey);
  const normVal = normalizeMatchText(fieldValue);
  const valNums = extractNormalizedNumbers(fieldValue);

  return excerpts.some((ex) => {
    const normExField = normalizeMatchText(ex.field).replace(/[^a-z0-9]/g, "");
    if (!matchesSusObjectiveAlias(normExField, aliases)) return false;

    // Ancoragem estrita exclusivamente contra ex.sourceQuote (nunca permitir auto-atesto via ex.value)
    if (isDateKey) {
      return matchesExactDateInQuote(fieldValue, ex.sourceQuote);
    }
    if (fieldKey === "sinanNumber") {
      return matchesExactSinanInQuote(fieldValue, ex.sourceQuote);
    }
    if (hasDecimalFactorMismatch(fieldValue, ex.sourceQuote)) return false;

    const normQuote = normalizeMatchText(ex.sourceQuote);
    if (valNums.length > 0) {
      const quoteNums = extractNormalizedNumbers(ex.sourceQuote);
      if (quoteNums.length === 0) return false;
      return valNums.every((vNum) =>
        quoteNums.some((qNum) => numbersMatchWithinTolerance(vNum, qNum, isExactKey)),
      );
    }

    return normVal.length >= 2 && normQuote.includes(normVal);
  });
}

export function stripNotificationMentions(text: string): string {
  return text
    .replace(NOTIFICATION_MENTION_RE, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function redactCid10Codes(text: string): string {
  return text
    .replace(CID10_EXPLICIT_RE, "[CID OMITIDO — CFM 1.658/2002]")
    .replace(CID10_UPPER_RE, "[CID OMITIDO — CFM 1.658/2002]");
}

function resolveSafePeriodText(raw?: string): (typeof CERTIFICATE_PERIOD_OPTIONS)[number] {
  const norm = (raw ?? "").trim().toLowerCase();
  const matched = CERTIFICATE_PERIOD_OPTIONS.find(
    (opt) => opt.toLowerCase() === norm || opt.toLowerCase().includes(norm),
  );
  return matched ?? CERTIFICATE_PERIOD_OPTIONS[0];
}

function sliceServerHistory(turns: z.infer<typeof historyTurnSchema>[]): AiChatTurnStep[] {
  const recent = turns.slice(-AI_LIMITS.MAX_HISTORY_TURNS);
  const selected: AiChatTurnStep[] = [];
  let chars = 0;

  for (let i = recent.length - 1; i >= 0; i -= 1) {
    const t = recent[i];
    const len = t.text.length;
    if (selected.length > 0 && chars + len > AI_LIMITS.MAX_HISTORY_CHARS) break;
    selected.unshift({
      role: t.role,
      text: t.text.slice(0, AI_LIMITS.MAX_HISTORY_CHARS),
      createdAtIso: t.createdAtIso,
    });
    chars += len;
  }

  while (selected.length > 0 && selected[0]?.role === "model") {
    selected.shift();
  }

  // Coalesce turnos consecutivos do mesmo papel (ex.: retries ou erros de stream anteriores)
  const coalesced: AiChatTurnStep[] = [];
  for (const step of selected) {
    const prev = coalesced[coalesced.length - 1];
    if (prev && prev.role === step.role) {
      prev.text = `${prev.text}\n\n${step.text}`.slice(0, AI_LIMITS.MAX_HISTORY_CHARS);
      prev.createdAtIso = step.createdAtIso;
    } else {
      coalesced.push({ ...step });
    }
  }
  return coalesced;
}

/**
 * Valida e normaliza o payload `POST /api/v1/ai/chat/stream` com janela stateless e allowlist zero-PII.
 */
export function parseChatStreamRequest(rawBody: unknown): AiChatStreamRequest {
  const parsed = chatStreamRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new ApiError(400, "VALIDATION_ERROR", "Payload de conversa IA inválido.");
  }

  return {
    sessionId: parsed.data.sessionId,
    message: parsed.data.message,
    history: sliceServerHistory(parsed.data.history),
    enableGrounding: parsed.data.enableGrounding,
    reasoningMode: parsed.data.reasoningMode,
    surface: parsed.data.surface,
    ...(parsed.data.clinicalContext ? { clinicalContext: parsed.data.clinicalContext } : {}),
  };
}

/**
 * Converte uma chamada de ferramenta A2UI em `ValidateToolCallResult` detalhado com coerções seguras,
 * sanitização YMYL (`includeCID: false`, bloqueio de receita livre, `susSemDadosInventados`, zero HTML)
 * e mensagens de erro estruturadas para auto-reparo no loop stateless.
 */
export function validateToolCallToCardDetailed(
  name: string,
  rawArgs: unknown,
  opts?: ValidateToolCallOptions,
): ValidateToolCallResult {
  if (name === "propose_prescription_draft") {
    const preNormalized = isPlainRecord(rawArgs)
      ? {
          ...rawArgs,
          items: Array.isArray(rawArgs.items)
            ? rawArgs.items.map((entry) =>
                isPlainRecord(entry)
                  ? {
                      ...entry,
                      durationDays: coerceOptionalDurationDays(entry.durationDays),
                      ...(entry.isContinuous !== undefined
                        ? { isContinuous: coerceBooleanValue(entry.isContinuous) }
                        : {}),
                      ...(entry.unmappedPediatricItem !== undefined
                        ? {
                            unmappedPediatricItem: coerceBooleanValue(entry.unmappedPediatricItem),
                          }
                        : {}),
                      ...(entry.requiresWeightVerification !== undefined
                        ? {
                            requiresWeightVerification: coerceBooleanValue(
                              entry.requiresWeightVerification,
                            ),
                          }
                        : {}),
                    }
                  : entry,
              )
            : rawArgs.mode === "remove_items" && rawArgs.items === undefined
              ? []
              : rawArgs.items,
        }
      : rawArgs;

    const parsed = prescriptionDraftToolSchema.safeParse(preNormalized);
    if (!parsed.success) {
      return { ok: false, errorSummary: formatZodErrorSummary(parsed.error) };
    }

    const isRemoveMode = parsed.data.mode === "remove_items";
    if (isRemoveMode) {
      if (!parsed.data.removeItemIds || parsed.data.removeItemIds.length === 0) {
        return {
          ok: false,
          errorSummary: "removeItemIds: modo remove_items exige ao menos 1 ID em removeItemIds.",
        };
      }
    } else if (parsed.data.items.length === 0) {
      return {
        ok: false,
        errorSummary:
          "items: informe ao menos 1 medicamento (items vazio só é permitido em mode='remove_items' com removeItemIds).",
      };
    }

    const groundingSource = applyWebGroundingSource(parsed.data.groundingSource, opts);
    const card: PrescriptionDraftCardPayload = {
      cardType: "prescription_draft",
      ...(parsed.data.mode ? { mode: parsed.data.mode } : {}),
      ...(parsed.data.removeItemIds && parsed.data.removeItemIds.length > 0
        ? { removeItemIds: parsed.data.removeItemIds }
        : {}),
      items: parsed.data.items.map((item) => ({
        ...(item.targetItemId ? { targetItemId: item.targetItemId } : {}),
        name: normalizeClinicalDosageText(item.name),
        activeIngredient: item.activeIngredient || item.name,
        presentation: normalizeClinicalDosageText(item.presentation),
        route: item.route || "Oral",
        quantity: item.quantity || "1 unidade",
        doseCalculatedText: normalizeClinicalDosageText(item.doseCalculatedText),
        frequencyText: item.frequencyText,
        scheduleInterval: item.scheduleInterval || "Conforme posologia",
        ...(item.durationDays !== undefined ? { durationDays: item.durationDays } : {}),
        instructions: stripNotificationMentions(normalizeClinicalDosageText(item.instructions)),
        isContinuous: Boolean(item.isContinuous),
        ...(item.pediatricMedId ? { pediatricMedId: item.pediatricMedId } : {}),
        ...(item.unmappedPediatricItem !== undefined
          ? { unmappedPediatricItem: item.unmappedPediatricItem }
          : {}),
        ...(item.requiresWeightVerification !== undefined
          ? { requiresWeightVerification: item.requiresWeightVerification }
          : {}),
      })),
      ...(parsed.data.clinicalRationale
        ? { clinicalRationale: parsed.data.clinicalRationale }
        : {}),
      ...(groundingSource ? { groundingSource } : {}),
    };
    return { ok: true, card };
  }

  if (name === "propose_exam_order") {
    const parsed = examOrderToolSchema.safeParse(rawArgs);
    if (!parsed.success) {
      return { ok: false, errorSummary: formatZodErrorSummary(parsed.error) };
    }
    const groundingSource = applyWebGroundingSource(parsed.data.groundingSource, opts);
    const card: ExamOrderCardPayload = {
      cardType: "exam_order",
      exams: parsed.data.exams,
      clinicalIndication: parsed.data.clinicalIndication,
      ...(groundingSource ? { groundingSource } : {}),
    };
    return { ok: true, card };
  }

  if (name === "propose_certificate_or_referral") {
    const preNormalized = isPlainRecord(rawArgs)
      ? {
          ...rawArgs,
          ...(rawArgs.daysOff !== undefined
            ? { daysOff: coercePositiveIntValue(rawArgs.daysOff) }
            : {}),
        }
      : rawArgs;

    const parsed = certificateOrReferralToolSchema.safeParse(preNormalized);
    if (!parsed.success) {
      return { ok: false, errorSummary: formatZodErrorSummary(parsed.error) };
    }

    if (parsed.data.kind === "certificate") {
      const card: CertificateReferralCardPayload = {
        cardType: "certificate_or_referral",
        kind: "certificate",
        daysOff: parsed.data.daysOff,
        ...(parsed.data.startDateIso ? { startDateIso: parsed.data.startDateIso } : {}),
        periodText: resolveSafePeriodText(parsed.data.periodText),
        includeCID: false,
        ...(parsed.data.suggestedCid10Code
          ? { suggestedCid10Code: parsed.data.suggestedCid10Code }
          : {}),
        ...(parsed.data.suggestedCid10Description
          ? { suggestedCid10Description: parsed.data.suggestedCid10Description }
          : {}),
        observations: redactCid10Codes(stripHtmlTags(parsed.data.observations)),
      };
      return { ok: true, card };
    }

    const card: CertificateReferralCardPayload = {
      cardType: "certificate_or_referral",
      kind: "referral",
      destinationSpecialty: parsed.data.destinationSpecialty,
      ...(parsed.data.destinationInstitution
        ? { destinationInstitution: parsed.data.destinationInstitution }
        : {}),
      priority: parsed.data.priority,
      reason: parsed.data.reason,
      clinicalSummary: parsed.data.clinicalSummary,
      ...(parsed.data.relevantExams ? { relevantExams: parsed.data.relevantExams } : {}),
      ...(parsed.data.hypothesisCID ? { hypothesisCID: parsed.data.hypothesisCID } : {}),
    };
    return { ok: true, card };
  }

  if (name === "propose_free_document_a4") {
    const parsed = freeDocumentA4ToolSchema.safeParse(rawArgs);
    if (!parsed.success) {
      return { ok: false, errorSummary: formatZodErrorSummary(parsed.error) };
    }
    const allContent = [
      parsed.data.title,
      ...parsed.data.sections.flatMap((s) => [
        s.heading ?? "",
        ...s.paragraphs,
        ...(s.bullets ?? []),
      ]),
    ].join(" ");
    if (PRESCRIPTION_REDIRECT_RE.test(allContent)) {
      return {
        ok: false,
        errorSummary:
          "propose_free_document_a4 não pode emitir receituário médico; utilize propose_prescription_draft.",
      };
    }

    const redactCid =
      parsed.data.documentKind === "declaration" || CERTIFICATE_LIKE_TITLE_RE.test(allContent);
    const cleanText = (val: string) => {
      const noHtml = stripHtmlTags(val);
      return redactCid ? redactCid10Codes(noHtml) : noHtml;
    };

    const card: FreeDocumentA4CardPayload = {
      cardType: "free_document_a4",
      ...(parsed.data.mode ? { mode: parsed.data.mode } : {}),
      title: cleanText(parsed.data.title),
      documentKind: parsed.data.documentKind,
      sections: parsed.data.sections.map((sec) => ({
        ...(sec.heading ? { heading: cleanText(sec.heading) } : {}),
        paragraphs: sec.paragraphs.map(cleanText).filter(Boolean),
        ...(sec.bullets ? { bullets: sec.bullets.map(cleanText).filter(Boolean) } : {}),
      })),
    };
    return { ok: true, card };
  }

  if (name === "propose_document_import") {
    try {
      const card = validateDocumentImportResult(rawArgs, { sourceLabel: "Documento importado" });
      return { ok: true, card };
    } catch (err) {
      return {
        ok: false,
        errorSummary:
          err instanceof Error ? err.message : "Falha na validação do documento importado.",
      };
    }
  }

  if (name === "propose_sus_form") {
    const strippedFields: string[] = [];
    const rawFieldsObj =
      isPlainRecord(rawArgs) && isPlainRecord(rawArgs.fields) ? rawArgs.fields : {};

    for (const key of Object.keys(rawFieldsObj)) {
      if (!ALLOWED_SUS_FIELD_KEYS.has(key)) {
        strippedFields.push(key);
      }
    }

    const preNormalized = isPlainRecord(rawArgs)
      ? {
          ...rawArgs,
          fields: isPlainRecord(rawArgs.fields)
            ? {
                ...rawArgs.fields,
                ...(rawArgs.fields.isContrastNeeded !== undefined
                  ? { isContrastNeeded: coerceBooleanValue(rawArgs.fields.isContrastNeeded) }
                  : {}),
              }
            : {},
        }
      : rawArgs;

    const parsed = susFormToolSchema.safeParse(preNormalized);
    if (!parsed.success) {
      return { ok: false, errorSummary: formatZodErrorSummary(parsed.error) };
    }

    const survivingExcerpts = sanitizeSusVerifiedExcerpts(parsed.data.verifiedExcerpts);
    const cleanFields: AiSusFormFields = {};

    const assignCleanString = (key: keyof AiSusFormFields, val: string | undefined) => {
      if (!val) return;
      const cleaned = stripHtmlTags(val);
      if (cleaned) {
        (cleanFields as Record<string, unknown>)[key] = cleaned;
      }
    };

    assignCleanString("sigtapCode", parsed.data.fields.sigtapCode);
    assignCleanString("procedureName", parsed.data.fields.procedureName);
    assignCleanString("procedureQuantity", parsed.data.fields.procedureQuantity);
    assignCleanString("cid10Code", parsed.data.fields.cid10Code);
    assignCleanString("cid10Description", parsed.data.fields.cid10Description);
    assignCleanString("cid10Secondary", parsed.data.fields.cid10Secondary);
    assignCleanString("cid10AssociatedCauses", parsed.data.fields.cid10AssociatedCauses);
    assignCleanString("clinicalJustification", parsed.data.fields.clinicalJustification);
    assignCleanString("gynecologyPreviousExam", parsed.data.fields.gynecologyPreviousExam);
    assignCleanString("specimenType", parsed.data.fields.specimenType);
    assignCleanString(
      "tuberculosisSymptomsDuration",
      parsed.data.fields.tuberculosisSymptomsDuration,
    );
    assignCleanString("lmeMedicationName", parsed.data.fields.lmeMedicationName);
    if (parsed.data.fields.lmeMedicationPosology) {
      cleanFields.lmeMedicationPosology = normalizeClinicalDosageText(
        stripHtmlTags(parsed.data.fields.lmeMedicationPosology),
      );
    }
    assignCleanString(
      "lmeMedicationQuantityMonthly",
      parsed.data.fields.lmeMedicationQuantityMonthly,
    );
    if (parsed.data.fields.lmePreviousTreatment !== undefined) {
      cleanFields.lmePreviousTreatment = parsed.data.fields.lmePreviousTreatment;
    }
    assignCleanString("lmePreviousTreatmentReport", parsed.data.fields.lmePreviousTreatmentReport);
    if (parsed.data.fields.lmeIncapable !== undefined) {
      cleanFields.lmeIncapable = parsed.data.fields.lmeIncapable;
    }
    if (parsed.data.fields.isContrastNeeded !== undefined) {
      cleanFields.isContrastNeeded = parsed.data.fields.isContrastNeeded;
    }
    if (
      parsed.data.fields.apacSecondaryProcedures &&
      parsed.data.fields.apacSecondaryProcedures.length > 0
    ) {
      cleanFields.apacSecondaryProcedures = parsed.data.fields.apacSecondaryProcedures.map(
        (proc) => ({
          sigtapCode: stripHtmlTags(proc.sigtapCode),
          procedureName: stripHtmlTags(proc.procedureName),
          ...(proc.quantity ? { quantity: stripHtmlTags(proc.quantity) } : {}),
        }),
      );
    }

    // Trava anti-invenção SUS (susSemDadosInventados): campos objetivos/lab exigem verifiedExcerpts
    const objectiveKeys: SusObjectiveLabFieldKey[] = [
      "renalCreatinine",
      "renalEtfg",
      "sinanNumber",
      "symptomsStartDate",
      "gynecologyDum",
    ];
    for (const key of objectiveKeys) {
      const rawVal = parsed.data.fields[key];
      if (!rawVal) continue;
      const cleanedVal = stripHtmlTags(rawVal);
      if (isSusObjectiveFieldVerified(key, cleanedVal, survivingExcerpts)) {
        cleanFields[key] = cleanedVal;
      } else {
        strippedFields.push(key);
      }
    }

    // Trava PII adicional: lmeResponsibleName só é mantido se não houver nome identificável inventado (strip sem excerpt)
    if (parsed.data.fields.lmeResponsibleName) {
      strippedFields.push("lmeResponsibleName");
    }

    const cleanLmeMeds = parsed.data.lmeMedications?.map((row) => ({
      name: normalizeClinicalDosageText(stripHtmlTags(row.name)),
      quantities: row.quantities.map((q) => stripHtmlTags(q)),
    }));

    if (Object.keys(cleanFields).length === 0 && (!cleanLmeMeds || cleanLmeMeds.length === 0)) {
      return {
        ok: false,
        errorSummary:
          "propose_sus_form: nenhum campo regulatório ou verificado restou após sanitização SUS.",
      };
    }

    const groundingSource = applyWebGroundingSource(parsed.data.groundingSource, opts);
    const card: SusFormDraftCardPayload = {
      cardType: "sus_form_draft",
      docId: parsed.data.docId,
      fields: cleanFields,
      ...(cleanLmeMeds && cleanLmeMeds.length > 0 ? { lmeMedications: cleanLmeMeds } : {}),
      ...(survivingExcerpts.length > 0 ? { verifiedExcerpts: survivingExcerpts } : {}),
      ...(parsed.data.clinicalRationale
        ? { clinicalRationale: stripHtmlTags(parsed.data.clinicalRationale) }
        : {}),
      ...(groundingSource ? { groundingSource } : {}),
    };

    return {
      ok: true,
      card,
      ...(strippedFields.length > 0 ? { strippedFields } : {}),
    };
  }

  if (name === "propose_hospital_action") {
    const parsed = hospitalActionToolSchema.safeParse(rawArgs);
    if (!parsed.success) {
      return { ok: false, errorSummary: formatZodErrorSummary(parsed.error) };
    }

    const evolutionAppendText = parsed.data.evolutionAppendText
      ? normalizeClinicalDosageText(stripHtmlTags(parsed.data.evolutionAppendText))
      : undefined;
    const conductUpdateText = parsed.data.conductUpdateText
      ? normalizeClinicalDosageText(stripHtmlTags(parsed.data.conductUpdateText))
      : undefined;
    const addPendingItems = parsed.data.addPendingItems?.map(stripHtmlTags).filter(Boolean);
    const completePendingItems = parsed.data.completePendingItems
      ?.map(stripHtmlTags)
      .filter(Boolean);

    const hasAction =
      Boolean(evolutionAppendText) ||
      Boolean(conductUpdateText) ||
      Boolean(addPendingItems && addPendingItems.length > 0) ||
      Boolean(completePendingItems && completePendingItems.length > 0);

    if (!hasAction) {
      return {
        ok: false,
        errorSummary:
          "propose_hospital_action exige ao menos uma ação (evolutionAppendText, conductUpdateText, addPendingItems ou completePendingItems).",
      };
    }

    const groundingSource = applyWebGroundingSource(parsed.data.groundingSource, opts);
    const card: HospitalActionCardPayload = {
      cardType: "hospital_action",
      ...(parsed.data.bedId ? { bedId: parsed.data.bedId } : {}),
      ...(parsed.data.wardAndBed ? { wardAndBed: stripHtmlTags(parsed.data.wardAndBed) } : {}),
      ...(evolutionAppendText ? { evolutionAppendText } : {}),
      ...(conductUpdateText ? { conductUpdateText } : {}),
      ...(addPendingItems && addPendingItems.length > 0 ? { addPendingItems } : {}),
      ...(completePendingItems && completePendingItems.length > 0 ? { completePendingItems } : {}),
      ...(parsed.data.clinicalRationale
        ? { clinicalRationale: stripHtmlTags(parsed.data.clinicalRationale) }
        : {}),
      ...(groundingSource ? { groundingSource } : {}),
    };
    return { ok: true, card };
  }

  if (name === "propose_clinical_score") {
    const parsed = clinicalScoreToolSchema.safeParse(rawArgs);
    if (!parsed.success) {
      return { ok: false, errorSummary: formatZodErrorSummary(parsed.error) };
    }

    const candidates = lookupClinicalScores(parsed.data.calculatorId);
    const matchedScore = candidates.find(
      (s) => s.id === parsed.data.calculatorId || s.slug === parsed.data.calculatorId,
    );
    if (!matchedScore) {
      return {
        ok: false,
        errorSummary: `calculatorId "${parsed.data.calculatorId}" não encontrado no catálogo de 114 escores do PresCMed. Use lookup_clinical_scores primeiro.`,
      };
    }

    let sanitizedInputs: Record<string, string | number | boolean> | undefined;
    if (parsed.data.suggestedInputs) {
      const entries = Object.entries(parsed.data.suggestedInputs).slice(0, 30);
      const out: Record<string, string | number | boolean> = {};
      for (const [k, v] of entries) {
        out[k] = typeof v === "string" ? stripHtmlTags(v) : v;
      }
      if (Object.keys(out).length > 0) {
        sanitizedInputs = out;
      }
    }

    const card: ClinicalScoreCardPayload = {
      cardType: "clinical_score",
      calculatorId: matchedScore.id,
      acronym: matchedScore.acronym,
      name: matchedScore.name,
      rationale: stripHtmlTags(parsed.data.rationale),
      ...(sanitizedInputs ? { suggestedInputs: sanitizedInputs } : {}),
    };
    return { ok: true, card };
  }

  return { ok: false, errorSummary: `Ferramenta desconhecida: ${name}` };
}

/**
 * Wrapper retrocompatível que retorna apenas o `A2uiCardPayload` ou `null`.
 */
export function validateToolCallToCard(name: string, rawArgs: unknown): A2uiCardPayload | null {
  const result = validateToolCallToCardDetailed(name, rawArgs);
  return result.ok ? result.card : null;
}

/**
 * Declarações das 5 ferramentas de consulta server-side aos catálogos curados PresCMed
 * executadas internamente no loop stateless (`store: false`).
 */
export const GEMINI_LOOKUP_TOOLS = [
  {
    type: "function" as const,
    name: "lookup_curated_protocols",
    description:
      "Consulta os 57 protocolos clínicos A-Z e protocolos de urgência curados do PresCMed por doença, CID-10 ou medicamento.",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "Termo clínico, doença ou CID-10" },
        ageGroup: {
          type: "string",
          enum: ["all", "adult", "pediatric"],
          description: "Filtro opcional de faixa etária",
        },
      },
      required: ["query"],
    },
  },
  {
    type: "function" as const,
    name: "lookup_medication_catalog",
    description:
      "Consulta os 610 medicamentos unificados do catálogo PresCMed (DCB, apresentação, posologia padrão e regime sanitário).",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "Nome do medicamento ou princípio ativo DCB" },
        regime: {
          type: "string",
          enum: ["simples", "antimicrobiano", "controle_especial"],
          description: "Filtro opcional de regime sanitário",
        },
      },
      required: ["query"],
    },
  },
  {
    type: "function" as const,
    name: "lookup_pediatric_medications",
    description:
      "Consulta os 50 medicamentos pediátricos curados para obter o pediatricMedId exato, concentração mg/mL e regra de dose/kg.",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "Nome do medicamento pediátrico" },
      },
      required: ["query"],
    },
  },
  {
    type: "function" as const,
    name: "lookup_sus_forms",
    description:
      "Consulta os 9 formulários oficiais SUS (APAC, SISREG, LME, SISCAN, GAL) para obter docId, SIGTAP padrão e campos obrigatórios.",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "Tipo de guia SUS, procedimento ou sistema" },
      },
      required: ["query"],
    },
  },
  {
    type: "function" as const,
    name: "lookup_clinical_scores",
    description:
      "Consulta os 114 escores e calculadoras clínicas CDSS do PresCMed para obter calculatorId exato e chaves de entrada.",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "Sigla, nome do escore ou cenário clínico" },
      },
      required: ["query"],
    },
  },
];

/**
 * Declarações das 8 ferramentas A2UI registradas no Gemini API (`@google/genai`).
 */
export const GEMINI_A2UI_TOOLS = [
  {
    type: "function" as const,
    name: "propose_prescription_draft",
    description:
      "Propõe rascunho de prescrição médica estruturada (adicionar, substituir, atualizar ou remover itens) com princípio ativo DCB, vírgula decimal sem ponto de milhar e pediatricMedId quando pediátrico.",
    parameters: {
      type: "object",
      properties: {
        mode: {
          type: "string",
          enum: ["append", "replace", "update_items", "remove_items"],
        },
        removeItemIds: {
          type: "array",
          items: { type: "string" },
        },
        items: {
          type: "array",
          items: {
            type: "object",
            properties: {
              targetItemId: { type: "string" },
              name: { type: "string" },
              activeIngredient: { type: "string" },
              presentation: { type: "string" },
              route: { type: "string" },
              quantity: { type: "string" },
              doseCalculatedText: { type: "string" },
              frequencyText: { type: "string" },
              scheduleInterval: { type: "string" },
              durationDays: { type: "number" },
              instructions: { type: "string" },
              isContinuous: { type: "boolean" },
              pediatricMedId: { type: "string" },
              unmappedPediatricItem: { type: "boolean" },
              requiresWeightVerification: { type: "boolean" },
            },
            required: ["name", "activeIngredient", "instructions"],
          },
        },
        clinicalRationale: { type: "string" },
        groundingSource: {
          type: "object",
          properties: {
            kind: { type: "string", enum: ["curated_protocol", "web_evidence", "ai_suggestion"] },
            label: { type: "string" },
            reference: { type: "string" },
          },
          required: ["kind", "label"],
        },
      },
      required: ["items"],
    },
  },
  {
    type: "function" as const,
    name: "propose_exam_order",
    description:
      "Propõe solicitação estruturada de exames laboratoriais ou de imagem com justificativa clínica.",
    parameters: {
      type: "object",
      properties: {
        exams: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              category: { type: "string" },
              urgency: { type: "string", enum: ["routine", "urgent"] },
            },
            required: ["name"],
          },
        },
        clinicalIndication: { type: "string" },
        groundingSource: {
          type: "object",
          properties: {
            kind: { type: "string", enum: ["curated_protocol", "web_evidence", "ai_suggestion"] },
            label: { type: "string" },
            reference: { type: "string" },
          },
          required: ["kind", "label"],
        },
      },
      required: ["exams", "clinicalIndication"],
    },
  },
  {
    type: "function" as const,
    name: "propose_certificate_or_referral",
    description:
      "Propõe atestado médico (sempre includeCID: false por CFM 1.658/2002) ou guia de encaminhamento estruturada.",
    parameters: {
      type: "object",
      properties: {
        kind: { type: "string", enum: ["certificate", "referral"] },
        daysOff: { type: "number" },
        startDateIso: { type: "string" },
        periodText: { type: "string", enum: [...CERTIFICATE_PERIOD_OPTIONS] },
        observations: { type: "string" },
        suggestedCid10Code: { type: "string" },
        suggestedCid10Description: { type: "string" },
        destinationSpecialty: { type: "string" },
        destinationInstitution: { type: "string" },
        priority: { type: "string", enum: ["eletivo", "prioritario", "urgente"] },
        reason: { type: "string" },
        clinicalSummary: { type: "string" },
        relevantExams: { type: "string" },
        hypothesisCID: { type: "string" },
      },
      required: ["kind"],
    },
  },
  {
    type: "function" as const,
    name: "propose_free_document_a4",
    description:
      "Propõe documento clínico livre novo ou revisão do documento atual estruturado em seções JSON (relatório, parecer ou declaração — NUNCA receituário e NUNCA HTML bruto).",
    parameters: {
      type: "object",
      properties: {
        mode: { type: "string", enum: ["new", "revise_current"] },
        title: { type: "string" },
        documentKind: {
          type: "string",
          enum: ["report", "declaration", "medical_opinion", "other"],
        },
        sections: {
          type: "array",
          items: {
            type: "object",
            properties: {
              heading: { type: "string" },
              paragraphs: { type: "array", items: { type: "string" } },
              bullets: { type: "array", items: { type: "string" } },
            },
            required: ["paragraphs"],
          },
        },
      },
      required: ["title", "documentKind", "sections"],
    },
  },
  {
    type: "function" as const,
    name: "propose_document_import",
    description: "Estrutura dados clínicos extraídos com citações literais verifiedExcerpts.",
    parameters: {
      type: "object",
      properties: {
        extractedSummary: { type: "string" },
        extractedPatient: {
          type: "object",
          properties: {
            name: { type: "string" },
            birthDate: { type: "string" },
            ageText: { type: "string" },
            sex: { type: "string", enum: ["M", "F"] },
            weightKg: { type: "number" },
            allergies: { type: "array", items: { type: "string" } },
          },
        },
        extractedMedications: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              presentation: { type: "string" },
              instructions: { type: "string" },
              quantity: { type: "string" },
              route: { type: "string" },
            },
            required: ["name"],
          },
        },
        extractedExams: { type: "array", items: { type: "string" } },
        verifiedExcerpts: {
          type: "array",
          items: {
            type: "object",
            properties: {
              field: { type: "string" },
              value: { type: "string" },
              sourceQuote: { type: "string" },
              isCriticalNumeric: { type: "boolean" },
            },
            required: ["field", "value", "sourceQuote"],
          },
        },
      },
      required: ["verifiedExcerpts"],
    },
  },
  {
    type: "function" as const,
    name: "propose_sus_form",
    description:
      "Propõe preenchimento regulatório de uma das 9 guias oficiais SUS (APAC, SISREG, LME, SISCAN, GAL). NUNCA inclua PII do paciente e só preencha campos laboratoriais/vigilância (creatinina, eTFG, SINAN, início de sintomas, DUM) com verifiedExcerpts literais.",
    parameters: {
      type: "object",
      properties: {
        docId: { type: "string", enum: [...SUS_DOCUMENT_IDS] },
        fields: {
          type: "object",
          properties: {
            sigtapCode: { type: "string" },
            procedureName: { type: "string" },
            procedureQuantity: { type: "string" },
            cid10Code: { type: "string" },
            cid10Description: { type: "string" },
            cid10Secondary: { type: "string" },
            cid10AssociatedCauses: { type: "string" },
            clinicalJustification: { type: "string" },
            sinanNumber: { type: "string" },
            symptomsStartDate: { type: "string" },
            renalCreatinine: { type: "string" },
            renalEtfg: { type: "string" },
            isContrastNeeded: { type: "boolean" },
            gynecologyDum: { type: "string" },
            gynecologyPreviousExam: { type: "string" },
            specimenType: { type: "string" },
            tuberculosisSymptomsDuration: { type: "string" },
            lmeMedicationName: { type: "string" },
            lmeMedicationPosology: { type: "string" },
            lmeMedicationQuantityMonthly: { type: "string" },
            lmePreviousTreatment: { type: "string", enum: ["", "nao", "sim"] },
            lmePreviousTreatmentReport: { type: "string" },
            lmeIncapable: { type: "string", enum: ["", "nao", "sim"] },
            apacSecondaryProcedures: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  sigtapCode: { type: "string" },
                  procedureName: { type: "string" },
                  quantity: { type: "string" },
                },
                required: ["sigtapCode", "procedureName"],
              },
            },
          },
        },
        lmeMedications: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              quantities: { type: "array", items: { type: "string" } },
            },
            required: ["name", "quantities"],
          },
        },
        extractedSummary: { type: "string" },
        extractedPatient: {
          type: "object",
          properties: {
            name: { type: "string" },
            birthDate: { type: "string" },
            ageText: { type: "string" },
            sex: { type: "string", enum: ["M", "F"] },
            weightKg: { type: "number" },
            allergies: { type: "array", items: { type: "string" } },
          },
        },
        extractedMedications: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              presentation: { type: "string" },
              instructions: { type: "string" },
              quantity: { type: "string" },
              route: { type: "string" },
            },
            required: ["name"],
          },
        },
        extractedExams: { type: "array", items: { type: "string" } },
        verifiedExcerpts: {
          type: "array",
          items: {
            type: "object",
            properties: {
              field: { type: "string" },
              value: { type: "string" },
              sourceQuote: { type: "string" },
              isCriticalNumeric: { type: "boolean" },
            },
            required: ["field", "value", "sourceQuote"],
          },
        },
        clinicalRationale: { type: "string" },
        groundingSource: {
          type: "object",
          properties: {
            kind: { type: "string", enum: ["curated_protocol", "web_evidence", "ai_suggestion"] },
            label: { type: "string" },
            reference: { type: "string" },
          },
          required: ["kind", "label"],
        },
      },
      required: ["docId", "fields"],
    },
  },
  {
    type: "function" as const,
    name: "propose_hospital_action",
    description:
      "Propõe atualização estruturada do leito hospitalar ativo (MOD-03): acréscimo de evolução, atualização de conduta e gestão de pendências.",
    parameters: {
      type: "object",
      properties: {
        bedId: { type: "string" },
        wardAndBed: { type: "string" },
        evolutionAppendText: { type: "string" },
        conductUpdateText: { type: "string" },
        addPendingItems: { type: "array", items: { type: "string" } },
        completePendingItems: { type: "array", items: { type: "string" } },
        clinicalRationale: { type: "string" },
        groundingSource: {
          type: "object",
          properties: {
            kind: { type: "string", enum: ["curated_protocol", "web_evidence", "ai_suggestion"] },
            label: { type: "string" },
            reference: { type: "string" },
          },
          required: ["kind", "label"],
        },
      },
    },
  },
  {
    type: "function" as const,
    name: "propose_clinical_score",
    description:
      "Propõe abrir uma das 114 calculadoras/escores clínicos CDSS do PresCMed (use lookup_clinical_scores antes para confirmar o calculatorId exato).",
    parameters: {
      type: "object",
      properties: {
        calculatorId: { type: "string" },
        acronym: { type: "string" },
        name: { type: "string" },
        rationale: { type: "string" },
        suggestedInputs: { type: "object" },
      },
      required: ["calculatorId", "rationale"],
    },
  },
];
