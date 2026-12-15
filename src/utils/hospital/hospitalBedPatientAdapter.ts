import type { HospitalBedPatientRecord } from "../../core/domain/clinicalEntities";
import type { Patient } from "../../types";

const NO_ALLERGY_STATEMENT_RE =
  /^(?:nega\b|sem\s+alerg|nkda\b|n[aã]o\s+refer|n[aã]o\s+relat|desconhecid|nenhum|ausente)/i;

/**
 * Converte o texto livre de alergias do leito hospitalar em lista limpa de substâncias/alérgenos,
 * descartando declarações negativas literais ("Nega alergias", "NKDA", etc.).
 */
export function parseBedAllergiesList(allergiesText?: string): string[] {
  if (!allergiesText?.trim()) return [];
  const trimmed = allergiesText.trim();
  if (NO_ALLERGY_STATEMENT_RE.test(trimmed)) return [];
  return trimmed
    .split(/[,;\n]+/)
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0 && !NO_ALLERGY_STATEMENT_RE.test(entry));
}

/**
 * Normaliza abreviações hospitalares de idade (ex.: "4 A" -> "4 anos") para compatibilidade
 * integral com a trava pediátrica `"Sem peso, sem dose"` (`deriveIsPediatric`).
 */
export function normalizeBedAgeText(ageYearsText?: string): string {
  const trimmed = ageYearsText?.trim() ?? "";
  if (!trimmed) return "";
  const match = /^(\d{1,3})\s*a(?:nos?)?$/i.exec(trimmed);
  if (match) {
    const years = Number(match[1]);
    return `${years} ${years === 1 ? "ano" : "anos"}`;
  }
  return trimmed;
}

/**
 * Constrói um `Patient` isolado a partir exclusivamente dos dados do leito hospitalar ativo,
 * impedindo contaminação cruzada com o prontuário ambulatorial em `#hospital/ia`.
 */
export function buildPatientFromHospitalBed(bed: HospitalBedPatientRecord): Patient {
  const rawWeight = bed.vitalSignsLatest?.weightKg;
  const weightKg =
    typeof rawWeight === "number" && Number.isFinite(rawWeight) && rawWeight > 0 && rawWeight <= 400
      ? rawWeight
      : 0;
  const bedSex = (bed as HospitalBedPatientRecord & { sex?: "" | "M" | "F" }).sex;
  const safeSex: "" | "M" | "F" = bedSex === "M" || bedSex === "F" ? bedSex : "";

  return {
    id: bed.id,
    name: bed.patientNameOrInitials || "",
    birthDate: bed.birthDateBr || "",
    ageText: normalizeBedAgeText(bed.ageYearsText),
    weightKg,
    weightCalcEnabled: false,
    gender: safeSex === "M" ? "male" : safeSex === "F" ? "female" : "other",
    sex: safeSex,
    allergies: parseBedAllergiesList(bed.allergiesText),
    cns: bed.cns || "",
    documentNumber: bed.medicalRecordNumber || "",
  };
}
