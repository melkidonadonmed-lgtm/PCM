import type { UnifiedClinicalProtocol } from "../../types";

export const PROTOCOLS_EXTRAS_PART_3: UnifiedClinicalProtocol[] = [
  {
    id: "escabiose-pediculose",
    name: "Escabiose (Sarna) e Pediculose",
    searchAliases: [
      "escabiose",
      "sarna",
      "pediculose",
      "piolho",
      "permetrina",
      "ivermectina",
      "prurido noturno",
      "sarcoptes",
    ],
    cid10: "B86",
    category: "Dermatológica",
    firstLineSummary:
      "Permetrina 5% loção (1ª linha tópica, segura em gestantes e > 2 meses; repetir em 7 dias) ou Ivermectina VO 200 mcg/kg (> 15 kg, não gestante; repetir em 7–14 dias), tratando TODOS os contactantes simultaneamente.",
    regimenBadge: "Escabicida • Tratar Contactantes",
    pediatricRelevant: true,
    clinicalWarning:
      "Tratar TODOS os contactantes domiciliares simultaneamente e higienizar roupas/roupas de cama em água quente ou ensacar por 72h. Ivermectina é CONTRAINDICADA em gestantes e crianças < 15 kg. Prurido residual por 2–4 semanas é esperado e não significa falha terapêutica.",
    reference: "Sociedade Brasileira de Dermatologia (SBD-Derm) / Ministério da Saúde (2024).",
    guidelineYear: "2024",
    medications: [
      {
        id: "permetrina-5-locao",
        audience: "all",
        defaultSelected: true,
        lineTag: "1ª linha tópica • Gestante / > 2m",
        name: "Permetrina 5% loção dermatológica",
        presentation: "50 mg/mL (5%) loção frasco 60 mL",
        route: "Tópica",
        quantity: "2 frascos (60 mL cada)",
        posology:
          "Aplicar em todo o corpo do pescoço aos pés à noite por 8 a 14 horas, retirar no banho pela manhã e repetir obrigatoriamente após 7 dias",
        frequencyText: "aplicação noturna única (8–14h), repetir após 7 dias",
        scheduleInterval: "Dose Única",
        durationDays: 8,
        instructions:
          "Após banho morno e pele seca à noite, aplicar em todo o corpo do pescoço aos pés (incluindo dobras, punhos, espaços interdigitais e sob as unhas; em lactentes incluir couro cabeludo poupando olhos/boca). Deixar agir 8 a 14 horas, enxaguar pela manhã e repetir em 7 dias.",
      },
      {
        id: "ivermectina-6-escabiose",
        audience: "all",
        defaultSelected: false,
        lineTag: "1ª linha VO • > 15 kg / Não gestante",
        name: "Ivermectina",
        presentation: "6 mg comprimido",
        route: "Oral",
        quantity: "4 comprimidos",
        posology:
          "200 mcg/kg em dose única VO (aprox. 1 comprimido de 6 mg para cada 30 kg), repetir em 7 a 14 dias (CI em gestantes e < 15 kg)",
        frequencyText: "dose única oral, repetir após 7 a 14 dias",
        scheduleInterval: "Dose Única",
        durationDays: 14,
        instructions:
          "Tomar a dose calculada pelo peso (200 mcg/kg; ex.: 60 kg = 2 comprimidos de 6 mg) em dose única com água e repetir exatamente a mesma dose após 7 a 14 dias. Contraindicado em gestantes e crianças < 15 kg.",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Escabiose é causada pelo ácaro Sarcoptes scabiei var. hominis, transmitido por contato pele a pele prolongado (domiciliar ou sexual); a fêmea escava túneis no estrato córneo.",
          "A reação inflamatória e o prurido decorrem de hipersensibilidade tardia aos antígenos do ácaro e seus ovos, surgindo 2–6 semanas após a primoinfecção.",
          "Pediculose do couro cabeludo é causada pelo Pediculus humanus capitis, transmitido por contato direto cabeça-cabeça; recomenda-se permetrina tópica 1% e remoção mecânica de lêndeas com pente fino.",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Prurido intenso com piora característica no período noturno e relato de familiares ou parceiros com sintomas semelhantes.",
          "Pápulas eritematosas, escoriações e túneis acarinos em espaços interdigitais das mãos, face volar dos punhos, axilas, região periumbilical, mamilos, nádegas e genitália masculina.",
          "Em lactentes e crianças pequenas, lesões frequentemente acometem palmas, plantas, face e couro cabeludo.",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Diagnóstico é clínico na imensa maioria dos casos (tríade: prurido noturno + topografia típica + epidemiologia domiciliar).",
          "Dermatoscopia (sinal da asa-delta/triângulo escuro na extremidade do túnel) ou raspado cutâneo com microscopia direta auxiliam em quadros atípicos ou sarna crostosa.",
          "Avaliar sinais de infecção bacteriana secundária (impetiginização por S. aureus / S. pyogenes).",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica e Controle Ambiental",
        bullets: [
          "1ª linha tópica (todas as idades > 2 meses e gestantes): Permetrina loção 5% à noite por 8–14h, repetida obrigatoriamente no 7º dia (para eliminar ninfas eclodidas de ovos).",
          "1ª linha oral (> 15 kg e não gestantes): Ivermectina 200 mcg/kg VO dose única, repetida em 7–14 dias (preferível em surtos institucionais ou dificuldade de aplicação tópica).",
          "Lactentes < 2 meses: enxofre precipitado 5–10% em pasta d'água/vaselina por 3 noites consecutivas.",
          "Medida obrigatória: tratar TODOS os contactantes domiciliares no mesmo dia e lavar roupas, toalhas e roupas de cama em água quente (>= 60 °C) ou ensacar hermeticamente por 72 horas.",
        ],
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Armadilhas Clínicas",
        bullets: [
          "Placas hiperceratóticas e crostosas difusas com altíssima carga parasitária em idosos institucionalizados ou imunossuprimidos (escabiose crostosa/norueguesa — exige isolamento de contato e esquema combinado repetido).",
          "Celulite, abscessos ou impetiginização extensa secundária à escoriação (tratar com antibiótico sistêmico apropriado).",
          "Prurido residual por 2 a 4 semanas após tratamento correto é esperado (reação de hipersensibilidade) — controlar com hidratante e anti-histamínico/corticoide tópico leve, evitando retratamentos abusivos.",
        ],
        callout: {
          tone: "warning",
          text: "Falha terapêutica quase sempre decorre de não tratar todos os contactantes simultaneamente ou de esquecer a segunda dose/aplicação em 7 dias. Não prescrever Ivermectina a gestantes ou crianças < 15 kg.",
        },
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "Sociedade Brasileira de Dermatologia (SBD-Derm) — Recomendações para Diagnóstico e Tratamento da Escabiose e Pediculose (2024).",
          "Ministério da Saúde — Guia de Vigilância em Saúde / Dermatologia na Atenção Básica.",
          "International Alliance for the Control of Scabies (IACS) — Consensus Criteria.",
        ],
      },
    ],
  },
  {
    id: "gota-aguda",
    name: "Gota Aguda e Hiperuricemia",
    searchAliases: [
      "gota",
      "acido urico",
      "hiperuricemia",
      "podagra",
      "colchicina",
      "alopurinol",
      "naproxeno",
      "monoartrite",
    ],
    cid10: "M10.9",
    category: "Reumatológica",
    firstLineSummary:
      "Crise aguda: Colchicina em baixa dose, AINE (Naproxeno) ou corticoide VO (Prednisona 5d, preferível se DRC/úlcera). Manutenção: Alopurinol titulado (alvo ácido úrico < 6 mg/dL) com profilaxia de crises.",
    regimenBadge: "Crise + Redutor de Urato • SBR",
    pediatricRelevant: false,
    clinicalWarning:
      "NUNCA suspender alopurinol já em uso durante uma crise aguda. Sempre associar profilaxia de crises (Colchicina 0,5 mg/dia por 3–6 meses) ao iniciar terapia redutora de urato. Em monoartrite aguda febril, descartar artrite séptica por punção articular.",
    reference: "Sociedade Brasileira de Reumatologia (SBR) / ACR — Management of Gout (2024).",
    guidelineYear: "2024",
    medications: [
      {
        id: "colchicina-0-5-gota",
        audience: "adult",
        defaultSelected: true,
        lineTag: "1ª linha crise • Baixa dose",
        name: "Colchicina",
        presentation: "0,5 mg comprimido",
        route: "Oral",
        quantity: "20 comprimidos",
        posology:
          "1 mg (2 comp) imediato + 0,5 mg (1 comp) após 1 hora no 1º dia; a partir do 2º dia, 0,5 mg de 12/12h até melhora (não exceder dose baixa; reduzir em DRC)",
        frequencyText: "ataque baixa dose no 1º dia, depois 0,5 mg 12/12h",
        scheduleInterval: "12/12h",
        durationDays: 5,
        instructions:
          "No 1º dia (idealmente nas primeiras 24–36h da crise), tomar 2 comprimidos (1 mg) juntos e mais 1 comprimido (0,5 mg) após 1 hora. Nos dias seguintes, tomar 1 comprimido (0,5 mg) de 12 em 12 horas até resolução da dor. Suspender se diarreia intensa.",
      },
      {
        id: "naproxeno-500-gota",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Alternativa crise • AINE",
        name: "Naproxeno",
        presentation: "500 mg comprimido",
        route: "Oral",
        quantity: "14 comprimidos",
        posology:
          "500 mg de 12/12h após refeições por 5 a 7 dias (apenas se TFG normal e sem risco GI/CV elevado)",
        frequencyText: "de 12 em 12 horas após as refeições por 5 a 7 dias",
        scheduleInterval: "12/12h",
        durationDays: 7,
        instructions:
          "Tomar 1 comprimido (500 mg) por via oral de 12 em 12 horas após as refeições durante 5 a 7 dias. Evitar em doença renal crônica ou úlcera péptica.",
      },
      {
        id: "prednisona-gota",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Alternativa crise • DRC / Úlcera",
        name: "Prednisona",
        presentation: "20 mg comprimido",
        route: "Oral",
        quantity: "10 comprimidos",
        posology:
          "30 a 40 mg (1,5 a 2 comp) 1x ao dia pela manhã por 5 dias (preferível em DRC, úlcera péptica ou contraindicação a AINE/colchicina)",
        frequencyText: "1x ao dia pela manhã por 5 dias",
        scheduleInterval: "24/24h",
        durationDays: 5,
        instructions:
          "Tomar 2 comprimidos (40 mg) por via oral uma vez ao dia, pela manhã, após o café, por 5 dias.",
      },
      {
        id: "alopurinol-100-gota",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Manutenção • Redutor de urato",
        name: "Alopurinol",
        presentation: "100 mg comprimido",
        route: "Oral",
        quantity: "30 comprimidos",
        posology:
          "Iniciar 100 mg 1x ao dia (50 mg se TFG < 30 mL/min) e titular a cada 2–4 semanas até ácido úrico < 6 mg/dL (< 5 mg/dL se tofos); manter profilaxia com colchicina",
        frequencyText: "1x ao dia após refeição",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (100 mg) por via oral uma vez ao dia após o almoço, ajustando a dose conforme exames de ácido úrico. Não interromper durante crises futuras. Uso contínuo.",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Deposição intra-articular e periarticular de cristais de urato monossódico desencadeada por hiperuricemia sustentada (> 6,8 mg/dL — limite de solubilidade).",
          "Ativação do inflamassoma NLRP3 com liberação maciça de IL-1beta gera sinovite aguda intensa e autolimitada.",
          "Fatores precipitantes incluem álcool (especialmente cerveja e destilados), dieta rica em purinas/frutose, diuréticos tiazídicos/de alça, desidratação, traumas e início abrupto de redutores de urato.",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Monoartrite aguda de início súbito (pico em < 24h), com dor intensa, eritema vivo, calor e edema — classicamente na 1ª metatarsofalângica (podagra), tornozelo ou joelho.",
          "Episódios recorrentes não tratados evoluem para gota poliarticular crônica e formação de tofos gotosos (hélice auricular, olécrano, dedos).",
          "Frequentemente associada a síndrome metabólica, hipertensão, obesidade, DM2 e doença renal crônica.",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Padrão-ouro diagnóstico: artrocentese com identificação de cristais de urato monossódico (em forma de agulha, birrefringência fortemente negativa) e exclusão de infecção (Gram e cultura).",
          "Ácido úrico sérico PODE estar normal durante a crise aguda (efeito uricosúrico inflamatório) — repetir 2 a 4 semanas após resolução.",
          "Solicitar função renal (creatinina/TFG), hemograma, PCR, glicemia e perfil lipídico; ultrassonografia articular pode evidenciar sinal do duplo contorno.",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "Crise aguda (iniciar nas primeiras 24h): escolher UMA opção conforme comorbidades — Colchicina baixa dose (1 mg + 0,5 mg após 1h no dia 1; depois 0,5 mg 12/12h), AINE em dose plena (Naproxeno 500 mg 12/12h) ou Prednisona 30–40 mg/dia por 5 dias.",
          "Terapia redutora de urato (Alopurinol, iniciar 100 mg/dia e titular): indicada em >= 2 crises/ano, tofos, dano radiográfico ou nefrolitíase por ácido úrico — alvo < 6 mg/dL (< 5 mg/dL se tofos).",
          "NUNCA suspender alopurinol já em uso durante a crise. Ao iniciar/titular alopurinol, prescrever profilaxia de crises (Colchicina 0,5 mg/dia por 3 a 6 meses).",
          "Revisar medicamentos hiperuricemiantes (trocar hidroclorotiazida por losartana/anlodipino quando possível) e orientar hidratação e redução de álcool/purinas.",
        ],
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Diagnóstico Diferencial",
        bullets: [
          "Monoartrite aguda acompanhada de febre alta, calafrios, toxemia, imunossupressão ou prótese articular — SEMPRE descartar ARTRITE SÉPTICA com artrocentese de urgência.",
          "Rash cutâneo, febre, eosinofilia ou alteração hepática após início de alopurinol (síndrome de hipersensibilidade ao alopurinol / DRESS — suspender imediatamente).",
          "Diarreia aquosa profusa, vômitos ou citopenias por toxicidade de colchicina (atenção a interações com claritromicina e insuficiência renal).",
        ],
        callout: {
          tone: "danger",
          text: "Toda monoartrite aguda com febre ou suspeita infecciosa exige punção articular imediata para excluir artrite séptica — gota e infecção bacteriana podem coexistir na mesma articulação.",
        },
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "Sociedade Brasileira de Reumatologia (SBR) — Diretrizes Brasileiras para o Diagnóstico e Tratamento da Gota.",
          "American College of Rheumatology (ACR) — Guideline for the Management of Gout (atualizações 2024).",
          "EULAR — Evidence-Based Recommendations for the Management of Gout.",
        ],
      },
    ],
  },
  {
    id: "insuficiencia-cardiaca-icfer",
    name: "Insuficiência Cardíaca com FE Reduzida (ICFER — Terapia Quádrupla)",
    searchAliases: [
      "insuficiencia cardiaca",
      "icfer",
      "ic",
      "sacubitril",
      "valsartana",
      "enalapril",
      "bisoprolol",
      "carvedilol",
      "espironolactona",
      "dapagliflozina",
      "furosemida",
    ],
    cid10: "I50.9",
    category: "Cardiovascular",
    firstLineSummary:
      "Terapia Quádrupla modificadora de mortalidade (SBC 2024/2025): INRA (Sacubitril/Valsartana) ou IECA (Enalapril) + Betabloqueador (Bisoprolol/Carvedilol) + Antagonista Mineralocorticoide (Espironolactona) + iSGLT2 (Dapagliflozina), além de Furosemida se congestão.",
    regimenBadge: "Terapia Quádrupla • SBC",
    pediatricRelevant: false,
    clinicalWarning:
      "NUNCA associar Sacubitril/Valsartana com IECA — exige intervalo obrigatório de 36 horas de washout pelo risco de angioedema potencialmente fatal. Monitorar potássio (K+) e creatinina 1–2 semanas após início/titulação; iniciar betabloqueador somente com paciente euvolêmico.",
    reference: "Diretriz Brasileira de Insuficiência Cardíaca Crônica e Aguda — SBC (2024/2025).",
    guidelineYear: "2025",
    medications: [
      {
        id: "enalapril-10-ic",
        audience: "adult",
        defaultSelected: true,
        lineTag: "Pilar 1 • IECA / SUS",
        name: "Maleato de Enalapril",
        presentation: "10 mg comprimido",
        route: "Oral",
        quantity: "60 comprimidos",
        posology:
          "2,5 a 10 mg de 12/12h (titular até 10–20 mg 12/12h conforme PA, K+ e creatinina; NUNCA associar com Sacubitril/Valsartana)",
        frequencyText: "de 12 em 12 horas",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (10 mg) por via oral de 12 em 12 horas (iniciar 2,5–5 mg 12/12h se PA limítrofe). Uso contínuo.",
      },
      {
        id: "sacubitril-valsartana-24-26",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Pilar 1 • INRA (36h pós-IECA)",
        name: "Sacubitril + Valsartana",
        presentation: "24 mg + 26 mg comprimido revestido",
        route: "Oral",
        quantity: "60 comprimidos",
        posology:
          "24/26 mg de 12/12h (respeitar washout obrigatório de 36h após última dose de IECA; titular até 97/103 mg 12/12h)",
        frequencyText: "de 12 em 12 horas",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (24/26 mg) por via oral de 12 em 12 horas. ATENÇÃO: aguardar obrigatoriamente 36 horas após a última dose de qualquer IECA antes de iniciar. Uso contínuo.",
      },
      {
        id: "bisoprolol-2-5-ic",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Pilar 2 • Betabloqueador",
        name: "Hemifumarato de Bisoprolol",
        presentation: "2,5 mg comprimido revestido",
        route: "Oral",
        quantity: "30 comprimidos",
        posology:
          "1,25 a 2,5 mg 1x ao dia pela manhã (iniciar apenas paciente euvolêmico; titular a cada 2 semanas até 10 mg/dia)",
        frequencyText: "1x ao dia pela manhã",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (2,5 mg) ou meio comprimido (1,25 mg) por via oral uma vez ao dia pela manhã, conforme tolerância de FC e PA. Uso contínuo.",
      },
      {
        id: "carvedilol-3-125-ic",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Pilar 2 • Betabloqueador alt.",
        name: "Carvedilol",
        presentation: "3,125 mg comprimido",
        route: "Oral",
        quantity: "60 comprimidos",
        posology:
          "3,125 mg de 12/12h com alimentos (iniciar euvolêmico; titular até 25 mg 12/12h; não associar com bisoprolol)",
        frequencyText: "de 12 em 12 horas junto às refeições",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (3,125 mg) por via oral de 12 em 12 horas junto às refeições para reduzir hipotensão postural. Uso contínuo.",
      },
      {
        id: "espironolactona-25-ic",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Pilar 3 • ARM (K+ < 5,0)",
        name: "Espironolactona",
        presentation: "25 mg comprimido",
        route: "Oral",
        quantity: "30 comprimidos",
        posology:
          "25 mg 1x ao dia pela manhã (indicada se K+ < 5,0 mEq/L e TFG > 30 mL/min; monitorar eletrólitos)",
        frequencyText: "1x ao dia pela manhã",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (25 mg) por via oral uma vez ao dia pela manhã. Realizar controle laboratorial de potássio e creatinina em 1 a 2 semanas. Uso contínuo.",
      },
      {
        id: "dapagliflozina-10-ic",
        audience: "adult",
        defaultSelected: true,
        lineTag: "Pilar 4 • iSGLT2 (com/sem DM)",
        name: "Dapagliflozina",
        presentation: "10 mg comprimido revestido",
        route: "Oral",
        quantity: "30 comprimidos",
        posology:
          "10 mg 1x ao dia pela manhã (reduz mortalidade e internações por IC independentemente de diabetes; TFG >= 20 mL/min)",
        frequencyText: "1x ao dia pela manhã",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (10 mg) por via oral uma vez ao dia pela manhã, com ou sem alimentos. Uso contínuo.",
      },
      {
        id: "furosemida-40-ic",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Sintomático • Congestão",
        name: "Furosemida",
        presentation: "40 mg comprimido",
        route: "Oral",
        quantity: "30 comprimidos",
        posology:
          "40 mg 1x ao dia pela manhã (ou 12/12h se congestão importante; ajustar à menor dose que mantenha euvolemia)",
        frequencyText: "1x ao dia pela manhã",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (40 mg) por via oral pela manhã para controle de retenção hídrica/inchaço. Monitorar peso diário.",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "ICFER (FEVE <= 40%) caracteriza-se por disfunção sistólica ventricular esquerda com hiperativação neuro-hormonal mal-adaptativa (SRAA e sistema nervoso simpático).",
          "Etiologias predominantes no Brasil incluem doença arterial coronariana isquêmica, cardiopatia hipertensiva, doença de Chagas, miocardiopatia dilatada idiopática/alcoólica e valvopatias.",
          "O bloqueio simultâneo das 4 vias (SRAA/neprilisina, adrenérgica, mineralocorticoide e SGLT2) promove remodelamento reverso e redução aditiva de mortalidade.",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Congestão pulmonar/sistêmica: dispneia aos esforços, ortopneia, dispneia paroxística noturna, estase jugular, refluxo hepatojugular, crepitações pulmonares e edema de membros inferiores.",
          "Baixo débito: fadiga, intolerância ao exercício, extremidades frias, hipotensão e oligúria.",
          "Classificar classe funcional NYHA (I a IV) e perfil clínico-hemodinâmico (A: quente-seco; B: quente-úmido; C: frio-úmido; L: frio-seco).",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Ecocardiograma transtorácico é essencial para confirmar FEVE <= 40%, avaliar câmaras, função diastólica, valvopatias e pressão pulmonar.",
          "Peptídeos natriuréticos (BNP >= 35 pg/mL ou NT-proBNP >= 125 pg/mL no ambulatório) apoiam diagnóstico e estratificação prognóstica.",
          "Exames laboratoriais obrigatórios: creatinina/TFG, sódio, potássio, hemograma, ferritina e saturação de transferrina (tratar ferropenia), TSH, HbA1c, sorologia para Chagas, ECG e radiografia de tórax.",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica (Terapia Quádrupla)",
        bullets: [
          "Instituir precocemente os 4 pilares modificadores de prognóstico em doses baixas e titular progressivamente até as doses-alvo toleradas: (1) INRA (Sacubitril/Valsartana) ou IECA (Enalapril), (2) Betabloqueador (Bisoprolol, Carvedilol ou Succinato de Metoprolol), (3) ARM (Espironolactona) e (4) iSGLT2 (Dapagliflozina ou Empagliflozina).",
          "Diuréticos de alça (Furosemida) são fundamentais para alívio sintomático de congestão, mas não substituem os 4 pilares.",
          "Medidas não farmacológicas: pesagem diária em jejum (alertar se ganho > 2 kg em 3 dias), restrição de sódio moderada, vacinação (Influenza/Pneumocócica/COVID-19), reabilitação cardíaca e evitar AINEs/glitazonas/bloqueadores de canal de cálcio não di-hidropiridínicos.",
        ],
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Internação",
        bullets: [
          "Dispneia em repouso, ortopneia refratária, edema agudo de pulmão ou dessaturação (SpO2 < 90%).",
          "Sinais de má perfusão/choque cardiogênico (PA sistólica < 90 mmHg, extremidades frias, oligúria, sonolência ou lactato elevado).",
          "Síncope, taquiarritmias/bradiarritmias sintomáticas, dor torácica isquêmica ou hipercalemia grave (K+ >= 5,5–6,0 mEq/L).",
        ],
        callout: {
          tone: "danger",
          text: "Regra absoluta de segurança: JAMAIS coadministrar Sacubitril/Valsartana com IECA — cumprir washout rigoroso de 36 horas entre ambos para evitar angioedema grave de vias aéreas.",
        },
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "Sociedade Brasileira de Cardiologia (SBC) — Atualização da Diretriz Brasileira de Insuficiência Cardíaca Crônica e Aguda (2024/2025).",
          "ESC — Focused Update of the Guidelines for the Diagnosis and Treatment of Acute and Chronic Heart Failure.",
          "AHA/ACC/HFSA — Guideline for the Management of Heart Failure.",
        ],
      },
    ],
  },
];
