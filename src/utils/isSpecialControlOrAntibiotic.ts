import type { AdultMedication, PrescriptionItem, RegimeReceita, UnifiedMedication } from "../types";

export type { RegimeReceita };

/**
 * Regime sanitário da receita de um medicamento:
 *  - 'simples': receituário comum, 1 via.
 *  - 'antimicrobiano': receita em 2 vias, válida por 10 dias; a farmácia retém a
 *    2ª via e devolve a 1ª ao paciente (RDC Anvisa nº 471/2021).
 *  - 'controle_especial': receita de controle especial em 2 vias; a farmácia
 *    retém a 1ª via (Portaria SVS/MS nº 344/98).
 * São documentos diferentes e nunca dividem a mesma folha.
 */

/** Antibióticos / antimicrobianos (RDC 471/2021). */
const ANTIMICROBIANOS = [
  "amoxicilina",
  "clavulanato",
  "clavulin",
  "amoxil",
  "novocilin",
  "azitromicina",
  "zitromax",
  "cefalexina",
  "keflex",
  "cefaclor",
  "cefadroxila",
  "cefuroxima",
  "zinnat",
  "ceftriaxona",
  "rocefin",
  "cefalotina",
  "ciprofloxacino",
  "ciloxan",
  "cilodex",
  "biamotil",
  "levofloxacino",
  "levaquin",
  "tamiram",
  "moxifloxacino",
  "vigamox",
  "vigadexa",
  "norfloxacino",
  "gatifloxacino",
  "zymar",
  "zypred",
  "ofloxacino",
  "floxestat",
  "claritromicina",
  "klacid",
  "eritromicina",
  "doxiciclina",
  "vibramicina",
  "minociclina",
  "clindamicina",
  "dalacin",
  "metronidazol",
  "flagyl",
  "sulfametoxazol",
  "trimetoprima",
  "bactrim",
  "infectrin",
  "nitrofurantoina",
  "macrodantina",
  "fosfomicina",
  "monuril",
  "penicilina",
  "benzetacil",
  "ampicilina",
  "oxacilina",
  "gentamicina",
  "amicacina",
  "tobramicina",
  "tobrex",
  "tobradex",
  "rifampicina",
  "isoniazida",
  "pirazinamida",
  "etambutol",
  "dapsona",
  "clofazimina",
  "rifapentina",
  "linezolida",
  "vancomicina",
  "meropenem",
  "imipenem",
  "cefepime",
  "piperacilina",
  "teicoplanina",
  "polimixina",
  "ertapenem",
  "mupirocina",
  "bactroban",
];

/** Medicamentos sob controle especial (Portaria 344/98 — Listas A, B e C). */
const CONTROLADOS = [
  // Psicotrópicos, ansiolíticos, sedativos e hipnóticos (Listas B1, B2)
  "diazepam",
  "valium",
  "clonazepam",
  "rivotril",
  "alprazolam",
  "frontin",
  "lorazepam",
  "bromazepam",
  "lexotan",
  "midazolam",
  "dormonid",
  "clobazam",
  "frisium",
  "urbanil",
  "cloxazolam",
  "clordiazepoxido",
  "clorazepato",
  "nitrazepam",
  "flunitrazepam",
  "flurazepam",
  "estazolam",
  "oxazepam",
  "triazolam",
  "zolpidem",
  "stilnox",
  "zopiclona",
  "eszopiclona",
  "zaleplona",
  "lemborexant",

  // Antidepressivos e estabilizadores (Lista C1)
  "fluoxetina",
  "prozac",
  "daforin",
  "sertralina",
  "zoloft",
  "assert",
  "tolrest",
  "serenata",
  "escitalopram",
  "lexapro",
  "reconter",
  "exodus",
  "citalopram",
  "cipramil",
  "procimax",
  "paroxetina",
  "aropax",
  "pondera",
  "paxil",
  "venlafaxina",
  "efexor",
  "venlift",
  "desvenlafaxina",
  "pristiq",
  "deller",
  "elifore",
  "duloxetina",
  "cymbalta",
  "velija",
  "bupropiona",
  "wellbutrin",
  "zetron",
  "vilazodona",
  "aymee",
  "vortioxetina",
  "brintellix",
  "mirtazapina",
  "remeron",
  "menelat",
  "razapina",
  "trazodona",
  "donaren",
  "amitriptilina",
  "tryptanol",
  "amytril",
  "nortriptilina",
  "pamelor",
  "imipramina",
  "clomipramina",
  "anafranil",
  "carbonato de litio",
  "carbolitium",

  // Antipsicóticos (Lista C1)
  "haloperidol",
  "haldol",
  "risperidona",
  "risperdal",
  "olanzapina",
  "zyprexa",
  "quetiapina",
  "seroquel",
  "quetros",
  "aripiprazol",
  "abilify",
  "aristab",
  "lurasidona",
  "latuda",
  "clorpromazina",
  "amplictil",
  "levomepromazina",
  "neozine",

  // Anticonvulsivantes e moduladores (Lista C1)
  "carbamazepina",
  "tegretol",
  "oxcarbazepina",
  "trileptal",
  "valproato",
  "acido valproico",
  "depakene",
  "torval",
  "depakote",
  "divalproato",
  "lamotrigina",
  "lamictal",
  "topiramato",
  "topamax",
  "levetiracetam",
  "keppra",
  "fenitoina",
  "hidantal",
  "fenobarbital",
  "gardenal",
  "primidona",
  "gabapentina",
  "neurontin",
  "progresse",
  "pregabalina",
  "lyrica",
  "dorene",
  "etossuximida",
  "zarontin",
  "lacosamida",
  "vimpat",
  "miltefosina",
  "impavido",

  // Antirretrovirais (Lista C4 — Programa IST/Aids / SICLOM)
  "tenofovir",
  "lamivudina",
  "entricitabina",
  "emtricitabina",
  "dolutegravir",
  "darunavir",
  "ritonavir",
  "efavirenz",
  "truvada",
  "dovato",

  // Opioides e analgésicos narcóticos (Listas A1, A2, C1)
  "tramadol",
  "tramal",
  "sylador",
  "codeina",
  "etilmorfina",
  "dimorf",
  "metadona",
  "fentanil",
  "oxicodona",
  "buprenorfina",
  "petidina",
  "meperidina",
  "hidromorfona",
  "tapentadol",

  // Estimulantes do SNC (Lista A3; modafinila está na B1)
  "metilfenidato",
  "ritalina",
  "concerta",
  "lisdexanfetamina",
  "venvanse",
  "modafinila",
  "stavigile",

  // Retinoides, imunomoduladores (Lista C3), canabinoides, cetamina/escetamina e anorexígenos
  "isotretinoina",
  "roacutan",
  "acitretina",
  "neotigason",
  "talidomida",
  "lenalidomida",
  "canabidiol",
  "esketamina",
  "cetamina",
  "sibutramina",
  "anfepramona",
  "femproporex",
  "mazindol",
];

