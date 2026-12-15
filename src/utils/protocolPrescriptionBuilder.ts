import { PEDIATRIC_MEDICATIONS } from "../data/pediatricMeds";
import type {
  Patient,
  PediatricMedication,
  PrescriptionItem,
  ProtocolMedicationOption,
  UnifiedClinicalProtocol,
} from "../types";
import { computeAgeDaysFromBirthOrText, deriveIsPediatric } from "./clinical/pediatricAndIdGuards";
import { buildDosePrescriptionText, calculatePediatricDose } from "./doseCalculator";

export type ProtocolsSubTab = "patologias" | "urgencia";

export interface ProtocolNavigationRequest {
  requestId: number;
  protocolId?: string | null;
  query?: string | null;
  subTab?: ProtocolsSubTab;
}

export interface ProtocolNavigationLocalState {
  subTab: ProtocolsSubTab;
  activeDrawerProtocolId: string | null;
  searchQuery: string;
  selectedCategory: string;
  selectedLetter: string;
}

/**
 * Resolve uma solicitação incremental de navegação vinda da paleta de comandos.
 * Retorna `null` se não houver nova solicitação ou se o `requestId` já tiver sido consumido.
 */
export function resolveProtocolNavigationTransition(
  current: ProtocolNavigationLocalState,
  request: ProtocolNavigationRequest | null | undefined,
  lastConsumedRequestId: number,
): ProtocolNavigationLocalState | null {
  if (!request || request.requestId === lastConsumedRequestId) {
    return null;
  }
  if (request.protocolId) {
    return {
      ...current,
      activeDrawerProtocolId: request.protocolId,
      subTab: "patologias",
    };
  }
  if (request.query !== null && request.query !== undefined) {
    return {
      ...current,
      searchQuery: request.query,
      selectedCategory: "Todas",
      selectedLetter: "Todas",
      activeDrawerProtocolId: null,
      subTab: "patologias",
    };
  }
  if (request.subTab) {
    return {
      ...current,
      activeDrawerProtocolId: null,
      subTab: request.subTab,
    };
  }
  return null;
}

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
  patient?: Pick<Patient, "weightCalcEnabled" | "birthDate" | "ageText">,
): string[] {
  const safeWeight = Number.isFinite(patientWeight) && patientWeight > 0 ? patientWeight : 0;
  const ageDays = patient
    ? computeAgeDaysFromBirthOrText(patient.birthDate, patient.ageText)
    : null;
  const isPediatricPatient = patient
    ? deriveIsPediatric(patient) || (ageDays === null && safeWeight > 0 && safeWeight <= 40)
    : safeWeight > 0 && safeWeight <= 40;
  const hasPediatricOptions = protocol.medications.some((m) => m.audience === "pediatric");
  const hasAdultOptions = protocol.medications.some((m) => m.audience === "adult");

  const selected: string[] = [];

  for (const med of protocol.medications) {
    if (med.defaultSelected === false) continue;

    if (hasPediatricOptions && hasAdultOptions) {
      if (isPediatricPatient && med.audience === "adult") continue;
      if (!isPediatricPatient && med.audience === "pediatric") continue;
      if (med.audience === "pediatric" && safeWeight <= 0) continue;
    } else if (med.audience === "pediatric" && safeWeight <= 0) {
      continue;
    }

    selected.push(med.id);
  }

  return selected;
}

interface ResolvedProtocolCalculatedSchedule {
  summaryBadge: string;
  isMaxDoseReached: boolean;
  frequencyText: string;
  scheduleInterval: string;
  durationDays?: number;
  instructions: string;
  route: string;
}

function resolveScheduleIntervalFromFrequency(frequency: string): string {
  if (frequency.includes("6/6") || frequency.includes("6 em 6")) return "6/6h";
  if (frequency.includes("8/8") || frequency.includes("8 em 8")) return "8/8h";
  if (frequency.includes("12/12") || frequency.includes("12 em 12")) return "12/12h";
  return "24/24h";
}

/**
 * Concilia dose calculada por peso com o esquema específico do protocolo (frequência e duração),
 * garantindo 100% de paridade entre prévia, receita A4 e texto compartilhado sem duplicar duração.
 */
function resolveCalculatedProtocolSchedule(
  med: ProtocolMedicationOption,
  pedMed: PediatricMedication,
  safeWeight: number,
): ResolvedProtocolCalculatedSchedule {
  const calc = calculatePediatricDose(pedMed, safeWeight);
  const frequencyText = med.frequencyText.trim() || pedMed.frequency;
  const durationDays = med.durationDays ?? pedMed.defaultDays;
  const route = med.route.trim() || pedMed.route;
  const scheduleInterval =
    med.scheduleInterval || resolveScheduleIntervalFromFrequency(frequencyText);
  const instructions = buildDosePrescriptionText({
    dosePhrase: calc.dosePhrase,
    route,
    frequencyText,
    durationDays,
  });

  return {
    summaryBadge: calc.summaryBadge,
    isMaxDoseReached: calc.isMaxDoseReached,
    frequencyText,
    scheduleInterval,
    durationDays,
    instructions,
    route,
  };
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
      const resolved = resolveCalculatedProtocolSchedule(med, pedMed, safeWeight);
      return {
        isPediatricLinked: true,
        hasCalculatedDose: true,
        requiresWeight: false,
        doseSummary: resolved.summaryBadge,
        resolvedName: pedMed.name,
        resolvedPresentation: pedMed.presentation,
        resolvedPosology: resolved.instructions,
        isMaxDoseReached: resolved.isMaxDoseReached,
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
  const id = gerarId ? gerarId() : `prot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const safeWeight = Number.isFinite(patientWeight) && patientWeight > 0 ? patientWeight : 0;
  const pedMed = med.pediatricMedId
    ? PEDIATRIC_MEDICATIONS.find((item) => item.id === med.pediatricMedId)
    : undefined;

  if (pedMed) {
    if (safeWeight > 0) {
      const resolved = resolveCalculatedProtocolSchedule(med, pedMed, safeWeight);
      const fallbackQuantity =
        pedMed.unitType === "drops" || pedMed.unitType === "ml" ? "1 frasco" : "1 caixa";

      return {
        id,
        name: pedMed.name,
        presentation: pedMed.presentation,
        route: resolved.route,
        quantity: med.quantity || fallbackQuantity,
        doseCalculatedText: resolved.summaryBadge,
        frequencyText: resolved.frequencyText,
        scheduleInterval: resolved.scheduleInterval,
        scheduleTimes: [],
        durationDays: resolved.durationDays,
        instructions: resolved.instructions,
        isContinuous: false,
        isSpecialControl: med.isSpecialControl ? true : undefined,
        calculatedFromWeight: safeWeight,
        pediatricMedId: pedMed.id,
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
    instructions: med.instructions || `Tomar ${med.posology} por via ${med.route.toLowerCase()}.`,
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
  const safeWeight = Number.isFinite(patientWeight) && patientWeight > 0 ? patientWeight : 0;
  const selectedSet = Array.isArray(selectedIds) ? new Set(selectedIds) : selectedIds;
  return protocol.medications
    .filter((med) => selectedSet.has(med.id) && !(med.audience === "pediatric" && safeWeight <= 0))
    .map((med, idx) =>
      buildProtocolPrescriptionItem(
        med,
        protocol,
        safeWeight,
        gerarId ? () => gerarId(idx) : undefined,
      ),
    );
}
