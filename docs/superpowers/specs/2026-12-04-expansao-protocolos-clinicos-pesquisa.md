# Pesquisa Clínica Oficial — Expansão de Prescrições, Protocolos e Catálogo de Medicamentos (PCM / PresCMed)

> **Data da pesquisa:** 2026-12-04  
> **Escopo:** Levantamento baseado exclusivamente em diretrizes oficiais atualizadas (Ministério da Saúde / PCDT, SBC, SBD, FEBRASGO/RBEHG, SBEM, SBCe, SBR, SBD-Derm, ABHH, SBP/ABORL-CCF, CBO, SBU) + auditoria de lacunas no catálogo atual (`src/data/medications/` e `src/data/protocols/`) + sugestões de patologias recorrentes faltantes.  
> **Status:** Pesquisa salva para revisão médica antes de qualquer alteração em código-fonte.

---

## 0. Pontos de Atenção / Confirmação Prévia

1. **Termo `"anomia"` no pedido (`"anemia por deficiencia de ferro, anomia vaginites e vaginoses"`):**
   - Provável erro de digitação de *"anemia"* repetido ou de *"vulvovaginites"* / *"amenorreia"*. Caso deseje incluir também o protocolo de **Amenorreia (Primária e Secundária)**, basta confirmar na revisão.
2. **Dermatite de Contato × Dermatite Alérgica × Dermatite Atópica:**
   - Na dermatologia (SBD-Derm / ASBAI), a Dermatite de Contato engloba a **Irritativa (DCI)** e a **Alérgica (DCA)**. Para cobrir sem redundância os três termos solicitados:
     - **Dermatite de Contato (Irritativa e Alérgica)** (`L25.9`)
     - **Dermatite Atópica** (`L20.9`)
     - **Urticária Aguda / Dermatite Alérgica (Reação Cutânea Alérgica)** (`L50.0` / `L23.9`)
3. **Doenças Recorrentes Sugeridas (Seção 4):**
   - Listamos **14 patologias de altíssima prevalência em UBS/UPA/Consultório** que ficaram de fora do catálogo atual + lista solicitada. Na revisão, confirme se deseja incluir todas, apenas algumas, ou focar primeiro apenas nas solicitadas.

---

## 1. Atualizações e Expansões de Protocolos Já Existentes (3 Protocolos)

### 1.1 Hipertensão Arterial Sistêmica (HAS) — Expansão até 4 Medicações e Associações (`has`)
- **CID-10:** `I10` | **Categoria:** Cardiovascular | **Diretriz:** Diretriz Brasileira de Hipertensão Arterial — **SBC / SBH / SBN (2025)**.
- **Meta Pressórica:** Geral `< 130/80 mmHg` para a maioria dos adultos e idosos (se tolerado).
- **Escalonamento Estruturado (1 a 4+ fármacos):**
  - **Passo 1 (Monoterapia — apenas estágio 1 baixo RCV, idosos frágeis ou PA 130–139/80–89 alto RCV):** IECA (Enalapril 10–20 mg 12/12h ou Ramipril/Perindopril) **ou** BRA (Losartana 50–100 mg/dia ou Olmesartana/Valsartana/Candesartana) **ou** BCC (Anlodipino 5–10 mg/dia) **ou** Diurético tiazídico/similar (Hidroclorotiazida 12,5–25 mg, Clortalidona 12,5–25 mg ou Indapamida SR 1,5 mg).
  - **Passo 2 (Terapia Dupla — preferencial inicial em dose fixa combinada):**
    - `BRA/IECA + BCC` (ex.: Olmesartana + Anlodipino `20/5` ou `40/5 mg`; Valsartana + Anlodipino `160/5 mg`; ou associação livre Losartana + Anlodipino)
    - `BRA/IECA + Tiazídico/Similar` (ex.: Losartana + Hidroclorotiazida `50/12,5 mg`; Olmesartana + HCTZ `20/12,5 mg`; Enalapril + HCTZ)
  - **Passo 3 (Terapia Tripla em doses otimizadas):**
    - `IECA/BRA + BCC + Tiazídico/Similar` (preferencialmente Clortalidona ou Indapamida SR; ou combinação tripla fixa Olmesartana + Anlodipino + HCTZ / Valsartana + Anlodipino + HCTZ / Perindopril + Indapamida + Anlodipino).
    - *Bloqueio duplo IECA + BRA é formalmente CONTRAINDICADO.*
  - **Passo 4 (Hipertensão Arterial Resistente — HAR, após excluir pseudorresistência/má adesão/secundária):**
    - **4ª droga de 1ª escolha:** **Espironolactona 25 a 50 mg/dia** (antagonista mineralocorticoide — evidência PATHWAY-2 / Diretriz 2025; monitorar K+ e TFG-e).
    - **Substituição por intolerância (ginecomastia/hipercalemia):** **Eplerenona 25–50 mg/dia** (ou amilorida).
  - **Passo 5 / HAS Refratária (encaminhar especialista):** Associar simpaticolítico central (**Clonidina 0,100 mg**), betabloqueador vasodilatador (**Carvedilol/Nebivolol/Bisoprolol** — ou precoce se IC/DAC/FA), vasodilatador direto (**Hidralazina**) ou alfabloqueador (**Doxazosina**).
- **Travas de Segurança:** Nunca associar IECA + BRA; dosar creatinina e potássio em 2–4 semanas após início/ajuste de IECA/BRA/Espironolactona; IECA/BRA contraindicados na gestação.

---

### 1.2 Infecção do Trato Urinário (ITU) — Cistite Aguda + Adendo Gestante (`itu-cistite`)
- **CID-10:** `N30.0` (Cistite) / `O23.4` (ITU na gravidez) | **Categoria:** Infectológica | **Diretriz:** **FEBRASGO / SBU / SBI / IDSA (2024)**.
- **Não Gestante (mantido):** Nitrofurantoína 100 mg 6/6h 5d OU Fosfomicina trometamol 3 g dose única.
- **Adendo Gestante (Bacteriúria Assintomática e Cistite Gestacional):**
  - **Obrigatório:** Colher **urocultura + TSA** antes de iniciar tratamento; **sempre tratar Bacteriúria Assintomática** (`>= 10^5 UFC/mL`) pelo risco de pielonefrite, parto prematuro e baixo peso.
  - **Esquemas seguros na gestação (Categoria B):**
    1. **Fosfomicina trometamol 3 g VO** dose única (excelente adesão; apenas para ITU baixa/BA).
    2. **Cefalexina 500 mg VO 6/6h por 7 dias** (segura em **todos os trimestres**, inclusive termo/trabalho de parto).
    3. **Nitrofurantoína 100 mg VO 6/6h por 5–7 dias** — **EVITAR a partir de 36–37 semanas / termo** (risco de anemia hemolítica neonatal / deficiência de G6PD).
    4. **Amoxicilina + Clavulanato 500/125 mg VO 8/8h por 7 dias** (alternativa guiada por TSA).
  - **Contraindicações absolutas na gestação:** Fluoroquinolonas (ciprofloxacino/levofloxacino/norfloxacino) em toda a gestação; Sulfametoxazol-Trimetoprima (evitar no 1º trimestre [antifolato] e 3º trimestre [kernicterus]).
  - **Seguimento obrigatório:** Urocultura de controle **7 a 14 dias após o término**; profilaxia supressiva (Nitrofurantoína 100 mg/noite ou Cefalexina 250–500 mg/noite) até o parto se `>= 2` episódios de ITU baixa ou após pielonefrite na gestação.
  - **Alarme:** Gestante com febre, calafrios ou dor lombar (pielonefrite) = **internação imediata** + ATB venoso (Ceftriaxona EV).

