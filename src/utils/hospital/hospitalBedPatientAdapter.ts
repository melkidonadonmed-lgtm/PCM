import type { HospitalBedPatientRecord } from "../../core/domain/clinicalEntities";
import { evaluatePediatricWeightStatus } from "../../core/domain/patientDomain";
import type { Patient } from "../../types";
import { parseAllergiesInputText } from "../clinical/allergySafetyCore";
import { dataLocalISO } from "../documentoClinico";
import { parseDateBrOrIsoToIso } from "./hospitalEvolutionFormatter";

/**
 * Converte o texto livre de alergias do leito hospitalar em lista limpa de substâncias/alérgenos,
 * delegando ao parser canônico (filtra NKDA/NDA/negações e preserva exceções após "exceto"/"salvo").
 */
export function parseBedAllergiesList(allergiesText?: string): string[] {
  return parseAllergiesInputText(allergiesText);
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
 * impedindo contaminação cruzada com o prontuário ambulatorial em `#hospital/ia` e aplicando
 * trava fail-closed para pesos pediátricos vencidos (`vitalSignsLatest.measuredAtIso`).
 */
export function buildPatientFromHospitalBed(
  bed: HospitalBedPatientRecord,
  todayIso: string = dataLocalISO(),
): Patient {
  const rawWeight = bed.vitalSignsLatest?.weightKg;
  const parsedWeight =
    typeof rawWeight === "number" && Number.isFinite(rawWeight) && rawWeight > 0 && rawWeight <= 400
      ? rawWeight
      : 0;
  const ageText = normalizeBedAgeText(bed.ageYearsText);
  const measuredAtIso =
    parseDateBrOrIsoToIso(bed.vitalSignsLatest?.measuredAtIso || "") || undefined;
  let weightKg = parsedWeight;

  if (parsedWeight > 0) {
    const weightGuard = evaluatePediatricWeightStatus(
      {
        birthDate: bed.birthDateBr || "",
        ageText,
        weightKg: parsedWeight,
        weightMeasuredAtIso: measuredAtIso,
        weightCalcEnabled: false,
      },
      todayIso,
    );
    if (weightGuard.isPediatric && weightGuard.isStale) {
      weightKg = 0;
    }
  }

  const bedSex = (bed as HospitalBedPatientRecord & { sex?: "" | "M" | "F" }).sex;
  const safeSex: "" | "M" | "F" = bedSex === "M" || bedSex === "F" ? bedSex : "";

  return {
    id: bed.id,
    name: bed.patientNameOrInitials || "",
    birthDate: bed.birthDateBr || "",
    ageText,
    weightKg,
    ...(measuredAtIso ? { weightMeasuredAtIso: measuredAtIso } : {}),
    weightCalcEnabled: false,
    gender: safeSex === "M" ? "male" : safeSex === "F" ? "female" : "other",
    sex: safeSex,
    allergies: parseBedAllergiesList(bed.allergiesText),
    cns: bed.cns || "",
    documentNumber: bed.medicalRecordNumber || "",
  };
}
