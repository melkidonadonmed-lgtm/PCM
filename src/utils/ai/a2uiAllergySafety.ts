import type {
  AiPrescriptionDraftItem,
  DocumentImportPatientData,
} from "../../../shared/contracts/ai";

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
    crossTokens: ["amoxicilina", "ampicilina", "penicilina", "benzetacil"],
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
    drugTokens: ["dipirona", "metamizol", "novalgina", "buscopan composto"],
    crossTokens: [],
  },
  {
    id: "sulfas",
    label: "Sulfonamidas (Sulfas)",
    allergyTokens: ["sulfa", "sulfas", "sulfametoxazol", "bactrim", "sulfonamida"],
    drugTokens: [
      "sulfametoxazol",
      "trimetoprima",
      "bactrim",
      "infectrin",
      "sulfadiazina",
      "sulfassalazina",
    ],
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

function normText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function detectAllergyConflicts(
  items: readonly Pick<AiPrescriptionDraftItem, "name" | "activeIngredient">[],
  allergies: readonly string[],
): AllergyConflictAlert[] {
  const cleanAllergies = allergies.map((a) => a.trim()).filter(Boolean);
  if (cleanAllergies.length === 0) return [];
  const alerts: AllergyConflictAlert[] = [];

  for (const item of items) {
    const medText = normText(`${item.name} ${item.activeIngredient}`);
    for (const rawAllergy of cleanAllergies) {
      const allergyNorm = normText(rawAllergy);
      const allergyCore = allergyNorm
        .replace(/\([^)]*\)/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      let matched = false;

      if (
        (allergyNorm.length >= 4 && medText.includes(allergyNorm)) ||
        (allergyCore.length >= 4 && medText.includes(allergyCore))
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
        const allergyInGroup = group.allergyTokens.some((tok) => allergyNorm.includes(tok));
        if (!allergyInGroup) continue;

        if (group.drugTokens.some((tok) => medText.includes(tok))) {
          alerts.push({
            medicationName: item.name,
            matchedAllergy: rawAllergy,
            severity: "direct",
            reason: `Pertence à mesma classe alergênica (${group.label}).`,
          });
          break;
        }
        if (group.crossTokens.some((tok) => medText.includes(tok))) {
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
  imported?: DocumentImportPatientData,
): AllergyMergeResult {
  const base = currentAllergies.map((a) => a.trim()).filter(Boolean);
  const existingNorm = new Set(base.map(normText));
  const incoming = (imported?.allergies ?? []).map((a) => a.trim()).filter(Boolean);
  const merged = [...base];
  let addedCount = 0;

  for (const allergy of incoming) {
    const key = normText(allergy);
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