---

### 1.3 Diabetes Mellitus — Separação DM1, DM2 (SBD Expandido) e DM Gestacional (DMG)
1. **Diabetes Mellitus Tipo 2 (DM2) — Expandido (`dm2`):**
   - **CID-10:** `E11` | **Diretriz:** **SBD 2024/2025/2026** + **PCDT DM2 MS**.
   - **Estratificação obrigatória antes da prescrição:**
     - **Sem DCV/IC/DRC e HbA1c < 7,5%:** Metformina (500–2000 mg/dia; XR se intolerância GI).
     - **Sem DCV/IC/DRC e HbA1c >= 7,5%:** Terapia dupla inicial (Metformina + iSGLT2, AR GLP-1, iDPP-4, Pioglitazona ou Gliclazida MR).
     - **DCV aterosclerótica / Alto ou Muito Alto RCV:** Priorizar **iSGLT2** (Dapagliflozina 10 mg, Empagliflozina 10–25 mg) **e/ou AR GLP-1** (Semaglutida SC/VO, Liraglutida, Dulaglutida) independente da HbA1c basal.
     - **Insuficiência Cardíaca (IC) ou Doença Renal Crônica (DRC, TFG >= 20–25 mL/min):** **iSGLT2 obrigatório** como pilar modificador de doença.
     - **Obesidade / Sobrepeso (IMC >= 27–30):** Priorizar **AR GLP-1** (Semaglutida) ou **duplo agonista GIP/GLP-1** (**Tirzepatida 2,5 a 15 mg SC semanal**).
     - **HbA1c >= 9% com sintomas catabólicos ou falha oral:** Insulinoterapia basal (**NPH**, **Glargina U100/U300** ou **Degludeca**) associada ou basal-plus/basal-bolus.
   - **Opções selecionáveis no card (apenas 1ª base marcada por padrão):** Metformina XR, Dapagliflozina 10 mg, Empagliflozina 10 mg, Semaglutida SC, Tirzepatida SC, Gliclazida MR 30–60 mg, Sitagliptina/Linagliptina, Insulina NPH / Glargina U100.

2. **Diabetes Mellitus Tipo 1 (DM1) — Novo (`dm1`):**
   - **CID-10:** `E10` | **Categoria:** Endocrinológica | **Diretriz:** **SBD 2024/2025/2026** + **PCDT DM1 MS**.
   - **Pilar absoluto:** **Insulinoterapia intensiva (Basal-Bolus)** desde o diagnóstico — **nunca** substituir por hipoglicemiante oral isolado.
   - **Esquemas prescritíveis:**
     - **Análogos (padrão-ouro SBD / menor hipoglicemia):** Basal (**Insulina Glargina U100/U300** ou **Degludeca**) + Bolus prandial ultrarrápida (**Insulina Lispro** ou **Asparte** — contagem de carboidratos + fator de sensibilidade).
     - **SUS / Rede Básica (esquema humano):** **Insulina NPH** (2–3 doses/dia) + **Insulina Regular** (30 min antes das refeições).
     - **Resgate de hipoglicemia grave:** **Glucagon 1 mg** (SC/IM/nasal) para familiares treinados.
   - **Metas SBD:** HbA1c `< 7,0%` (individualizada); CGM/TIR (`70–180 mg/dL`) `> 70%`, TBR (`< 70 mg/dL`) `< 4%`. Rastreio de autoimunidades associadas (TSH/anti-TPO, doença celíaca) e cetoacidose.

3. **Diabetes Mellitus Gestacional (DMG) — Novo (`dm-gestacional`):**
   - **CID-10:** `O24.4` | **Categoria:** Obstétrica (ou Ginecológica e Obstétrica) | **Diretriz:** **SBD / FEBRASGO / OPAS / MS (2024/2025)**.
   - **Diagnóstico:** Glicemia jejum 1ª consulta `92–125 mg/dL` (se `>= 126` = DM prévio/overt diabetes) OU **TOTG 75 g (24–28 sem)** com >= 1 valor alterado: Jejum `>= 92`, 1h `>= 180`, 2h `>= 153 mg/dL`.
   - **Metas glicêmicas (automedição capilar 4–6x/dia):** Jejum `< 95 mg/dL`; 1h pós-prandial `< 140 mg/dL`; 2h pós-prandial `< 120 mg/dL`.
   - **1ª linha farmacológica (se falha após 1–2 sem de dieta + exercício):** **Insulinoterapia** — **Insulina NPH** (início habitual 0,3–0,5 UI/kg/dia fracionada) + **Insulina Regular** (ou análogos Lispro/Asparte/Detemir conforme disponibilidade).
   - **Alternativa SBD selecionada:** **Metformina** (500–2000 mg/dia) apenas em cenários específicos (inviabilidade/recusa de insulina ou necessidade de doses muito altas `> 2 UI/kg/dia`), ponderando passagem placentária e CI em restrição de crescimento fetal.
   - **Seguimento:** Ajustes quinzenais até 30ª sem e semanais após 30ª sem; **TOTG 75 g obrigatório 6–12 semanas pós-parto**.

---

## 2. Novas Patologias Solicitadas (30 Protocolos Novos)

