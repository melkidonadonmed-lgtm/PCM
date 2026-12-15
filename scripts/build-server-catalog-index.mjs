#!/usr/bin/env node
/**
 * Gerador determinístico do índice curado somente-leitura para o BFF (`server/`).
 *
 * Lê os 5 catálogos canônicos em `src/data/*` (57 protocolos A–Z + 6 urgências,
 * 610 medicamentos unificados, 50 medicamentos pediátricos, 9 guias oficiais SUS e
 * 114 escores CDSS) e grava `server/src/data/generatedCatalogIndex.json`, mantendo
 * o container `server/Dockerfile` 100% isolado de `src/`.
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { register } from "tsx/esm/api";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const OUTPUT_PATH = path.resolve(ROOT_DIR, "server/src/data/generatedCatalogIndex.json");

const SUS_REQUIRED_FIELDS_BY_ID = {
  apac_principal: ["sigtapCode", "procedureName", "cid10Code", "clinicalJustification"],
  apac_complementar: [
    "sigtapCode",
    "procedureName",
    "cid10Code",
    "clinicalJustification",
    "isContrastNeeded",
    "renalCreatinine",
    "renalEtfg",
  ],
  sisreg_guia: ["sigtapCode", "procedureName", "cid10Code", "clinicalJustification"],
  lme_medicamentos: [
    "cid10Code",
    "clinicalJustification",
    "lmeMedications",
    "lmePreviousTreatment",
  ],
  siscan_citopatologico: [
    "sigtapCode",
    "procedureName",
    "cid10Code",
    "clinicalJustification",
    "gynecologyDum",
  ],
  gal_lacen_geral: [
    "sigtapCode",
    "procedureName",
    "cid10Code",
    "clinicalJustification",
    "sinanNumber",
    "symptomsStartDate",
  ],
  siscan_histopatologico: [
    "sigtapCode",
    "procedureName",
    "cid10Code",
    "clinicalJustification",
    "specimenType",
  ],
  siscan_mamografia: ["sigtapCode", "procedureName", "cid10Code", "clinicalJustification"],
  gal_trm_tb: [
    "sigtapCode",
    "procedureName",
    "cid10Code",
    "clinicalJustification",
    "tuberculosisSymptomsDuration",
  ],
};

function compareIds(a, b) {
  return a.localeCompare(b, "en");
}

function compactStrings(list, maxItems) {
  const seen = new Set();
  const out = [];
  for (const raw of list ?? []) {
    const clean = String(raw ?? "").trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (typeof maxItems === "number" && out.length >= maxItems) break;
  }
  return out;
}

function deriveProtocolAgeGroup(protocol) {
  const hasAdult = protocol.medications.some(
    (m) => !m.audience || m.audience === "adult" || m.audience === "all",
  );
  const hasPediatric =
    protocol.pediatricRelevant || protocol.medications.some((m) => m.audience === "pediatric");
  if (hasAdult && hasPediatric) return "both";
  if (hasPediatric) return "pediatric";
  return "adult";
}

function loadScoreInputKeysById() {
  const blocksDir = path.resolve(ROOT_DIR, "src/data/scores/blocks");
  const files = readdirSync(blocksDir)
    .filter((f) => f.endsWith(".json"))
    .sort(compareIds);
  const map = new Map();

  for (const file of files) {
    const block = JSON.parse(readFileSync(path.join(blocksDir, file), "utf8"));
    for (const calc of block.calculators ?? []) {
      const keys = compactStrings((calc.parameterGroups ?? []).map((grp) => grp.slug || grp.id));
      map.set(calc.id, keys);
    }
  }
  return map;
}

async function buildCatalogIndex() {
  const unregister = register();
  try {
    const [
      { UNIFIED_MEDICATIONS },
      { CLINICAL_PROTOCOLS, PEDIATRIC_MEDICATIONS },
      { UNIFIED_CLINICAL_PROTOCOLS },
      { SUS_DOCUMENTS_CATALOG },
      { classificarReceita },
    ] = await Promise.all([
      import("../src/data/medicationDatabase.ts"),
      import("../src/data/pediatricMeds.ts"),
      import("../src/data/protocols/index.ts"),
      import("../src/data/susDocumentsCatalog.ts"),
      import("../src/utils/isSpecialControlOrAntibiotic.ts"),
    ]);

    const scoresManifest = JSON.parse(
      readFileSync(path.resolve(ROOT_DIR, "src/data/scores/manifest.json"), "utf8"),
    );
    const scoreInputKeysById = loadScoreInputKeysById();

    const protocols = [...UNIFIED_CLINICAL_PROTOCOLS]
      .sort((a, b) => compareIds(a.id, b.id))
      .map((protocol) => {
        const redFlagsTopic = protocol.topics.find((t) => t.id === "sinais_alarme");
        const examsTopic = protocol.topics.find((t) => t.id === "exames");
        return {
          id: protocol.id,
          name: protocol.name,
          category: protocol.category,
          ...(protocol.cid10 ? { cid10: protocol.cid10 } : {}),
          searchAliases: compactStrings(protocol.searchAliases ?? []),
          ageGroup: deriveProtocolAgeGroup(protocol),
          pediatricRelevant: Boolean(protocol.pediatricRelevant),
          firstLineSummary: protocol.firstLineSummary,
          regimenBadge: protocol.regimenBadge,
          ...(protocol.clinicalWarning ? { clinicalWarning: protocol.clinicalWarning } : {}),
          reference: protocol.reference,
          guidelineYear: protocol.guidelineYear,
          medications: protocol.medications.map((med) => ({
            id: med.id,
            name: med.name,
            presentation: med.presentation,
            route: med.route,
            quantity: med.quantity,
            posology: med.posology,
            frequencyText: med.frequencyText,
            scheduleInterval: med.scheduleInterval,
            ...(typeof med.durationDays === "number" ? { durationDays: med.durationDays } : {}),
            ...(med.audience ? { audience: med.audience } : {}),
            ...(med.pediatricMedId ? { pediatricMedId: med.pediatricMedId } : {}),
            ...(med.lineTag ? { lineTag: med.lineTag } : {}),
            ...(typeof med.defaultSelected === "boolean"
              ? { defaultSelected: med.defaultSelected }
              : {}),
            regime: classificarReceita({
              name: med.name,
              isSpecialControl: med.isSpecialControl,
            }),
          })),
          redFlags: compactStrings(redFlagsTopic?.bullets ?? [], 8),
          exams: compactStrings(examsTopic?.bullets ?? [], 8),
        };
      });

    const emergencyProtocols = [...CLINICAL_PROTOCOLS]
      .sort((a, b) => compareIds(a.id, b.id))
      .map((ep) => ({
        id: ep.id,
        title: ep.title,
        condition: ep.condition,
        ruleFormula: ep.ruleFormula,
        routeDilution: ep.routeDilution,
        frequencyTime: ep.frequencyTime,
        clinicalNotes: ep.clinicalNotes,
      }));

    const medications = [...UNIFIED_MEDICATIONS]
      .sort((a, b) => compareIds(a.id, b.id))
      .map((med) => ({
        id: med.id,
        name: med.name,
        activeIngredient: med.activeIngredient,
        route: med.route,
        category: med.category,
        defaultQuantity: med.defaultQuantity,
        defaultPosology: med.defaultPosology,
        regime: classificarReceita(med),
        ...(med.isPediatric ? { isPediatric: true } : {}),
      }));

    const pediatricMedications = [...PEDIATRIC_MEDICATIONS]
      .sort((a, b) => compareIds(a.id, b.id))
      .map((ped) => ({
        pediatricMedId: ped.id,
        name: ped.name,
        category: ped.category,
        presentation: ped.presentation,
        concentrationMgPerMl: ped.concentrationMgPerMl,
        standardDoseMgKg: ped.standardDoseMgKg,
        maxDoseMg: ped.maxDoseMg,
        unitType: ped.unitType,
        ...(typeof ped.dropsPerMl === "number" ? { dropsPerMl: ped.dropsPerMl } : {}),
        frequency: ped.frequency,
        route: ped.route,
        ...(typeof ped.defaultDays === "number" ? { defaultDays: ped.defaultDays } : {}),
        ...(ped.doseCustomLabel ? { doseCustomLabel: ped.doseCustomLabel } : {}),
        ...(ped.isSpecialControl ? { isSpecialControl: true } : {}),
        regime: classificarReceita({
          name: ped.name,
          category: ped.category,
          isSpecialControl: ped.isSpecialControl,
        }),
        observations: ped.observations,
      }));

    const susForms = [...SUS_DOCUMENTS_CATALOG]
      .sort((a, b) => compareIds(a.id, b.id))
      .map((doc) => ({
        id: doc.id,
        title: doc.title,
        shortTitle: doc.shortTitle,
        system: doc.system,
        complexity: doc.complexity,
        category: doc.category,
        description: doc.description,
        badge: doc.badge,
        ...(doc.defaultSigtap ? { defaultSigtap: doc.defaultSigtap } : {}),
        ...(doc.defaultProcedure ? { defaultProcedure: doc.defaultProcedure } : {}),
        ...(doc.defaultCid10 ? { defaultCid10: doc.defaultCid10 } : {}),
        requiredFields: SUS_REQUIRED_FIELDS_BY_ID[doc.id] ?? [
          "sigtapCode",
          "procedureName",
          "cid10Code",
          "clinicalJustification",
        ],
      }));

    const clinicalScores = [...scoresManifest]
      .sort((a, b) => compareIds(a.id, b.id))
      .map((score) => ({
        id: score.id,
        slug: score.slug,
        acronym: score.acronym,
        name: score.name,
        categoryName: score.categoryName,
        moduleName: score.moduleName,
        summary: score.summary,
        keywords: compactStrings(score.searchSynonyms ?? [], 16),
        inputFieldKeys: scoreInputKeysById.get(score.id) ?? [],
        ...(score.evidenceSource ? { evidenceSource: score.evidenceSource } : {}),
      }));

    const payload = {
      schemaVersion: 1,
      protocols,
      emergencyProtocols,
      medications,
      pediatricMedications,
      susForms,
      clinicalScores,
    };

    mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
    writeFileSync(OUTPUT_PATH, `${JSON.stringify(payload, null, 2)}\n`, "utf8");

    const biomeBin = path.resolve(ROOT_DIR, "node_modules/.bin/biome");
    if (existsSync(biomeBin)) {
      execFileSync(biomeBin, ["format", "--write", OUTPUT_PATH], {
        cwd: ROOT_DIR,
        stdio: "ignore",
      });
    }

    console.log(
      `[catalog:build] Índice gerado em ${path.relative(ROOT_DIR, OUTPUT_PATH)} ` +
        `(protocols=${protocols.length}, emergency=${emergencyProtocols.length}, ` +
        `medications=${medications.length}, pediatric=${pediatricMedications.length}, ` +
        `sus=${susForms.length}, scores=${clinicalScores.length})`,
    );
  } finally {
    unregister();
  }
}

await buildCatalogIndex();
