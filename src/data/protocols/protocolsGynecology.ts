import type { UnifiedClinicalProtocol } from "../../types";

export const PROTOCOLS_GYNECOLOGY: UnifiedClinicalProtocol[] = [
  {
    id: "menopausa-climaterio",
    name: "Menopausa e Síndrome Climatérica",
    searchAliases: [
      "menopausa",
      "climaterio",
      "fogachos",
      "ondas de calor",
      "thm",
      "terapia hormonal",
      "estradiol",
      "progesterona",
      "sgm",
      "fezolinetanto",
    ],
    cid10: "N95.1",
    category: "Ginecológica",
    firstLineSummary:
      "Terapia Hormonal da Menopausa (THM) na janela de oportunidade (< 60 anos ou < 10 anos de menopausa): Estradiol transdérmico gel 0,06% + Progesterona micronizada 100–200 mg/noite (obrigatória se útero intacto). Se contraindicação à THM: Venlafaxina ou Fezolinetanto.",
    regimenBadge: "THM Janela de Oportunidade / Não Hormonal",
    pediatricRelevant: false,
    clinicalWarning:
      "CRÍTICO: Mulheres com útero intacto DEVEM associar progestagênio ao estrogênio para proteção endometrial. Contraindicações absolutas à THM: câncer de mama ou endométrio prévio/atual, sangramento vaginal inexplicado, TEV/TEP prévio, hepatopatia ativa e DAC/AVC prévios.",
    reference:
      "FEBRASGO / SOBRAC / EMAS — Consenso Brasileiro de Terapêutica Hormonal do Climatério.",
    guidelineYear: "2024",
    medications: [
      {
        id: "estradiol-gel-006",
        audience: "adult",
        defaultSelected: true,
        lineTag: "1ª linha THM • Transdérmico",
        name: "Estradiol gel transdérmico 0,06%",
        presentation: "Gel transdérmico 0,6 mg/g (frasco dosador 80 g — 1 pump = 0,75 mg)",
        route: "Tópica",
        quantity: "1 frasco",
        posology:
          "1 a 2 pumps (0,75 a 1,5 mg de estradiol) sobre pele limpa e seca (braços/ombros/coxas) 1x/dia; preferencial em HAS, obesidade e risco trombótico",
        frequencyText: "1x ao dia sobre a pele (uso contínuo)",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Aplicar 1 a 2 pumps sobre pele íntegra de braços ou coxas uma vez ao dia, aguardando secar antes de vestir-se. NUNCA aplicar sobre as mamas ou mucosa genital.",
      },
      {
        id: "progesterona-micronizada-100",
        audience: "adult",
        defaultSelected: true,
        lineTag: "Obrigatória se útero intacto",
        name: "Progesterona Micronizada",
        presentation: "100 mg cápsula mole",
        route: "Oral",
        quantity: "30 cápsulas",
        posology:
          "100 mg VO à noite contínuo (ou 200 mg VO à noite por 12–14 dias/mês no esquema sequencial) para proteção endometrial em pacientes com útero",
        frequencyText: "1x ao dia à noite ao deitar",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 cápsula (100 mg) por via oral à noite ao deitar, de uso contínuo (ou 200 mg por 12 a 14 dias/mês se esquema cíclico). Dispensável apenas em mulheres histerectomizadas sem endometriose residual.",
      },
      {
        id: "estriol-creme-sgm",
        audience: "adult",
        defaultSelected: false,
        lineTag: "SGM isolada • Estrogênio tópico",
        name: "Estriol creme vaginal",
        presentation: "1 mg/g creme vaginal (bisnaga 50 g + aplicador)",
        route: "Tópica",
        quantity: "1 bisnaga",
        posology:
          "1 aplicador (0,5 mg) via vaginal à noite por 14 dias; após, manutenção 2x por semana (não requer progestagênio)",
        frequencyText: "1x à noite por 14 dias, depois 2x por semana",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Aplicar 1 dose (0,5 mg) profundamente por via vaginal à noite por 14 dias consecutivos e, em seguida, manter 2 vezes por semana para alívio de ressecamento, dispareunia e sintomas urinários da SGM.",
      },
      {
        id: "venlafaxina-climaterio",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Não hormonal • Lista C1",
        name: "Cloridrato de Venlafaxina",
        presentation: "37,5 mg cápsula de liberação prolongada",
        route: "Oral",
        quantity: "30 cápsulas",
        posology:
          "37,5 mg VO 1x/dia por 1–2 semanas, podendo titular para 75 mg/dia se fogachos persistentes (opção quando há CI à THM)",
        frequencyText: "1x ao dia com alimento",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        isSpecialControl: true,
        instructions:
          "Tomar 1 cápsula (37,5 mg) por via oral uma vez ao dia com alimento (ajustar para 75 mg/dia conforme resposta e pressão arterial). Receita de Controle Especial em 2 vias (Lista C1). Não suspender abruptamente.",
      },
      {
        id: "fezolinetanto-45",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Não hormonal • Antagonista NK3",
        name: "Fezolinetanto",
        presentation: "45 mg comprimido revestido",
        route: "Oral",
        quantity: "30 comprimidos",
        posology:
          "45 mg VO 1x/dia para sintomas vasomotores moderados a graves em pacientes com CI ou recusa à THM (monitorar transaminases)",
        frequencyText: "1x ao dia no mesmo horário",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (45 mg) por via oral uma vez ao dia, sempre no mesmo horário, inteiro. Dosar TGO/TGP e bilirrubinas antes do início e nos primeiros 3 meses; suspender se icterícia ou elevação significativa de transaminases.",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Menopausa natural é definida retrospectivamente após 12 meses consecutivos de amenorreia em mulheres acima de 45 anos, decorrente da falência folicular ovariana e queda acentuada do estradiol.",
          "A privação estrogênica desregula o centro termorregulador hipotalâmico (neurônios KNDy / receptor NK3), desencadeando sintomas vasomotores (fogachos e sudorese noturna).",
          "A longo prazo, promove atrofia urogenital (Síndrome Geniturinária da Menopausa — SGM), perda acelerada de massa óssea (osteopenia/osteoporose) e piora do perfil cardiometabólico.",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Sintomas vasomotores: ondas de calor súbitas (fogachos), sudorese noturna, palpitações e fragmentação do sono.",
          "Síndrome Geniturinária da Menopausa (SGM): ressecamento vaginal, dispareunia, ardência vulvar, urgência urinária e infecções urinárias recorrentes.",
          "Sintomas neuropsíquicos e somáticos: insônia, irritabilidade, labilidade emocional, fadiga, artralgias e queixas cognitivas leves.",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Diagnóstico em mulheres >= 45 anos com sintomas típicos e irregularidade/amenorreia é eminentemente CLÍNICO — não é necessário dosar FSH de rotina.",
          "Solicitar FSH/LH, estradiol, TSH, prolactina e beta-hCG em mulheres < 45 anos com amenorreia para investigar Insuficiência Ovariana Prematura (IOP) e diagnósticos diferenciais.",
          "Avaliação pré-THM obrigatória: mamografia recente (rastreio conforme idade/risco), perfil lipídico, glicemia de jejum/HbA1c, função hepática, aferição da PA e cálculo do risco cardiovascular; USG transvaginal apenas se sangramento uterino anormal.",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "Janela de oportunidade para THM (FEBRASGO/SOBRAC 2024): iniciar preferencialmente em mulheres sintomáticas com < 60 anos ou < 10 anos de menopausa, usando a menor dose eficaz.",
          "Mulheres com útero intacto: associação estrogênio + progestagênio OBRIGATÓRIA (Progesterona micronizada 100 mg/noite contínuo ou 200 mg/noite por 12–14 dias/mês, ou DIU-LNG) para evitar hiperplasia/câncer de endométrio. Mulheres histerectomizadas: estrogênio isolado (exceto se endometriose residual).",
          "Preferir via transdérmica (Estradiol gel 0,06% ou adesivo) em mulheres com obesidade, HAS, hipertrigliceridemia, tabagismo ou risco aumentado de tromboembolismo venoso (evita 1ª passagem hepática).",
          "SGM isolada sem fogachos: estrogênio tópico vaginal de baixa dose (Estriol 1 mg/g ou Promestrieno 10 mg/g) + hidratantes/lubrificantes vaginais — não necessita progestagênio.",
          "Opções não hormonais (quando há contraindicação ou recusa à THM): Venlafaxina 37,5–75 mg/dia, Desvenlafaxina, Escitalopram, Paroxetina (evitar se uso de tamoxifeno!), Gabapentina ou Fezolinetanto 45 mg/dia (antagonista seletivo do receptor NK3).",
          "Medidas de estilo de vida: cessação do tabagismo, exercício resistido e aeróbico, aporte adequado de cálcio dietético e vitamina D, controle ponderal.",
        ],
        callout: {
          tone: "danger",
          text: "Contraindicações absolutas à THM sistêmica: câncer de mama ou endométrio prévio/atual, sangramento vaginal inexplicado, TEV/TEP prévio ou trombofilia de alto risco, doença hepática ativa, DAC/AVC prévios e porfiria cutânea tarda.",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Investigação",
        bullets: [
          "Sangramento vaginal na pós-menopausa (especialmente fora do período inicial de adaptação da THM): obriga investigação imediata com USG transvaginal e biópsia endometrial se eco endometrial >= 4–5 mm ou sangramento persistente.",
          "Sinais de tromboembolismo (edema assimétrico de panturrilha, dor torácica súbita, dispneia), déficit neurológico focal ou nódulo mamário novo: suspender THM imediatamente e avaliar em urgência.",
          "Icterícia, colúria ou dor em hipocôndrio direito em usuárias de Fezolinetanto ou THM oral: suspender imediatamente e dosar transaminases/bilirrubinas.",
        ],
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "FEBRASGO / SOBRAC — Consenso Brasileiro de Terapêutica Hormonal do Climatério (2024).",
          "EMAS (European Menopause and Andropause Society) / IMS — Recommendations on Menopausal Hormone Therapy and Non-Hormonal Management (2024).",
        ],
      },
    ],
  },
  {
    id: "sop",
    name: "Síndrome dos Ovários Policísticos (SOP)",
    searchAliases: [
      "sop",
      "ovario policistico",
      "ovarios policisticos",
      "hirsutismo",
      "hiperandrogenismo",
      "rotterdam",
      "letrozol",
      "drospirenona",
      "espironolactona",
      "metformina sop",
    ],
    cid10: "E28.2",
    category: "Ginecológica",
    firstLineSummary:
      "Mudança de estilo de vida (perda de 5–10% do peso se sobrepeso) + ACO combinado (Etinilestradiol + Drospirenona) se sem desejo gestacional; Metformina na resistência insulínica/IMC elevado; Espironolactona para hirsutismo (com contracepção); Letrozol como 1ª linha na indução de ovulação.",
    regimenBadge: "MEV + ACO / Metabólico / Ovulação",
    pediatricRelevant: false,
    clinicalWarning:
      "Checar critérios de elegibilidade da OMS antes de prescrever ACO combinado com estrogênio (CONTRAINDICADO em enxaqueca com aura, TEV/TEP prévio, tabagismo >= 35 anos e HAS descontrolada). Espironolactona exige contracepção eficaz. Rastrear DM2 e dislipidemia.",
    reference:
      "Diretriz Internacional Baseada em Evidências para SOP (2023) / FEBRASGO (2024).",
    guidelineYear: "2024",
    medications: [
      {
        id: "ee-drospirenona-sop",
        audience: "adult",
        defaultSelected: true,
        lineTag: "1ª linha • Sem desejo gestacional",
        name: "Etinilestradiol 30 mcg + Drospirenona 3 mg",
        presentation: "Comprimido revestido (cartela com 21 comprimidos)",
        route: "Oral",
        quantity: "3 cartelas",
        posology:
          "1 comprimido VO 1x/dia por 21 dias seguidos de pausa de 7 dias (regularização menstrual, proteção endometrial e controle do hiperandrogenismo)",
        frequencyText: "1x ao dia sempre no mesmo horário",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido por via oral todos os dias no mesmo horário por 21 dias, seguido de pausa de 7 dias antes de iniciar nova cartela. Checar ausência de contraindicações da OMS ao estrogênio (enxaqueca com aura, TEV prévio, tabagismo >= 35 anos, HAS).",
      },
      {
        id: "metformina-sop",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Resistência insulínica / IMC elevado",
        name: "Cloridrato de Metformina",
        presentation: "500 mg (ou 850 mg) comprimido revestido",
        route: "Oral",
        quantity: "60 comprimidos",
        posology:
          "Iniciar 500 mg VO 1x/dia no jantar e titular semanalmente para 500–850 mg de 12/12h (dose alvo habitual 1500–2000 mg/dia; preferir XR se intolerância GI)",
        frequencyText: "de 12 em 12 horas junto às refeições",
        scheduleInterval: "12/12h",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (500 mg) por via oral no jantar na 1ª semana e, se boa tolerância gastrointestinal, passar para 1 comprimido de 12 em 12 horas junto ao almoço e jantar (ajustar para 850 mg 12/12h conforme perfil metabólico).",
      },
      {
        id: "espironolactona-sop",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Hirsutismo • Com contracepção",
        name: "Espironolactona",
        presentation: "50 mg comprimido",
        route: "Oral",
        quantity: "30 comprimidos",
        posology:
          "50 a 100 mg VO 1x/dia (ou dividido 12/12h) para hirsutismo/acne refratários após >= 6 meses de ACO; OBRIGATÓRIO associar contracepção eficaz",
        frequencyText: "1x ao dia pela manhã",
        scheduleInterval: "24/24h",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (50 mg; titular até 100 mg/dia) por via oral uma vez ao dia. Uso OBRIGATORIAMENTE associado a método contraceptivo eficaz pelo risco de feminização de feto masculino em caso de gestação.",
      },
      {
        id: "letrozol-2-5-sop",
        audience: "adult",
        defaultSelected: false,
        lineTag: "1ª linha • Indução de ovulação",
        name: "Letrozol",
        presentation: "2,5 mg comprimido revestido",
        route: "Oral",
        quantity: "5 comprimidos",
        posology:
          "2,5 mg VO 1x/dia por 5 dias consecutivos (do 3º ao 7º dia do ciclo menstrual) para indução de ovulação em mulheres com desejo gestacional (excluir gravidez antes)",
        frequencyText: "1x ao dia por 5 dias (3º ao 7º dia do ciclo)",
        scheduleInterval: "24/24h",
        durationDays: 5,
        instructions:
          "Tomar 1 comprimido (2,5 mg) por via oral uma vez ao dia do 3º ao 7º dia do ciclo menstrual, somente após descartar gestação e sob acompanhamento ginecológico/reprodutivo (pode ser escalonado até 5–7,5 mg/dia em ciclos subsequentes se anovulação).",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Endocrinopatia multifatorial caracterizada por disfunção do eixo hipotálamo-hipófise-ovário (aumento da pulsatilidade de GnRH e relação LH/FSH), hiperandrogenismo ovariano/adrenal e hiperinsulinemia compensatória por resistência insulínica.",
          "A hiperinsulinemia reduz a produção hepática de SHBG, elevando a fração livre de testosterona e perpetuando a anovulação crônica.",
          "Associa-se a risco aumentado ao longo da vida para Diabetes Mellitus tipo 2, dislipidemia, doença hepática esteatótica, hipertensão, hiperplasia endometrial e transtornos de humor.",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Critérios de Rotterdam atualizados (Diretriz Internacional 2023) — exige >= 2 de 3 após excluir diagnósticos diferenciais: (1) disfunção ovulatória (ciclos < 21 ou > 35 dias, ou < 8 ciclos/ano); (2) hiperandrogenismo clínico (hirsutismo por Ferriman-Gallwey modificado >= 4–6, acne grave, alopecia androgênica) ou bioquímico; (3) morfologia ovariana policística ao USG (>= 20 folículos/ovário com transdutor >= 8 MHz ou volume >= 10 mL) OU hormônio antimülleriano (AMH) elevado em adultas.",
          "Em adolescentes (< 8 anos pós-menarca), NÃO utilizar USG ovariano nem AMH para diagnóstico (exigir disfunção ovulatória + hiperandrogenismo).",
          "Sinais metabólicos associados: acantose nigricans, adiposidade central e dificuldade de concepção.",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Exclusão obrigatória de diagnósticos diferenciais: TSH, prolactina, 17-hidroxiprogesterona (hiperplasia adrenal congênita forma não clássica — coletar na fase folicular precoce), beta-hCG se amenorreia e triagem de Síndrome de Cushing se clínica sugestiva.",
          "Avaliação androgênica (se dúvida clínica): testosterona total, SHBG (cálculo do índice de androgênios livres) e androstenediona/SDHEA.",
          "Rastreio metabólico obrigatório ao diagnóstico e periódico: TOTG 75 g (preferencial na Diretriz 2023) ou glicemia de jejum + HbA1c, perfil lipídico completo, PA e IMC/circunferência abdominal.",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "Pilar obrigatório para todas: mudança de estilo de vida (dieta equilibrada e exercício físico regular); perda ponderal de 5–10% em pacientes com sobrepeso/obesidade já melhora sensibilidade insulínica, ciclos e fertilidade.",
          "Sem desejo gestacional: Anticoncepcional Hormonal Combinado (ACO) de baixa dose (ex.: Etinilestradiol 30 mcg + Drospirenona 3 mg, ou EE + Levonorgestrel) como 1ª linha para regularizar ciclos, proteger o endométrio e reduzir androgênios; avaliar criteriosamente risco tromboembólico pela OMS.",
          "Metformina (500–2000 mg/dia): indicada em pacientes com IMC >= 25 kg/m2, intolerância à glicose, DM2 ou fatores de risco metabólicos (pode ser associada ao ACO).",
          "Hirsutismo refratário após 6 meses de ACO (ou se CI ao ACO): associar antiandrogênio como Espironolactona 50–100 mg/dia (sempre com método contraceptivo seguro) + medidas cosméticas/depilação a laser.",
          "Com desejo gestacional e anovulação: Letrozol 2,5 mg/dia (3º–7º dia do ciclo) é a 1ª linha farmacológica atual (superior ao citrato de clomifeno em taxas de ovulação e nascidos vivos).",
        ],
        callout: {
          tone: "warning",
          text: "Antes de prescrever ACO combinado com estrogênio, aplicar critérios de elegibilidade OMS: contraindicação absoluta em enxaqueca com aura, TEV prévio, tabagismo >= 35 anos e HAS descontrolada.",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Investigação",
        bullets: [
          "Virilização rápida (clitoromegalia, engrossamento vocal, alopecia temporal acentuada) ou testosterona total > 150–200 ng/dL: investigar tumor ovariano ou adrenal produtor de androgênios com imagem dedicada.",
          "Amenorreia prolongada (> 90 dias) sem uso de progestagênio ou sangramento uterino anormal em mulher com fatores de risco: avaliar espessamento/hiperplasia endometrial.",
          "Rastreio ativo de ansiedade, depressão, transtornos alimentares e apneia obstrutiva do sono (alta prevalência na SOP).",
        ],
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "International Evidence-Based Guideline for the Assessment and Management of Polycystic Ovary Syndrome (2023).",
          "FEBRASGO — Protocolo Clínico de Síndrome dos Ovários Policísticos (2024).",
          "OMS — Critérios Médicos de Elegibilidade para Uso de Métodos Anticoncepcionais.",
        ],
      },
    ],
  },
  {
    id: "vaginites-vaginoses",
    name: "Vaginites e Vaginoses (Vaginose Bacteriana e Tricomoníase)",
    searchAliases: [
      "vaginite",
      "vaginose",
      "vaginose bacteriana",
      "gardnerella",
      "tricomoniase",
      "trichomonas",
      "corrimento vaginal",
      "amsel",
      "metronidazol",
      "vulvovaginite",
    ],
    cid10: "N76.0",
    category: "Ginecológica",
    firstLineSummary:
      "Vaginose Bacteriana (1ª linha): Metronidazol 500 mg VO 12/12h por 7 dias (ou gel vaginal 100 mg/g por 5 noites); 2ª linha: Clindamicina 300 mg VO 12/12h por 7 dias. Tricomoníase: Metronidazol 2000 mg VO dose única + tratamento obrigatório da parceria sexual.",
    regimenBadge: "Antimicrobiano VO / Vaginal (PCDT IST)",
    pediatricRelevant: false,
    clinicalWarning:
      "Orientar abstenção de álcool durante e até 24–48h após o término do Metronidazol (efeito dissulfiram). Na Tricomoníase (IST), é OBRIGATÓRIO tratar as parcerias sexuais e manter abstinência até conclusão. Para Candidíase Vulvovaginal, utilizar o protocolo próprio já cadastrado no catálogo.",
    reference:
      "Ministério da Saúde — PCDT para Atenção Integral às Pessoas com IST (2022/2024) / FEBRASGO.",
    guidelineYear: "2024",
    medications: [
      {
        id: "metronidazol-500-vb",
        audience: "adult",
        defaultSelected: true,
        lineTag: "VB 1ª linha VO • 7d",
        name: "Metronidazol",
        presentation: "500 mg comprimido (ou 2 comprimidos de 250 mg)",
        route: "Oral",
        quantity: "14 comprimidos",
        posology:
          "500 mg VO de 12/12h por 7 dias (1ª linha na Vaginose Bacteriana; também esquema alternativo eficaz na Tricomoníase)",
        frequencyText: "de 12 em 12 horas por 7 dias",
        scheduleInterval: "12/12h",
        durationDays: 7,
        instructions:
          "Tomar 1 comprimido de 500 mg (ou 2 comprimidos de 250 mg) por via oral de 12 em 12 horas durante 7 dias, preferencialmente após as refeições. Não ingerir bebidas alcoólicas durante o tratamento e até 48 horas após o término.",
      },
      {
        id: "metronidazol-gel-vaginal",
        audience: "adult",
        defaultSelected: false,
        lineTag: "VB 1ª linha tópica • 5 noites",
        name: "Metronidazol gel vaginal 100 mg/g",
        presentation: "Gel vaginal 100 mg/g (bisnaga 50 g com aplicadores)",
        route: "Tópica",
        quantity: "1 bisnaga",
        posology:
          "1 aplicador cheio (5 g) por via vaginal, à noite ao deitar, durante 5 noites consecutivas (Vaginose Bacteriana; NÃO usar como monoterapia em Tricomoníase)",
        frequencyText: "1x ao dia à noite por 5 noites",
        scheduleInterval: "24/24h",
        durationDays: 5,
        instructions:
          "Aplicar 1 aplicador cheio (5 g) profundamente por via vaginal, à noite ao deitar, durante 5 noites seguidas. Evitar relações sexuais e bebidas alcoólicas durante o uso.",
      },
      {
        id: "clindamicina-300-vb",
        audience: "adult",
        defaultSelected: false,
        lineTag: "VB 2ª linha VO • 7d",
        name: "Cloridrato de Clindamicina",
        presentation: "300 mg cápsula",
        route: "Oral",
        quantity: "14 cápsulas",
        posology:
          "300 mg VO de 12/12h por 7 dias (alternativa na Vaginose Bacteriana em intolerância ou recorrência ao Metronidazol)",
        frequencyText: "de 12 em 12 horas por 7 dias",
        scheduleInterval: "12/12h",
        durationDays: 7,
        instructions:
          "Tomar 1 cápsula (300 mg) por via oral de 12 em 12 horas durante 7 dias, com um copo cheio de água para evitar irritação esofágica.",
      },
      {
        id: "metronidazol-2000-tricomon",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Tricomoníase • Dose única + Parceria",
        name: "Metronidazol (esquema 2000 mg dose única)",
        presentation: "500 mg comprimido (4 comprimidos = 2000 mg)",
        route: "Oral",
        quantity: "4 comprimidos (prescrever também para parceria sexual)",
        posology:
          "2000 mg (4 comprimidos de 500 mg) VO em dose única para Tricomoníase; tratar obrigatoriamente parcerias sexuais com o mesmo esquema",
        frequencyText: "dose única oral",
        scheduleInterval: "Dose Única",
        durationDays: 1,
        instructions:
          "Tomar os 4 comprimidos (2000 mg) por via oral em dose única após refeição leve. É OBRIGATÓRIO tratar simultaneamente a parceria sexual e evitar relações sexuais até conclusão do tratamento e desaparecimento dos sintomas. Não ingerir álcool por 48 horas.",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Vaginose Bacteriana (VB): disbiose polimicrobiana caracterizada pela depleção de lactobacilos produtores de peróxido de hidrogênio e supercrescimento de anaeróbios (Gardnerella vaginalis, Fannyhessea vaginae, Mobiluncus, Prevotella). NÃO é classicamente considerada IST, embora associada à atividade sexual.",
          "Tricomoníase: infecção sexualmente transmissível (IST) causada pelo protozoário flagelado Trichomonas vaginalis, associada a aumento do risco de aquisição de HIV, DIP e desfechos obstétricos adversos (ruptura prematura de membranas e parto pré-termo).",
          "Para Candidíase Vulvovaginal (pH < 4,5 e corrimento grumoso), consultar o protocolo específico já disponível no catálogo.",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Vaginose Bacteriana: corrimento fino, homogêneo, acinzentado ou esbranquiçado, com odor fétido característico ('peixe podre') que piora após o coito ou menstruação; geralmente sem inflamação vulvovaginal intensa.",
          "Tricomoníase: corrimento abundante amarelo-esverdeado, bolhoso/espumoso, fétido, associado a prurido/ardor vulvar, dispareunia, disúria e colo uterino em aspecto de 'framboesa' (colpite focal / manchas de Schiller).",
          "Cerca de 50% das mulheres com VB ou tricomoníase podem ser oligoassintomáticas ou assintomáticas.",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Vaginose Bacteriana — Critérios de Amsel (diagnóstico com >= 3 de 4): (1) corrimento homogêneo fino; (2) pH vaginal > 4,5; (3) teste das aminas (Whiff test com KOH 10%) positivo; (4) presença de clue cells (células-alvo) na microscopia a fresco ou Gram (Escore de Nugent >= 7).",
          "Tricomoníase: microscopia a fresco com salina (trofozoítos móveis flagelados), pH vaginal > 4,5 ou teste molecular (NAAT/PCR — maior sensibilidade).",
          "Na suspeita ou confirmação de Tricomoníase (IST): ofertar obrigatoriamente testes rápidos para HIV, Sífilis, Hepatite B e Hepatite C, além de rastreio para Clamídia e Gonorreia se indicado.",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "Vaginose Bacteriana (1ª linha PCDT IST MS): Metronidazol 500 mg VO de 12/12h por 7 dias (ou 250 mg — 2 comp 12/12h por 7 dias) OU Metronidazol gel vaginal 100 mg/g 1 aplicador à noite por 5 dias.",
          "Vaginose Bacteriana (2ª linha / intolerância ou recorrência): Clindamicina 300 mg VO de 12/12h por 7 dias (ou creme vaginal 2% por 7 noites). Não há indicação de tratar parceria sexual masculina de rotina na VB.",
          "Tricomoníase (PCDT IST MS): Metronidazol 2000 mg VO em dose única (ou Metronidazol 500 mg VO 12/12h por 7 dias — preferido em pessoas vivendo com HIV ou falha da dose única). Tratar OBRIGATORIAMENTE parcerias sexuais e orientar abstinência sexual até conclusão.",
          "Gestantes sintomáticas: Metronidazol oral é seguro e indicado (tratar VB sintomática e toda tricomoníase na gestação).",
          "Orientação sanitária: receita de antimicrobiano em 2 vias (RDC 471/2021) para Metronidazol e Clindamicina; proibir consumo de álcool durante o uso e até 24–48h após o término do Metronidazol.",
        ],
        callout: {
          tone: "warning",
          text: "Na Tricomoníase, o tratamento da parceria sexual é obrigatório para interromper a cadeia de transmissão e evitar reinfecção. Evitar álcool durante e até 48h após o Metronidazol (efeito antabuse/dissulfiram).",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Internação",
        bullets: [
          "Dor pélvica ou hipogástrica, dor à mobilização do colo uterino ou anexial, febre ou corrimento cervical mucopurulento: suspeitar de Doença Inflamatória Pélvica (DIP) e iniciar protocolo específico imediatamente.",
          "Gestante com corrimento associado a perda líquida amniótica, contrações uterinas ou sangramento vaginal: encaminhamento obstétrico urgente.",
          "Recorrência frequente de VB (>= 3 episódios/ano): avaliar esquema supressivo tópico prolongado e afastar outras ISTs ou corpo estranho retido.",
        ],
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "Ministério da Saúde — Protocolo Clínico e Diretrizes Terapêuticas para Atenção Integral às Pessoas com Infecções Sexualmente Transmissíveis (PCDT-IST, 2022/2024).",
          "FEBRASGO — Diretrizes Brasileiras no Manejo das Vulvovaginites e Vaginose Bacteriana.",
        ],
      },
    ],
  },
];
