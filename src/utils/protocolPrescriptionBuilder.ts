import { PEDIATRIC_MEDICATIONS } from "../data/pediatricMeds";
import type {
  PrescriptionItem,
  ProtocolMedicationOption,
  UnifiedClinicalProtocol,
} from "../types";
import { calculatePediatricDose } from "./doseCalculator";

export interface ProtocolMedicationPreview {
  isPediatricLinked: boolean;
  hasCalculatedDose: boolean;
  requiresWeight: boolean;
  doseSummary?: string;
  resolvedName: string;
  resolvedPresentation: string;
  resolvedPosology: string;
  isMaxDoseReached?: boolean;
}

/**
 * Ordena protocolos estritamente em ordem alfabética pt-BR (insensível a caixa/acentos).
 */
export function sortProtocolsAlphabetically<T extends { name: string }>(
  protocols: readonly T[],
): T[] {
  return [...protocols].sort((a, b) =>
    a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }),
  );
}

/**
 * Extrai a letra inicial normalizada (A–Z) para o índice alfabético rápido.
 */
export function getProtocolInitialLetter(name: string): string {
  const normalized = name
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
  const match = normalized.match(/[A-Z]/);
  return match ? match[0] : "#";
}

/**
 * Normaliza texto para busca rápida insensível a acentos e caixa.
 */
export function normalizeProtocolSearchText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function protocolMedicationKey(protocolId: string, medicationId: string): string {
  return `${protocolId}::${medicationId}`;
}

/**
 * Calcula a seleção padrão segura no card da patologia:
 * - Respeita `defaultSelected === false` (evitando duplicidade em alternativas mútuas como HAS, ITU e Candidíase).
 * - Quando há opções adulto e pediátrica, alterna por peso (<= 40 kg -> pediátrica; 0 ou > 40 kg -> adulta).
 * - Nunca pré-seleciona item exclusivamente pediátrico sem peso informado ("Sem peso, sem dose").
 */
export function getDefaultSelectedMedicationIds(
  protocol: UnifiedClinicalProtocol,
  patientWeight: number,
): string[] {
  const safeWeight = Number.isFinite(patientWeight) && patientWeight > 0 ? patientWeight : 0;
  const isPediatricPatient = safeWeight > 0 && safeWeight <= 40;
  const hasPediatricOptions = protocol.medications.some((m) => m.audience === "pediatric");
  const hasAdultOptions = protocol.medications.some((m) => m.audience === "adult");

  const selected: string[] = [];

  for (const med of protocol.medications) {
    if (med.defaultSelected === false) continue;

    if (hasPediatricOptions && hasAdultOptions) {
      if (isPediatricPatient && med.audience === "adult") continue;
      if (!isPediatricPatient && med.audience === "pediatric") continue;
    } else if (med.audience === "pediatric" && safeWeight <= 0) {
      continue;
    }

    selected.push(med.id);
  }

  return selected;
}

/**
 * Resolve a prévia exibida no card e no Drawer, integrando cálculo determinístico por peso
 * quando houver `pediatricMedId` cadastrado em PEDIATRIC_MEDICATIONS.
 */
export function resolveProtocolMedicationPreview(
  med: ProtocolMedicationOption,
  patientWeight: number,
): ProtocolMedicationPreview {
  const safeWeight = Number.isFinite(patientWeight) && patientWeight > 0 ? patientWeight : 0;
  const pedMed = med.pediatricMedId
    ? PEDIATRIC_MEDICATIONS.find((item) => item.id === med.pediatricMedId)
    : undefined;

  if (pedMed) {
    if (safeWeight > 0) {
      const calc = calculatePediatricDose(pedMed, safeWeight);
      return {
        isPediatricLinked: true,
        hasCalculatedDose: true,
        requiresWeight: false,
        doseSummary: calc.summaryBadge,
        resolvedName: pedMed.name,
        resolvedPresentation: pedMed.presentation,
        resolvedPosology: calc.formattedPrescriptionText,
        isMaxDoseReached: calc.isMaxDoseReached,
      };
    }

    return {
      isPediatricLinked: true,
      hasCalculatedDose: false,
      requiresWeight: med.audience === "pediatric",
      resolvedName: med.name,
      resolvedPresentation: med.presentation,
      resolvedPosology: med.posology,
    };
  }

  return {
    isPediatricLinked: false,
    hasCalculatedDose: false,
    requiresWeight: false,
    resolvedName: med.name,
    resolvedPresentation: med.presentation,
    resolvedPosology: med.posology,
  };
}