| # | Protocolo (Ordem A–Z) | CID-10 | Categoria | Diretriz Oficial & Ano | 1ª Linha / Esquemas Principais | Alertas Clínicos / Sanitários Críticos |
|---|---|---|---|---|---|---|
| 1 | **Anemia Ferropriva (Deficiência de Ferro)** | `D50.9` | Hematológica | ABHH / OMS / SBP (2024) | **Adulto:** Sulfato ferroso 40 mg Fe elementar **em dias alternados** (ou 1x/dia) em jejum/com vit. C por 3–6 meses após normalizar Hb; alternativas: Ferripolimaltose / Ferro quelato; EV (Sacarato/Carboximaltose) se intolerância/má absorção. **Pediatria:** Sulfato ferroso gotas 3–5 mg Fe/kg/dia. | Investigar causa obrigatória (sangramento GI em homens/pós-menopausa, SUA, doença celíaca). Espaçar >= 4h de Levotiroxina e cálcio. |
| 2 | **Cancro Mole (Cancroide) e Cancro Duro (Úlceras Genitais)** | `A57` / `A51.0` | Infectológica | PCDT IST — MS (2022/2024) | **Cancro Mole (*H. ducreyi*):** Azitromicina 1000 mg VO dose única OU Ceftriaxona 250–500 mg IM dose única OU Ciprofloxacino 500 mg 12/12h 3d. **Cancro Duro (*T. pallidum*):** Penicilina G Benzatina 2.400.000 UI IM dose única. | Tratar sindromicamente ambos se sem diagnóstico laboratorial imediato. Ciprofloxacino **CI na gestação**. Ofertar testes HIV/Sífilis/HBV/HCV e tratar parcerias. |
| 3 | **Dermatite Atópica** | `L20.9` | Dermatológica | Consenso SBD (2023/2024) / ASBAI / PCDT MS | Pilar obrigatório: **Emoliente/Hidratante** sem fragrância >= 2x/dia. Crise leve-moderada: **Desonida 0,05%** ou **Hidrocortisona 1%** (face/dobras) / **Mometasona 0,1%** (tronco/membros); poupador de corticoide: **Tacrolimo 0,03%/0,1%** ou **Pimecrolimo 1%**; anti-histamínico se prurido. | Alerta para infecção secundária (*S. aureus*) e **Eczema Herpeticum** (urgência — Aciclovir). Evitar corticoide sistêmico de rotina. |
| 4 | **Dermatite de Contato (Irritativa e Alérgica)** | `L25.9` | Dermatológica | SBD-Derm / ASBAI (2024) | Afastamento do agente causal (Patch Test se DCA). Corticoide tópico por potência/local: **Hidrocortisona 1%** (face/dobras), **Mometasona 0,1%** ou **Betametasona 0,05%** (tronco/membros), **Clobetasol 0,05%** (mãos/pés — curto prazo) + Emoliente + Anti-histamínico (Bilastina/Loratadina/Hidroxizina). Prednisona oral curta se extensa. | Evitar corticoides de alta potência em face, pálpebras e áreas intertriginosas (risco de atrofia/glaucoma). |
| 5 | **Dermatite Alérgica / Urticária Aguda** | `L50.0` | Dermatológica | EAACI / ASBAI / SBD (2024) | **1ª linha:** Anti-histamínico H1 de 2ª geração (Bilastina 20 mg, Fexofenadina 180 mg, Desloratadina 5 mg ou Loratadina 10 mg; pode escalonar até 4x/dia se urticária refratária). Crise extensa/angioedema sem anafilaxia: Prednisona/Prednisolona 3–5 dias. **Pediatria:** Desloratadina xarope. | **Alerta Anafilaxia** (estridor, sibilos, hipotensão, síncope, sintomas GI associados): **Adrenalina IM imediata** (vasto lateral da coxa) + emergência! |
| 6 | **Dor Neuropática / Compressão Nervosa (Radiculopatia)** | `M54.1` / `G58.9` | Neurológica | PCDT Dor Crônica — MS / SBED / NeuPSIG | **1ª linha dor neuropática:** **Pregabalina** (75–150 mg 12/12h), **Gabapentina** (300–900 mg 8/8h), **Duloxetina** (30–60 mg/dia) ou **Amitriptilina/Nortriptilina** (25–75 mg/noite). **Neuralgia do trigêmeo:** Carbamazepina. **Radiculopatia aguda inflamatória:** curso curto de **Prednisona** + Dipirona/AINE. | **Lista C1 (2 vias)** para pregabalina, gabapentina, duloxetina, tricíclicos e carbamazepina. **Emergência:** Síndrome da Cauda Equina (anestesia em sela, retenção urinária, déficit motor progressivo). |
| 7 | **Dor Torácica / Síndrome Coronariana Aguda (SCA)** | `R07.4` / `I24.9` | Cardiovascular | Diretriz SBC Dor Torácica e SCA (2024/2025) | ECG 12 derivações **< 10 min** + Troponina ultrassensível + Escore **HEART**. Conduta inicial SCA: **AAS 200–300 mg mastigado**, **Clopidogrel 300–600 mg** (ou Ticagrelor 180 mg), **Dinitrato de Isossorbida 5 mg SL** (se sem CI), **Atorvastatina 80 mg** (ou Rosuvastatina 40 mg), **Enoxaparina SC** (1 mg/kg 12/12h) e Morfina apenas se dor refratária. O2 só se SpO2 < 90%. | **CI Nitrato:** PAS < 90 mmHg, IAM de VD, uso de inibidor PDE-5 (sildenafila/tadalafila) nas últimas 24–48h. Descartar 5 causas letais: SCA, Dissecção Aórtica, TEP, Pneumotórax Hipertensivo, Tamponamento. |
| 8 | **Enxaqueca (Migrânea) — Crise, Profilaxia e Aura** | `G43.1` / `G43.9` | Neurológica | SBCe / IHS (2024) | **Crise leve-mod:** Naproxeno 500–550 mg, Ibuprofeno 400–600 mg ou Dipirona 1000 mg + Metoclopramida/Domperidona. **Crise mod-grave:** **Sumatriptana 50–100 mg** (ou Naratriptana 2,5 mg / Rizatriptana 10 mg / Sumatriptana + Naproxeno). **Profilaxia (>= 4 dias/mês):** Propranolol 40–160 mg/d, Topiramato 50–100 mg/d, Amitriptilina 25–50 mg/noite, Divalproato 500–1000 mg/d, Candesartana 16 mg/d, Venlafaxina ou Flunarizina. | **ENXAQUECA COM AURA: CONTRAINDICAÇÃO ABSOLUTA** de anticoncepcionais combinados com estrogênio (risco de AVC — OMS Cat. 4; usar progestagênio isolado/DIU). **Valproato/Topiramato:** teratogênicos. Evitar uso de triptana/analgésico >= 10–15 dias/mês (cefaleia por abuso). |
| 9 | **Epilepsia** | `G40.9` | Neurológica | PCDT Epilepsia — MS / LBE / ILAE (2024) | **Crises Focais:** Carbamazepina (200–1200 mg/d), Lamotrigina (titulação lenta!), Levetiracetam (500–1500 mg 12/12h) ou Oxcarbazepina. **Generalizadas:** Valproato/Divalproato (em homens/sem potencial gestacional), Lamotrigina, Levetiracetam ou Topiramato. **Ausência:** Etossuximida. **Urgência/Resgate:** Diazepam/Midazolam. **Adjuvante mulher idade fértil:** Ácido fólico 5 mg/dia. | **Valproato CONTRAINDICADO/EVITAR em mulheres em idade fértil** (alto risco de teratogenicidade e comprometimento neurocognitivo fetal). Todos anticonvulsivantes = **Lista C1** (Clobazam/Midazolam/Diazepam = **Lista B1**). Nunca suspender abruptamente. |
| 10 | **Hanseníase (PQT-U e Reações Hansênicas)** | `A30.9` | Infectológica | PCDT Hanseníase — MS (2022/2024) | **PQT-U (Rifampicina + Dapsona + Clofazimina)** para todos os casos: **PB (<= 5 lesões):** 6 cartelas (até 9 meses); **MB (> 5 lesões):** 12 cartelas (até 18 meses). **Reação Tipo 1 (Reversa):** Prednisona 1 mg/kg/dia com desmame lento. **Reação Tipo 2 (ENH):** **Talidomida 100–400 mg/dia** (ou Prednisona/Pentoxifilina em mulheres em idade fértil). | **Talidomida = Lista C3 (Notificação C3 + Termo obrigatório; teratogenicidade gravíssima — PROIBIDA em gestantes)**. Notificação compulsória SINAN, avaliação neurológica simplificada e exame de contatos + BCG. |
| 11 | **Herpes (Herpes Simples Genital/Labial e Herpes-Zóster)** | `A60.0` / `B02.9` | Infectológica | PCDT IST — MS / SBD (2024) | **Herpes Genital 1º episódio:** Aciclovir 400 mg 8/8h (ou 200 mg 5x/d) 7–10d ou Valaciclovir 1000 mg 12/12h 7–10d. **Recorrência:** Aciclovir 400 mg 8/8h 5d ou Valaciclovir 500 mg 12/12h 3–5d. **Supressão (>= 6/ano ou gestante >= 36 sem):** Aciclovir 400 mg 12/12h. **Herpes-Zóster (< 72h):** Aciclovir 800 mg 5x/d 7d ou Valaciclovir 1000 mg 8/8h 7d + analgesia/pregabalina se dor neuropática. | **Zóster Oftálmico (sinal de Hutchinson / ponta nasal):** urgência oftalmológica imediata! Lesão herpética genital ativa no trabalho de parto = indicação de cesariana. |
| 12 | **Hipotireoidismo** | `E03.9` | Endocrinológica | SBEM / ATA (2024) | **1ª linha:** **Levotiroxina sódica** `1,6 mcg/kg/dia` em adultos saudáveis (iniciar **25–50 mcg/dia** em idosos > 60 anos ou coronariopatas e titular a cada 6–8 sem). Tomar em jejum 30–60 min antes do café (ou à noite 3–4h após jantar), longe >= 4h de ferro, cálcio e IBP. | **Gestação:** aumentar dose em **25–30%** assim que confirmar gravidez e dosar TSH a cada 4 semanas. Subclínico: tratar se TSH `>= 10 mUI/L`, gestação/desejo gestacional ou anti-TPO+ sintomático. |
| 13 | **HIV / SIDA (Infecção pelo HIV e Aids)** | `B24` | Infectológica | PCDT HIV Adultos — MS (2023/2024) | **1ª linha inicial (Tratar Todos):** **Tenofovir (TDF) 300 mg + Lamivudina (3TC) 300 mg** (1 comp/dia) + **Dolutegravir (DTG) 50 mg** (1 comp/dia). **Terapia Dupla (otimização conforme critérios PCDT):** **3TC 300 mg + DTG 50 mg DFC**. **Profilaxia Oportunistas:** SMX-TMP 800/160 mg se CD4 < 200 (PJP) ou < 100 (Toxoplasmose). | **Lista C4 (Portaria 344/98)** — dispensação via formulário próprio do Programa IST/Aids (**SICLOM/UDM**). Excluir TB ativa antes da TARV; rastreio sífilis/HBV/HCV; notificação compulsória SINAN. |
| 14 | **Hordéolo (Terçol) e Calázio** | `H00.0` | Oftalmológica | CBO / AAO (2024) | **1ª linha:** **Compressas mornas úmidas** 10–15 min 3–4x/dia + higiene palpebral com xampu neutro diluído. Se blefarite/drenagem purulenta: **Tobramicina 0,3% + Dexametasona 0,1% pomada oftálmica** (ou Ciprofloxacino oftálmico). Se evolução para celulite pré-septal: Cefalexina ou Amox-Clav ou Doxiciclina VO. | **NUNCA espremer ou furar a lesão.** Sinais de **Celulite Orbitária** (proptose, dor à movimentação ocular, diplopia, queda de acuidade visual) = **emergência hospitalar + ATB venoso**. |
| 15 | **Incontinência Urinária (Esforço, Urgência e Mista)** | `N39.3` / `N39.4` | Ginecológica e Obstétrica | FEBRASGO / SBU / ICS (2024) | **1ª linha conservadora (todas):** Fisioterapia pélvica (TMAP), treino vesical, controle ponderal/cafeína, **Estriol/Promestrieno tópico** na pós-menopausa. **Urgência / Bexiga Hiperativa:** **Mirabegrona 50 mg/dia** (preferível em idosos/risco cognitivo), **Solifenacina 5–10 mg/dia** ou **Oxibutinina 5 mg** (cuidado em idosos — carga anticolinérgica/delirium!). | Descartar ITU e resíduo pós-miccional elevado antes de antimuscarínicos. **CI antimuscarínicos:** glaucoma de ângulo fechado não tratado e retenção urinária. IUE refratária -> uroginecologia/urologia (sling). |
| 16 | **Leishmaniose (Tegumentar — LTA e Visceral — LV)** | `B55.1` / `B55.0` | Infectológica | Manuais LTA e LV — MS (2022/2024) | **LTA (lesão única <= 3 cm fora de face/articulações):** **Antimoniato de Meglumina (Glucantime)** intralesional OU **Miltefosina VO** (incorporada no SUS: 50 mg 2–3x/dia por 28d conforme peso). **LTA mucosa/difusa, gestantes, > 50 anos, cardiopatas/nefropatas ou LV:** **Anfotericina B Lipossomal EV** (1ª escolha prioritária). | **Miltefosina é TERATOGÊNICA** (teste de gravidez + contracepção obrigatória durante e 4 meses após!). Antimoniato: monitorar **ECG/intervalo QTc**, amilase/lipase, renal e hepática. Notificação compulsória SINAN. |
| 17 | **Menopausa e Síndrome Climatérica** | `N95.1` | Ginecológica e Obstétrica | FEBRASGO / SOBRAC / EMAS (2024) | **Terapia Hormonal (THM — janela < 60 anos ou < 10 anos menopausa):** **Estradiol transdérmico gel 0,06%** (ou adesivo/oral 1–2 mg) + **Progesterona micronizada 100–200 mg/noite** (obrigatória se útero intacto!). **SGM isolada:** **Estriol creme 1 mg/g** ou **Promestrieno 10 mg/g** vaginal. **Não hormonal (se CI à THM):** Venlafaxina, Desvenlafaxina, Escitalopram, Paroxetina, Gabapentina ou Fezolinetanto. | **CI absolutas THM:** câncer de mama/endométrio prévio ou atual, sangramento vaginal inexplicado, TEV/TEP prévio, doença hepática ativa, DAC/AVC prévio. Preferir **via transdérmica** em obesidade, HAS, hipertrigliceridemia ou risco trombótico. |
| 18 | **Miopatia Inflamatória Idiopática (DM / PM / MNI)** | `M33.9` | Reumatológica | SBR / ACR-EULAR (2024) | **1ª linha indução:** **Prednisona 0,5–1 mg/kg/dia** (máx 60–80 mg/d; em gravidade/disfagia/DIP: pulsoterapia **Metilprednisolona EV**) + **poupador de corticoide precoce:** **Metotrexato 15–25 mg/semana** (+ Ácido Fólico 5 mg/sem) OU **Azatioprina 2–3 mg/kg/dia** (ou Micofenolato se doença pulmonar intersticial). Suplementação Cálcio + Vit D3 e profilaxia PJP (SMX-TMP) se corticoide alta dose prolongado. | **Rastreio obrigatório de neoplasia oculta** (especialmente na Dermatomiosite em adultos!). **Metotrexato = teratogênico** e hepatotóxico (monitorar hemograma e transaminases). Sinais de alarme: disfagia (risco de broncoaspiração), fraqueza respiratória e doença pulmonar intersticial rapidamente progressiva. |
| 19 | **Otite Média Aguda (OMA)** | `H66.9` | Respiratória (ORL) | SBP / ABORL-CCF / AAP (2024) | **Analgesia sistemática:** Dipirona / Ibuprofeno / Paracetamol. **ATB 1ª linha (imediato se < 6 meses, < 2 anos bilateral, otorreia, febre >= 39 °C ou dor grave):** **Amoxicilina dose alta** — Pediatria `80–90 mg/kg/dia` (amoxicilina-250-altas-doses / 400-bd-altas-doses) por 10 dias (< 2 anos/grave) ou 5–7d (> 2 anos leve); Adulto 500–875 mg 8/8h ou 12/12h. **Falha 48–72h ou ATB < 30d:** **Amoxicilina + Clavulanato**. | Diagnóstico exige **abaulamento timpânico** (hiperemia isolada não indica ATB). Sinais de alarme: mastoidite (edema/hiperemia retroauricular, deslocamento anterior do pavilhão), meningismo ou paralisia facial = emergência hospitalar. |
| 20 | **PEP (Profilaxia Pós-Exposição ao HIV e ISTs)** | `Z20.6` | Infectológica | PCDT PEP — MS (2024/2025) | **Urgência (< 72h, ideal < 2h):** **TDF 300 mg + 3TC 300 mg** (1 comp/dia) + **Dolutegravir (DTG) 50 mg** (1 comp/dia) por **28 dias consecutivos**. Incluir profilaxia de ISTs bacterianas (Ceftriaxona + Azitromicina + Metronidazol) e contracepção de emergência (Levonorgestrel 1,5 mg) em violência sexual + vacina/IG Hepatite B conforme status vacinal. | **Não iniciar PEP após 72h** da exposição. Realizar teste rápido HIV (D0) — se positivo, iniciar TARV contínua. **Lista C4 / SICLOM**. Seguimento sorológico em 30 e 90 dias. |
| 21 | **Pré-Eclâmpsia (Prevenção, Manutenção e Gravidade)** | `O14.9` | Obstétrica | FEBRASGO / RBEHG (2023/2024) / MS | **Prevenção (alto risco, iniciar 12–16 sem até 36 sem):** **AAS 100–150 mg/noite** (+ Carbonato de Cálcio 1000–1500 mg/d conforme protocolo MS em baixa ingesta). **Manutenção PA:** **Metildopa 250–500 mg 8/8h–12/12h**, **Nifedipino retard/OROS 20–60 mg/d** ou **Pindolol**. **Crise hipertensiva (>= 160/110):** **Nifedipino 10 mg VO** (NUNCA sublingual/mastigado!) ou **Hidralazina EV**. **Gravidade/Eclâmpsia:** **Sulfato de Magnésio** (Zuspan/Pritchard) + antídoto Gluconato de Cálcio 10%. | **IECA e BRA são ABSOLUTAMENTE CONTRAINDICADOS na gestação.** Sinais de gravidade (cefaleia, escotomas, epigastralgia, PA >= 160/110, plaquetas < 100.000, HELLP) = **Sulfato de Magnésio imediato + transferência obstétrica terciária**. |
| 22 | **PrEP (Profilaxia Pré-Exposição ao HIV)** | `Z29.8` | Infectológica | PCDT PrEP — MS (2022/2024/2025) | **TDF 300 mg + Entricitabina (FTC) 200 mg**: **PrEP Diária** (1 comp/dia contínuo — todos os públicos elegíveis; proteção em 7d anal / 20d vaginal) OU **PrEP Sob Demanda (2+1+1)** (2 comp 2–24h antes + 1 comp 24h após + 1 comp 48h após — restrita a homens cis / pessoas designadas sexo masculino ao nascer **sem** uso de estradiol e **sem** Hepatite B crônica). | **Obrigatório descartar HIV agudo e realizar teste rápido HIV negativo** antes de prescrever! Checar TFG-e >= 60 mL/min, HBsAg, anti-HCV e sífilis. **Lista C4 / SICLOM**. |
| 23 | **Psoríase** | `L40.0` | Dermatológica | Consenso SBD (2024) / PCDT Psoríase MS | **Leve-moderada localizada:** Emoliente com **Ureia 10%** + **Clobetasol 0,05%** (placas espessas/couro cabeludo — curto prazo), **Mometasona 0,1%** ou **Calcipotriol + Betametasona gel/pomada**. **Moderada-grave (PASI/BSA/DLQI > 10 ou áreas especiais):** Fototerapia NB-UVB, **Metotrexato 15–25 mg/sem** (+ Ácido Fólico), **Acitretina 25–50 mg/d** (palmoplantar/pustulosa), **Ciclosporina** (resgate) ou imunobiológicos (anti-IL17/IL23/IL12-23 via CEAF/LME). | **NUNCA usar corticoide sistêmico** na psoríase em placas (risco de rebote grave / psoríase pustulosa generalizada). **Acitretina = Lista C2** (teratogenicidade por até **3 anos** após suspensão!). Rastrear artrite psoriásica e síndrome metabólica. |
| 24 | **Rubéola** | `B06.9` | Infectológica | Guia de Vigilância em Saúde — MS (2024) | **Suporte estritamente sintomático:** **Paracetamol** ou **Dipirona** (adulto e pediátrico) + hidratação oral + repouso. Evitar AAS em crianças (Síndrome de Reye). | **NOTIFICAÇÃO COMPULSÓRIA IMEDIATA (em até 24h)** — plano de eliminação! Isolamento por gotículas até 7 dias após início do exantema. **Gestante exposta ou suspeita:** urgência diagnóstica (IgM/IgG + avidez + RT-PCR) e encaminhamento imediato para pré-natal de alto risco (risco de Síndrome da Rubéola Congênita). Vacina Tríplice Viral é **CI na gestação**. |
| 25 | **Sífilis (Adquirida e em Gestantes)** | `A53.9` / `O98.1` | Infectológica | PCDT IST — MS (2022/2024) | **1ª linha absoluta:** **Penicilina G Benzatina IM** — **Recente (< 1 ano):** `2.400.000 UI` IM dose única (1.200.000 UI em cada glúteo); **Tardia (> 1 ano ou duração ignorada):** `2.400.000 UI` IM 1x/semana por 3 semanas (total `7.200.000 UI`; intervalo máximo entre doses: 7–9 dias, estrito na gestante). **Alternativa não gestante alérgica:** Doxiciclina 100 mg 12/12h por 15d (recente) ou 30d (tardia). | **Em gestante, APENAS Penicilina G Benzatina trata o feto** (alergia comprovada = dessensibilização obrigatória!). Notificação compulsória SINAN, tratar parcerias sexuais e acompanhar VDRL trimestral (mensal na gestante). Orientar sobre reação de Jarisch-Herxheimer. |
| 26 | **Síndrome dos Ovários Policísticos (SOP)** | `E28.2` | Ginecológica e Obstétrica | Diretriz Internacional SOP (2023) / FEBRASGO (2024) | Pilar obrigatório: **MEV (perda de 5–10% peso se sobrepeso)**. **Sem desejo gestacional:** ACO combinado (**Etinilestradiol 30 mcg + Drospirenona 3 mg**, **EE + Levonorgestrel** ou **EE + Ciproterona** se hiperandrogenismo intenso). **Resistência insulínica / IMC elevado:** **Metformina 500–2000 mg/dia**. **Hirsutismo refratário:** **Espironolactona 50–100 mg/dia** (sempre associada a contracepção!). **Indução de ovulação:** **Letrozol 2,5–5 mg/dia** (1ª linha atual). | Checar critérios de elegibilidade OMS antes de ACO com estrogênio (CI em enxaqueca com aura, TEV prévio, tabagismo >= 35 anos, HAS descontrolada). Rastrear DM2, dislipidemia e depressão/ansiedade. |
| 27 | **Tinha (Dermatofitoses — Corporis, Cruris, Pedis, Capitis e Unguium)** | `B35.9` | Dermatológica | SBD-Derm / MS (2024) | **Corporis / Cruris / Pedis localizada:** **Terbinafina creme 1%** (1–2x/d por 1–2 sem) OU **Cetoconazol creme 2% / Miconazol creme 2% / Clotrimazol 1%** (2x/d por 2–4 sem). **Capitis / Unguium / Extensa:** Terapia sistêmica obrigatória — **Terbinafina 250 mg/dia** (6 sem mãos / 12 sem pés) OU **Itraconazol 200 mg/d** OU **Fluconazol 150 mg/sem**; **Pediatria (Tinea capitis):** **Griseofulvina** ou Terbinafina ajustada por peso. | **NUNCA prescrever creme combinado antifúngico + corticoide** na dermatofitose (causa *tinea incognito* e falha terapêutica!). Solicitar TGO/TGP basal antes de Terbinafina/Itraconazol sistêmico prolongado. |
| 28 | **Tuberculose Pulmonar (Esquema Básico RHZE)** | `A15.0` | Infectológica | Manual Controle TB — MS (2019/2024) | **Adultos e >= 10 anos (Esquema Básico):** **Fase Intensiva (2 meses):** **RHZE DFC** (150/75/400/275 mg) em jejum (2 comp: 20–35 kg; 3 comp: 36–50 kg; 4 comp: 51–70 kg; 5 comp: > 70 kg). **Fase Manutenção (4 meses):** **RH DFC** (150/75 mg ou 300/150 mg). **Adjuvante (gestante, HIV, etilista, desnutrido, DRC):** **Piridoxina (Vitamina B6) 50 mg/dia**. | Solicitar **TRM-TB (GeneXpert)**, cultura, RX tórax e **testagem HIV obrigatória**. Notificação compulsória SINAN, TDO (Tratamento Diretamente Observado), investigação de contatos e ILTB. Monitorar hepatotoxicidade (icterícia, vômitos, TGO/TGP > 3x LSN com sintomas ou > 5x sem sintomas = suspender!). |
| 29 | **Vaginites e Vaginoses (Vaginose Bacteriana e Tricomoníase)** | `N76.0` / `A59.0` | Ginecológica e Obstétrica | PCDT IST — MS (2022/2024) / FEBRASGO | **Vaginose Bacteriana (Critérios de Amsel):** **Metronidazol 500 mg VO 12/12h por 7 dias** (ou 250 mg 2 comp 12/12h 7d) OU **Metronidazol gel vaginal 100 mg/g** 1 aplicador/noite 5d; 2ª linha: **Clindamicina 300 mg VO 12/12h 7d** ou creme vaginal 2% 7d. **Tricomoníase:** **Metronidazol 2000 mg VO dose única** OU **500 mg VO 12/12h por 7 dias** + **tratar parcerias sexuais**! *(Referência cruzada para Candidíase Vulvovaginal já cadastrada).* | Orientar abstenção de álcool durante e até 24–48h após Metronidazol (efeito dissulfiram). Na Tricomoníase, tratar parceria sexual obrigatoriamente e abstinência até conclusão. Na VB, não há indicação de tratar parceria masculina de rotina. Seguro em gestantes sintomáticas. |

