/**
 * Índice curado somente-leitura para consultas determinísticas do BFF (`prescmed-api`).
 *
 * Isolado de `src/`: lê exclusivamente `generatedCatalogIndex.json` (versionado e validado
 * por teste de paridade 1:1 no cliente), aplicando normalização NFD sem acento, ranking
 * determinístico e limite máximo de 8 resultados compactos por consulta.
 */

import type { AiSusDocumentId } from "../../../shared/contracts/ai.js";
import rawCatalogData from "./generatedCatalogIndex.json" with { type: "json" };

export type CatalogSanitaryRegime = "simples" | "antimicrobiano" | "controle_especial";

export type ProtocolAgeGroupFilter = "all" | "adult" | "pediatric";

export interface CatalogProtocolMedication {
  id: string;
  name: string;
  presentation: string;
  route: string;
  quantity: string;
  posology: string;
  frequencyText: string;
  scheduleInterval: string;
  durationDays?: number;
  audience?: "all" | "adult" | "pediatric";
  pediatricMedId?: string;
  lineTag?: string;
  defaultSelected?: boolean;
  regime: CatalogSanitaryRegime;
}

export interface CatalogProtocolEntry {
  id: string;
  name: string;
  category: string;
  cid10?: string;
  searchAliases: string[];
  ageGroup: "both" | "adult" | "pediatric";
  pediatricRelevant: boolean;
  firstLineSummary: string;
  regimenBadge: string;
  clinicalWarning?: string;
  reference: string;
  guidelineYear: string;
  medications: CatalogProtocolMedication[];
  redFlags: string[];
  exams: string[];
}

export interface CatalogEmergencyProtocolEntry {
  id: string;
  title: string;
  condition: string;
  ruleFormula: string;
  routeDilution: string;
  frequencyTime: string;
  clinicalNotes: string;
}

export interface CatalogMedicationEntry {
  id: string;
  name: string;
  activeIngredient: string;
  route: string;
  category: string;
  defaultQuantity: string;
  defaultPosology: string;
  regime: CatalogSanitaryRegime;
  isPediatric?: boolean;
}

export interface CatalogPediatricMedicationEntry {
  pediatricMedId: string;
  name: string;
  category: string;
  presentation: string;
  concentrationMgPerMl: number;
  standardDoseMgKg: number;
  maxDoseMg: number;
  unitType: "drops" | "ml" | "mg" | "fixed" | "spray" | "ampoule";
  dropsPerMl?: number;
  frequency: string;
  route: string;
  defaultDays?: number;
  doseCustomLabel?: string;
  isSpecialControl?: boolean;
  regime: CatalogSanitaryRegime;
  observations: string;
}

export interface CatalogSusFormEntry {
  id: AiSusDocumentId;
  title: string;
  shortTitle: string;
  system: string;
  complexity: string;
  category: string;
  description: string;
  badge: string;
  defaultSigtap?: string;
  defaultProcedure?: string;
  defaultCid10?: string;
  requiredFields: string[];
}

export interface CatalogClinicalScoreEntry {
  id: string;
  slug: string;
  acronym: string;
  name: string;
  categoryName: string;
  moduleName: string;
  summary: string;
  keywords: string[];
  inputFieldKeys: string[];
  evidenceSource?: string;
}

export interface CuratedCatalogIndex {
  schemaVersion: number;
  protocols: CatalogProtocolEntry[];
  emergencyProtocols: CatalogEmergencyProtocolEntry[];
  medications: CatalogMedicationEntry[];
  pediatricMedications: CatalogPediatricMedicationEntry[];
  susForms: CatalogSusFormEntry[];
  clinicalScores: CatalogClinicalScoreEntry[];
}

const CATALOG_INDEX = rawCatalogData as CuratedCatalogIndex;

const MAX_LOOKUP_RESULTS = 8;

function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenizeQuery(normalizedQuery: string): string[] {
  if (!normalizedQuery) return [];
  const rawTokens = normalizedQuery.split(" ").filter(Boolean);
  const meaningful = rawTokens.filter((token) => token.length >= 2 || /^\d+$/.test(token));
  return meaningful.length > 0 ? meaningful : rawTokens;
}

interface SearchDocument<T> {
  item: T;
  id: string;
  normalizedId: string;
  isCombination: boolean;
  primary: string;
  secondary: string;
  tertiary: string;
  compactPrimary: string;
}

