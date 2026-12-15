import type { PediatricMedication } from "../types";

export interface CalculatedDoseResult {
  medicationId: string;
  weightKg: number;
  calculatedMg: number;
  calculatedMl: number;
  calculatedDrops?: number;
  isMaxDoseReached: boolean;
  rawDoseText: string;
  volumeText: string;
  dropsText: string;
  dosePhrase: string;
  formattedPrescriptionText: string;
  instructionsText?: string;
  summaryBadge: string;
}

const DURATION_CLAUSE_REGEX =
  /\b(?:por|durante)\s+(?:at[ée]\s+)?\d+|\b\d+\s*(?:(?:a|[–-])\s*\d+\s*)?dias?\b|\bdose\s+[úu]nica\b|\bcontinuamente\b|\buso\s+cont[íi]nuo\b/i;

export function hasExplicitDurationClause(text: string): boolean {
  return DURATION_CLAUSE_REGEX.test(text);
}

export function buildDosePrescriptionText(params: {
  dosePhrase: string;
  route: string;
  frequencyText: string;
  durationDays?: number;
}): string {
  const normalizedRoute = params.route.trim().toLowerCase();
  const normalizedFrequency = params.frequencyText.trim().replace(/\.+$/, "").toLowerCase();
  const hasDuration = hasExplicitDurationClause(normalizedFrequency);
  const daysClause =
    !hasDuration && typeof params.durationDays === "number" && params.durationDays > 0
      ? ` por ${params.durationDays} ${params.durationDays === 1 ? "dia" : "dias"}`
      : "";
  return `${params.dosePhrase} por via ${normalizedRoute}, ${normalizedFrequency}${daysClause}.`;
}

