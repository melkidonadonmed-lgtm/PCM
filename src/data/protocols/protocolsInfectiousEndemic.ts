import type { UnifiedClinicalProtocol } from "../../types";

export const PROTOCOLS_INFECTIOUS_ENDEMIC: UnifiedClinicalProtocol[] = [
  {
    id: "hanseniase",
    name: "Hanseníase (PQT-U e Reações Hansênicas)",
    searchAliases: [
      "hanseniase",
      "lepra",
      "pqt-u",
      "pqtu",
      "mycobacterium leprae",
      "rifampicina",
      "dapsona",
      "clofazimina",
      "talidomida",
      "eritema nodoso hansenico",
      "neurite",
      "reacao reversa",
    ],
    cid10: "A30.9",
    category: "Infectológica",
    firstLineSummary:
      "Poliquimioterapia Única (PQT-U: Rifampicina + Dapsona + Clofazimina) para todos os casos: PB 6 cartelas (em até 9 meses) e MB 12 cartelas (em até 18 meses). Reação Tipo 1: Prednisona; Tipo 2 (ENH): Talidomida (Lista C3) ou Pentoxifilina/Prednisona.",
    regimenBadge: "PQT-U SUS • Reações (C3)",
    pediatricRelevant: false,
    clinicalWarning:
      "TALIDOMIDA pertence à Lista C3 (Portaria 344/98 / RDC 11/2011): exige Notificação de Receita C3 e Termo de Responsabilidade obrigatório; teratogenicidade gravíssima — PROIBIDA em gestantes e em mulheres em idade fértil sem dupla contracepção rigorosa. Realizar avaliação neurológica simplificada, exame de contatos + BCG e notificação compulsória SINAN.",
    reference: "Ministério da Saúde — PCDT da Hanseníase (2022/2024).",
    guidelineYear: "2024",
    medications: [
      {
        id: "pqt-u-adulto",
        audience: "adult",
        defaultSelected: true,
        lineTag: "1ª linha • PQT-U Adulto (SUS)",
        name: "Poliquimioterapia Única (PQT-U Adulto): Rifampicina + Dapsona + Clofazimina",
        presentation:
          "Cartela mensal SUS (Rifampicina 600 mg + Clofazimina 300 mg + Dapsona 100 mg dose supervisionada; Clofazimina 50 mg + Dapsona 100 mg diários)",
        route: "Oral",
        quantity: "1 cartela mensal (PB: 6 cartelas / MB: 12 cartelas)",
        posology:
          "Dose mensal supervisionada (Rifampicina 600 mg + Clofazimina 300 mg + Dapsona 100 mg) + dose diária autoadministrada (Clofazimina 50 mg + Dapsona 100 mg/dia) — PB 6 cartelas (até 9m) / MB 12 cartelas (até 18m)",
        frequencyText: "1 dose mensal supervisionada + tomada diária",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Realizar dose mensal supervisionada na UBS (Rifampicina 600 mg + Clofazimina 300 mg + Dapsona 100 mg) e manter tomada diária autoadministrada (Clofazimina 50 mg + Dapsona 100 mg) por 6 cartelas (Paucibacilar) ou 12 cartelas (Multibacilar). Dispensação gratuita no SUS.",
      },
      {
        id: "prednisona-20-reacao-tipo1",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Reação Tipo 1 (Reversa) / Neurite",
        name: "Prednisona",
        presentation: "20 mg comprimido",
        route: "Oral",
        quantity: "60 comprimidos",
        posology:
          "1 mg/kg/dia VO pela manhã (40 a 60 mg/dia inicial) com desmame lento guiado por avaliação neurológica seriada",
        frequencyText: "1x ao dia pela manhã",
        scheduleInterval: "24/24h",
        durationDays: 30,
        instructions:
          "Tomar conforme dose calculada (1 mg/kg/dia) por via oral pela manhã após o café, com redução gradual sob reavaliação neurológica periódica. Não interromper a PQT-U durante o episódio reacional.",
      },
      {
        id: "talidomida-100-reacao-tipo2",
        audience: "adult",
        defaultSelected: false,
        isSpecialControl: true,
        lineTag: "Reação Tipo 2 (ENH) • Lista C3",
        name: "Talidomida",
        presentation: "100 mg comprimido",
        route: "Oral",
        quantity: "30 comprimidos",
        posology:
          "100 a 400 mg/dia VO à noite conforme gravidade do Eritema Nodoso Hansênico — PROIBIDA em gestantes e restrita em mulheres em idade fértil (RDC 11/2011)",
        frequencyText: "1x ao dia à noite",
        scheduleInterval: "24/24h",
        durationDays: 30,
        instructions:
          "Tomar de 100 a 400 mg por via oral à noite conforme gravidade do ENH, mediante Notificação de Receita de Talidomida (Lista C3) e Termo de Responsabilidade/Esclarecimento assinado. Teratogenicidade gravíssima: estritamente proibida na gestação.",
      },
      {
        id: "pentoxifilina-400-enh",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Reação Tipo 2 (ENH) • Alternativa Mulher Fértil",
        name: "Pentoxifilina",
        presentation: "400 mg comprimido de liberação prolongada",
        route: "Oral",
        quantity: "90 comprimidos",
        posology:
          "400 mg VO de 8/8h após as refeições (alternativa à Talidomida no ENH em mulheres em idade fértil ou contraindicação)",
        frequencyText: "de 8 em 8 horas após as refeições",
        scheduleInterval: "8/8h",
        durationDays: 30,
        instructions:
          "Tomar 1 comprimido (400 mg) por via oral de 8 em 8 horas após as refeições como alternativa à Talidomida no manejo do Eritema Nodoso Hansênico em mulheres em idade fértil.",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Doença infecciosa crônica causada pelo Mycobacterium leprae (e M. lepromatosis), bacilo álcool-ácido resistente com tropismo por pele e células de Schwann dos nervos periféricos.",
          "Transmissão pelas vias aéreas superiores em contato próximo e prolongado com casos multibacilares não tratados; após a 1ª dose supervisionada de Rifampicina, a transmissibilidade cai drasticamente.",
          "Reações hansênicas são fenômenos imunológicos agudos (Tipo 1: hipersensibilidade celular; Tipo 2 / ENH: imunocomplexos) que causam dano neural se não tratados prontamente.",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Manchas hipocrômicas, eritematosas ou acastanhadas, placas ou nódulos com alteração inequívoca de sensibilidade térmica, dolorosa e/ou tátil (ordem clássica de perda).",
          "Comprometimento de nervos periféricos (ulnar, mediano, radial, fibular comum, tibial posterior e facial): espessamento neural, dor à palpação, dormência, fraqueza muscular, garra ulnar, pé caído ou lagoftalmo.",
          "Classificação operacional para tratamento (PCDT MS): Paucibacilar (PB: até 5 lesões de pele e baciloscopia negativa, se realizada) e Multibacilar (MB: > 5 lesões, ou > 1 tronco nervoso acometido, ou baciloscopia positiva).",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Diagnóstico primariamente clínico-epidemiológico: exame dermatoneurológico completo (pesquisa de sensibilidade térmica/dolorosa/tátil e palpação de troncos nervosos) + Grau de Incapacidade Física (GIF 0, 1 ou 2).",
          "Baciloscopia de raspado intradérmico (lóbulos auriculares, cotovelos e lesão) auxilia na classificação operacional e pesquisa de recidiva (negativa não exclui diagnóstico).",
          "Teste rápido imunocromatográfico (anti-PGL-I) e PCR de M. leprae (incorporados no SUS para apoio em casos duvidosos e contatos).",
          "Exames de segurança para PQT-U/reações: hemograma (hemólise/meta-hemoglobinemia por Dapsona), TGO/TGP, bilirrubinas, creatinina e glicemia (se corticoide).",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "PQT-U Adulto (> 50 kg) para TODOS os casos: Rifampicina 600 mg + Clofazimina 300 mg + Dapsona 100 mg (mensal supervisionada) + Clofazimina 50 mg + Dapsona 100 mg/dia. Duração: 6 cartelas em até 9 meses (PB) ou 12 cartelas em até 18 meses (MB).",
          "Reação Tipo 1 (Reversa) ou Neurite aguda: Prednisona 1 mg/kg/dia com desmame lento (associar Ivermectina ou Albendazol para profilaxia de estrongiloidíase disseminada e manter PQT-U sem interromper).",
          "Reação Tipo 2 (Eritema Nodoso Hansênico — ENH): Talidomida 100 a 400 mg/dia (Lista C3 — apenas sob regras rígidas da RDC 11/2011; PROIBIDA em gestantes). Em mulheres em idade fértil, preferir Prednisona e/ou Pentoxifilina 400 mg 8/8h (ou Clofazimina em dose anti-inflamatória).",
          "Vigilância obrigatória: notificação compulsória no SINAN, avaliação neurológica simplificada no diagnóstico/alta/reações e exame dermatoneurológico de todos os contatos domiciliares + vacina BCG conforme cicatriz vacinal.",
        ],
        callout: {
          tone: "danger",
          text: "TALIDOMIDA (Lista C3): teratogenicidade gravíssima (focomelia). É estritamente proibida em gestantes e exige Notificação C3 + Termo de Esclarecimento assinado; em mulheres em idade fértil, exige exclusão absoluta de gestação, dupla contracepção rigorosa e critérios excepcionais da RDC 11/2011.",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Internação",
        bullets: [
          "Neurite aguda grave com perda motora ou sensitiva recente (garra aguda, pé caído, lagoftalmo) — urgência terapêutica com corticoide sistêmico e imobilização para evitar incapacidade permanente.",
          "Reação Tipo 2 necrotizante, iridociclite/uveíte aguda, orquite ou comprometimento sistêmico grave (febre alta, edema, artrite).",
          "Efeitos adversos graves da PQT-U: icterícia/hepatite medicamentosa, anemia hemolítica intensa, meta-hemoglobinemia (cianose refratária ao O2) ou síndrome de hipersensibilidade à Dapsona (DRESS).",
        ],
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "Ministério da Saúde (SVSA/CGDE) — Protocolo Clínico e Diretrizes Terapêuticas da Hanseníase (2022/2024).",
          "ANVISA — Portaria SVS/MS nº 344/1998 e RDC nº 11/2011 (Regulamentação da Talidomida — Lista C3).",
        ],
      },
    ],
  },
  {
    id: "leishmaniose",
    name: "Leishmaniose (Tegumentar Americana — LTA e Visceral — LV)",
    searchAliases: [
      "leishmaniose",
      "lta",
      "lv",
      "calazar",
      "leishmania",
      "miltefosina",
      "glucantime",
      "antimoniato de meglumina",
      "anfotericina b lipossomal",
      "ulcera cutanea",
    ],
    cid10: "B55.1",
    category: "Infectológica",
    firstLineSummary:
      "LTA oral (SUS): Miltefosina 50 mg VO por 28 dias (ou Antimoniato de Meglumina intralesional/sistêmico). LV (1ª escolha prioritária) e LTA mucosa/gestantes/> 50 anos/cardiopatas: Anfotericina B Lipossomal EV.",
    regimenBadge: "Antiparasitário • Programa MS",
    pediatricRelevant: false,
    clinicalWarning:
      "MILTEFOSINA É TERATOGÊNICA E SUJEITA A CONTROLE ESPECIAL (Portaria SVS/MS nº 344/98 Lista C1 — RDC Anvisa nº 337/2020 / NT Conjunta MS nº 110/2025): exige Receita de Controle Especial em 2 vias (Lista C1), Termo de Responsabilidade em 3 vias, teste de gravidez negativo prévio e contracepção eficaz de 30 dias antes do início até 4 meses após o término. Antimoniato de Meglumina exige monitoramento obrigatório de ECG/intervalo QTc, amilase/lipase, função renal e hepática. Notificação compulsória SINAN.",
    reference:
      "Ministério da Saúde — Manual de Vigilância da Leishmaniose Tegumentar (2022/2024), NT Conjunta MS nº 110/2025 e Manual de Vigilância e Controle da Leishmaniose Visceral.",
    guidelineYear: "2025",
    medications: [
      {
        id: "miltefosina-50-lta",
        audience: "adult",
        defaultSelected: true,
        isSpecialControl: true,
        lineTag: "LTA • 1ª linha VO (SUS / Lista C1)",
        name: "Miltefosina",
        presentation: "50 mg cápsula",
        route: "Oral",
        quantity: "84 cápsulas (28 dias)",
        posology:
          "2,5 mg/kg/dia VO por 28 dias junto às refeições (30–45 kg: 50 mg 12/12h = 100 mg/d; > 45 kg: 50 mg 8/8h = 150 mg/d; máx 150 mg/dia) — Lista C1 (Receita Controle Especial 2 vias + Termo de Responsabilidade 3 vias; contracepção de 30 dias antes até 4 meses após)",
        frequencyText: "de 8 em 8 horas (ou 12/12h se 30–45 kg) por 28 dias",
        scheduleInterval: "8/8h",
        durationDays: 28,
        instructions:
          "Tomar 1 cápsula (50 mg) por via oral junto às principais refeições (2x/dia para 30–45 kg; 3x/dia para > 45 kg) durante 28 dias consecutivos. Medicamento Lista C1 (RDC Anvisa nº 337/2020): dispensação condicionada a Receita de Controle Especial em 2 vias e Termo de Responsabilidade em 3 vias. Contraindicada na gestação e lactação; manter contracepção eficaz de 30 dias antes do início até 4 meses após o término.",
      },
      {
        id: "antimoniato-meglumina-lta",
        audience: "adult",
        defaultSelected: false,
        lineTag: "LTA • Intralesional ou Sistêmico",
        name: "Antimoniato de N-metil glucamina (Glucantime)",
        presentation: "300 mg/mL (81 mg Sb+5/mL) ampola 5 mL",
        route: "Intralesional / IM / EV",
        quantity: "Conforme esquema (intralesional 1–3 aplicações ou sistêmico 20 dias)",
        posology:
          "Intralesional (lesão única <= 3 cm fora de face/articulações): 1 a 3 infiltrações com intervalo de 14 dias; ou Sistêmico: 10–20 mg Sb+5/kg/dia (máx 3 ampolas/dia) por 20 dias (30 dias na forma mucosa)",
        frequencyText:
          "conforme via (intralesional a cada 14 dias ou sistêmico 1x/dia por 20 dias)",
        scheduleInterval: "24/24h",
        durationDays: 20,
        instructions:
          "Uso sob supervisão na unidade de saúde com ECG (intervalo QTc), função renal, hepática e amilase/lipase basais e semanais. Contraindicado em gestantes, > 50 anos (sistêmico), cardiopatas, nefropatas e hepatopatas.",
      },
      {
        id: "anfotericina-b-lipossomal",
        audience: "adult",
        defaultSelected: false,
        lineTag: "LV (1ª escolha) / LTA Mucosa, Gestante, > 50 anos",
        name: "Anfotericina B Lipossomal",
        presentation: "50 mg pó liofilizado para infusão EV",
        route: "Intravenosa (Hospitalar)",
        quantity: "Conforme peso corporal (solicitação SUS / serviço de referência)",
        posology:
          "LV: 3 mg/kg/dia EV por 7 dias (ou 4 mg/kg/dia por 5 dias; PVHIV 40 mg/kg total); LTA mucosa, gestantes, > 50 anos ou cardiopatas: 2–3 mg/kg/dia EV até dose total de 20–40 mg/kg",
        frequencyText: "1x ao dia por infusão EV lenta (hospitalar)",
        scheduleInterval: "24/24h",
        durationDays: 7,
        instructions:
          "Administrar exclusivamente em ambiente hospitalar/referência por infusão intravenosa lenta em soro glicosado 5%, monitorando creatinina, potássio, magnésio e reações infusionais.",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Protozoose transmitida pela picada de flebotomíneos (gênero Lutzomyia, conhecido como mosquito-palha/birigui).",
          "Leishmaniose Tegumentar Americana (LTA): causada principalmente por Leishmania (Viannia) braziliensis, L. guyanensis e L. amazonensis, acometendo pele e mucosas das vias aéreas superiores.",
          "Leishmaniose Visceral (LV / Calazar): causada por Leishmania infantum, comprometendo sistema fagocítico mononuclear (baço, fígado, medula óssea e linfonodos) — fatal em > 90% dos casos se não tratada.",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "LTA Cutânea: úlcera indolor de evolução crônica (semanas a meses), bordas elevadas e infiltradas ('em moldura'), fundo granuloso avermelhado, em áreas expostas.",
          "LTA Mucosa: obstrução nasal crônica, epistaxe, crostas, ulceração e risco de perfuração de septo nasal, palato ou laringe (sempre examinar cavidade nasal e orofaringe em todo caso de LTA!).",
          "LV (Calazar): febre prolongada (> 7–14 dias), hepatoesplenomegalia volumosa, palidez cutaneomucosa, emagrecimento, astenia e pancitopenia.",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "LTA: pesquisa direta de amastigotas em raspado/imprint da borda da úlcera, cultura/PCR de biópsia cutânea e histopatológico (excluir esporotricose, tuberculose cutânea, paracoccidioidomicose e carcinoma espinocelular).",
          "LV: Teste Rápido imunocromatográfico rK39 (alta sensibilidade na rede SUS), sorologia (RIFI/ELISA) e pesquisa parasitológica direta em aspirado de medula óssea (mielograma) quando necessário.",
          "Exames obrigatórios pré-tratamento: teste rápido de HIV (coinfecção muda esquema!), hemograma, creatinina, ureia, K+, Mg2+, TGO/TGP, bilirrubinas, amilase/lipase, teste de gravidez (mulheres em idade fértil) e ECG com medida de QTc (se Antimoniato).",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "LTA localizada (lesão única <= 3 cm fora de face/articulações): Antimoniato de Meglumina intralesional (preferencial quando disponível pela baixa toxicidade sistêmica) OU Miltefosina VO por 28 dias (incorporada no SUS — Lista C1: Receita de Controle Especial em 2 vias + Termo de Responsabilidade em 3 vias).",
          "LTA mucosa/difusa, gestantes, > 50 anos, cardiopatas, nefropatas, hepatopatas ou falha terapêutica: Anfotericina B Lipossomal EV em unidade de referência.",
          "LV (Calazar): Anfotericina B Lipossomal EV é a 1ª escolha prioritária no Brasil (especial prioridade em crianças < 1 ano, adultos > 50 anos, gestantes, PVHIV, insuficiência renal/hepática/cardíaca e sinais de gravidade).",
          "Notificação compulsória no SINAN (LTA e LV) e acompanhamento de cicatrização clínica (LTA: epitelização completa esperada em 3 a 6 meses após o tratamento).",
        ],
        callout: {
          tone: "danger",
          text: "Miltefosina é TERATOGÊNICA e controlada na Lista C1 (RDC Anvisa nº 337/2020 / NT Conjunta MS nº 110/2025) — obrigatórios Receita de Controle Especial em 2 vias, Termo de Responsabilidade em 3 vias, teste de gravidez negativo e contracepção eficaz de 30 dias antes do início até 4 meses após o término. No Antimoniato de Meglumina, suspender imediatamente se prolongamento do intervalo QTc > 500 ms (ou aumento > 60 ms), arritmia ou pancreatite.",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Internação",
        bullets: [
          "Na LV (escore de gravidade MS): idade < 6 meses ou > 65 anos, icterícia, sangramentos (epistaxe, petéquias, hemorragia digestiva), edema generalizado, dispneia, infecção bacteriana associada, neutrófilos < 500/mm3, plaquetas < 50.000/mm3 ou Hb < 7 g/dL -> INTERNAÇÃO IMEDIATA.",
          "Na LTA: comprometimento laríngeo/faríngeo com disfonia, disfagia ou estridor (risco de obstrução de via aérea).",
          "Toxicidade medicamentosa durante tratamento: arritmia, síncope, prolongamento de QTc, dor abdominal intensa (pancreatite), elevação de creatinina ou hipocalemia grave.",
        ],
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "Ministério da Saúde (SVSA) — Manual de Vigilância da Leishmaniose Tegumentar (2022/2024), NT Conjunta MS nº 110/2025 e RDC Anvisa nº 337/2020 (Miltefosina — Portaria 344/98 Lista C1).",
          "Ministério da Saúde (SVSA) — Manual de Vigilância e Controle da Leishmaniose Visceral e Protocolo de Uso de Anfotericina B Lipossomal.",
        ],
      },
    ],
  },
  {
    id: "rubeola",
    name: "Rubéola",
    searchAliases: [
      "rubeola",
      "exantema",
      "doenca exantematica",
      "src",
      "sindrome da rubeola congenita",
      "triplice viral",
      "gestante",
      "notificacao imediata",
    ],
    cid10: "B06.9",
    category: "Infectológica",
    firstLineSummary:
      "Manejo estritamente sintomático (Paracetamol ou Dipirona adulto/pediátrico) + hidratação + isolamento por gotículas até 7 dias após o exantema. NOTIFICAÇÃO COMPULSÓRIA IMEDIATA (em até 24h) e investigação urgente em gestantes.",
    regimenBadge: "Sintomático • Notificação 24h",
    pediatricRelevant: true,
    clinicalWarning:
      "NOTIFICAÇÃO COMPULSÓRIA IMEDIATA (em até 24 horas) — doença sob plano nacional de eliminação. Isolamento por gotículas até 7 dias após início do exantema. GESTANTE suspeita ou exposta: urgência sorológica (IgM/IgG + avidez + RT-PCR) e pré-natal de alto risco (risco de Síndrome da Rubéola Congênita). Evitar AAS em crianças; vacina Tríplice Viral é CI na gestação.",
    reference:
      "Ministério da Saúde — Guia de Vigilância em Saúde (6ª ed., 2024) — Plano de Eliminação do Sarampo e Rubéola.",
    guidelineYear: "2024",
    medications: [
      {
        id: "paracetamol-500-rubeola",
        audience: "adult",
        defaultSelected: true,
        lineTag: "Sintomático • 1ª escolha",
        name: "Paracetamol",
        presentation: "500 mg comprimido",
        route: "Oral",
        quantity: "20 comprimidos",
        posology:
          "500 a 750 mg VO de 6/6h se febre, cefaleia ou artralgia (máx 4 g/dia em adultos)",
        frequencyText: "de 6 em 6 horas se febre ou dor",
        scheduleInterval: "S.O.S",
        durationDays: 5,
        instructions:
          "Tomar 1 comprimido (500 mg) por via oral de 6 em 6 horas se febre ou dor articular. Opção preferencial em gestantes com febre.",
      },
      {
        id: "dipirona-500-rubeola",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Sintomático • Alternativa",
        name: "Dipirona sódica",
        presentation: "500 mg comprimido",
        route: "Oral",
        quantity: "20 comprimidos",
        posology: "500 a 1000 mg VO de 6/6h se febre ou dor (máx 4 g/dia; evitar em gestantes)",
        frequencyText: "de 6 em 6 horas se febre ou dor",
        scheduleInterval: "S.O.S",
        durationDays: 5,
        instructions:
          "Tomar 1 a 2 comprimidos (500 a 1000 mg) por via oral de 6 em 6 horas se febre ou dor. Preferir Paracetamol na gestação.",
      },
      {
        id: "paracetamol-gotas-rubeola",
        audience: "pediatric",
        pediatricMedId: "paracetamol-gotas",
        defaultSelected: true,
        lineTag: "Sintomático • Pediatria",
        name: "Paracetamol Gotas",
        presentation: "200 mg/mL (1 gota = 10 mg)",
        route: "Oral",
        quantity: "1 frasco (15 mL)",
        posology:
          "15 mg/kg/dose (1 a 1,5 gota/kg) VO de 6/6h se febre ou desconforto (máx 75 mg/kg/dia ou 1000 mg/dose)",
        frequencyText: "de 6 em 6 horas se febre ou dor",
        scheduleInterval: "S.O.S",
        durationDays: 5,
      },
      {
        id: "dipirona-gotas-rubeola",
        audience: "pediatric",
        pediatricMedId: "dipirona-gotas",
        defaultSelected: false,
        lineTag: "Sintomático • Alternativa Ped",
        name: "Dipirona Gotas",
        presentation: "500 mg/mL (1 gota = 25 mg)",
        route: "Oral",
        quantity: "1 frasco (20 mL)",
        posology: "20 mg/kg/dose (~1 gota/kg) VO de 6/6h se febre ou dor (máx 1000 mg/dose)",
        frequencyText: "de 6 em 6 horas se febre ou dor",
        scheduleInterval: "S.O.S",
        durationDays: 5,
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Doença exantemática viral aguda causada pelo Rubella virus (família Matonaviridae), transmitida por gotículas respiratórias ou via transplacentária.",
          "Período de incubação de 14 a 21 dias (média 17 dias) e transmissibilidade de 5 a 7 dias antes até 7 dias após o início do exantema.",
          "Embora geralmente benigna e autolimitada em crianças e adultos, a infecção materna na gestação (sobretudo nas primeiras 12 semanas, com risco de até 85–90%) provoca a Síndrome da Rubéola Congênita (SRC).",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Definição de caso suspeito (MS): paciente de qualquer idade com febre baixa e exantema maculopapular craniocaudal (início em face/pescoço com rápida disseminação e desaparecimento em cerca de 3 dias), acompanhado de linfadenopatia retroauricular, occipital e cervical posterior.",
          "Artralgia e artrite transitórias são comuns em mulheres adultas.",
          "Diagnósticos diferenciais essenciais: Sarampo (febre alta, tosse, coriza, conjuntivite, manchas de Koplik), Dengue, Zika, Chikungunya, Parvovírus B19, Escarlatina e farmacodermias.",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Coleta obrigatória pela Vigilância Epidemiológica (LACEN) em todo caso suspeito: sorologia (IgM e IgG específicas para Rubéola — e painel para Sarampo/arboviroses) no 1º contato e swab nasofaríngeo/orofaríngeo + urina para RT-PCR (ideal até o 7º dia do exantema).",
          "Em gestante suspeita ou exposta: solicitar IgM e IgG imediatamente (repetir em 14 a 21 dias se inicial negativa), teste de avidez de IgG (alta avidez afasta infecção recente nos últimos 3 meses) e RT-PCR.",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "Não há antiviral específico: tratamento de suporte com Paracetamol ou Dipirona (preferir Paracetamol em gestantes), hidratação oral e repouso.",
          "EVITAR Ácido Acetilsalicílico (AAS) em crianças e adolescentes pelo risco de Síndrome de Reye; evitar AINEs enquanto houver dúvida diagnóstica com Dengue.",
          "NOTIFICAÇÃO COMPULSÓRIA IMEDIATA (em até 24h) à vigilância municipal/CIEVS e isolamento domiciliar/respiratório por gotículas até 7 dias após o início do exantema (afastamento de escola/trabalho e evitar contato com gestantes).",
          "Bloqueio vacinal seletivo com Tríplice Viral (SCR) nos contatos suscetíveis em até 72h conforme orientação da vigilância — vacina SCR é CONTRAINDICADA em gestantes e imunossuprimidos graves (em puérperas suscetíveis, vacinar no pós-parto).",
        ],
        callout: {
          tone: "danger",
          text: "NOTIFICAÇÃO IMEDIATA (< 24h) OBRIGATÓRIA. Toda gestante com suspeita clínica ou contato com caso suspeito de Rubéola deve ser avaliada com urgência sorológica e encaminhada ao pré-natal de alto risco para acompanhamento fetal (risco de cardiopatia congênita, catarata e surdez neurossensorial — SRC).",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Internação",
        bullets: [
          "Gestante confirmada ou com forte suspeita clínica/sorológica (encaminhamento urgente à medicina fetal / pré-natal de alto risco).",
          "Manifestações hemorrágicas (petéquias, equimoses, epistaxe — púrpura trombocitopênica pós-infecciosa ou diagnóstico diferencial de Dengue com sinais de alarme).",
          "Cefaleia intensa, sonolência, rigidez de nuca ou crises convulsivas (encefalite pós-infecciosa — rara, exige internação imediata).",
        ],
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "Ministério da Saúde (SVSA) — Guia de Vigilância em Saúde (6ª ed., 2024) — Capítulo Rubéola e Síndrome da Rubéola Congênita.",
          "Sociedade Brasileira de Pediatria (SBP) — Atualização em Doenças Exantemáticas na Infância.",
        ],
      },
    ],
  },
  {
    id: "tuberculose-pulmonar",
    name: "Tuberculose Pulmonar (Esquema Básico RHZE)",
    searchAliases: [
      "tuberculose",
      "tb",
      "rhze",
      "rh",
      "mycobacterium tuberculosis",
      "bacilo de koch",
      "trm-tb",
      "genexpert",
      "piridoxina",
      "tdo",
      "iltb",
      "hemoptise",
    ],
    cid10: "A15.0",
    category: "Infectológica",
    firstLineSummary:
      "Esquema Básico Adulto (>= 10 anos): Fase Intensiva 2 meses com RHZE DFC (150/75/400/275 mg) em jejum guiado por peso + Fase Manutenção 4 meses com RH DFC (150/75 mg). Associar Piridoxina 50 mg/dia em grupos de risco.",
    regimenBadge: "Esquema Básico • Programa TB",
    pediatricRelevant: false,
    clinicalWarning:
      "Solicitar obrigatoriamente TRM-TB (GeneXpert), cultura com teste de sensibilidade, RX de tórax e testagem rápida para HIV. Notificação compulsória SINAN, Tratamento Diretamente Observado (TDO) e avaliação de contatos/ILTB. Monitorar hepatotoxicidade: icterícia, vômitos ou TGO/TGP > 3x LSN com sintomas (ou > 5x LSN assintomático) -> suspender esquema e referenciar imediatamente.",
    reference:
      "Ministério da Saúde — Manual de Recomendações para o Controle da Tuberculose no Brasil (2ª ed., 2019/2024).",
    guidelineYear: "2024",
    medications: [
      {
        id: "rhze-fase-intensiva",
        audience: "adult",
        defaultSelected: true,
        lineTag: "Fase Intensiva • 2 meses (DFC)",
        name: "RHZE DFC (Rifampicina 150 mg + Isoniazida 75 mg + Pirazinamida 400 mg + Etambutol 275 mg)",
        presentation: "150/75/400/275 mg comprimido em dose fixa combinada (DFC)",
        route: "Oral",
        quantity: "Conforme faixa de peso (fornecimento mensal SUS / TDO)",
        posology:
          "Tomada única diária em jejum por 2 meses conforme peso: 20–35 kg = 2 comp/dia; 36–50 kg = 3 comp/dia; 51–70 kg = 4 comp/dia; > 70 kg = 5 comp/dia",
        frequencyText: "1x ao dia em jejum por 2 meses (60 doses)",
        scheduleInterval: "24/24h",
        durationDays: 60,
        instructions:
          "Tomar a dose correspondente à faixa de peso em tomada única diária por via oral, preferencialmente em jejum (1 hora antes ou 2 horas após o café da manhã), durante os 2 primeiros meses (60 doses) sob Tratamento Diretamente Observado (TDO). A urina e secreções podem ficar alaranjadas pela Rifampicina (efeito esperado).",
      },
      {
        id: "rh-fase-manutencao",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Fase Manutenção • 4 meses (DFC)",
        name: "RH DFC (Rifampicina 150 mg + Isoniazida 75 mg)",
        presentation: "150/75 mg comprimido em dose fixa combinada (DFC)",
        route: "Oral",
        quantity: "Conforme faixa de peso (fornecimento mensal SUS / 4 meses)",
        posology:
          "Tomada única diária em jejum por 4 meses após fase intensiva: 20–35 kg = 2 comp/dia; 36–50 kg = 3 comp/dia; 51–70 kg = 4 comp/dia; > 70 kg = 5 comp/dia (ou apresentação 300/150 mg conforme disponibilidade)",
        frequencyText: "1x ao dia em jejum por 4 meses (120 doses)",
        scheduleInterval: "24/24h",
        durationDays: 120,
        instructions:
          "Iniciar após conclusão dos 2 meses de RHZE: tomar a dose correspondente à faixa de peso em tomada única diária em jejum durante 4 meses (120 doses) sob acompanhamento na UBS/TDO.",
      },
      {
        id: "piridoxina-50-tb",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Adjuvante • Prevenção Neuropatia",
        name: "Piridoxina (Vitamina B6)",
        presentation: "50 mg comprimido",
        route: "Oral",
        quantity: "30 comprimidos",
        posology:
          "50 mg VO 1x ao dia durante o uso de Isoniazida (gestantes, PVHIV, etilistas, desnutridos, diabéticos e portadores de DRC)",
        frequencyText: "1x ao dia (uso contínuo durante Isoniazida)",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (50 mg) por via oral uma vez ao dia durante todo o tratamento com Isoniazida para prevenção de neuropatia periférica em grupos de risco.",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Infecção bacteriana causada pelo Mycobacterium tuberculosis (bacilo de Koch), transmitida por aerossóis gerados por fala, tosse ou espirro de pacientes com tuberculose pulmonar ou laríngea bacilífera.",
          "O esquema combinado com 4 fármacos na fase intensiva (2RHZE/4RH) garante rápida redução bacilar, quebra da cadeia de transmissão (geralmente após 15 dias de tratamento efetivo) e prevenção de resistência medicamentosa.",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Sintomático respiratório na população geral: tosse produtiva ou seca com duração >= 3 semanas (em populações vulneráveis — PVHIV, privados de liberdade, população em situação de rua, indígenas — investigar tosse de QUALQUER duração).",
          "Sintomas constitucionais associados: febre vespertina baixa, sudorese noturna, emagrecimento progressivo, hiporexia e astenia.",
          "Hemoptise, dor torácica ventilatório-dependente e dispneia podem ocorrer em doença cavitária ou derrame pleural associado.",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Solicitar prioritariamente Teste Rápido Molecular para Tuberculose (TRM-TB / GeneXpert Ultra) no escarro — identifica M. tuberculosis e resistência à Rifampicina em ~2 horas.",
          "Baciloscopia de escarro (2 amostras) para controle mensal de cura (TRM-TB não serve para acompanhamento!); solicitar cultura para micobactérias + Teste de Sensibilidade (TS) em retratamentos, PVHIV, contatos de TB-DR ou resistência detectada no TRM-TB.",
          "Radiografia de tórax (PA e perfil) e testagem rápida OBRIGATÓRIA para HIV em todos os casos diagnosticados.",
          "Exames basais: glicemia de jejum (rastreio de DM), TGO, TGP, bilirrubinas, creatinina e ácido úrico (especialmente em hepatopatas, etilistas, > 50 anos e PVHIV).",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "Esquema Básico (adultos e adolescentes >= 10 anos): 2 meses de RHZE DFC + 4 meses de RH DFC, sempre em tomada única diária em jejum ajustada estritamente por faixa de peso (20–35 kg: 2 comp; 36–50 kg: 3 comp; 51–70 kg: 4 comp; > 70 kg: 5 comp).",
          "Associar Piridoxina (Vitamina B6) 50 mg/dia em gestantes, PVHIV, etilistas, desnutridos, diabéticos e portadores de DRC (o esquema RHZE é seguro na gestação; atenção à interação da Rifampicina reduzindo eficácia de anticoncepcionais hormonais!).",
          "Garantir Tratamento Diretamente Observado (TDO), notificação compulsória no SINAN, controle mensal com baciloscopia de escarro e avaliação de todos os contatos domiciliares (rastrear doença ativa e indicar tratamento da Infecção Latente — ILTB com 3HP ou Isoniazida/Rifampicina conforme PCDT).",
          "Cuidados respiratórios: orientar etiqueta da tosse, ventilação natural/insolação de ambientes e uso de máscara cirúrgica pelo paciente em serviços de saúde (profissionais utilizam respirador N95/PFF2).",
        ],
        callout: {
          tone: "danger",
          text: "HEPATOTOXICIDADE (reação maior): diante de icterícia, náuseas/vômitos incoercíveis ou TGO/TGP > 3x LSN com sintomas (ou > 5x LSN mesmo assintomático), SUSPENDER imediatamente todo o esquema RHZE e referenciar para reintrodução escalonada ou esquema especial. Se resistência à Rifampicina no TRM-TB, encaminhar à referência terciária de TB-DR.",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Internação",
        bullets: [
          "Hemoptise maciça ou recorrente, insuficiência respiratória aguda (SpO2 < 92%) ou pneumotórax espontâneo.",
          "Suspeita de meningoencefalite tuberculosa (cefaleia, febre, rigidez de nuca, confusão mental, paralisia de nervos cranianos) ou tuberculose miliar/disseminada grave.",
          "Reações adversas maiores: hepatotoxicidade grave, alteração visual/discromatopsia (neurite óptica pelo Etambutol — suspender imediatamente), plaquetopenia/hemólise, nefrite intersticial ou psicose aguda.",
        ],
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "Ministério da Saúde (SVSA/CGDR) — Manual de Recomendações para o Controle da Tuberculose no Brasil (2ª ed., 2019/2024).",
          "Ministério da Saúde — Protocolo de Vigilância da Infecção Latente pelo Mycobacterium tuberculosis no Brasil (ILTB).",
        ],
      },
    ],
  },
];
