import type { UnifiedMedication } from "../medicationDatabase";

export const HEMATOLOGY_RESPIRATORY_AND_GOUT_MEDS: UnifiedMedication[] = [
  {
    id: "budesonida-formoterol-200-6",
    name: "Budesonida 200 mcg + Fumarato de Formoterol 6 mcg pó inalatório (Symbicort, Alenia 200/6)",
    activeIngredient: "Budesonida + fumarato de formoterol di-hidratado",
    route: "Uso Inalatória",
    category: "respiratorio",
    defaultQuantity: "1 inalador (60 doses)",
    defaultPosology:
      "Inalar 1 a 2 doses de 12 em 12 horas (terapia de manutenção e alívio — MART na asma / DPOC; enxaguar a boca após).",
  },
  {
    id: "tiotropio-respimat-2-5mcg",
    name: "Brometo de Tiotrópio 2,5 mcg/jato solução para inalação Respimat (Spiriva Respimat)",
    activeIngredient: "Brometo de tiotrópio monoidratado",
    route: "Uso Inalatória",
    category: "respiratorio",
    defaultQuantity: "1 inalador + 1 refil (60 jatos)",
    defaultPosology:
      "Inalar 2 jatos (total 5 mcg) 1 vez ao dia, sempre no mesmo horário (manutenção de DPOC e asma grave).",
  },
  {
    id: "sulfato-ferroso-40mg",
    name: "Sulfato Ferroso 40mg Fe elementar comprimido (Ferro)",
    activeIngredient: "Sulfato ferroso",
    route: "Uso Oral",
    category: "gastro",
    defaultQuantity: "60 comprimidos",
    defaultPosology: "Tomar 1 a 2 comprimidos ao dia 1 hora antes do almoço com suco cítrico.",
  },
  {
    id: "sulfato-ferroso-gotas-25mg",
    name: "Sulfato Ferroso gotas (25mg Fe/mL = 1,25mg/gota)",
    activeIngredient: "Sulfato ferroso",
    route: "Uso Oral",
    category: "gastro",
    defaultQuantity: "1 frasco (30 mL)",
    defaultPosology: "Pediatria: 1 a 2 mg Fe/kg/dia profilático ou 3 a 5 mg Fe/kg/dia terapêutico.",
    isPediatric: true,
    pediatricDoseMgKg: 4,
    pediatricConcentrationMgMl: 25,
    pediatricUnitType: "drops",
    pediatricMaxDoseMg: 60,
  },
  {
    id: "ferripolimaltose-100mg",
    name: "Hidróxido de Ferro III Polimaltosado (Ferripolimaltose) 100 mg Fe elementar comprimido mastigável (Noripurum)",
    activeIngredient: "Hidróxido de ferro III polimaltosado",
    route: "Uso Oral",
    category: "gastro",
    defaultQuantity: "30 comprimidos mastigáveis",
    defaultPosology:
      "Mastigar ou deglutir 1 comprimido (100 mg Fe elementar) via oral 1 a 2 vezes ao dia durante ou logo após as refeições (melhor tolerabilidade gástrica).",
  },
  {
    id: "ferripolimaltose-gotas-50mg",
    name: "Hidróxido de Ferro III Polimaltosado (Ferripolimaltose) 50 mg Fe/mL gotas (2,5 mg/gota) (Noripurum Gotas)",
    activeIngredient: "Hidróxido de ferro III polimaltosado",
    route: "Uso Oral",
    category: "gastro",
    defaultQuantity: "1 frasco (30 mL)",
    defaultPosology:
      "Administrar 3 a 5 mg Fe/kg/dia (1 gota = 2,5 mg Fe elementar) via oral durante ou após as refeições (adultos: 40 gotas = 100 mg/dia).",
  },
  {
    id: "ferro-quelato-30mg",
    name: "Ferro Bisglicinato Quelato 30 mg Fe elementar (150 mg de sal) comprimido (Neutrofer 150 mg)",
    activeIngredient: "Ferro bisglicinato quelato",
    route: "Uso Oral",
    category: "gastro",
    defaultQuantity: "30 comprimidos",
    defaultPosology:
      "Tomar 1 a 2 comprimidos (30 a 60 mg Fe elementar) via oral ao dia (pode ser ingerido em dias alternados para otimizar absorção).",
  },
  {
    id: "sacarato-hidroxido-ferrico-100mg-ev",
    name: "Sacarato de Hidróxido Férrico 100 mg/5 mL ampola injetável EV (Noripurum EV)",
    activeIngredient: "Sacarato de hidróxido férrico",
    route: "Uso Intravenoso",
    category: "gastro",
    defaultQuantity: "5 ampolas (5 mL cada)",
    defaultPosology:
      "Diluir 100 mg a 200 mg (1 a 2 ampolas) exclusivamente em 100 a 200 mL de SF 0,9% e infundir EV lento em 30 a 60 min (1 a 3x/semana conforme déficit de Ganzoni).",
  },
  {
    id: "carboximaltose-ferrica-500mg-ev",
    name: "Carboximaltose Férrica 500 mg/10 mL (50 mg/mL) frasco-ampola EV (Ferinject)",
    activeIngredient: "Carboximaltose férrica",
    route: "Uso Intravenoso",
    category: "gastro",
    defaultQuantity: "1 frasco-ampola (10 mL)",
    defaultPosology:
      "Diluir 500 mg a 1000 mg (máx 20 mg/kg ou 1000 mg por aplicação semanal) em até 250 mL de SF 0,9% e infundir EV em no mínimo 15 minutos sob supervisão clínica.",
  },
  {
    id: "colchicina-0-5mg",
    name: "Colchicina 0,5 mg comprimido (Colchis 0,5 mg)",
    activeIngredient: "Colchicina",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "20 comprimidos",
    defaultPosology:
      "Crise aguda de gota (< 36h): 1 mg (2 comprimidos) VO seguido de 0,5 mg após 1 hora; manutenção/profilaxia: 0,5 mg VO 1 a 2x/dia (ajustar na DRC).",
  },
  {
    id: "alopurinol-100mg",
    name: "Alopurinol 100 mg comprimido (Zyloric 100 mg)",
    activeIngredient: "Alopurinol",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "30 comprimidos",
    defaultPosology:
      "Tomar 1 comprimido (100 mg) via oral 1 vez ao dia após refeição (dose inicial de titulação na gota crônica; titular a cada 2 a 4 semanas até ácido úrico < 6 mg/dL).",
  },
  {
    id: "alopurinol-300mg",
    name: "Alopurinol 300 mg comprimido (Zyloric 300 mg)",
    activeIngredient: "Alopurinol",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "30 comprimidos",
    defaultPosology:
      "Tomar 1 comprimido (300 mg) via oral 1 vez ao dia após refeição (manutenção hipouricemiante; nunca suspender na crise aguda se já em uso prévio).",
  },
];
