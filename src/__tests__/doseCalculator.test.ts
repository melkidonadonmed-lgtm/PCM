import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { verifyDistChunkGraph } from "../../scripts/verify-dist-chunks.mjs";
import {
  isIgnoredFromPwaPrecache,
  PWA_INCLUDE_ASSETS,
  PWA_INCLUDE_MANIFEST_ICONS,
  PWA_ROLLDOWN_CODE_SPLITTING,
  PWA_WORKBOX_GLOB_IGNORES,
  resolvePwaManualChunk,
  resolveRolldownChunkName,
} from "../../vite.config";
import { COMMON_CID10, searchCID10 } from "../data/cidCatalog";
import { UNIFIED_MEDICATIONS } from "../data/medicationDatabase";
import { CLINICAL_PROTOCOLS, PEDIATRIC_MEDICATIONS } from "../data/pediatricMeds";
import { LOGO_DO_SUS, PRESET_WATERMARKS } from "../data/presetAssets";
import type { PediatricMedication } from "../types";
import { calculatePediatricDose, generateScheduleTimes } from "../utils/doseCalculator";

describe("Calculadora de Doses Pediátricas por Peso (YMYL / Segurança Clínica)", () => {
  const getMed = (id: string): PediatricMedication => {
    const med = PEDIATRIC_MEDICATIONS.find((m) => m.id === id);
    if (!med) throw new Error(`Medicamento pediátrico não encontrado: ${id}`);
    return med;
  };

  describe("Paracetamol Gotas (200 mg/mL)", () => {
    const paracetamol = getMed("paracetamol-gotas");

    it("deve prescrever exatamente 1 gota por kg para peso de 10 kg (padrão Brasil)", () => {
      const result = calculatePediatricDose(paracetamol, 10);
      expect(result.calculatedDrops).toBe(10);
      expect(result.volumeText).toBe("0,5 mL");
      expect(result.isMaxDoseReached).toBe(false);
      expect(result.formattedPrescriptionText).toContain("10 gotas");
    });

    it("deve prescrever 20 gotas para criança de 20 kg", () => {
      const result = calculatePediatricDose(paracetamol, 20);
      expect(result.calculatedDrops).toBe(20);
      expect(result.volumeText).toBe("1 mL");
    });

    it("não deve ultrapassar o limite seguro de 100 gotas por dose", () => {
      const result = calculatePediatricDose(paracetamol, 120);
      expect(result.calculatedDrops).toBe(100);
      expect(result.isMaxDoseReached).toBe(true);
    });
  });

  describe("Dipirona Gotas (500 mg/mL)", () => {
    const dipirona = getMed("dipirona-gotas");

    it("deve calcular gotas proporcionalmente a 20 mg/kg/dose sem piso de superdose neonatal", () => {
      const result3kg = calculatePediatricDose(dipirona, 3);
      expect(result3kg.calculatedDrops).toBe(2);
      expect(result3kg.calculatedMg).toBe(50);
      expect(result3kg.rawDoseText).toBe("50 mg");

      const resultRn = calculatePediatricDose(dipirona, 3.5);
      expect(resultRn.calculatedDrops).toBe(3);
      expect(resultRn.calculatedMg).toBe(75);
      expect(resultRn.rawDoseText).toBe("75 mg");
    });

    it("não deve exceder o teto máximo seguro de 40 gotas (1000 mg/dose)", () => {
      const result = calculatePediatricDose(dipirona, 80);
      expect(result.calculatedDrops).toBeLessThanOrEqual(40);
      expect(result.calculatedMg).toBeLessThanOrEqual(1000);
      expect(result.isMaxDoseReached).toBe(true);
    });
  });

  describe("Coerência YMYL de Todo o Catálogo Pediátrico (Gotas, Tetos e Concentrações)", () => {
    it("nunca apresenta contradição entre mg, mL e gotas nem viola maxDoseMg após arredondamento em nenhum fármaco", () => {
      const testWeights = [0.5, 2, 3.5, 10, 12, 20, 40, 80, 120];
      for (const med of PEDIATRIC_MEDICATIONS) {
        if (med.unitType === "fixed" || med.standardDoseMgKg === 0) continue;
        for (const w of testWeights) {
          const res = calculatePediatricDose(med, w);
          expect(res.rawDoseText).not.toMatch(/\d\.\d{3}/);
          if (med.maxDoseMg > 0) {
            expect(
              res.calculatedMg,
              `${med.id} (${w} kg) excedeu maxDoseMg=${med.maxDoseMg}: ${res.calculatedMg}`,
            ).toBeLessThanOrEqual(med.maxDoseMg + 1e-4);
          }
          if (med.unitType === "drops" && med.concentrationMgPerMl > 0) {
            const dropsPerMl = med.dropsPerMl || 20;
            expect(res.calculatedDrops).toBeDefined();
            const expectedMl = (res.calculatedDrops ?? 0) / dropsPerMl;
            expect(res.calculatedMl).toBeCloseTo(expectedMl, 5);
            const expectedMg = Number((expectedMl * med.concentrationMgPerMl).toFixed(4));
            expect(res.calculatedMg).toBeCloseTo(expectedMg, 4);
          }
        }
      }
    });

    it("corrige ibuprofeno-suspensao (20 mg/mL sem 30 mg/mL), simeticona-gotas (teto 40 mg = 16 gts) e hidrocortisona-manutencao (2 mg/kg)", () => {
      const ibuSusp = getMed("ibuprofeno-suspensao");
      expect(ibuSusp.concentrationMgPerMl).toBe(20);
      expect(ibuSusp.presentation).toContain("20 mg/mL");
      expect(ibuSusp.presentation).not.toContain("30 mg/mL");

      const simeticona = getMed("simeticona-gotas");
      expect(simeticona.dropsPerMl).toBe(30);
      const sim20 = calculatePediatricDose(simeticona, 20);
      expect(sim20.calculatedDrops).toBe(16);
      expect(sim20.calculatedMg).toBe(40);
      expect(sim20.isMaxDoseReached).toBe(true);
      const sim40 = calculatePediatricDose(simeticona, 40);
      expect(sim40.calculatedDrops).toBe(16);
      expect(sim40.calculatedMg).toBe(40);
      expect(sim40.isMaxDoseReached).toBe(true);

      const hidroMaint = getMed("hidrocortisona-manutencao");
      expect(hidroMaint.standardDoseMgKg).toBe(2);
      const hidro10 = calculatePediatricDose(hidroMaint, 10);
      expect(hidro10.calculatedMg).toBe(20);
      expect(hidro10.rawDoseText).toBe("20 mg");

      const ibu50Med = getMed("ibuprofeno-gotas-50");
      expect(ibu50Med.dropsPerMl).toBe(10);
      const ibu50 = calculatePediatricDose(ibu50Med, 10);
      expect(ibu50.calculatedDrops).toBe(20);
      expect(ibu50.calculatedMg).toBe(100);
      expect(ibu50.rawDoseText).toBe("100 mg");
      const ibu50Max = calculatePediatricDose(ibu50Med, 50);
      expect(ibu50Max.calculatedDrops).toBe(80);
      expect(ibu50Max.calculatedMg).toBe(400);
      expect(ibu50Max.isMaxDoseReached).toBe(true);

      const ibu100Med = getMed("ibuprofeno-gotas-100");
      expect(ibu100Med.dropsPerMl).toBe(10);
      const ibu100 = calculatePediatricDose(ibu100Med, 10);
      expect(ibu100.calculatedDrops).toBe(10);
      expect(ibu100.calculatedMg).toBe(100);
      const ibu100Small = calculatePediatricDose(ibu100Med, 1);
      expect(ibu100Small.calculatedDrops).toBe(1);
      expect(ibu100Small.calculatedMg).toBe(10);
      const ibu100Max = calculatePediatricDose(ibu100Med, 50);
      expect(ibu100Max.calculatedDrops).toBe(40);
      expect(ibu100Max.calculatedMg).toBe(400);
      expect(ibu100Max.isMaxDoseReached).toBe(true);

      // Peso extremo 0,5 kg em dipirona gotas (25 mg/gota): alerta de incompatibilidade sem forçar superdose
      const dipTiny = calculatePediatricDose(getMed("dipirona-gotas"), 0.5);
      expect(dipTiny.calculatedDrops).toBe(0);
      expect(dipTiny.formattedPrescriptionText).toContain("incompatível");
    });
  });

  describe("Amoxicilina Suspensão 250 mg/5 mL (50 mg/mL)", () => {
    const amoxi = getMed("amoxicilina-250-habitual");

    it("deve calcular volume em mL compatível com peso e concentração sem duplicar duração no texto", () => {
      // 12 kg * 16.67 mg/kg = ~200 mg por dose -> 200 / 50 mg/mL = 4 mL
      const result = calculatePediatricDose(amoxi, 12);
      expect(result.calculatedMl).toBeCloseTo(4.0, 1);
      expect(result.volumeText).toContain("4 mL");
      expect(result.formattedPrescriptionText).toContain("8/8h por 7 a 10 dias.");
      expect(result.formattedPrescriptionText).not.toMatch(
        /por\s+7\s+a\s+10\s+dias\s+por\s+10\s+dias/i,
      );
    });
  });

  describe("Resiliência e Proteção contra Pesos Extremos ou Inválidos", () => {
    const paracetamol = getMed("paracetamol-gotas");

    it("deve normalizar peso zero ou negativo para o piso seguro de 0.5 kg", () => {
      const zeroResult = calculatePediatricDose(paracetamol, 0);
      expect(zeroResult.weightKg).toBe(0.5);

      const negativeResult = calculatePediatricDose(paracetamol, -10);
      expect(negativeResult.weightKg).toBe(0.5);
    });

    it("deve limitar peso excessivo ao teto de 120 kg", () => {
      const heavyResult = calculatePediatricDose(paracetamol, 180);
      expect(heavyResult.weightKg).toBe(120);
    });
  });

  describe("Medicamentos com Dosagem Fixa (unitType = fixed)", () => {
    it("deve manter texto de dose fixa sem multiplicar por peso", () => {
      const fixedMed: PediatricMedication = {
        id: "vitamina-d-gotas",
        category: "Suplemento",
        name: "Vitamina D Gotas",
        presentation: "200 UI/gota",
        concentrationMgPerMl: 0,
        standardDoseMgKg: 0,
        maxDoseMg: 0,
        unitType: "fixed",
        doseCustomLabel: "2 gotas ao dia",
        frequency: "1x ao dia pela manhã",
        route: "Oral",
        observations: "Suplementação profilática de vitamina D.",
      };

      const result = calculatePediatricDose(fixedMed, 15);
      expect(result.rawDoseText).toBe("Dose Fixa");
      expect(result.formattedPrescriptionText).toContain("2 gotas ao dia");
    });
  });

  describe("Formatação de Doses e Textos Clínicos em pt-BR (Vírgula decimal e Concordância de Gotas)", () => {
    it("deve formatar mg com vírgula decimal para doses >= 1 mg com fração (ex: 7,5 mg)", () => {
      // Paracetamol solução oral (15 mg/kg): para 0.5 kg -> 0.5 * 15 = 7.5 mg -> '7,5 mg'
      const paracetamolSol = getMed("paracetamol-solucao");
      const result = calculatePediatricDose(paracetamolSol, 0.5);
      expect(result.rawDoseText).toBe("7,5 mg");

      // Ondansetrona solução oral (0.15 mg/kg): para 10 kg -> 10 * 0.15 = 1.5 mg -> '1,5 mg'
      const ondansetrona = getMed("ondansetrona-solucao");
      const resultOndan = calculatePediatricDose(ondansetrona, 10);
      expect(resultOndan.rawDoseText).toBe("1,5 mg");
    });

    it("deve formatar mg com duas casas decimais e vírgula para doses < 1 mg (ex: 0,30 mg e 0,75 mg)", () => {
      // Ondansetrona solução oral (0.15 mg/kg): para 2 kg -> 2 * 0.15 = 0.30 mg -> '0,30 mg'
      const ondansetrona = getMed("ondansetrona-solucao");
      const result2kg = calculatePediatricDose(ondansetrona, 2);
      expect(result2kg.rawDoseText).toBe("0,30 mg");

      // Ondansetrona solução oral (0.15 mg/kg): para 5 kg -> 5 * 0.15 = 0.75 mg -> '0,75 mg'
      const result5kg = calculatePediatricDose(ondansetrona, 5);
      expect(result5kg.rawDoseText).toBe("0,75 mg");
    });

    it('não deve agrupar milhares no texto de mg (1000 mg, nunca "1.000 mg")', () => {
      // Paracetamol gotas: 100 kg x 15 mg/kg = 1500 mg, limitado ao máximo de 1000 mg
      const paracetamol = getMed("paracetamol-gotas");
      const result = calculatePediatricDose(paracetamol, 100);
      expect(result.isMaxDoseReached).toBe(true);
      expect(result.rawDoseText).toBe("1000 mg");
    });

    it('deve usar singular "1 gota" em dropsText e na instrução para dose unitária', () => {
      // Paracetamol gotas (1 gota/kg): para 1 kg -> 1 gota
      const paracetamol = getMed("paracetamol-gotas");
      const result = calculatePediatricDose(paracetamol, 1);
      expect(result.calculatedDrops).toBe(1);
      expect(result.dropsText).toBe("1 gota");
      expect(result.formattedPrescriptionText).toContain("Dar 1 gota (0,05 mL)");
    });

    it('deve usar plural "gotas" em dropsText e na instrução para doses maiores que 1 gota', () => {
      // Paracetamol gotas (1 gota/kg): para 10 kg -> 10 gotas
      const paracetamol = getMed("paracetamol-gotas");
      const result = calculatePediatricDose(paracetamol, 10);
      expect(result.calculatedDrops).toBe(10);
      expect(result.dropsText).toBe("10 gotas");
      expect(result.formattedPrescriptionText).toContain("Dar 10 gotas (0,5 mL)");
    });
  });
});

