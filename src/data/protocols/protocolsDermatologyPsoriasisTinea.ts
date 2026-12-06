import type { UnifiedClinicalProtocol } from "../../types";

export const PROTOCOLS_DERMATOLOGY_PSORIASIS_TINEA: UnifiedClinicalProtocol[] = [
  {
    id: "psoriase",
    name: "Psoríase",
    searchAliases: [
      "psoriase",
      "placas eritematodescamativas",
      "calcipotriol",
      "clobetasol",
      "metotrexato",
      "acitretina",
      "artrite psoriasica",
      "pasi",
    ],
    cid10: "L40.0",
    category: "Dermatológica",
    firstLineSummary:
      "Leve-moderada localizada: Ureia 10% + Calcipotriol + Betametasona gel/pomada (ou Clobetasol 0,05% curto prazo em placas espessas/couro cabeludo). Moderada-grave: Metotrexato em dose SEMANAL (+ Ácido Fólico) ou Acitretina (Lista C2) ou imunobiológicos (CEAF/PCDT).",
    regimenBadge: "Tópicos Combinados / Sistêmico Semanal",
    pediatricRelevant: false,
    clinicalWarning:
      "NUNCA prescrever corticoide sistêmico na psoríase em placas (risco grave de efeito rebote e psoríase pustulosa generalizada ou eritrodermia). Acitretina (Lista C2) tem teratogenicidade gravíssima por até 3 anos após suspensão. Metotrexato é sempre DOSE SEMANAL (nunca diária!). Rastrear artrite psoriásica e síndrome metabólica.",
    reference:
      "Sociedade Brasileira de Dermatologia (SBD) — Consenso Brasileiro de Psoríase 2024 / PCDT Psoríase — Ministério da Saúde.",
    guidelineYear: "2024",
    medications: [
      {
        id: "calcipotriol-betametasona-pso",
        audience: "adult",
        defaultSelected: true,
        lineTag: "1ª linha • Placas / Couro cabeludo",
        name: "Calcipotriol 50 mcg/g + Dipropionato de Betametasona 0,5 mg/g",
        presentation: "Gel ou pomada dermatológica (frasco/bisnaga 30 g ou 60 g)",
        route: "Tópica",
        quantity: "1 bisnaga",
        posology:
          "Aplicar fina camada sobre as placas 1x/dia à noite por 4 semanas (couro cabeludo) a 4–8 semanas (corpo); máximo 100 g/semana",
        frequencyText: "1x ao dia à noite nas placas por 4 semanas",
        scheduleInterval: "24/24h",
        durationDays: 28,
        instructions:
          "Aplicar camada fina sobre as placas de psoríase uma vez ao dia à noite por 4 semanas (lavar bem as mãos após aplicação). Evitar aplicar na face, pálpebras e dobras; não exceder 30% da área corporal.",
      },
      {
        id: "ureia-10-pso",
        audience: "adult",
        defaultSelected: true,
        lineTag: "Queratolítico / Hidratação",
        name: "Creme Hidratante com Ureia 10%",
        presentation: "Creme corporal 10% sem fragrância (200 g)",
        route: "Tópica",
        quantity: "1 frasco",
        posology:
          "Aplicar generosamente 2x/dia em todo o corpo e sobre as placas para redução da descamação e melhora da penetração tópica",
        frequencyText: "2x ao dia de uso contínuo",
        scheduleInterval: "12/12h",
        isContinuous: true,
        instructions:
          "Aplicar duas vezes ao dia, especialmente após banho morno, para hidratar a pele e facilitar a remoção suave das escamas sem esfregar ou traumatizar as lesões (evitar fenômeno de Koebner).",
      },
      {
        id: "clobetasol-005-pso",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Placas espessas / Couro cabeludo",
        name: "Propionato de Clobetasol 0,05%",
        presentation: "Creme dermatológico 30 g ou solução/loção capilar 50 mL",
        route: "Tópica",
        quantity: "1 bisnaga ou frasco",
        posology:
          "Aplicar fina camada 1 a 2x/dia por até 2 semanas em placas espessas de joelhos, cotovelos ou couro cabeludo (máximo 50 g/semana; proibido em face/dobras)",
        frequencyText: "de 12 em 12 horas por até 14 dias",
        scheduleInterval: "12/12h",
        durationDays: 14,
        instructions:
          "Aplicar camada fina nas placas espessas ou no couro cabeludo até 2 vezes ao dia por no máximo 14 dias consecutivos, seguido de pausa ou transição para manutenção intermitente. Não aplicar na face ou dobras.",
      },
      {
        id: "metotrexato-2-5-pso",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Moderada-grave • DOSE SEMANAL",
        name: "Metotrexato 2,5 mg (+ Ácido Fólico 5 mg semanal)",
        presentation: "Comprimido 2,5 mg (caixa 24 comp) + Ácido Fólico 5 mg",
        route: "Oral",
        quantity: "1 caixa (uso supervisionado)",
        posology:
          "10 a 25 mg VO EM DOSE ÚNICA SEMANAL (ex.: 4 a 6 comprimidos no mesmo dia da semana; NUNCA uso diário!) + Ácido Fólico 5 mg VO 24h após o Metotrexato",
        frequencyText: "1x por semana (dia fixo da semana)",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "ATENÇÃO — DOSE SEMANAL: tomar a dose prescrita (ex.: 15 mg = 6 comprimidos de 2,5 mg) APENAS UMA VEZ POR SEMANA em dia fixo (NUNCA tomar diariamente!). Tomar Ácido Fólico 5 mg no dia seguinte. Monitorar hemograma, TGO/TGP e creatinina periodicamente; proibido na gestação e evitar álcool.",
      },
      {
        id: "acitretina-25-pso",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Moderada-grave • Lista C2",
        name: "Acitretina",
        presentation: "25 mg cápsula (Retinoide sistêmico — Lista C2)",
        route: "Oral",
        quantity: "30 cápsulas",
        posology:
          "25 mg VO 1x/dia junto à refeição principal (25–50 mg/dia; útil na psoríase palmoplantar/pustulosa). Exige Notificação C2 + Termo de Consentimento",
        frequencyText: "1x ao dia com a refeição principal",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        isSpecialControl: true,
        instructions:
          "Tomar 1 cápsula (25 mg) por via oral uma vez ao dia com refeição rica em gordura. RECEITA ESPECIAL DE RETINOIDES (LISTA C2): altamente teratogênica por até 3 ANOS após o término do tratamento — contraindicada em gestantes e evitar em mulheres com potencial reprodutivo. Monitorar perfil lipídico e função hepática.",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Doença inflamatória imunomediada crônica, sistêmica e geneticamente predisposta, conduzida principalmente pelo eixo IL-23 / Th17 / IL-17 e TNF-alfa.",
          "Promove hiperproliferação acelerada de queratinócitos epidérmicos, angiogênese dérmica e inflamação crônica de baixo grau que eleva o risco cardiovascular e metabólico.",
          "Gatilhos clássicos de exacerbação: estresse emocional, infecções estreptocócicas (psoríase gutata), trauma cutâneo (fenômeno de Koebner), tabagismo, etilismo e fármacos (lítio, betabloqueadores, antimaláricos e suspensão de corticoide sistêmico).",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Psoríase em placas (vulgar — 80–90%): placas eritematosas bem delimitadas com escamas branco-prateadas aderidas, simétricas em cotovelos, joelhos, região lombossacra e couro cabeludo (sinal da vela e orvalho sangrante de Auspitz).",
          "Outras apresentações: psoríase invertida (dobras, com placas lisas eritematosas), gutata (pápulas em gota pós-faringite), palmoplantar, ungueal (pitting, onicólise, mancha em óleo), pustulosa e eritrodérmica.",
          "Investigar sistematicamente sintomas de Artrite Psoriásica (presente em até 30%): dor articular inflamatória matinal, dactilite ('dedo em salsicha'), entesite (tendão calcâneo/fáscia plantar) e lombalgia inflamatória.",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Diagnóstico essencialmente CLÍNICO; biópsia cutânea reservada apenas para apresentações atípicas ou dúvida diagnóstica.",
          "Estratificação de gravidade obrigatória (Consenso SBD 2024): BSA (área de superfície corporal), PASI e DLQI; doença moderada-grave se PASI > 10, BSA > 10%, DLQI > 10 ou acometimento de áreas especiais incapacitantes (face, genitália, palmoplantar, unhas, couro cabeludo grave).",
          "Rastreio obrigatório de comorbidades: PA, IMC/circunferência abdominal, glicemia/HbA1c e perfil lipídico (síndrome metabólica). Antes de sistêmicos (Metotrexato/Acitretina/Biológicos): hemograma, TGO/TGP, creatinina, sorologias (HIV, HBsAg, anti-HBc, anti-HCV), RX tórax/IGRA ou PPD (TB latente) e beta-hCG.",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "Psoríase leve a moderada localizada: terapia tópica — associação fixa Calcipotriol + Betametasona (1ª escolha para placas/couro cabeludo), Clobetasol 0,05% por curto prazo em placas espessas, corticoides de baixa potência ou Tacrolimo em face/dobras, sempre associados a hidratante com Ureia 10%.",
          "Psoríase moderada a grave (PASI/BSA/DLQI > 10, artrite psoriásica ou falha tópica): encaminhar à Dermatologia para Fototerapia NB-UVB ou terapia sistêmica — Metotrexato 10–25 mg/semana VO/SC (+ Ácido Fólico 5 mg/semana), Acitretina 25–50 mg/dia (Lista C2, útil em palmoplantar/pustulosa), Ciclosporina (resgate rápido) ou Imunobiológicos (anti-TNF, anti-IL-12/23, anti-IL-17, anti-IL-23 disponíveis via PCDT/LME no SUS).",
          "Abordagem multidisciplinar de comorbidades: cessação de tabagismo e álcool, controle de peso, manejo de risco cardiovascular e encaminhamento à Reumatologia se suspeita de artrite psoriásica.",
        ],
        callout: {
          tone: "danger",
          text: "NUNCA prescrever corticoide sistêmico oral ou injetável para psoríase em placas (risco de rebote grave, eritrodermia e psoríase pustulosa generalizada). Acitretina (Lista C2) exige contracepção rigorosa por 3 ANOS após suspensão. Metotrexato é estritamente SEMANAL!",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Internação",
        bullets: [
          "Psoríase Eritrodérmica (> 80–90% da área corporal com eritema difuso, calafrios, perda hidroeletrolítica e risco de sepse/insuficiência cardíaca de alto débito) -> internação hospitalar imediata.",
          "Psoríase Pustulosa Generalizada (von Zumbusch): surgimento agudo de pústulas estéreis generalizadas com febre alta, leucocitose e hipocalcemia -> emergência dermatológica.",
          "Toxicidade por Metotrexato (pancitopenia, mucosite grave, dispneia/pneumonite, hepatotoxicidade) -> suspender imediatamente e avaliar ácido folínico (leucovorina) em urgência.",
        ],
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "Sociedade Brasileira de Dermatologia (SBD) — Consenso Brasileiro de Psoríase e Guia de Tratamento (2024).",
          "Ministério da Saúde / CONITEC — Protocolo Clínico e Diretrizes Terapêuticas (PCDT) da Psoríase.",
        ],
      },
    ],
  },
  {
    id: "tinha-dermatofitoses",
    name: "Tinha (Dermatofitoses — Corporis, Cruris, Pedis, Capitis e Unguium)",
    searchAliases: [
      "tinha",
      "tinea",
      "dermatofitose",
      "micose",
      "impingem",
      "frieira",
      "pe de atleta",
      "onicomicose",
      "terbinafina",
      "itraconazol",
      "griseofulvina",
    ],
    cid10: "B35.9",
    category: "Dermatológica",
    firstLineSummary:
      "Formas localizadas (Corporis/Cruris/Pedis): Terbinafina creme 1% (1–2 sem) ou Cetoconazol creme 2% (2–4 sem). Tinea capitis, unguium ou lesões extensas exigem terapia sistêmica (Terbinafina VO, Itraconazol VO ou Griseofulvina na Tinea capitis pediátrica).",
    regimenBadge: "Antifúngico Tópico / Sistêmico",
    pediatricRelevant: true,
    clinicalWarning:
      "NUNCA prescrever creme combinado de antifúngico + corticoide na dermatofitose (provoca tinea incognito, falha terapêutica e disseminação fúngica). Solicitar TGO/TGP basal antes de iniciar antifúngico sistêmico prolongado (Terbinafina ou Itraconazol).",
    reference:
      "Sociedade Brasileira de Dermatologia (SBD-Derm) / Ministério da Saúde — Manejo das Dermatofitoses.",
    guidelineYear: "2024",
    medications: [
      {
        id: "terbinafina-creme-1",
        audience: "all",
        defaultSelected: true,
        lineTag: "1ª linha tópica • Localizada",
        name: "Cloridrato de Terbinafina creme 1%",
        presentation: "Creme dermatológico 10 mg/g (bisnaga 20 g)",
        route: "Tópica",
        quantity: "1 bisnaga",
        posology:
          "Aplicar 1 a 2x/dia sobre a lesão e margem de 2 cm de pele sã por 1 a 2 semanas (Tinea corporis, cruris e pedis interdigital)",
        frequencyText: "de 12 em 12 horas por 14 dias",
        scheduleInterval: "12/12h",
        durationDays: 14,
        instructions:
          "Lavar e secar bem a região antes de aplicar camada fina do creme ultrapassando cerca de 2 cm além da borda da lesão, 1 a 2 vezes ao dia por 14 dias. Manter a pele seca e arejada.",
      },
      {
        id: "cetoconazol-creme-2",
        audience: "all",
        defaultSelected: false,
        lineTag: "Alternativa tópica • 2–4 sem",
        name: "Cetoconazol creme 2%",
        presentation: "Creme dermatológico 20 mg/g (bisnaga 30 g)",
        route: "Tópica",
        quantity: "1 bisnaga",
        posology:
          "Aplicar 1 a 2x/dia sobre as lesões e margem de 2 cm por 2 a 4 semanas (manter 1 semana após desaparecimento clínico para evitar recidiva)",
        frequencyText: "de 12 em 12 horas por 21 a 28 dias",
        scheduleInterval: "12/12h",
        durationDays: 21,
        instructions:
          "Aplicar camada fina sobre a lesão e bordas adjacentes 2 vezes ao dia durante 3 a 4 semanas, continuando por 7 dias após melhora visual completa.",
      },
      {
        id: "terbinafina-250-vo",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Sistêmica • Unguium / Capitis / Extensa",
        name: "Cloridrato de Terbinafina",
        presentation: "250 mg comprimido",
        route: "Oral",
        quantity: "28 comprimidos (renovar conforme sítio)",
        posology:
          "250 mg VO 1x/dia — Corporis/Cruris extensa: 2–4 sem; Pedis mocassim: 2–6 sem; Tinea capitis (Trichophyton): 4 sem; Onicomicose: 6 semanas (mãos) ou 12 semanas (pés). Checar TGO/TGP basal",
        frequencyText: "1x ao dia (duração conforme topografia)",
        scheduleInterval: "24/24h",
        durationDays: 42,
        instructions:
          "Tomar 1 comprimido (250 mg) por via oral uma vez ao dia após refeição (6 semanas para unhas das mãos; 12 semanas para unhas dos pés; 2 a 4 semanas para lesões cutâneas extensas). Realizar dosagem basal de TGO/TGP antes do uso prolongado.",
      },
      {
        id: "itraconazol-100-vo",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Sistêmica • Alternativa / Pulsoterapia",
        name: "Itraconazol",
        presentation: "100 mg cápsula",
        route: "Oral",
        quantity: "28 cápsulas",
        posology:
          "200 mg (2 cápsulas) VO 1x/dia com refeição por 1–2 sem (corporis/cruris/pedis extensa) OU pulsoterapia 200 mg 12/12h por 7 dias/mês (2 pulsos mãos; 3 pulsos pés). Checar interações medicamentosas e TGO/TGP",
        frequencyText: "1x ao dia junto à refeição principal",
        scheduleInterval: "24/24h",
        durationDays: 28,
        instructions:
          "Tomar as cápsulas imediatamente após refeição principal (absorção depende de acidez gástrica; evitar uso simultâneo com IBP/antiácidos). Revisar interações medicamentosas (estatinas, bloqueadores de canal de cálcio, anticoagulantes) e função hepática.",
      },
      {
        id: "griseofulvina-500-vo",
        audience: "all",
        defaultSelected: false,
        lineTag: "Tinea capitis • Clássica pediátrica",
        name: "Griseofulvina",
        presentation: "500 mg comprimido (forma microcristalina)",
        route: "Oral",
        quantity: "42 comprimidos (ajustar por peso na pediatria)",
        posology:
          "Pediatria (Tinea capitis — especialmente Microsporum canis): 20 a 25 mg/kg/dia VO (máx 1000 mg/dia) com alimento gorduroso por 6 a 8 semanas; Adulto: 500 mg/dia por 6 a 8 semanas. Calcular peso antes de prescrever em crianças",
        frequencyText: "1x ao dia (ou 12/12h) com alimento gorduroso por 6 a 8 semanas",
        scheduleInterval: "24/24h",
        durationDays: 42,
        instructions:
          "Administrar por via oral junto a refeição com leite ou alimento gorduroso por 6 a 8 semanas (em pediatria, calcular exatamente 20 a 25 mg/kg/dia conforme peso registrado). Associar xampu antifúngico (cetoconazol 2% 2–3x/semana) para reduzir transmissão de esporos.",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Infecções fúngicas superficiais causadas por fungos queratinofílicos (dermatófitos) dos gêneros Trichophyton (T. rubrum, T. tonsurans, T. mentagrophytes), Microsporum (M. canis — contato com cães/gatos) e Epidermophyton (E. floccosum).",
          "Acometem exclusivamente estruturas queratinizadas: estrato córneo da pele, pelos (Tinea capitis) e lâmina ungueal (Tinea unguium).",
          "Umidade, oclusão, sudorese excessiva, diabetes mellitus, imunossupressão e compartilhamento de toalhas/pentes/calçados favorecem transmissão e recorrência.",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Tinea corporis e Tinea cruris: placas anulares/circinadas pruriginosas com borda eritematodescamativa elevada, papulovesiculosa e tendência ao clareamento central (em cruris geralmente poupa o escroto, diferenciando de candidíase).",
          "Tinea pedis: maceração e fissuras interdigitais ('frieira'), padrão hiperceratótico plantar em 'mocassim' ou vesiculobolhoso.",
          "Tinea capitis (predomínio infantil): placas de alopecia com descamação, pelos tonsurados ('pontos pretos') e linfadenopatia cervical; forma inflamatória grave forma massa boggy supurativa (Kerion celsi).",
          "Tinea unguium (onicomicose): hiperceratose subungueal, onicólise, espessamento e coloração amarelada/esbranquiçada distal ou proximal.",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Tinea corporis/cruris/pedis típica: diagnóstico clínico; em lesões atípicas, extensas, refratárias ou previamente tratadas com corticoide (tinea incognito), solicitar exame micológico direto (KOH 10–20%) e cultura para fungos.",
          "Tinea unguium e Tinea capitis: recomenda-se fortemente confirmação laboratorial (micológico direto + cultura) ANTES de iniciar tratamento sistêmico prolongado (evita tratar psoríase ungueal, trauma ou alopecia areata como micose).",
          "Antes de terapia sistêmica prolongada (Terbinafina ou Itraconazol > 4 semanas): solicitar TGO/TGP basais (e hemograma se > 6 semanas ou hepatopatia/comorbidades).",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "Formas localizadas (Corporis, Cruris e Pedis não complicada): antifúngico tópico isolado — Terbinafina creme 1% por 1–2 semanas (fungicida, maior taxa de cura rápida) OU derivado azólico (Cetoconazol 2%, Miconazol 2% ou Clotrimazol 1%) por 2–4 semanas.",
          "Tinea capitis exige SEMPRE tratamento sistêmico (tópicos não penetram o folículo piloso): Griseofulvina 20–25 mg/kg/dia por 6–8 semanas (1ª escolha para Microsporum canis em crianças) OU Terbinafina VO ajustada por peso por 4 semanas (excelente para Trichophyton tonsurans), associados a xampu de Cetoconazol 2% 2–3x/semana para reduzir contágio.",
          "Tinea unguium (acometimento > 50% da lâmina, matriz ou múltiplas unhas): Terbinafina 250 mg/dia (6 semanas mãos / 12 semanas pés — maior taxa de cura micológica) OU Itraconazol em pulsoterapia; formas distais leves sem envolvimento matricial podem usar Ciclopirox 8% ou Amorolfina 5% esmalte.",
          "Medidas ambientais: secar rigorosamente dobras e espaços interdigitais, evitar compartilhar toalhas/pentes/lixas e examinar/tratar animais domésticos se suspeita de M. canis.",
        ],
        callout: {
          tone: "danger",
          text: "NUNCA prescrever cremes combinados contendo antifúngico + corticoide (ex.: cetoconazol + betametasona) para dermatofitoses: mascaram a inflamação, causam tinea incognito, promovem disseminação fúngica e induzem atrofia/estrias.",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Encaminhamento",
        bullets: [
          "Kerion celsi (Tinea capitis inflamatória intensa com nódulo doloroso, pústulas e risco de alopecia cicatricial definitiva): NÃO drenar cirurgicamente! Iniciar antifúngico sistêmico imediato + avaliação dermatológica (pode associar curso curto de corticoide oral apenas sob supervisão especializada após antifúngico iniciado).",
          "Tinea pedis fissurada evoluindo com eritema expansivo, calor, dor e febre (porta de entrada para erisipela/celulite, especialmente em diabéticos): iniciar antibiótico sistêmico imediatamente.",
          "Sintomas de hepatotoxicidade durante Terbinafina/Itraconazol (icterícia, colúria, náuseas persistentes, fadiga intensa): suspender antifúngico oral imediatamente e dosar TGO/TGP/bilirrubinas.",
        ],
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "Sociedade Brasileira de Dermatologia (SBD-Derm) — Consenso e Recomendações no Manejo das Dermatofitoses e Onicomicoses (2024).",
          "Ministério da Saúde — Dermatologia na Atenção Básica: Micoses Superficiais.",
        ],
      },
    ],
  },
];