*(Observação: Somando **DM1** e **DM Gestacional** da Seção 1.3 + os **29 protocolos acima** = **31 protocolos novos** + **3 protocolos expandidos [HAS, ITU, DM2]** + **9 protocolos existentes mantidos** = **43 protocolos clínicos** no catálogo principal antes das sugestões extras!)*

---

## 3. Auditoria do Catálogo de Medicamentos (`src/data/medications/` + `pediatricMeds.ts` + Motor Sanitário)

### 3.1 Medicamentos FALTANTES no Catálogo Atual (`UNIFIED_MEDICATIONS`)

A auditoria automatizada sobre todos os 11 arquivos de `src/data/medications/` identificou **~85 apresentações clínicas faltantes** necessárias para cobrir os protocolos acima (e eventuais extras recorrentes), organizadas em módulos limpos:

1. **Cardiologia / SCA / HAS 4 Drogas (`cardioAndMetabolicMeds.ts` + `cardioBetablockersLipidsAndAntithrombotics.ts`):**
   - `Dinitrato de Isossorbida 5 mg` sublingual (Isordil SL)
   - `Mononitrato de Isossorbida 20 mg / 40 mg` comprimido
   - `Nitroglicerina 5 mg/mL` ampola EV (Tridil — hospitalar/urgência)
   - `Ticagrelor 90 mg` comprimido (Brilinta)
   - `Prasugrel 10 mg` comprimido (Effient)
   - `Enoxaparina Sódica 40 mg / 60 mg / 80 mg` seringa preenchida SC (Clexane)
   - `Heparina Não Fracionada (HNF) 5.000 UI/mL` frasco-ampola
   - `Eplerenona 25 mg / 50 mg` comprimido (alternativa à Espironolactona — HAS 2025)
   - `Pindolol 5 mg / 10 mg` comprimido (HAS na gestação)
   - Combinações triplas fixas HAS: `Olmesartana + Anlodipino + Hidroclorotiazida (20/5/12,5 e 40/10/25 mg)` e `Valsartana + Anlodipino + Hidroclorotiazida (160/5/12,5 e 160/10/25 mg)`