function resolveScheduleIntervalFromFrequency(frequency: string): string {
  if (frequency.includes("6/6")) return "6/6h";
  if (frequency.includes("8/8")) return "8/8h";
  if (frequency.includes("12/12")) return "12/12h";
  return "24/24h";
}

/**
 * Converte uma opção terapêutica do protocolo em `PrescriptionItem` determinístico.
 * Preserva o invariante sanitário: antimicrobianos NÃO recebem `isSpecialControl: true`.
 */
export function buildProtocolPrescriptionItem(
  med: ProtocolMedicationOption,
  _protocol: UnifiedClinicalProtocol,
  patientWeight: number,
  gerarId?: () => string,
): PrescriptionItem {
  const id = gerarId
    ? gerarId()
    : `prot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const safeWeight = Number.isFinite(patientWeight) && patientWeight > 0 ? patientWeight : 0;
  const pedMed = med.pediatricMedId
    ? PEDIATRIC_MEDICATIONS.find((item) => item.id === med.pediatricMedId)
    : undefined;

  if (pedMed) {
    if (safeWeight > 0) {
      const calc = calculatePediatricDose(pedMed, safeWeight);
      const fallbackQuantity =
        pedMed.unitType === "drops" || pedMed.unitType === "ml" ? "1 frasco" : "1 caixa";

      return {
        id,
        name: pedMed.name,
        presentation: pedMed.presentation,
        route: pedMed.route,
        quantity: med.quantity || fallbackQuantity,
        doseCalculatedText: calc.summaryBadge,
        frequencyText: pedMed.frequency,
        scheduleInterval:
          med.scheduleInterval || resolveScheduleIntervalFromFrequency(pedMed.frequency),
        scheduleTimes: [],
        durationDays: med.durationDays ?? pedMed.defaultDays,
        instructions: calc.formattedPrescriptionText,
        isContinuous: false,
        isSpecialControl: med.isSpecialControl ? true : undefined,
        calculatedFromWeight: safeWeight,
      };
    }

    if (med.audience === "pediatric") {
      return {
        id,
        name: pedMed.name,
        presentation: pedMed.presentation,
        route: pedMed.route,
        quantity: med.quantity,
        doseCalculatedText: "Calcular por peso",
        frequencyText: med.frequencyText || pedMed.frequency,
        scheduleInterval: med.scheduleInterval || "S.O.S",
        scheduleTimes: [],
        durationDays: med.durationDays ?? pedMed.defaultDays,
        instructions: `Posologia de referência (informar peso do paciente): ${med.posology}`,
        isContinuous: false,
        isSpecialControl: med.isSpecialControl ? true : undefined,
      };
    }
  }

  return {
    id,
    name: med.name,
    presentation: med.presentation,
    route: med.route,
    quantity: med.quantity,
    doseCalculatedText: med.posology,
    frequencyText: med.frequencyText,
    scheduleInterval: med.scheduleInterval,
    scheduleTimes: [],
    durationDays: med.durationDays,
    instructions:
      med.instructions || `Tomar ${med.posology} por via ${med.route.toLowerCase()}.`,
    isContinuous: Boolean(med.isContinuous),
    isSpecialControl: med.isSpecialControl ? true : undefined,
  };
}

/**
 * Monta todos os itens selecionados de um protocolo para inclusão direta na receita.
 */
export function buildSelectedProtocolItems(
  protocol: UnifiedClinicalProtocol,
  selectedIds: ReadonlySet<string> | string[],
  patientWeight: number,
  gerarId?: (idx: number) => string,
): PrescriptionItem[] {
  const selectedSet = Array.isArray(selectedIds) ? new Set(selectedIds) : selectedIds;
  return protocol.medications
    .filter((med) => selectedSet.has(med.id))
    .map((med, idx) =>
      buildProtocolPrescriptionItem(
        med,
        protocol,
        patientWeight,
        gerarId ? () => gerarId(idx) : undefined,
      ),
    );
}
