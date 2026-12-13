import type { UnifiedClinicalProtocol } from "../../types";

export const PROTOCOLS_OBSTETRICS_URO: UnifiedClinicalProtocol[] = [
  {
    id: "incontinencia-urinaria",
    name: "Incontinência Urinária (Esforço, Urgência e Mista)",
    searchAliases: [
      "incontinencia urinaria",
      "bexiga hiperativa",
      "urgencia miccional",
      "esforco",
      "mirabegrona",
      "solifenacina",
      "oxibutinina",
      "tmap",
      "assoalho pelvico",
    ],
    cid10: "N39.3",
    category: "Ginecológica",
    firstLineSummary:
      "Terapia conservadora obrigatória em 1ª linha (TMAP/fisioterapia pélvica, treino vesical e ajustes comportamentais) + Estriol vaginal na pós-menopausa; na Bexiga Hiperativa refratária, Mirabegrona 50 mg/dia (preferível em idosos) ou antimuscarínico seletivo.",
    regimenBadge: "Fisioterapia Pélvica + Bexiga Hiperativa",
    pediatricRelevant: false,
    clinicalWarning:
      "Descartar ITU e resíduo pós-miccional elevado antes de iniciar farmacoterapia. Antimuscarínicos são contraindicados em glaucoma de ângulo fechado não tratado e retenção urinária; evitar Oxibutinina em idosos pelo risco de carga anticolinérgica, quedas e delirium.",
    reference:
      "FEBRASGO / SBU / ICS — Diretrizes de Incontinência Urinária e Bexiga Hiperativa.",
    guidelineYear: "2024",
    medications: [
      {
        id: "mirabegrona-50",
        audience: "adult",
        defaultSelected: true,
        lineTag: "1ª linha BH • Preferível em idosos",
        name: "Mirabegrona",
        presentation: "50 mg comprimido de liberação prolongada",
        route: "Oral",
        quantity: "30 comprimidos",
        posology: "50 mg VO 1x ao dia (agonista beta-3 adrenérgico; sem carga anticolinérgica)",
        frequencyText: "1x ao dia de uso contínuo",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (50 mg) por via oral uma vez ao dia, inteiro, sem partir ou mastigar, com ou sem alimentos. Aferir pressão arterial periodicamente (evitar se HAS grave não controlada >= 180/110 mmHg).",
      },
      {
        id: "solifenacina-5",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Alternativa BH • Antimuscarínico",
        name: "Succinato de Solifenacina",
        presentation: "5 mg comprimido revestido",
        route: "Oral",
        quantity: "30 comprimidos",
        posology: "5 mg VO 1x ao dia (pode titular até 10 mg/dia se tolerado e resposta parcial)",
        frequencyText: "1x ao dia de uso contínuo",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (5 mg) por via oral uma vez ao dia. Contraindicado em retenção urinária, retenção gástrica grave e glaucoma de ângulo fechado não tratado.",
      },
      {
        id: "oxibutinina-5",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Alternativa • Evitar em idosos",
        name: "Cloridrato de Oxibutinina",
        presentation: "5 mg comprimido",
        route: "Oral",
        quantity: "60 comprimidos",
        posology:
          "5 mg VO de 12/12h (ou 8/8h); evitar em idosos pelo alto risco de carga anticolinérgica e delirium",
        frequencyText: "de 12 em 12 horas",
        scheduleInterval: "12/12h",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (5 mg) por via oral de 12 em 12 horas. Atenção a boca seca, constipação, turvação visual e sonolência; suspender imediatamente se confusão mental ou retenção urinária.",
      },
      {
        id: "estriol-creme-iu",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Adjuvante • Pós-menopausa / SGM",
        name: "Estriol creme vaginal",
        presentation: "1 mg/g creme vaginal (bisnaga 50 g + aplicador)",
        route: "Tópica",
        quantity: "1 bisnaga",
        posology:
          "1 aplicador (0,5 mg) via vaginal à noite por 14 dias; depois manutenção 2x por semana",
        frequencyText: "1x à noite por 14 dias, depois 2x por semana",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Aplicar 1 dose (0,5 mg) profundamente por via vaginal, à noite ao deitar, diariamente nas primeiras 2 semanas e, após, manter 2 noites por semana para melhora do trofismo urogenital.",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Incontinência Urinária de Esforço (IUE): perda involuntária aos esforços (tosse, espirro, riso, exercício) por hipermobilidade uretral ou deficiência esfincteriana intrínseca.",
          "Incontinência Urinária de Urgência (IUU) / Bexiga Hiperativa (BH): urgência miccional súbita, com ou sem perda, geralmente acompanhada de polaciúria e noctúria, associada à hiperatividade do músculo detrusor.",
          "Incontinência Urinária Mista (IUM): associação de componentes de esforço e urgência; muito prevalente em mulheres climatéricas e idosas.",
          "Fatores de risco: multiparidade, parto vaginal traumático, hipoestrogenismo pós-menopausa, obesidade, tosse crônica, constipação intestinal e cirurgias pélvicas prévias.",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Caracterizar mecanismo desencadeante (esforço físico versus desejo imperioso de urinar), frequência miccional diurna, noctúria, volume das perdas e uso de absorventes.",
          "Investigar causas reversíveis (mnemônico DIAPPERS em idosos): delirium, infecção urinária, vaginite atrófica, fármacos (diuréticos, alfabloqueadores, sedativos), poliúria (DM descompensado), restrição de mobilidade e impactação fecal.",
          "Exame físico: avaliação ginecológica/urológica com teste de esforço (tosse com bexiga confortavelmente cheia), avaliação de prolapso de órgãos pélvicos, trofismo vaginal e força da musculatura do assoalho pélvico.",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "EAS (urina tipo I) e urocultura obrigatórios na avaliação inicial para excluir infecção do trato urinário e hematúria.",
          "Diário miccional de 3 dias (ingesta hídrica, horários, volumes urinados e episódios de urgência/perda): ferramenta essencial de diagnóstico e acompanhamento.",
          "Medida do resíduo pós-miccional (ultrassonografia vesical ou cateterismo) obrigatória antes de iniciar antimuscarínicos em idosos, diabéticos, neuropatas ou sintomas obstrutivos.",
          "Estudo urodinâmico NÃO é obrigatório na IU não complicada de 1ª linha; reservar para falha terapêutica, pré-operatório de IUE complicada, cirurgia prévia ou doença neurológica.",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "1ª linha conservadora obrigatória (todas as formas): Treinamento dos Músculos do Assoalho Pélvico (TMAP / fisioterapia pélvica supervisionada por >= 12 semanas), treino vesical (aumento progressivo do intervalo miccional), redução ponderal, controle de constipação e restrição de irritantes vesicais (cafeína, álcool, refrigerantes).",
          "Pós-menopausa com Síndrome Geniturinária (SGM): associar estrogênio tópico vaginal (Estriol 1 mg/g ou Promestrieno 10 mg/g), que reduz urgência, disúria e ITU de repetição.",
          "Farmacoterapia para IUU / Bexiga Hiperativa refratária à terapia comportamental: Mirabegrona 50 mg/dia (agonista beta-3; preferível em idosos e risco de comprometimento cognitivo) OU antimuscarínico seletivo (Solifenacina 5–10 mg/dia ou Tolterodina); evitar Oxibutinina em idosos pela elevada carga anticolinérgica.",
          "IUE refratária ao tratamento conservador (ou com prolapso significativo): encaminhar à Uroginecologia ou Urologia para avaliação cirúrgica (sling suburetral sintético ou autólogo).",
        ],
        callout: {
          tone: "warning",
          text: "Não prescrever antimuscarínicos sem descartar ITU e retenção urinária (resíduo pós-miccional elevado); contraindicação formal em glaucoma de ângulo fechado não tratado.",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Encaminhamento",
        bullets: [
          "Hematúria macroscópica ou microscópica persistente na ausência de ITU (investigar neoplasia urotelial).",
          "Dor pélvica/vesical persistente, massa pélvica palpável, prolapso além do hímen ou suspeita de fístula urogenital (perda contínua pós-cirurgia/parto).",
          "Retenção urinária aguda ou resíduo pós-miccional persistentemente elevado (> 150–200 mL) e déficits neurológicos novos (suspeita de bexiga neurogênica / lesão medular).",
        ],
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "FEBRASGO — Protocolo Clínico de Incontinência Urinária na Mulher e Bexiga Hiperativa (2024).",
          "Sociedade Brasileira de Urologia (SBU) — Diretrizes em Disfunções Miccionais e Bexiga Hiperativa.",
          "International Continence Society (ICS) / EAU — Guidelines on Non-neurogenic Female LUTS (2024).",
        ],
      },
    ],
  },
  {
    id: "pre-eclampsia",
    name: "Pré-Eclâmpsia e Hipertensão Gestacional",
    searchAliases: [
      "pre eclampsia",
      "pre-eclampsia",
      "eclampsia",
      "hellp",
      "hipertensao gestacional",
      "metildopa",
      "nifedipino",
      "sulfato de magnesio",
      "zuspan",
      "pritchard",
      "aas gestacao",
    ],
    cid10: "O14.9",
    category: "Obstétrica",
    firstLineSummary:
      "Prevenção em alto risco (12–16 até 36 sem): AAS 100–150 mg/noite (+ Carbonato de Cálcio conforme protocolo MS em baixa ingesta). Manutenção PA: Metildopa ou Nifedipino retard. Crise >= 160/110 mmHg: Nifedipino 10 mg VO (NUNCA sublingual) e Sulfato de Magnésio na gravidade/eclâmpsia.",
    regimenBadge: "Prevenção + Anti-hipertensivo + MgSO4",
    pediatricRelevant: false,
    clinicalWarning:
      "IECA e BRA são ABSOLUTAMENTE CONTRAINDICADOS na gestação. NUNCA usar Nifedipino sublingual ou mastigado (risco de hipotensão grave e sofrimento fetal). Sinais de gravidade, iminência de eclâmpsia ou síndrome HELLP exigem Sulfato de Magnésio imediato e transferência hospitalar obstétrica.",
    reference:
      "FEBRASGO / RBEHG (2023–2024) / Ministério da Saúde — Manual de Gestação de Alto Risco e Pré-Eclâmpsia.",
    guidelineYear: "2024",
    medications: [
      {
        id: "aas-100-pe",
        audience: "adult",
        defaultSelected: true,
        lineTag: "Prevenção alto risco • 12–36 sem",
        name: "Ácido Acetilsalicílico (AAS)",
        presentation: "100 mg comprimido",
        route: "Oral",
        quantity: "30 comprimidos",
        posology:
          "100 a 150 mg VO 1x ao dia à noite, iniciar idealmente entre 12 e 16 semanas e manter até 36 semanas de gestação",
        frequencyText: "1x ao dia à noite até a 36ª semana",
        scheduleInterval: "24/24h",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (100 mg; ou 150 mg conforme estratificação obstétrica) por via oral à noite ao deitar, da 12ª–16ª semana até a 36ª semana de gestação, para profilaxia de pré-eclâmpsia.",
      },
      {
        id: "carbonato-calcio-500-pe",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Prevenção MS • Baixa ingesta cálcio",
        name: "Carbonato de Cálcio",
        presentation: "500 mg de cálcio elementar (1250 mg de carbonato de cálcio) comprimido",
        route: "Oral",
        quantity: "60 comprimidos",
        posology:
          "500 mg de cálcio elementar VO 2 a 3x/dia (1000 a 1500 mg/dia) junto às refeições em gestantes com baixa ingesta dietética (espaçar >= 2h do sulfato ferroso)",
        frequencyText: "de 12 em 12 horas (ou 8/8h) junto às refeições",
        scheduleInterval: "12/12h",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (500 mg de cálcio elementar) por via oral 2 a 3 vezes ao dia junto às refeições (1000 a 1500 mg/dia conforme protocolo do MS). Não tomar no mesmo horário do sulfato ferroso (intervalo mínimo de 2 horas).",
      },
      {
        id: "metildopa-250-pe",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Manutenção PA • 1ª escolha VO",
        name: "Metildopa",
        presentation: "250 mg comprimido revestido",
        route: "Oral",
        quantity: "90 comprimidos",
        posology:
          "250 mg VO de 8/8h (início habitual 750 mg/dia; titular conforme PA até 2000–3000 mg/dia divididos em 3–4 tomadas)",
        frequencyText: "de 8 em 8 horas",
        scheduleInterval: "8/8h",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (250 mg) por via oral de 8 em 8 horas para controle pressórico na gestação. Monitorar pressão arterial regularmente e não suspender sem orientação obstétrica.",
      },
      {
        id: "nifedipino-retard-pe",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Manutenção PA • Retard / OROS",
        name: "Nifedipino Retard (ou OROS)",
        presentation: "20 mg comprimido de liberação prolongada (ou 30 mg OROS)",
        route: "Oral",
        quantity: "60 comprimidos",
        posology:
          "20 mg VO de 12/12h (ou 30 mg OROS 1x/dia; dose máxima 120 mg/dia), deglutir inteiro",
        frequencyText: "de 12 em 12 horas",
        scheduleInterval: "12/12h",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (20 mg) por via oral de 12 em 12 horas, inteiro, sem partir ou mastigar. Opção de manutenção isolada ou associada à Metildopa quando PA >= 140/90 mmHg.",
      },
      {
        id: "nifedipino-10-crise-pe",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Crise PA >= 160/110 • VO (NUNCA SL)",
        name: "Nifedipino 10 mg (liberação imediata)",
        presentation: "10 mg cápsula ou comprimido de liberação imediata",
        route: "Oral",
        quantity: "4 comprimidos (uso em urgência)",
        posology:
          "10 mg VO deglutido com água (NUNCA sublingual nem mastigado!); reavaliar PA em 20–30 min e repetir 10–20 mg VO se PA >= 160/110 mmHg (máx 30–50 mg na 1ª hora)",
        frequencyText: "dose de urgência VO com monitorização pressórica e fetal",
        scheduleInterval: "S.O.S",
        durationDays: 1,
        instructions:
          "Administrar 10 mg por via oral DEGLUTIDO INTEIRO com água (NUNCA furar, mastigar ou usar via sublingual). Reavaliar PA a cada 20 minutos; meta de redução segura para 140–155 / 90–100 mmHg, evitando queda abrupta.",
      },
      {
        id: "sulfato-magnesio-50-pe",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Gravidade / Eclâmpsia • Hospitalar",
        name: "Sulfato de Magnésio 50% (5 g/10 mL)",
        presentation: "Ampola 10 mL (5 g de MgSO4·7H2O — 500 mg/mL)",
        route: "Intravenosa / Intramuscular",
        quantity: "6 ampolas (uso hospitalar monitorizado)",
        posology:
          "Zuspan: ataque 4 g EV lento (15–20 min) + manutenção 1–2 g/h EV em BIC; Pritchard (sem BIC/transporte): ataque 4 g EV lento + 10 g IM (5 g em cada glúteo) + manutenção 5 g IM 4/4h. Manter antídoto Gluconato de Cálcio 10% (1 g EV lento) à beira-leito",
        frequencyText: "ataque imediato + manutenção por 24h após parto ou última convulsão",
        scheduleInterval: "Dose Única",
        durationDays: 1,
        instructions:
          "Uso hospitalar ou em estabilização pré-transferência para prevenção/tratamento de eclâmpsia. Monitorar obrigatoriamente reflexo patelar (presente), frequência respiratória (>= 16 irpm) e diurese (>= 25 mL/h). Em intoxicação: suspender MgSO4 e infundir Gluconato de Cálcio 10% 10 mL (1 g) EV lento em 3–5 min.",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Síndrome multissistêmica específica da gestação (> 20 semanas) originada por placentação defeituosa com remodelamento inadequado das artérias espiraladas uterinas.",
          "A isquemia placentária libera fatores antiangiogênicos (sFlt-1, endoglina solúvel) e mediadores inflamatórios que induzem disfunção endotelial difusa, vasoespasmo, hiperpermeabilidade capilar e ativação plaquetária.",
          "Hipertensão Gestacional é definida por PA >= 140/90 mmHg após 20 semanas sem proteinúria nem lesão de órgão-alvo; Pré-Eclâmpsia acrescenta proteinúria significativa OU qualquer sinal de disfunção orgânica/placentária.",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "PA >= 140/90 mmHg em duas aferições com intervalo mínimo de 4 horas após 20 semanas em gestante previamente normotensa (ou PA >= 160/110 mmHg confirmada em minutos — hipertensão grave).",
          "Sinais de iminência de eclâmpsia: cefaleia frontal/occipital persistente refratária a analgésicos, distúrbios visuais (escotomas, turvação, diplopia, amaurose) e dor epigástrica ou em hipocôndrio direito (distensão da cápsula de Glisson).",
          "Hiper-reflexia tendinosa, clônus, edema súbito/anasarca, oligúria e sinais de comprometimento fetal (restrição de crescimento fetal ou redução de movimentos fetais).",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Proteinúria diagnóstica: relação proteína/creatinina urinária (RPC) >= 0,3 mg/mg, proteinúria de 24h >= 300 mg ou fita reagente >= 1+ (2+ se ausência de método quantitativo). Lembrete: proteinúria NÃO é obrigatória se houver lesão de órgão-alvo.",
          "Rotina laboratorial de gravidade / rastreio HELLP: hemograma com plaquetas (< 100.000/mm3 = gravidade), creatinina sérica (> 1,1 mg/dL ou dobro basal), TGO/TGP (>= 2x LSN), LDH (>= 600 U/L), bilirrubinas totais/indireta e esfregaço periférico (esquizócitos).",
          "Avaliação do bem-estar fetal: ultrassonografia obstétrica com biometria, líquido amniótico e dopplervelocimetria (artérias umbilicais, cerebrais médias e uterinas), além de cardiotocografia conforme idade gestacional.",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "Prevenção em gestantes de alto risco (1 fator maior como PE prévia, HAS crônica, DM, doença renal, LES/SAF, gestação múltipla; ou >= 2 fatores moderados): AAS 100–150 mg VO à noite iniciado entre 12–16 semanas até 36 semanas.",
          "Suplementação de Cálcio: o Ministério da Saúde recomenda Carbonato de Cálcio 1000–1500 mg/dia de cálcio elementar em gestantes com baixa ingesta dietética; nota de atualização FEBRASGO/RBEHG pondera evidências recentes individualizando a dose e priorizando o AAS como pilar de maior impacto.",
          "Manutenção pressórica (iniciar se PA persistentemente >= 140/90 mmHg; meta < 140/90 mmHg evitando PAS < 110 ou PAD < 80 mmHg): Metildopa (1ª escolha VO no Brasil), Nifedipino retard/OROS ou Pindolol.",
          "Crise hipertensiva (PA >= 160/110 mmHg — urgência obstétrica): Nifedipino 10 mg VO (deglutido inteiro, NUNCA sublingual nem mastigado) OU Hidralazina 5 mg EV lento a cada 20 min.",
          "Profilaxia e tratamento da Eclâmpsia (Pré-Eclâmpsia com sinais de gravidade, iminência de eclâmpsia, HELLP ou convulsão): Sulfato de Magnésio 50% imediato — Esquema Zuspan (preferencial hospitalar com bomba de infusão) ou Pritchard (quando não há bomba ou antes de transferência), mantendo Gluconato de Cálcio 10% pronto como antídoto.",
          "Tratamento definitivo é o parto (individualizar via e momento conforme idade gestacional, estabilidade materna/fetal e corticoterapia antenatal para maturação pulmonar entre 24 e 34 semanas).",
        ],
        callout: {
          tone: "danger",
          text: "IECA, BRA e inibidores diretos da renina são ABSOLUTAMENTE CONTRAINDICADOS em toda a gestação. NUNCA administrar Nifedipino sublingual. Em pré-eclâmpsia grave, administrar Sulfato de Magnésio ANTES de transferir a gestante.",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Internação",
        bullets: [
          "PA >= 160/110 mmHg, cefaleia refratária, escotomas/alteração visual, epigastralgia intensa ou dor em hipocôndrio direito (iminência de eclâmpsia) -> internação imediata em maternidade de alto risco + MgSO4.",
          "Síndrome HELLP (hemólise, TGO/TGP >= 2x LSN, plaquetas < 100.000/mm3), edema agudo de pulmão, insuficiência renal aguda, coagulopatia ou convulsão (Eclâmpsia) -> emergência obstétrica imediata.",
          "Redução de movimentos fetais, sangramento vaginal (descolamento prematuro de placenta) ou sofrimento fetal -> avaliação hospitalar imediata.",
        ],
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "FEBRASGO / Rede Brasileira de Estudos sobre Hipertensão na Gravidez (RBEHG) — Protocolo de Pré-Eclâmpsia (2023–2024).",
          "Ministério da Saúde — Manual de Gestação de Alto Risco e Nota Técnica sobre Profilaxia da Pré-Eclâmpsia.",
          "ISSHP (International Society for the Study of Hypertension in Pregnancy) — Classification, Diagnosis and Management Recommendations.",
        ],
      },
    ],
  },
];
