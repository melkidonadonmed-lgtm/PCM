import type { UnifiedClinicalProtocol } from "../../types";

export const PROTOCOLS_CARDIO_HEMA_ENDO: UnifiedClinicalProtocol[] = [
  {
    id: "anemia-ferropriva",
    name: "Anemia Ferropriva (Deficiência de Ferro)",
    searchAliases: [
      "anemia",
      "ferropriva",
      "ferropenia",
      "ferritina",
      "sulfato ferroso",
      "ferripolimaltose",
      "noripurum",
      "ferro quelato",
      "hepcidina",
      "carboximaltose",
    ],
    cid10: "D50.9",
    category: "Hematológica",
    firstLineSummary:
      "Adulto: Sulfato ferroso 40 mg de ferro elementar em dias alternados (melhor absorção pela fisiologia da hepcidina) por 3 a 6 meses após normalizar Hb. Pediatria: Sulfato ferroso gotas 3 a 5 mg Fe/kg/dia.",
    regimenBadge: "Reposição de Ferro",
    pediatricRelevant: true,
    clinicalWarning:
      "Sempre investigar a etiologia da ferropenia (sangramento GI oculto em homens e mulheres pós-menopausa, sangramento uterino anormal, doença celíaca). Espaçar >= 4h de Levotiroxina e cálcio. Manter reposição por 3 a 6 meses após normalização da Hb para restaurar estoques de ferritina.",
    reference:
      "ABHH / OMS / SBP — Diretrizes Brasileiras de Diagnóstico e Tratamento da Anemia Ferropriva.",
    guidelineYear: "2024",
    medications: [
      {
        id: "sulfato-ferroso-40-alternado",
        audience: "adult",
        defaultSelected: true,
        lineTag: "1ª linha • Dias alternados",
        name: "Sulfato Ferroso (40 mg de Ferro elementar)",
        presentation: "Comprimido (equivale a ~190–200 mg de sulfato ferroso heptaidratado)",
        route: "Oral",
        quantity: "45 comprimidos",
        posology:
          "1 comprimido (40 mg de ferro elementar) em dias alternados em jejum ou com suco cítrico — esquema em dias alternados reduz pico de hepcidina, aumenta a fração absorvida e minimiza efeitos gastrointestinais",
        frequencyText: "em dias alternados pela manhã, em jejum",
        scheduleInterval: "Uso Contínuo",
        durationDays: 90,
        instructions:
          "Tomar 1 comprimido (40 mg de ferro elementar) por via oral em dias alternados (dia sim, dia não), preferencialmente em jejum com água ou suco cítrico (vitamina C). Espaçar no mínimo 4 horas de levotiroxina, cálcio, antiácidos, leite, café ou chá. Manter por 3 a 6 meses após normalização da hemoglobina para repor a ferritina.",
      },
      {
        id: "ferripolimaltose-100",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Alternativa • Melhor tolerância GI",
        name: "Ferripolimaltose (Hidróxido de Ferro III Polimaltosado)",
        presentation: "100 mg de ferro elementar comprimido mastigável",
        route: "Oral",
        quantity: "30 comprimidos",
        posology:
          "100 mg (1 comprimido) 1x ao dia durante ou logo após refeição (alternativa se intolerância gástrica ao sulfato ferroso)",
        frequencyText: "1x ao dia junto à refeição",
        scheduleInterval: "24/24h",
        durationDays: 90,
        instructions:
          "Tomar ou mastigar 1 comprimido (100 mg de ferro elementar) por via oral uma vez ao dia, durante ou imediatamente após uma refeição. Espaçar >= 4h de levotiroxina e suplementos de cálcio.",
      },
      {
        id: "ferro-quelato-30",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Alternativa • Ferro quelato",
        name: "Ferro Quelato (Bisglicinato Ferroso)",
        presentation: "30 mg de ferro elementar comprimido",
        route: "Oral",
        quantity: "60 comprimidos",
        posology:
          "30 mg de ferro elementar 1x ao dia ou em dias alternados (opção bem tolerada com menor interação alimentar)",
        frequencyText: "1x ao dia (ou em dias alternados)",
        scheduleInterval: "24/24h",
        durationDays: 90,
        instructions:
          "Tomar 1 comprimido (30 mg de ferro elementar) por via oral uma vez ao dia ou em dias alternados, conforme orientação médica. Espaçar >= 4h de levotiroxina e sais de cálcio.",
      },
      {
        id: "ferro-ev-sacarato-carboximaltose",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Via EV • Intolerância/Má absorção",
        name: "Sacarato de Hidróxido Férrico EV (ou Carboximaltose Férrica EV)",
        presentation: "Sacarato 100 mg/5 mL ampola EV (ou Carboximaltose 500 mg/10 mL)",
        route: "Intravenosa",
        quantity: "Conforme déficit calculado (Fórmula de Ganzoni)",
        posology:
          "Sacarato EV: 100 a 200 mg diluídos em 100–250 mL SF 0,9% EV lento em 30–60 min, 1 a 3x/semana (ou Carboximaltose 500–1000 mg EV em dose única/semanal em ambiente monitorado)",
        frequencyText: "em infusão venosa assistida conforme cálculo do déficit total",
        scheduleInterval: "Uso Contínuo",
        instructions:
          "Administrar exclusivamente por via intravenosa em ambiente ambulatorial ou hospitalar com suporte para manejo de reações de hipersensibilidade. Indicado em intolerância grave ao ferro oral, má absorção (doença celíaca, cirurgia bariátrica, DII ativa), DRC ou necessidade de reposição rápida.",
      },
      {
        id: "sulfato-ferroso-ped",
        audience: "pediatric",
        pediatricMedId: "sulfato-ferroso-tratamento",
        defaultSelected: true,
        lineTag: "1ª linha • Pediatria",
        name: "Sulfato Ferroso Gotas (Tratamento de Anemia)",
        presentation: "25 mg Fe elementar/mL (1 gota = 1,25 mg Fe)",
        route: "Oral",
        quantity: "2 frascos (30 mL)",
        posology:
          "3 a 5 mg de ferro elementar/kg/dia (máx 60 mg/dia) por 3 a 6 meses, longe do leite e com suco cítrico",
        frequencyText: "1x ou 2x ao dia em jejum com suco cítrico",
        scheduleInterval: "24/24h",
        durationDays: 90,
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Causa mais comum de anemia no mundo; ocorre por balanço negativo de ferro levando à depleção progressiva de estoques (ferritina), eritropoese ferro-deficiente e anemia microcítica hipocrômica.",
          "A hepcidina (hormônio hepático) bloqueia a ferroportina intestinal após uma dose oral de ferro e permanece elevada por cerca de 24 a 48 horas; por isso, doses em dias alternados elevam a absorção fracionada e reduzem efeitos colaterais.",
          "Principais etiologias: sangramento uterino anormal (mulheres em idade fértil), perdas gastrointestinais ocultas (neoplasia colorretal, úlcera péptica, angiodisplasia, uso de AINEs — investigação obrigatória em homens e pós-menopausa), má absorção (doença celíaca, gastrite por H. pylori, cirurgia bariátrica) e demanda aumentada (lactentes, gestantes).",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Síndrome anêmica: fadiga, astenia, dispneia aos esforços, palpitações, tontura, cefaleia e palidez cutaneomucosa.",
          "Sinais específicos de ferropenia: glossite atrófica, queilite angular, unhas quebradiças ou coiloníquia, queda capilar, síndrome das pernas inquietas e pica/pagofagia (desejo de mastigar gelo, terra ou amido).",
          "Em crianças: irritabilidade, hiporexia e atraso no desenvolvimento neuropsicomotor e rendimento escolar.",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Hemograma: anemia (Hb < 13 g/dL homens; < 12 g/dL mulheres; < 11 g/dL gestantes/crianças 6m–5a), microcitose (VCM baixo), hipocromia (HCM baixo), RDW elevado (anisocitose) e eventual trombocitose reacional.",
          "Cinética do ferro: ferritina sérica < 30 ng/mL tem altíssima especificidade para ferropenia (< 100 ng/mL se houver doença inflamatória crônica, IC ou DRC associada com saturação de transferrina < 20%).",
          "Investigação etiológica obrigatória: pesquisa de sangue oculto, EDA e colonoscopia em homens adultos e mulheres pós-menopausa (ou pré-menopausa sem causa ginecológica clara); sorologia para doença celíaca (anti-transglutaminase IgA + IgA total) e pesquisa de H. pylori se refratária.",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "1ª linha adulto: Sulfato ferroso 40 a 60 mg de ferro elementar em dias alternados (ou 1x/dia se boa tolerância), em jejum ou associado a vitamina C; orientar que fezes enegrecidas são esperadas e benignas.",
          "Alternativas orais em intolerância GI: Ferripolimaltose 100 mg junto às refeições ou Ferro quelato (bisglicinato) 30 mg.",
          "Ferro intravenoso (Sacarato férrico ou Carboximaltose férrica): reservado para intolerância/refratariedade oral, cirurgia bariátrica, DII ativa, DRC, 2º–3º trimestre de gestação com anemia grave ou perda sanguínea contínua.",
          "Acompanhamento: reticulocitose em 7–10 dias e elevação de Hb >= 1 a 2 g/dL em 3–4 semanas; continuar tratamento por 3 a 6 meses após normalizar Hb (alvo de ferritina > 50–100 ng/mL). Espaçar >= 4h de Levotiroxina e cálcio.",
        ],
        callout: {
          tone: "warning",
          text: "Anemia ferropriva é sinal clínico, não diagnóstico final: nunca tratar empiricamente homens adultos ou mulheres na pós-menopausa sem investigar sangramento gastrointestinal oculto.",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Internação",
        bullets: [
          "Instabilidade hemodinâmica, síncope, dor torácica anginosa, dispneia em repouso ou insuficiência cardíaca de alto débito.",
          "Anemia grave (Hb < 7 g/dL ou < 8 g/dL em coronariopatas sintomáticos) com indicação de avaliação para hemotransfusão restritiva.",
          "Hemorragia digestiva ativa (hematêmese, melena, enterorragia) ou sangramento uterino volumoso com repercussão clínica.",
          "Falha na resposta hematológica em 4 semanas apesar de adesão (suspeitar má absorção, perda ativa contínua ou diagnóstico diferencial como talassemia).",
        ],
        callout: {
          tone: "danger",
          text: "Hb < 7 g/dL sintomática, isquemia miocárdica ou sangramento ativo exigem avaliação hospitalar de emergência imediata.",
        },
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "Associação Brasileira de Hematologia, Hemoterapia e Terapia Celular (ABHH) — Diretrizes Brasileiras de Diagnóstico e Tratamento da Anemia Ferropriva (2024).",
          "Organização Mundial da Saúde (OMS) — Guideline on Haemoglobin Cutoffs to Define Anaemia and Iron Deficiency (2024).",
          "Sociedade Brasileira de Pediatria (SBP) — Consenso sobre Anemia Ferropriva: Profilaxia e Tratamento (2024).",
        ],
      },
    ],
  },

  {
    id: "dor-toracica-sca",
    name: "Dor Torácica — Protocolo de Síndrome Coronariana Aguda (SCA)",
    searchAliases: [
      "dor toracica",
      "sca",
      "infarto",
      "iam",
      "angina",
      "heart",
      "troponina",
      "ecg",
      "aas",
      "clopidogrel",
      "ticagrelor",
      "isordil",
      "enoxaparina",
    ],
    cid10: "R07.4",
    category: "Cardiovascular",
    firstLineSummary:
      "ECG de 12 derivações em < 10 min + troponina ultrassensível seriada + escore HEART. Conduta inicial em SCA: AAS 200–300 mg mastigado + antiagregação dupla (Clopidogrel ou Ticagrelor) + estatina alta potência + anticoagulação e nitrato SL se dor sem contraindicações.",
    regimenBadge: "Emergência Cardiovascular",
    pediatricRelevant: false,
    clinicalWarning:
      "ECG 12 derivações em < 10 min e troponina ultrassensível seriada (escore HEART). Descartar as 5 causas potencialmente fatais (SCA, Dissecção Aórtica, TEP, Pneumotórax Hipertensivo, Tamponamento). O2 apenas se SpO2 < 90%. CONTRAINDICAÇÃO ABSOLUTA de Nitrato se PAS < 90 mmHg, IAM de VD ou uso de inibidor PDE-5 (sildenafila/tadalafila) nas últimas 24–48h.",
    reference:
      "SBC — Diretriz Brasileira de Dor Torácica e Síndromes Coronarianas Agudas (2024/2025).",
    guidelineYear: "2025",
    medications: [
      {
        id: "aas-sca-ataque",
        audience: "adult",
        defaultSelected: true,
        lineTag: "1ª linha SCA • Ataque",
        name: "Ácido Acetilsalicílico (AAS)",
        presentation: "100 mg comprimido (sem revestimento entérico)",
        route: "Oral",
        quantity: "3 comprimidos (ataque) + manutenção 100 mg/dia",
        posology:
          "200 a 300 mg (2 a 3 comprimidos de 100 mg) mastigados em dose de ataque imediata na suspeita de SCA (excluindo alergia grave ou dissecção aórtica)",
        frequencyText: "dose de ataque imediata (mastigar); manutenção 100 mg/dia",
        scheduleInterval: "Dose Única",
        instructions:
          "Mastigar e engolir 2 a 3 comprimidos (200 a 300 mg) por via oral imediatamente na suspeita de Síndrome Coronariana Aguda, após descartar dissecção aórtica ou sangramento ativo grave. Manutenção subsequente: 100 mg/dia.",
      },
      {
        id: "clopidogrel-sca-ataque",
        audience: "adult",
        defaultSelected: false,
        lineTag: "2º antiplaquetário • Ataque",
        name: "Bissulfato de Clopidogrel",
        presentation: "75 mg comprimido",
        route: "Oral",
        quantity: "4 comprimidos (ataque 300 mg)",
        posology:
          "300 mg (4 comprimidos) VO ataque (600 mg se ICP primária programada; 75 mg se >= 75 anos submetido a trombólise); manutenção 75 mg/dia",
        frequencyText: "dose de ataque VO conforme estratégia de reperfusão",
        scheduleInterval: "Dose Única",
        instructions:
          "Administrar 300 mg (4 comprimidos de 75 mg) por via oral como dose de ataque de dupla antiagregação plaquetária (não combinar com Ticagrelor). Ajustar ataque para 75 mg em pacientes >= 75 anos candidatos a fibrinolítico.",
      },
      {
        id: "ticagrelor-sca-ataque",
        audience: "adult",
        defaultSelected: false,
        lineTag: "2º antiplaquetário • Potente",
        name: "Ticagrelor",
        presentation: "90 mg comprimido",
        route: "Oral",
        quantity: "2 comprimidos (ataque 180 mg)",
        posology:
          "180 mg (2 comprimidos) VO em dose de ataque, seguido de 90 mg de 12/12h (alternativa preferencial ao Clopidogrel em SCA sem fibrinolítico)",
        frequencyText: "dose de ataque 180 mg VO (manutenção 90 mg 12/12h)",
        scheduleInterval: "Dose Única",
        instructions:
          "Administrar 2 comprimidos (180 mg) por via oral em dose de ataque (não associar com Clopidogrel; contraindicado em associação com trombolítico ou histórico de hemorragia intracraniana).",
      },
      {
        id: "dinitrato-isossorbida-sl",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Alívio isquêmico • SL",
        name: "Dinitrato de Isossorbida",
        presentation: "5 mg comprimido sublingual",
        route: "Sublingual",
        quantity: "3 comprimidos",
        posology:
          "5 mg sublingual a cada 5 minutos, até 3 doses, se dor anginosa persistente (CHECAR CONTRAINDICAÇÕES ANTES)",
        frequencyText: "a cada 5 minutos até 3 doses se dor torácica sem CI",
        scheduleInterval: "S.O.S",
        instructions:
          "Colocar 1 comprimido (5 mg) sob a língua em caso de dor anginosa, podendo repetir a cada 5 minutos até no máximo 3 doses. CONTRAINDICADO se PAS < 90 mmHg, suspeita de IAM de ventrículo direito ou uso de inibidor de PDE-5 (sildenafila < 24h ou tadalafila < 48h).",
      },
      {
        id: "atorvastatina-80-sca",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Estatina alta intensidade",
        name: "Atorvastatina Cálcica",
        presentation: "80 mg comprimido",
        route: "Oral",
        quantity: "30 comprimidos",
        posology:
          "80 mg VO 1x ao dia precocemente na SCA (estabilização de placa independente do LDL basal)",
        frequencyText: "1x ao dia",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (80 mg) por via oral uma vez ao dia desde a fase aguda da Síndrome Coronariana Aguda, salvo contraindicação formal.",
      },
      {
        id: "enoxaparina-sca",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Anticoagulação • SC",
        name: "Enoxaparina Sódica",
        presentation: "Seringa preenchida 40 mg / 60 mg / 80 mg SC",
        route: "Subcutânea",
        quantity: "Conforme internação e peso corporal",
        posology:
          "1 mg/kg SC de 12/12h (se >= 75 anos em trombólise: 0,75 mg/kg 12/12h sem bolus EV; se ClCr < 30 mL/min: 1 mg/kg 1x/dia ou preferir HNF)",
        frequencyText: "de 12 em 12 horas por via subcutânea (ajustar se idoso ou ClCr < 30)",
        scheduleInterval: "12/12h",
        instructions:
          "Administrar 1 mg/kg por via subcutânea profunda a cada 12 horas em ambiente hospitalar na SCA confirmada ou de alto risco. Reduzir para 1 mg/kg 1x/dia se clearance de creatinina 15–30 mL/min e evitar se ClCr < 15 mL/min.",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "A Síndrome Coronariana Aguda (SCA) decorre classicamente da ruptura ou erosão de placa aterosclerótica coronariana com trombose intraluminal aguda, subdividida em IAM com supra de ST (IAMCSST), IAM sem supra de ST (IAMSSST) e Angina Instável.",
          "Na avaliação inicial da dor torácica aguda na emergência, é obrigatório descartar sistematicamente as 5 causas potencialmente fatais: SCA, Dissecção Aguda de Aorta, Tromboembolismo Pulmonar (TEP), Pneumotórax Hipertensivo e Tamponamento Cardíaco (além de ruptura esofágica/Boerhaave).",
          "Causas não isquêmicas frequentes (após exclusão de gravidade): dor musculoesquelética/costocondrite, DRGE/espasmo esofágico, pericardite, pneumonia e crises de ansiedade.",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Dor anginosa típica: desconforto retroesternal em aperto/peso/queimação, irradiado para MSE, ombros, mandíbula ou epigástrio, desencadeado por esforço ou estresse e com duração > 20 minutos na SCA, frequentemente acompanhado de sudorese fria, náuseas ou dispneia.",
          "Equivalentes isquêmicos (comuns em idosos, mulheres e diabéticos): dispneia súbita, fadiga extrema, síncope, confusão mental ou dor epigástrica isolada.",
          "Sinais sugestivos de outros diagnósticos fatais: dor lancinante súbita irradiada para dorso com diferença de PA > 20 mmHg entre MMSS (Dissecção Aórtica); dispneia súbita + dor pleurítica + taquicardia/hipoxemia (TEP); MV abolido + turgência jugular + hipotensão (Pneumotórax Hipertensivo); tríade de Beck (Tamponamento).",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        summary: "Protocolo tempo-dependente obrigatório na sala de emergência:",
        bullets: [
          "ECG de 12 derivações realizado e interpretado em < 10 minutos da chegada (fazer V3R, V4R, V7–V9 se suspeita de IAM de VD ou parede posterior); repetir a cada 15–30 min se dor persistente com ECG inicial normal.",
          "Troponina ultrassensível (hs-cTn) na admissão (0h) e seriada (protocolo 0h/1h ou 0h/2h–3h) para regra de inclusão/exclusão de IAMSSST.",
          "Aplicar Escore HEART (História, ECG, Idade, Fatores de Risco, Troponina): 0–3 baixo risco (alta segura após protocolo), 4–6 risco moderado (observação/estratificação), 7–10 alto risco (estratégia invasiva precoce).",
          "Exames complementares direcionados: radiografia de tórax no leito, hemograma, creatinina/eletrólitos, glicemia, coagulograma, perfil lipídico; D-dímero/AngioTC de tórax conforme suspeita de TEP ou dissecção aórtica.",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "Monitorização multiparamétrica (ECG contínuo, PA não invasiva, oximetria), acesso venoso periférico e desfibrilador à beira-leito. Oxigênio suplementar APENAS se SpO2 < 90% ou desconforto respiratório (hiperóxia piora lesão miocárdica).",
          "Terapia anti-isquêmica e antitrombótica na SCA: AAS 200–300 mg mastigado + 2º antiplaquetário (Clopidogrel ou Ticagrelor conforme estratégia) + Enoxaparina SC (ou HNF) + Atorvastatina 80 mg.",
          "Nitrato sublingual (Dinitrato de Isossorbida 5 mg SL a cada 5 min até 3 doses) para alívio da dor — NUNCA administrar se PAS < 90 mmHg, bradicardia/taquicardia extrema, IAM de VD ou uso de inibidor PDE-5 (sildenafila < 24h / tadalafila < 48h). Morfina apenas em dor refratária aos nitratos.",
          "IAM com supra de ST (IAMCSST): reperfusão imediata — Angioplastia Primária (meta porta-balão <= 90 min ou <= 120 min se transferência) ou Fibrinólise (meta porta-agulha <= 30 min se ICP indisponível em <= 120 min).",
        ],
        callout: {
          tone: "danger",
          text: "CONTRAINDICAÇÃO ABSOLUTA de Nitrato (SL ou EV): PAS < 90 mmHg, suspeita de IAM de ventrículo direito ou uso de inibidores de PDE-5 (sildenafila nas últimas 24h ou tadalafila nas últimas 48h) — risco de choque refratário fatal.",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Internação",
        bullets: [
          "Supradesnivelamento do segmento ST, BRE novo ou equivalente de oclusão coronariana aguda (acionar hemodinâmica/SAMU imediato).",
          "Instabilidade hemodinâmica (choque cardiogênico, PAS < 90 mmHg), edema agudo de pulmão (Killip III–IV) ou arritmias ventriculares/BAV avançado.",
          "Dor refratária, troponina positiva ou ascendente, ou escore HEART >= 4 (internação em unidade coronariana/observação monitorada).",
          "Suspeita de qualquer uma das outras causas letais (Dissecção Aórtica, TEP maciço, Pneumotórax Hipertensivo, Tamponamento Cardíaco).",
        ],
        callout: {
          tone: "warning",
          text: "Em UBS/consultório sem recurso hospitalar: realizar ECG se disponível, administrar AAS mastigado (após excluir dissecção aórtica) e acionar SAMU 192 em caráter de emergência imediata.",
        },
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "Sociedade Brasileira de Cardiologia (SBC) — Diretriz Brasileira de Dor Torácica e Síndromes Coronarianas Agudas (2024/2025).",
          "ESC Guidelines for the Management of Acute Coronary Syndromes (2023/2024).",
          "AHA/ACC Guideline for the Evaluation and Diagnosis of Chest Pain e Escore HEART.",
        ],
      },
    ],
  },

  {
    id: "hipotireoidismo",
    name: "Hipotireoidismo",
    searchAliases: [
      "hipotireoidismo",
      "tireoide",
      "levotiroxina",
      "puran",
      "euthyrox",
      "tsh",
      "t4 livre",
      "hashimoto",
      "subclinico",
      "gestacao tireoide",
    ],
    cid10: "E03.9",
    category: "Endocrinológica",
    firstLineSummary:
      "Reposição hormonal com Levotiroxina sódica em jejum (1,6 mcg/kg/dia em adultos jovens saudáveis; iniciar 25 mcg/dia em idosos > 60 anos ou coronariopatas), com reavaliação de TSH em 6 a 8 semanas.",
    regimenBadge: "Reposição Hormonal • Contínuo",
    pediatricRelevant: false,
    clinicalWarning:
      "Tomar em jejum 30–60 min antes do café (ou 3–4h após o jantar), espaçando >= 4h de ferro, cálcio e IBP. GESTAÇÃO: aumentar a dose em 25–30% assim que confirmar gravidez e monitorar TSH a cada 4 semanas. Em idosos > 60 anos ou cardiopatas, iniciar com dose baixa (25 mcg/dia).",
    reference:
      "SBEM (Sociedade Brasileira de Endocrinologia e Metabologia) / ATA — Diretrizes Clínicas de Hipotireoidismo.",
    guidelineYear: "2024",
    medications: [
      {
        id: "levotiroxina-50",
        audience: "adult",
        defaultSelected: true,
        lineTag: "1ª linha • Adulto saudável",
        name: "Levotiroxina Sódica",
        presentation: "50 mcg comprimido",
        route: "Oral",
        quantity: "30 comprimidos",
        posology:
          "Dose plena habitual de 1,6 mcg/kg/dia em adultos jovens saudáveis (ajustar apresentação para 50, 75, 88 ou 100 mcg/dia conforme peso e TSH em 6–8 semanas)",
        frequencyText: "1x ao dia em jejum, 30 a 60 minutos antes do café da manhã",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (50 mcg — ou dose individualizada de 1,6 mcg/kg/dia) por via oral uma vez ao dia, em jejum, apenas com água, 30 a 60 minutos antes do café da manhã (alternativa: à noite, 3 a 4 horas após o jantar). Espaçar no mínimo 4 horas de ferro, cálcio, antiácidos e inibidores de bomba de prótons (omeprazol/pantoprazol). Manter a mesma marca comercial e dosar TSH em 6–8 semanas.",
      },
      {
        id: "levotiroxina-25",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Início baixo • Idoso > 60a / DAC",
        name: "Levotiroxina Sódica (Início Baixo)",
        presentation: "25 mcg comprimido",
        route: "Oral",
        quantity: "30 comprimidos",
        posology:
          "25 mcg 1x ao dia em jejum para idosos > 60 anos, cardiopatas/coronariopatas ou hipotireoidismo grave prolongado — titular gradualmente 12,5–25 mcg a cada 6–8 semanas",
        frequencyText: "1x ao dia em jejum (titulação lenta em idosos/coronariopatas)",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (25 mcg) por via oral em jejum, 30 a 60 minutos antes do café da manhã. Início conservador obrigatório em pacientes > 60 anos ou com doença arterial coronariana para evitar precipitação de angina ou arritmias; reavaliar TSH e sintomas em 6 a 8 semanas.",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Deficiência na produção ou ação periférica dos hormônios tireoidianos (T4 e T3), reduzindo a taxa metabólica basal em múltiplos órgãos.",
          "Causa mais frequente em áreas suficientes em iodo: Tireoidite Crônica Autoimune (Tireoidite de Hashimoto), caracterizada por positividade de anti-TPO e infiltração linfocítica tireoidiana.",
          "Outras causas relevantes: pós-tireoidectomia, pós-radioiodoterapia, iatrogênico por fármacos (amiodarona, lítio, imunoterápicos/inibidores de checkpoint), tireoidites subagudas/pós-parto e hipotireoidismo central (hipofisário/hipotalâmico).",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Fadiga progressiva, sonolência, intolerância ao frio, ganho ponderal discreto (predomínio de retenção hídrica), constipação intestinal, pele seca/áspera, queda de cabelo e madarose.",
          "Alterações neuropsiquiátricas e reprodutivas: lentificação cognitiva, humor depressivo, mialgia/câimbras, menorragia ou ciclos irregulares, infertilidade e hiperprolactinemia secundária.",
          "Exame físico: bradicardia, hipertensão diastólica leve, edema periorbitário/mixedema não depressível, voz rouca e fase de relaxamento lento dos reflexos tendinosos profundos.",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Hipotireoidismo primário manifesto: TSH elevado associado a T4 livre reduzido (confirmar antes de iniciar terapia crônica, salvo quadro franco ou gestação).",
          "Hipotireoidismo subclínico: TSH elevado com T4 livre normal — repetir TSH + T4 livre em 2 a 3 meses para excluir elevação transitória, solicitando anti-TPO para estratificar risco de progressão.",
          "Hipotireoidismo central (suspeita em doença hipofisária): T4 livre baixo com TSH baixo, normal ou discretamente elevado — monitorar pelo T4 livre, nunca apenas pelo TSH.",
          "Alterações laboratoriais associadas: dislipidemia (LDL elevado), hiponatremia dilucional, elevação de CPK e anemia normocítica ou macrocítica.",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "Adultos jovens saudáveis com hipotireoidismo manifesto: Levotiroxina 1,6 mcg/kg/dia em dose única diária; em idosos > 60 anos ou coronariopatas, iniciar com 25 mcg/dia (ou 12,5 mcg/dia se DAC instável) e titular a cada 6–8 semanas.",
          "Administração rigorosa: jejum de 30–60 min antes do café (ou 3–4h após o jantar), longe >= 4 horas de ferro, cálcio, antiácidos e IBPs; evitar troca frequente de fabricante.",
          "Critérios de tratamento do hipotireoidismo subclínico (SBEM/ATA): TSH >= 10 mUI/L, gestação ou desejo gestacional imediato, ou TSH entre 4,5 e 9,9 mUI/L em pacientes < 65–70 anos com anti-TPO positivo e sintomas claros ou alto risco cardiovascular.",
          "Gestação: assim que confirmada gravidez em usuária de levotiroxina, aumentar imediatamente a dose em 25–30% (ex.: adicionar 2 comprimidos extras por semana) e dosar TSH a cada 4 semanas na primeira metade da gestação.",
        ],
        callout: {
          tone: "warning",
          text: "Gestantes em uso de Levotiroxina devem aumentar a dose em 25–30% imediatamente ao confirmar a gravidez e monitorar TSH a cada 4 semanas para proteger o neurodesenvolvimento fetal.",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Internação",
        bullets: [
          "Coma mixedematoso (emergência endócrina com alta mortalidade): rebaixamento do nível de consciência, hipotermia, hipoventilação/hipercapnia, bradicardia grave, hipotensão e hiponatremia — requer UTI, Levotiroxina EV e Hidrocortisona EV empírica.",
          "Precipitação de angina, IAM ou insuficiência cardíaca descompensada após início ou aumento rápido de levotiroxina em coronariopata.",
          "Suspeita de insuficiência adrenal concomitante (hipopituitarismo ou síndrome poliglandular): iniciar corticoide ANTES da levotiroxina para evitar crise adrenal aguda.",
        ],
        callout: {
          tone: "danger",
          text: "Suspeita de coma mixedematoso exige internação imediata em UTI, suporte ventilatório e Hidrocortisona EV antes/junto da reposição tireoidiana.",
        },
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "Sociedade Brasileira de Endocrinologia e Metabologia (SBEM) — Consenso Brasileiro para Diagnóstico e Tratamento do Hipotireoidismo (2024).",
          "American Thyroid Association (ATA) — Guidelines for the Treatment of Hypothyroidism e Management of Thyroid Disease During Pregnancy.",
          "Ministério da Saúde — Protocolo Clínico e Diretrizes Terapêuticas (PCDT) do Hipotireoidismo.",
        ],
      },
    ],
  },
];