2. **Hematologia & Endocrinologia (`diabetesAndIncretinsMeds.ts` + `thyroidAndVitaminsMeds.ts` + `respiratoryGastroAndCnsMeds.ts`):**
   - `Ferripolimaltose (Hidróxido de Ferro III Polimaltosado) 100 mg` comprimido e `gotas 50 mg/mL` (Noripurum)
   - `Ferro Quelato (Bisglicinato Ferroso) 30 mg Fe elementar` comprimido (Neutrofer)
   - `Sacarato de Hidróxido Férrico 100 mg/5 mL` ampola EV (Noripurum EV)
   - `Carboximaltose Férrica 500 mg/10 mL` frasco-ampola EV (Ferinject)
   - `Glucagon 1 mg` pó liofilizado injetável SC/IM (emergência hipoglicemia DM1)
   - `Insulina Asparte 100 UI/mL` caneta preenchida (NovoRapid) — separar da Lispro para prescrição exata
   - `Carbonato de Cálcio 500 mg` comprimido isolado (sem Vit D3, para protocolo MS pré-eclâmpsia)
   - `Piridoxina (Vitamina B6) 50 mg` comprimido isolado (adjuvante Isoniazida/Tuberculose)

3. **Ginecologia, Obstetrícia & Uroginecologia (Novo arquivo recomendado: `src/data/medications/gynecologyObstetricsAndUrologyMeds.ts`):**
   - Anticoncepcionais / SOP: `Etinilestradiol 30 mcg + Drospirenona 3 mg` (Yasmin), `Etinilestradiol 35 mcg + Acetato de Ciproterona 2 mg` (Diane 35 / Selene), `Etinilestradiol 30 mcg + Levonorgestrel 150 mcg` (Ciclo 21 / Microvlar), `Desogestrel 75 mcg` (Cerazette — seguro na enxaqueca com aura!), `Levonorgestrel 1,5 mg` (contracepção de emergência / PEP violência sexual), `Letrozol 2,5 mg` (indução de ovulação SOP).
   - Menopausa / THM: `Estradiol gel transdérmico 0,06%` (Oestrogel), `Estradiol adesivo transdérmico 50 mcg/24h` (Estradot), `Estradiol 1 mg / 2 mg` comprimido VO, `Progesterona Micronizada 100 mg / 200 mg` cápsula mole (Utrogestan), `Estriol creme vaginal 1 mg/g` (Ovestrion), `Promestrieno creme vaginal 10 mg/g` (Colpotrofine), `Fezolinetanto 45 mg` (Veoza).
   - Obstetrícia / Pré-Eclâmpsia: `Sulfato de Magnésio 50% (5 g/10 mL)` ampola EV/IM, `Gluconato de Cálcio 10% (1 g/10 mL)` ampola EV, `Nifedipino 10 mg` cápsula/comprimido liberação imediata (crise hipertensiva gestacional VO).
   - Vaginites / Vaginoses: `Metronidazol 250 mg` comprimido VO, `Metronidazol 500 mg` comprimido VO, `Metronidazol gel vaginal 100 mg/g (0,75%)`, `Clindamicina creme vaginal 2%`, `Nitrato de Miconazol creme vaginal 2%`, `Nistatina creme vaginal 100.000 UI/4 g`, `Clotrimazol creme vaginal 1%`.
   - Incontinência Urinária / Bexiga Hiperativa: `Mirabegrona 50 mg` comprimido LP (Myrbetric), `Succinato de Solifenacina 5 mg / 10 mg` comprimido (Vesicare), `Cloridrato de Oxibutinina 5 mg` comprimido / `10 mg XL` (Retemic), `Tolterodina 4 mg` cápsula LP (Detrusitol).

