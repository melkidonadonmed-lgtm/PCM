import { z } from "zod";
import type {
  AiPrescriptionDraftItem,
  DocumentImportCardPayload,
  DocumentImportExamItem,
  DocumentImportPatientData,
  DocumentImportVerifiedExcerpt,
} from "../../../shared/contracts/ai.js";
import { ApiError } from "../middleware/errors.js";
import { sanitizeFilename } from "../utils/mediaValidation.js";

const excerptSchema = z.object({
  field: z.string().trim().min(1).max(120),
  value: z.string().trim().min(1).max(400),
  sourceQuote: z.string().trim().min(2).max(500),
  isCriticalNumeric: z.boolean().optional(),
});

const medicationSchema = z.object({
  name: z.string().trim().min(1).max(200),
  activeIngredient: z.string().trim().max(200).optional().default(""),
  presentation: z.string().trim().max(200).optional().default(""),
  route: z.string().trim().max(100).optional().default("Oral"),
  quantity: z.string().trim().max(100).optional().default("Conforme prescrição"),
  doseCalculatedText: z.string().trim().max(200).optional().default(""),
  frequencyText: z.string().trim().max(200).optional().default(""),
  scheduleInterval: z.string().trim().max(100).optional().default("Conforme posologia"),
  durationDays: z.number().finite().optional(),
  instructions: z.string().trim().max(1000).optional().default(""),
  isContinuous: z.boolean().optional().default(false),
  pediatricMedId: z.string().trim().max(100).optional(),
  unmappedPediatricItem: z.boolean().optional(),
  requiresWeightVerification: z.boolean().optional(),
});

const examSchema = z.object({
  name: z.string().trim().min(1).max(200),
  category: z.string().trim().max(120).optional(),
  resultSummary: z.string().trim().max(300).optional(),
  dateBr: z.string().trim().max(30).optional(),
});

const patientSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  birthDate: z.string().trim().min(4).max(30).optional(),
  ageText: z.string().trim().min(1).max(60).optional(),
  weightKg: z.number().finite().optional(),
  sex: z.enum(["", "M", "F"]).optional(),
  documentNumber: z.string().trim().min(3).max(60).optional(),
  cns: z.string().trim().min(5).max(30).optional(),
  phone: z.string().trim().min(6).max(40).optional(),
  allergies: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
  allergyStatement: z.enum(["none_reported", "present", "unknown"]).optional(),
});

const rawDocumentImportSchema = z.object({
  extractedPatient: patientSchema.optional(),
  extractedMedications: z.array(medicationSchema).max(40).optional(),
  extractedExams: z.array(examSchema).max(60).optional(),
  extractedSummary: z.string().trim().max(2000).optional(),
  verifiedExcerpts: z.array(excerptSchema).max(120).optional().default([]),
});

const INVALID_QUOTES = new Set([
  "n/a",
  "na",
  "nao informado",
  "não informado",
  "nao consta",
  "não consta",
  "nao mencionado",
  "não mencionado",
  "sem registro",
  "nao se aplica",
  "não se aplica",
  "ausente",
  "desconhecido",
  "sem dados",
  "nenhum",
  "null",
  "undefined",
  "...",
  "---",
]);

const GENERIC_CLINICAL_STOP_WORDS = new Set([
  "oral",
  "vo",
  "ev",
  "iv",
  "im",
  "sc",
  "comprimido",
  "comprimidos",
  "capsula",
  "capsulas",
  "gota",
  "gotas",
  "xarope",
  "suspensao",
  "solucao",
  "ampola",
  "frasco",
  "mg",
  "mcg",
  "ml",
  "ui",
  "meq",
  "dl",
  "cloridrato",
  "sulfato",
  "maleato",
  "sodico",
  "sodio",
  "potassio",
  "serico",
  "exame",
  "resultado",
  "paciente",
  "medicamento",
  "prescricao",
  "tomar",
  "usar",
  "dia",
  "dias",
  "horas",
]);

