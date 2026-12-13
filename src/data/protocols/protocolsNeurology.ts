import type { UnifiedClinicalProtocol } from "../../types";

export const PROTOCOLS_NEUROLOGY: UnifiedClinicalProtocol[] = [
  {
    id: "dor-compressao-nervosa",
    name: "Dor Neuropática e Compressão Nervosa (Radiculopatia)",
    searchAliases: [
      "dor neuropatica",
      "radiculopatia",
      "ciatalgia",
      "compressao nervosa",
      "hernia de disco",
      "cauda equina",
      "pregabalina",
      "gabapentina",
      "duloxetina",
      "amitriptilina",
      "trigemeo",
      "neuropatia",
    ],
    cid10: "M54.1",
    category: "Neurológica",
    firstLineSummary:
      "1ª linha farmacológica para dor neuropática: gabapentinoides (Pregabalina ou Gabapentina), IRSN (Duloxetina) ou tricíclicos (Amitriptilina/Nortriptilina), associados à reabilitação motora; Carbamazepina é 1ª linha na neuralgia do trigêmeo.",
    regimenBadge: "Controle Especial C1 • Neuro",
    pediatricRelevant: false,
    clinicalWarning:
      "EMERGÊNCIA NEUROCIRÚRGICA: Síndrome da Cauda Equina (anestesia em sela, retenção urinária ou incontinência fecal/urinária aguda, déficit motor progressivo) exige avaliação hospitalar imediata. Pregabalina, Gabapentina, Duloxetina, Amitriptilina e Carbamazepina pertencem à Lista C1 (Receita de Controle Especial em 2 vias).",
    reference:
      "PCDT Dor Crônica — Ministério da Saúde / SBED / NeuPSIG (IASP) — Manejo da Dor Neuropática.",
    guidelineYear: "2024",
    medications: [
      {
        id: "pregabalina-75",
        audience: "adult",
        defaultSelected: true,
        lineTag: "1ª linha • Lista C1",
        name: "Pregabalina",
        presentation: "75 mg cápsula",
        route: "Oral",
        quantity: "30 cápsulas",
        posology:
          "75 mg à noite por 5–7 dias, titulando para 75 mg de 12/12h até 150–300 mg de 12/12h conforme resposta e tolerância (ajustar dose em DRC)",
        frequencyText: "1x à noite na 1ª semana; após, de 12 em 12 horas",
        scheduleInterval: "12/12h",
        isContinuous: true,
        isSpecialControl: true,
        instructions:
          "Tomar 1 cápsula (75 mg) por via oral à noite nos primeiros 7 dias e, conforme tolerância, passar para 1 cápsula de 12 em 12 horas. Pode causar sonolência e tontura; não suspender abruptamente. Receita de Controle Especial em 2 vias (Lista C1).",
      },
      {
        id: "gabapentina-300",
        audience: "adult",
        defaultSelected: false,
        lineTag: "1ª linha • Lista C1",
        name: "Gabapentina",
        presentation: "300 mg cápsula",
        route: "Oral",
        quantity: "60 cápsulas",
        posology:
          "Iniciar 300 mg à noite (D1), 300 mg 12/12h (D2), 300 mg 8/8h (D3), titulando até 1800–3600 mg/dia divididos em 3 tomadas (ajustar em DRC)",
        frequencyText: "titulação progressiva até 8 em 8 horas",
        scheduleInterval: "8/8h",
        isContinuous: true,
        isSpecialControl: true,
        instructions:
          "Tomar 1 cápsula (300 mg) à noite no 1º dia, 1 cápsula de 12/12h no 2º dia e 1 cápsula de 8/8h a partir do 3º dia, com ajuste gradual conforme dor e sonolência. Não interromper abruptamente. Lista C1.",
      },
      {
        id: "duloxetina-30",
        audience: "adult",
        defaultSelected: false,
        lineTag: "1ª linha • IRSN / Lista C1",
        name: "Cloridrato de Duloxetina",
        presentation: "30 mg cápsula de liberação retardada",
        route: "Oral",
        quantity: "30 cápsulas",
        posology:
          "30 mg 1x ao dia pela manhã por 7–14 dias, evoluindo para 60 mg/dia (preferencial em neuropatia diabética e dor com ansiedade/depressão)",
        frequencyText: "1x ao dia pela manhã após o café",
        scheduleInterval: "24/24h",
        isContinuous: true,
        isSpecialControl: true,
        instructions:
          "Tomar 1 cápsula (30 mg) por via oral uma vez ao dia pela manhã, inteira e após alimentação, evoluindo para 60 mg/dia conforme reavaliação médica. Evitar em hepatopatia grave ou ClCr < 30 mL/min. Lista C1.",
      },
      {
        id: "amitriptilina-25",
        audience: "adult",
        defaultSelected: false,
        lineTag: "1ª linha • Tricíclico / C1",
        name: "Cloridrato de Amitriptilina",
        presentation: "25 mg comprimido",
        route: "Oral",
        quantity: "30 comprimidos",
        posology:
          "12,5 a 25 mg à noite ao deitar, titulando gradualmente até 50–75 mg/noite (evitar em idosos frágeis, glaucoma de ângulo fechado, prostatismo ou BAV/QT longo)",
        frequencyText: "1x à noite ao deitar",
        scheduleInterval: "24/24h",
        isContinuous: true,
        isSpecialControl: true,
        instructions:
          "Tomar 1 comprimido (25 mg) por via oral à noite, cerca de 1 hora antes de dormir. Em idosos ou intolerância anticolinérgica, preferir Nortriptilina ou gabapentinoides. Lista C1.",
      },
      {
        id: "carbamazepina-200-trigemeo",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Neuralgia do Trigêmeo • C1",
        name: "Carbamazepina",
        presentation: "200 mg comprimido",
        route: "Oral",
        quantity: "60 comprimidos",
        posology:
          "100 a 200 mg de 12/12h inicialmente na neuralgia do trigêmeo, titulando até controle da dor (habitual 400–1200 mg/dia); monitorar sódio, hemograma e enzimas hepáticas",
        frequencyText: "de 12 em 12 horas com alimentos",
        scheduleInterval: "12/12h",
        isContinuous: true,
        isSpecialControl: true,
        instructions:
          "Tomar 1 comprimido (200 mg) por via oral de 12 em 12 horas durante as refeições (1ª linha específica para neuralgia do trigêmeo). Suspender e procurar urgência se rash cutâneo ou febre. Lista C1.",
      },
      {
        id: "prednisona-20-radiculopatia",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Radiculopatia aguda • Curto",
        name: "Prednisona",
        presentation: "20 mg comprimido",
        route: "Oral",
        quantity: "15 comprimidos",
        posology:
          "40 a 60 mg pela manhã por 3–5 dias com desmame curto em radiculopatia inflamatória aguda intensa (compressão radicular discal)",
        frequencyText: "1x ao dia pela manhã por curso curto (5 a 7 dias)",
        scheduleInterval: "24/24h",
        durationDays: 7,
        instructions:
          "Tomar conforme esquema curto regressivo pela manhã após o café (ex.: 2 comprimidos [40 mg] por 3 dias, 1 comprimido [20 mg] por 2 dias e 1/2 comprimido [10 mg] por 2 dias) na crise radicular aguda. Atenção a glicemia em diabéticos.",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Dor neuropática resulta de lesão ou doença do sistema somatossensorial periférico ou central, gerando descargas ectópicas, sensibilização central e perda de vias inibitórias descendentes.",
          "Na radiculopatia (cervical ou lombossacral), a compressão mecânica e a inflamação química da raiz nervosa por hérnia discal ou estenose foraminal produzem dor irradiada em dermátomo específico.",
          "Outras etiologias prevalentes: neuropatia periférica diabética, neuralgia pós-herpética, síndrome do túnel do carpo e neuralgia do trigêmeo.",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Descritores típicos (Questionário DN4 >= 4): queimação, choque elétrico, formigamento, agulhadas, dormência, alodinia (dor ao toque leve) e hiperalgesia.",
          "Na radiculopatia lombar: dor irradiada abaixo do joelho seguindo trajeto radicular (L4, L5 ou S1), sinal de Lasègue positivo, hiporreflexia (patelar em L4; aquileu em S1) e eventual hipoestesia ou paresia focal.",
          "Pesquisar ativamente sinais de bandeira vermelha neurológica (déficit motor progressivo, sintomas esfincterianos, anestesia perineal).",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "O diagnóstico da dor neuropática é essencialmente clínico, apoiado em exame neurológico dirigido (força muscular, reflexos, sensibilidade tátil/térmica/vibratória) e instrumento DN4.",
          "Ressonância Magnética de coluna: indicada se bandeiras vermelhas (urgência), déficit motor objetivo ou falha do tratamento conservador após 4–6 semanas (não solicitar de rotina em dor aguda sem alarme).",
          "Eletroneuromiografia (ENMG) auxilia na confirmação de polineuropatias, neuropatias compressivas periféricas e localização radicular; rastrear causa metabólica (glicemia/HbA1c, vitamina B12, TSH, função renal).",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "1ª linha na dor neuropática (PCDT MS / NeuPSIG): Pregabalina, Gabapentina, Duloxetina ou Amitriptilina/Nortriptilina — iniciar em doses baixas com titulação gradual e aguardar 4–8 semanas para avaliar resposta plena.",
          "Neuralgia do trigêmeo: Carbamazepina (ou Oxcarbazepina) é a 1ª escolha absoluta.",
          "Radiculopatia aguda sem alarme: orientar manutenção de atividade leve (evitar repouso absoluto prolongado), analgesia escalonada, fisioterapia precoce e considerar curso curto de corticoide oral (Prednisona) se dor radicular intensa.",
          "Opioides fortes NÃO são 1ª linha em dor neuropática crônica não oncológica pelo risco de dependência e hiperalgesia.",
        ],
        callout: {
          tone: "info",
          text: "Pregabalina, Gabapentina, Duloxetina, Amitriptilina e Carbamazepina exigem Receita de Controle Especial em 2 vias (Lista C1 — Portaria 344/98).",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Internação",
        bullets: [
          "Síndrome da Cauda Equina: anestesia em sela (região perineal/glútea), retenção urinária aguda ou incontinência fecal/urinária e paraparesia progressiva.",
          "Déficit motor grave ou rapidamente progressivo (ex.: pé caído agudo — dorsiflexão grau <= 3).",
          "Suspeita de mielopatia compressiva (hiperreflexia, clônus, sinal de Babinski, marcha atáxica), infecção espinal (febre, uso de drogas EV, imunossupressão) ou metástase vertebral (histórico oncológico, perda ponderal, dor noturna incessante).",
        ],
        callout: {
          tone: "danger",
          text: "SÍNDROME DA CAUDA EQUINA (anestesia em sela, retenção urinária, déficit motor progressivo) é EMERGÊNCIA NEUROCIRÚRGICA IMEDIATA — encaminhar ao pronto-socorro para RM urgente e descompressão.",
        },
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "Ministério da Saúde — Protocolo Clínico e Diretrizes Terapêuticas (PCDT) da Dor Crônica.",
          "Sociedade Brasileira para o Estudo da Dor (SBED) — Consenso Brasileiro de Dor Neuropática.",
          "NeuPSIG / IASP — Pharmacotherapy for Neuropathic Pain in Adults: Systematic Review and Recommendations.",
        ],
      },
    ],
  },
  {
    id: "miopatia-inflamatoria",
    name: "Miopatia Inflamatória Idiopática (Dermatomiosite / Polimiosite)",
    searchAliases: [
      "miopatia inflamatoria",
      "dermatomiosite",
      "polimiosite",
      "gottron",
      "heliotropo",
      "cpk",
      "metotrexato",
      "azatioprina",
      "micofenolato",
      "antissintetase",
      "miosite",
    ],
    cid10: "M33.9",
    category: "Reumatológica",
    firstLineSummary:
      "Indução com corticoide sistêmico (Prednisona 0,5–1 mg/kg/dia; pulsoterapia de Metilprednisolona EV se gravidade) associado precocemente a poupador de corticoide (Metotrexato SEMANAL + Ácido Fólico, Azatioprina ou Micofenolato se DIP) + rastreio obrigatório de neoplasia oculta.",
    regimenBadge: "Imunossupressão • Reumato",
    pediatricRelevant: false,
    clinicalWarning:
      "RASTREIO OBRIGATÓRIO DE NEOPLASIA OCULTA (especialmente na Dermatomiosite em adultos!). METOTREXATO É TERATOGÊNICO E DE USO ESTRITAMENTE SEMANAL (NUNCA DIÁRIO — risco de aplasia fatal). Alarme máximo para disfagia (broncoaspiração), fraqueza respiratória e doença pulmonar intersticial (DIP) rapidamente progressiva.",
    reference:
      "SBR (Sociedade Brasileira de Reumatologia) / ACR-EULAR — Manejo das Miopatias Inflamatórias Idiopáticas.",
    guidelineYear: "2024",
    medications: [
      {
        id: "prednisona-20-miopatia",
        audience: "adult",
        defaultSelected: true,
        lineTag: "1ª linha • Indução",
        name: "Prednisona",
        presentation: "20 mg comprimido",
        route: "Oral",
        quantity: "90 comprimidos",
        posology:
          "0,5 a 1 mg/kg/dia (máx 60–80 mg/dia) pela manhã por 4–6 semanas, seguido de desmame lento guiado por força muscular e enzimas musculares",
        frequencyText: "1x ao dia pela manhã após o café",
        scheduleInterval: "24/24h",
        durationDays: 30,
        instructions:
          "Tomar a dose prescrita (0,5 a 1 mg/kg/dia, habitualmente 2 a 3 comprimidos de 20 mg) por via oral uma vez ao dia, pela manhã, após o café. Nunca suspender abruptamente. Em casos graves (disfagia, fraqueza respiratória ou DIP aguda), encaminhar para pulsoterapia EV com Metilprednisolona.",
      },
      {
        id: "metotrexato-2-5-semanal",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Poupador • DOSE SEMANAL",
        name: "Metotrexato (USO ESTRITAMENTE SEMANAL)",
        presentation: "2,5 mg comprimido",
        route: "Oral",
        quantity: "24 comprimidos",
        posology:
          "10 a 25 mg (4 a 10 comprimidos de 2,5 mg) UMA VEZ POR SEMANA em dia fixo (NUNCA tomar diariamente!) — associar Ácido Fólico semanal; teratogênico e hepatotóxico",
        frequencyText: "UMA VEZ POR SEMANA em dia fixo (NUNCA uso diário)",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "ATENÇÃO: USO ESTRITAMENTE SEMANAL (NUNCA DIÁRIO!). Tomar a dose prescrita (ex.: 6 comprimidos = 15 mg) por via oral em um único dia fixo da semana (ex.: todo domingo). Evitar em doença pulmonar intersticial grave ou hepatopatia; monitorar hemograma, TGO/TGP e creatinina. TERATOGÊNICO: contracepção obrigatória.",
      },
      {
        id: "acido-folico-5-mtx",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Protetor MTX • Semanal",
        name: "Ácido Fólico",
        presentation: "5 mg comprimido",
        route: "Oral",
        quantity: "4 comprimidos (ou 1 frasco)",
        posology:
          "5 mg VO 1x por semana, 24 horas após a dose semanal de Metotrexato (reduz toxicidade mucosa, GI e hepática)",
        frequencyText: "1x por semana (no dia seguinte ao Metotrexato)",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (5 mg) por via oral uma vez por semana, 24 horas após a tomada do Metotrexato (não tomar no mesmo dia do Metotrexato).",
      },
      {
        id: "azatioprina-50-miopatia",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Poupador • Alternativa",
        name: "Azatioprina",
        presentation: "50 mg comprimido",
        route: "Oral",
        quantity: "60 comprimidos",
        posology:
          "Iniciar 50 mg/dia e titular progressivamente até 2–3 mg/kg/dia (alternativa ao Metotrexato, especialmente se DIP leve, hepatopatia ou desejo gestacional controlado)",
        frequencyText: "1x a 2x ao dia após refeições",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar por via oral após as refeições conforme titulação médica. Monitorar hemograma e função hepática periodicamente; evitar associação com Alopurinol (risco grave de mielotoxicidade).",
      },
      {
        id: "micofenolato-500-miopatia",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Se DIP pulmonar • Poupador",
        name: "Micofenolato de Mofetila",
        presentation: "500 mg comprimido",
        route: "Oral",
        quantity: "120 comprimidos",
        posology:
          "500 mg de 12/12h inicial, titulando até 1000–1500 mg de 12/12h (preferencial quando há Doença Pulmonar Intersticial associada; altamente teratogênico)",
        frequencyText: "de 12 em 12 horas",
        scheduleInterval: "12/12h",
        isContinuous: true,
        instructions:
          "Tomar por via oral de 12 em 12 horas (preferencialmente com estômago vazio ou conforme tolerância GI). Altamente teratogênico — exigir dupla contracepção em mulheres em idade fértil e monitorar hemograma.",
      },
      {
        id: "calcio-vitd3-miopatia",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Proteção óssea • Corticoide",
        name: "Carbonato de Cálcio 500 mg + Vitamina D3 400 UI",
        presentation: "Comprimido (500 mg Ca elementar + 400 UI Colecalciferol)",
        route: "Oral",
        quantity: "60 comprimidos",
        posology:
          "1 comprimido de 12/12h junto às refeições para profilaxia de osteoporose induzida por glicocorticoide prolongado",
        frequencyText: "de 12 em 12 horas junto às refeições",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido por via oral de 12 em 12 horas durante as refeições enquanto mantiver corticoterapia sistêmica prolongada. Associar profilaxia de PJP (SMX-TMP) se Prednisona >= 20 mg/dia por > 4 semanas com outro imunossupressor.",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Grupo heterogêneo de doenças autoimunes sistêmicas raras caracterizadas por inflamação crônica da musculatura esquelética, englobando Dermatomiosite (DM), Síndrome Antissintetase, Miopatia Necrosante Imunomediada (MNI), Polimiosite (PM) e Miosite por Corpos de Inclusão.",
          "Na Dermatomiosite, há ativação da via do interferon tipo I e microangiopatia mediada por complemento com lesão cutânea e muscular característica.",
          "Forte associação paraneoplásica em adultos (especialmente DM com anticorpos anti-TIF1-gama ou anti-NXP2), ocorrendo frequentemente nos 3 anos antes ou após o diagnóstico.",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Fraqueza muscular proximal, simétrica e subaguda (dificuldade para levantar de cadeira baixa, subir escadas, pentear cabelos e elevar a cabeça do travesseiro), geralmente com pouca ou nenhuma mialgia intensa.",
          "Lesões cutâneas patognomônicas na Dermatomiosite: pápulas de Gottron (sobre articulações MCF/IFP), sinal de Gottron (cotovelos/joelhos), heliótropo (eritema violáceo periorbitário), sinal do xale e sinal do V do decote.",
          "Manifestações extramusculares críticas: doença pulmonar intersticial (tosse seca, dispneia, 'mãos de mecânico' na síndrome antissintetase), disfagia orofaríngea alta (engasgos com líquidos), artrite e miocardite.",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Enzimas musculares: CPK (frequentemente muito elevada, embora possa ser normal na DM amiopática), aldolase, DHL, TGO e TGP (atenção: elevação de transaminases pode ser muscular, confirmar com GGT).",
          "Autoanticorpos específicos/associados a miosite (painel de miosite: anti-Jo-1 e demais antissintetases, anti-Mi-2, anti-MDA5, anti-TIF1-gama, anti-SRP, anti-HMGCR) + FAN.",
          "Confirmação e estadiamento: Eletroneuromiografia (padrão miopático com atividade espontânea), RM de coxas (edema muscular inflamatório e guia para biópsia), biópsia muscular quando necessária e TC de tórax de alta resolução + espirometria/DLCO para rastreio de DIP.",
          "Rastreio obrigatório de neoplasia oculta em adultos com DM/MNI: exames direcionados por idade/sexo (mamografia, colpocitologia, PSA, colonoscopia, TC de tórax/abdome/pelve conforme estratificação de risco IMACS).",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "1ª linha de indução: Prednisona 0,5–1 mg/kg/dia (máx 60–80 mg/dia) por 4–6 semanas com desmame gradual; em disfagia, fraqueza respiratória ou DIP grave, realizar pulsoterapia EV com Metilprednisolona (500–1000 mg/dia por 3 dias) e considerar Imunoglobulina Humana EV (IVIG).",
          "Poupador de corticoide precoce (introduzir desde o início em quase todos os casos): Metotrexato 15–25 mg SEMANAL (+ Ácido Fólico 5 mg semanal) OU Azatioprina 2–3 mg/kg/dia; na presença de DIP pulmonar, preferir Micofenolato de Mofetila (ou Rituximabe/Tacrolimo em centro especializado).",
          "Medidas essenciais: fotoproteção rigorosa (na DM a radiação UV desencadeia flares), fisioterapia motora supervisionada precoce, suplementação de Cálcio + Vitamina D3, vacinação atualizada (evitar vacinas vivas em imunossupressão) e profilaxia de PJP (SMX-TMP) se corticoide alta dose + imunossupressor.",
          "Todo paciente com suspeita de miopatia inflamatória deve ter seguimento conjunto prioritário com Reumatologia.",
        ],
        callout: {
          tone: "danger",
          text: "Metotrexato é de uso ESTRITAMENTE SEMANAL (NUNCA diário) e altamente teratogênico. Em todo adulto com Dermatomiosite, iniciar rastreio estruturado de neoplasia oculta imediatamente.",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Internação",
        bullets: [
          "Disfagia progressiva, disfonia ou engasgos frequentes (risco iminente de broncoaspiração e pneumonia aspirativa — requer dieta assistida/SNE e imunoterapia intensiva como IVIG).",
          "Fraqueza de musculatura respiratória (ortopneia, dispneia em repouso, queda da capacidade vital forçada) ou Doença Pulmonar Intersticial rapidamente progressiva (especialmente perfil anti-MDA5 — alta mortalidade).",
          "Envolvimento cardíaco (arritmias, insuficiência cardíaca, elevação de troponina I com suspeita de miocardite) ou rabdomiólise grave com lesão renal aguda.",
        ],
        callout: {
          tone: "danger",
          text: "Disfagia, dispneia/hipoxemia (DIP rapidamente progressiva) ou fraqueza ventilatória constituem emergência clínica com indicação de internação hospitalar imediata.",
        },
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "Sociedade Brasileira de Reumatologia (SBR) — Diretrizes Brasileiras de Miopatias Inflamatórias Idiopáticas (2024).",
          "ACR / EULAR — Classification Criteria for Idiopathic Inflammatory Myopathies e International Guideline for Idiopathic Inflammatory Myopathy-Associated Cancer Screening (IMACS, 2023/2024).",
        ],
      },
    ],
  },
];