4. **Dermatologia & Antifúngicos + Pomada Oftálmica (Novo arquivo recomendado: `src/data/medications/dermatologyAndImmunosuppressantsMeds.ts`):**
   - Corticoides tópicos: `Acetato de Hidrocortisona creme 1%`, `Desonida creme/loção 0,05%`, `Furoato de Mometasona creme 0,1%`, `Valerato/Dipropionato de Betametasona creme 0,05%`, `Propionato de Clobetasol creme/loção capilar 0,05%`.
   - Imunomoduladores tópicos & Psoríase tópica: `Tacrolimo pomada 0,03% / 0,1%` (Tarfic/Protopic), `Pimecrolimo creme 1%` (Elidel), `Calcipotriol 50 mcg/g + Betametasona 0,5 mg/g gel/pomada` (Daivobet), `Creme Hidratante com Ureia 10%` / `Emoliente reparador de barreira`.
   - Antifúngicos tópicos e sistêmicos: `Cloridrato de Terbinafina creme 1%`, `Cloridrato de Terbinafina 250 mg` comprimido VO, `Cetoconazol creme 2%` e `xampu 2%`, `Nitrato de Miconazol creme dermatológico 2%`, `Itraconazol 100 mg` cápsula VO, `Griseofulvina 500 mg` comprimido VO, `Ciclopirox olamina esmalte 8%`.
   - Imunossupressores & Sistêmicos (Miopatia Inflamatória / Psoríase): `Metotrexato 2,5 mg` comprimido, `Azatioprina 50 mg` comprimido, `Micofenolato de Mofetila 500 mg` comprimido, `Metilprednisolona 500 mg / 1000 mg` pó injetável EV (pulsoterapia), `Ciclosporina 50 mg / 100 mg` cápsula, `Acitretina 10 mg / 25 mg` cápsula (**Lista C2!**).
   - Oftalmologia (Hordéolo): `Tobramicina 0,3% + Dexametasona 0,1% pomada oftálmica` (Tobradex Pomada).