export function calculatePediatricDose(
  med: PediatricMedication,
  weightKg: number,
): CalculatedDoseResult {
  const safeWeight = Math.max(0.5, Math.min(120, weightKg));

  // Custom fixed dosages (e.g. Vitamin D or fixed dose labels)
  if (med.unitType === "fixed" || med.standardDoseMgKg === 0) {
    const text = med.doseCustomLabel || med.observations;
    const dosePhrase = `Administrar ${text}`;
    const formattedPrescriptionText = buildDosePrescriptionText({
      dosePhrase,
      route: med.route,
      frequencyText: med.frequency,
    });
    return {
      medicationId: med.id,
      weightKg: safeWeight,
      calculatedMg: 0,
      calculatedMl: 0,
      calculatedDrops: med.unitType === "drops" ? 10 : undefined,
      isMaxDoseReached: false,
      rawDoseText: "Dose Fixa",
      volumeText: "-",
      dropsText: text.includes("gotas") ? text : "-",
      dosePhrase,
      formattedPrescriptionText,
      instructionsText: formattedPrescriptionText,
      summaryBadge: text,
    };
  }

  // Calculate base mg
  let targetMg = safeWeight * med.standardDoseMgKg;
  let isMaxDoseReached = false;

  if (med.maxDoseMg > 0 && targetMg > med.maxDoseMg) {
    targetMg = med.maxDoseMg;
    isMaxDoseReached = true;
  }

  // Calculate volume (mL)
  let volumeMl = 0;
  if (med.concentrationMgPerMl > 0) {
    volumeMl = targetMg / med.concentrationMgPerMl;
  }

  // Calculate drops if drop-based medication
  const dropsPerMl = med.dropsPerMl || 20;
  let calculatedDrops: number | undefined;

  if (med.unitType === "drops") {
    // Exact or clinically standard drop counts
    if (med.id === "paracetamol-gotas") {
      // 1 gota / kg / dose (200 mg/mL -> 1 mL = 20 gotas = 200 mg -> 1 gota = 10 mg; 15 mg/kg -> 1.5 gotas/kg or clinically 1 gota/kg/dose)
      const drops = Math.min(100, Math.round(safeWeight * 1.0)); // standard pediatric practice in Brazil: 1 gota/kg
      calculatedDrops = drops;
      volumeMl = drops / 20;
    } else if (med.id === "dipirona-gotas") {
      // 500 mg/mL (1 gota = 25 mg). Dose 20 mg/kg -> for 12 kg = 240 mg -> approx 10 a 12 gotas (0.5 a 1 gota/kg)
      const drops = Math.min(40, Math.max(4, Math.round((targetMg / 500) * 20)));
      calculatedDrops = drops;
      volumeMl = drops / 20;
    } else if (med.id === "ibuprofeno-gotas-50") {
      // 50 mg/mL (1 gota = 2.5 mg). 10 mg/kg -> 4 gotas/kg
      const drops = Math.min(160, Math.round(safeWeight * 3));
      calculatedDrops = drops;
      volumeMl = drops / 20;
    } else if (med.id === "ibuprofeno-gotas-100") {
      // 100 mg/mL (1 gota = 5 mg). 10 mg/kg -> 2 gotas/kg (1 a 2 gotas por kg)
      const drops = Math.min(80, Math.max(3, Math.round(safeWeight * 1.5)));
      calculatedDrops = drops;
      volumeMl = drops / 20;
    } else if (med.id === "simeticona-gotas") {
      const drops = safeWeight < 12 ? 8 : 16;
      calculatedDrops = drops;
      volumeMl = drops / 25;
    } else {
      calculatedDrops = Math.round(volumeMl * dropsPerMl);
    }
  }

  // Format texts
  // Vírgula decimal sem separador de milhar: "1.000 mg" seria lido como 1 mg.
  const mgFormatted =
    targetMg >= 1
      ? (Math.round(targetMg * 10) / 10).toLocaleString("pt-BR", { useGrouping: false })
      : Number(targetMg.toFixed(2)).toLocaleString("pt-BR", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
          useGrouping: false,
        });
  const mgText = `${mgFormatted} mg`;
  const mlText =
    volumeMl >= 1
      ? `${(Math.round(volumeMl * 10) / 10).toLocaleString("pt-BR", { useGrouping: false })} mL`
      : `${(Math.round(volumeMl * 100) / 100).toLocaleString("pt-BR", { useGrouping: false })} mL`;
  const dropsUnit = calculatedDrops === 1 ? "gota" : "gotas";
  const dropsText = calculatedDrops !== undefined ? `${calculatedDrops} ${dropsUnit}` : "-";

  // Build high-fidelity prescription text
  let posologyDetail = "";
  if (med.unitType === "drops" && calculatedDrops !== undefined) {
    posologyDetail = `Dar ${calculatedDrops} ${dropsUnit} (${mlText})`;
  } else {
    posologyDetail = `Administrar ${mlText} (${mgText})`;
  }

  const formattedPrescriptionText = buildDosePrescriptionText({
    dosePhrase: posologyDetail,
    route: med.route,
    frequencyText: med.frequency,
    durationDays: med.defaultDays,
  });

  let summaryBadge = "";
  if (med.unitType === "drops" && calculatedDrops !== undefined) {
    summaryBadge = `${calculatedDrops} gts (${mlText})`;
  } else {
    summaryBadge = `${mlText} (${mgText})`;
  }

  return {
    medicationId: med.id,
    weightKg: safeWeight,
    calculatedMg: targetMg,
    calculatedMl: volumeMl,
    calculatedDrops,
    isMaxDoseReached,
    rawDoseText: mgText,
    volumeText: mlText,
    dropsText,
    dosePhrase: posologyDetail,
    formattedPrescriptionText,
    instructionsText: formattedPrescriptionText,
    summaryBadge,
  };
}

export function generateScheduleTimes(interval: string, initialHour: number = 8): string[] {
  let step = 6;
  if (interval.includes("4/4") || interval.includes("4 em 4")) step = 4;
  else if (interval.includes("6/6") || interval.includes("6 em 6")) step = 6;
  else if (interval.includes("8/8") || interval.includes("8 em 8")) step = 8;
  else if (interval.includes("12/12") || interval.includes("12 em 12")) step = 12;
  else if (
    interval.includes("24/24") ||
    interval.includes("1x ao dia") ||
    interval.includes("1 vez ao dia")
  )
    step = 24;
  else return [];

  const times: string[] = [];
  const count = 24 / step;
  for (let i = 0; i < count; i++) {
    const h = (initialHour + i * step) % 24;
    const str = `${h.toString().padStart(2, "0")}:00`;
    times.push(str);
  }
  return times;
}