function rankSearchDocuments<T>(
  documents: SearchDocument<T>[],
  rawQuery: string,
  limit = MAX_LOOKUP_RESULTS,
): T[] {
  const normalizedQuery = normalizeSearchText(rawQuery);
  if (!normalizedQuery) return [];

  const tokens = tokenizeQuery(normalizedQuery);
  if (tokens.length === 0) return [];

  const compactQuery = normalizedQuery.replace(/\s+/g, "");
  const queryMentionsCombination = rawQuery.includes("+") || tokens.length >= 2;
  const scored: Array<{ item: T; id: string; score: number }> = [];

  for (const doc of documents) {
    let score = 0;
    let hasCompactMatch = false;

    if (doc.primary === normalizedQuery || doc.compactPrimary === compactQuery) {
      score += 120;
      if (doc.compactPrimary === compactQuery) hasCompactMatch = true;
    } else if (
      doc.primary.startsWith(normalizedQuery) ||
      (compactQuery.length >= 3 && doc.compactPrimary.startsWith(compactQuery))
    ) {
      score += 85;
      if (compactQuery.length >= 3 && doc.compactPrimary.startsWith(compactQuery)) {
        hasCompactMatch = true;
      }
    } else if (
      doc.primary.includes(normalizedQuery) ||
      (compactQuery.length >= 3 && doc.compactPrimary.includes(compactQuery))
    ) {
      score += 65;
      if (compactQuery.length >= 3 && doc.compactPrimary.includes(compactQuery)) {
        hasCompactMatch = true;
      }
    } else if (doc.secondary.includes(normalizedQuery)) {
      score += 45;
    } else if (doc.tertiary.includes(normalizedQuery)) {
      score += 20;
    }

    if (doc.normalizedId.startsWith(normalizedQuery)) {
      score += 10;
    }

    if (!queryMentionsCombination && !doc.isCombination) {
      score += 6;
    }

    let matchedTokenCount = 0;
    for (const token of tokens) {
      const primaryWords = doc.primary.split(" ");
      const secondaryWords = doc.secondary.split(" ");

      if (primaryWords.includes(token)) {
        score += 30;
        matchedTokenCount += 1;
      } else if (primaryWords.some((w) => w.startsWith(token))) {
        score += 22;
        matchedTokenCount += 1;
      } else if (doc.primary.includes(token)) {
        score += 14;
        matchedTokenCount += 1;
      } else if (token.length >= 3 && doc.compactPrimary.includes(token)) {
        score += 14;
        matchedTokenCount += 1;
      } else if (secondaryWords.includes(token)) {
        score += 20;
        matchedTokenCount += 1;
      } else if (secondaryWords.some((w) => w.startsWith(token))) {
        score += 14;
        matchedTokenCount += 1;
      } else if (doc.secondary.includes(token)) {
        score += 9;
        matchedTokenCount += 1;
      } else if (doc.tertiary.includes(token)) {
        score += 5;
        matchedTokenCount += 1;
      }
    }

    if (!hasCompactMatch && matchedTokenCount === 0) continue;

    if (matchedTokenCount === tokens.length) {
      score += 35;
    } else if (
      !hasCompactMatch &&
      tokens.length >= 2 &&
      matchedTokenCount < Math.ceil(tokens.length / 2)
    ) {
      continue;
    }

    scored.push({ item: doc.item, id: doc.id, score });
  }

  scored.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id, "en"));
  return scored.slice(0, Math.min(limit, MAX_LOOKUP_RESULTS)).map((entry) => entry.item);
}

const PROTOCOL_DOCS: SearchDocument<CatalogProtocolEntry>[] = CATALOG_INDEX.protocols.map((p) => {
  const primary = normalizeSearchText(`${p.name} ${p.id}`);
  const secondary = normalizeSearchText(
    [p.cid10 ?? "", p.category, ...p.searchAliases, ...p.medications.map((m) => m.name)].join(" "),
  );
  const tertiary = normalizeSearchText(`${p.firstLineSummary} ${p.regimenBadge}`);
  return {
    item: p,
    id: p.id,
    normalizedId: normalizeSearchText(p.id),
    isCombination: false,
    primary,
    secondary,
    tertiary,
    compactPrimary: primary.replace(/\s+/g, ""),
  };
});

const EMERGENCY_PROTOCOL_DOCS: SearchDocument<CatalogEmergencyProtocolEntry>[] =
  CATALOG_INDEX.emergencyProtocols.map((ep) => {
    const primary = normalizeSearchText(`${ep.title} ${ep.id}`);
    const secondary = normalizeSearchText(`${ep.condition} ${ep.ruleFormula}`);
    const tertiary = normalizeSearchText(`${ep.routeDilution} ${ep.clinicalNotes}`);
    return {
      item: ep,
      id: ep.id,
      normalizedId: normalizeSearchText(ep.id),
      isCombination: false,
      primary,
      secondary,
      tertiary,
      compactPrimary: primary.replace(/\s+/g, ""),
    };
  });

const MEDICATION_DOCS: SearchDocument<CatalogMedicationEntry>[] = CATALOG_INDEX.medications.map(
  (m) => {
    const primary = normalizeSearchText(`${m.name} ${m.activeIngredient}`);
    const secondary = normalizeSearchText(`${m.id} ${m.category} ${m.route} ${m.regime}`);
    const tertiary = normalizeSearchText(`${m.defaultPosology} ${m.defaultQuantity}`);
    return {
      item: m,
      id: m.id,
      normalizedId: normalizeSearchText(m.id),
      isCombination: m.name.includes("+") || m.activeIngredient.includes("+"),
      primary,
      secondary,
      tertiary,
      compactPrimary: primary.replace(/\s+/g, ""),
    };
  },
);

