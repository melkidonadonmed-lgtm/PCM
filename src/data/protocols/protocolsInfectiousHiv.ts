import type { UnifiedClinicalProtocol } from "../../types";

export const PROTOCOLS_INFECTIOUS_HIV: UnifiedClinicalProtocol[] = [
  {
    id: "hiv-sida",
    name: "HIV / SIDA (Infecção pelo HIV e Aids)",
    searchAliases: [
      "hiv",
      "sida",
      "aids",
      "tarv",
      "antirretroviral",
      "dolutegravir",
      "tenofovir",
      "lamivudina",
      "tdf",
      "3tc",
      "dtg",
      "siclom",
      "cd4",
      "carga viral",
    ],
    cid10: "B24",
    category: "Infectológica",
    firstLineSummary:
      "Política 'Tratar Todos' (independente de CD4): 1ª linha inicial com Tenofovir (TDF) 300 mg + Lamivudina (3TC) 300 mg + Dolutegravir (DTG) 50 mg VO 1x/dia. Profilaxia de oportunistas com SMX-TMP se CD4 < 200.",
    regimenBadge: "TARV • Lista C4 / SICLOM",
    pediatricRelevant: false,
    clinicalWarning:
      "Antirretrovirais pertencem à Lista C4 (Portaria 344/98): no SUS a dispensação ocorre via Formulário de Solicitação de Medicamentos ARV (SICLOM/UDM, até 5 substâncias da Lista C4 no mesmo formulário) ou Receita de Controle Especial 2 vias na rede privada. Excluir Tuberculose ativa antes de iniciar TARV; notificação compulsória SINAN.",
    reference:
      "Ministério da Saúde — PCDT para Manejo da Infecção pelo HIV em Adultos (2023/2024).",
    guidelineYear: "2024",
    medications: [
      {
        id: "tdf-3tc-tarv",
        audience: "adult",
        defaultSelected: true,
        isSpecialControl: true,
        lineTag: "1ª linha TARV • Lista C4",
        name: "Tenofovir (TDF) 300 mg + Lamivudina (3TC) 300 mg",
        presentation: "300 mg + 300 mg comprimido revestido (DFC)",
        route: "Oral",
        quantity: "30 comprimidos",
        posology:
          "1 comprimido (TDF 300 mg + 3TC 300 mg) VO 1x ao dia, associado ao Dolutegravir 50 mg",
        frequencyText: "1x ao dia (uso contínuo)",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido por via oral uma vez ao dia, no mesmo horário, em associação ao Dolutegravir 50 mg. Uso contínuo sem interrupções (Lista C4 / SICLOM).",
      },
      {
        id: "dtg-50-tarv",
        audience: "adult",
        defaultSelected: true,
        isSpecialControl: true,
        lineTag: "1ª linha TARV • Lista C4",
        name: "Dolutegravir sódico (DTG)",
        presentation: "50 mg comprimido revestido",
        route: "Oral",
        quantity: "30 comprimidos",
        posology:
          "50 mg VO 1x ao dia (se coinfecção TB em uso de Rifampicina, dobrar para 50 mg VO de 12/12h)",
        frequencyText: "1x ao dia (uso contínuo)",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (50 mg) por via oral uma vez ao dia junto ao TDF + 3TC. Evitar uso simultâneo com antiácidos/sais de cálcio ou ferro (espaçar 2h antes ou 6h depois). Uso contínuo (Lista C4 / SICLOM).",
      },
      {
        id: "3tc-dtg-terapia-dupla",
        audience: "adult",
        defaultSelected: false,
        isSpecialControl: true,
        lineTag: "Terapia Dupla • Otimização C4",
        name: "Lamivudina (3TC) 300 mg + Dolutegravir (DTG) 50 mg",
        presentation: "300 mg + 50 mg comprimido revestido (DFC)",
        route: "Oral",
        quantity: "30 comprimidos",
        posology:
          "1 comprimido VO 1x ao dia — somente em troca/otimização sob critérios estritos do PCDT (CV indetectável, sem falha prévia, HBsAg não reagente e sem gestação)",
        frequencyText: "1x ao dia (uso contínuo)",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido por via oral uma vez ao dia em substituição ao esquema triplo somente quando preenchidos todos os critérios do PCDT MS (CV < 50 cópias/mL estável, HBsAg negativo, sem histórico de falha virológica e sem gestação). Uso contínuo (Lista C4 / SICLOM).",
      },
      {
        id: "smx-tmp-profilaxia-hiv",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Profilaxia Oportunistas • CD4 < 200",
        name: "Sulfametoxazol + Trimetoprima",
        presentation: "800 mg + 160 mg comprimido",
        route: "Oral",
        quantity: "30 comprimidos",
        posology:
          "800 + 160 mg (1 comprimido) VO 3x/semana (seg/qua/sex) para PJP se CD4 < 200, ou 1 comp/dia se CD4 < 100 e IgG reagente para Toxoplasmose",
        frequencyText: "3x por semana (ou 1x ao dia se CD4 < 100 e IgG Toxoplasmose+)",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido (800 + 160 mg) por via oral conforme nível de LT-CD4 (3x/semana se CD4 < 200 céls/mm3 para PJP; 1x/dia se CD4 < 100 céls/mm3 e anti-Toxoplasma IgG reagente), até reconstituição imune sustentada.",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "Infecção pelo retrovírus HIV-1 (e raramente HIV-2), que infecta e depleta progressivamente linfócitos T CD4+, levando à imunodeficiência celular e vulnerabilidade a infecções oportunistas e neoplasias definidoras de Aids.",
          "A supressão viral sustentada pela TARV (Carga Viral indetectável) interrompe a progressão clínica, restaura a imunidade e elimina a transmissão sexual (conceito Indetectável = Intransmissível — I=I).",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Infecção aguda (síndrome retroviral aguda): quadro mononucleose-símile 2 a 4 semanas após exposição (febre, faringite, linfadenopatia, exantema e mialgia).",
          "Fase de latência clínica: frequentemente assintomática por anos, porém com replicação viral ativa.",
          "Doença avançada (CD4 < 200 céls/mm3): perda ponderal > 10%, diarreia crônica, candidíase oral/esofágica, tuberculose, pneumocistose (PJP), neurotoxoplasmose, criptococose e sarcoma de Kaposi.",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Diagnóstico: fluxograma oficial do MS com dois testes rápidos de fabricantes distintos (ou imunoensaio de 4ª geração + Carga Viral HIV-RNA confirmatória).",
          "Exames basais pré-TARV: Carga Viral HIV, contagem de LT-CD4+, hemograma, creatinina/TFG-e, EAS (proteinúria/glicosúria por TDF), TGO/TGP, bilirrubinas, glicemia, perfil lipídico.",
          "Rastreio obrigatório de coinfecções: Tuberculose (sintomas + RX tórax + TRM-TB se sintomático), Sífilis (TR/VDRL), Hepatite B (HBsAg, anti-HBs, anti-HBc), Hepatite C (anti-HCV), Toxoplasmose IgG e CrAg sérico se CD4 < 200.",
          "Genotipagem pré-tratamento indicada em cenários específicos do PCDT (gestantes, crianças, coinfecção TB, exposição prévia a PrEP ou parceiro em falha).",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "Início imediato da TARV (preferencialmente em até 7 dias do diagnóstico) para todas as pessoas vivendo com HIV, independentemente do CD4.",
          "Esquema inicial preferencial (MS 2023/2024): Tenofovir (TDF) 300 mg + Lamivudina (3TC) 300 mg + Dolutegravir (DTG) 50 mg, 1 comprimido de cada VO 1x/dia.",
          "Se coinfecção com Tuberculose ativa: iniciar tratamento de TB primeiro (RHZE) e introduzir TARV em 2 semanas (ou até 8 semanas se CD4 > 50 sem gravidade; em meningite tuberculosa, adiar 4 a 8 semanas), dobrando Dolutegravir para 50 mg 12/12h durante todo o uso de Rifampicina.",
          "Terapia Dupla (3TC 300 mg + DTG 50 mg DFC): reservada para simplificação/otimização em pacientes estáveis com CV indetectável, sem falha prévia, HBsAg não reagente e sem gestação.",
          "Atenção regulatória: medicamentos da Lista C4 (Portaria 344/98) — preencher Formulário de Solicitação de ARV (SICLOM) para retirada em UDM do SUS e realizar notificação compulsória no SINAN.",
        ],
        callout: {
          tone: "warning",
          text: "Nunca iniciar TARV sem rastrear sintomas de Tuberculose (tosse, febre, sudorese noturna, perda de peso) e, se CD4 < 200, meningite criptocócica (risco de Síndrome Inflamatória de Reconstituição Imune — SIRI fatal). Em TFG-e < 60 mL/min, evitar TDF e avaliar alternativa (ABC/3TC após HLA-B*5701 ou ajuste com infectologista).",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Internação",
        bullets: [
          "Cefaleia intensa persistente, alteração do nível de consciência, rigidez de nuca ou déficit neurológico focal (suspeita de meningite criptocócica, neurotoxoplasmose ou meningoencefalite tuberculosa).",
          "Dispneia progressiva, hipoxemia (SpO2 < 94%) ou dessaturação aos esforços com CD4 < 200 (suspeita de Pneumocistose — PJP).",
          "Febre persistente, taquicardia, hipotensão, disfagia intensa (candidíase esofágica) ou sinais de doença avançada com instabilidade clínica.",
        ],
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "Ministério da Saúde (DATHI/SVSA) — Protocolo Clínico e Diretrizes Terapêuticas para Manejo da Infecção pelo HIV em Adultos (2023/2024).",
          "ANVISA — Portaria SVS/MS nº 344/1998 (Lista C4 — Substâncias Antirretrovirais).",
        ],
      },
    ],
  },
  {
    id: "pep-hiv",
    name: "PEP — Profilaxia Pós-Exposição ao HIV e ISTs",
    searchAliases: [
      "pep",
      "pos exposicao",
      "acidente biologico",
      "perfurocortante",
      "violencia sexual",
      "relacao desprotegida",
      "hiv",
      "dolutegravir",
      "tdf",
      "3tc",
      "siclom",
    ],
    cid10: "Z20.6",
    category: "Infectológica",
    firstLineSummary:
      "Urgência médica (< 72h, ideal < 2h): TDF 300 mg + 3TC 300 mg + Dolutegravir 50 mg VO 1x/dia por 28 dias consecutivos. Em violência sexual, associar profilaxia de ISTs bacterianas e contracepção de emergência.",
    regimenBadge: "Urgência < 72h • Lista C4",
    pediatricRelevant: false,
    clinicalWarning:
      "JANELA MÁXIMA ESTRITA DE 72 HORAS após a exposição (não iniciar PEP após 72h). Duração obrigatória de 28 dias consecutivos. Teste Rápido de HIV no D0 é obrigatório (se reagente, iniciar TARV contínua). Seguimento sorológico em 30 e 90 dias. Lista C4 (Portaria 344/98) — dispensação via formulário ARV/SICLOM no SUS.",
    reference:
      "Ministério da Saúde — PCDT para Profilaxia Pós-Exposição (PEP) de Risco à Infecção pelo HIV, IST e Hepatites Virais (2024/2025).",
    guidelineYear: "2025",
    medications: [
      {
        id: "tdf-3tc-pep",
        audience: "adult",
        defaultSelected: true,
        isSpecialControl: true,
        lineTag: "PEP 28 dias • Lista C4",
        name: "Tenofovir (TDF) 300 mg + Lamivudina (3TC) 300 mg",
        presentation: "300 mg + 300 mg comprimido revestido (DFC)",
        route: "Oral",
        quantity: "28 comprimidos",
        posology:
          "1 comprimido VO 1x ao dia por 28 dias consecutivos (iniciar em até 72h da exposição, idealmente < 2h)",
        frequencyText: "1x ao dia por 28 dias consecutivos",
        scheduleInterval: "24/24h",
        durationDays: 28,
        instructions:
          "Tomar 1 comprimido por via oral uma vez ao dia durante exatamente 28 dias consecutivos, associado ao Dolutegravir 50 mg. Não interromper o esquema (Lista C4 / SICLOM).",
      },
      {
        id: "dtg-50-pep",
        audience: "adult",
        defaultSelected: true,
        isSpecialControl: true,
        lineTag: "PEP 28 dias • Lista C4",
        name: "Dolutegravir sódico (DTG)",
        presentation: "50 mg comprimido revestido",
        route: "Oral",
        quantity: "28 comprimidos",
        posology: "50 mg (1 comprimido) VO 1x ao dia por 28 dias consecutivos junto ao TDF + 3TC",
        frequencyText: "1x ao dia por 28 dias consecutivos",
        scheduleInterval: "24/24h",
        durationDays: 28,
        instructions:
          "Tomar 1 comprimido (50 mg) por via oral uma vez ao dia durante 28 dias consecutivos junto ao TDF + 3TC. Espaçar de suplementos contendo cálcio, ferro ou antiácidos (Lista C4 / SICLOM).",
      },
      {
        id: "penicilina-benzatina-pep-vs",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Violência sexual • Profilaxia Sífilis",
        name: "Penicilina G Benzatina",
        presentation: "1.200.000 UI pó para suspensão injetável IM (2 frascos-ampola)",
        route: "Intramuscular",
        quantity: "2 frascos-ampola (total 2.400.000 UI)",
        posology:
          "2.400.000 UI IM em dose única (1.200.000 UI em cada glúteo) para profilaxia de sífilis em violência sexual",
        frequencyText: "dose única intramuscular (1.200.000 UI em cada glúteo)",
        scheduleInterval: "Dose Única",
        durationDays: 1,
        instructions:
          "Aplicar 2.400.000 UI por via intramuscular profunda (1.200.000 UI em cada glúteo) em dose única na unidade de saúde como profilaxia de sífilis em casos de violência sexual.",
      },
      {
        id: "ceftriaxona-500-pep-ist",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Profilaxia IST • Violência Sexual",
        name: "Ceftriaxona sódica (uso IM)",
        presentation: "500 mg pó para solução injetável IM + diluente",
        route: "Intramuscular",
        quantity: "1 frasco-ampola",
        posology: "500 mg IM em dose única (profilaxia de gonorreia em violência sexual)",
        frequencyText: "dose única intramuscular",
        scheduleInterval: "Dose Única",
        durationDays: 1,
        instructions:
          "Aplicar 500 mg por via intramuscular profunda em dose única para profilaxia de Neisseria gonorrhoeae em casos de violência sexual.",
      },
      {
        id: "azitromicina-1000-pep-ist",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Profilaxia IST • Violência Sexual",
        name: "Azitromicina",
        presentation: "500 mg comprimido",
        route: "Oral",
        quantity: "2 comprimidos",
        posology:
          "1000 mg (2 comprimidos) VO em dose única (profilaxia de clamídia e cancroide em violência sexual)",
        frequencyText: "dose única",
        scheduleInterval: "Dose Única",
        durationDays: 1,
        instructions:
          "Tomar 2 comprimidos (1000 mg) por via oral em dose única para profilaxia de Chlamydia trachomatis em casos de violência sexual.",
      },
      {
        id: "metronidazol-2000-pep-ist",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Profilaxia IST • Violência Sexual",
        name: "Metronidazol",
        presentation: "500 mg comprimido",
        route: "Oral",
        quantity: "4 comprimidos",
        posology:
          "2000 mg (4 comprimidos de 500 mg) VO em dose única (profilaxia de tricomoníase; evitar álcool por 48h)",
        frequencyText: "dose única",
        scheduleInterval: "Dose Única",
        durationDays: 1,
        instructions:
          "Tomar 4 comprimidos (2000 mg) por via oral em dose única para profilaxia de tricomoníase em casos de violência sexual. Não ingerir bebidas alcoólicas por 48 horas (efeito dissulfiram). Em gestantes no 1º trimestre, avaliar postergar.",
      },
      {
        id: "levonorgestrel-1-5-pep",
        audience: "adult",
        defaultSelected: false,
        lineTag: "Contracepção Emergência • Violência Sexual",
        name: "Levonorgestrel",
        presentation: "1,5 mg comprimido",
        route: "Oral",
        quantity: "1 comprimido",
        posology:
          "1,5 mg VO em dose única até 72h (máx 120h) após violência sexual com risco de gravidez",
        frequencyText: "dose única",
        scheduleInterval: "Dose Única",
        durationDays: 1,
        instructions:
          "Tomar 1 comprimido (1,5 mg) por via oral em dose única o mais precocemente possível após exposição sexual desprotegida com risco gestacional.",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "A PEP bloqueia a replicação inicial do HIV nas células dendríticas e linfócitos locais antes do estabelecimento da infecção sistêmica irreversível nos linfonodos.",
          "A eficácia protetora é tempo-dependente: máxima quando iniciada nas primeiras 2 horas após a exposição e perdida após 72 horas.",
          "Aplica-se a exposições com risco real: acidente com material biológico (perfurocortante ou mucosa), relação sexual consentida desprotegida com fonte desconhecida/HIV+ sem supressão viral e violência sexual.",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Avaliar os 4 pilares da indicação de PEP (PCDT MS): 1) Tipo de material biológico (sangue, sêmen, fluido vaginal ou líquidos com sangue); 2) Tipo de exposição (percutânea, mucosa, pele não íntegra, sexo anal/vaginal sem preservativo); 3) Tempo transcorrido (< 72h); 4) Status sorológico da pessoa exposta e da fonte.",
          "Exposições sem risco (suor, lágrima, urina/fezes sem sangue, pele íntegra) NÃO indicam PEP.",
          "Se a pessoa-fonte for HIV+ com Carga Viral indetectável comprovada nos últimos 6 meses em relação sexual consensual, o risco é zero (I=I).",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Atendimento D0 obrigatório: Teste Rápido (TR) para HIV da pessoa exposta (e da fonte, se disponível), TR Sífilis, HBsAg, anti-HCV e teste rápido de gravidez (quando aplicável).",
          "Exames laboratoriais de segurança (D0 e controle em 2 semanas se indicado): hemograma, creatinina/TFG-e, TGO e TGP.",
          "Seguimento sorológico obrigatório: repetir testagem para HIV em 30 dias (4 a 6 semanas) e 90 dias (12 semanas) após a exposição; repetir Sífilis, HBV e HCV conforme exposição.",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "Esquema preferencial (adultos, adolescentes >= 35 kg e gestantes): TDF 300 mg + 3TC 300 mg (1 comp/dia) + Dolutegravir 50 mg (1 comp/dia) por 28 dias consecutivos.",
          "Em casos de violência sexual: acrescentar profilaxia de ISTs não virais — Penicilina G Benzatina 2.400.000 UI IM (sífilis) + Ceftriaxona 500 mg IM (gonorreia) + Azitromicina 1000 mg VO (clamídia) + Metronidazol 2000 mg VO (tricomoníase) + Levonorgestrel 1,5 mg VO (contracepção de emergência) + notificação compulsória de violência.",
          "Avaliar profilaxia para Hepatite B (vacina recombinante e/ou Imunoglobulina Humana Anti-Hepatite B — IGHAHB conforme status vacinal e anti-HBs).",
          "Ao final dos 28 dias, em pessoas com exposição sexual recorrente e HIV negativo, oferecer transição direta para PrEP (sem intervalo).",
        ],
        callout: {
          tone: "danger",
          text: "NUNCA iniciar PEP após 72 horas da exposição. Se o Teste Rápido de HIV no D0 for reagente, NÃO prescrever PEP — confirmar diagnóstico e iniciar TARV contínua imediatamente.",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Internação",
        bullets: [
          "Surgimento de síndrome febril aguda, exantema, linfadenopatia ou faringite durante ou após a PEP (suspeita de soroconversão / infecção aguda pelo HIV — coletar Carga Viral).",
          "Reação adversa grave aos ARVs (icterícia, hepatotoxicidade sintomática, farmacodermia extensa ou injúria renal aguda).",
          "Vítima de violência sexual com trauma genital/anal grave, sangramento ativo ou risco imediato à integridade física (encaminhar à rede de proteção e hospital de referência).",
        ],
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "Ministério da Saúde (DATHI/SVSA) — PCDT para Profilaxia Pós-Exposição (PEP) de Risco à Infecção pelo HIV, IST e Hepatites Virais (2024/2025).",
          "ANVISA — Portaria SVS/MS nº 344/1998 (Lista C4 — Antirretrovirais / SICLOM).",
        ],
      },
    ],
  },
  {
    id: "prep-hiv",
    name: "PrEP — Profilaxia Pré-Exposição ao HIV",
    searchAliases: [
      "prep",
      "pre exposicao",
      "hiv",
      "prevencao combinada",
      "truvada",
      "tenofovir",
      "entricitabina",
      "tdf",
      "ftc",
      "sob demanda",
      "2+1+1",
      "siclom",
    ],
    cid10: "Z29.8",
    category: "Infectológica",
    firstLineSummary:
      "Tenofovir (TDF) 300 mg + Entricitabina (FTC) 200 mg VO: PrEP Diária (1 comp/dia contínuo para todos os públicos elegíveis) ou PrEP Sob Demanda (2+1+1 apenas para perfil elegível sem estradiol e sem HBV crônica).",
    regimenBadge: "Prevenção HIV • Lista C4",
    pediatricRelevant: false,
    clinicalWarning:
      "Teste Rápido de HIV negativo e exclusão clínica de infecção aguda são OBRIGATÓRIOS antes de iniciar PrEP. Checar TFG-e >= 60 mL/min e HBsAg basal. PrEP Sob Demanda (2+1+1) NÃO é recomendada para mulheres cis, pessoas em uso de estradiol ou portadores de Hepatite B crônica. Lista C4 / SICLOM.",
    reference:
      "Ministério da Saúde — PCDT para Profilaxia Pré-Exposição (PrEP) de Risco à Infecção pelo HIV (2022/2024/2025).",
    guidelineYear: "2025",
    medications: [
      {
        id: "tdf-ftc-prep-diaria",
        audience: "adult",
        defaultSelected: true,
        isSpecialControl: true,
        lineTag: "PrEP Diária • Lista C4",
        name: "Tenofovir (TDF) 300 mg + Entricitabina (FTC) 200 mg",
        presentation: "300 mg + 200 mg comprimido revestido (DFC)",
        route: "Oral",
        quantity: "30 comprimidos (1ª dispensação; após retorno, 90 a 120 dias)",
        posology:
          "1 comprimido VO 1x ao dia de forma contínua (proteção após 7 dias para relação anal e 20 dias para relação vaginal)",
        frequencyText: "1x ao dia (uso contínuo)",
        scheduleInterval: "Uso Contínuo",
        isContinuous: true,
        instructions:
          "Tomar 1 comprimido por via oral uma vez ao dia, todos os dias, com ou sem alimentos. Uso contínuo com retorno em 30 dias e depois a cada 90–120 dias para testagem de HIV e ISTs (Lista C4 / SICLOM).",
      },
      {
        id: "tdf-ftc-prep-sob-demanda",
        audience: "adult",
        defaultSelected: false,
        isSpecialControl: true,
        lineTag: "PrEP Sob Demanda (2+1+1) • Lista C4",
        name: "Tenofovir (TDF) 300 mg + Entricitabina (FTC) 200 mg (Esquema 2+1+1)",
        presentation: "300 mg + 200 mg comprimido revestido (DFC)",
        route: "Oral",
        quantity: "30 comprimidos",
        posology:
          "2 comprimidos VO de 2 a 24h antes da relação sexual + 1 comprimido 24h após a dose inicial + 1 comprimido 48h após a dose inicial (NÃO usar em mulheres cis, uso de estradiol ou Hepatite B crônica)",
        frequencyText: "esquema 2+1+1 por evento sexual",
        scheduleInterval: "S.O.S",
        durationDays: 3,
        instructions:
          "Tomar 2 comprimidos de 2 a 24 horas antes da relação sexual, 1 comprimido 24 horas após a primeira dose e 1 comprimido 48 horas após a primeira dose. Se houver novas relações nos dias seguintes, manter 1 comp/dia até completar 2 dias após a última relação (Lista C4 / SICLOM).",
      },
    ],
    topics: [
      {
        id: "fisiopatologia",
        title: "Fisiopatologia e Etiologia",
        bullets: [
          "A combinação de análogos nucleosídeos/nucleotídeos da transcriptase reversa (TDF + FTC) mantém concentrações intracelulares protetoras na mucosa retal e cervicovaginal, impedindo a integração viral caso ocorra exposição ao HIV.",
          "Com adesão adequada, a PrEP oral reduz o risco de infecção sexual pelo HIV em mais de 95%.",
          "A PrEP integra a Prevenção Combinada e não previne outras ISTs (sífilis, gonorreia, clamídia, hepatites) nem gravidez.",
        ],
      },
      {
        id: "quadro_clinico",
        title: "Sinais e Sintomas Clínicos",
        bullets: [
          "Indicação (PCDT MS): adultos e adolescentes a partir de 15 anos (>= 35 kg), sexualmente ativos, HIV negativos, com vulnerabilidade aumentada ao HIV (parcerias sorodiferentes sem supressão viral, uso inconsistente de preservativo, histórico de ISTs bacterianas, uso repetido de PEP ou desejo de proteção adicional).",
          "Investigação obrigatória pré-início: rastrear sintomas de infecção viral aguda nas últimas 4 semanas (febre, faringite, rash, adenomegalia) e exposições de risco nas últimas 72h (neste caso, indicar PEP primeiro!).",
        ],
      },
      {
        id: "exames",
        title: "Diagnóstico e Exames Complementares",
        bullets: [
          "Obrigatório no dia do início (D0): Teste Rápido para HIV (coleta capilar/sangue total; se exposição < 30 dias com sintomas virais, adiar PrEP e colher Carga Viral).",
          "Exames basais: Creatinina sérica e cálculo da TFG-e (requer TFG-e >= 60 mL/min para uso de TDF), HBsAg (obrigatório antes de definir esquema), anti-HCV e rastreio de Sífilis/ISTs.",
          "Seguimento clínico-laboratorial: 1º retorno em 30 dias (TR HIV + adesão/eventos adversos) e retornos trimestrais/quadrimestrais (TR HIV, Sífilis e ISTs); monitorar função renal semestralmente (ou trimestral em > 50 anos ou comorbidades renais).",
        ],
      },
      {
        id: "conduta",
        title: "Conduta Terapêutica",
        bullets: [
          "PrEP Diária (TDF 300 mg + FTC 200 mg, 1 comp/dia): indicada para todos os públicos elegíveis, incluindo mulheres cis, gestantes/lactantes sob risco e pessoas em terapia hormonal com estradiol. Dose de ataque opcional de 2 comprimidos no dia 1 pode ser usada em homens cis sem estradiol.",
          "Tempo para proteção na PrEP Diária: 7 dias de uso contínuo para relações anais receptivas/insertivas; 20 dias de uso contínuo para relações vaginais receptivas.",
          "PrEP Sob Demanda (2+1+1): restrita exclusivamente a homens cisgênero e pessoas designadas do sexo masculino ao nascer com relações sexuais menos frequentes (< 2x/semana), SEM uso de hormonioterapia à base de estradiol e SEM Hepatite B crônica (HBsAg não reagente).",
          "Atenção regulatória: Lista C4 (Portaria 344/98) — preencher Formulário PrEP/SICLOM para dispensação gratuita na UDM/SUS (30 dias na 1ª visita; até 90–120 dias nas seguintes).",
        ],
        callout: {
          tone: "danger",
          text: "NUNCA prescrever PrEP sem Teste Rápido de HIV negativo recente e exclusão de infecção aguda (risco de selecionar cepas resistentes ao TDF/FTC). PrEP Sob Demanda (2+1+1) é CONTRAINDICADA em mulheres cis, pessoas em uso de estradiol e portadores de Hepatite B crônica (risco de reativação/flare hepático grave).",
        },
      },
      {
        id: "sinais_alarme",
        title: "Sinais de Alarme e Critérios de Internação",
        bullets: [
          "Teste de HIV reagente durante o seguimento ou sintomas de infecção aguda pelo HIV (suspender esquema duplo de PrEP imediatamente e iniciar TARV completa com 3 fármacos + coletar Carga Viral e genotipagem).",
          "Queda da TFG-e abaixo de 60 mL/min ou sinais de tubulopatia proximal pelo TDF (proteinúria, glicosúria normoglicêmica, hipofosfatemia).",
          "Elevação aguda de transaminases após interrupção abrupta de TDF/FTC em pessoa com HBsAg reagente (flare de Hepatite B).",
        ],
      },
      {
        id: "referencias",
        title: "Referências e Diretrizes Atualizadas",
        bullets: [
          "Ministério da Saúde (DATHI/SVSA) — PCDT para Profilaxia Pré-Exposição (PrEP) de Risco à Infecção pelo HIV (2022/2024/2025).",
          "Organização Mundial da Saúde (OMS) — Differentiated and Simplified Pre-Exposure Prophylaxis for HIV Prevention.",
        ],
      },
    ],
  },
];