const CRITICAL_CLINICAL_TERMS_RE =
  /(?:^|[\s(,;:/])(?:peso|kg|mg|mcg|g|ml|ui|gotas|k\+|potassio|potássio|creatinina|cr|hemoglobina|hb|na\+|sodio|sódio|plaquetas|plq|inr|rni|glicemia|ureia|bilirrubina|lactato|troponina)(?=$|[\s),.;:/\d])/i;

const EXPLICIT_NO_ALLERGY_RE =
  /(?:nega\s+alerg|sem\s+alerg|alergias?\s*:\s*(?:nega|n[aã]o|ausente|nenhuma)|nkda)/i;

const PEDIATRIC_CONTEXT_RE =
  /(?:\/kg|mg\/kg|gotas|xarope|suspens[aã]o|solu[cç][aã]o\s+oral|pedi[aá]tric|lactente|rec[eé]m-?nascido|\brn\b|\bmeses\b)/i;

const CLINICAL_UNIT_RE = /(?<![a-z\u00C0-\u024F])(mcg|ug|µg|mg|g|ml|ui|kg|meq)(?=$|[\s/,.;:)])/gi;

const EXAM_NAME_ALIASES: Record<string, string[]> = {
  potassio: ["potassio", "k+"],
  sodio: ["sodio", "na+"],
  creatinina: ["creatinina", "cr"],
  hemoglobina: ["hemoglobina", "hb"],
  plaquetas: ["plaquetas", "plq"],
  glicemia: ["glicemia", "glicose"],
};

function normalizeForMatch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Remove separadores de milhar brasileiros estritos (`1.000`, `10.000`, `1.200.000`)
 * sem jamais remover o ponto de decimais menores que 1 (`0.125`, `0.075`).
 */
function stripBrazilianThousands(text: string): string {
  return text.replace(/\b([1-9]\d{0,2}(?:\.\d{3})+)(?!\d)/g, (match) => match.replace(/\./g, ""));
}

/**
 * Normaliza miligramas/unidades no padrão clínico PresCMed (vírgula decimal, zero separador de milhar).
 * Protege doses fracionadas de 3 casas (`0.125 mg` -> `0,125 mg`) e milhares múltiplos (`1.200.000 UI` -> `1200000 UI`).
 */
export function normalizeClinicalDosageText(text: string): string {
  if (!text) return "";
  const withoutThousands = text.replace(
    /\b([1-9]\d{0,2}(?:\.\d{3})+)(?!\d)\s*(mg|mcg|g|ui|ml)\b/gi,
    (_m, num: string, unit: string) => `${num.replace(/\./g, "")} ${unit}`,
  );
  return withoutThousands.replace(/\b(\d+)\.(\d+)\s*(mg|mcg|g|ui|ml)\b/gi, "$1,$2 $3").trim();
}

function extractNumbersFromText(text: string): number[] {
  const cleaned = stripBrazilianThousands(text);
  const matches = cleaned.match(/\d+(?:[.,]\d+)?/g) ?? [];
  const nums: number[] = [];
  for (const token of matches) {
    const parsed = Number(token.replace(",", "."));
    if (Number.isFinite(parsed)) {
      nums.push(parsed);
    }
  }
  return nums;
}

function extractClinicalUnits(text: string): Set<string> {
  const units = new Set<string>();
  const norm = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  for (const m of norm.matchAll(CLINICAL_UNIT_RE)) {
    const raw = m[1];
    units.add(raw === "ug" || raw === "µg" ? "mcg" : raw);
  }
  return units;
}

/**
 * Detecta divergência de unidade clínica perigosa (ex.: `50 mcg` no original vs `50 mg` extraído).
 */
export function hasClinicalUnitMismatch(value: string, sourceQuote: string): boolean {
  const quoteUnits = extractClinicalUnits(sourceQuote);
  const valueUnits = extractClinicalUnits(value);
  if (quoteUnits.size === 0 || valueUnits.size === 0) return false;

  const massUnits = ["mcg", "mg", "g"];
  const qMass = massUnits.filter((u) => quoteUnits.has(u));
  const vMass = massUnits.filter((u) => valueUnits.has(u));
  if (qMass.length > 0 && vMass.length > 0 && !vMass.some((u) => qMass.includes(u))) {
    return true;
  }

  for (const u of valueUnits) {
    if ((u === "ui" || u === "ml" || u === "meq" || u === "kg") && !quoteUnits.has(u)) {
      return true;
    }
  }
  return false;
}

