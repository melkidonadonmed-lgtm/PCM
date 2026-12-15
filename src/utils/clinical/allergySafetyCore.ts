export interface AllergyConflictAlert {
  medicationName: string;
  matchedAllergy: string;
  severity: "direct" | "cross_reactivity";
  reason: string;
}

export interface AllergyMergeResult {
  mergedAllergies: string[];
  addedCount: number;
  allergyConflictWithExisting: boolean;
}

export interface AllergyCheckItemLike {
  name: string;
  activeIngredient?: string;
}

export interface AllergyImportDataLike {
  allergies?: readonly string[];
  allergyStatement?: string;
}

const CROSS_REACTIVITY_CLASSES: Array<{
  id: string;
  label: string;
  allergyTokens: string[];
  drugTokens: string[];
  crossTokens: string[];
}> = [
  {
    id: "penicilinas",
    label: "Penicilinas / Betalactâmicos",
    allergyTokens: [
      "penicilina",
      "amoxicilina",
      "ampicilina",
      "benzetacil",
      "oxacilina",
      "piperacilina",
      "betalactamico",
      "beta-lactamico",
    ],
    drugTokens: [
      "penicilina",
      "benzetacil",
      "amoxicilina",
      "ampicilina",
      "oxacilina",
      "piperacilina",
      "clavulanato",
      "clavulin",
      "amoxil",
    ],
    crossTokens: [
      "cefalexina",
      "cefadroxila",
      "cefuroxima",
      "ceftriaxona",
      "cefaclor",
      "cefepime",
      "cefalotina",
      "cefazolina",
      "ceftazidima",
      "cefotaxima",
      "keflex",
      "rocefin",
      "meropenem",
      "imipenem",
      "ertapenem",
    ],
  },
  {
    id: "cefalosporinas",
    label: "Cefalosporinas",
    allergyTokens: [
      "cefalosporina",
      "cefalexina",
      "ceftriaxona",
      "cefuroxima",
      "cefazolina",
      "cefepime",
      "ceftazidima",
      "cefotaxima",
    ],
    drugTokens: [
      "cefalexina",
      "cefadroxila",
      "cefuroxima",
      "ceftriaxona",
      "cefaclor",
      "cefepime",
      "cefalotina",
      "cefazolina",
      "ceftazidima",
      "cefotaxima",
    ],
    crossTokens: [
      "amoxicilina",
      "ampicilina",
      "penicilina",
      "benzetacil",
      "piperacilina",
      "oxacilina",
      "clavulanato",
    ],
  },
  {
    id: "aines",
    label: "AINEs (Anti-inflamatórios não esteroidais)",
    allergyTokens: [
      "aine",
      "aines",
      "anti-inflamatorio",
      "ibuprofeno",
      "diclofenaco",
      "cetoprofeno",
      "naproxeno",
      "aas",
      "aspirina",
      "nimesulida",
      "cetorolaco",
    ],
    drugTokens: [
      "ibuprofeno",
      "diclofenaco",
      "cetoprofeno",
      "naproxeno",
      "nimesulida",
      "meloxicam",
      "piroxicam",
      "aas",
      "acido acetilsalicilico",
      "aspirina",
      "celecoxibe",
      "etoricoxibe",
      "tenoxicam",
      "cetorolaco",
      "toragesic",
    ],
    crossTokens: [],
  },
  {
    id: "dipirona",
    label: "Dipirona / Pirazolonas",
    allergyTokens: ["dipirona", "metamizol", "pirazolona", "novalgina"],
    drugTokens: [
      "dipirona",
      "metamizol",
      "novalgina",
      "buscopan composto",
      "dorflex",
      "neosaldina",
      "lisador",
      "benegrip",
      "anador",
    ],
    crossTokens: [],
  },
  {
    id: "sulfas",
    label: "Sulfonamidas (Sulfas)",
    allergyTokens: ["sulfa", "sulfas", "sulfametoxazol", "bactrim", "sulfonamida"],
    drugTokens: ["sulfametoxazol", "bactrim", "infectrin", "sulfadiazina", "sulfassalazina"],
    crossTokens: ["furosemida", "hidroclorotiazida"],
  },
  {
    id: "macrolideos",
    label: "Macrolídeos",
    allergyTokens: ["macrolideo", "macrolideos", "azitromicina", "claritromicina", "eritromicina"],
    drugTokens: ["azitromicina", "claritromicina", "eritromicina", "zitromax", "klacid"],
    crossTokens: [],
  },
];

