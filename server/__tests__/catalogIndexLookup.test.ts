import { describe, expect, it } from "vitest";
import {
  lookupClinicalScores,
  lookupCuratedProtocols,
  lookupMedicationCatalog,
  lookupPediatricMedications,
  lookupSusForms,
} from "../src/data/clinicalCatalogIndex.js";

describe("clinicalCatalogIndex — busca determinística server-side", () => {
  it("encontra protocolo curado de amigdalite com CID-10 e opções pediátricas/adulto", () => {
    const results = lookupCuratedProtocols("amigdalite");
    expect(results.length).toBeGreaterThan(0);
    expect(results.length).toBeLessThanOrEqual(8);
    expect(results[0]?.id).toBe("amigdalite-bacteriana");
    expect(results[0]?.cid10).toBe("J03.9");
    expect(
      results[0]?.medications.some((m) => m.pediatricMedId === "amoxicilina-250-habitual"),
    ).toBe(true);

    const pediatricOnly = lookupCuratedProtocols("amigdalite", "pediatric");
    expect(pediatricOnly.length).toBeGreaterThan(0);
    expect(pediatricOnly.every((p) => p.pediatricRelevant)).toBe(true);
  });

  it("encontra medicamentos pediátricos de amoxicilina com pediatricMedId e concentrationMgPerMl exatos", () => {
    const results = lookupPediatricMedications("amoxicilina");
    expect(results.length).toBeGreaterThan(0);
    expect(results.length).toBeLessThanOrEqual(8);
    expect(results[0]?.pediatricMedId).toBe("amoxicilina-250-altas-doses");

    const amox250 = results.find((m) => m.pediatricMedId === "amoxicilina-250-habitual");
    expect(amox250).toBeDefined();
    expect(amox250?.concentrationMgPerMl).toBe(50);

    const amox400 = results.find((m) => m.pediatricMedId === "amoxicilina-400-bd-habitual");
    expect(amox400).toBeDefined();
    expect(amox400?.concentrationMgPerMl).toBe(80);
  });

  it("filtra medicamentos unificados por regime sanitário (Portaria 344/98 e RDC 471/2021) sem rebaixamento", () => {
    const controlled = lookupMedicationCatalog("clonazepam", "controle_especial");
    expect(controlled.length).toBeGreaterThan(0);
    expect(controlled[0]?.activeIngredient.toLowerCase()).toContain("clonazepam");
    expect(controlled.every((m) => m.regime === "controle_especial")).toBe(true);

    // Adversarial: clonazepam nunca deve aparecer como receita simples
    const wrongRegime = lookupMedicationCatalog("clonazepam", "simples");
    expect(wrongRegime).toEqual([]);

    const antibiotics = lookupMedicationCatalog("amoxicilina", "antimicrobiano");
    expect(antibiotics.length).toBeGreaterThan(0);
    expect(antibiotics.every((m) => m.regime === "antimicrobiano")).toBe(true);
  });

  it("encontra guia SUS de alto custo / LME com normalização sem acento", () => {
    const results = lookupSusForms("alto custo lme");
    expect(results.length).toBeGreaterThan(0);
    expect(results.length).toBeLessThanOrEqual(8);
    expect(results[0]?.id).toBe("lme_medicamentos");
    expect(results[0]?.defaultSigtap).toBeTruthy();
    expect(results[0]?.requiredFields.length).toBeGreaterThan(0);
  });

  it("encontra escore clínico CURB-65 com inputFieldKeys e respeita limite máximo de 8 resultados", () => {
    const curb = lookupClinicalScores("curb 65");
    expect(curb.length).toBeGreaterThan(0);
    expect(curb.length).toBeLessThanOrEqual(8);
    expect(curb[0]?.id).toBe("calc_curb65");
    expect(curb[0]?.acronym).toBe("CURB-65");
    expect(curb[0]?.inputFieldKeys.length).toBeGreaterThan(0);

    // Consultas amplas devem respeitar top-8 para economizar tokens; vazias retornam []
    expect(lookupMedicationCatalog("mg").length).toBeLessThanOrEqual(8);
    expect(lookupCuratedProtocols("   ")).toEqual([]);
    expect(lookupPediatricMedications("")).toEqual([]);
    expect(lookupSusForms("")).toEqual([]);
    expect(lookupClinicalScores("")).toEqual([]);
  });

  it("encontra escores clínicos por acrônimos colapsados sem espaços ou hifens", () => {
    expect(lookupClinicalScores("childpugh")[0]?.id).toBe("calc_child_pugh");
    expect(lookupClinicalScores("camicu")[0]?.id).toBe("calc_cam_icu");
    expect(lookupClinicalScores("cockcroftgault")[0]?.id).toBe("calc_cockcroft_gault");
    expect(lookupClinicalScores("apacheii")[0]?.id).toBe("calc_apache_ii");
  });
});
