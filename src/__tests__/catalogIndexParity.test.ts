import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { UNIFIED_MEDICATIONS } from "../data/medicationDatabase";
import { CLINICAL_PROTOCOLS, PEDIATRIC_MEDICATIONS } from "../data/pediatricMeds";
import { UNIFIED_CLINICAL_PROTOCOLS } from "../data/protocols";
import scoresManifest from "../data/scores/manifest.json";
import { SUS_DOCUMENTS_CATALOG } from "../data/susDocumentsCatalog";
import { classificarReceita } from "../utils/isSpecialControlOrAntibiotic";

interface GeneratedCatalogIndexShape {
  schemaVersion: number;
  protocols: Array<{ id: string; name: string; pediatricRelevant: boolean }>;
  emergencyProtocols: Array<{ id: string; title: string }>;
  medications: Array<{
    id: string;
    name: string;
    regime: "simples" | "antimicrobiano" | "controle_especial";
  }>;
  pediatricMedications: Array<{
    pediatricMedId: string;
    name: string;
    concentrationMgPerMl: number;
    standardDoseMgKg: number;
    maxDoseMg: number;
  }>;
  susForms: Array<{
    id: string;
    shortTitle: string;
    defaultSigtap?: string;
    defaultCid10?: string;
  }>;
  clinicalScores: Array<{
    id: string;
    acronym: string;
    name: string;
    inputFieldKeys: string[];
  }>;
}

const INDEX_PATH = path.resolve("server/src/data/generatedCatalogIndex.json");

function loadGeneratedIndex(): GeneratedCatalogIndexShape {
  expect(existsSync(INDEX_PATH), `Arquivo ausente: ${INDEX_PATH}`).toBe(true);
  return JSON.parse(readFileSync(INDEX_PATH, "utf8")) as GeneratedCatalogIndexShape;
}

describe("Paridade 1:1 do Índice Curado do Servidor (generatedCatalogIndex.json)", () => {
  it("mantém paridade exata de contagem e IDs com UNIFIED_CLINICAL_PROTOCOLS (57) e urgências (6)", () => {
    const index = loadGeneratedIndex();

    expect(UNIFIED_CLINICAL_PROTOCOLS).toHaveLength(57);
    expect(index.protocols).toHaveLength(UNIFIED_CLINICAL_PROTOCOLS.length);
    expect(index.protocols.map((p) => p.id).sort()).toEqual(
      UNIFIED_CLINICAL_PROTOCOLS.map((p) => p.id).sort(),
    );

    expect(CLINICAL_PROTOCOLS).toHaveLength(6);
    expect(index.emergencyProtocols).toHaveLength(CLINICAL_PROTOCOLS.length);
    expect(index.emergencyProtocols.map((p) => p.id).sort()).toEqual(
      CLINICAL_PROTOCOLS.map((p) => p.id).sort(),
    );
  });

  it("mantém paridade exata de contagem, IDs e regime sanitário com UNIFIED_MEDICATIONS (610)", () => {
    const index = loadGeneratedIndex();

    expect(UNIFIED_MEDICATIONS).toHaveLength(610);
    expect(index.medications).toHaveLength(UNIFIED_MEDICATIONS.length);
    expect(index.medications.map((m) => m.id).sort()).toEqual(
      UNIFIED_MEDICATIONS.map((m) => m.id).sort(),
    );

    const byId = new Map(index.medications.map((m) => [m.id, m]));
    for (const sourceMed of UNIFIED_MEDICATIONS) {
      const indexed = byId.get(sourceMed.id);
      expect(indexed, `Medicamento ausente no índice: ${sourceMed.id}`).toBeDefined();
      expect(indexed?.regime).toBe(classificarReceita(sourceMed));
    }
  });

  it("mantém paridade exata de contagem, IDs e concentração (concentrationMgPerMl) com PEDIATRIC_MEDICATIONS (50)", () => {
    const index = loadGeneratedIndex();

    expect(PEDIATRIC_MEDICATIONS).toHaveLength(50);
    expect(index.pediatricMedications).toHaveLength(PEDIATRIC_MEDICATIONS.length);
    expect(index.pediatricMedications.map((p) => p.pediatricMedId).sort()).toEqual(
      PEDIATRIC_MEDICATIONS.map((p) => p.id).sort(),
    );

    const byId = new Map(index.pediatricMedications.map((p) => [p.pediatricMedId, p]));
    for (const sourcePed of PEDIATRIC_MEDICATIONS) {
      const indexed = byId.get(sourcePed.id);
      expect(indexed, `Pediátrico ausente no índice: ${sourcePed.id}`).toBeDefined();
      expect(indexed?.concentrationMgPerMl).toBe(sourcePed.concentrationMgPerMl);
      expect(indexed?.standardDoseMgKg).toBe(sourcePed.standardDoseMgKg);
      expect(indexed?.maxDoseMg).toBe(sourcePed.maxDoseMg);
    }
  });

  it("mantém paridade exata de contagem, IDs e SIGTAP/CID padrão com SUS_DOCUMENTS_CATALOG (9)", () => {
    const index = loadGeneratedIndex();

    expect(SUS_DOCUMENTS_CATALOG).toHaveLength(9);
    expect(index.susForms).toHaveLength(SUS_DOCUMENTS_CATALOG.length);
    expect(index.susForms.map((s) => s.id).sort()).toEqual(
      SUS_DOCUMENTS_CATALOG.map((s) => s.id).sort(),
    );

    const byId = new Map(index.susForms.map((s) => [s.id, s]));
    for (const sourceSus of SUS_DOCUMENTS_CATALOG) {
      const indexed = byId.get(sourceSus.id);
      expect(indexed?.defaultSigtap).toBe(sourceSus.defaultSigtap);
      expect(indexed?.defaultCid10).toBe(sourceSus.defaultCid10);
    }
  });

  it("mantém paridade exata de contagem, IDs e acrônimos com scores/manifest.json (114)", () => {
    const index = loadGeneratedIndex();

    expect(scoresManifest).toHaveLength(114);
    expect(index.clinicalScores).toHaveLength(scoresManifest.length);
    expect(index.clinicalScores.map((s) => s.id).sort()).toEqual(
      scoresManifest.map((s) => s.id).sort(),
    );

    const byId = new Map(index.clinicalScores.map((s) => [s.id, s]));
    for (const sourceScore of scoresManifest) {
      const indexed = byId.get(sourceScore.id);
      expect(indexed?.acronym).toBe(sourceScore.acronym);
      expect(Array.isArray(indexed?.inputFieldKeys)).toBe(true);
    }
  });
});
