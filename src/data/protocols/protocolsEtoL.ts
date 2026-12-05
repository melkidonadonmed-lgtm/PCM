import type { UnifiedClinicalProtocol } from "../../types";

export const PROTOCOLS_E_TO_L: UnifiedClinicalProtocol[] = [
  {
    id: "dm2",
    name: "Diabetes Mellitus Tipo 2 (DM2)",
    searchAliases: ["diabetes", "dm2", "metformina", "dapagliflozina", "hba1c", "glicemia"],
    cid10: "E11",
    category: "Endocrinológica",
    firstLineSummary:
      "Metformina (pilar em HbA1c < 7,5% sem alto risco cardiorrenal) + estratificação precoce de iSGLT2 / AR GLP-1 em doença cardiovascular, IC, DRC ou obesidade.",
    regimenBadge: "Uso Contínuo",
    pediatricRelevant: false,
    clinicalWarning:
      "Metformina contraindicada se TFG < 30 mL/min (reavaliar entre 30–45) e suspender 48h antes de contraste iodado. Em DCV, IC ou DRC, priorizar iSGLT2 ou AR GLP-1.",
    reference: "Diretriz da Sociedade Brasileira de Diabetes (SBD 2024/2025) e PCDT DM2 — MS.",
    guidelineYear: "2025",
    medications: [
      {
        id: "metformina-500",
        audience: "adult",
        defaultSelected: true,
        lineTag: "1ª linha base",
        name: "Cloridrato de metformina",
        presentation: "500 mg comprimido",
        route: "Oral",
        quantity: "60 comprimidos",
        posology:
          "500 mg 2x ao dia junto às refeições (titular até 1000 mg 2x/dia conforme tolerância e meta de HbA1c)",
        frequencyText: "2x ao dia junto às refeições",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (500 mg) por via oral após o café da manhã e 1 comprimido após o jantar. Uso contínuo.",
      },
      {
        id: "dapagliflozina-10",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Cardiorrenal / iSGLT2",
        name: "Dapagliflozina",
        presentation: "10 mg comprimido",
        route: "Oral",
        quantity: "30 comprimidos",
        posology:
          "10 mg 1x ao dia pela manhã (priorizar se DCV estabelecida, alto RCV, IC ou DRC; checar critérios PCDT/SUS)",
        frequencyText: "1x ao dia pela manhã",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (10 mg) por via oral uma vez ao dia, pela manhã, com ou sem alimentos. Uso contínuo.",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Resistência periférica à insulina associada à disfunção e falência progressiva das células beta pancreáticas, somada a efeito incretínico reduzido.",
          "Cursa com estado inflamatório metabólico que acelera aterosclerose, nefropatia e lesão microvascular.",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Frequentamente assintomático ao diagnóstico (rastreamento oportunístico).",
          "Quando sintomático: poliúria, polidipsia, nictúria, visão turva, infecções fúngicas recorrentes e perda ponderal inexplicada (sinal de insulinopenia).",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Critérios diagnósticos (confirmar com 2 testes alterados ou 1 teste em quadro clássico): glicemia de jejum >= 126 mg/dL, HbA1c >= 6,5%, TOTG 2h >= 200 mg/dL ou glicemia aleatória >= 200 mg/dL com sintomas.",
          "Rastreio inicial de lesão de órgão-alvo: creatinina/TFG-e, relação albumina/creatinina urinária (RAC), perfil lipídico, TGO/TGP e fundoscopia.",
          "Monitorar vitamina B12 periodicamente em uso prolongado de metformina.",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "Pilar não farmacológico contínuo: terapia nutricional, perda de peso (se sobrepeso/obesidade) e atividade física (>= 150 min/semana).",
          "Estratificação SBD 2024/2025: se alto RCV, DCV estabelecida, IC ou DRC, iniciar iSGLT2 (ex.: dapagliflozina/empagliflozina) ou AR GLP-1 independentemente de HbA1c ou uso prévio de metformina.",
          "Se IMC >= 30 kg/m² sem contraindicação: priorizar AR GLP-1 / coagonistas para redução ponderal.",
          "Sem comorbidades cardiorrenais e HbA1c < 7,5%: monoterapia com Metformina; se HbA1c >= 7,5%, considerar terapia dupla inicial; se HbA1c >= 9–10% ou sintomas catabólicos, iniciar insulinoterapia.",
        ],
        callout: {
          tone: "info",
          text: "No SUS, verificar elegibilidade do PCDT DM2 para dispensação gratuita de dapagliflozina (critérios de idade/DCV/IC/DRC) além de metformina, sulfonilureias e insulinas.",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Internação",
        bullets: [
          "Descompensação aguda: Cetoacidose Diabética (náuseas, vômitos, dor abdominal, respiração de Kussmaul, cetonemia) ou Estado Hiperglicêmico Hiperosmolar (desidratação grave, alteração neurológica).",
          "Hipoglicemia grave com rebaixamento de consciência, ou pé diabético com isquemia crítica/infecção profunda.",
        ],
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "Sociedade Brasileira de Diabetes (SBD) — Diretriz Oficial 2024/2025: Manejo da Hiperglicemia no DM2.",
          "Ministério da Saúde / CONITEC — PCDT de Diabetes Mellitus Tipo 2.",
        ],
      },
    ],
  },
  {
    id: "geca",
    name: "Gastroenterocolite Aguda (GECA)",
    searchAliases: ["geca", "diarreia", "gastroenterite", "vomitos", "desidratacao", "sro", "zinco"],
    cid10: "A09",
    category: "Gastrointestinal",
    firstLineSummary:
      "Prevenção/tratamento da desidratação com SRO (Planos A, B ou C) + Ondansetrona VO se vômitos no Plano B + Zinco em menores de 5 anos.",
    regimenBadge: "Reidratação + Antiemético",
    pediatricRelevant: true,
    clinicalWarning:
      "Antidiarreicos (loperamida) e antidopaminérgicos (metoclopramida, domperidona) são contraindicados em crianças. Antibióticos NÃO são rotineiros.",
    reference: "SBP / Ministério da Saúde / SBI — Manejo da Diarreia Aguda (2023/2024).",
    guidelineYear: "2024",
    medications: [
      {
        id: "sro-geca",
        audience: "all",
        defaultSelected: true,
        lineTag: "1ª linha • Planos A/B",
        name: "Sais para Reidratação Oral (SRO)",
        presentation: "Envelope 27,9 g para diluição em 1 L de água",
        route: "Oral",
        quantity: "10 envelopes",
        posology:
          "Oferecer livremente após cada evacuação ou vômito (~10 mL/kg por perda), em pequenos goles frequentes",
        frequencyText: "após cada evacuação ou vômito, em goles frequentes",
        scheduleInterval: "S.O.S",
        durationDays: 5,
        instructions:
          "Diluir 1 envelope em exatamente 1 litro de água filtrada ou fervida. Oferecer em goles pequenos e frequentes após cada evacuação ou vômito. Não adicionar açúcar ou sal.",
      },
      {
        id: "ondansetrona-adulto",
        audience: "adult",
        defaultSelected: true,
        lineTag: "Se vômitos",
        name: "Ondansetrona 8 mg comprimido orodispersível",
        presentation: "8 mg comprimido orodispersível",
        route: "Oral",
        quantity: "10 comprimidos",
        posology: "Dissolver 1 comprimido sob a língua de 8/8h se náuseas ou vômitos (evitar na gestação)",
        frequencyText: "de 8 em 8 horas se náuseas ou vômitos",
        scheduleInterval: "S.O.S",
        durationDays: 2,
      },
      {
        id: "ondansetrona-ped",
        audience: "pediatric",
        pediatricMedId: "ondansetrona-solucao",
        defaultSelected: true,
        lineTag: "Plano B se vômitos",
        name: "Ondansetrona Solução Oral",
        presentation: "0,8 mg/mL (4 mg/5 mL)",
        route: "Oral",
        quantity: "1 frasco",
        posology:
          "0,15 mg/kg/dose (máx 8 mg) se vômitos persistentes dificultarem a TRO (> 6 meses)",
        frequencyText: "de 8 em 8 horas se náuseas ou vômitos",
        scheduleInterval: "S.O.S",
        durationDays: 2,
      },
      {
        id: "simeticona-adulto",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Sintomático opcional",
        name: "Simeticona 75 mg/mL emulsão oral gotas",
        presentation: "75 mg/mL (frasco 15 mL)",
        route: "Oral",
        quantity: "1 frasco (15 mL)",
        posology: "40 gotas via oral de 8/8h em caso de cólicas ou gases",
        frequencyText: "de 8 em 8 horas se cólicas e gases",
        scheduleInterval: "S.O.S",
        durationDays: 3,
      },
      {
        id: "zinco-ped",
        audience: "pediatric",
        defaultSelected: false,
        lineTag: "Suplemento < 5 anos",
        name: "Sulfato de Zinco solução oral",
        presentation: "4 mg de Zn elementar/mL (frasco 100 mL)",
        route: "Oral",
        quantity: "1 frasco",
        posology: "10 mg/dia (<= 6 meses) ou 20 mg/dia (> 6 meses a 5 anos) 1x/dia por 10 a 14 dias",
        frequencyText: "1x ao dia por 10 a 14 dias",
        scheduleInterval: "24/24h",
        durationDays: 14,
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Etiologia majoritariamente viral (rotavírus, norovírus, adenovírus entérico), causando perda hídrica e eletrolítica por diarreia osmótica/secretora.",
          "Agentes bacterianos (Shigella, Salmonella, E. coli enteroinvasiva, Campylobacter) cursam com invasão de mucosa e disenteria.",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        summary: "Classificação clínica obrigatória do estado de hidratação (MS/SBP):",
        bullets: [
          "Sem desidratação (Plano A): alerta, olhos normais, lágrimas presentes, boca úmida, sede normal, sinal da prega ausente.",
          "Desidratação leve/moderada (Plano B — >= 2 sinais): irritado/intranquilo, olhos fundos, sede intensa (bebe avidamente), sinal da prega desaparece lentamente.",
          "Desidratação grave (Plano C): letárgico/comatoso, incapaz de beber, pulso fino/ausente, TEC > 3 s, sinal da prega > 2 s.",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Diagnóstico essencialmente clínico; exames laboratoriais NÃO são indicados na GECA leve não complicada.",
          "Solicitar eletrólitos, gasometria, função renal e coprocultura apenas em desidratação grave (Plano C), disenteria febril, toxemia ou imunossupressão.",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "Plano A (domiciliar): SRO após cada evacuação + manter dieta habitual e aleitamento materno + Zinco por 10–14 dias em < 5 anos (10 mg <= 6m; 20 mg > 6m).",
          "Plano B (TRO na unidade de saúde): SRO 50–100 mL/kg em 4–6h em pequenos goles. Se vômitos persistirem, usar Ondansetrona VO (2 mg 6m–2a; 4 mg > 2a–10a; 8 mg > 30 kg/adulto; evitar na gestação).",
          "Plano C (emergência): expansão venosa imediata com Ringer Lactato ou SF 0,9%.",
          "Antibióticos reservados para disenteria com febre alta/toxemia (ex.: Azitromicina em crianças <= 30 kg; Ciprofloxacino em adultos) ou cólera grave.",
        ],
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Internação",
        bullets: [
          "Letargia, sonolência excessiva ou irritabilidade extrema; incapacidade de ingerir líquidos ou vômitos incoercíveis mesmo após antiemético.",
          "Sinais de choque hipovolêmico, oligúria/anúria (> 6–8h sem diurese), sangue abundante nas fezes ou febre alta persistente.",
        ],
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "SBP / Ministério da Saúde / SBI — Manejo da Diarreia Aguda e Desidratação na Criança e no Adulto (2023/2024).",
        ],
      },
    ],
  },
  {
    id: "has",
    name: "Hipertensão Arterial Sistêmica (HAS)",
    searchAliases: ["hipertensao", "has", "pressao alta", "losartana", "sbc", "meta pressorica"],
    cid10: "I10",
    category: "Cardiovascular",
    firstLineSummary:
      "Meta geral < 130/80 mmHg (Diretriz 2025). 1ª linha com IECA/BRA, BCC ou tiazídicos; considerar combinação fixa precoce conforme estágio e RCV.",
    regimenBadge: "Uso Contínuo",
    pediatricRelevant: false,
    clinicalWarning:
      "Prescrever APENAS UMA das opções abaixo (evitar dupla prescrição de BRA). Dosar creatinina e potássio 2–4 semanas após início/ajuste. Contraindicado na gestação.",
    reference: "Diretriz Brasileira de Hipertensão Arterial 2025 (SBC / SBN / SBH).",
    guidelineYear: "2025",
    medications: [
      {
        id: "losartana-50",
        audience: "adult",
        defaultSelected: true,
        lineTag: "1ª linha • Monoterapia",
        name: "Losartana potássica",
        presentation: "50 mg comprimido",
        route: "Oral",
        quantity: "30 comprimidos",
        posology: "50 mg 1x ao dia pela manhã (titular até 100 mg/dia se necessário)",
        frequencyText: "1x ao dia pela manhã",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (50 mg) por via oral uma vez ao dia, pela manhã. Uso contínuo.",
      },
      {
        id: "losartana-hctz",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Combinação fixa",
        name: "Losartana + Hidroclorotiazida",
        presentation: "50 + 12,5 mg comprimido",
        route: "Oral",
        quantity: "30 comprimidos",
        posology:
          "1 comprimido 1x ao dia pela manhã (opção em combinação fixa inicial se PA muito acima da meta ou alto RCV)",
        frequencyText: "1x ao dia pela manhã",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido por via oral uma vez ao dia, pela manhã. Uso contínuo.",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Elevação sustentada da pressão arterial decorrente de interação entre predisposição genética, ativação do sistema renina-angiotensina-aldosterona, hiperatividade simpática e disfunção endotelial.",
          "Promove remodelamento vascular e lesão progressiva de órgãos-alvo (coração, cérebro, rins e retina).",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Habitualmente assintomática ('doença silenciosa'), diagnosticada por aferição padronizada.",
          "Na suspeita de lesão aguda ou descompensação, investigar dor torácica, dispneia, déficit neurológico focal, alterações visuais ou cefaleia intensa.",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Confirmação diagnóstica com técnica padronizada em consultório e incentivo à MRPA ou MAPA 24h (alvo ambulatorial e residencial < 130/80 mmHg).",
          "Rotina mínima recomendada: creatinina sérica (TFG-e), potássio, glicemia de jejum/HbA1c, perfil lipídico, ácido úrico, exame de urina (EAS/albuminúria) e ECG de 12 derivações.",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "Diretriz Brasileira de HAS 2025: meta pressórica geral < 130/80 mmHg para a maioria dos adultos e idosos (desde que bem tolerada e individualizada por fragilidade).",
          "Medidas não farmacológicas obrigatórias: restrição de sódio, dieta DASH, controle ponderal, atividade física regular e cessação do tabagismo.",
          "1ª linha farmacológica: IECA ou BRA, Bloqueadores dos Canais de Cálcio (anlodipino) e Diuréticos Tiazídicos/similares (hidroclorotiazida, clortalidona, indapamida).",
          "Forte estímulo à terapia combinada inicial em dose fixa (2 classes em 1 comprimido) em estágios mais altos ou alto RCV para vencer inércia terapêutica.",
        ],
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Internação",
        bullets: [
          "Emergência hipertensiva (PA elevada + lesão aguda de órgão-alvo): dor torácica típica (SCA/dissecção aórtica), edema agudo de pulmão, déficit focal (AVC), encefalopatia hipertensiva ou eclâmpsia.",
          "Nesses cenários: encaminhar imediatamente para sala de emergência com anti-hipertensivo venoso titulável (não reduzir PA bruscamente na urgência sem lesão aguda).",
        ],
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "Diretriz Brasileira de Hipertensão Arterial – 2025 (Sociedade Brasileira de Cardiologia / SBN / SBH).",
        ],
      },
    ],
  },
  {
    id: "itu-cistite",
    name: "Infecção Urinária — Cistite Aguda Não Complicada (ITU)",
    searchAliases: ["itu", "cistite", "infeccao urinaria", "nitrofurantoina", "fosfomicina", "disuria"],
    cid10: "N30.0",
    category: "Infectológica",
    firstLineSummary:
      "1ª linha empírica: Nitrofurantoína 100 mg por 5 dias OU Fosfomicina trometamol 3 g em dose única (mulher não gestante sem sinais de pielonefrite).",
    regimenBadge: "Antibiótico + Sintomático",
    pediatricRelevant: false,
    clinicalWarning:
      "Escolher APENAS UM antimicrobiano. Evitar fluoroquinolonas na cistite simples. Colher urocultura ANTES do tratamento em gestantes, homens e suspeita de pielonefrite (não usar nitrofurantoína/fosfomicina em pielonefrite).",
    reference: "Diretrizes SBU / SBI / FEBRASGO / IDSA — Cistite Aguda Não Complicada.",
    guidelineYear: "2024",
    medications: [
      {
        id: "nitrofurantoina-100",
        audience: "adult",
        defaultSelected: true,
        lineTag: "1ª linha • 5 dias",
        name: "Nitrofurantoína",
        presentation: "100 mg cápsula",
        route: "Oral",
        quantity: "20 cápsulas",
        posology: "100 mg de 6/6h (ou macrocristais 12/12h) por 5 dias",
        frequencyText: "de 6 em 6 horas por 5 dias",
        scheduleInterval: "6/6h",
        durationDays: 5,
        instructions:
          "Tomar 1 cápsula (100 mg) por via oral de 6 em 6 horas (após as refeições) durante 5 dias consecutivos. Não usar se TFG < 30 mL/min.",
      },
      {
        id: "fosfomicina-3g",
        audience: "adult",
        defaultSelected: false,
        lineTag: "1ª linha • Dose única",
        name: "Fosfomicina trometamol",
        presentation: "3 g sachê granulado",
        route: "Oral",
        quantity: "1 envelope (3 g)",
        posology: "3 g em dose única à noite após esvaziar a bexiga",
        frequencyText: "dose única",
        scheduleInterval: "Dose Única",
        durationDays: 1,
        instructions:
          "Dissolver todo o conteúdo do sachê em meio copo de água e tomar em dose única à noite antes de deitar, após esvaziar a bexiga.",
      },
      {
        id: "buscopan-composto",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Sintomático opcional",
        name: "Butilbrometo de Escopolamina + Dipirona",
        presentation: "10 mg + 250 mg drágea",
        route: "Oral",
        quantity: "20 drágeas",
        posology: "1 drágea de 8/8h se dor suprapúbica ou cólica",
        frequencyText: "de 8 em 8 horas se dor ou cólica",
        scheduleInterval: "S.O.S",
        durationDays: 3,
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Ascensão de uropatógenos da flora fecal/periuretral para a bexiga; Escherichia coli responde por 75–85% dos casos comunitários não complicados.",
          "Outros agentes incluem Staphylococcus saprophyticus, Klebsiella e Proteus.",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Disúria aguda, polaciúria, urgência miccional, desconforto suprapúbico e ocasionalmente hematúria macroscópica.",
          "Ausência de febre, calafrios, dor lombar ou corrimento/prurido vaginal (que sugerem vaginite ou pielonefrite).",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Em mulheres não gestantes com sintomas típicos de cistite e sem corrimento vaginal, o diagnóstico é clínico — dispensa EAS e urocultura de rotina na Atenção Primária.",
          "Colher urocultura + TSA antes do antibiótico em gestantes, homens, ITU recorrente, falha terapêutica ou sintomas atípicos.",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "1ª linha: Nitrofurantoína 100 mg VO por 5 dias (alta eficácia e baixíssima resistência comunitária; evitar se TFG < 30 mL/min) OU Fosfomicina trometamol 3 g VO em dose única.",
          "Sulfametoxazol-Trimetoprima (3 dias) apenas se resistência local da E. coli documentada < 20%.",
          "Poupar fluoroquinolonas (ciprofloxacino/levofloxacino) para pielonefrite ou casos sem alternativa oral.",
        ],
        callout: {
          tone: "warning",
          text: "Fosfomicina e Nitrofurantoína não atingem concentração adequada no parênquima renal: NUNCA utilizar na suspeita de pielonefrite.",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Internação",
        bullets: [
          "Febre >= 38 °C, calafrios, dor lombar ou punho-percussão (sinal de Giordano) positiva, náuseas e vômitos — caracterizam Pielonefrite Aguda.",
          "Instabilidade hemodinâmica, sepse urinária, obstrução urinária ou gestante febril requerem internação e antibioticoterapia parenteral.",
        ],
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "SBU / SBI / FEBRASGO — Diretrizes Brasileiras de Manejo da Infecção do Trato Urinário.",
          "IDSA — Uncomplicated Cystitis Guidelines.",
        ],
      },
    ],
  },
];