export function normalizeAllergyKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

const WORD_BOUNDARY_TOKENS = new Set(["aas", "aine", "aines", "sulfa", "sulfas"]);
const NO_ALLERGY_STATEMENT_RE =
  /^(?:nega\b|sem\s+alerg|nkda\b|nda\b|n[aã]o\s+refer|n[aã]o\s+relat|desconhecid|nenhum|ausente)/i;
const EXCEPTION_CLAUSE_RE = /\b(?:exceto|salvo)\b[:\s-]*(.+)$/i;

function matchesAllergyToken(haystack: string, token: string): boolean {
  if (!token) return false;
  if (WORD_BOUNDARY_TOKENS.has(token)) {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, "i").test(haystack);
  }
  return haystack.includes(token);
}

function matchesDirectAllergyTerm(medText: string, term: string): boolean {
  if (term.length < 4) return false;
  if (WORD_BOUNDARY_TOKENS.has(term)) {
    return matchesAllergyToken(medText, term);
  }
  return medText.includes(term);
}

/**
 * Analisa texto livre de alergias (separado por `,`, `;`, `/` ou quebra de linha),
 * descartando declarações negativas literais ("NKDA", "NDA", "Nega alergias", "Sem alergias")
 * e preservando exceções após "exceto" / "salvo" (ex.: "Nega alergias exceto Dipirona" -> ["Dipirona"]).
 */
export function parseAllergiesInputText(raw?: string): string[] {
  if (!raw?.trim()) return [];
  const rawClauses = raw
    .split(/[,;/\n]+/)
    .map((entry) => entry.trim())
    .filter(Boolean);

  const seen = new Set<string>();
  const result: string[] = [];

  const pushClean = (candidate: string) => {
    const clean = candidate.replace(/^[.:;,\s-]+|[.:;,\s-]+$/g, "").trim();
    if (!clean || NO_ALLERGY_STATEMENT_RE.test(clean)) return;
    const key = normalizeAllergyKey(clean);
    if (!key || seen.has(key)) return;
    seen.add(key);
    result.push(clean);
  };

  for (const clause of rawClauses) {
    const excMatch = EXCEPTION_CLAUSE_RE.exec(clause);
    if (excMatch && NO_ALLERGY_STATEMENT_RE.test(clause)) {
      const tail = excMatch[1];
      for (const item of tail.split(/\s*(?:[,;/\n]+|\be\b)\s*/i)) {
        pushClean(item);
      }
      continue;
    }
    pushClean(clause);
  }

  return result;
}

