import type { UnifiedClinicalProtocol } from "../../types";

export const PROTOCOLS_DIABETES: UnifiedClinicalProtocol[] = [
  {
    id: "dm-gestacional",
    name: "Diabetes Mellitus Gestacional (DMG)",
    searchAliases: [
      "dmg",
      "diabetes gestacional",
      "diabetes na gravidez",
      "gestante",
      "gravidez",
      "totg",
      "insulina nph",
      "insulina regular",
      "metformina",
      "febrasgo",
      "sbd",
    ],
    cid10: "O24.4",
    category: "Obstétrica",
    firstLineSummary:
      "Terapia nutricional e exercício por 1–2 semanas; se fora das metas (jejum < 95, 1h < 140, 2h < 120 mg/dL), iniciar Insulinoterapia (NPH +/- Regular) como 1ª linha farmacológica.",
    regimenBadge: "Pré-Natal • Insulina 1ª Linha",
    pediatricRelevant: false,
    clinicalWarning:
      "Metas rigorosas: jejum < 95 mg/dL, 1h pós-prandial < 140 mg/dL e 2h pós-prandial < 120 mg/dL. Insulina é a 1ª linha farmacológica. Metformina atravessa a placenta (usar apenas em casos selecionados pela SBD; contraindicada em restrição de crescimento fetal). TOTG 75 g obrigatório 6–12 semanas pós-parto.",
    reference:
      "Sociedade Brasileira de Diabetes (SBD) / FEBRASGO / OPAS / Ministério da Saúde — Diabetes Mellitus Gestacional (2024/2025).",
    guidelineYear: "2025",
    medications: [
      {
        id: "insulina-nph-dmg",
        audience: "adult",
        defaultSelected: true,
        lineTag: "1ª linha • Basal gestação",
        name: "Insulina Humana NPH",
        presentation: "100 UI/mL caneta preenchida (3 mL) ou frasco 10 mL",
        route: "Subcutânea",
        quantity: "2 canetas ou 1 frasco",
        posology:
          "Início habitual 0,3 a 0,5 UI/kg/dia fracionada (ou dose única ao deitar se hiperglicemia isolada em jejum), com ajustes quinzenais até 30ª semana e semanais após 30ª semana",
        frequencyText: "conforme fracionamento prescrito (diário)",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Aplicar a dose prescrita por via subcutânea nos horários definidos (manhã e/ou ao deitar), realizando automedição capilar 4 a 6x/dia e ajustes periódicos com a equipe de pré-natal.",
      },
      {
        id: "insulina-regular-dmg",
        audience: "adult",
        defaultSelected: false,
        lineTag: "1ª linha • Prandial pós-refeição",
        name: "Insulina Humana Regular",
        presentation: "100 UI/mL caneta preenchida (3 mL) ou frasco 10 mL",
        route: "Subcutânea",
        quantity: "1 caneta ou 1 frasco",
        posology:
          "Associar 30 min antes das refeições quando glicemia 1h >= 140 mg/dL ou 2h >= 120 mg/dL (alternativa: análogos ultrarrápidos Lispro ou Asparte)",
        frequencyText: "30 min antes das refeições com pico pós-prandial",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Aplicar a dose prescrita por via subcutânea 30 minutos antes das refeições indicadas, conforme mapa de glicemias capilares pós-prandiais.",
      },
      {
        id: "metformina-dmg",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Alternativa SBD selecionada",
        name: "Cloridrato de Metformina",
        presentation: "500 mg comprimido",
        route: "Oral",
        quantity: "60 comprimidos",
        posology:
          "500 a 2000 mg/dia junto às refeições (apenas em cenários selecionados: inviabilidade/recusa de insulina ou necessidade > 2 UI/kg/dia; ponderar passagem placentária e evitar em RCF)",
        frequencyText: "1 a 2x ao dia junto às refeições",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar por via oral junto às refeições conforme titulação médica, mediante ciência de passagem placentária e seguimento ultrassonográfico do crescimento fetal.",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Intolerância aos carboidratos diagnosticada pela primeira vez na gestação, secundária à resistência insulínica exacerbada por hormônios contrarreguladores placentários (lactogênio placentário, cortisol, progesterona e prolactina).",
          "A hiperglicemia materna atravessa a placenta e estimula hiperinsulinemia fetal, favorecendo macrossomia, polidrâmnio, hipoglicemia neonatal e maior risco futuro de DM2 materno.",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Tipicamente assintomático, exigindo rastreamento universal no pré-natal desde a 1ª consulta.",
          "Fatores de risco adicionais: sobrepeso/obesidade, idade materna >= 35 anos, história familiar de DM2, SOP, DMG prévio ou macrossomia anterior.",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "1ª consulta pré-natal: glicemia de jejum 92–125 mg/dL diagnostica DMG; jejum >= 126 mg/dL (ou HbA1c >= 6,5% ou glicemia aleatória >= 200 mg/dL com sintomas) define Diabetes prévio diagnosticado na gestação (overt diabetes).",
          "Entre 24 e 28 semanas (se jejum inicial < 92 mg/dL): realizar TOTG 75 g — diagnóstico de DMG com >= 1 valor alterado: jejum >= 92 mg/dL, 1h >= 180 mg/dL ou 2h >= 153 mg/dL.",
          "Seguimento: automedição glicêmica capilar (4 a 6 pontas/dia) + ultrassonografia obstétrica seriada para acompanhar crescimento fetal (circunferência abdominal) e líquido amniótico.",
          "Pós-parto obrigatório: realizar TOTG 75 g entre 6 e 12 semanas após o parto para reclassificação glicêmica materna.",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "1ª etapa (1 a 2 semanas): terapia nutricional individualizada (sem cetose de jejum) + atividade física orientada (se sem contraindicação obstétrica).",
          "Metas glicêmicas rigorosas (SBD / FEBRASGO / MS): jejum < 95 mg/dL, 1h pós-prandial < 140 mg/dL e 2h pós-prandial < 120 mg/dL.",
          "1ª linha farmacológica (se >= 30% das glicemias fora da meta após 1–2 semanas de MEV ou circunferência abdominal fetal >= percentil 75): Insulina Humana NPH (0,3–0,5 UI/kg/dia) associada a Insulina Regular (ou análogos Lispro/Asparte/Detemir) conforme perfil de hiperglicemia.",
          "Alternativa SBD selecionada: Metformina (500–2000 mg/dia) apenas se recusa/inviabilidade de insulina ou necessidade de doses muito altas (> 2 UI/kg/dia), ponderando passagem placentária e contraindicando em restrição de crescimento fetal (RCF) ou pré-eclâmpsia.",
          "Frequência de ajustes: revisões quinzenais até a 30ª semana e semanais após a 30ª semana; na maioria dos casos suspender insulina no puerpério imediato e manter aleitamento materno.",
        ],
        callout: {
          tone: "info",
          text: "Metas capilares no DMG: jejum < 95 mg/dL, 1h pós-prandial < 140 mg/dL e 2h pós-prandial < 120 mg/dL. Reclassificar todas as pacientes com TOTG 75 g 6–12 semanas pós-parto.",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Internação",
        bullets: [
          "Hiperglicemia refratária (> 200 mg/dL persistente), cetonúria/cetoacidose diabética (emergência obstétrica) ou hipoglicemias maternas graves recorrentes.",
          "Queda súbita e inexplicada da necessidade de insulina no 3º trimestre (suspeitar de insuficiência placentária).",
          "Sinais de pré-eclâmpsia (PA >= 140/90 mmHg, cefaleia, escotomas, epigastralgia), redução da movimentação fetal ou polidrâmnio acentuado.",
        ],
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "Sociedade Brasileira de Diabetes (SBD) — Diretriz Oficial 2024/2025: Diagnóstico e Tratamento do Diabetes Mellitus Gestacional.",
          "OPAS / Ministério da Saúde / FEBRASGO / SBD — Rastreamento e Diagnóstico de Diabetes Mellitus Gestacional no Brasil.",
        ],
      },
    ],
  },
  {
    id: "dm1",
    name: "Diabetes Mellitus Tipo 1 (DM1)",
    searchAliases: [
      "dm1",
      "diabetes tipo 1",
      "insulina",
      "basal bolus",
      "glargina",
      "lispro",
      "asparte",
      "nph",
      "regular",
      "glucagon",
      "cetoacidose",
      "cad",
      "sbd",
    ],
    cid10: "E10",
    category: "Endocrinológica",
    firstLineSummary:
      "Insulinoterapia intensiva obrigatória em esquema Basal-Bolus desde o diagnóstico (Análogos Glargina/Degludeca + Lispro/Asparte como padrão-ouro SBD, ou NPH + Regular no SUS) + contagem de carboidratos + Glucagon resgate.",
    regimenBadge: "Insulina Basal-Bolus",
    pediatricRelevant: true,
    clinicalWarning:
      "Insulinoterapia Basal-Bolus é OBRIGATÓRIA desde o diagnóstico: NUNCA substituir por hipoglicemiante oral isolado (risco iminente de Cetoacidose Diabética). Escolher APENAS UM esquema basal-bolus (Análogos OU Humanas SUS) e NUNCA suspender a insulina basal em dias de doença.",
    reference:
      "Sociedade Brasileira de Diabetes (SBD 2024/2025/2026) e PCDT de Diabetes Mellitus Tipo 1 — MS.",
    guidelineYear: "2025",
    medications: [
      {
        id: "insulina-glargina-dm1",
        audience: "all",
        defaultSelected: true,
        lineTag: "Basal • Análogo (Padrão-ouro SBD)",
        name: "Insulina Glargina U100 (ou U300 / Degludeca)",
        presentation: "100 UI/mL caneta preenchida (3 mL)",
        route: "Subcutânea",
        quantity: "3 canetas",
        posology:
          "40–50% da dose diária total (DDT inicial habitual 0,4–0,5 UI/kg/dia), aplicada 1x ao dia sempre no mesmo horário",
        frequencyText: "1x ao dia no mesmo horário",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Aplicar a dose basal prescrita por via subcutânea uma vez ao dia, sempre no mesmo horário, com rodízio dos locais de aplicação. Nunca suspender mesmo em jejum ou dias de doença.",
      },
      {
        id: "insulina-lispro-dm1",
        audience: "all",
        defaultSelected: true,
        lineTag: "Bolus • Ultrarrápida (Análogo)",
        name: "Insulina Lispro (ou Asparte)",
        presentation: "100 UI/mL caneta preenchida (3 mL)",
        route: "Subcutânea",
        quantity: "3 canetas",
        posology:
          "50–60% da DDT fracionada antes das refeições (contagem de carboidratos + fator de sensibilidade/correção), aplicar 0–15 min antes de comer",
        frequencyText: "antes das refeições conforme contagem de carboidratos",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Aplicar a dose prandial e de correção por via subcutânea 0 a 15 minutos antes das refeições, conforme relação insulina/carboidrato e fator de sensibilidade prescritos.",
      },
      {
        id: "insulina-nph-dm1",
        audience: "all",
        defaultSelected: false,
        lineTag: "Basal • Esquema Humano SUS",
        name: "Insulina Humana NPH",
        presentation: "100 UI/mL caneta preenchida (3 mL) ou frasco 10 mL",
        route: "Subcutânea",
        quantity: "3 canetas ou 2 frascos",
        posology:
          "Fracionar em 2 a 3 doses/dia (antes do café, almoço opcional e ao deitar), compondo cerca de 50% da DDT",
        frequencyText: "2 a 3x ao dia conforme prescrição",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Homogeneizar suavemente sem agitar e aplicar a dose basal por via subcutânea 2 a 3 vezes ao dia conforme horários prescritos. Uso contínuo.",
      },
      {
        id: "insulina-regular-dm1",
        audience: "all",
        defaultSelected: false,
        lineTag: "Bolus • Esquema Humano SUS",
        name: "Insulina Humana Regular",
        presentation: "100 UI/mL caneta preenchida (3 mL) ou frasco 10 mL",
        route: "Subcutânea",
        quantity: "2 canetas ou 1 frasco",
        posology:
          "Aplicar 30 minutos antes das refeições principais conforme glicemia capilar pré-prandial e plano alimentar",
        frequencyText: "30 min antes das refeições principais",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Aplicar a dose prescrita por via subcutânea exatamente 30 minutos antes das refeições principais, respeitando o esquema de correção glicêmica.",
      },
      {
        id: "glucagon-dm1",
        audience: "all",
        defaultSelected: false,
        lineTag: "Resgate • Hipoglicemia grave",
        name: "Glucagon",
        presentation: "1 mg pó liofilizado + diluente para solução injetável",
        route: "Intramuscular / Subcutânea",
        quantity: "1 kit emergência",
        posology:
          "1 mg IM ou SC (0,5 mg se peso < 25 kg) em hipoglicemia grave com rebaixamento de consciência, convulsão ou incapacidade de deglutir",
        frequencyText: "em emergência por hipoglicemia grave",
        scheduleInterval: "S.O.S",
        isContinuous: false,
        instructions:
          "Reconstituir o pó com o diluente e aplicar 1 mg IM ou SC (0,5 mg se < 25 kg) em caso de hipoglicemia grave com inconsciência; colocar o paciente em decúbito lateral e acionar urgência.",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Destruição autoimune (DM1A, > 90% dos casos) ou idiopática (DM1B) das células beta pancreáticas, levando à deficiência absoluta de insulina e tendência à cetogênese.",
          "Pode ocorrer em qualquer faixa etária (pico na infância/adolescência, mas também em adultos — incluindo LADA).",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Início agudo ou subagudo com os 4 'Ps': poliúria, polidipsia, polifagia e perda ponderal acentuada, além de astenia e enurese secundária em crianças.",
          "Até 30–40% abrem o quadro já em Cetoacidose Diabética (CAD): náuseas, vômitos, dor abdominal, hálito cetônico, respiração de Kussmaul e desidratação.",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Diagnóstico de diabetes: glicemia jejum >= 126 mg/dL, HbA1c >= 6,5% ou glicemia aleatória >= 200 mg/dL com sintomas clássicos; na dúvida de fenótipo, solicitar autoanticorpos (anti-GAD, anti-IA2, anti-ZnT8, anti-insulina) e peptídeo C.",
          "Rastreio de autoimunidades associadas ao diagnóstico e periódico: TSH e anti-TPO (tireoidite autoimune) e anti-transglutaminase tecidual IgA + IgA total (doença celíaca).",
          "Rastreio de complicações crônicas após 5 anos de diagnóstico (ou a partir da puberdade): RAC urinária, TFG-e, fundoscopia anual, perfil lipídico e exame neurológico dos pés.",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "Pilar absoluto: Insulinoterapia intensiva (Basal-Bolus ou sistema de infusão contínua/bomba) desde o diagnóstico — NUNCA utilizar hipoglicemiante oral isolado.",
          "Esquema preferencial SBD (menor variabilidade e menor hipoglicemia noturna): análogo basal (Glargina U100/U300 ou Degludeca) + análogo ultrarrápido prandial (Lispro, Asparte ou Glulisina), disponíveis também via PCDT DM1 no SUS mediante critérios.",
          "Esquema humano na Rede Básica: Insulina NPH (2–3 aplicações/dia) + Insulina Regular (30 min antes das refeições).",
          "Educação em diabetes obrigatória: contagem de carboidratos, fator de sensibilidade (regra 1800/1500), automonitorização capilar (4–8x/dia) ou sensor contínuo (CGM) e regras para dias de doença (nunca suspender basal; monitorar cetonas).",
          "Metas SBD: HbA1c < 7,0% (individualizada); no CGM, Tempo no Alvo (TIR 70–180 mg/dL) > 70%, Tempo Abaixo do Alvo (TBR < 70 mg/dL) < 4% e TBR < 54 mg/dL < 1%.",
          "Prescrever Glucagon 1 mg e treinar familiares para resgate de hipoglicemia grave; regra dos 15 g de carboidrato simples para hipoglicemia leve/moderada consciente.",
        ],
        callout: {
          tone: "danger",
          text: "Hipoglicemiantes orais isolados são CONTRAINDICADOS no DM1. Suspender a insulina basal precipita Cetoacidose Diabética em poucas horas.",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Internação",
        bullets: [
          "Cetoacidose Diabética (CAD): glicemia > 200–250 mg/dL com cetonemia >= 3,0 mmol/L (ou cetonúria moderada/alta), vômitos persistentes, dor abdominal, taquipneia/Kussmaul ou rebaixamento de consciência — emergência hospitalar imediata (hidratação EV, correção de K+ e bomba de insulina regular).",
          "Hipoglicemia grave com convulsão, coma ou refratariedade após Glucagon.",
        ],
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "Sociedade Brasileira de Diabetes (SBD) — Diretriz Oficial 2024/2025/2026: Tratamento do Diabetes Mellitus Tipo 1.",
          "Ministério da Saúde / CONITEC — PCDT de Diabetes Mellitus Tipo 1 (Análogos de Insulina de Ação Rápida e Prolongada).",
        ],
      },
    ],
  },
  {
    id: "dm2",
    name: "Diabetes Mellitus Tipo 2 (DM2)",
    searchAliases: [
      "diabetes",
      "dm2",
      "metformina",
      "metformina xr",
      "dapagliflozina",
      "empagliflozina",
      "semaglutida",
      "tirzepatida",
      "gliclazida",
      "sitagliptina",
      "insulina",
      "nph",
      "isglt2",
      "glp1",
      "obesidade",
      "hba1c",
      "glicemia",
    ],
    cid10: "E11",
    category: "Endocrinológica",
    firstLineSummary:
      "Estratificação cardiorrenal e ponderal obrigatória (SBD 2024–2026): Metformina base (HbA1c < 7,5% sem alto risco), iSGLT2 em IC/DRC/DCV, AR GLP-1 ou Tirzepatida em alto RCV/obesidade e insulina basal se HbA1c >= 9–10% ou catabolismo.",
    regimenBadge: "Uso Contínuo • SBD",
    pediatricRelevant: false,
    clinicalWarning:
      "Selecionar apenas as classes adequadas à estratificação cardiorrenal (evitar dupla prescrição da mesma classe ou iDPP-4 + AR GLP-1/GIP juntos). Metformina contraindicada se TFG < 30 mL/min (reavaliar entre 30–45) e suspender 48h antes de contraste iodado. Em DCV, IC ou DRC (TFG >= 20–25 mL/min), priorizar iSGLT2 e/ou AR GLP-1 independentemente da HbA1c.",
    reference: "Diretriz da Sociedade Brasileira de Diabetes (SBD 2024/2025/2026) e PCDT DM2 — MS.",
    guidelineYear: "2026",
    medications: [
      {
        id: "metformina-500",
        audience: "adult",
        defaultSelected: true,
        lineTag: "1ª linha base • Titular",
        name: "Cloridrato de Metformina",
        presentation: "500 mg comprimido",
        route: "Oral",
        quantity: "60 comprimidos",
        posology:
          "500 mg 2x ao dia junto às refeições (titular progressivamente até 2000 mg/dia conforme tolerância GI e meta de HbA1c)",
        frequencyText: "2x ao dia junto às refeições",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (500 mg) por via oral após o café da manhã e 1 comprimido após o jantar, titulando conforme orientação médica. Uso contínuo.",
      },
      {
        id: "metformina-xr-500",
        audience: "adult",
        defaultSelected: false,
        lineTag: "1ª linha • XR (tolerância GI)",
        name: "Cloridrato de Metformina XR",
        presentation: "500 mg comprimido de liberação prolongada",
        route: "Oral",
        quantity: "60 comprimidos",
        posology:
          "500 a 2000 mg em dose única no jantar (opção de liberação prolongada para melhor tolerância gastrointestinal)",
        frequencyText: "1x ao dia no jantar",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar os comprimidos por via oral em dose única durante o jantar, inteiros (sem partir ou mastigar). Uso contínuo.",
      },
      {
        id: "dapagliflozina-10",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Cardiorrenal • iSGLT2 / SUS",
        name: "Dapagliflozina",
        presentation: "10 mg comprimido",
        route: "Oral",
        quantity: "30 comprimidos",
        posology:
          "10 mg 1x ao dia pela manhã (pilar modificador de doença em DCV, IC ou DRC com TFG >= 20–25 mL/min; checar critérios PCDT/SUS)",
        frequencyText: "1x ao dia pela manhã",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (10 mg) por via oral uma vez ao dia, pela manhã, com ou sem alimentos. Uso contínuo.",
      },
      {
        id: "empagliflozina-10",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Cardiorrenal • iSGLT2",
        name: "Empagliflozina",
        presentation: "10 mg comprimido",
        route: "Oral",
        quantity: "30 comprimidos",
        posology:
          "10 mg 1x ao dia pela manhã (pode titular até 25 mg/dia se meta glicêmica; indicada em DCV aterosclerótica, IC e DRC com TFG >= 20 mL/min)",
        frequencyText: "1x ao dia pela manhã",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (10 mg) por via oral uma vez ao dia, pela manhã, com ou sem alimentos. Uso contínuo.",
      },
      {
        id: "semaglutida-sc",
        audience: "adult",
        defaultSelected: false,
        lineTag: "AR GLP-1 • RCV / Obesidade",
        name: "Semaglutida solução injetável",
        presentation: "0,25 mg / 0,5 mg / 1 mg caneta preenchida SC",
        route: "Subcutânea",
        quantity: "1 caneta preenchida",
        posology:
          "Iniciar 0,25 mg SC 1x/semana por 4 semanas; evoluir para 0,5 mg/semana e até 1 mg/semana conforme tolerância e meta (alto RCV / obesidade)",
        frequencyText: "1x por semana no mesmo dia",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Aplicar por via subcutânea (abdome, coxa ou braço) uma vez por semana, sempre no mesmo dia, respeitando a titulação mensal (0,25 mg -> 0,5 mg -> 1 mg). Uso contínuo. Atenção regulatória (RDC Anvisa nº 973/2025, em vigor desde junho/2025): exigir prescrição em receita em 2 vias com retenção pela farmácia (validade de 90 dias).",
      },
      {
        id: "tirzepatida-sc",
        audience: "adult",
        defaultSelected: false,
        lineTag: "GIP/GLP-1 • Obesidade / Alta potência",
        name: "Tirzepatida solução injetável",
        presentation: "2,5 mg / 5 mg caneta preenchida SC",
        route: "Subcutânea",
        quantity: "4 canetas (1 mês)",
        posology:
          "Iniciar 2,5 mg SC 1x/semana por 4 semanas; titular em incrementos de 2,5 mg a cada 4 semanas (até 15 mg/semana) conforme resposta e tolerância",
        frequencyText: "1x por semana no mesmo dia",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Aplicar 2,5 mg por via subcutânea uma vez por semana nas 4 primeiras semanas; evoluir conforme orientação médica em incrementos de 2,5 mg a cada 4 semanas. Uso contínuo. Atenção regulatória (RDC Anvisa nº 973/2025, em vigor desde junho/2025): exigir prescrição em receita em 2 vias com retenção pela farmácia (validade de 90 dias).",
      },
      {
        id: "gliclazida-mr-30",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Sulfonilureia • SUS / Menor hipoglicemia",
        name: "Gliclazida MR",
        presentation: "30 mg comprimido de liberação modificada",
        route: "Oral",
        quantity: "30 comprimidos",
        posology:
          "30 mg 1x ao dia no café da manhã (titular até 120 mg/dia; sulfonilureia preferencial no SUS pelo menor risco de hipoglicemia)",
        frequencyText: "1x ao dia no café da manhã",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (30 mg) por via oral uma vez ao dia, junto ao café da manhã, sem partir ou mastigar. Uso contínuo.",
      },
      {
        id: "sitagliptina-100",
        audience: "adult",
        defaultSelected: false,
        lineTag: "iDPP-4 • Idosos / Fragilidade",
        name: "Fosfato de Sitagliptina",
        presentation: "100 mg comprimido",
        route: "Oral",
        quantity: "30 comprimidos",
        posology:
          "100 mg 1x ao dia (ajustar para 50 mg se TFG 30–44 e 25 mg se TFG < 30 mL/min; neutro em peso e baixo risco de hipoglicemia; não associar a AR GLP-1)",
        frequencyText: "1x ao dia",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (100 mg) por via oral uma vez ao dia, com ou sem alimentos. Não associar a agonistas GLP-1. Uso contínuo.",
      },
      {
        id: "insulina-nph-basal",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Insulina basal • HbA1c >= 9% / Catabolismo",
        name: "Insulina Humana NPH",
        presentation: "100 UI/mL caneta preenchida (3 mL) ou frasco 10 mL",
        route: "Subcutânea",
        quantity: "2 canetas ou 1 frasco",
        posology:
          "Iniciar 10 UI (ou 0,1–0,2 UI/kg) SC ao deitar (bedtime), titulando 2 UI a cada 3 dias conforme glicemia capilar de jejum (meta 80–130 mg/dL)",
        frequencyText: "1x ao dia ao deitar (bedtime)",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Aplicar a dose prescrita por via subcutânea à noite ao deitar (22h), realizando rodízio dos locais de aplicação e monitorando a glicemia de jejum.",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Resistência periférica à insulina associada à disfunção e falência progressiva das células beta pancreáticas, somada à redução do efeito incretínico, hiperglucagonemia e maior reabsorção tubular renal de glicose.",
          "Cursa com estado inflamatório metabólico que acelera doença cardiovascular aterosclerótica, insuficiência cardíaca, doença renal do diabetes e lesão microvascular.",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Frequentemente assintomático ao diagnóstico (rastreamento oportunístico em adultos >= 35 anos ou mais jovens com sobrepeso/obesidade e fatores de risco).",
          "Quando sintomático: poliúria, polidipsia, nictúria, visão turva, infecções fúngicas recorrentes e perda ponderal inexplicada (sinal de insulinopenia/catabolismo).",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Critérios diagnósticos (confirmar com 2 testes alterados ou 1 teste em quadro clássico): glicemia de jejum >= 126 mg/dL, HbA1c >= 6,5%, TOTG 2h >= 200 mg/dL (ou 1h >= 209 mg/dL pela atualização SBD) ou glicemia aleatória >= 200 mg/dL com sintomas.",
          "Rastreio inicial e anual de lesões micro e macrovasculares: creatinina sérica com TFG-e (CKD-EPI), relação albumina/creatinina urinária (RAC), perfil lipídico completo, TGO/TGP (esteatose hepática/MASLD), ECG, exame dos pés e fundoscopia.",
          "Dosar vitamina B12 periodicamente em uso prolongado de metformina (especialmente > 4 anos ou se anemia/neuropatia).",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        summary: "Fluxograma escalonado SBD 2024/2025/2026 com metas individualizadas:",
        bullets: [
          "Metas glicêmicas (SBD): HbA1c < 7,0% para a maioria dos adultos (jejum 80–130 mg/dL; 2h pós-prandial < 180 mg/dL); flexibilizar para < 7,5% a < 8,0% em idosos frágeis ou alto risco de hipoglicemia.",
          "Sem DCV/IC/DRC e HbA1c < 7,5%: MEV + monoterapia com Metformina (500–2000 mg/dia; preferir XR se intolerância GI). Se HbA1c >= 7,5%: terapia dupla inicial (Metformina + iSGLT2, AR GLP-1, iDPP-4, Pioglitazona ou Gliclazida MR).",
          "DCV aterosclerótica ou Alto/Muito Alto RCV: priorizar iSGLT2 (Dapagliflozina 10 mg, Empagliflozina 10–25 mg) e/ou AR GLP-1 (Semaglutida, Liraglutida, Dulaglutida) independentemente da HbA1c basal.",
          "Insuficiência Cardíaca (IC) ou Doença Renal Crônica (DRC, TFG >= 20–25 mL/min): iSGLT2 obrigatório como pilar modificador de doença.",
          "Obesidade / Sobrepeso (IMC >= 27–30 kg/m²): priorizar AR GLP-1 (Semaglutida) ou duplo agonista GIP/GLP-1 (Tirzepatida 2,5 a 15 mg SC semanal) pela alta eficácia ponderal e glicêmica. Regulação vigente (RDC Anvisa nº 973/2025, em vigor desde junho/2025): agonistas GLP-1/GIP exigem receita em 2 vias com retenção na farmácia e validade de 90 dias.",
          "HbA1c >= 9–10% com sintomas catabólicos (perda de peso, poliúria intensa) ou falha à terapia oral: iniciar insulinoterapia basal (NPH, Glargina U100/U300 ou Degludeca) e intensificar para basal-plus/basal-bolus se necessário.",
        ],
        callout: {
          tone: "info",
          text: "No SUS (PCDT DM2), há dispensação gratuita de Metformina, Gliclazida, Insulinas NPH/Regular e Dapagliflozina (conforme critérios de idade/DCV/IC/DRC). Nunca associar iDPP-4 com AR GLP-1 ou Tirzepatida.",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Internação",
        bullets: [
          "Descompensação aguda: Cetoacidose Diabética (inclusive euglicêmica associada a iSGLT2 em jejum/doença aguda/cirurgia — suspender iSGLT2 3–4 dias antes de cirurgia eletiva) ou Estado Hiperglicêmico Hiperosmolar.",
          "Hipoglicemia grave com rebaixamento de consciência, ou pé diabético com isquemia crítica/infecção profunda.",
        ],
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "Sociedade Brasileira de Diabetes (SBD) — Diretriz Oficial 2024/2025/2026: Manejo da Hiperglicemia no DM2.",
          "Ministério da Saúde / CONITEC — PCDT de Diabetes Mellitus Tipo 2.",
        ],
      },
    ],
  },
];
