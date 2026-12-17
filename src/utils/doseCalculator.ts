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
      durationDays: med.defaultDays,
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

  if (med.maxDoseMg > 0 && targetMg >= med.maxDoseMg) {
    if (targetMg > med.maxDoseMg) {
      targetMg = med.maxDoseMg;
    }
    isMaxDoseReached = true;
  }

  // Calculate volume (mL)
  let volumeMl = 0;
  if (med.concentrationMgPerMl > 0) {
    volumeMl = targetMg / med.concentrationMgPerMl;
  }

  // Calculate drops deterministically from targetMg/volumeMl without unsafe floors,
  // enforcing maxDoseMg post-rounding and synchronizing finalMg/volumeMl with delivered drops.
  const dropsPerMl = med.dropsPerMl || 20;
  let calculatedDrops: number | undefined;
  let finalMg = targetMg;

  if (med.unitType === "drops") {
    let drops = Math.round(volumeMl * dropsPerMl);
    if (med.maxDoseMg > 0 && med.concentrationMgPerMl > 0) {
      const maxAllowedDrops = Math.floor(
        (med.maxDoseMg / med.concentrationMgPerMl) * dropsPerMl + 1e-9,
      );
      if (drops > maxAllowedDrops) {
        drops = maxAllowedDrops;
        isMaxDoseReached = true;
      }
    }
    calculatedDrops = drops;
    volumeMl = drops / dropsPerMl;
    if (med.concentrationMgPerMl > 0) {
      finalMg = Number((volumeMl * med.concentrationMgPerMl).toFixed(4));
      if (med.maxDoseMg > 0 && finalMg >= med.maxDoseMg - 1e-6) {
        isMaxDoseReached = true;
      }
    }
  }

  // Format texts
  // Vírgula decimal sem separador de milhar: "1.000 mg" seria lido como 1 mg.
  const mgFormatted =
    finalMg >= 1
      ? (Math.round(finalMg * 10) / 10).toLocaleString("pt-BR", { useGrouping: false })
      : Number(finalMg.toFixed(2)).toLocaleString("pt-BR", {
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
    posologyDetail =
      calculatedDrops === 0
        ? "Apresentação concentrada incompatível para este peso (< 1 gota) — utilizar solução oral ou via parenteral"
        : `Dar ${calculatedDrops} ${dropsUnit} (${mlText})`;
  } else {
    posologyDetail = `Administrar ${mlText} (${mgText})`;
  }

  const formattedPrescriptionText =
    med.unitType === "drops" && calculatedDrops === 0
      ? posologyDetail
      : buildDosePrescriptionText({
          dosePhrase: posologyDetail,
          route: med.route,
          frequencyText: med.frequency,
          durationDays: med.defaultDays,
        });

  let summaryBadge = "";
  if (med.unitType === "drops" && calculatedDrops !== undefined) {
    summaryBadge =
      calculatedDrops === 0 ? "Incompatível (< 1 gota)" : `${calculatedDrops} gts (${mlText})`;
  } else {
    summaryBadge = `${mlText} (${mgText})`;
  }

  return {
    medicationId: med.id,
    weightKg: safeWeight,
    calculatedMg: finalMg,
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
