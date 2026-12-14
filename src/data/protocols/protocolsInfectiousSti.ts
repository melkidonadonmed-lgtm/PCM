import type { UnifiedClinicalProtocol } from "../../types";

export const PROTOCOLS_INFECTIOUS_STI: UnifiedClinicalProtocol[] = [
  {
    id: "cancro-mole-duro",
    name: "Cancro Mole (Cancroide) e Cancro Duro (Úlceras Genitais)",
    searchAliases: [
      "cancro mole",
      "cancroide",
      "cancro duro",
      "ulcera genital",
      "haemophilus ducreyi",
      "treponema pallidum",
      "sifilis primaria",
      "ist",
      "abordagem sindromica",
    ],
    cid10: "A57",
    category: "Infectológica",
    firstLineSummary:
      "Cancro Mole (H. ducreyi): Azitromicina 1000 mg VO dose única (ou Ceftriaxona 250 mg IM dose única). Na abordagem sindrômica sem diagnóstico laboratorial imediato, associar Penicilina G Benzatina 2.400.000 UI IM dose única para cobertura de Cancro Duro (Sífilis Primária).",
    regimenBadge: "Antimicrobiano • PCDT-IST",
    pediatricRelevant: false,
    clinicalWarning:
      "Na ausência de diagnóstico etiológico imediato, adotar abordagem sindrômica combinada (Cancro Mole + Cancro Duro). Ciprofloxacino é CONTRAINDICADO em gestantes e lactantes. Ofertar testagem para HIV, Sífilis, Hepatite B e Hepatite C e tratar parcerias sexuais.",
    reference:
      "Ministério da Saúde — Protocolo Clínico e Diretrizes Terapêuticas para Atenção Integral às Pessoas com IST (PCDT-IST, 2022/2024).",
    guidelineYear: "2024",
    medications: [
      {
        id: "azitromicina-1000-cancro",
        audience: "adult",
        defaultSelected: true,
        lineTag: "Cancro Mole • 1ª linha VO",
        name: "Azitromicina",
        presentation: "500 mg comprimido",
        route: "Oral",
        quantity: "2 comprimidos",
        posology: "1000 mg (2 comprimidos de 500 mg) VO em dose única",
        frequencyText: "dose única",
        scheduleInterval: "Dose Única",
        durationDays: 1,
        instructions:
          "Tomar 2 comprimidos (1000 mg) por via oral em dose única, preferencialmente sob supervisão na unidade de saúde. Opção segura em gestantes.",
      },
      {
        id: "ceftriaxona-500-im-cancro",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Cancro Mole • Alternativa IM",
        name: "Ceftriaxona sódica (uso IM)",
        presentation:
          "250 mg (ou frasco-ampola 500 mg disponível na UBS) pó para solução injetável IM + diluente",
        route: "Intramuscular",
        quantity: "1 frasco-ampola",
        posology:
          "250 mg IM em dose única (padrão PCDT-IST MS; na UBS geralmente disponível em ampola de 500 mg — reconstituir e administrar 250 mg ou conforme protocolo local; segura na gestação e lactação)",
        frequencyText: "dose única intramuscular",
        scheduleInterval: "Dose Única",
        durationDays: 1,
        instructions:
          "Aplicar 250 mg por via intramuscular profunda em dose única na unidade de saúde (padrão PCDT-IST MS; atentar que a apresentação usual na UBS é frasco-ampola de 500 mg).",
      },
      {
        id: "ciprofloxacino-500-cancro",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Cancro Mole • 2ª linha (CI gestação)",
        name: "Cloridrato de Ciprofloxacino",
        presentation: "500 mg comprimido",
        route: "Oral",
        quantity: "6 comprimidos",
        posology: "500 mg VO de 12/12h por 3 dias (CONTRAINDICADO na gestação e lactação)",
        frequencyText: "de 12 em 12 horas por 3 dias",
        scheduleInterval: "12/12h",
        durationDays: 3,
        instructions:
          "Tomar 1 comprimido (500 mg) por via oral de 12 em 12 horas por 3 dias. Contraindicado em gestantes, lactantes e menores de 18 anos.",
      },
      {
        id: "penicilina-benzatina-cancro-duro",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Cancro Duro • Sífilis Primária / Sindrômica",
        name: "Benzilpenicilina Benzatina",
        presentation: "1.200.000 UI pó para suspensão injetável IM (2 frascos-ampola)",
        route: "Intramuscular",
        quantity: "2 frascos-ampola (total 2.400.000 UI)",
        posology:
          "2.400.000 UI IM em dose única (1.200.000 UI em cada glúteo) — associar à Azitromicina na abordagem sindrômica de úlcera genital",
        frequencyText: "dose única intramuscular (1.200.000 UI em cada glúteo)",
        scheduleInterval: "Dose Única",
        durationDays: 1,
        instructions:
          "Aplicar 2.400.000 UI por via intramuscular profunda (1.200.000 UI em cada glúteo) em dose única na unidade de saúde. Marcar junto à Azitromicina quando não houver diagnóstico laboratorial imediato.",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Cancro Mole (Cancroide): IST bacteriana ulcerativa causada pelo cocobacilo Gram-negativo Haemophilus ducreyi, com incubação curta de 3 a 5 dias (até 2 semanas).",
          "Cancro Duro (Sífilis Primária): causado pela espiroqueta Treponema pallidum, com incubação de 10 a 90 dias (média 21 dias).",
          "Úlceras genitais aumentam substancialmente a suscetibilidade à aquisição e transmissão do HIV; coinfecção entre H. ducreyi e T. pallidum (cancro misto de Rollet) é clinicamente relevante.",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Cancro Mole: úlceras geralmente múltiplas (autoinoculação), dolorosas, bordas irregulares e solapadas, fundo sujo com exsudato purulento/necrótico e base amolecida que sangra facilmente; adenopatia inguinal unilateral dolorosa que pode fistulizar por orifício único (bubão).",
          "Cancro Duro: úlcera classicamente única, indolor, bordas bem definidas e elevadas, fundo limpo e base endurecida; linfadenopatia inguinal bilateral, indolor, móvel e não supurativa.",
          "Diagnósticos diferenciais essenciais: Herpes genital (vesículas/úlceras rasas dolorosas recorrentes), Linfogranuloma venéreo (LGV) e Donovanose (úlcera crônica > 4 semanas, indolor, vegetante).",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Não aguardar resultado laboratorial para iniciar tratamento empírico na suspeita clínica de úlcera genital bacteriana.",
          "Solicitar obrigatoriamente Teste Rápido para Sífilis e VDRL/RPR quantitativo (lembrar que na sífilis primária precoce o VDRL inicial pode ser negativo, exigindo repetição em 30 dias se suspeita persistente).",
          "Ofertar testagem combinada para HIV, Hepatite B (HBsAg) e Hepatite C (anti-HCV).",
          "Pesquisa direta em campo escuro ou PCR multiplex de úlcera genital, quando disponível em serviços de referência.",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "Abordagem sindrômica (PCDT-IST MS): na ausência de vesículas típicas de herpes e sem confirmação etiológica imediata, tratar simultaneamente Cancro Mole (Azitromicina 1000 mg VO dose única) e Sífilis Primária/Cancro Duro (Penicilina G Benzatina 2.400.000 UI IM dose única).",
          "Alternativas para Cancro Mole: Ceftriaxona 250 mg IM dose única (padrão PCDT-IST MS — observar disponibilidade prática da ampola de 500 mg na UBS; segura na gestação) ou Ciprofloxacino 500 mg VO 12/12h por 3 dias (CONTRAINDICADO na gestação/lactação).",
          "Bubão inguinal flutuante: realizar aspiração com agulha calibrosa em pele íntegra (evitar incisão e drenagem cirúrgica aberta pelo risco de fístula crônica).",
          "Orientar abstinência sexual até cicatrização completa das lesões e término do tratamento; convocar e tratar parcerias sexuais dos últimos 10 dias (Cancro Mole) e últimos 90 dias (Sífilis).",
        ],
        callout: {
          tone: "warning",
          text: "Ciprofloxacino é contraindicado em gestantes e lactantes. Se houver lesão ulcerada com duração superior a 4 semanas ou falha à terapia inicial, investigar Donovanose, LGV e biópsia para afastar neoplasia.",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Internação",
        bullets: [
          "Ausência de melhora clínica em 7 dias após início da antibioticoterapia (reavaliar adesão, coinfecção pelo HIV, resistência ou diagnóstico diferencial como Donovanose/neoplasia).",
          "Úlceras extensas com necrose tecidual progressiva, celulite perineal/inguinal ou sinais de sepse.",
          "Gestante com úlcera genital compatível com sífilis primária sem acesso imediato à Penicilina Benzatina (garantir administração urgente para prevenir sífilis congênita).",
        ],
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "Ministério da Saúde (DATHI/SVSA) — Protocolo Clínico e Diretrizes Terapêuticas para Atenção Integral às Pessoas com Infecções Sexualmente Transmissíveis (PCDT-IST, 2022/2024).",
          "Organização Mundial da Saúde (OMS) — Guidelines for the Management of Symptomatic Sexually Transmitted Infections.",
        ],
      },
    ],
  },
  {
    id: "herpes-simples-zoster",
    name: "Herpes (Herpes Simples Genital/Labial e Herpes-Zóster)",
    searchAliases: [
      "herpes",
      "herpes simples",
      "herpes genital",
      "herpes labial",
      "herpes zoster",
      "cobreiro",
      "aciclovir",
      "valaciclovir",
      "hsv",
      "vzv",
      "hutchinson",
    ],
    cid10: "A60.0",
    category: "Infectológica",
    firstLineSummary:
      "Herpes Genital 1º episódio: Aciclovir 400 mg 8/8h 7–10d. Recorrência: Aciclovir 400 mg 8/8h 5d ou Valaciclovir 500 mg 12/12h. Herpes-Zóster (< 72h): Aciclovir 800 mg 5x/dia ou Valaciclovir 1000 mg 8/8h por 7 dias.",
    regimenBadge: "Antiviral • PCDT-IST / SBD",
    pediatricRelevant: false,
    clinicalWarning:
      "Zóster Oftálmico (sinal de Hutchinson — lesão na ponta nasal / ramo V1 do trigêmeo) é URGÊNCIA oftalmológica imediata pelo risco de ceratite e perda visual. Lesão genital herpética ativa ou pródromo no trabalho de parto indica cesariana.",
    reference:
      "Ministério da Saúde — PCDT-IST (2022/2024) e Sociedade Brasileira de Dermatologia (SBD, 2024).",
    guidelineYear: "2024",
    medications: [
      {
        id: "aciclovir-400-primeiro-ep",
        audience: "adult",
        defaultSelected: true,
        lineTag: "Herpes Genital • 1º episódio",
        name: "Aciclovir",
        presentation: "400 mg comprimido (ou 2 comprimidos de 200 mg)",
        route: "Oral",
        quantity: "30 comprimidos",
        posology: "400 mg VO de 8/8h por 7 a 10 dias (1º episódio de herpes genital)",
        frequencyText: "de 8 em 8 horas por 7 a 10 dias",
        scheduleInterval: "8/8h",
        durationDays: 10,
        instructions:
          "Tomar 1 comprimido de 400 mg (ou 2 comprimidos de 200 mg) por via oral de 8 em 8 horas durante 7 a 10 dias. Manter boa hidratação oral.",
      },
      {
        id: "aciclovir-400-recorrencia",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Herpes Genital • Recorrência",
        name: "Aciclovir",
        presentation: "400 mg comprimido",
        route: "Oral",
        quantity: "15 comprimidos",
        posology: "400 mg VO de 8/8h por 5 dias (iniciar no pródromo ou nas primeiras 24h)",
        frequencyText: "de 8 em 8 horas por 5 dias",
        scheduleInterval: "8/8h",
        durationDays: 5,
        instructions:
          "Tomar 1 comprimido (400 mg) por via oral de 8 em 8 horas durante 5 dias, iniciando logo nos primeiros sinais de ardor ou vesículas.",
      },
      {
        id: "valaciclovir-500-herpes",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Herpes Genital • Alternativa",
        name: "Cloridrato de Valaciclovir",
        presentation: "500 mg comprimido",
        route: "Oral",
        quantity: "10 comprimidos",
        posology:
          "500 mg VO de 12/12h por 3 a 5 dias na recorrência (ou 1000 mg 12/12h por 7 a 10 dias no 1º episódio)",
        frequencyText: "de 12 em 12 horas por 5 dias",
        scheduleInterval: "12/12h",
        durationDays: 5,
        instructions:
          "Tomar 1 comprimido (500 mg) por via oral de 12 em 12 horas durante 5 dias na recorrência de herpes genital (no 1º episódio, ajustar para 1000 mg de 12/12h por 7 a 10 dias).",
      },
      {
        id: "aciclovir-400-supressao",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Supressão • >= 6/ano ou gestante >= 36 sem",
        name: "Aciclovir",
        presentation: "400 mg comprimido",
        route: "Oral",
        quantity: "60 comprimidos",
        posology:
          "400 mg VO de 12/12h contínuo (>= 6 recorrências/ano ou profilaxia em gestante com histórico a partir da 36ª semana até o parto)",
        frequencyText: "de 12 em 12 horas (uso contínuo)",
        scheduleInterval: "12/12h",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (400 mg) por via oral de 12 em 12 horas continuamente para terapia supressiva ou profilaxia gestacional a partir de 36 semanas até o parto.",
      },
      {
        id: "aciclovir-800-zoster",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Herpes-Zóster • 1ª linha SUS (< 72h)",
        name: "Aciclovir",
        presentation: "800 mg comprimido (ou 2 comprimidos de 400 mg)",
        route: "Oral",
        quantity: "35 comprimidos",
        posology:
          "800 mg VO 5x ao dia (a cada 4h durante o dia, omitindo dose noturna) por 7 dias — iniciar preferencialmente em até 72h do rash",
        frequencyText: "5x ao dia (a cada 4 horas, omitindo a madrugada) por 7 dias",
        scheduleInterval: "5x/dia",
        durationDays: 7,
        instructions:
          "Tomar 800 mg por via oral 5 vezes ao dia (ex.: 7h, 11h, 15h, 19h e 23h) durante 7 dias consecutivos. Ajustar dose se insuficiência renal e ingerir bastante água.",
      },
      {
        id: "valaciclovir-1000-zoster",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Herpes-Zóster • Melhor adesão (< 72h)",
        name: "Cloridrato de Valaciclovir",
        presentation: "500 mg comprimido",
        route: "Oral",
        quantity: "42 comprimidos",
        posology:
          "1000 mg (2 comprimidos de 500 mg) VO de 8/8h por 7 dias — iniciar preferencialmente em até 72h do início das vesículas",
        frequencyText: "de 8 em 8 horas por 7 dias",
        scheduleInterval: "8/8h",
        durationDays: 7,
        instructions:
          "Tomar 2 comprimidos (1000 mg) por via oral de 8 em 8 horas durante 7 dias consecutivos. Manter boa hidratação oral e ajustar dose em DRC.",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Herpes Simples (HSV-1 e HSV-2): infecção viral persistente com latência em gânglios sensitivos (trigeminal ou sacral) e reativações periódicas precipitadas por estresse, febre, imunossupressão ou exposição solar.",
          "Herpes-Zóster: reativação endógena do Vírus Varicela-Zóster (VZV) latente nos gânglios sensitivos dorsais ou cranianos, associada a imunossenescência (> 50 anos) ou imunossupressão.",
          "A terapia antiviral precoce reduz replicação viral, duração das lesões, dor aguda e risco de neuralgia pós-herpética no Herpes-Zóster.",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Herpes Genital/Labial: pródromo de ardor, prurido ou parestesia seguido de vesículas agrupadas em 'cacho' sobre base eritematosa que rompem formando úlceras rasas dolorosas; no 1º episódio pode haver febre, mialgia e linfadenopatia inguinal dolorosa.",
          "Herpes-Zóster: dor neuropática ou hiperestesia unilateral em trajeto de dermátomo seguida, em 2 a 4 dias, por erupção papulovesicular unilateral que respeita estritamente a linha média.",
          "Acometimento do nervo facial/auditivo (Síndrome de Ramsay Hunt: vesículas no pavilhão auricular + paralisia facial periférica) e do ramo oftálmico V1 exigem manejo especializado.",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Diagnóstico eminentemente clínico na apresentação típica; não atrasar o antiviral aguardando exames.",
          "No herpes genital, ofertar rastreamento completo de ISTs (HIV, Sífilis, HBV e HCV); sorologia HSV-1/2 não é recomendada rotineiramente para diagnóstico de lesão ativa.",
          "No Herpes-Zóster em adultos jovens (< 50 anos), zóster disseminado ou recorrência, investigar imunossupressão oculta (incluindo sorologia para HIV).",
          "Checar creatinina/TFG-e em idosos ou nefropatas para ajuste posológico do Aciclovir ou Valaciclovir.",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "Herpes Genital 1º episódio: Aciclovir 400 mg VO 8/8h por 7 a 10 dias (ou Valaciclovir 1000 mg 12/12h). Recorrência: Aciclovir 400 mg 8/8h por 5 dias ou Valaciclovir 500 mg 12/12h por 3 a 5 dias.",
          "Terapia supressiva (Aciclovir 400 mg 12/12h): indicada em >= 6 episódios/ano, alto impacto psicossocial ou gestantes com histórico de herpes genital a partir da 36ª semana até o parto.",
          "Herpes-Zóster: iniciar antiviral em até 72h do surgimento das vesículas (Aciclovir 800 mg 5x/dia ou Valaciclovir 1000 mg 8/8h por 7 dias); ainda indicado após 72h se surgimento contínuo de novas vesículas, acometimento oftálmico ou imunossupressão.",
          "Associar analgesia escalonada (dipirona/paracetamol; pregabalina, gabapentina ou amitriptilina se dor neuropática intensa) e cuidados locais com limpeza suave em água e sabão neutro (evitar corticoides tópicos).",
        ],
        callout: {
          tone: "danger",
          text: "Sinal de Hutchinson (vesículas na ponta ou asa do nariz) indica acometimento do nervo nasociliar (Zóster Oftálmico) — encaminhar imediatamente para avaliação oftalmológica de urgência. Gestante em trabalho de parto com lesão herpética genital ativa tem indicação de cesariana.",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Internação",
        bullets: [
          "Zóster Oftálmico (sinal de Hutchinson, hiperemia ocular, dor ocular, fotofobia ou queda visual) — risco de ceratite, uveíte e necrose retiniana.",
          "Zóster disseminado (> 20 vesículas fora do dermátomo primário), acometimento de múltiplos dermátomos ou paciente gravemente imunossuprimido (indicação de Aciclovir EV hospitalar).",
          "Sinais neurológicos centrais (cefaleia intensa, rigidez de nuca, confusão mental, crises convulsivas — meningite/encefalite herpética) ou retenção urinária aguda.",
          "Infecção bacteriana secundária grave ou Eczema Herpeticum em pacientes com dermatite atópica.",
        ],
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "Ministério da Saúde (DATHI/SVSA) — PCDT para Atenção Integral às Pessoas com IST (2022/2024).",
          "Sociedade Brasileira de Dermatologia (SBD) — Consenso e Recomendações no Manejo do Herpes-Zóster e Infecções por HSV (2024).",
          "CDC — Sexually Transmitted Infections Treatment Guidelines (Genital HSV Infections).",
        ],
      },
    ],
  },
  {
    id: "sifilis",
    name: "Sífilis (Adquirida e em Gestantes)",
    searchAliases: [
      "sifilis",
      "vdrl",
      "treponema",
      "penicilina benzatina",
      "benzetacil",
      "sifilis gestacional",
      "sifilis congenita",
      "jarisch herxheimer",
      "doxiciclina",
    ],
    cid10: "A53.9",
    category: "Infectológica",
    firstLineSummary:
      "1ª linha absoluta: Penicilina G Benzatina 2.400.000 UI IM dose única (Sífilis Recente < 1 ano) ou 2.400.000 UI IM 1x/semana por 3 semanas (Tardia > 1 ano ou duração ignorada, total 7.200.000 UI).",
    regimenBadge: "Penicilina IM • PCDT-IST",
    pediatricRelevant: false,
    clinicalWarning:
      "Em gestantes, APENAS a Penicilina G Benzatina trata adequadamente o feto e previne sífilis congênita (alergia comprovada exige dessensibilização obrigatória em ambiente hospitalar). Acompanhar VDRL trimestral (mensal na gestante), tratar parcerias sexuais, notificar no SINAN e orientar reação de Jarisch-Herxheimer.",
    reference:
      "Ministério da Saúde — PCDT para Atenção Integral às Pessoas com IST (2022/2024) e PCDT Prevenção da Transmissão Vertical.",
    guidelineYear: "2024",
    medications: [
      {
        id: "penicilina-benzatina-sifilis-recente",
        audience: "adult",
        defaultSelected: true,
        lineTag: "1ª linha • Recente (< 1 ano)",
        name: "Benzilpenicilina Benzatina",
        presentation: "1.200.000 UI pó para suspensão injetável IM (2 frascos-ampola)",
        route: "Intramuscular",
        quantity: "2 frascos-ampola (total 2.400.000 UI)",
        posology:
          "2.400.000 UI IM em dose única (1.200.000 UI em cada glúteo) — sífilis primária, secundária ou latente recente (< 1 ano)",
        frequencyText: "dose única intramuscular (1.200.000 UI em cada glúteo)",
        scheduleInterval: "Dose Única",
        durationDays: 1,
        instructions:
          "Aplicar 2.400.000 UI por via intramuscular profunda (1.200.000 UI em cada glúteo) em dose única na unidade de saúde.",
      },
      {
        id: "penicilina-benzatina-sifilis-tardia",
        audience: "adult",
        defaultSelected: false,
        lineTag: "1ª linha • Tardia (> 1 ano / ignorada)",
        name: "Benzilpenicilina Benzatina",
        presentation: "1.200.000 UI pó para suspensão injetável IM (6 frascos-ampola)",
        route: "Intramuscular",
        quantity: "6 frascos-ampola (total 7.200.000 UI)",
        posology:
          "2.400.000 UI IM (1.200.000 UI em cada glúteo) 1x/semana por 3 semanas consecutivas (total 7.200.000 UI; intervalo de 7 dias estrito na gestante)",
        frequencyText: "1x por semana por 3 semanas consecutivas",
        scheduleInterval: "Semanal (3 doses)",
        durationDays: 21,
        instructions:
          "Aplicar 2.400.000 UI por via intramuscular profunda (1.200.000 UI em cada glúteo) uma vez por semana por 3 semanas consecutivas (total 7.200.000 UI). Em gestantes, se intervalo exceder 7 dias (ou 9 dias em não gestantes), reiniciar todo o esquema.",
      },
      {
        id: "doxiciclina-100-sifilis",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Alternativa • Alergia (NÃO gestante)",
        name: "Doxiciclina",
        presentation: "100 mg comprimido",
        route: "Oral",
        quantity: "30 comprimidos (recente) ou 60 comprimidos (tardia)",
        posology:
          "100 mg VO de 12/12h por 15 dias (recente) ou por 30 dias (tardia/ignorada) — CONTRAINDICADA em gestantes",
        frequencyText: "de 12 em 12 horas por 15 dias (ou 30 dias se tardia)",
        scheduleInterval: "12/12h",
        durationDays: 15,
        instructions:
          "Tomar 1 comprimido (100 mg) por via oral de 12 em 12 horas com copo cheio de água (não deitar por 30 min) durante 15 dias na sífilis recente ou 30 dias na sífilis tardia. Contraindicada na gestação e lactação.",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Infecção sistêmica crônica causada pela espiroqueta Treponema pallidum, transmitida por via sexual (adquirida) ou transplacentária/canal de parto (congênita).",
          "O T. pallidum mantém sensibilidade universal à Penicilina G sem qualquer resistência documentada.",
          "Na gestação não tratada ou tratada inadequadamente, o risco de transmissão vertical chega a 70–100% nas fases recentes, causando abortamento, natimortalidade, prematuridade e sífilis congênita.",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Sífilis Primária: cancro duro (úlcera única indolor de base endurecida) + linfadenopatia regional; regride espontaneamente sem tratamento.",
          "Sífilis Secundária (6 semanas a 6 meses): roséola sifilítica (exantema maculopapular atingindo palmas e plantas), condiloma plano, placas mucosas, alopecia 'em clareira' e sintomas constitucionais.",
          "Sífilis Latente: assintomática com diagnóstico exclusivamente sorológico — classificada em Recente (< 1 ano de infecção documentada) ou Tardia (> 1 ano ou duração ignorada).",
          "Sífilis Terciária / Neurossífilis: gomas, aortite/aneurisma aórtico, meningite, déficit visual/auditivo (uveíte, neurite óptica, surdez súbita), tabes dorsalis e paralisia geral (neurossífilis pode ocorrer em qualquer estágio).",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Diagnóstico laboratorial exige combinação de teste treponêmico (Teste Rápido, FTA-Abs, ELISA/CMIA) + teste não treponêmico quantitativo (VDRL ou RPR com titulação) para acompanhamento de cura.",
          "Na gestante, iniciar a 1ª dose de Penicilina G Benzatina IM imediatamente diante de apenas UM teste reagente (TR ou VDRL), sem aguardar o segundo exame.",
          "Seguimento sorológico (VDRL): mensal em gestantes; trimestral no 1º ano e semestral no 2º ano em não gestantes (sucesso terapêutico = queda >= 2 diluições em 6 meses na recente ou em 12 meses na tardia).",
          "Punção lombar (LCR) obrigatória se sintomas neurológicos, oftalmológicos ou otológicos, sífilis terciária ativa ou falha terapêutica.",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "Sífilis Recente (< 1 ano): Penicilina G Benzatina 2.400.000 UI IM dose única (1.200.000 UI em cada glúteo).",
          "Sífilis Tardia (> 1 ano ou duração ignorada): Penicilina G Benzatina 2.400.000 UI IM 1x/semana por 3 semanas (total 7.200.000 UI). Intervalo entre doses não deve ultrapassar 7 dias em gestantes (ou 9 dias em não gestantes); se ultrapassar, reiniciar o esquema desde a 1ª dose.",
          "Alternativa exclusiva para não gestantes com alergia comprovada à penicilina: Doxiciclina 100 mg VO 12/12h por 15 dias (recente) ou 30 dias (tardia).",
          "Tratar parcerias sexuais dos últimos 90 dias (mesmo com teste negativo na exposição recente — dose única de 2.400.000 UI IM), ofertar testes HIV/HBV/HCV e realizar notificação compulsória no SINAN (sífilis adquirida e sífilis em gestante).",
          "Orientar sobre a reação de Jarisch-Herxheimer nas primeiras 24h após a 1ª dose (febre, mal-estar, mialgia — NÃO é alergia à penicilina; manejar com antitérmico e orientar a gestante sobre risco transitório de contrações uterinas).",
        ],
        callout: {
          tone: "danger",
          text: "EM GESTANTES, APENAS A PENICILINA G BENZATINA TRATA O FETO. Doxiciclina, Azitromicina e Ceftriaxona NÃO são consideradas tratamento adequado para prevenção da sífilis congênita. Gestante com alergia confirmada à penicilina deve ser encaminhada imediatamente para dessensibilização hospitalar.",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Internação",
        bullets: [
          "Alterações neurológicas, oftalmológicas (borramento visual, uveíte, dor ocular) ou otológicas (zumbido, hipoacusia súbita) — suspeita de Neurossífilis/Sifilis ocular (exige Penicilina G Cristalina EV hospitalar por 10 a 14 dias).",
          "Gestante com reação alérgica grave prévia à penicilina (internação para dessensibilização supervisionada).",
          "Elevação de títulos do VDRL em >= 2 diluições ou ausência de queda adequada após tratamento (investigar reinfecção, má adesão de parceria ou neurossífilis).",
        ],
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "Ministério da Saúde (DATHI/SVSA) — PCDT para Atenção Integral às Pessoas com IST (2022/2024).",
          "Ministério da Saúde — PCDT para Prevenção da Transmissão Vertical de HIV, Sífilis e Hepatites Virais.",
        ],
      },
    ],
  },
];
