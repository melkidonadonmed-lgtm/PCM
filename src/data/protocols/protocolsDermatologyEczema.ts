import type { UnifiedClinicalProtocol } from "../../types";

export const PROTOCOLS_DERMATOLOGY_ECZEMA: UnifiedClinicalProtocol[] = [
  {
    id: "dermatite-alergica-urticaria",
    name: "Dermatite Alérgica e Urticária Aguda",
    searchAliases: [
      "urticaria",
      "urticaria aguda",
      "dermatite alergica",
      "angioedema",
      "alergia cutanea",
      "placas urticariformes",
      "prurido",
      "bilastina",
      "fexofenadina",
      "anafilaxia",
    ],
    cid10: "L50.0",
    category: "Dermatológica",
    firstLineSummary:
      "Anti-histamínico H1 de 2ª geração não sedativo (Bilastina 20 mg ou Fexofenadina 180 mg em adultos; Desloratadina xarope na pediatria), podendo escalonar até 4x/dia na urticária refratária; curso curto de corticoide oral (3–5 dias) apenas se crise extensa ou angioedema sem anafilaxia.",
    regimenBadge: "Anti-H1 2ª Geração + Resgate Curto",
    pediatricRelevant: true,
    clinicalWarning:
      "ALERTA ANAFILAXIA: presença de estridor, rouquidão, sibilos, dispneia, hipotensão, síncope ou vômitos/dor abdominal associados configura ANAFILAXIA — administrar ADRENALINA IM imediata no músculo vasto lateral da coxa e acionar emergência!",
    reference:
      "EAACI / GA2LEN / EuroGuiDerm / APAAACI / ASBAI / SBD — Diretriz de Urticária Aguda e Reações Alérgicas Cutâneas.",
    guidelineYear: "2024",
    medications: [
      {
        id: "bilastina-20-urt",
        audience: "adult",
        defaultSelected: true,
        lineTag: "1ª linha • H1 2ª geração",
        name: "Bilastina",
        presentation: "20 mg comprimido",
        route: "Oral",
        quantity: "10 comprimidos",
        posology:
          "20 mg VO 1x/dia em jejum (1h antes ou 2h após refeições/sucos); na urticária refratária pode ser escalonada até 4x/dia sob supervisão",
        frequencyText: "1x ao dia em jejum por 7 dias",
        scheduleInterval: "24/24h",
        durationDays: 7,
        instructions:
          "Tomar 1 comprimido (20 mg) por via oral uma vez ao dia, 1 hora antes ou 2 horas após alimentos ou sucos de frutas, durante 7 dias (uso > 12 anos).",
      },
      {
        id: "fexofenadina-180-urt",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Alternativa • H1 2ª geração",
        name: "Cloridrato de Fexofenadina",
        presentation: "180 mg comprimido revestido",
        route: "Oral",
        quantity: "10 comprimidos",
        posology: "180 mg VO 1x/dia com água (evitar ingestão simultânea com sucos cítricos)",
        frequencyText: "1x ao dia por 7 dias",
        scheduleInterval: "24/24h",
        durationDays: 7,
        instructions:
          "Tomar 1 comprimido (180 mg) por via oral uma vez ao dia com água durante 7 dias. Não causa sonolência relevante.",
      },
      {
        id: "prednisona-20-urt",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Crise extensa / Angioedema • 3–5d",
        name: "Prednisona",
        presentation: "20 mg comprimido",
        route: "Oral",
        quantity: "10 comprimidos",
        posology:
          "20 a 40 mg (1 a 2 comprimidos) VO 1x/dia pela manhã por 3 a 5 dias apenas se crise extensa ou angioedema sem anafilaxia",
        frequencyText: "1x ao dia pela manhã por 5 dias",
        scheduleInterval: "24/24h",
        durationDays: 5,
        instructions:
          "Tomar 1 a 2 comprimidos (20 a 40 mg) por via oral pela manhã, após o café da manhã, durante 3 a 5 dias. Uso em curso curto sem necessidade de desmame prolongado.",
      },
      {
        id: "desloratadina-xarope-urt",
        audience: "pediatric",
        pediatricMedId: "desloratadina-xarope",
        defaultSelected: true,
        lineTag: "1ª linha Ped • H1 2ª geração",
        name: "Desloratadina Xarope 0,5 mg/mL",
        presentation: "0,5 mg/mL solução oral (frasco 60 mL)",
        route: "Oral",
        quantity: "1 frasco",
        posology:
          "6–11 meses: 2 mL (1 mg); 1–5 anos: 2,5 mL (1,25 mg); 6–11 anos: 5 mL (2,5 mg); >= 12 anos: 10 mL (5 mg) 1x/dia",
        frequencyText: "1x ao dia por 7 dias",
        scheduleInterval: "24/24h",
        durationDays: 7,
      },
      {
        id: "prednisolona-3mg-urt",
        audience: "pediatric",
        pediatricMedId: "prednisolona-3mg",
        defaultSelected: false,
        lineTag: "Crise extensa Ped • 3–5d",
        name: "Prednisolona Solução Oral 3 mg/mL",
        presentation: "3 mg/mL (frasco 60 mL)",
        route: "Oral",
        quantity: "1 frasco",
        posology:
          "1 mg/kg/dia (máx 40–60 mg/dia) 1x/dia pela manhã por 3 a 5 dias apenas em urticária aguda extensa ou angioedema sem anafilaxia",
        frequencyText: "1x ao dia pela manhã por 3 a 5 dias",
        scheduleInterval: "24/24h",
        durationDays: 5,
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Degranulação de mastócitos e basófilos cutâneos (IgE-mediada ou não IgE-mediada) com liberação de histamina, leucotrienos e prostaglandinas, causando vasodilatação e extravasamento plasmático na derme superficial (urtica) ou profunda/subcutâneo (angioedema).",
          "Principais gatilhos na urticária aguda (< 6 semanas): infecções virais (principal causa em crianças), medicamentos (AINEs, beta-lactâmicos), alimentos, picadas de insetos e contato com alérgenos.",
          "AINEs podem desencadear ou agravar crises de urticária/angioedema por inibição da COX-1 (mecanismo pseudoalérgico).",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Urticas (pápulas ou placas edematosas eritematosas com centro pálido), intensamente pruriginosas, migratórias e efêmeras: cada lesão individual desaparece em < 24 horas sem deixar hiperpigmentação ou equimose residual.",
          "Angioedema associado em até 40% dos casos: edema assimétrico de lábios, pálpebras, extremidades ou genitália, com duração de até 72 horas (mais doloroso/tenso do que pruriginoso).",
          "Sempre investigar exposição nas últimas horas a medicamentos novos (especialmente AINEs e antibióticos), alimentos, ferroadas e sintomas sistêmicos.",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Urticária aguda não complicada tem diagnóstico estritamente CLÍNICO — não requer exames laboratoriais de rotina.",
          "Se lesões individuais duram > 24 horas, são dolorosas/queimantes ou deixam púrpura/mancha residual: suspeitar de vasculite urticariforme (investigar VHS/PCR, complemento e biópsia).",
          "Angioedema isolado recorrente sem urticas e sem resposta a anti-histamínicos/corticoides: investigar angioedema induzido por IECA ou angioedema hereditário (dosagem de C4 e inibidor de C1).",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "1ª linha (EAACI/ASBAI 2024): Anti-histamínico H1 de 2ª geração não sedativo em dose padrão diária (Bilastina 20 mg, Fexofenadina 180 mg, Desloratadina 5 mg ou Loratadina 10 mg; Desloratadina xarope em pediatria).",
          "Evitar anti-histamínicos de 1ª geração (prometazina, dexclorfeniramina, hidroxizina) como rotina devido à sedação, prejuízo cognitivo/psicomotor e efeitos anticolinérgicos.",
          "Se controle inadequado dos sintomas: escalonamento do anti-H1 de 2ª geração até 4 vezes a dose padrão (conforme diretriz EAACI/ASBAI).",
          "Corticoide oral em curso curto (Prednisona 20–40 mg/dia ou Prednisolona 1 mg/kg/dia por 3–5 dias): reservar para crises agudas extensas, refratárias ou com angioedema sem critérios de anafilaxia; não usar de manutenção.",
          "Afastar prováveis desencadeantes (suspender AINEs e fármacos suspeitos) e orientar banho morno/frio com hidratante calmante.",
        ],
        callout: {
          tone: "danger",
          text: "ANAFILAXIA é emergência médica: diante de comprometimento respiratório (estridor, sibilos, dispneia), cardiovascular (hipotensão, síncope) ou sintomas GI intensos associados à urticária/angioedema, aplicar ADRENALINA 1:1000 IM imediatamente no vasto lateral da coxa (adulto 0,3–0,5 mg; pediatria 0,01 mg/kg, máx 0,3 mg). Anti-histamínicos e corticoides NÃO substituem a adrenalina!",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Internação",
        bullets: [
          "Edema de língua, úvula ou laringe, rouquidão súbita, estridor inspiratório, sibilos ou queda da SpO2.",
          "Hipotensão arterial, taquicardia acentuada, tontura intensa, sudorese fria ou síncope (choque anafilático).",
          "Febre alta, comprometimento de mucosas com bolhas/descolamento epidérmico (afastar farmacodermia grave — SSJ/NET ou DRESS).",
        ],
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "EAACI / GA2LEN / EuroGuiDerm / APAAACI — International Guideline for the Definition, Classification, Diagnosis, and Management of Urticaria (atualização 2022–2024).",
          "ASBAI / SBD — Consenso Brasileiro de Urticária e Diretriz de Manejo da Anafilaxia (2024).",
        ],
      },
    ],
  },
  {
    id: "dermatite-atopica",
    name: "Dermatite Atópica",
    searchAliases: [
      "dermatite atopica",
      "eczema atopico",
      "atopia",
      "xerose",
      "desonida",
      "tacrolimo",
      "emoliente",
      "eczema herpeticum",
    ],
    cid10: "L20.9",
    category: "Dermatológica",
    firstLineSummary:
      "Pilar obrigatório diário: Emoliente/Hidratante reparador sem fragrância (>= 2x/dia) + cuidados de banho. Crises: corticoide tópico ajustado ao sítio (Desonida 0,05% em face/dobras/pediatria; Mometasona 0,1% em tronco/membros adulto) e Tacrolimo 0,03% como poupador/terapia proativa.",
    regimenBadge: "Barreira Cutânea + Anti-inflamatório Tópico",
    pediatricRelevant: true,
    clinicalWarning:
      "Vigiar infecção bacteriana secundária (crostas melicéricas por S. aureus) e ECZEMA HERPETICUM (vesículas monomórficas/erosões dolorosas + febre -> urgência com Aciclovir sistêmico!). Evitar corticoide sistêmico de rotina pelo alto risco de rebote.",
    reference:
      "Sociedade Brasileira de Dermatologia (SBD) — Consenso Brasileiro de Dermatite Atópica 2023/2024 / ASBAI / PCDT MS.",
    guidelineYear: "2024",
    medications: [
      {
        id: "emoliente-barreira-da",
        audience: "all",
        defaultSelected: true,
        lineTag: "Pilar obrigatório • >= 2x/dia",
        name: "Emoliente / Hidratante Reparador de Barreira (sem fragrância)",
        presentation: "Creme ou bálsamo hidratante corporal hipoalergênico (200–400 mL)",
        route: "Tópica",
        quantity: "1 frasco (uso contínuo)",
        posology:
          "Aplicar generosamente em todo o corpo pelo menos 2 a 3 vezes ao dia, especialmente até 3 minutos após banho morno rápido",
        frequencyText: "2 a 3x ao dia em toda a pele (uso contínuo)",
        scheduleInterval: "12/12h",
        isContinuous: true,
        instructions:
          "Aplicar camada generosa em toda a superfície corporal 2 a 3 vezes ao dia, obrigatoriamente logo após o banho (com a pele ainda levemente úmida). Preferir fórmulas sem perfume, corantes ou parabenos.",
      },
      {
        id: "desonida-005-da",
        audience: "all",
        defaultSelected: true,
        lineTag: "Crise • Face/Dobras/Pediatria",
        name: "Desonida creme 0,05%",
        presentation: "Creme dermatológico 0,5 mg/g (bisnaga 30 g)",
        route: "Tópica",
        quantity: "1 bisnaga",
        posology:
          "Aplicar fina camada sobre placas eritematosas e pruriginosas 1 a 2x/dia por 7 a 10 dias na crise (baixa potência — segura para face, dobras e pediatria)",
        frequencyText: "de 12 em 12 horas nas lesões por 7 a 10 dias",
        scheduleInterval: "12/12h",
        durationDays: 10,
        instructions:
          "Aplicar camada fina apenas sobre as áreas inflamadas/avermelhadas 2 vezes ao dia por 7 a 10 dias até resolução do eritema. Manter hidratante em toda a pele.",
      },
      {
        id: "mometasona-01-da",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Crise • Tronco/Membros adulto",
        name: "Furoato de Mometasona creme 0,1%",
        presentation: "Creme dermatológico 1 mg/g (bisnaga 20 g)",
        route: "Tópica",
        quantity: "1 bisnaga",
        posology:
          "Aplicar fina camada 1x/dia sobre placas liquenificadas em tronco e membros (adultos) por 7 a 14 dias; evitar uso prolongado em face e dobras",
        frequencyText: "1x ao dia nas placas por até 14 dias",
        scheduleInterval: "24/24h",
        durationDays: 14,
        instructions:
          "Aplicar camada fina sobre as lesões espessas de tronco e membros uma vez ao dia por até 14 dias. Não aplicar em pálpebras, face ou região genital.",
      },
      {
        id: "tacrolimo-003-da",
        audience: "all",
        defaultSelected: false,
        lineTag: "Poupador / Terapia proativa",
        name: "Tacrolimo pomada 0,03%",
        presentation: "Pomada dermatológica 0,3 mg/g (bisnaga 10 g ou 30 g)",
        route: "Tópica",
        quantity: "1 bisnaga",
        posology:
          "Aplicar fina camada 2x/dia na crise (face/pálpebras/dobras; uso >= 2 anos); na terapia proativa aplicar 2x/semana nas áreas recorrentes para prevenir novas crises",
        frequencyText: "2x ao dia na crise ou 2x/semana em terapia proativa",
        scheduleInterval: "12/12h",
        durationDays: 14,
        instructions:
          "Aplicar camada fina nas áreas sensíveis (face, pálpebras, pescoço e dobras) 2 vezes ao dia durante a crise (pode causar ardor leve transitório nos primeiros dias). Após controle, usar 2 vezes por semana nos locais habituais de recidiva.",
      },
      {
        id: "desloratadina-xarope-da",
        audience: "pediatric",
        pediatricMedId: "desloratadina-xarope",
        defaultSelected: false,
        lineTag: "Adjuvante prurido Ped",
        name: "Desloratadina Xarope 0,5 mg/mL",
        presentation: "0,5 mg/mL solução oral (frasco 60 mL)",
        route: "Oral",
        quantity: "1 frasco",
        posology:
          "Dose pediátrica por peso/idade 1x/dia por 7 dias como adjuvante se prurido intenso ou urticária/rinite alérgica associada",
        frequencyText: "1x ao dia por 7 dias",
        scheduleInterval: "24/24h",
        durationDays: 7,
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Doença inflamatória cutânea crônica e recidivante resultante da interação entre disfunção genética da barreira epidérmica (ex.: mutações da filagrina, perda transepidérmica de água), desregulação imune predominantemente Th2 (IL-4, IL-13, IL-31) e disbiose do microbioma cutâneo (colonização por Staphylococcus aureus).",
          "Frequentemente integra a 'marcha atópica', associando-se a história pessoal ou familiar de asma, rinite alérgica e alergia alimentar.",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Prurido crônico intenso (sintoma obrigatório) e xerose cutânea difusa com impacto na qualidade do sono.",
          "Distribuição típica por faixa etária: lactentes (< 2 anos) em face (poupando região centro-facial), couro cabeludo e superfícies extensoras; infância em dobras antecubitais e poplíteas, punhos e tornozelos; adolescentes/adultos em áreas flexurais, mãos, pálpebras e pescoço com liquenificação.",
          "Estigmas associados: dupla prega infraorbitária de Dennie-Morgan, pitiríase alba, queratose pilar e hiperlinearidade palmar.",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Diagnóstico eminentemente CLÍNICO (critérios de Hanifin & Rajka / UK Working Party) — não há exame laboratorial confirmatório específico.",
          "IgE sérica total e testes alérgicos NÃO são necessários para diagnóstico de rotina; evitar dietas restritivas empíricas sem comprovação de alergia alimentar imediata ou avaliação especializada.",
          "Avaliar gravidade com escores validados (EASI, SCORAD e DLQI) para definir indicação de terapia sistêmica/imunobiológica.",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "Restauração da barreira cutânea (pilar inegociável): banhos curtos (5–10 min) com água morna (nunca quente), sabonete syndet suave sem esponja e aplicação de emoliente sem fragrância >= 2x/dia logo após secar suavemente a pele.",
          "Crise leve-moderada: corticoide tópico ajustado à idade e localização — baixa potência (Desonida 0,05% ou Hidrocortisona 1%) em face, dobras e lactentes; média/alta potência (Mometasona 0,1%) em tronco e membros de adultos por 7–14 dias.",
          "Inibidores tópicos de calcineurina (Tacrolimo 0,03%/0,1% ou Pimecrolimo 1%): excelentes poupadores de corticoide para face, pálpebras e dobras, além de terapia proativa (2x/semana) para prevenção de recidivas.",
          "Anti-histamínicos têm benefício limitado sobre o prurido puramente atópico (que é mediado por IL-31), sendo úteis principalmente se houver urticária/rinite associada ou distúrbio do sono.",
          "Casos moderados a graves refratários à terapia tópica otimizada (EASI >= 16 / SCORAD >= 50): encaminhar à Dermatologia/Alergologia para fototerapia NB-UVB, imunossupressores (Ciclosporina, Metotrexato — PCDT MS) ou terapias-alvo (Dupilumabe, inibidores de JAK).",
        ],
        callout: {
          tone: "warning",
          text: "Evitar prescrição rotineira de corticoide sistêmico oral ou injetável na Dermatite Atópica: promove melhora fugaz seguida de efeito rebote intenso e efeitos adversos cumulativos.",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Internação",
        bullets: [
          "Eczema Herpeticum (erupção variceliforme de Kaposi): surgimento súbito de vesículas monomórficas agrupadas, erosões em saca-bocado muito dolorosas, febre e mal-estar -> EMERGÊNCIA dermatológica exigindo Aciclovir sistêmico imediato (EV se extenso/grave ou acometimento ocular).",
          "Infecção bacteriana secundária extensa (impetiginização com crostas melicéricas, exsudato purulento, celulite ou febre): iniciar antibioticoterapia sistêmica (Cefalexina ou Amoxicilina + Clavulanato).",
          "Eritrodermia (> 90% da superfície corporal eritematosa/descamativa) ou desidratação/falha de ganho ponderal em lactentes.",
        ],
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "Sociedade Brasileira de Dermatologia (SBD) — Consenso Brasileiro de Manejo da Dermatite Atópica (2023/2024).",
          "ASBAI / SBP — Guia Prático de Atualização em Dermatite Atópica.",
          "Ministério da Saúde / CONITEC — PCDT de Dermatite Atópica.",
        ],
      },
    ],
  },
  {
    id: "dermatite-contato",
    name: "Dermatite de Contato (Irritativa e Alérgica)",
    searchAliases: [
      "dermatite de contato",
      "dci",
      "dca",
      "eczema de contato",
      "patch test",
      "teste de contato",
      "niquel",
      "alergia de pele",
      "mometasona",
      "clobetasol",
    ],
    cid10: "L25.9",
    category: "Dermatológica",
    firstLineSummary:
      "Identificação e afastamento rigoroso do agente causal + Emoliente/Ureia 10% + Corticoide tópico estratificado por área (Mometasona 0,1% em tronco/membros; Hidrocortisona 1% em face/dobras; Clobetasol 0,05% curto prazo em mãos/pés). Prednisona oral curta apenas se acometimento extenso.",
    regimenBadge: "Afastamento Causal + Corticoide por Sítio",
    pediatricRelevant: false,
    clinicalWarning:
      "Afastar o agente causal é determinante (indicar Patch Test na suspeita de Dermatite de Contato Alérgica). NUNCA aplicar corticoide de alta/muito alta potência em face, pálpebras ou dobras (risco de atrofia cutânea, telangiectasias, dermatite perioral e glaucoma).",
    reference:
      "Sociedade Brasileira de Dermatologia (SBD-Derm) / ASBAI — Manejo da Dermatite de Contato Irritativa e Alérgica.",
    guidelineYear: "2024",
    medications: [
      {
        id: "mometasona-01-dc",
        audience: "adult",
        defaultSelected: true,
        lineTag: "1ª linha • Tronco / Membros",
        name: "Furoato de Mometasona creme 0,1%",
        presentation: "Creme dermatológico 1 mg/g (bisnaga 20 g)",
        route: "Tópica",
        quantity: "1 bisnaga",
        posology:
          "Aplicar fina camada sobre as lesões de tronco e membros 1x/dia por 7 a 14 dias (NÃO usar em face, pálpebras ou dobras)",
        frequencyText: "1x ao dia nas lesões por até 14 dias",
        scheduleInterval: "24/24h",
        durationDays: 14,
        instructions:
          "Aplicar camada fina sobre as lesões em tronco ou membros uma vez ao dia por 7 a 14 dias. Não aplicar em face, pálpebras, axilas ou virilha.",
      },
      {
        id: "ureia-10-emoliente-dc",
        audience: "adult",
        defaultSelected: true,
        lineTag: "Barreira cutânea • Diário",
        name: "Creme Hidratante com Ureia 10% (ou Emoliente Reparador)",
        presentation: "Creme hidratante 10% sem fragrância (bisnaga/frasco 200 g)",
        route: "Tópica",
        quantity: "1 frasco",
        posology:
          "Aplicar 2 a 3x/dia para restauração da barreira epidérmica (se fissuras abertas/ardência, preferir emoliente neutro sem ureia até cicatrização)",
        frequencyText: "2 a 3x ao dia na pele intacta/seca",
        scheduleInterval: "12/12h",
        isContinuous: true,
        instructions:
          "Aplicar 2 a 3 vezes ao dia, especialmente após higienização das mãos e banho, para restaurar a barreira cutânea. Evitar aplicar ureia diretamente sobre fissuras sangrantes ou bolhas rotas.",
      },
      {
        id: "hidrocortisona-1-dc",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Face / Dobras • Baixa potência",
        name: "Acetato de Hidrocortisona creme 1%",
        presentation: "Creme dermatológico 10 mg/g (bisnaga 30 g)",
        route: "Tópica",
        quantity: "1 bisnaga",
        posology:
          "Aplicar fina camada 2x/dia por 7 a 10 dias nas lesões em face, pálpebras ou áreas intertriginosas",
        frequencyText: "de 12 em 12 horas por 7 a 10 dias",
        scheduleInterval: "12/12h",
        durationDays: 10,
        instructions:
          "Aplicar camada fina nas áreas sensíveis (face ou dobras) 2 vezes ao dia por 7 a 10 dias. Suspender assim que houver resolução inflamatória.",
      },
      {
        id: "clobetasol-005-dc",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Mãos / Pés • Curto prazo",
        name: "Propionato de Clobetasol creme 0,05%",
        presentation: "Creme dermatológico 0,5 mg/g (bisnaga 30 g)",
        route: "Tópica",
        quantity: "1 bisnaga",
        posology:
          "Aplicar fina camada 1 a 2x/dia em placas hiperceratóticas de palmas ou plantas por no máximo 10 a 14 dias (PROIBIDO em face, pálpebras e dobras)",
        frequencyText: "de 12 em 12 horas por até 10 dias",
        scheduleInterval: "12/12h",
        durationDays: 10,
        instructions:
          "Aplicar fina camada apenas sobre a pele espessa de mãos ou pés por no máximo 10 a 14 dias consecutivos. NUNCA aplicar na face, pálpebras, axilas, virilha ou sob oclusão prolongada.",
      },
      {
        id: "bilastina-20-dc",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Prurido • H1 2ª geração",
        name: "Bilastina",
        presentation: "20 mg comprimido",
        route: "Oral",
        quantity: "10 comprimidos",
        posology: "20 mg VO 1x/dia em jejum (1h antes ou 2h após refeições) por 7 dias se prurido",
        frequencyText: "1x ao dia em jejum por 7 dias",
        scheduleInterval: "24/24h",
        durationDays: 7,
        instructions:
          "Tomar 1 comprimido (20 mg) por via oral uma vez ao dia em jejum (1 hora antes ou 2 horas após comer) por 7 dias para alívio auxiliar do prurido.",
      },
      {
        id: "prednisona-20-dc",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Extensa / Edema facial grave",
        name: "Prednisona",
        presentation: "20 mg comprimido",
        route: "Oral",
        quantity: "14 comprimidos",
        posology:
          "20 a 40 mg VO 1x/dia pela manhã por 5 a 7 dias (ou até 14 dias com desmame na DCA muito extensa > 20% SC ou com edema facial/genital intenso)",
        frequencyText: "1x ao dia pela manhã por 7 dias",
        scheduleInterval: "24/24h",
        durationDays: 7,
        instructions:
          "Tomar 1 a 2 comprimidos (20 a 40 mg) por via oral pela manhã, após o café, durante 7 dias em casos extensos ou incapacitantes. Não interromper abruptamente se esquema for estendido > 14 dias.",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Dermatite de Contato Irritativa (DCI — ~80% dos casos): lesão citotóxica direta da barreira epidérmica sem sensibilização imunológica prévia; desencadeada por detergentes, sabões, solventes, álcool, cimento, umidade crônica e fricção.",
          "Dermatite de Contato Alérgica (DCA — ~20% dos casos): reação de hipersensibilidade tardia tipo IV mediada por linfócitos T após sensibilização prévia a haptenos (níquel, fragrâncias, conservantes, borracha/látex, tinturas capilares/PPD, cimento/bicromato, medicamentos tópicos como neomicina e prometazina).",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Fase aguda: eritema, edema, vesículas, bolhas e exsudação serosa acompanhados de prurido (predomínio na DCA) ou ardência/queimação (predomínio na DCI).",
          "Fase subaguda/crônica: crostas, descamação, fissuras dolorosas e liquenificação (muito frequente no eczema crônico de mãos ocupacional).",
          "A topografia frequentemente sugere o agente: lóbulos auriculares/umbigo (níquel), dorso dos pés (calçados/borracha/cromo), pálpebras (esmaltes/cosméticos), mãos (ocupacional/produtos de limpeza).",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "História ocupacional, doméstica e de cosméticos/tópicos detalhada correlacionada à topografia das lesões.",
          "Teste de Contato (Patch Test — bateria padrão brasileira e baterias específicas): exame padrão-ouro para confirmação etiológica da DCA em quadros persistentes, recorrentes, ocupacionais ou de localização atípica (realizar fora da fase aguda e sem corticoide sistêmico).",
          "Em caso de dúvida com dermatofitose (especialmente mãos/pés assimétricos), realizar exame micológico direto (KOH) antes de prescrever corticoide tópico.",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "Medida mais importante: identificação e afastamento estrito do irritante ou alérgeno suspeito, com uso de EPI adequado (ex.: luvas de nitrila com forro de algodão em trabalhos úmidos).",
          "Estratificação obrigatória da potência do corticoide tópico conforme o sítio anatômico: baixa potência (Hidrocortisona 1% ou Desonida 0,05%) em face, pálpebras e dobras; média/alta potência (Mometasona 0,1%) em tronco e membros; muito alta potência (Clobetasol 0,05%) em palmas/plantas espessas por curto prazo (<= 14 dias).",
          "Em lesões agudas muito exsudativas/vesiculosas: compressas úmidas frias com soro fisiológico 0,9% ou água boricada diluída por 10–15 min 2–3x/dia antes do creme.",
          "Hidratação frequente com emolientes neutros ou Ureia 10% (após fechamento de fissuras) para reconstrução da barreira epidérmica.",
          "Prednisona oral em curso curto (5–14 dias): reservar para DCA extensa (> 20% da superfície corporal) ou com edema acentuado de face/mãos/genitália (cursos curtos demais < 5 dias na DCA intensa por plantas/PPD podem rebater).",
        ],
        callout: {
          tone: "warning",
          text: "Evitar corticoides tópicos de alta ou muito alta potência em face, pálpebras e dobras. Evitar prescrever cremes com neomicina ou prometazina tópica (altíssimo potencial sensibilizante!).",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Internação",
        bullets: [
          "Sinais de infecção bacteriana secundária (celulite, secreção purulenta, crostas melicéricas extensas, febre ou linfangite).",
          "Edema periorbitário impedindo abertura ocular, acometimento mucoso grave ou eritrodermia generalizada.",
          "Dermatite ocupacional incapacitante sem resposta às medidas iniciais: encaminhar à Dermatologia para Patch Test e emissão de relatório ocupacional (CAT quando pertinente).",
        ],
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "Sociedade Brasileira de Dermatologia (SBD-Derm) — Guia Prático de Dermatite de Contato Irritativa e Alérgica (2024).",
          "ASBAI / ESCD — Guidelines for Diagnosis, Prevention and Treatment of Contact Dermatitis.",
        ],
      },
    ],
  },
];