function numbersRoughlyEqual(a: number, b: number): boolean {
  const tol = Math.max(1e-6, Math.abs(b) * 0.005);
  return Math.abs(a - b) <= tol;
}

/**
 * Detecta divergência numérica (10x/100x/1000x, dobro/metade, erro decimal) e troca de unidade clínica
 * entre valor extraído e `sourceQuote`, normalizando antes separadores de milhar BR (`1.000 mg`, `10.000 UI`).
 */
export function hasDecimalFactorMismatch(value: string, sourceQuote: string): boolean {
  if (hasClinicalUnitMismatch(value, sourceQuote)) {
    return true;
  }

  const normalizedQuote = stripBrazilianThousands(sourceQuote);
  const normalizedValue = stripBrazilianThousands(value);
  const quoteNums = extractNumbersFromText(normalizedQuote);
  const valueNums = extractNumbersFromText(normalizedValue);
  if (quoteNums.length === 0 || valueNums.length === 0) return false;

  for (const vNum of valueNums) {
    if (!quoteNums.some((qNum) => numbersRoughlyEqual(vNum, qNum))) {
      return true;
    }
  }

  return false;
}

function isCriticalNumericExcerpt(field: string, value: string, sourceQuote: string): boolean {
  const combined = `${field} ${value} ${sourceQuote}`;
  if (CRITICAL_CLINICAL_TERMS_RE.test(combined)) return true;
  return /\d+[.,]\d+/.test(stripBrazilianThousands(`${value} ${sourceQuote}`));
}

function isValidQuote(quote: string, normalizedPlainSource: string | null): boolean {
  const normQuote = normalizeForMatch(quote);
  if (normQuote.length < 2 || INVALID_QUOTES.has(normQuote)) {
    return false;
  }
  if (normalizedPlainSource !== null && !normalizedPlainSource.includes(normQuote)) {
    return false;
  }
  return true;
}

function expandCandidateNeedles(rawTexts: Array<string | undefined>): string[] {
  const needles: string[] = [];
  for (const raw of rawTexts) {
    if (!raw?.trim()) continue;
    const norm = normalizeForMatch(raw);
    needles.push(norm);
    for (const [key, aliases] of Object.entries(EXAM_NAME_ALIASES)) {
      if (norm.includes(key)) {
        needles.push(...aliases);
      }
    }
  }
  return needles;
}

function findMatchingExcerpts(
  excerpts: DocumentImportVerifiedExcerpt[],
  fieldAliases: string[],
  ...candidateTexts: Array<string | undefined>
): DocumentImportVerifiedExcerpt[] {
  const candidates = expandCandidateNeedles(candidateTexts);

  return excerpts.filter((ex) => {
    const haystack = `${normalizeForMatch(ex.field)} ${normalizeForMatch(ex.value)} ${normalizeForMatch(ex.sourceQuote)}`;
    const normField = normalizeForMatch(ex.field);
    const fieldMatched = fieldAliases.some((alias) => normField.includes(alias));

    if (candidates.length === 0) {
      return fieldMatched;
    }

    for (const normNeedle of candidates) {
      if (normNeedle.length >= 2 && haystack.includes(normNeedle)) {
        return fieldMatched || normNeedle.length >= 4;
      }
      const tokens = normNeedle
        .split(/\s+/)
        .filter((t) => t.length >= 4 && !GENERIC_CLINICAL_STOP_WORDS.has(t) && !/^\d+$/.test(t));
      if (fieldMatched && tokens.some((token) => haystack.includes(token))) {
        return true;
      }
    }
    return false;
  });
}

