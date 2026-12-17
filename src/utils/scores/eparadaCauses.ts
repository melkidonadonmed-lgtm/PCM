export interface ReversibleCause5H5T {
  id: string;
  group: "5H" | "5T";
  name: string;
  diagnosticClue: string;
  immediateIntervention: string;
}

export const REVERSIBLE_CAUSES_5H5T: ReversibleCause5H5T[] = [
  {
    id: "5h_hypovolemia",
    group: "5H",
    name: "Hipovolemia",
    diagnosticClue:
      "História de trauma, sangramento digestivo, diarreia/desidratação severa, turgor reduzido, VCI colabada ao POCUS.",
    immediateIntervention:
      "Cristaloide aquecido 20 mL/kg IV/IO rápido + Controle de hemorragia externa + Transfusão maciça se choque hemorrágico.",
  },
  {
    id: "5h_hypoxia",
    group: "5H",
    name: "Hipóxia",
    diagnosticClue:
      "Cianose prévia, obstrução de via aérea, intubação esofágica ou seletiva, deslocamento do TOT (DOPE).",
    immediateIntervention:
      "Ventilação com O2 a 100%, checar capnografia em forma de onda (ETCO2), garantir via aérea avançada patente.",
  },
  {
    id: "5h_hydrogen",
    group: "5H",
    name: "Hidrogênio (Acidose Metabólica Grave)",
    diagnosticClue:
      "IRC dialítica sem sessão, cetoacidose diabética, intoxicação exógena (tricíclicos/salicilatos), PCR prolongada (pH < 7,1).",
    immediateIntervention:
      "Bicarbonato de Sódio 8,4% 1 mEq/kg (1 mL/kg) IV/IO lento e otimizar ventilação minuto.",
  },
  {
    id: "5h_kalemia",
    group: "5H",
    name: "Hipo / Hipercalemia",
    diagnosticClue:
      "IRC, uso de IECA/espironolactona, ondas T em tenda ou QRS alargado (HiperK) vs. onda U/uso de diuréticos (HipoK).",
    immediateIntervention:
      "HiperK: Gluconato de Cálcio 10% 10-20 mL IV + Bicarbonato 50 mEq + Solução Polarizante (Glicose 50g + Regular 10 UI). HipoK: Reposição de K+ + Sulfato de Magnésio.",
  },
  {
    id: "5h_hypothermia",
    group: "5H",
    name: "Hipotermia",
    diagnosticClue:
      "Exposição ambiental ao frio, afogamento, infusão maciça de fluidos frios, temperatura central < 30°C.",
    immediateIntervention:
      "Reaquecimento ativo externo e interno (fluidos IV aquecidos a 40°C); manter esforços de RCP até normotermia.",
  },
  {
    id: "5t_tension_pneumo",
    group: "5T",
    name: "Tensão (Pneumotórax Hipertensivo)",
    diagnosticClue:
      "Ausência unilateral de murmúrio vesicular, desvio traqueal, turgência jugular, ausência de lung sliding ao POCUS, alta pressão de pico na VM.",
    immediateIntervention:
      "Descompressão torácica imediata por agulha/toracostomia digital (4º/5º EIC linha axilar anterior no adulto; 2º EIC LHC em pediatria) seguida de drenagem em selo d’água.",
  },
  {
    id: "5t_tamponade",
    group: "5T",
    name: "Tamponamento Cardíaco",
    diagnosticClue:
      "Trauma penetrante torácico, pós-operatório cardíaco, pericardiocentese recente, derrame pericárdico com colapso diastólico de VD ao POCUS.",
    immediateIntervention:
      "Pericardiocentese de emergência guiada por ultrassom (subxifoide/paraesternal) ou toracotomia de reanimação se trauma penetrante.",
  },
  {
    id: "5t_toxins",
    group: "5T",
    name: "Tóxicos / Intoxicação Exógena",
    diagnosticClue:
      "Overdose de opioides, benzodiazepínicos, antidepressivos tricíclicos, betabloqueadores, bloqueadores de canal de cálcio ou anestésicos locais.",
    immediateIntervention:
      "Antídoto específico: Naloxona (opioide), Bicarbonato de Sódio (tricíclicos), Glucagon/Cálcio/Insulina Euglicêmica (BB/BCC), Emulsão Lipídica 20% (anestésico local).",
  },
  {
    id: "5t_thrombosis_pe",
    group: "5T",
    name: "Trombose Pulmonar (TEP Maciço)",
    diagnosticClue:
      "História de TVP/imobilização/câncer, dilatação aguda severa do VD ao POCUS (sinal de McConnell / D-shape).",
    immediateIntervention:
      "Trombólise sistêmica intra-PCR (Alteplase 50 mg IV em bolus, podendo repetir 50 mg após 15 min) e manter RCP por pelo menos 60-90 min pós-trombolítico.",
  },
  {
    id: "5t_thrombosis_mi",
    group: "5T",
    name: "Trombose Coronariana (IAM Extenso)",
    diagnosticClue:
      "Dor torácica típica prodrômica, supradesnivelamento de ST pré-PCR ou ritmo inicial chocável (FV/TVSP).",
    immediateIntervention:
      "Desfibrilação precoce, estabilização pós-RCE com ECG de 12 derivações imediato e encaminhamento direto para Cinecoronariografia / ICP Primária.",
  },
];
