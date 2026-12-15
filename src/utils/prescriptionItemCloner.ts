import { evaluatePediatricWeightStatus } from "../core/domain/patientDomain";
import type { Patient, PrescriptionItem } from "../types";
import { dataLocalISO } from "./documentoClinico";
import { classificarReceita } from "./isSpecialControlOrAntibiotic";

export function generateFreshItemId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `rx-${crypto.randomUUID()}`;
  }
  return `rx-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Clona itens de um modelo ou encontro gerando IDs únicos e reclassificando o regime sanitário
 * para evitar colisão de keys no React ou rebaixamento acidental ao aplicar/anexar.
 * Quando `targetPatient` é informado, limpa doses pediátricas obsoletas se o peso do destino
 * estiver ausente, vencido ou divergente do peso de cálculo original ("Sem peso, sem dose").
 */
export function clonePrescriptionModelItems(
  sourceItems: readonly PrescriptionItem[],
  targetPatient?: Patient,
): PrescriptionItem[] {
  const targetWeight =
    targetPatient && Number.isFinite(targetPatient.weightKg) && targetPatient.weightKg > 0
      ? targetPatient.weightKg
      : 0;
  const isTargetWeightStale = Boolean(
    targetPatient &&
      evaluatePediatricWeightStatus(
        {
          birthDate: targetPatient.birthDate,
          ageText: targetPatient.ageText,
          weightKg: targetWeight,
          weightMeasuredAtIso: targetPatient.weightMeasuredAtIso,
          weightCalcEnabled: targetPatient.weightCalcEnabled,
        },
        dataLocalISO(),
        sourceItems,
      ).isStale,
  );

  return sourceItems.map((item) => {
    const regimeReceita = classificarReceita(item);
    const isWeightBased = Boolean(item.pediatricMedId || item.calculatedFromWeight !== undefined);
    const weightMismatch =
      targetPatient !== undefined &&
      isWeightBased &&
      (targetWeight <= 0 ||
        isTargetWeightStale ||
        (item.calculatedFromWeight !== undefined &&
          Math.abs(item.calculatedFromWeight - targetWeight) > 0.001));

    if (weightMismatch) {
      return {
        ...item,
        id: generateFreshItemId(),
        regimeReceita,
        isSpecialControl: regimeReceita !== "simples",
        doseCalculatedText: "",
        calculatedFromWeight: undefined,
        instructions:
          "Peso ausente ou divergente — recalcular dose pediátrica para o peso real aferido do paciente antes de emitir.",
      };
    }

    return {
      ...item,
      id: generateFreshItemId(),
      regimeReceita,
      isSpecialControl: regimeReceita !== "simples",
    };
  });
}
