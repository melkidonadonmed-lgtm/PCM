import type { PediatricMedication, PrescriptionItem } from "../../types";
import { calculatePediatricDose } from "../doseCalculator";
import { normalizeText } from "../fuzzySearch";
import { isSpecialControlOrAntibiotic } from "../isSpecialControlOrAntibiotic";
import { type AllergyConflictAlert, detectAllergyConflicts } from "./allergySafetyCore";

export const PEDIATRIC_WEIGHT_PRESETS = [
  { label: "RN (3.5 kg)", weight: 3.5 },
  { label: "6m (8 kg)", weight: 8 },
  { label: "1 ano (10 kg)", weight: 10 },
  { label: "2 anos (12 kg)", weight: 12 },
  { label: "3 anos (15 kg)", weight: 15 },
  { label: "5 anos (20 kg)", weight: 20 },
  { label: "8 anos (25 kg)", weight: 25 },
  { label: "10 anos (32 kg)", weight: 32 },
  { label: "12 anos (40 kg)", weight: 40 },
] as const;

export function filterAndRankPediatricMedications(
  medications: readonly PediatricMedication[],
  selectedCategory: string,
  searchTerm: string,
): PediatricMedication[] {
  const byCategory = medications.filter(
    (med) => selectedCategory === "Todos" || med.category === selectedCategory,
  );
  const term = normalizeText(searchTerm);
  if (!term) return byCategory;

  const scored = byCategory
    .map((med, index) => {
      const normName = normalizeText(med.name);
      const normPres = normalizeText(med.presentation);
      const normCat = normalizeText(med.category);
      const normObs = normalizeText(med.observations);
      const isCombo = med.name.includes("+");

      let rank = 0;
      if (normName.startsWith(term)) rank = isCombo ? 90 : 100;
      else if (normName.split(/\s+/).some((w) => w.startsWith(term))) rank = isCombo ? 80 : 88;
      else if (normName.includes(term)) rank = isCombo ? 70 : 75;
      else if (normPres.includes(term) || normCat.includes(term)) rank = 50;
      else if (normObs.includes(term)) rank = 30;

      return { med, rank, index };
    })
    .filter((item) => item.rank > 0);

  scored.sort((a, b) => (b.rank !== a.rank ? b.rank - a.rank : a.index - b.index));
  return scored.map((item) => item.med);
}

export function buildPediatricAllergyConflictMap(
  medications: readonly PediatricMedication[],
  allergies: readonly string[] | undefined,
): Record<string, AllergyConflictAlert[]> {
  if (!allergies?.length) return {};
  const map: Record<string, AllergyConflictAlert[]> = {};
  for (const med of medications) {
    const conflicts = detectAllergyConflicts([{ name: med.name }], allergies);
    if (conflicts.length > 0) {
      map[med.id] = conflicts;
    }
  }
  return map;
}

export function buildPediatricPrescriptionItem(
  med: PediatricMedication,
  confirmedWeightKg: number,
): PrescriptionItem {
  const calc = calculatePediatricDose(med, confirmedWeightKg);
  const doseText =
    med.unitType === "drops" && calc.calculatedDrops !== undefined
      ? `${calc.dropsText} (${calc.volumeText})`
      : med.unitType === "fixed"
        ? med.doseCustomLabel || "Conforme orientação"
        : `${calc.volumeText} (${calc.rawDoseText})`;
  return {
    id: `presc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: med.name,
    presentation: med.presentation,
    route: med.route,
    quantity: "1 frasco",
    doseCalculatedText: doseText,
    frequencyText: med.frequency,
    scheduleInterval: med.frequency.includes("6/6")
      ? "6/6h"
      : med.frequency.includes("8/8")
        ? "8/8h"
        : med.frequency.includes("12/12")
          ? "12/12h"
          : "24/24h",
    scheduleTimes: [],
    durationDays: med.defaultDays || 5,
    instructions: calc.formattedPrescriptionText,
    isContinuous: false,
    isSpecialControl:
      Boolean(med.isSpecialControl) ||
      isSpecialControlOrAntibiotic(med.name) ||
      med.category.toLowerCase().includes("antibiótico") ||
      med.category.toLowerCase().includes("antibiotico"),
    calculatedFromWeight: confirmedWeightKg,
    pediatricMedId: med.id,
  };
}