export function detectAllergyConflicts(
  items: readonly AllergyCheckItemLike[],
  allergies: readonly string[],
): AllergyConflictAlert[] {
  const cleanAllergies = allergies.map((a) => a.trim()).filter(Boolean);
  if (cleanAllergies.length === 0) return [];
  const alerts: AllergyConflictAlert[] = [];

  for (const item of items) {
    const medText = normalizeAllergyKey(`${item.name} ${item.activeIngredient ?? ""}`);
    for (const rawAllergy of cleanAllergies) {
      const allergyNorm = normalizeAllergyKey(rawAllergy);
      const allergyCore = allergyNorm
        .replace(/\([^)]*\)/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      let matched = false;

      if (
        matchesDirectAllergyTerm(medText, allergyNorm) ||
        matchesDirectAllergyTerm(medText, allergyCore)
      ) {
        alerts.push({
          medicationName: item.name,
          matchedAllergy: rawAllergy,
          severity: "direct",
          reason: `Correspondência direta com alergia registrada (${rawAllergy}).`,
        });
        matched = true;
      }

      if (matched) continue;

      for (const group of CROSS_REACTIVITY_CLASSES) {
        const allergyInGroup = group.allergyTokens.some((tok) =>
          matchesAllergyToken(allergyNorm, tok),
        );
        if (!allergyInGroup) continue;

        if (group.drugTokens.some((tok) => matchesAllergyToken(medText, tok))) {
          alerts.push({
            medicationName: item.name,
            matchedAllergy: rawAllergy,
            severity: "direct",
            reason: `Pertence à mesma classe alergênica (${group.label}).`,
          });
          break;
        }
        if (group.crossTokens.some((tok) => matchesAllergyToken(medText, tok))) {
          alerts.push({
            medicationName: item.name,
            matchedAllergy: rawAllergy,
            severity: "cross_reactivity",
            reason: `Risco de reatividade cruzada com ${group.label}.`,
          });
          break;
        }
      }
    }
  }

  return alerts;
}

export function mergePatientAllergiesAppendOnly(
  currentAllergies: readonly string[],
  imported?: AllergyImportDataLike,
): AllergyMergeResult {
  const base = currentAllergies.map((a) => a.trim()).filter(Boolean);
  const existingNorm = new Set(base.map(normalizeAllergyKey));
  const incoming = (imported?.allergies ?? []).map((a) => a.trim()).filter(Boolean);
  const merged = [...base];
  let addedCount = 0;

  for (const allergy of incoming) {
    const key = normalizeAllergyKey(allergy);
    if (!existingNorm.has(key)) {
      existingNorm.add(key);
      merged.push(allergy);
      addedCount += 1;
    }
  }

  return {
    mergedAllergies: merged,
    addedCount,
    allergyConflictWithExisting: base.length > 0 && imported?.allergyStatement === "none_reported",
  };
}

/**
 * Reconcilia alergias multi-dispositivo usando OR-Set (Add-Bias com tombstones auditáveis):
 * - Adições concorrentes em ambos os dispositivos sobrevivem sempre.
 * - Uma remoção explícita só vence quando `removedAt > ladoQueManteve.updatedAt`.
 */
export function reconcileAllergiesOrSet(
  localAllergies: readonly string[],
  localTombstones: Record<string, number> | undefined,
  remoteAllergies: readonly string[],
  remoteTombstones: Record<string, number> | undefined,
  localUpdatedAt: number,
  remoteUpdatedAt: number,
): { allergies: string[]; allergyTombstones: Record<string, number> } {
  const tombstones: Record<string, number> = {};
  for (const [k, ts] of Object.entries(localTombstones ?? {})) {
    const norm = normalizeAllergyKey(k);
    if (norm && typeof ts === "number" && Number.isFinite(ts)) {
      tombstones[norm] = Math.max(tombstones[norm] ?? 0, ts);
    }
  }
  for (const [k, ts] of Object.entries(remoteTombstones ?? {})) {
    const norm = normalizeAllergyKey(k);
    if (norm && typeof ts === "number" && Number.isFinite(ts)) {
      tombstones[norm] = Math.max(tombstones[norm] ?? 0, ts);
    }
  }

  const labelByNorm = new Map<string, string>();
  const registerSide = (items: readonly string[], sideUpdatedAt: number) => {
    for (const raw of items) {
      const clean = raw.trim();
      const key = normalizeAllergyKey(clean);
      if (!key) continue;
      const removedAt = tombstones[key] ?? 0;
      if (removedAt > sideUpdatedAt) {
        continue;
      }
      if (!labelByNorm.has(key)) {
        labelByNorm.set(key, clean);
      }
    }
  };

  registerSide(localAllergies, localUpdatedAt);
  registerSide(remoteAllergies, remoteUpdatedAt);

  return {
    allergies: Array.from(labelByNorm.values()),
    allergyTombstones: tombstones,
  };
}
