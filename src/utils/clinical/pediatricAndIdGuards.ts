import type { Patient } from "../../types";
import { dataLocalISO } from "../documentoClinico";

export interface PediatricHintItemLike {
  name?: string;
  presentation?: string;
  doseCalculatedText?: string;
  instructions?: string;
  pediatricMedId?: string;
  unmappedPediatricItem?: boolean;
  requiresWeightVerification?: boolean;
}

const PEDIATRIC_HINT_RE =
  /(?:\/kg|mg\/kg|gotas|xarope|suspens[aã]o|solu[cç][aã]o\s+oral|pedi[aá]tric|lactente|rec[eé]m-?nascido|\brn\b|\bmeses\b)/i;

function normPediatricText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Converte data ISO (`YYYY-MM-DD`) ou BR (`DD/MM/AAAA`) em objeto Date ao meio-dia local,
 * prevenindo deslocamento de dia por fuso UTC (-3h/-4h no Brasil).
 */
export function parseLocalIsoToDate(rawDate?: string): Date | null {
  if (!rawDate?.trim()) return null;
  const trimmed = rawDate.trim();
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
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
    return null;
  }
  return dt;
}

/**
 * Diferença em dias inteiros de calendário local (`toIso - fromIso`), imune a DST/UTC.
 */
export function diffLocalCalendarDays(fromIso?: string, toIso?: string): number | null {
  const fromDate = parseLocalIsoToDate(fromIso);
  const toDate = parseLocalIsoToDate(toIso ?? dataLocalISO());
  if (!fromDate || !toDate) return null;
  const fromUtc = Date.UTC(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  const toUtc = Date.UTC(toDate.getFullYear(), toDate.getMonth(), toDate.getDate());
  return Math.round((toUtc - fromUtc) / 86_400_000);
}

/**
 * Idade aproximada em dias a partir da data de nascimento ou `ageText`
 * (suporta composições como "14 anos e 10 dias", "3 anos e 6 meses" e abreviações "4 A", "4a", "8m", "12d").
 */
export function computeAgeDaysFromBirthOrText(
  birthDate?: string,
  ageText?: string,
  todayIso: string = dataLocalISO(),
): number | null {
  const birthDays = diffLocalCalendarDays(birthDate, todayIso);
  if (birthDays !== null && birthDays >= 0) {
    return birthDays;
  }
  if (!ageText?.trim()) return null;
  const nAge = normPediatricText(ageText);
  if (/\b(?:rn|recem-?nascido)\b/.test(nAge)) return 7;

  const yearsMatch = /\b(\d{1,3})\s*(?:anos?|a)\b/.exec(nAge);
  const monthsMatch = /\b(\d{1,3})\s*(?:meses|mes|m)\b/.exec(nAge);
  const daysMatch = /\b(\d{1,3})\s*(?:dias?|d)\b/.exec(nAge);

  if (yearsMatch || monthsMatch || daysMatch) {
    const years = yearsMatch ? Number(yearsMatch[1]) : 0;
    const months = monthsMatch ? Number(monthsMatch[1]) : 0;
    const days = daysMatch ? Number(daysMatch[1]) : 0;
    return Math.round(years * 365.25 + months * 30.4375 + days);
  }
  return null;
}

export function computeAgeYearsFromBirthDate(
  birthDate?: string,
  todayIso: string = dataLocalISO(),
): number | null {
  const birthDt = parseLocalIsoToDate(birthDate);
  const todayDt = parseLocalIsoToDate(todayIso);
  if (!birthDt || !todayDt) return null;
  let age = todayDt.getFullYear() - birthDt.getFullYear();
  const m = birthDt.getMonth();
  const tm = todayDt.getMonth();
  if (tm < m || (tm === m && todayDt.getDate() < birthDt.getDate())) {
    age -= 1;
  }
  return age;
}

export function deriveIsPediatric(
  patient: Pick<Patient, "weightCalcEnabled" | "birthDate" | "ageText">,
  items: readonly PediatricHintItemLike[] = [],
): boolean {
  if (patient.weightCalcEnabled === true) return true;
  const birthAge = computeAgeYearsFromBirthDate(patient.birthDate);
  if (birthAge !== null && birthAge < 12) return true;

  if (patient.ageText?.trim()) {
    const nAge = normPediatricText(patient.ageText);
    if (/\b(?:rn|recem-?nascido|lactente)\b/.test(nAge)) return true;
    const yearsMatch = /\b(\d{1,3})\s*(?:anos?|a)\b/.exec(nAge);
    if (yearsMatch) {
      if (Number(yearsMatch[1]) < 12) return true;
    } else if (/\b(?:\d{1,3}\s*(?:meses|mes|m|dias?|d)|mes|meses|dia|dias)\b/.test(nAge)) {
      return true;
    }
  }

  return items.some((item) => {
    if (item.pediatricMedId || item.unmappedPediatricItem || item.requiresWeightVerification) {
      return true;
    }
    const text = normPediatricText(
      `${item.name || ""} ${item.presentation || ""} ${item.doseCalculatedText || ""} ${item.instructions || ""}`,
    );
    return PEDIATRIC_HINT_RE.test(text);
  });
}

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
