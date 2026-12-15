import { describe, expect, it } from "vitest";
import {
  calculateLawtonYoung,
  calculatePhasesScore,
  calculateSagittalBalance,
  calculateVasograde,
} from "../utils/scores/neuroSpineEngine";

describe("Escores Neurovasculares e Espinopélvicos (neuroSpineEngine)", () => {
  it("calcula equilíbrio sagital, Lawton-Young, PHASES e Vasograde com alertas geométricos determinísticos", () => {
    const inconsistentSagittal = calculateSagittalBalance({
      pi: 60,
      pt: 15,
      ss: 35,
      ll: 30,
      sva: 110,
    });
    expect(inconsistentSagittal.activeRiskTier.severityLevel).toBe("critical");
    expect(inconsistentSagittal.warnings?.[0]).toContain("Inconsistência geométrica espinopélvica");

    const lawtonHigh = calculateLawtonYoung({
      spetzlerMartin: 4,
      age: 55,
      unruptured: true,
      diffuse: true,
    });
    expect(lawtonHigh.score).toBe(9);
    expect(lawtonHigh.activeRiskTier.severityLevel).toBe("critical");

    const phasesHigh = calculatePhasesScore({
      population: "finland",
      hypertension: true,
      age: 74,
      size: 12,
      earlierSah: true,
      site: "pcoa",
    });
    expect(phasesHigh.score).toBe(18);
    expect(phasesHigh.scoreFormatted).toContain("> 17.8%");

    const vasogradeRed = calculateVasograde({ wfns: 4, fisher: 3 });
    expect(vasogradeRed.activeRiskTier.severityLevel).toBe("critical");
    expect(vasogradeRed.activeRiskTier.pharmacologicalActions[0].drugName).toContain("Nimodipino");
  });
});