const PEDIATRIC_MED_DOCS: SearchDocument<CatalogPediatricMedicationEntry>[] =
  CATALOG_INDEX.pediatricMedications.map((p) => {
    const primary = normalizeSearchText(`${p.name} ${p.pediatricMedId}`);
    const secondary = normalizeSearchText(`${p.presentation} ${p.category} ${p.route}`);
    const tertiary = normalizeSearchText(`${p.frequency} ${p.observations}`);
    return {
      item: p,
      id: p.pediatricMedId,
      normalizedId: normalizeSearchText(p.pediatricMedId),
      isCombination: p.name.includes("+"),
      primary,
      secondary,
      tertiary,
      compactPrimary: primary.replace(/\s+/g, ""),
    };
  });

const SUS_FORM_DOCS: SearchDocument<CatalogSusFormEntry>[] = CATALOG_INDEX.susForms.map((s) => {
  const primary = normalizeSearchText(`${s.shortTitle} ${s.title} ${s.id}`);
  const secondary = normalizeSearchText(
    `${s.category} ${s.system} ${s.badge} ${s.defaultSigtap ?? ""} ${s.defaultCid10 ?? ""}`,
  );
  const tertiary = normalizeSearchText(`${s.description} ${s.defaultProcedure ?? ""}`);
  return {
    item: s,
    id: s.id,
    normalizedId: normalizeSearchText(s.id),
    isCombination: false,
    primary,
    secondary,
    tertiary,
    compactPrimary: primary.replace(/\s+/g, ""),
  };
});

const CLINICAL_SCORE_DOCS: SearchDocument<CatalogClinicalScoreEntry>[] =
  CATALOG_INDEX.clinicalScores.map((sc) => {
    const primary = normalizeSearchText(`${sc.acronym} ${sc.name} ${sc.slug} ${sc.id}`);
    const secondary = normalizeSearchText(
      [sc.categoryName, sc.moduleName, ...sc.keywords].join(" "),
    );
    const tertiary = normalizeSearchText(`${sc.summary} ${sc.inputFieldKeys.join(" ")}`);
    return {
      item: sc,
      id: sc.id,
      normalizedId: normalizeSearchText(sc.id),
      isCombination: false,
      primary,
      secondary,
      tertiary,
      compactPrimary: normalizeSearchText(sc.acronym).replace(/\s+/g, ""),
    };
  });

export function lookupCuratedProtocols(
  query: string,
  ageGroup?: ProtocolAgeGroupFilter,
): CatalogProtocolEntry[] {
  const filtered =
    ageGroup === "pediatric"
      ? PROTOCOL_DOCS.filter((d) => d.item.pediatricRelevant)
      : ageGroup === "adult"
        ? PROTOCOL_DOCS.filter((d) => d.item.ageGroup === "adult" || d.item.ageGroup === "both")
        : PROTOCOL_DOCS;
  return rankSearchDocuments(filtered, query, MAX_LOOKUP_RESULTS);
}

export function lookupEmergencyProtocols(query: string): CatalogEmergencyProtocolEntry[] {
  return rankSearchDocuments(EMERGENCY_PROTOCOL_DOCS, query, MAX_LOOKUP_RESULTS);
}

export function lookupMedicationCatalog(
  query: string,
  regime?: CatalogSanitaryRegime,
): CatalogMedicationEntry[] {
  const filtered = regime
    ? MEDICATION_DOCS.filter((d) => d.item.regime === regime)
    : MEDICATION_DOCS;
  return rankSearchDocuments(filtered, query, MAX_LOOKUP_RESULTS);
}

export function lookupPediatricMedications(query: string): CatalogPediatricMedicationEntry[] {
  return rankSearchDocuments(PEDIATRIC_MED_DOCS, query, MAX_LOOKUP_RESULTS);
}

export function lookupSusForms(query: string): CatalogSusFormEntry[] {
  return rankSearchDocuments(SUS_FORM_DOCS, query, MAX_LOOKUP_RESULTS);
}

export function lookupClinicalScores(query: string): CatalogClinicalScoreEntry[] {
  return rankSearchDocuments(CLINICAL_SCORE_DOCS, query, MAX_LOOKUP_RESULTS);
}

export function getCatalogIndexStats() {
  return {
    schemaVersion: CATALOG_INDEX.schemaVersion,
    protocols: CATALOG_INDEX.protocols.length,
    emergencyProtocols: CATALOG_INDEX.emergencyProtocols.length,
    medications: CATALOG_INDEX.medications.length,
    pediatricMedications: CATALOG_INDEX.pediatricMedications.length,
    susForms: CATALOG_INDEX.susForms.length,
    clinicalScores: CATALOG_INDEX.clinicalScores.length,
  };
}