5. **Infectologia — Programas MS (TB, HIV/PrEP/PEP, Hanseníase, Leishmaniose, Herpes) (Novo arquivo recomendado: `src/data/medications/infectiousProgramsMeds.ts` ou expansão de `antimicrobialsAndAntiparasitics.ts`):**
   - **Tuberculose:** `RHZE DFC (Rifampicina 150 + Isoniazida 75 + Pirazinamida 400 + Etambutol 275 mg)`, `RH DFC (Rifampicina 150 + Isoniazida 75 mg e 300 + 150 mg)`, `Isoniazida 300 mg` (ILTB), `Rifapentina 150 mg` (3HP ILTB).
   - **HIV / PrEP / PEP (Lista C4 / SICLOM):** `Tenofovir (TDF) 300 mg + Lamivudina (3TC) 300 mg` comprimido, `Dolutegravir (DTG) 50 mg` comprimido, `Lamivudina (3TC) 300 mg + Dolutegravir (DTG) 50 mg` DFC, `Tenofovir (TDF) 300 mg + Entricitabina (FTC) 200 mg` comprimido (PrEP).
   - **Hanseníase:** `PQT-U Adulto (Rifampicina 600 mg + Clofazimina 300/50 mg + Dapsona 100 mg)`, `PQT-U Infantil`, `Talidomida 100 mg` comprimido (**Lista C3!**), `Pentoxifilina 400 mg` comprimido.
   - **Leishmaniose:** `Miltefosina 50 mg` / `10 mg` cápsula VO, `Antimoniato de Meglumina 300 mg/mL (81 mg Sb+5/mL)` ampola 5 mL (Glucantime), `Anfotericina B Lipossomal 50 mg` frasco-ampola EV.
   - **Herpes:** `Aciclovir 800 mg` comprimido (Herpes-Zóster), `Valaciclovir 500 mg` e `1000 mg` comprimido (Valtrex).
   - **Sífilis / Cancro Mole:** `Penicilina G Benzatina 2.400.000 UI` (ou referência clara a 2 frascos de 1.200.000 UI já existentes) e `Ceftriaxona 500 mg` IM.