function isVerifiedPatientSex(
  sex: "" | "M" | "F",
  excerpts: DocumentImportVerifiedExcerpt[],
): boolean {
  if (!sex) return false;
  const sexExcerpts = findMatchingExcerpts(excerpts, ["sex", "sexo", "genero"]);
  const expectedRe = sex === "M" ? /\b(?:m|masc|masculino)\b/i : /\b(?:f|fem|feminino)\b/i;
  const oppositeRe = sex === "M" ? /\b(?:f|fem|feminino)\b/i : /\b(?:m|masc|masculino)\b/i;
  return sexExcerpts.some((ex) => {
    const text = normalizeForMatch(`${ex.value} ${ex.sourceQuote}`);
    return expectedRe.test(text) && !oppositeRe.test(text);
  });
}

function sanitizeVerifiedPatient(
  rawPatient: z.infer<typeof patientSchema> | undefined,
  excerpts: DocumentImportVerifiedExcerpt[],
): DocumentImportPatientData | undefined {
  if (!rawPatient) return undefined;
  const out: DocumentImportPatientData = {};

  if (
    rawPatient.name &&
    findMatchingExcerpts(excerpts, ["name", "nome", "paciente"], rawPatient.name).length > 0
  ) {
    out.name = rawPatient.name;
  }
  if (
    rawPatient.birthDate &&
    findMatchingExcerpts(excerpts, ["birthdate", "nascimento", "dn"], rawPatient.birthDate).length >
      0
  ) {
    out.birthDate = rawPatient.birthDate;
  }
  if (
    rawPatient.ageText &&
    findMatchingExcerpts(excerpts, ["agetext", "idade", "age"], rawPatient.ageText).length > 0
  ) {
    out.ageText = rawPatient.ageText;
  }

  if (
    rawPatient.weightKg !== undefined &&
    Number.isFinite(rawPatient.weightKg) &&
    rawPatient.weightKg > 0 &&
    rawPatient.weightKg <= 400
  ) {
    const targetWeight = rawPatient.weightKg;
    const weightExcerpts = findMatchingExcerpts(excerpts, ["weight", "peso"]);
    const verifiedWeight = weightExcerpts.some((ex) => {
      const normQuote = normalizeForMatch(ex.sourceQuote);
      if (/\b(?:lb|lbs|libra|libras)\b/.test(normQuote)) return false;
      if (/\b(?:g|gramas)\b/.test(normQuote) && !/\bkg\b/.test(normQuote)) return false;
      if (hasDecimalFactorMismatch(String(targetWeight), ex.sourceQuote)) return false;
      const nums = extractNumbersFromText(ex.sourceQuote);
      return nums.some((n) => numbersRoughlyEqual(n, targetWeight));
    });
    if (verifiedWeight) {
      out.weightKg = targetWeight;
    }
  }

  if (rawPatient.sex && isVerifiedPatientSex(rawPatient.sex, excerpts)) {
    out.sex = rawPatient.sex;
  }
  if (
    rawPatient.documentNumber &&
    findMatchingExcerpts(excerpts, ["document", "cpf", "rg"], rawPatient.documentNumber).length > 0
  ) {
    out.documentNumber = rawPatient.documentNumber;
  }
  if (
    rawPatient.cns &&
    findMatchingExcerpts(excerpts, ["cns", "cartao"], rawPatient.cns).length > 0
  ) {
    out.cns = rawPatient.cns;
  }
  if (
    rawPatient.phone &&
    findMatchingExcerpts(excerpts, ["phone", "telefone", "celular", "tel"], rawPatient.phone)
      .length > 0
  ) {
    out.phone = rawPatient.phone;
  }

  const verifiedAllergies = (rawPatient.allergies ?? []).filter(
    (allergy) => findMatchingExcerpts(excerpts, ["allerg", "alerg"], allergy).length > 0,
  );
  if (verifiedAllergies.length > 0) {
    out.allergies = verifiedAllergies;
    out.allergyStatement = "present";
  } else if (rawPatient.allergyStatement === "none_reported") {
    const allergyExcerpts = findMatchingExcerpts(excerpts, ["allerg", "alerg"]);
    const hasLiteralNegation = allergyExcerpts.some((ex) =>
      EXPLICIT_NO_ALLERGY_RE.test(normalizeForMatch(ex.sourceQuote)),
    );
    out.allergyStatement = hasLiteralNegation ? "none_reported" : "unknown";
  } else if (rawPatient.allergyStatement) {
    out.allergyStatement = "unknown";
  }

  return Object.keys(out).length > 0 ? out : undefined;
}

