import type { Patient } from "../../types";
import {
  computeAgeDaysFromBirthOrText,
  deriveIsPediatric,
  diffLocalCalendarDays,
  isValidCns,
  isValidCpf,
  type PediatricHintItemLike,
} from "../../utils/clinical/pediatricAndIdGuards";
import { dataLocalISO } from "../../utils/documentoClinico";

export type VaultEntityType = "patient" | "encounter" | "hospital_bed";

export interface VaultOutboxEntry {
  key: string;
  entityType: VaultEntityType;
  entityId: string;
  op: "upsert" | "delete";
  updatedAt: number;
}

export interface PatientEntity {
  id: string;
  name: string;
  normalizedName: string;
  documentNumber?: string;
  cpfNormalized?: string;
  cnsNormalized?: string;
  birthDateIso?: string;
  ageText?: string;
  sex?: "" | "M" | "F";
  gender: "male" | "female" | "other";
  motherName?: string;
  phone?: string;
  address?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  cep?: string;
  weightKg: number;
  weightMeasuredAtIso?: string;
  weightCalcEnabled?: boolean;
  allergies: string[];
  allergyTombstones?: Record<string, number>;
  notes?: string;
  primaryClinicId: string;
  clinicIds: string[];
  lastEncounterAt?: number;
  archived?: boolean;
  schemaVersion: 1;
  createdAt: number;
  updatedAt: number;
}

export interface PediatricWeightGuardInfo {
  isPediatric: boolean;
  isStale: boolean;
  maxAgeDays: number | null;
  weightAgeDays: number | null;
  requiresConfirmation: boolean;
  failClosedWeightKg: number;
  lastRecordedWeightKg: number;
  lastWeightMeasuredAtIso?: string;
  reason?: string;
}

export function normalizePatientSearchName(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function extractValidatedCpf(raw?: string): string | undefined {
  if (!raw?.trim()) return undefined;
  const digits = raw.replace(/\D/g, "");
  return digits.length === 11 && isValidCpf(digits) ? digits : undefined;
}

export function extractValidatedCns(raw?: string): string | undefined {
  if (!raw?.trim()) return undefined;
  const digits = raw.replace(/\D/g, "");
  return digits.length === 15 && isValidCns(digits) ? digits : undefined;
}

/**
 * Resolve correspondência automática estritamente por CPF validado ou CNS validado.
 * Nunca funde pacientes automaticamente apenas por nome (Meta 1 de Segurança do Paciente PNSP).
 */
export function resolveAutomaticPatientMatch(
  candidates: readonly PatientEntity[],
  incoming: Pick<PatientEntity, "cpfNormalized" | "cnsNormalized">,
): PatientEntity | null {
  if (incoming.cnsNormalized) {
    const byCns = candidates.find((c) => c.cnsNormalized === incoming.cnsNormalized);
    if (byCns) return byCns;
  }
  if (incoming.cpfNormalized) {
    const byCpf = candidates.find((c) => c.cpfNormalized === incoming.cpfNormalized);
    if (byCpf) return byCpf;
  }
  return null;
}

/**
 * Avalia validade de peso pediátrico com trava fail-closed ("Sem peso, sem dose"):
 * - Recém-nascido (< 28 dias): exige peso confirmado no mesmo dia (0 dias);
 * - Lactente (28 dias a < 2 anos): máximo 14 dias;
 * - Criança (2 a < 12 anos, ou `weightCalcEnabled === true`, ou peso <= 40 kg): máximo 30 dias.
 */
export function evaluatePediatricWeightStatus(
  entity: Pick<
    PatientEntity,
    "birthDateIso" | "ageText" | "weightKg" | "weightMeasuredAtIso" | "weightCalcEnabled"
  > & { birthDate?: string },
  todayIso: string = dataLocalISO(),
  items: readonly PediatricHintItemLike[] = [],
): PediatricWeightGuardInfo {
  const birth = entity.birthDateIso || entity.birthDate;
  const ageDays = computeAgeDaysFromBirthOrText(birth, entity.ageText, todayIso);
  const weightKg = Number.isFinite(entity.weightKg) && entity.weightKg > 0 ? entity.weightKg : 0;

  const isPediatricByAge = ageDays !== null && ageDays < 12 * 365.25;
  const isPediatric =
    isPediatricByAge ||
    entity.weightCalcEnabled === true ||
    (ageDays === null && weightKg > 0 && weightKg <= 40) ||
    deriveIsPediatric(
      {
        weightCalcEnabled: entity.weightCalcEnabled,
        birthDate: birth,
        ageText: entity.ageText,
      },
      items,
    );

  if (!isPediatric) {
    return {
      isPediatric: false,
      isStale: false,
      maxAgeDays: null,
      weightAgeDays: null,
      requiresConfirmation: false,
      failClosedWeightKg: weightKg,
      lastRecordedWeightKg: weightKg,
      lastWeightMeasuredAtIso: entity.weightMeasuredAtIso,
    };
  }

  let maxAgeDays = 30;
  if (ageDays !== null && ageDays < 28) {
    maxAgeDays = 0;
  } else if (ageDays !== null && ageDays < 2 * 365.25) {
    maxAgeDays = 14;
  }

  if (weightKg <= 0) {
    return {
      isPediatric: true,
      isStale: true,
      maxAgeDays,
      weightAgeDays: null,
      requiresConfirmation: true,
      failClosedWeightKg: 0,
      lastRecordedWeightKg: 0,
      lastWeightMeasuredAtIso: entity.weightMeasuredAtIso,
      reason: "Peso pediátrico não informado (Sem peso, sem dose).",
    };
  }

  const weightAgeDays = entity.weightMeasuredAtIso
    ? diffLocalCalendarDays(entity.weightMeasuredAtIso, todayIso)
    : null;

  const isStale = weightAgeDays === null || weightAgeDays < 0 || weightAgeDays > maxAgeDays;

  if (isStale) {
    const reason =
      weightAgeDays === null
        ? `Peso anterior (${weightKg.toLocaleString("pt-BR")} kg) sem data de medição confirmada.`
        : maxAgeDays === 0
          ? `Recém-nascido: confirme o peso de hoje antes de calcular doses (último: ${weightKg.toLocaleString("pt-BR")} kg).`
          : `Peso registrado há ${weightAgeDays} dias (limite pediátrico: ${maxAgeDays} dias). Confirme o peso atual.`;

    return {
      isPediatric: true,
      isStale: true,
      maxAgeDays,
      weightAgeDays,
      requiresConfirmation: true,
      failClosedWeightKg: 0,
      lastRecordedWeightKg: weightKg,
      lastWeightMeasuredAtIso: entity.weightMeasuredAtIso,
      reason,
    };
  }

  return {
    isPediatric: true,
    isStale: false,
    maxAgeDays,
    weightAgeDays,
    requiresConfirmation: false,
    failClosedWeightKg: weightKg,
    lastRecordedWeightKg: weightKg,
    lastWeightMeasuredAtIso: entity.weightMeasuredAtIso,
  };
}

export function createPatientEntityId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `p_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function buildEmptyOutpatientPatient(id: string | null = null): Patient {
  return {
    id: id ?? "",
    name: "",
    weightKg: 0,
    weightCalcEnabled: false,
    birthDate: "",
    ageText: "",
    gender: "male",
    sex: "",
    documentNumber: "",
    phone: "",
    allergies: [],
  };
}