describe("Gerador de Horários de Posologia (generateScheduleTimes)", () => {
  it("deve gerar 6 tomadas para intervalo de 4/4h iniciando às 08:00", () => {
    const times = generateScheduleTimes("4/4h", 8);
    expect(times).toEqual(["08:00", "12:00", "16:00", "20:00", "00:00", "04:00"]);
  });

  it("deve gerar 4 tomadas para intervalo de 6/6h iniciando às 08:00", () => {
    const times = generateScheduleTimes("6/6h", 8);
    expect(times).toEqual(["08:00", "14:00", "20:00", "02:00"]);
  });

  it("deve gerar 3 tomadas para intervalo de 8/8h iniciando às 08:00", () => {
    const times = generateScheduleTimes("8/8h", 8);
    expect(times).toEqual(["08:00", "16:00", "00:00"]);
  });

  it("deve gerar 2 tomadas para intervalo de 12/12h iniciando às 08:00", () => {
    const times = generateScheduleTimes("12/12h", 8);
    expect(times).toEqual(["08:00", "20:00"]);
  });

  it("deve gerar 1 tomada para 24/24h ou 1x ao dia", () => {
    const times = generateScheduleTimes("1x ao dia", 8);
    expect(times).toEqual(["08:00"]);
  });

  it("deve retornar array vazio para posologia sem horário fixo (ex: S.O.S)", () => {
    const times = generateScheduleTimes("se dor ou febre (S.O.S)", 8);
    expect(times).toEqual([]);
  });
});