function isSummaryGrounded(
  summary: string,
  excerpts: DocumentImportVerifiedExcerpt[],
  normalizedPlainSource: string | null,
): boolean {
  if (excerpts.length === 0) return false;
  const combinedQuotes = excerpts.map((e) => e.sourceQuote).join(" ");
  if (hasDecimalFactorMismatch(summary, combinedQuotes)) {
    return false;
  }
  if (normalizedPlainSource !== null) {
    const clinicalTokens =
      stripBrazilianThousands(summary).match(/\d+(?:[.,]\d+)?\s*(?:mg|mcg|kg|ml|ui|meq|%)/gi) ?? [];
    for (const token of clinicalTokens) {
      const nums = extractNumbersFromText(token);
      const sourceNums = extractNumbersFromText(normalizedPlainSource);
      if (nums.some((n) => !sourceNums.some((sn) => numbersRoughlyEqual(n, sn)))) {
        return false;
      }
    }
  }
  return true;
}

function computeAgeYearsFromBirthDate(birthDate?: string): number | null {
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
  const now = new Date();
  const ty = now.getFullYear();
  const tm = now.getMonth() + 1;
  const td = now.getDate();
  let age = ty - y;
  if (tm < m || (tm === m && td < d)) age -= 1;
  return age;
}

function isExtractedPatientPediatric(patient: DocumentImportPatientData | undefined): boolean {
  if (!patient) return false;
  const birthAge = computeAgeYearsFromBirthDate(patient.birthDate);
  if (birthAge !== null && birthAge < 12) return true;
  if (patient.ageText?.trim()) {
    const nAge = normalizeForMatch(patient.ageText);
    if (PEDIATRIC_CONTEXT_RE.test(nAge)) return true;
    if (/\b(?:mes|meses|dia|dias|rn|recem-?nascido|lactente)\b/.test(nAge)) return true;
    const yearsMatch = /\b(\d{1,3})\s*(?:anos?|a)\b/.exec(nAge);
    if (yearsMatch && Number(yearsMatch[1]) < 12) return true;
  }
  return false;
}

/**
 * Valida e sanitiza deterministicamente o JSON retornado pelo Gemini antes de enviar ao SPA:
 * descarta campos sem `sourceQuote` verificável, bloqueia erros decimais/unidades e protege pediatria e alergias.
 */