6. **Neurologia (`cnsMoodStabilizersAndAnticonvulsantsMeds.ts` + `cnsAntipsychoticsSedativesAndOphthalmicMeds.ts`):**
   - `Flunarizina 10 mg` comprimido (profilaxia enxaqueca)
   - `Etossuximida 250 mg` cápsula / `50 mg/mL` xarope (crises de ausência — **Lista C1!**)
   - `Lacosamida 50 mg / 100 mg` comprimido (**Lista C1!**)
   - `Clobazam 10 mg / 20 mg` comprimido (**Lista B1 — Notificação B!**)
   - `Midazolam 15 mg/3 mL` ampola / solução bucal resgate (**Lista B1 — Notificação B!**)

7. **Calculadora Pediátrica (`src/data/pediatricMeds.ts`):**
   - Confirmar/vincular `sulfato-ferroso-tratamento` (já existe em `pediatricHospitalAndProtocols.ts`, checar se exportado em `PEDIATRIC_MEDICATIONS` para o protocolo de Anemia Ferropriva pediátrica!), `amoxicilina-250-altas-doses` e `amoxi-clav-400-altas-doses` (já existem para OMA!), `desloratadina-xarope` (já existe para Urticária/Dermatite!).

### 3.2 Atualizações Obrigatórias no Motor Sanitário (Portaria 344/98 & RDC 471/2021)
- **`src/utils/isSpecialControlOrAntibiotic.ts`:**
  - Adicionar em `ANTIMICROBIANOS` (RDC 471/2021): `"dapsona"`, `"clofazimina"`, `"rifapentina"`.
  - Adicionar em `CONTROLADOS` (Portaria 344/98):
    - Lista C1: `"etossuximida"`, `"lacosamida"`.
    - Lista C4 (Antirretrovirais): `"tenofovir"`, `"lamivudina"`, `"entricitabina"`, `"dolutegravir"`, `"darunavir"`, `"ritonavir"`, `"efavirenz"`.
- **`src/utils/notificacaoDeReceita.ts`:**
  - Adicionar suporte à **Lista C4** (`lista: "C4"`, documento: `"Formulário de Solicitação de Medicamentos ARV (SICLOM) / Receita de Controle Especial C4"`, aviso específico de dispensação em UDM/SUS).
  - Confirmar cobertura já existente para `acitretina` (C2), `talidomida` (C3), `clobazam` e `midazolam` (B1).

---

## 4. Sugestões de Doenças Recorrentes Faltantes (Para Sua Aprovação)

Caso deseje cobrir as queixas mais prevalentes da Atenção Primária, Pronto-Atendimento e Ambulatório no Brasil que ainda não constam nem nos 12 protocolos atuais nem na sua lista acima, sugerimos avaliar a inclusão destes **14 protocolos complementares**:

| # | Patologia Recorrente Sugerida | CID-10 | Categoria | Justificativa Clínica / Reuso de Catálogo |
|---|---|---|---|---|
| 1 | **Rinossinusite Bacteriana Aguda (RSBA)** | `J01.9` | Respiratória | Top 5 queixas respiratórias em APS/UPA (Amoxicilina / Amox-Clav + corticoide nasal + lavagem nasal). |
| 2 | **Rinite Alérgica** | `J30.4` | Respiratória | Altíssima prevalência adulto/pediatria (Budesonida/Mometasona nasal + Bilastina/Desloratadina — todos já no catálogo). |
| 3 | **DRGE e Dispepsia Funcional (+ *H. pylori*)** | `K21.9` | Gastrointestinal | Motivo nº 1 de prescrição de IBPs/Vonoprazana (já existem 14 IBPs no catálogo!). |
| 4 | **Dislipidemia e Prevenção Cardiovascular** | `E78.5` | Cardiovascular | Acompanha quase todo paciente com HAS e DM2 (Atorvastatina, Rosuvastatina, Ezetimiba — já no catálogo; Diretriz SBC). |
| 5 | **DPOC — Manutenção e Exacerbação Aguda** | `J44.1` | Respiratória | GOLD 2024/2025 (Broncodilatadores + Prednisona 5d + ATB se critérios de Anthonisen). |
| 6 | **Celulite, Erisipela e Impetigo (Infecções de Pele)** | `L03.9` | Infectológica | Super comum em UPA/APS (Cefalexina, Amox-Clav, Clindamicina, Mupirocina). |
| 7 | **Escabiose (Sarna) e Pediculose** | `B86` | Dermatológica | Altíssima recorrência em UBS e pediatria (Permetrina 5% loção + Ivermectina VO). |
| 8 | **Conjuntivite Aguda (Viral, Bacteriana e Alérgica)** | `H10.9` | Oftalmológica | Queixa diária em PA; já temos colírios lubrificantes, antialérgicos (Olopatadina/Cetotifeno) e ATB (Tobramicina/Moxifloxacino) no catálogo! |
| 9 | **Corrimento Uretral / Cervicite (Clamídia e Gonorreia)** | `A56.0` | Infectológica | Fecha o ciclo completo do **PCDT IST MS** (Ceftriaxona 500 mg IM + Azitromicina 1000 mg VO). |
| 10 | **Parasitoses Intestinais (Verminoses / Giardíase)** | `B82.9` | Gastrointestinal | Muito frequente na APS/pediatria (Albendazol, Metronidazol, Nitazoxanida — já no catálogo). |
| 11 | **Insuficiência Cardíaca (ICFER — Terapia Quádrupla)** | `I50.9` | Cardiovascular | Já temos Sacubitril/Valsartana, Betabloqueadores, Espironolactona e Dapagliflozina no catálogo! |
| 12 | **Transtorno Depressivo Maior (TDM) e TAG** | `F32.9` / `F41.1` | Psiquiátrica | Altíssima demanda em APS; já temos 45 antidepressivos no catálogo (Sertralina, Escitalopram, Venlafaxina, etc.). |
| 13 | **Gota Aguda e Hiperuricemia** | `M10.9` | Reumatológica | Muito comum em PA e ambulatório (Colchicina, AINE, Prednisona, Alopurinol). |
| 14 | **Osteoporose** | `M81.9` | Endocrinológica | Complemento direto de Menopausa/Climatério e uso crônico de corticoide (Alendronato 70 mg + Cálcio + Vit D3). |

*(Se aprovadas, demandariam apenas ~8 medicamentos adicionais no catálogo: `Permetrina 5% loção`, `Colchicina 0,5 mg`, `Alopurinol 100/300 mg`, `Alendronato 70 mg`, `Mupirocina pomada 2%`, `Budesonida + Formoterol inalatório`, `Tiotrópio Respimat`, `Claritromicina + Amoxicilina + Omeprazol` já presentes).*
