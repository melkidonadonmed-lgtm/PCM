import type { DocumentImportVerifiedExcerpt } from "../../../shared/contracts/ai";
import { normalizeMgText } from "./a2uiClinicalValidator";

export const SUS_OBJECTIVE_LAB_FIELD_ALIASES = {
  renalCreatinine: ["renalcreatinine", "creatinina", "cr"],
  renalEtfg: ["renaletfg", "etfg", "tfg", "clcr", "filtracao"],
  sinanNumber: ["sinannumber", "sinan", "notificacao"],
  symptomsStartDate: ["symptomsstartdate", "inicio", "sintomas"],
  gynecologyDum: ["gynecologydum", "dum", "menstruacao"],
} as const;

export type SusObjectiveLabFieldKey = keyof typeof SUS_OBJECTIVE_LAB_FIELD_ALIASES;

export const SUS_OBJECTIVE_LAB_KEYS = new Set<string>(Object.keys(SUS_OBJECTIVE_LAB_FIELD_ALIASES));

const EXACT_DATE_OBJECTIVE_KEYS = new Set<SusObjectiveLabFieldKey>([
  "symptomsStartDate",
  "gynecologyDum",
]);

const EXACT_DIGIT_OBJECTIVE_KEYS = new Set<SusObjectiveLabFieldKey>([
  "sinanNumber",
  "symptomsStartDate",
  "gynecologyDum",
]);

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

export function stripHtmlTags(text: string): string {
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

export function normalizeMatchText(value: string): string {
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

function numbersMatch(a: number, b: number, exact: boolean): boolean {
  if (exact) return Math.abs(a - b) <= 1e-6;
  const tol = Math.max(1e-6, Math.abs(b) * 0.005);
  return Math.abs(a - b) <= tol;
}

function extractCanonicalDates(text: string): Array<[number, number, number]> {
  const dates: Array<[number, number, number]> = [];
  for (const m of text.matchAll(/\b(\d{4})[/-](\d{1,2})[/-](\d{1,2})\b/g)) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) dates.push([y, mo, d]);
  }
  for (const m of text.matchAll(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{4})\b/g)) {
    const d = Number(m[1]);
    const mo = Number(m[2]);
    const y = Number(m[3]);
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) dates.push([y, mo, d]);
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

function matchesSusObjectiveAlias(normExField: string, aliases: readonly string[]): boolean {
  if (normExField.length < 2) return false;
  if (normExField.length < 3) {
    return aliases.some((alias) => normExField === alias);
  }
  return aliases.some(
    (alias) => normExField === alias || (alias.length >= 3 && normExField.includes(alias)),
  );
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

export function sanitizeSusVerifiedExcerpts(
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
    const exactKind = detectExactObjectiveKind(cleanField);
    if (exactKind === "date") {
      if (!matchesExactDateInQuote(cleanValue, cleanQuote)) continue;
    } else if (exactKind === "sinan") {
      if (!matchesExactSinanInQuote(cleanValue, cleanQuote)) continue;
    } else if (hasDecimalFactorMismatch(cleanValue, cleanQuote, false)) {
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

export function findMatchingSusObjectiveExcerpt(
  fieldKey: SusObjectiveLabFieldKey,
  fieldValue: string,
  excerpts: readonly DocumentImportVerifiedExcerpt[],
): DocumentImportVerifiedExcerpt | undefined {
  if (excerpts.length === 0) return undefined;
  const aliases = SUS_OBJECTIVE_LAB_FIELD_ALIASES[fieldKey];
  const isDateKey = EXACT_DATE_OBJECTIVE_KEYS.has(fieldKey);
  const requireExact = EXACT_DIGIT_OBJECTIVE_KEYS.has(fieldKey);
  const normVal = normalizeMatchText(fieldValue);
  const valNums = extractNormalizedNumbers(fieldValue);

  return excerpts.find((ex) => {
    const normExField = normalizeMatchText(ex.field).replace(/[^a-z0-9]/g, "");
    if (!matchesSusObjectiveAlias(normExField, aliases)) return false;

    // Ancoragem estrita exclusivamente contra ex.sourceQuote (nunca permitir auto-atesto via ex.value)
    if (isDateKey) {
      return matchesExactDateInQuote(fieldValue, ex.sourceQuote);
    }
    if (fieldKey === "sinanNumber") {
      return matchesExactSinanInQuote(fieldValue, ex.sourceQuote);
    }
    if (hasDecimalFactorMismatch(fieldValue, ex.sourceQuote, requireExact)) return false;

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