export function validateDocumentImportResult(
  rawJson: unknown,
  opts: { sourceLabel: string; sourcePlainText?: string },
): DocumentImportCardPayload {
  const parseAttempt = rawDocumentImportSchema.safeParse(rawJson);
  if (!parseAttempt.success) {
    throw new ApiError(502, "UPSTREAM_AI_ERROR", "Estrutura clínica retornada pela IA inválida.");
  }
  const parsed = parseAttempt.data;
  const normalizedPlainSource =
    opts.sourcePlainText !== undefined ? normalizeForMatch(opts.sourcePlainText) : null;

  const survivingExcerpts: DocumentImportVerifiedExcerpt[] = [];
  for (const ex of parsed.verifiedExcerpts) {
    if (!isValidQuote(ex.sourceQuote, normalizedPlainSource)) {
      continue;
    }
    const normalizedValue = normalizeClinicalDosageText(ex.value);
    if (hasDecimalFactorMismatch(normalizedValue, ex.sourceQuote)) {
      continue;
    }
    survivingExcerpts.push({
      field: ex.field,
      value: normalizedValue,
      sourceQuote: ex.sourceQuote,
      isCriticalNumeric:
        ex.isCriticalNumeric === true ||
        isCriticalNumericExcerpt(ex.field, normalizedValue, ex.sourceQuote),
    });
  }

  const extractedPatient = sanitizeVerifiedPatient(parsed.extractedPatient, survivingExcerpts);
  const weightMissing = extractedPatient?.weightKg === undefined;
  const patientLooksPediatric = isExtractedPatientPediatric(extractedPatient);

  const extractedMedications: AiPrescriptionDraftItem[] = [];
  for (const med of parsed.extractedMedications ?? []) {
    const medExcerpts = findMatchingExcerpts(
      survivingExcerpts,
      ["medication", "medicamento", "prescric", "farmaco", "droga"],
      med.name,
      med.activeIngredient,
    );
    if (medExcerpts.length === 0) continue;

    const combinedQuotes = medExcerpts.map((e) => e.sourceQuote).join(" ");
    const normalizedDose = normalizeClinicalDosageText(med.doseCalculatedText);
    const normalizedInstructions = normalizeClinicalDosageText(med.instructions);
    const normalizedPresentation = normalizeClinicalDosageText(med.presentation);

    if (normalizedDose && hasDecimalFactorMismatch(normalizedDose, combinedQuotes)) {
      continue;
    }
    if (
      normalizedPresentation &&
      hasDecimalFactorMismatch(normalizedPresentation, combinedQuotes)
    ) {
      continue;
    }
    if (
      normalizedInstructions &&
      hasDecimalFactorMismatch(normalizedInstructions, combinedQuotes)
    ) {
      continue;
    }

    const combinedMedText = normalizeForMatch(
      `${med.name} ${normalizedPresentation} ${normalizedDose} ${normalizedInstructions} ${combinedQuotes}`,
    );
    const isPediatricMed = patientLooksPediatric || PEDIATRIC_CONTEXT_RE.test(combinedMedText);

    const safeDuration =
      med.durationDays !== undefined &&
      Number.isInteger(med.durationDays) &&
      med.durationDays >= 1 &&
      med.durationDays <= 365
        ? med.durationDays
        : undefined;

    extractedMedications.push({
      name: normalizeClinicalDosageText(med.name),
      activeIngredient: med.activeIngredient,
      presentation: normalizedPresentation,
      route: med.route || "Oral",
      quantity: med.quantity || "Conforme prescrição",
      doseCalculatedText: normalizedDose,
      frequencyText: med.frequencyText,
      scheduleInterval: med.scheduleInterval || "Conforme posologia",
      ...(safeDuration !== undefined ? { durationDays: safeDuration } : {}),
      instructions: normalizedInstructions,
      isContinuous: Boolean(med.isContinuous),
      ...(med.unmappedPediatricItem !== undefined
        ? { unmappedPediatricItem: med.unmappedPediatricItem }
        : {}),
      requiresWeightVerification:
        Boolean(med.requiresWeightVerification) || (isPediatricMed && weightMissing),
    });
  }

  const extractedExams: DocumentImportExamItem[] = [];
  for (const exam of parsed.extractedExams ?? []) {
    const examExcerpts = findMatchingExcerpts(
      survivingExcerpts,
      ["exam", "exame", "lab", "resultado"],
      exam.name,
    );
    if (examExcerpts.length === 0) continue;

    const combinedQuotes = examExcerpts.map((e) => e.sourceQuote).join(" ");
    const normalizedSummary = exam.resultSummary
      ? normalizeClinicalDosageText(exam.resultSummary)
      : undefined;
    if (normalizedSummary && hasDecimalFactorMismatch(normalizedSummary, combinedQuotes)) {
      continue;
    }

    extractedExams.push({
      name: exam.name,
      ...(exam.category ? { category: exam.category } : {}),
      ...(normalizedSummary ? { resultSummary: normalizedSummary } : {}),
      ...(exam.dateBr ? { dateBr: exam.dateBr } : {}),
    });
  }

  const safeSummary =
    parsed.extractedSummary &&
    isSummaryGrounded(parsed.extractedSummary, survivingExcerpts, normalizedPlainSource)
      ? normalizeClinicalDosageText(parsed.extractedSummary)
      : undefined;

  return {
    cardType: "document_import",
    sourceLabel: sanitizeFilename(opts.sourceLabel),
    ...(extractedPatient ? { extractedPatient } : {}),
    ...(extractedMedications.length > 0 ? { extractedMedications } : {}),
    ...(extractedExams.length > 0 ? { extractedExams } : {}),
    ...(safeSummary ? { extractedSummary: safeSummary } : {}),
    verifiedExcerpts: survivingExcerpts,
  };
}
