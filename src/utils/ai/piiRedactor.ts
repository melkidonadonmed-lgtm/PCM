import { AI_ABORT_STREAMS_EVENT } from "../../services/lgpdConsentService";
import type { Patient } from "../../types";

export interface PiiRedactionOptions {
  enabled?: boolean;
  patient?: Partial<Patient> | null;
}

export interface PiiRedactionResult {
  redactedText: string;
  redactionsCount: number;
  placeholdersUsed: string[];
}

export interface PiiRedactionSession {
  redact(text: string, options?: PiiRedactionOptions): PiiRedactionResult;
  rehydrate(text: string): string;
  clear(): void;
  dispose(): void;
}

interface CandidateSpan {
  start: number;
  end: number;
  prefix: string;
  priority: number;
  original: string;
}

const COMBINING_MARK_RE = /^[\u0300-\u036f]$/;
const EMAIL_RE = /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g;
const CNS_RE = /(?<!\d)(?:\d{15}|\d{3}\s\d{4}\s\d{4}\s\d{4})(?!\d)/g;
const CPF_RE = /(?<!\d)\d{3}\.?\d{3}\.?\d{3}-?\d{2}(?!\d)/g;
const CEP_RE = /(?<!\d)\d{5}-\d{3}(?!\d)/g;
const BR_PHONE_RE =
  /(?<!\d)(?:(?:\+55[\s-]*)?(?:\([1-9]{2}\)\s*|[1-9]{2}[\s-]+)(?:9\d{4}|\d{4})[\s-]?\d{4}|(?:\+55[\s-]*)?[1-9]{2}(?:9\d{4}|\d{4})-\d{4})(?!\d)/g;

const NAME_STOP_WORDS = new Set([
  "da",
  "de",
  "do",
  "das",
  "dos",
  "e",
  "jr",
  "junior",
  "filho",
  "neto",
  "sobrinho",
  "dia",
  "dor",
  "vez",
  "uso",
  "via",
  "sem",
  "com",
  "por",
  "nao",
  "sim",
  "ate",
  "mas",
  "sob",
]);

/**
 * Valida CPF pelos dígitos verificadores módulo 11 (evita falso positivo em códigos TUSS/lotes).
 */
export function isValidCpf(rawDigits: string): boolean {
  const digits = rawDigits.replace(/\D/g, "");
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) {
    return false;
  }

  const calcDigit = (sliceLen: number): number => {
    let sum = 0;
    for (let i = 0; i < sliceLen; i += 1) {
      sum += Number(digits[i]) * (sliceLen + 1 - i);
    }
    const mod = (sum * 10) % 11;
    return mod === 10 ? 0 : mod;
  };

  return calcDigit(9) === Number(digits[9]) && calcDigit(10) === Number(digits[10]);
}

/**
 * Valida Cartão Nacional de Saúde (15 dígitos) pela regra oficial do Ministério da Saúde.
 */
export function isValidCns(rawDigits: string): boolean {
  const digits = rawDigits.replace(/\D/g, "");
  if (digits.length !== 15) return false;

  const first = digits[0];
  if (first === "1" || first === "2") {
    const pis = digits.slice(0, 11);
    let sum = 0;
    for (let i = 0; i < 11; i += 1) {
      sum += Number(pis[i]) * (15 - i);
    }
    let remainder = sum % 11;
    let dv = 11 - remainder;
    if (dv === 11) dv = 0;
    if (dv === 10) {
      sum += 2;
      remainder = sum % 11;
      dv = 11 - remainder;
      return `${pis}001${dv}` === digits;
    }
    return `${pis}000${dv}` === digits;
  }

  if (first === "7" || first === "8" || first === "9") {
    let sum = 0;
    for (let i = 0; i < 15; i += 1) {
      sum += Number(digits[i]) * (15 - i);
    }
    return sum % 11 === 0;
  }

  return false;
}

function stripDiacriticsLower(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function isWordBoundaryChar(ch: string | undefined): boolean {
  if (!ch) return true;
  return !/[a-z0-9\u00C0-\u024F]/i.test(ch);
}

function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function collectRegexSpans(
  input: string,
  regex: RegExp,
  prefix: string,
  priority: number,
  accept?: (matched: string) => boolean,
): CandidateSpan[] {
  const spans: CandidateSpan[] = [];
  for (const match of input.matchAll(regex)) {
    const matched = match[0];
    const start = match.index;
    if (!matched || start === undefined) continue;
    if (accept && !accept(matched)) continue;
    spans.push({
      start,
      end: start + matched.length,
      prefix,
      priority,
      original: matched,
    });
  }
  return spans;
}

function collectNormalizedTermSpans(
  input: string,
  term: string,
  prefix: string,
  priority: number,
  minNormLength = 3,
): CandidateSpan[] {
  const trimmedTerm = term.trim();
  if (trimmedTerm.length < minNormLength) return [];
  const targetNorm = stripDiacriticsLower(trimmedTerm);
  if (targetNorm.length < minNormLength) return [];

  const normChars: string[] = [];
  const origStart: number[] = [];
  const origEnd: number[] = [];

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (COMBINING_MARK_RE.test(ch)) continue;
    const base = stripDiacriticsLower(ch);
    for (let k = 0; k < base.length; k += 1) {
      normChars.push(base[k]);
      origStart.push(i);
      origEnd.push(i + 1);
    }
  }

  const normText = normChars.join("");
  const spans: CandidateSpan[] = [];
  let cursor = 0;

  while (cursor <= normText.length - targetNorm.length) {
    const idx = normText.indexOf(targetNorm, cursor);
    if (idx === -1) break;

    const start = origStart[idx];
    let end = origEnd[idx + targetNorm.length - 1];
    while (end < input.length && COMBINING_MARK_RE.test(input[end])) {
      end += 1;
    }

    const beforeChar = start > 0 ? input[start - 1] : undefined;
    const afterChar = end < input.length ? input[end] : undefined;

    if (isWordBoundaryChar(beforeChar) && isWordBoundaryChar(afterChar)) {
      spans.push({ start, end, prefix, priority, original: input.slice(start, end) });
      cursor = idx + targetNorm.length;
    } else {
      cursor = idx + 1;
    }
  }

  return spans;
}