// Termos curtos só valem como palavra inteira, para não casar dentro de outras
// palavras ("astro" dentro de "gastro", "amato" dentro de "anti-inflamatorio", etc.).
const ANTIMICROBIANOS_PALAVRA_INTEIRA_REGEX = ["cipro", "astro"].map(
  (termo) => new RegExp(`\\b${termo}\\b`),
);
const CONTROLADOS_PALAVRA_INTEIRA_REGEX = [
  "bup",
  "litio",
  "tylex",
  "paco",
  "morfina",
  "frontal",
  "neural",
  "amato",
  "etira",
  "insit",
].map((termo) => new RegExp(`\\b${termo}\\b`));

/**
 * Normaliza um texto removendo acentuação e convertendo para minúsculas.
 */
function normalizeText(text: string): string {
  return text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

function contemTermo(texto: string, termos: string[], palavrasInteirasRegex: RegExp[]): boolean {
  return (
    termos.some((termo) => texto.includes(termo)) ||
    palavrasInteirasRegex.some((re) => re.test(texto))
  );
}

export type MedicamentoClassificavel =
  | PrescriptionItem
  | AdultMedication
  | UnifiedMedication
  | {
      name?: string;
      tradeName?: string;
      activeIngredient?: string;
      category?: string;
      isSpecialControl?: boolean;
      regimeReceita?: RegimeReceita;
    }
  | string
  | null
  | undefined;

/** Nome e princípio ativo do medicamento, normalizados para a busca por palavra-chave. */
export function textoDoMedicamento(med?: MedicamentoClassificavel): string {
  if (!med) return "";
  if (typeof med === "string") return normalizeText(med);
  const obj = med as { name?: string; tradeName?: string; activeIngredient?: string };
  return normalizeText(`${obj.name || obj.tradeName || ""} ${obj.activeIngredient || ""}`);
}

/**
 * Classifica o regime de receita de um medicamento (objeto ou nome em texto
 * livre). A busca por palavra-chave olha apenas o nome e o princípio ativo —
 * a categoria só conta quando é, ela própria, a de antibióticos.
 */
export function classificarReceita(med?: MedicamentoClassificavel): RegimeReceita {
  if (!med) return "simples";

  const obj =
    typeof med === "string"
      ? null
      : (med as { category?: string; isSpecialControl?: boolean; regimeReceita?: RegimeReceita });
  const texto = textoDoMedicamento(med);

  // O regime mais restritivo prevalece.
  if (contemTermo(texto, CONTROLADOS, CONTROLADOS_PALAVRA_INTEIRA_REGEX))
    return "controle_especial";

  // Tipo de receita escolhido pelo médico no formulário (nunca rebaixa um controlado detectado acima)
  if (obj?.regimeReceita === "antimicrobiano" || obj?.regimeReceita === "controle_especial") {
    return obj.regimeReceita;
  }

  const categoria = obj && typeof obj.category === "string" ? normalizeText(obj.category) : "";
  if (
    categoria.includes("antibi") ||
    contemTermo(texto, ANTIMICROBIANOS, ANTIMICROBIANOS_PALAVRA_INTEIRA_REGEX)
  ) {
    return "antimicrobiano";
  }

  // Marcação manual de "2 vias" em um medicamento que a detecção não reconheceu.
  if (obj?.isSpecialControl === true) return "controle_especial";

  return "simples";
}

/**
 * Indica se o medicamento sai em receita de 2 vias (antimicrobiano ou controle
 * especial). Para saber qual dos dois documentos usar, chame `classificarReceita`.
 */
export function isSpecialControlOrAntibiotic(med?: MedicamentoClassificavel): boolean {
  return classificarReceita(med) !== "simples";
}

const REGIME_SEVERITY: Record<RegimeReceita, number> = {
  simples: 0,
  antimicrobiano: 1,
  controle_especial: 2,
};

/**
 * Escala unidirecionalmente o regime sanitário de um item prescrito:
 * - `simples` -> `antimicrobiano` | `controle_especial`
 * - `antimicrobiano` -> `controle_especial`
 * Nunca rebaixa um medicamento controlado ou antimicrobiano detectado.
 */
export function escalarRegimeItem(
  item: PrescriptionItem,
  targetRegime: RegimeReceita,
): PrescriptionItem {
  const atual = classificarReceita(item);
  const efetivo = REGIME_SEVERITY[targetRegime] > REGIME_SEVERITY[atual] ? targetRegime : atual;
  return {
    ...item,
    regimeReceita: efetivo,
    isSpecialControl: efetivo !== "simples",
  };
}