describe("Integridade dos Catálogos Clínicos Modularizados (TASK-10 / YMYL)", () => {
  it("deve preservar 100% dos fármacos adultos/ambulatoriais, pediátricos, protocolos e CID-10 sem duplicatas de ID", () => {
    // 1. PEDIATRIC_MEDICATIONS (oral + hospitalar/emergência/suplementos)
    expect(PEDIATRIC_MEDICATIONS.length).toBe(50);
    const pediatricIds = PEDIATRIC_MEDICATIONS.map((m) => m.id);
    expect(new Set(pediatricIds).size).toBe(PEDIATRIC_MEDICATIONS.length);
    expect(pediatricIds).toContain("paracetamol-gotas");
    expect(pediatricIds).toContain("adrenalina-anafilaxia");
    expect(pediatricIds).toContain("vitamina-d3-gotas");

    // 2. CLINICAL_PROTOCOLS (Dengue A Adulto + Pediatria, Dengue C, Dengue D, Choque Séptico, Hipoglicemia)
    expect(CLINICAL_PROTOCOLS.length).toBe(6);
    const protocolIds = CLINICAL_PROTOCOLS.map((p) => p.id);
    expect(new Set(protocolIds).size).toBe(CLINICAL_PROTOCOLS.length);
    expect(protocolIds).toContain("dengue-grupo-a");
    expect(protocolIds).toContain("dengue-grupo-a-pediatria");

    // 3. UNIFIED_MEDICATIONS (todas as fatias clínicas consolidadas)
    expect(UNIFIED_MEDICATIONS.length).toBe(610);
    const unifiedIds = UNIFIED_MEDICATIONS.map((m) => m.id);
    expect(new Set(unifiedIds).size).toBe(UNIFIED_MEDICATIONS.length);
    expect(unifiedIds).toContain("dipirona-500mg");
    expect(unifiedIds).toContain("tramadol-50mg");
    expect(unifiedIds).toContain("amoxicilina-500mg");
    expect(unifiedIds).toContain("losartana-50mg");
    expect(unifiedIds).toContain("metoprolol-succinato-50mg");
    expect(unifiedIds).toContain("metformina-850mg");
    expect(unifiedIds).toContain("levotiroxina-50mcg");
    expect(unifiedIds).toContain("salbutamol-spray-100mcg");
    expect(unifiedIds).toContain("fluoxetina-20mg");
    expect(unifiedIds).toContain("acido-valproico-250mg");
    expect(unifiedIds).toContain("risperidona-1mg");

    // 4. COMMON_CID10 (clínica geral + especialidades e administrativo)
    expect(COMMON_CID10.length).toBe(107);
    const cidCodes = COMMON_CID10.map((c) => c.code);
    expect(new Set(cidCodes).size).toBe(COMMON_CID10.length);
    expect(searchCID10("Z02.7").some((c) => c.code === "Z02.7")).toBe(true);
    expect(searchCID10("enxaqueca").some((c) => c.code === "G43.9")).toBe(true);
  });

  it("isola vendor-canvg fora do precache PWA (preservando html2canvas-pro em vendor-pdf-canvas) e particiona clinical-catalogs, pediatric-catalog e cid-catalog com rejeição de entradas adversariais (TASK-13)", () => {
    expect(PWA_WORKBOX_GLOB_IGNORES).toContain("**/vendor-firebase-*.js");
    expect(PWA_WORKBOX_GLOB_IGNORES).toContain("**/vendor-canvg-*.js");
    expect(PWA_WORKBOX_GLOB_IGNORES).not.toContain("**/vendor-pdf-canvas-*.js");

    // Motor oficial raster/PDF permanece em vendor-pdf-canvas (100% precacheado no PWA)
    expect(
      resolvePwaManualChunk("/app/node_modules/html2canvas-pro/dist/html2canvas-pro.esm.js"),
    ).toBe("vendor-pdf-canvas");
    expect(resolvePwaManualChunk("C:\\repo\\node_modules\\jspdf\\dist\\jspdf.es.min.js")).toBe(
      "vendor-pdf-canvas",
    );

    // Dependências opcionais de SVG/HTML do jspdf (canvg, dompurify e html2canvas legado) vão para vendor-canvg
    expect(resolvePwaManualChunk("/app/node_modules/canvg/lib/index.es.js")).toBe("vendor-canvg");
    expect(
      resolvePwaManualChunk("C:\\repo\\node_modules\\html2canvas\\dist\\html2canvas.esm.js"),
    ).toBe("vendor-canvg");
    expect(resolvePwaManualChunk("/app/node_modules/dompurify/dist/purify.es.mjs")).toBe(
      "vendor-canvg",
    );
    expect(resolvePwaManualChunk("/app/node_modules/svg-pathdata/lib/SVGPathData.module.js")).toBe(
      "vendor-canvg",
    );

    // Particionamento dos 3 catálogos clínicos (adulto/RENAME vs. pediatria vs. CID-10)
    expect(
      resolvePwaManualChunk("/app/src/data/medications/analgesicsAndAntiInflammatories.ts"),
    ).toBe("clinical-catalogs");
    expect(resolvePwaManualChunk("C:\\repo\\src\\data\\medicationDatabase.ts")).toBe(
      "clinical-catalogs",
    );
    expect(resolvePwaManualChunk("/app/src/data/pediatricMeds.ts")).toBe("pediatric-catalog");
    expect(resolvePwaManualChunk("C:\\repo\\src\\data\\pediatricHospitalAndProtocols.ts")).toBe(
      "pediatric-catalog",
    );
    expect(resolvePwaManualChunk("/app/src/data/cidCatalog.ts")).toBe("cid-catalog");
    expect(resolvePwaManualChunk("C:\\repo\\src\\data\\cidSpecialtyAndAdminItems.ts")).toBe(
      "cid-catalog",
    );
    expect(resolvePwaManualChunk("C:/repo/src/data/protocols/index.ts")).toBe("protocols-catalog");
    expect(resolvePwaManualChunk("/app/src/data/protocols/protocolsDiabetes.ts")).toBe(
      "protocols-catalog",
    );
    expect(resolvePwaManualChunk("C:\\repo\\src\\data\\protocols\\protocolsAtoD.ts")).toBe(
      "protocols-catalog",
    );

    // Fronteiras adversariais em resolvePwaManualChunk e searchCID10
    expect(resolvePwaManualChunk("")).toBeUndefined();
    expect(resolvePwaManualChunk("   ")).toBeUndefined();
    expect(resolvePwaManualChunk(null as unknown as string)).toBeUndefined();
    expect(resolvePwaManualChunk("/app/src/utils/sanitizeHtml.ts")).toBeUndefined();

    expect(searchCID10("!@#$%^&*()")).toEqual([]);
    expect(searchCID10("<script>alert(1)</script>")).toEqual([]);
    expect(searchCID10(null as unknown as string).length).toBe(COMMON_CID10.length);
  });

  it("deduplica ícones estáticos no manifesto Workbox e particiona block_01..09.json em chunks individuais scores-block-01..09 (TASK-14)", () => {
    expect(PWA_INCLUDE_ASSETS).toEqual([]);
    expect(PWA_INCLUDE_MANIFEST_ICONS).toBe(false);

    for (let i = 1; i <= 9; i++) {
      const n = `0${i}`;
      expect(resolvePwaManualChunk(`/app/src/data/scores/blocks/block_${n}.json`)).toBe(
        `scores-block-${n}`,
      );
      expect(
        resolvePwaManualChunk(`C:\\repo\\src\\data\\scores\\blocks\\block_${n}.json?import`),
      ).toBe(`scores-block-${n}`);
    }

    // Rejeição de blocos fora do intervalo 01..09
    expect(resolvePwaManualChunk("/app/src/data/scores/blocks/block_00.json")).toBeUndefined();
    expect(resolvePwaManualChunk("/app/src/data/scores/blocks/block_10.json")).toBeUndefined();
    expect(resolvePwaManualChunk("/app/src/data/scores/blocks/block_01.json.bak")).toBeUndefined();
  });

  it("exclui scans raster legados (formularios-sus/*.png) do precache Workbox preservando a central vetorial offline e ícones oficiais (TASK-15)", () => {
    expect(PWA_WORKBOX_GLOB_IGNORES).toContain("**/formularios-sus/*.png");

    expect(isIgnoredFromPwaPrecache("formularios-sus/apac-laudo.png")).toBe(true);
    expect(isIgnoredFromPwaPrecache("/formularios-sus/lme.png")).toBe(true);
    expect(isIgnoredFromPwaPrecache("assets/vendor-firebase-BYhIg_hw.js")).toBe(true);
    expect(isIgnoredFromPwaPrecache("assets/vendor-canvg-D6c-glFS.js")).toBe(true);

    // Ativos obrigatórios do fluxo offline nunca são ignorados e marca d'água SUS é unificada em LOGO_DO_SUS (TASK-15 & TASK-16)
    expect(isIgnoredFromPwaPrecache("formularios-sus-offline.html")).toBe(false);
    expect(isIgnoredFromPwaPrecache("logos/sus.png")).toBe(false);
    expect(isIgnoredFromPwaPrecache("pwa-192x192.png")).toBe(false);
    expect(isIgnoredFromPwaPrecache("assets/vendor-pdf-canvas-D1v1qYO1.js")).toBe(false);

    const susWatermarks = PRESET_WATERMARKS.filter((w) => w.id.startsWith("sus_"));
    expect(susWatermarks.length).toBe(3);
    for (const wm of susWatermarks) {
      expect(wm.publicUrl).toBe(LOGO_DO_SUS);
    }
    const repoRoot = path.resolve(__dirname, "../..");
    expect(fs.existsSync(path.join(repoRoot, "public/logos/sus.png"))).toBe(true);
    expect(fs.existsSync(path.join(repoRoot, "public/watermarks/sus.png"))).toBe(false);

    // Casos adversariais (path traversal, vazios e tipos inválidos)
    expect(isIgnoredFromPwaPrecache("../formularios-sus/apac-laudo.png")).toBe(false);
    expect(isIgnoredFromPwaPrecache("formularios-sus/sub/apac-laudo.png")).toBe(false);
    expect(isIgnoredFromPwaPrecache("")).toBe(false);
    expect(isIgnoredFromPwaPrecache(null as unknown as string)).toBe(false);
  });

  it("adapta particionamento para Rolldown codeSplitting retornando string | null sem vazar chunks ignorados (Onda 2A)", () => {
    expect(PWA_ROLLDOWN_CODE_SPLITTING.groups).toHaveLength(4);
    const dynamicGroup = PWA_ROLLDOWN_CODE_SPLITTING.groups[3];
    expect(typeof dynamicGroup.name).toBe("function");
    const groupName = dynamicGroup.name as (moduleId: string) => string | null;

    expect(resolveRolldownChunkName("/app/node_modules/firebase/app/dist/index.esm.js")).toBe(
      "vendor-firebase",
    );
    expect(resolveRolldownChunkName("C:\\repo\\node_modules\\canvg\\lib\\index.es.js")).toBe(
      "vendor-canvg",
    );
    expect(
      resolveRolldownChunkName("/app/node_modules/html2canvas-pro/dist/html2canvas-pro.esm.js"),
    ).toBe("vendor-pdf-canvas");
    expect(resolveRolldownChunkName("C:\\repo\\src\\data\\protocols\\protocolsDiabetes.ts")).toBe(
      "protocols-catalog",
    );
    expect(resolveRolldownChunkName("/app/src/data/scores/blocks/block_09.json?import")).toBe(
      "scores-block-09",
    );

    // Contrato estrito Rolldown: módulos não casados ou adversariais retornam null (nunca undefined)
    expect(groupName("/app/src/utils/sanitizeHtml.ts")).toBeNull();
    expect(resolveRolldownChunkName("")).toBeNull();
    expect(resolveRolldownChunkName("   ")).toBeNull();
    expect(resolveRolldownChunkName(null as unknown as string)).toBeNull();
    expect(resolveRolldownChunkName("/app/src/data/scores/blocks/block_00.json")).toBeNull();
    expect(resolveRolldownChunkName("/app/src/data/scores/blocks/block_10.json")).toBeNull();
  });

  it("prioriza vendor-react, vendor-pdf-canvas e ai-assistant em PWA_ROLLDOWN_CODE_SPLITTING e falha explicitamente em verifyDistChunkGraph se dist/ estiver ausente ou vazar chunks", () => {
    const [reactGroup, pdfGroup, aiGroup, fallbackGroup] = PWA_ROLLDOWN_CODE_SPLITTING.groups;
    expect(reactGroup.name).toBe("vendor-react");
    expect(pdfGroup.name).toBe("vendor-pdf-canvas");
    expect(aiGroup.name).toBe("ai-assistant");
    expect(reactGroup.priority).toBeGreaterThan(pdfGroup.priority);
    expect(pdfGroup.priority).toBeGreaterThan(aiGroup.priority);
    expect(aiGroup.priority).toBeGreaterThan(fallbackGroup.priority);

    // Helpers compartilhados de @babel/runtime devem ficar em vendor-pdf-canvas (precached), nunca em vendor-canvg
    expect(resolveRolldownChunkName("/app/node_modules/@babel/runtime/helpers/esm/typeof.js")).toBe(
      "vendor-pdf-canvas",
    );
    expect(
      resolveRolldownChunkName("C:\\repo\\node_modules\\@babel\\runtime\\helpers\\esm\\typeof.js"),
    ).toBe("vendor-pdf-canvas");

    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "pcm-verify-dist-"));
    try {
      // 1. Adversarial: diretório limpo sem build deve falhar (nunca pular silenciosamente)
      expect(() => verifyDistChunkGraph(tmpRoot)).toThrow(/Artefato obrigatório ausente/);

      // 2. Estrutura válida mínima passa
      const assetsDir = path.join(tmpRoot, "assets");
      fs.mkdirSync(assetsDir, { recursive: true });
      fs.writeFileSync(
        path.join(tmpRoot, "index.html"),
        '<link rel="modulepreload" href="/assets/vendor-react-abc.js">',
      );
      fs.writeFileSync(path.join(assetsDir, "index-abc123.js"), 'import "./vendor-react-abc.js";');
      fs.writeFileSync(path.join(assetsDir, "vendor-react-abc.js"), "export const r = 1;");
      fs.writeFileSync(
        path.join(tmpRoot, "sw.js"),
        'self.__WB_MANIFEST=[{url:"assets/index-abc123.js"},{url:"assets/vendor-react-abc.js"}];',
      );
      expect(verifyDistChunkGraph(tmpRoot)).toEqual({
        entryIndexFile: "index-abc123.js",
        precachedJsCount: 2,
        totalPrecacheMiB: "0.00",
      });

      // 3. Adversarial: vazamento de modulepreload de vendor-firebase falha
      fs.writeFileSync(
        path.join(tmpRoot, "index.html"),
        '<link rel="modulepreload" href="/assets/vendor-firebase-xyz.js">',
      );
      expect(() => verifyDistChunkGraph(tmpRoot)).toThrow(/modulepreload.*vendor-firebase-/);

      // 4. Adversarial: chunk precacheado importando vendor-canvg falha
      fs.writeFileSync(path.join(tmpRoot, "index.html"), "<html></html>");
      fs.writeFileSync(
        path.join(assetsDir, "vendor-react-abc.js"),
        'import { x } from "./vendor-canvg-leak.js";',
      );
      expect(() => verifyDistChunkGraph(tmpRoot)).toThrow(/vendor-canvg-/);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});
