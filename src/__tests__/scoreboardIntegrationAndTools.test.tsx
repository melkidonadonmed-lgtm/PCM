import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EparadaAndScreeningPanel } from "../components/scores/EparadaAndScreeningPanel";
import { ScoreBicInfusionCard } from "../components/scores/ScoreBicInfusionCard";
import { ScoreboardModuleView } from "../components/scores/ScoreboardModuleView";
import { ScoreCalculatorDetailView } from "../components/scores/ScoreCalculatorDetailView";
import {
  DEFAULT_SCOREBOARD_CALCULATOR,
  getLoadedCalculatorByIdOrSlug,
  isScoreBlockLoaded,
  loadCalculatorByIdOrSlug,
  loadScoreBlock,
} from "../data/scores/scoreboardBlockLoader";
import {
  ALL_SCOREBOARD_CALCULATORS,
  DEFAULT_QUICK_PIN_IDS as CATALOG_QUICK_PIN_IDS,
  getCalculatorByIdOrSlug,
  SCOREBOARD_BLOCKS_META,
  SCOREBOARD_MANIFEST,
  searchScoreboardCatalog,
} from "../data/scores/scoreboardCatalog";
import {
  getManifestItemByIdOrSlug,
  SCOREBOARD_MANIFEST as MANIFEST_ONLY_ITEMS,
  DEFAULT_QUICK_PIN_IDS as MANIFEST_QUICK_PIN_IDS,
  searchScoreboardCatalog as searchManifestOnlyCatalog,
} from "../data/scores/scoreboardManifest";
import { DEFAULT_PATIENT } from "../hooks/usePrescriptionSession";
import {
  calculateFullSofa,
  calculateLawtonYoung,
  calculateNomsFramework,
  calculatePhasesScore,
  calculateQsofa,
  calculateSagittalBalance,
  calculateScore,
  calculateVasograde,
  calculateWellsPe,
  SSC_2021_QSOFA_WARNING,
} from "../utils/scores/calculationEngine";
import {
  calculateEparadaDoses,
  evaluateBreastScreening,
  evaluateCervicalScreening,
  evaluateProstateScreening,
  formatPcrSummaryNote,
} from "../utils/scores/eparadaAndScreeningEngine";
import {
  calculateDoseFromRate,
  calculateInfusionRate,
  DOBUTAMINE_PROTOCOL,
  generateTitrationMatrix,
  NITROGLYCERIN_PROTOCOL,
  NOREPINEPHRINE_PROTOCOL,
  VASOPRESSIN_PROTOCOL,
} from "../utils/scores/infusionEngine";
import {
  buildScoreHtmlForA4,
  convertPharmacologicalActionToPrescriptionItem,
  generatePepNote,
  generateSbarNote,
  sanitizeBedIdentifier,
} from "../utils/scores/pepExportEngine";
import {
  generateAxisSpokes,
  generateBaselinePolygon,
  generateGridRings,
  generatePatientPolygon,
  normalizeRadarValues,
} from "../utils/scores/radarEngine";