function resolveNonOverlappingSpans(candidates: CandidateSpan[]): CandidateSpan[] {
  if (candidates.length === 0) return [];
  const sorted = [...candidates].sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    const lenDiff = b.end - b.start - (a.end - a.start);
    if (lenDiff !== 0) return lenDiff;
    return b.priority - a.priority;
  });

  const resolved: CandidateSpan[] = [];
  let cursor = 0;
  for (const span of sorted) {
    if (span.start < cursor) continue;
    resolved.push(span);
    cursor = span.end;
  }
  return resolved;
}

/**
 * Cria uma sessão isolada de redação/re-hidratação de PII em memória (nunca persistida),
 * automaticamente limpa quando o plantão é higienizado (`AI_ABORT_STREAMS_EVENT`).
 */
export function createPiiRedactionSession(): PiiRedactionSession {
  const placeholderToOriginal = new Map<string, string>();
  const originalToPlaceholder = new Map<string, string>();
  let counters: Record<string, number> = {};

  const clear = () => {
    placeholderToOriginal.clear();
    originalToPlaceholder.clear();
    counters = {};
  };

  const onAbortEvent = () => clear();
  if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
    window.addEventListener(AI_ABORT_STREAMS_EVENT, onAbortEvent);
  }

  const register = (prefix: string, original: string): string => {
    const existing = originalToPlaceholder.get(original);
    if (existing) return existing;

    const nextCount = (counters[prefix] ?? 0) + 1;
    counters[prefix] = nextCount;
    const token =
      nextCount === 1 && prefix.endsWith("_NOME") ? `[${prefix}]` : `[${prefix}_${nextCount}]`;
    originalToPlaceholder.set(original, token);
    placeholderToOriginal.set(token, original);
    return token;
  };

  const redact = (text: string, options?: PiiRedactionOptions): PiiRedactionResult => {
    if (!text || options?.enabled === false) {
      return { redactedText: text || "", redactionsCount: 0, placeholdersUsed: [] };
    }

    const candidates: CandidateSpan[] = [
      ...collectRegexSpans(text, EMAIL_RE, "EMAIL", 100),
      ...collectRegexSpans(text, CNS_RE, "CNS", 100, isValidCns),
      ...collectRegexSpans(text, CPF_RE, "CPF", 100, isValidCpf),
      ...collectRegexSpans(text, CEP_RE, "CEP", 95),
      ...collectRegexSpans(text, BR_PHONE_RE, "TELEFONE", 95),
    ];

    const patient = options?.patient;
    if (patient?.name?.trim()) {
      candidates.push(...collectNormalizedTermSpans(text, patient.name, "PACIENTE_NOME", 85));
      for (const token of patient.name.trim().split(/\s+/)) {
        if (token.length >= 3 && !NAME_STOP_WORDS.has(stripDiacriticsLower(token))) {
          candidates.push(...collectNormalizedTermSpans(text, token, "PACIENTE_NOME", 60));
        }
      }
    }

    if (patient?.motherName?.trim()) {
      candidates.push(...collectNormalizedTermSpans(text, patient.motherName, "MAE_NOME", 85));
      for (const token of patient.motherName.trim().split(/\s+/)) {
        if (token.length >= 3 && !NAME_STOP_WORDS.has(stripDiacriticsLower(token))) {
          candidates.push(...collectNormalizedTermSpans(text, token, "MAE_NOME", 55));
        }
      }
    }

    if (patient?.documentNumber?.trim() && patient.documentNumber.trim().length >= 5) {
      candidates.push(...collectNormalizedTermSpans(text, patient.documentNumber, "DOC", 90, 5));
    }

    if (patient?.address?.trim() && patient.address.trim().length >= 6) {
      candidates.push(...collectNormalizedTermSpans(text, patient.address, "ENDERECO", 80, 6));
    }

    const spans = resolveNonOverlappingSpans(candidates);
    if (spans.length === 0) {
      return { redactedText: text, redactionsCount: 0, placeholdersUsed: [] };
    }

    const usedInCall = new Set<string>();
    let redactedText = "";
    let prev = 0;

    for (const span of spans) {
      redactedText += text.slice(prev, span.start);
      const placeholder = register(span.prefix, span.original);
      usedInCall.add(placeholder);
      redactedText += placeholder;
      prev = span.end;
    }
    redactedText += text.slice(prev);

    return {
      redactedText,
      redactionsCount: usedInCall.size,
      placeholdersUsed: Array.from(usedInCall),
    };
  };

  const rehydrate = (text: string): string => {
    if (!text || placeholderToOriginal.size === 0) return text;
    const orderedKeys = Array.from(placeholderToOriginal.keys()).sort(
      (a, b) => b.length - a.length,
    );
    const pattern = new RegExp(orderedKeys.map(escapeRegExp).join("|"), "g");
    return text.replace(pattern, (matched) => placeholderToOriginal.get(matched) ?? matched);
  };

  const dispose = () => {
    clear();
    if (typeof window !== "undefined" && typeof window.removeEventListener === "function") {
      window.removeEventListener(AI_ABORT_STREAMS_EVENT, onAbortEvent);
    }
  };

  return { redact, rehydrate, clear, dispose };
}
