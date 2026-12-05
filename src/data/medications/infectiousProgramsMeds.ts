import type { UnifiedMedication } from "../medicationDatabase";

export const INFECTIOUS_PROGRAMS_MEDS: UnifiedMedication[] = [
  // ==========================================
  // 11. INFECTOLOGIA — PROGRAMAS MS (TB, HIV/PrEP/PEP, HANSENÍASE, LEISHMANIOSE, HERPES, IST)
  // ==========================================
  // --- 11.1 Tuberculose e ILTB (RDC 471/2021 — nunca isSpecialControl) ---
  {
    id: "rhze-dfc",
    name: "RHZE DFC — Rifampicina 150 mg + Isoniazida 75 mg + Pirazinamida 400 mg + Etambutol 275 mg comprimido",
    activeIngredient: "Rifampicina + isoniazida + pirazinamida + etambutol",
    route: "Uso Oral",
    category: "antibioticos",
    defaultQuantity: "120 comprimidos (1 mês para 51–70 kg; ajustar por faixa de peso)",
    defaultPosology:
      "Fase intensiva da TB (2 meses), tomada única em jejum conforme peso: 20–35 kg = 2 comp; 36–50 kg = 3 comp; 51–70 kg = 4 comp; > 70 kg = 5 comp/dia.",
  },
  {
    id: "rh-dfc-150-75",
    name: "RH DFC — Rifampicina 150 mg + Isoniazida 75 mg comprimido",
    activeIngredient: "Rifampicina + isoniazida",
    route: "Uso Oral",
    category: "antibioticos",
    defaultQuantity: "120 comprimidos",
    defaultPosology:
      "Fase de manutenção da TB (4 meses), tomada única diária em jejum conforme peso: 20–35 kg = 2 comp; 36–50 kg = 3 comp; 51–70 kg = 4 comp; > 70 kg = 5 comp/dia.",
  },
  {
    id: "rh-dfc-300-150",
    name: "RH DFC — Rifampicina 300 mg + Isoniazida 150 mg cápsula / comprimido",
    activeIngredient: "Rifampicina + isoniazida",
    route: "Uso Oral",
    category: "antibioticos",
    defaultQuantity: "60 comprimidos",
    defaultPosology:
      "Fase de manutenção da TB (4 meses), tomada única diária em jejum: 51–70 kg = 2 comprimidos (600/300 mg) 1 vez ao dia.",
  },
  {
    id: "isoniazida-300mg-iltb",
    name: "Isoniazida 300 mg comprimido (Tratamento ILTB — Esquema 6H/9H)",
    activeIngredient: "Isoniazida",
    route: "Uso Oral",
    category: "antibioticos",
    defaultQuantity: "30 comprimidos",
    defaultPosology:
      "ILTB (esquema 6H/9H): tomar 1 comprimido (300 mg; 5 a 10 mg/kg/dia, máx 300 mg) via oral 1 vez ao dia por 180 a 270 doses (associar piridoxina 50 mg/dia se risco de neuropatia).",
  },
  {
    id: "rifapentina-150mg",
    name: "Rifapentina 150 mg comprimido revestido (Esquema 3HP ILTB)",
    activeIngredient: "Rifapentina",
    route: "Uso Oral",
    category: "antibioticos",
    defaultQuantity: "24 comprimidos",
    defaultPosology:
      "Esquema 3HP para ILTB (12 doses semanais por 3 meses): tomar 900 mg (6 comprimidos) + Isoniazida 900 mg via oral 1 vez por semana junto a alimento (adultos >= 50 kg).",
  },

  // --- 11.2 HIV / PrEP / PEP (Portaria 344/98 Lista C4 — SICLOM) ---
  {
    id: "tdf-3tc-300-300",
    name: "Tenofovir (TDF) 300 mg + Lamivudina (3TC) 300 mg comprimido DFC (Lista C4 / SICLOM)",
    activeIngredient: "Fumarato de tenofovir desoproxila + lamivudina",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "30 comprimidos",
    defaultPosology:
      "TARV / PEP HIV: tomar 1 comprimido (300/300 mg) via oral 1 vez ao dia, associado a Dolutegravir 50 mg (na PEP por 28 dias consecutivos; dispensação via SICLOM/UDM).",
    isSpecialControl: true,
  },
  {
    id: "dolutegravir-50mg",
    name: "Dolutegravir Sódico (DTG) 50 mg comprimido revestido (Lista C4 / SICLOM)",
    activeIngredient: "Dolutegravir sódico",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "30 comprimidos",
    defaultPosology:
      "TARV 1ª linha / PEP HIV: tomar 1 comprimido (50 mg) via oral 1 vez ao dia (dobrar para 50 mg 12/12h se co-administração com rifampicina; espaçar de cátions polivalentes).",
    isSpecialControl: true,
  },
  {
    id: "lamivudina-dolutegravir-300-50",
    name: "Lamivudina (3TC) 300 mg + Dolutegravir (DTG) 50 mg comprimido DFC (Dovato — Lista C4 / SICLOM)",
    activeIngredient: "Lamivudina + dolutegravir sódico",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "30 comprimidos",
    defaultPosology:
      "Terapia dupla HIV (conforme critérios PCDT MS — sem coinfecção HBV): tomar 1 comprimido (300/50 mg) via oral 1 vez ao dia.",
    isSpecialControl: true,
  },
  {
    id: "tdf-ftc-prep",
    name: "Tenofovir (TDF) 300 mg + Entricitabina (FTC) 200 mg comprimido (PrEP — Truvada — Lista C4 / SICLOM)",
    activeIngredient: "Fumarato de tenofovir desoproxila + entricitabina",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "30 comprimidos",
    defaultPosology:
      "PrEP diária: tomar 1 comprimido via oral 1 vez ao dia (ataque de 2 comp no 1º dia). PrEP sob demanda (2+1+1 para homens cis/HSH e pessoas trans sem uso de estradiol elegíveis — contraindicada em mulheres cis e portadores de Hepatite B crônica): 2 comp 2–24h antes, 1 comp 24h após e 1 comp 48h após.",
    isSpecialControl: true,
  },

  // --- 11.3 Hanseníase (PQT-U RDC 471/2021 + Estados Reacionais) ---
  {
    id: "pqt-u-adulto",
    name: "PQT-U Adulto (Cartela MS) — Rifampicina 600 mg + Clofazimina 300/50 mg + Dapsona 100 mg",
    activeIngredient: "Rifampicina + clofazimina + dapsona",
    route: "Uso Oral",
    category: "antibioticos",
    defaultQuantity: "1 cartela mensal (6 cartelas PB / 12 cartelas MB)",
    defaultPosology:
      "Dose mensal supervisionada: Rifampicina 600 mg + Clofazimina 300 mg + Dapsona 100 mg. Doses diárias autoadministradas (dias 2 a 28): Clofazimina 50 mg + Dapsona 100 mg VO 1x/dia.",
  },
  {
    id: "pqt-u-infantil",
    name: "PQT-U Infantil (Cartela MS 30–50 kg) — Rifampicina 450 mg + Clofazimina 150/50 mg + Dapsona 50 mg",
    activeIngredient: "Rifampicina + clofazimina + dapsona",
    route: "Uso Oral",
    category: "antibioticos",
    defaultQuantity: "1 cartela mensal (6 cartelas PB / 12 cartelas MB)",
    defaultPosology:
      "Dose mensal supervisionada: Rifampicina 450 mg + Clofazimina 150 mg + Dapsona 50 mg. Autoadministradas: Dapsona 50 mg diária + Clofazimina 50 mg em dias alternados (< 30 kg ajustar por peso).",
  },
  {
    id: "talidomida-100mg",
    name: "Talidomida 100 mg comprimido (Eritema Nodoso Hansênico — Lista C3)",
    activeIngredient: "Talidomida",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "30 comprimidos",
    defaultPosology:
      "Reação hansênica Tipo 2 (ENH): tomar 100 mg a 400 mg/dia VO à noite conforme gravidade com redução gradual (Lista C3 — Notificação C3 + Termo de Responsabilidade; PROIBIDA EM GESTANTES).",
    isSpecialControl: true,
  },
  {
    id: "pentoxifilina-400mg",
    name: "Pentoxifilina 400 mg comprimido liberação prolongada (Trental 400 mg)",
    activeIngredient: "Pentoxifilina",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "60 comprimidos",
    defaultPosology:
      "Tomar 1 comprimido (400 mg) via oral de 8 em 8 horas após as refeições (alternativa na reação hansênica Tipo 2 / ENH em mulheres em idade fértil ou contraindicação à talidomida).",
  },

  // --- 11.4 Leishmaniose Tegumentar e Visceral ---
  {
    id: "miltefosina-50mg",
    name: "Miltefosina 50 mg cápsula dura (Impavido — Lista C1 / Programa MS Leishmaniose)",
    activeIngredient: "Miltefosina",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "84 cápsulas (28 dias)",
    defaultPosology:
      "Leishmaniose tegumentar (>= 45 kg): tomar 1 cápsula (50 mg) via oral de 8 em 8 horas (150 mg/dia; 2,5 mg/kg/dia) com alimentos por 28 dias. Lista C1 (2 vias) + Termo de Responsabilidade em 3 vias; contracepção de 30 dias antes até 4 meses após o término.",
    isSpecialControl: true,
  },
  {
    id: "miltefosina-10mg",
    name: "Miltefosina 10 mg cápsula dura (Uso Pediátrico — Lista C1 / Programa MS Leishmaniose)",
    activeIngredient: "Miltefosina",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "84 cápsulas (28 dias)",
    defaultPosology:
      "Leishmaniose tegumentar pediátrica/baixo peso: administrar 2,5 mg/kg/dia via oral divididos em 2 a 3 tomadas com alimentos por 28 dias (máx 150 mg/dia). Lista C1 (2 vias) + Termo de Responsabilidade em 3 vias; contracepção de 30 dias antes até 4 meses após o término (se potencial reprodutivo).",
    isSpecialControl: true,
  },
  {
    id: "antimoniato-meglumina-glucantime",
    name: "Antimoniato de Meglumina 300 mg/mL (81 mg Sb+5/mL) ampola 5 mL EV/IM/Intralesional (Glucantime)",
    activeIngredient: "Antimoniato de meglumina",
    route: "Uso Intravenoso",
    category: "outros",
    defaultQuantity: "20 ampolas (5 mL cada)",
    defaultPosology:
      "Leishmaniose tegumentar localizada: 10 a 20 mg Sb+5/kg/dia (máx 3 ampolas/dia) EV lento/IM por 20 dias (ou infiltração intralesional conforme protocolo MS; monitorar ECG/QTc, enzimas hepáticas e amilase).",
  },
  {
    id: "anfotericina-b-lipossomal-50mg",
    name: "Anfotericina B Lipossomal 50 mg pó liofilizado frasco-ampola EV (AmBisome)",
    activeIngredient: "Anfotericina B lipossomal",
    route: "Uso Intravenoso",
    category: "outros",
    defaultQuantity: "10 frascos-ampola",
    defaultPosology:
      "Leishmaniose visceral (1ª escolha em gestantes, < 1 ano, > 50 anos, HIV, casos graves) ou mucosa refratária: 3 a 4 mg/kg/dia diluído exclusivamente em SG 5% EV em 1 a 2h por 5 a 7 dias.",
  },

  // --- 11.5 Herpes Simples e Herpes-Zóster ---
  {
    id: "aciclovir-800mg",
    name: "Aciclovir 800 mg comprimido (Zovirax 800 mg, Ezopen)",
    activeIngredient: "Aciclovir",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "35 comprimidos",
    defaultPosology:
      "Herpes-Zóster (iniciar idealmente < 72h do rash): tomar 1 comprimido (800 mg) via oral 5 vezes ao dia (a cada 4h, pulando a madrugada) por 7 dias com boa hidratação oral.",
  },
  {
    id: "valaciclovir-500mg",
    name: "Cloridrato de Valaciclovir 500 mg comprimido revestido (Valtrex 500 mg)",
    activeIngredient: "Cloridrato de valaciclovir",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "20 comprimidos",
    defaultPosology:
      "Herpes simples (primoinfecção): 1000 mg 12/12h por 7–10 dias; recorrência: 500 mg 12/12h por 3–5 dias; supressão: 500 mg 1x/dia. Herpes-Zóster: 1000 mg (2 comp) de 8/8h por 7 dias.",
  },
  {
    id: "valaciclovir-1000mg",
    name: "Cloridrato de Valaciclovir 1000 mg comprimido revestido (Valtrex 1000 mg)",
    activeIngredient: "Cloridrato de valaciclovir",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "21 comprimidos",
    defaultPosology:
      "Herpes-Zóster: tomar 1 comprimido (1000 mg) via oral de 8 em 8 horas durante 7 dias (ajustar na insuficiência renal ClCr < 50 mL/min).",
  },

  // --- 11.6 IST / Gonorreia (PCDT IST MS) ---
  {
    id: "ceftriaxona-500mg-im",
    name: "Ceftriaxona Sódica 500 mg pó liofilizado + diluente lidocaína 1% IM (Rocefin IM)",
    activeIngredient: "Ceftriaxona dissódica",
    route: "Uso Intramuscular",
    category: "antibioticos",
    defaultQuantity: "1 frasco-ampola (500 mg)",
    defaultPosology:
      "Corrimento uretral/cervicite gonocócica (PCDT IST MS): aplicar 500 mg IM profundo em dose única (associar Azitromicina 1000 mg VO dose única para cobertura de clamídia).",
  },
];