describe("Scoreboard CDSS & Ferramentas de Apoio Clínico Integradas ao PCM", () => {
  it("carrega as 114 calculadoras monográficas nos 9 blocos de especialidades", () => {
    expect(SCOREBOARD_MANIFEST.length).toBe(114);
    expect(ALL_SCOREBOARD_CALCULATORS.length).toBe(114);
    expect(SCOREBOARD_BLOCKS_META.length).toBe(10); // ALL + 9 blocos
    const blockLabels = SCOREBOARD_BLOCKS_META.map((b) => b.shortLabel);
    expect(new Set(blockLabels).size).toBe(blockLabels.length);
    expect(SCOREBOARD_BLOCKS_META.find((b) => b.blockId === "block_05")?.shortLabel).toBe(
      "Cirurgia & Trauma",
    );
    expect(SCOREBOARD_BLOCKS_META.find((b) => b.blockId === "block_06")?.shortLabel).toBe(
      "Nefro & Meio Interno",
    );
    expect(SCOREBOARD_BLOCKS_META.find((b) => b.blockId === "block_07")?.shortLabel).toBe(
      "Gastro & Hepato",
    );
    expect(SCOREBOARD_BLOCKS_META.find((b) => b.blockId === "block_08")?.shortLabel).toBe(
      "Pediatria & Neo",
    );
    expect(SCOREBOARD_BLOCKS_META.find((b) => b.blockId === "block_09")?.shortLabel).toBe(
      "Hemato & Hemostasia",
    );

    const qsofa = getCalculatorByIdOrSlug("qsofa");
    expect(qsofa).toBeDefined();
    expect(qsofa?.acronym).toBe("qSOFA");

    const results = searchScoreboardCatalog("sepse", "ALL");
    expect(results.length).toBeGreaterThan(0);
    expect(results.some((r) => r.slug === "qsofa")).toBe(true);
  });

  it("calcula deterministicamente todas as 114 calculadoras em linha de base sem lançar exceções", () => {
    for (const calc of ALL_SCOREBOARD_CALCULATORS) {
      const res = calculateScore(calc, {});
      expect(typeof res.rawScore).toBe("number");
      expect(Number.isNaN(res.rawScore)).toBe(false);
      expect(res.activeRiskTier).toBeDefined();
      expect(res.activeRiskTier.label.length).toBeGreaterThan(0);
    }
  });

  it("valida motores clínicos específicos: qSOFA (SSC 2021), SOFA, Wells TEP, Glasgow-P e Neuro/Coluna", () => {
    const qsofaHigh = calculateQsofa({
      respiratoryRate: 26,
      gcs: 13,
      sbp: 88,
    });
    expect(qsofaHigh.score).toBe(3);
    expect(qsofaHigh.isHighRisk).toBe(true);
    expect(qsofaHigh.sscWarning).toBe(SSC_2021_QSOFA_WARNING);

    const sofaRes = calculateFullSofa({
      pao2Fio2Ratio: 150,
      onMechanicalVentilation: true,
      plateletsThousands: 80,
      bilirubinMgDl: 2.5,
      mapMmHg: 60,
      vasopressorSupport: "epi_norepi_low",
      glasgowComaScale: 11,
      creatinineMgDl: 2.4,
    });
    expect(sofaRes.rawScore).toBe(14);
    expect(sofaRes.activeRiskTier.severityLevel).toBe("critical");

    const wellsHigh = calculateWellsPe({
      clinicalSignsDvt: true,
      peMostLikelyDiagnosis: true,
      heartRateOver100: true,
      immobilizationOrSurgery4Weeks: false,
      previousDvtOrPe: false,
      hemoptysis: false,
      activeMalignancy: false,
    });
    expect(wellsHigh.rawScore).toBe(7.5);
    expect(wellsHigh.activeRiskTier.severityLevel).toBe("critical");

    const glasgowCalc = getCalculatorByIdOrSlug("glasgow-p")!;
    const glasgowRes = calculateScore(glasgowCalc, {});
    expect(glasgowRes.rawScore).toBe(15);

    const sagittal = calculateSagittalBalance({
      pi: 60,
      pt: 28,
      ss: 32,
      ll: 30,
      sva: 110,
    });
    expect(sagittal.rawScore).toBe(30);
    expect(sagittal.activeRiskTier.severityLevel).toBe("critical");

    const noms = calculateNomsFramework({
      neurologic: "3",
      oncologic: "radioresistant",
      mechanical: "unstable",
      systemic: "eligible",
    });
    expect(noms.scoreFormatted).toContain("Separation Surgery + SBRT");

    const lawton = calculateLawtonYoung({
      spetzlerMartin: 2,
      age: 30,
      unruptured: false,
      compactness: "compact",
    });
    expect(lawton.rawScore).toBe(4);
    expect(lawton.activeRiskTier.severityLevel).toBe("low");

    const phases = calculatePhasesScore({
      population: "finland",
      hypertension: true,
      age: 74,
      size: 12,
      earlierSah: true,
      site: "posterior",
    });
    expect(phases.rawScore).toBeGreaterThanOrEqual(15);
    expect(phases.activeRiskTier.severityLevel).toBe("critical");

    const vaso = calculateVasograde({ wfns: 4, modified_fisher: 4 });
    expect(vaso.rawScore).toBe(3);
    expect(vaso.scoreFormatted).toContain("Vasograde-Red");
  });

  it("calcula infusões contínuas em BIC (Noradrenalina, Vasopressina, Dobutamina, Nitroglicerina) e alertas", () => {
    const norepi = calculateInfusionRate({
      protocol: NOREPINEPHRINE_PROTOCOL,
      weightKg: 70,
      dose: 0.3,
    });
    // (0.3 * 70 * 60) / 64 = 19.6875 -> 19.7 mL/h
    expect(norepi.rateMlPerHour).toBe(19.7);
    expect(norepi.safetyAlerts.some((a) => a.includes("CHOQUE REFRATÁRIO"))).toBe(true);

    const reverseDose = calculateDoseFromRate({
      rateMlPerHour: 19.7,
      weightKg: 70,
      concentrationMcgPerMl: 64,
    });
    expect(reverseDose).toBeCloseTo(0.3, 2);

    const vasopressin = calculateInfusionRate({
      protocol: VASOPRESSIN_PROTOCOL,
      weightKg: 95,
      dose: 0.03,
    });
    // (0.03 * 60) / 0.2 = 9.0 mL/h (dose fixa independente do peso)
    expect(vasopressin.rateMlPerHour).toBe(9.0);

    const tridil = calculateInfusionRate({
      protocol: NITROGLYCERIN_PROTOCOL,
      dose: 10,
    });
    expect(tridil.rateMlPerHour).toBe(3.0);
    expect(tridil.containerAlert).toContain("PVC");

    const matrix = generateTitrationMatrix({
      protocol: DOBUTAMINE_PROTOCOL,
      weightKg: 80,
    });
    expect(matrix.length).toBeGreaterThan(4);
  });

  it("gera geometria SVG do Radar Fisiológico e notas PEP/SBAR/A4 sanitizadas (LGPD e XSS-safe)", () => {
    const qsofa = getCalculatorByIdOrSlug("qsofa")!;
    const res = calculateScore(qsofa, {
      grp_qsofa_resp: "opt_resp_high",
      grp_qsofa_sbp: "opt_sbp_low",
    });

    const norm = normalizeRadarValues(qsofa.radarAxes, res.radarValues);
    expect(norm.axis_qsofa_resp).toBe(1);
    expect(generateBaselinePolygon(qsofa.radarAxes).length).toBeGreaterThan(10);
    expect(generatePatientPolygon(qsofa.radarAxes, res.radarValues).length).toBeGreaterThan(10);
    expect(generateGridRings(qsofa.radarAxes).length).toBe(4);
    expect(generateAxisSpokes(qsofa.radarAxes).length).toBe(3);

    const sanitizedBed = sanitizeBedIdentifier("UTI-02 CPF: 123.456.789-00 CNS: 123456789012345");
    expect(sanitizedBed).not.toContain("123.456.789-00");
    expect(sanitizedBed).toContain("[CPF OMITIDO]");

    const pepNote = generatePepNote({
      calculator: qsofa,
      result: res,
      bedIdentifier: sanitizedBed,
      patientWeightKg: 75,
    });
    expect(pepNote).toContain("EVOLUÇÃO ESTRUTURADA (SOAP)");
    expect(pepNote).toContain("SSC 2021");

    const sbarNote = generateSbarNote({
      calculator: qsofa,
      result: res,
      bedIdentifier: sanitizedBed,
    });
    expect(sbarNote).toContain("[S] SITUATION");

    const htmlA4 = buildScoreHtmlForA4({
      calculator: qsofa,
      result: res,
      bedIdentifier: "<script>xssPayload(1)</script>UTI-03",
    });
    expect(htmlA4).not.toContain("<script>");
    expect(htmlA4).toContain("&lt;script&gt;");

    const rxAction = res.activeRiskTier.pharmacologicalActions[0];
    const rxItem = convertPharmacologicalActionToPrescriptionItem(rxAction, qsofa.acronym);
    expect(rxItem.name).toBe(rxAction.drugName);
  });

  it("valida motor EPARADA (trava Sem peso sem dose e tetos PALS) e Rastreio Oncológico INCA/MS", () => {
    const noWeight = calculateEparadaDoses(0, true);
    expect(noWeight.isValidWeight).toBe(false);
    expect(noWeight.doses.length).toBe(0);
    expect(noWeight.validationMessage).toContain("Sem peso, sem dose");

    const ped15kg = calculateEparadaDoses(15, true);
    expect(ped15kg.isValidWeight).toBe(true);
    expect(ped15kg.doses[0].calculatedDose).toContain("0,15 mg");
    expect(ped15kg.doses[1].calculatedDose).toContain("1º Choque: 30 J");
    for (const d of ped15kg.doses) {
      expect(d.calculatedDose).not.toMatch(/\d\.\d+(?=\s*(?:mg|mL|g)\b)/);
    }

    const pcrText = formatPcrSummaryNote({
      rhythm: "FV",
      weightKg: 70,
      elapsedSeconds: 240,
      cyclesCount: 2,
      shocksCount: 2,
      epinephrineCount: 1,
      amiodaroneCount: 0,
      checkedCausesIds: ["5h_hypoxia"],
      outcome: "RCE_ATINGIDO",
    });
    expect(pcrText).toContain("Hipóxia");
    expect(pcrText).toContain("RCE");

    const birads4 = evaluateBreastScreening({
      ageYears: 56,
      highFamilyOrGeneticRisk: false,
      palpableNoduleOrRedFlag: false,
      birads: "4",
    });
    expect(birads4.riskLevel).toBe("critical");
    expect(birads4.conductSummary).toContain("Core Biopsy");

    const breastOutOfAgeYoung = evaluateBreastScreening({
      ageYears: 38,
      highFamilyOrGeneticRisk: false,
      palpableNoduleOrRedFlag: false,
      birads: "SEM_EXAME_PREVIO",
    });
    expect(breastOutOfAgeYoung.soapSnippet).not.toContain("Rastreamento mamográfico bienal");
    expect(breastOutOfAgeYoung.soapSnippet).toContain("Fora da faixa etária padrão");

    const breastOutOfAgeSenior = evaluateBreastScreening({
      ageYears: 75,
      highFamilyOrGeneticRisk: false,
      palpableNoduleOrRedFlag: false,
      birads: "1",
    });
    expect(breastOutOfAgeSenior.soapSnippet).not.toContain("Rastreamento mamográfico bienal");
    expect(breastOutOfAgeSenior.soapSnippet).toContain("Fora da faixa etária padrão");

    const cervicalHsil = evaluateCervicalScreening({
      ageYears: 34,
      twoConsecutiveAnnualNormals: false,
      immunosuppressedOrHiv: false,
      cytologyResult: "HSIL",
    });
    expect(cervicalHsil.riskLevel).toBe("critical");
    expect(cervicalHsil.followUpInterval).toContain("Colposcopia");

    const prostateHigh = evaluateProstateScreening({
      ageYears: 62,
      highRiskFamilyOrAncestry: true,
      psaTotalNgMl: 6.2,
      freeToTotalRatioPct: 11,
      abnormalDigitalRectalExam: false,
    });
    expect(prostateHigh.riskLevel).toBe("high");
  });

  it("renderiza ScoreboardModuleView, ScoreCalculatorDetailView, ScoreBicInfusionCard e EparadaAndScreeningPanel sem erros ou classes inválidas", () => {
    const qsofa = getCalculatorByIdOrSlug("qsofa")!;
    const moduleHtml = renderToStaticMarkup(
      <ScoreboardModuleView patient={{ ...DEFAULT_PATIENT, weightKg: 72 }} />,
    );
    expect(moduleHtml).toContain("Scoreboard CDSS");
    expect(moduleHtml).toContain("Catálogo (114)");
    expect(moduleHtml).toContain("text-sm font-semibold");
    expect(moduleHtml).toContain("font-size:18px");
    expect(moduleHtml).toContain("p-3.5 sm:p-4");
    expect(moduleHtml).toContain("gap-3");
    expect(moduleHtml).not.toContain("gap-4 sm:gap-5");
    expect(moduleHtml).not.toContain("p-4 sm:p-5");
    expect(moduleHtml).not.toContain("py-0.2");

    const detailHtml = renderToStaticMarkup(
      <ScoreCalculatorDetailView
        calculator={qsofa}
        isFavorite={true}
        onToggleFavorite={() => {}}
        patientWeightKg={70}
        onWeightChange={() => {}}
        bedIdentifier="UTI-01"
        onBedIdentifierChange={() => {}}
      />,
    );
    expect(detailHtml).toContain("qSOFA");
    expect(detailHtml).toContain("Radar Fisiológico");
    expect(detailHtml).toContain("p-3.5 sm:p-4");
    expect(detailHtml).toContain("gap-3");
    expect(detailHtml).toContain("text-sm font-semibold");
    expect(detailHtml).toContain("chip-neutral");
    expect(detailHtml).not.toContain("p-4 sm:p-5");

    const bicHtml = renderToStaticMarkup(
      <ScoreBicInfusionCard protocol={NOREPINEPHRINE_PROTOCOL} patientWeightKg={70} />,
    );
    expect(bicHtml).toContain("Noradrenalina");
    expect(bicHtml).toContain("mL/h");

    const eparadaHtml = renderToStaticMarkup(
      <EparadaAndScreeningPanel
        patientWeightKg={70}
        patientAgeYears={55}
        onWeightChange={() => {}}
      />,
    );
    expect(eparadaHtml).toContain("EPARADA");
    expect(eparadaHtml).toContain("5H e 5T");
  });

  it("isola scoreboardManifest (scores-manifest) do catálogo monográfico pesado (scores-catalog) com rejeição de consultas adversariais", () => {
    expect(MANIFEST_ONLY_ITEMS).toBe(SCOREBOARD_MANIFEST);
    expect(MANIFEST_QUICK_PIN_IDS).toBe(CATALOG_QUICK_PIN_IDS);
    expect(searchManifestOnlyCatalog).toBe(searchScoreboardCatalog);
    expect(MANIFEST_QUICK_PIN_IDS.length).toBeLessThanOrEqual(10);
    expect(MANIFEST_QUICK_PIN_IDS.length).toBeGreaterThan(0);

    const block01Results = searchManifestOnlyCatalog("", "block_01");
    expect(block01Results.length).toBe(
      SCOREBOARD_BLOCKS_META.find((b) => b.blockId === "block_01")?.count,
    );

    const favSet = new Set<string>(["calc_qsofa"]);
    const favOnlyResults = searchManifestOnlyCatalog("", "ALL", favSet, true);
    expect(favOnlyResults).toHaveLength(1);
    expect(favOnlyResults[0].id).toBe("calc_qsofa");

    // Casos adversariais e fronteiras inválidas
    expect(searchManifestOnlyCatalog("<script>alert(1)</script>", "ALL")).toEqual([]);
    expect(searchManifestOnlyCatalog("sepse", "block_inexistente_999")).toEqual([]);
    expect(getCalculatorByIdOrSlug("")).toBeUndefined();
    expect(getCalculatorByIdOrSlug("   ")).toBeUndefined();
    expect(getCalculatorByIdOrSlug("__proto__")).toBeUndefined();
  });

  it("carrega blocos block_02..09 sob demanda via scoreboardBlockLoader com cache determinístico e bloqueio adversarial (TASK-14)", async () => {
    const sampleBlock03Item = SCOREBOARD_MANIFEST.find((m) => m.blockId === "block_03")!;
    expect(sampleBlock03Item).toBeDefined();

    expect(DEFAULT_SCOREBOARD_CALCULATOR.slug).toBe("qsofa");
    expect(isScoreBlockLoaded("block_01")).toBe(true);
    expect(isScoreBlockLoaded("block_03")).toBe(false);
    expect(getLoadedCalculatorByIdOrSlug("qsofa")?.id).toBe("calc_qsofa");
    expect(getLoadedCalculatorByIdOrSlug(sampleBlock03Item.slug)).toBeUndefined();

    // Carregamento sob demanda de bloco secundário (block_03)
    const loadedBlock03Calc = await loadCalculatorByIdOrSlug(sampleBlock03Item.slug);
    expect(loadedBlock03Calc).toBeDefined();
    expect(loadedBlock03Calc?.id).toBe(getCalculatorByIdOrSlug(sampleBlock03Item.slug)?.id);
    expect(isScoreBlockLoaded("block_03")).toBe(true);
    expect(getLoadedCalculatorByIdOrSlug(sampleBlock03Item.slug)?.id).toBe(loadedBlock03Calc?.id);

    // Deduplicação concorrente de todos os demais blocos (block_02..09)
    const allBlocks = await Promise.all(
      ["block_02", "block_04", "block_05", "block_06", "block_07", "block_08", "block_09"].map(
        (id) => loadScoreBlock(id),
      ),
    );
    expect(allBlocks.every((blk) => blk && blk.calculators.length > 0)).toBe(true);

    // Casos adversariais (prototype pollution, path traversal e tipos inválidos)
    expect(isScoreBlockLoaded("__proto__")).toBe(false);
    expect(isScoreBlockLoaded("constructor")).toBe(false);
    expect(isScoreBlockLoaded("")).toBe(false);
    expect(getManifestItemByIdOrSlug("__proto__")).toBeUndefined();
    expect(getManifestItemByIdOrSlug(null as unknown as string)).toBeUndefined();
    expect(await loadScoreBlock("__proto__")).toBeUndefined();
    expect(await loadScoreBlock("constructor")).toBeUndefined();
    expect(await loadScoreBlock("../block_01")).toBeUndefined();
    expect(await loadScoreBlock("block_99")).toBeUndefined();
    expect(await loadCalculatorByIdOrSlug("__proto__")).toBeUndefined();
    expect(await loadCalculatorByIdOrSlug("<img src=x onerror=alert(1)>")).toBeUndefined();
  });
});
