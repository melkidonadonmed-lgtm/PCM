import type { UnifiedClinicalProtocol } from "../../types";

export const PROTOCOLS_EXTRAS_PART_5: UnifiedClinicalProtocol[] = [
  {
    id: "rinossinusite-bacteriana-aguda",
    name: "Rinossinusite Bacteriana Aguda (RSBA)",
    searchAliases: [
      "sinusite",
      "rinossinusite",
      "rsba",
      "amoxicilina",
      "clavulanato",
      "mometasona",
      "lavagem nasal",
      "epos",
    ],
    cid10: "J01.9",
    category: "Respiratória",
    firstLineSummary:
      "Prescrever antibiótico APENAS se critérios de RSBA (>= 10d, dupla piora ou início grave): Amoxicilina (ou Amoxicilina + Clavulanato se risco de resistência) + lavagem nasal abundante com SF 0,9% (+/- Mometasona nasal).",
    regimenBadge: "Antibiótico Criterioso • EPOS",
    pediatricRelevant: true,
    clinicalWarning:
      "A maioria (> 90%) das rinossinusites agudas é VIRAL. Prescrever antibiótico apenas se sintomas >= 10 dias sem melhora, dupla piora ou início grave (febre >= 39 °C + secreção purulenta >= 3–4 dias). Edema/eritema orbitário, edema frontal ou sinais meníngeos = emergência hospitalar.",
    reference: "ABORL-CCF / SBP / EPOS — Rinossinusite Aguda (2024).",
    guidelineYear: "2024",
    medications: [
      {
        id: "sf-lavagem-rsba",
        audience: "all",
        defaultSelected: true,
        lineTag: "Base • Lavagem nasal",
        name: "Cloreto de Sódio 0,9% para lavagem nasal",
        presentation: "Soro fisiológico 0,9% frasco 250–500 mL + seringa/lavador",
        route: "Nasal",
        quantity: "2 frascos (500 mL)",
        posology: "Lavagem nasal abundante em cada narina 3 a 4x ao dia durante todo o quadro",
        frequencyText: "3 a 4x ao dia",
        scheduleInterval: "6/6h",
        durationDays: 14,
        instructions:
          "Realizar lavagem nasal suave com soro fisiológico 0,9% morno/temperatura ambiente em cada narina 3 a 4 vezes ao dia para drenagem de secreções.",
      },
      {
        id: "amoxicilina-adulto-rsba",
        audience: "adult",
        defaultSelected: true,
        lineTag: "1ª linha VO • 7–10d",
        name: "Amoxicilina",
        presentation: "500 mg cápsula (ou 875 mg comprimido)",
        route: "Oral",
        quantity: "21 a 30 cápsulas",
        posology:
          "500 mg de 8/8h (ou 875 mg de 12/12h) por 7 a 10 dias (RSBA não complicada sem uso recente de ATB)",
        frequencyText: "de 8 em 8 horas por 7 a 10 dias",
        scheduleInterval: "8/8h",
        durationDays: 10,
        instructions:
          "Tomar 1 cápsula (500 mg) por via oral de 8 em 8 horas (ou 875 mg de 12/12h) por 7 a 10 dias completos. Retornar se não houver melhora após 48–72 horas.",
      },
      {
        id: "amoxi-clav-adulto-rsba",
        audience: "adult",
        defaultSelected: false,
        lineTag: "2ª linha / Risco resistência",
        name: "Amoxicilina + Clavulanato de Potássio",
        presentation: "875 mg + 125 mg comprimido revestido",
        route: "Oral",
        quantity: "14 a 20 comprimidos",
        posology:
          "875+125 mg de 12/12h por 7 a 10 dias (uso de ATB nos últimos 30d, falha clínica, quadro moderado-grave ou comorbidades)",
        frequencyText: "de 12 em 12 horas junto às refeições por 7 a 10 dias",
        scheduleInterval: "12/12h",
        durationDays: 10,
        instructions:
          "Tomar 1 comprimido (875+125 mg) por via oral de 12 em 12 horas no início das refeições durante 7 a 10 dias.",
      },
      {
        id: "mometasona-nasal-rsba",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Adjuvante • Corticoide nasal",
        name: "Furoato de Mometasona 50 mcg/dose spray nasal",
        presentation: "50 mcg/jato suspensão nasal (120 doses)",
        route: "Nasal",
        quantity: "1 frasco",
        posology:
          "2 jatos em cada narina 1 a 2x ao dia por 14 dias (reduz edema ostiomeatal, útil especialmente se rinite associada)",
        frequencyText: "1 a 2x ao dia por 14 dias",
        scheduleInterval: "12/12h",
        durationDays: 14,
        instructions:
          "Após lavagem nasal com SF 0,9%, aplicar 2 jatos em cada narina 1 a 2x/dia por 14 dias, direcionando o bico para a parede lateral nasal.",
      },
      {
        id: "amox-altas-doses-rsba-ped",
        audience: "pediatric",
        pediatricMedId: "amoxicilina-250-altas-doses",
        defaultSelected: true,
        lineTag: "1ª linha Ped • 90 mg/kg/dia",
        name: "Amoxicilina Susp 250 mg/5 mL (Altas Doses)",
        presentation: "50 mg/mL (250 mg/5 mL)",
        route: "Oral",
        quantity: "2 frascos",
        posology: "90 mg/kg/dia divididos em 3 tomadas de 8/8h por 10 dias (máx 1000 mg/dose)",
        frequencyText: "de 8 em 8 horas por 10 dias",
        scheduleInterval: "8/8h",
        durationDays: 10,
      },
      {
        id: "amoxi-clav-rsba-ped",
        audience: "pediatric",
        pediatricMedId: "amoxi-clav-400-altas-doses",
        defaultSelected: false,
        lineTag: "2ª linha Ped • 90 mg/kg/dia",
        name: "Amoxicilina + Clavulanato 400+57 mg/5 mL (Altas Doses)",
        presentation: "80 mg/mL base amox (400+57 mg/5 mL)",
        route: "Oral",
        quantity: "2 frascos",
        posology:
          "90 mg/kg/dia (base amoxicilina) divididos de 12/12h junto às refeições por 10 dias (máx 1000 mg/dose; falha de amoxicilina ou uso recente de ATB)",
        frequencyText: "de 12 em 12 horas junto às refeições por 10 dias",
        scheduleInterval: "12/12h",
        durationDays: 10,
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Mais de 90% das rinossinusites agudas são virais (resfriado comum); apenas 0,5% a 2% evoluem para infecção bacteriana secundária por obstrução do complexo ostiomeatal.",
          "Agentes bacterianos predominantes: Streptococcus pneumoniae, Haemophilus influenzae não tipável e Moraxella catarrhalis.",
          "Rinite alérgica, tabagismo, desvios septais e exposição a creche aumentam o risco de disfunção mucociliar e RSBA.",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Critérios Clínicos de RSBA",
        summary:
          "Suspeitar de etiologia bacteriana APENAS quando presente ao menos 1 dos 3 padrões:",
        bullets: [
          "Sintomas persistentes: obstrução nasal, rinorreia ou tosse diurna/noturna por >= 10 dias sem sinais de melhora.",
          "Dupla piora ('double sickening'): piora dos sintomas ou retorno da febre após melhora inicial ao redor do 5º–7º dia de uma IVAS.",
          "Início grave: febre alta (>= 39 °C) associada a secreção nasal purulenta ou dor facial intensa por >= 3 a 4 dias consecutivos desde o início.",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Diagnóstico é estritamente clínico; radiografia simples de seios da face NÃO é recomendada (baixa especificidade, não diferencia quadro viral de bacteriano).",
          "Tomografia computadorizada de seios paranasais com contraste é reservada exclusivamente para suspeita de complicações orbitárias/intracranianas, imunossupressão ou falha terapêutica recorrente.",
          "Secreção amarelada ou esverdeada isoladamente nos primeiros dias de IVAS NÃO indica infecção bacteriana.",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "Quadros virais ou pós-virais sem critérios de RSBA: lavagem nasal abundante com SF 0,9%, analgésicos/antitérmicos e corticoide nasal (Mometasona) — SEM antibiótico.",
          "RSBA confirmada clinicamente (adulto): Amoxicilina 500 mg 8/8h ou 875 mg 12/12h por 7–10 dias; usar Amoxicilina + Clavulanato 875+125 mg 12/12h se uso de ATB nos últimos 30 dias, quadro grave, idoso/comorbidades ou falha em 48–72h.",
          "RSBA em pediatria: Amoxicilina em altas doses (90 mg/kg/dia) ou Amoxicilina + Clavulanato se uso prévio de ATB, creche < 2 anos ou falha clínica.",
          "Reavaliar em 48–72 horas: ausência de melhora ou piora impõe troca de esquema e busca ativa por complicações.",
        ],
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Complicações",
        bullets: [
          "Edema ou eritema periorbitário/palpebral, proptose, dor à movimentação ocular, oftalmoplegia, diplopia ou redução da acuidade visual (celulite periorbitária ou orbitária).",
          "Edema mole em região frontal (tumor inchado de Pott — osteomielite frontal com abscesso subperiosteal).",
          "Cefaleia intensa progressiva, vômitos em jato, rigidez de nuca, fotofobia, convulsões ou alteração do sensório (complicação intracraniana / meningite / trombose de seio cavernoso).",
        ],
        callout: {
          tone: "danger",
          text: "Sinais orbitários, edema frontal ou sinais neurológicos/meníngeos configuram emergência médica: encaminhar imediatamente para hospitalização, TC com contraste, antibioticoterapia EV e avaliação ORL/oftalmológica.",
        },
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "EPOS 2020 / Atualizações 2024 — European Position Paper on Rhinosinusitis and Nasal Polyps.",
          "ABORL-CCF — Diretrizes Brasileiras de Rinossinusites.",
          "Sociedade Brasileira de Pediatria (SBP) — Rinossinusite Aguda na Infância (2024).",
        ],
      },
    ],
  },
  {
    id: "tdm-tag",
    name: "Transtorno Depressivo Maior (TDM) e Ansiedade Generalizada (TAG)",
    searchAliases: [
      "depressao",
      "tdm",
      "ansiedade",
      "tag",
      "sertralina",
      "escitalopram",
      "venlafaxina",
      "isrs",
      "antidepressivo",
      "saude mental",
    ],
    cid10: "F32.9",
    category: "Psiquiátrica",
    firstLineSummary:
      "ISRS em 1ª linha (Sertralina 50 mg ou Escitalopram 10 mg; Venlafaxina 75 mg como alternativa IRSN em TAG/dor crônica) + psicoterapia estruturada (TCC), com prescrição em Receita de Controle Especial (2 vias — Lista C1).",
    regimenBadge: "Controle Especial C1 • ABP / CANMAT",
    pediatricRelevant: false,
    clinicalWarning:
      "OBRIGATÓRIO avaliar risco de suicídio e rastrear Transtorno Bipolar (mania/hipomania prévia) ANTES de iniciar antidepressivo (risco de virada maníaca). Orientar latência de 2–4 semanas, possível ansiedade inicial e reavaliação precoce em 1–2 semanas (atenção especial em < 25 anos). Evitar benzodiazepínicos crônicos.",
    reference: "Associação Brasileira de Psiquiatria (ABP) / CANMAT 2024 / Ministério da Saúde.",
    guidelineYear: "2024",
    medications: [
      {
        id: "sertralina-50-tdm",
        audience: "adult",
        defaultSelected: true,
        lineTag: "1ª linha ISRS • Lista C1",
        name: "Cloridrato de Sertralina",
        presentation: "50 mg comprimido revestido",
        route: "Oral",
        quantity: "30 comprimidos",
        posology:
          "Iniciar 25 a 50 mg 1x ao dia pela manhã (titular gradualmente até 100–200 mg/dia conforme resposta e tolerância)",
        frequencyText: "1x ao dia pela manhã",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        isSpecialControl: true,
        instructions:
          "Tomar meio comprimido (25 mg) nos primeiros 4 a 7 dias e depois 1 comprimido (50 mg) por via oral 1x ao dia pela manhã, após o café. Efeito terapêutico pleno em 2 a 6 semanas; não interromper abruptamente. Uso contínuo (Receita Controle Especial 2 vias — Lista C1).",
      },
      {
        id: "escitalopram-10-tdm",
        audience: "adult",
        defaultSelected: false,
        lineTag: "1ª linha ISRS • Lista C1",
        name: "Oxalato de Escitalopram",
        presentation: "10 mg comprimido revestido",
        route: "Oral",
        quantity: "30 comprimidos",
        posology:
          "Iniciar 5 a 10 mg 1x ao dia (titular até 20 mg/dia; alta seletividade e baixo potencial de interações; máx 10 mg em idosos > 65 anos)",
        frequencyText: "1x ao dia pela manhã",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        isSpecialControl: true,
        instructions:
          "Tomar meio comprimido (5 mg) nos primeiros 4 a 7 dias e depois 1 comprimido (10 mg) por via oral uma vez ao dia pela manhã. Não suspender abruptamente. Uso contínuo (Receita Controle Especial 2 vias — Lista C1).",
      },
      {
        id: "venlafaxina-75-tdm",
        audience: "adult",
        defaultSelected: false,
        lineTag: "IRSN • TAG / Dor crônica • C1",
        name: "Cloridrato de Venlafaxina XR",
        presentation: "75 mg cápsula de liberação prolongada",
        route: "Oral",
        quantity: "30 cápsulas",
        posology:
          "Iniciar 37,5 a 75 mg 1x ao dia junto a alimentos (titular até 150–225 mg/dia; monitorar PA em doses >= 150 mg/dia)",
        frequencyText: "1x ao dia com alimentos",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        isSpecialControl: true,
        instructions:
          "Tomar 1 cápsula (75 mg) inteira por via oral uma vez ao dia junto ao café da manhã ou almoço. Não interromper abruptamente (risco de síndrome de descontinuação). Uso contínuo (Receita Controle Especial 2 vias — Lista C1).",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "TDM e TAG são transtornos multifatoriais envolvendo vulnerabilidade genética, disfunção de circuitos frontolímbicos/monoaminérgicos (serotonina, noradrenalina, dopamina), neuroplasticidade alterada e estressores psicossociais.",
          "Comorbidade entre TDM e TAG é extremamente elevada (> 50%), agravando incapacidade funcional e risco de cronificação.",
          "Causas orgânicas e substâncias (hipotireoidismo, anemia, deficiência de B12, uso de álcool/drogas, corticoides) devem ser sempre consideradas no diagnóstico diferencial.",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Critérios Diagnósticos e Rastreamento Obrigatório",
        bullets: [
          "TDM (DSM-5-TR): humor deprimido e/ou anedonia por >= 2 semanas, acompanhados de >= 5 sintomas (alteração de sono, apetite/peso, fadiga, lentificação/agitação psicomotora, culpa excessiva, baixa concentração, ideação de morte/suicídio).",
          "TAG: preocupação excessiva e difícil de controlar na maioria dos dias por >= 6 meses, acompanhada de inquietação, fadiga, dificuldade de concentração, irritabilidade, tensão muscular e insônia.",
          "OBRIGATÓRIO antes de prescrever: rastrear ideação/plano suicida e episódios prévios de mania/hipomania (Transtorno Bipolar) — antidepressivo em monoterapia no bipolar pode desencadear virada maníaca ou ciclagem rápida.",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Diagnóstico é clínico; escalas validadas auxiliam rastreamento e monitoramento de resposta (PHQ-9 para depressão; GAD-7 para ansiedade).",
          "Exames laboratoriais básicos para descartar causas clínicas mimetizadoras: TSH/T4 livre, hemograma, vitamina B12, glicemia e função hepática/renal conforme contexto.",
          "Em idosos ou cardiopatas com Escitalopram (> 10 mg) ou fatores de risco para QTc longo, considerar ECG basal; com Venlafaxina em doses mais altas, monitorar pressão arterial.",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "1ª linha farmacológica (CANMAT 2024 / ABP): ISRS (Sertralina 50–200 mg/dia ou Escitalopram 10–20 mg/dia) ou IRSN (Venlafaxina XR 75–225 mg/dia, útil em TAG e dor crônica associada) — iniciar em dose baixa por 4–7 dias para minimizar ansiedade/náuseas iniciais.",
          "Associar psicoterapia baseada em evidências (Terapia Cognitivo-Comportamental — TCC), atividade física regular, higiene do sono e redução de álcool/cafeína.",
          "Reavaliar em 1 a 2 semanas (segurança, tolerabilidade e ideação suicida) e após 4 a 8 semanas em dose terapêutica para ajuste ou troca; manter por >= 6–12 meses após remissão completa no 1º episódio (ou >= 2 anos se recorrente).",
          "Evitar prescrição crônica de benzodiazepínicos (risco de dependência, quedas e declínio cognitivo); sempre emitir Receita de Controle Especial em 2 vias (Portaria 344/98 — Lista C1).",
        ],
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Encaminhamento Urgente",
        bullets: [
          "Ideação suicida com plano estruturado, intenção ativa, tentativa recente ou falta de rede de apoio segura — encaminhamento imediato à emergência psiquiátrica / CAPS / SAMU 192 (CVV 188 como apoio complementar).",
          "Sintomas psicóticos (delírios, alucinações), agitação psicomotora grave, catatonia ou sinais de virada maníaca (euforia, diminuição da necessidade de sono, grandiosidade, impulsividade).",
          "Aumento de agitação, acatisia ou ideação suicida nas primeiras 2 semanas de tratamento, especialmente em adolescentes e adultos jovens (< 25 anos).",
        ],
        callout: {
          tone: "danger",
          text: "Risco agudo de suicídio, psicose ou suspeita de virada maníaca exige avaliação psiquiátrica de urgência imediata. Nunca liberar antidepressivo sem rastrear Transtorno Bipolar e sem agendar retorno precoce em 1 a 2 semanas.",
        },
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "CANMAT — Clinical Guidelines for the Management of Adults with Major Depressive Disorder (2023/2024 Update).",
          "Associação Brasileira de Psiquiatria (ABP) — Diretrizes Brasileiras para o Tratamento dos Transtornos Depressivos e de Ansiedade.",
          "Ministério da Saúde — Cadernos de Atenção Básica: Saúde Mental na Atenção Primária e Portaria SVS/MS nº 344/1998.",
        ],
      },
    ],
  },
];
