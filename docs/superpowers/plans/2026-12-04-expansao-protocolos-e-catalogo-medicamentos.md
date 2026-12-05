# Expansão de Protocolos Clínicos Oficiais e Catálogo de Medicamentos — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Expandir os 3 protocolos existentes (HAS até 4 drogas, ITU + gestante, DM2 SBD), adicionar os 31 novos protocolos clínicos oficiais solicitados (mais os recorrentes aprovados pelo usuário), incorporar ~85 apresentações faltantes no catálogo `UNIFIED_MEDICATIONS`, atualizar as travas sanitárias da Portaria 344/98 e RDC 471/2021, e garantir 100% de cobertura por testes determinísticos.

**Architecture:** Modularizar `src/data/protocols/` por grupos alfabéticos/clínicos enxutos (~4–6 protocolos por arquivo, agregados em `src/data/protocols/index.ts` com ordenação pt-BR A–Z) e expandir `src/data/medications/` com 3 novos arquivos temáticos (`gynecologyObstetricsAndUrologyMeds.ts`, `dermatologyAndImmunosuppressantsMeds.ts`, `infectiousProgramsMeds.ts`) além de adições cirúrgicas nos arquivos de cardio, diabetes/tireoide e SNC. Atualizar `ProtocolCategory`, `isSpecialControlOrAntibiotic.ts` e `notificacaoDeReceita.ts` antes de inserir os protocolos que dependem deles.

**Tech Stack:** TypeScript 5.8+, React 19, Vite 6, Vitest (suite determinística), Tailwind CSS v4.

**Spec:** [`docs/superpowers/specs/2026-12-04-expansao-protocolos-clinicos-pesquisa.md`](../specs/2026-12-04-expansao-protocolos-clinicos-pesquisa.md)

## Global Constraints

- 100% Client-Side SPA; zero novas dependências externas (`package.json` inalterado).
- Formatação obrigatória de miligramas com vírgula decimal e **zero separador de milhar** (`"7,5 mg"`, `"1000 mg"`, `"2000 mg"`, nunca `"1.000 mg"`).
- Invariante pediátrico `"Sem peso, sem dose"`: opções com `pediatricMedId` devem apontar para ID existente em `PEDIATRIC_MEDICATIONS` e nunca fabricar dose quando `weightKg <= 0`.
- Invariante sanitário: separar estritamente os 3 regimes (`simples`, `antimicrobiano` RDC 471/2021, `controle_especial` Portaria 344/98); antimicrobianos **nunca** recebem `isSpecialControl: true`.
- Cada protocolo deve conter exatamente os 6 tópicos obrigatórios na ordem `["fisiopatologia", "quadro_clinico", "exames", "conduta", "sinais_alarme", "referencias"]`, zero emojis e alternativas terapêuticas mútuas com `defaultSelected: false`.
- Todos os textos voltados ao usuário em `pt-BR`; identificadores internos em inglês técnico; testes adversariais obrigatórios para travas clínicas e sanitárias.

## Review Focus

1. **Dupla prescrição involuntária em protocolos multi-esquema (HAS 4 drogas, DM2 SBD, Enxaqueca crise vs profilaxia, ITU gestante vs não gestante):** `getDefaultSelectedMedicationIds(protocol, 0)` deve pré-selecionar apenas um esquema base seguro e nunca combinar opções mutuamente exclusivas (ex.: IECA + BRA ou dois antibióticos simultâneos).
2. **Regime sanitário incorreto para novos fármacos controlados/antimicrobianos (HIV/PrEP/PEP Lista C4, Talidomida C3, Acitretina C2, Clobazam/Midazolam B1, Etossuximida/Lacosamida C1, Dapsona/Clofazimina/RHZE RDC 471/2021):** `classificarReceita` e `notificacaoExigida` devem classificar corretamente cada fármaco novo sem falsos positivos em medicamentos simples.
3. **Alertas críticos de teratogenicidade e contraindicações absolutas (Enxaqueca com Aura + estrogênio, Valproato/Miltefosina/Talidomida/Acitretina em idade fértil, Nitrofurantoína >= 36–37 sem, IECA/BRA na gestação, Nitrato + inibidor PDE-5, corticoide sistêmico na psoríase):** cada protocolo respectivo deve explicitar a trava em `clinicalWarning` e em `topics` (`conduta` / `sinais_alarme`).
4. **Quebra de ordenação alfabética pt-BR ou IDs duplicados após modularização dos arquivos de protocolo:** `UNIFIED_CLINICAL_PROTOCOLS` deve manter IDs únicos, nomes ordenados por `localeCompare(..., "pt-BR", { sensitivity: "base" })` e categorias tipadas em `ProtocolCategory`.
5. **Ausência de separador de milhar em `mg` e compatibilidade de busca no catálogo expandido (`UNIFIED_MEDICATIONS`):** todos os novos medicamentos em `src/data/medications/` devem ter IDs únicos, aparecer no ranking de busca (`fuzzySearch`) e respeitar os testes existentes em `medicationSearchRanking.test.ts` e `sanitaryCompliancePortaria344.test.ts`.

---

### Task 1: Expandir Tipos (`ProtocolCategory`), Motor Sanitário (Portaria 344/98 Lista C4 + C1 + RDC 471/2021) e Testes Adversariais

**Files:**
- Modify: `src/types.ts:161-170`
- Modify: `src/utils/isSpecialControlOrAntibiotic.ts:15-266`
- Modify: `src/utils/notificacaoDeReceita.ts:28-153`
- Test: `src/__tests__/sanitaryCompliancePortaria344.test.ts`
- Test: `src/__tests__/notificacaoDeReceita.test.tsx`

**Interfaces:**
- Produces:
  - `ProtocolCategory` ampliado em `src/types.ts` com `"Cardiovascular" | "Dermatológica" | "Endocrinológica" | "Gastrointestinal" | "Ginecológica" | "Hematológica" | "Infectológica" | "Musculoesquelética" | "Neurológica" | "Obstétrica" | "Oftalmológica" | "Psiquiátrica" | "Respiratória" | "Reumatológica"`.
  - `NotificacaoDeReceita["lista"]` incluindo `"C4"` em `src/utils/notificacaoDeReceita.ts`.
  - `classificarReceita` reconhecendo `dapsona`, `clofazimina`, `rifapentina` (`antimicrobiano`), `etossuximida`, `lacosamida` (`controle_especial` C1) e `tenofovir`, `lamivudina`, `entricitabina`, `dolutegravir`, `darunavir`, `ritonavir`, `efavirenz` (`controle_especial` C4).

- [ ] **Step 1: Escrever testes adversariais que falham para os novos fármacos sanitários**

Adicionar casos em `src/__tests__/sanitaryCompliancePortaria344.test.ts` e `src/__tests__/notificacaoDeReceita.test.tsx`:
```ts
it("classifica novos antimicrobianos de hanseníase/TB sob RDC 471/2021 sem elevá-los a controle especial", () => {
  expect(classificarReceita("Dapsona 100 mg")).toBe("antimicrobiano");
  expect(classificarReceita("Clofazimina 50 mg")).toBe("antimicrobiano");
  expect(classificarReceita("Rifapentina 150 mg")).toBe("antimicrobiano");
  expect(classificarReceita("PQT-U (Rifampicina + Dapsona + Clofazimina)")).toBe("antimicrobiano");
});

it("classifica novos anticonvulsivantes C1 e antirretrovirais Lista C4 como controle_especial com aviso SICLOM/C4", () => {
  expect(classificarReceita("Etossuximida 250 mg")).toBe("controle_especial");
  expect(classificarReceita("Lacosamida 100 mg")).toBe("controle_especial");
  expect(classificarReceita("Tenofovir 300 mg + Entricitabina 200 mg")).toBe("controle_especial");
  expect(classificarReceita("Dolutegravir 50 mg")).toBe("controle_especial");
  expect(notificacaoExigida("Tenofovir + Lamivudina")?.lista).toBe("C4");
  expect(notificacaoExigida("Dolutegravir 50 mg")?.documento).toContain("SICLOM");
  // Caso adversarial: medicamentos comuns adicionados não disparam controle especial
  expect(classificarReceita("Mirabegrona 50 mg")).toBe("simples");
  expect(classificarReceita("Metotrexato 2,5 mg")).toBe("simples");
  expect(notificacaoExigida("Mirabegrona 50 mg")).toBeNull();
});
```

- [ ] **Step 2: Rodar os testes para confirmar falha esperada**

Run: `npx vitest run src/__tests__/sanitaryCompliancePortaria344.test.ts src/__tests__/notificacaoDeReceita.test.tsx`
Expected: FAIL nos novos casos (`dapsona`, `etossuximida`, `tenofovir`, `C4`).

- [ ] **Step 3: Atualizar `ProtocolCategory`, `isSpecialControlOrAntibiotic.ts` e `notificacaoDeReceita.ts`**

1. Expandir union `ProtocolCategory` em `src/types.ts`.
2. Incluir `"dapsona"`, `"clofazimina"`, `"rifapentina"` em `ANTIMICROBIANOS`, `"etossuximida"`, `"lacosamida"` na seção Lista C1 de `CONTROLADOS`, e `"tenofovir"`, `"lamivudina"`, `"entricitabina"`, `"dolutegravir"`, `"darunavir"`, `"ritonavir"`, `"efavirenz"` na seção Lista C4 de `CONTROLADOS` em `src/utils/isSpecialControlOrAntibiotic.ts`.
3. Adicionar `"C4"` em `NotificacaoDeReceita["lista"]` e a regra `NOTIFICACAO_C4` (Formulário de Solicitação de Medicamentos ARV — SICLOM / Receituário Controle Especial C4) em `src/utils/notificacaoDeReceita.ts`.

- [ ] **Step 4: Rodar os testes e type-check para verificar aprovação**

Run: `npx vitest run src/__tests__/sanitaryCompliancePortaria344.test.ts src/__tests__/notificacaoDeReceita.test.tsx; npm run lint`
Expected: PASS e `tsc --noEmit` sem erros.

- [ ] **Step 5: Commit**

```bash
git add src/types.ts src/utils/isSpecialControlOrAntibiotic.ts src/utils/notificacaoDeReceita.ts src/__tests__/sanitaryCompliancePortaria344.test.ts src/__tests__/notificacaoDeReceita.test.tsx
git commit -m "feat(sanitary): expand ProtocolCategory and add Portaria 344 Lista C4/C1 and RDC 471 rules"
```

---

### Task 2: Incrementar Catálogo de Medicamentos (`UNIFIED_MEDICATIONS`) com Todas as Apresentações Faltantes

**Files:**
- Modify: `src/data/medications/cardioAndMetabolicMeds.ts`
- Modify: `src/data/medications/cardioBetablockersLipidsAndAntithrombotics.ts`
- Modify: `src/data/medications/diabetesAndIncretinsMeds.ts`
- Modify: `src/data/medications/thyroidAndVitaminsMeds.ts`
- Modify: `src/data/medications/respiratoryGastroAndCnsMeds.ts`
- Modify: `src/data/medications/cnsMoodStabilizersAndAnticonvulsantsMeds.ts`
- Modify: `src/data/medications/cnsAntipsychoticsSedativesAndOphthalmicMeds.ts`
- Create: `src/data/medications/gynecologyObstetricsAndUrologyMeds.ts`
- Create: `src/data/medications/dermatologyAndImmunosuppressantsMeds.ts`
- Create: `src/data/medications/infectiousProgramsMeds.ts`
- Modify: `src/data/medicationDatabase.ts`
- Test: `src/__tests__/medicationSearchRanking.test.ts`

**Interfaces:**
- Consumes: `UnifiedMedication` de `src/data/medicationDatabase.ts`, regras sanitárias da Task 1.
- Produces:
  - `GYNECOLOGY_OBSTETRICS_AND_UROLOGY_MEDS: UnifiedMedication[]`
  - `DERMATOLOGY_AND_IMMUNOSUPPRESSANTS_MEDS: UnifiedMedication[]`
  - `INFECTIOUS_PROGRAMS_MEDS: UnifiedMedication[]`
  - `UNIFIED_MEDICATIONS` agregado em `src/data/medicationDatabase.ts` sem IDs duplicados e com `isSpecialControl: true` **apenas** em itens de Portaria 344/98 (nunca em antimicrobianos puros).

- [ ] **Step 1: Escrever teste de integridade e busca para as novas apresentações do catálogo**

Adicionar teste em `src/__tests__/medicationSearchRanking.test.ts`:
```ts
it("garante unicidade de IDs e presença das novas classes clínicas no catálogo UNIFIED_MEDICATIONS", () => {
  const ids = UNIFIED_MEDICATIONS.map((m) => m.id);
  expect(new Set(ids).size).toBe(ids.length);

  const requiredIds = [
    "isossorbida-dinitrato-5mg-sl",
    "enoxaparina-40mg-sc",
    "eplerenona-25mg",
    "olmesartana-anlodipino-hctz-20-5-12-5",
    "ferripolimaltose-100mg",
    "glucagon-1mg-inj",
    "estradiol-gel-0-06",
    "progesterona-micronizada-200mg",
    "sulfato-magnesio-50-ampola",
    "mirabegrona-50mg",
    "clobetasol-creme-0-05",
    "tacrolimo-pomada-0-03",
    "terbinafina-creme-1",
    "metotrexato-2-5mg",
    "acitretina-25mg",
    "rhze-dfc",
    "tdf-ftc-prep",
    "tdf-3tc-300-300",
    "dolutegravir-50mg",
    "pqt-u-adulto",
    "talidomida-100mg",
    "miltefosina-50mg",
    "valaciclovir-500mg",
    "etossuximida-250mg",
    "lacosamida-50mg",
  ];
  for (const id of requiredIds) {
    expect(ids, `ID ausente: ${id}`).toContain(id);
  }
});
```

- [ ] **Step 2: Rodar o teste para confirmar falha esperada**

Run: `npx vitest run src/__tests__/medicationSearchRanking.test.ts`
Expected: FAIL listando os IDs ausentes.

- [ ] **Step 3: Criar os 3 módulos temáticos e atualizar os arquivos existentes + `medicationDatabase.ts`**

1. Adicionar fármacos faltantes listados na Seção 3.1 da Spec (`docs/superpowers/specs/2026-12-04-expansao-protocolos-clinicos-pesquisa.md`), respeitando `category` válida em `UnifiedMedication`, zero separador de milhar em `mg`, e `isSpecialControl: true` exclusivamente nos controlados Portaria 344/98 (`acitretina`, `talidomida`, `etossuximida`, `lacosamida`, `clobazam`, `midazolam`, ARVs C4).
2. Se o usuário aprovar os 14 extras recorrentes, incluir também `permetrina-locao-5`, `colchicina-0-5mg`, `alopurinol-100mg`, `alopurinol-300mg`, `alendronato-70mg`, `mupirocina-pomada-2`, `budesonida-formoterol-200-6`, `tiotropio-respimat-2-5mcg`.
3. Importar e exportar os 3 novos arrays em `src/data/medicationDatabase.ts`.

- [ ] **Step 4: Rodar testes do catálogo e compliance sanitário**

Run: `npx vitest run src/__tests__/medicationSearchRanking.test.ts src/__tests__/sanitaryCompliancePortaria344.test.ts src/__tests__/specialControlAntibiotic.test.ts; npm run lint`
Expected: PASS em todas as suites.

- [ ] **Step 5: Commit**

```bash
git add src/data/medications/ src/data/medicationDatabase.ts src/__tests__/medicationSearchRanking.test.ts
git commit -m "feat(meds): add missing official clinical presentations to UNIFIED_MEDICATIONS"
```

---

### Task 3: Atualizar os 3 Protocolos Existentes (HAS 4 Drogas, ITU + Gestante, DM2 SBD) e Criar DM1 + DM Gestacional

**Files:**
- Modify: `src/data/protocols/protocolsEtoL.ts` (atualizar `has`, `itu-cistite`, `dm2`)
- Modify: `src/data/protocols/protocolsAtoD.ts` (adicionar `dm1`, `dm-gestacional`)
- Test: `src/__tests__/prescriptionsAndProtocols.test.tsx`

**Interfaces:**
- Consumes: `UnifiedClinicalProtocol`, `ProtocolCategory` (Task 1), `UNIFIED_MEDICATIONS` (Task 2).
- Produces: Protocolos `has` (com escalonamento 1–4 drogas + espironolactona/eplerenona), `itu-cistite` (com adendo gestante: cefalexina, fosfomicina, nitrofurantoína < 36–37 sem, urocultura controle), `dm2` (estratificação completa SBD 2024–2026: Metformina, iSGLT2, AR GLP-1, Tirzepatida, Gliclazida MR, Insulina basal), `dm1` (basal-bolus + Glucagon) e `dm-gestacional` (NPH/Regular 1ª linha + Metformina selecionada + metas < 95 / < 140 / < 120).

- [ ] **Step 1: Escrever testes de regressão clínica para HAS 4 drogas, ITU gestante, DM1, DM2 e DMG**

Em `src/__tests__/prescriptionsAndProtocols.test.tsx`:
- Validar que `has` inclui opções de monoterapia, dupla, tripla e 4ª droga (`espironolactona`), mas `getDefaultSelectedMedicationIds(has, 0)` marca apenas 1 opção inicial segura (nunca IECA + BRA).
- Validar que `itu-cistite` inclui opção segura para gestante (`cefalexina-gestante` com `defaultSelected: false`) e alerta explícito sobre evitar nitrofurantoína após 36–37 semanas e urocultura de controle.
- Validar presença distinta de `dm1`, `dm2` e `dm-gestacional`, com `dm1` exigindo basal-bolus (nunca oral isolado) e `dm-gestacional` com metas `95`, `140` e `120`.

- [ ] **Step 2: Rodar o teste para confirmar falha esperada**

Run: `npx vitest run src/__tests__/prescriptionsAndProtocols.test.tsx`
Expected: FAIL nos novos assertions de `dm1`, `dm-gestacional`, `has` 4ª droga e adendo gestante da `itu-cistite`.

- [ ] **Step 3: Atualizar `has`, `itu-cistite`, `dm2` e adicionar `dm1` e `dm-gestacional`**

Implementar os esquemas exatos documentados na Seção 1 da Spec em `src/data/protocols/protocolsEtoL.ts` e `src/data/protocols/protocolsAtoD.ts`.

- [ ] **Step 4: Rodar a suite de protocolos e verificar aprovação**

Run: `npx vitest run src/__tests__/prescriptionsAndProtocols.test.tsx; npm run lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/data/protocols/protocolsAtoD.ts src/data/protocols/protocolsEtoL.ts src/__tests__/prescriptionsAndProtocols.test.tsx
git commit -m "feat(protocols): upgrade HAS 4-drug, ITU pregnancy, DM2 SBD and add DM1 and DMG"
```

---

### Task 4: Adicionar Novos Protocolos — Bloco Clínico A (Cardio, Hematologia, Neurologia, Reumatologia, Endócrino e ORL/Oftalmo)

**Files:**
- Create: `src/data/protocols/protocolsCardioHemaEndo.ts` (`dor-toracica-sca`, `anemia-ferropriva`, `hipotireoidismo`)
- Create: `src/data/protocols/protocolsNeuroRheumOrl.ts` (`enxaqueca`, `epilepsia`, `dor-compressao-nervosa`, `miopatia-inflamatoria`, `otite-media-aguda`, `hordeolo-calazio`)
- Modify: `src/data/protocols/index.ts`
- Test: `src/__tests__/prescriptionsAndProtocols.test.tsx`

**Interfaces:**
- Consumes: `PEDIATRIC_MEDICATIONS` (`sulfato-ferroso-tratamento`, `amoxicilina-250-altas-doses`, `amoxi-clav-400-altas-doses`, `dipirona-gotas`, `ibuprofeno-gotas-100`).
- Produces: `PROTOCOLS_CARDIO_HEMA_ENDO` e `PROTOCOLS_NEURO_RHEUM_ORL` agregados em `UNIFIED_CLINICAL_PROTOCOLS`.

- [ ] **Step 1: Escrever testes de segurança clínica para os 9 protocolos deste bloco**

Assertions obrigatórios em `src/__tests__/prescriptionsAndProtocols.test.tsx`:
- `anemia-ferropriva` com peso `15 kg` seleciona `sulfato-ferroso-tratamento` e calcula dose pediátrica; com `0 kg` nunca fabrica dose pediátrica.
- `otite-media-aguda` com peso `15 kg` calcula `amoxicilina-250-altas-doses` com respeito ao teto de `1000 mg` sem separador de milhar.
- `enxaqueca` contém trava explícita em `clinicalWarning` de contraindicação absoluta de estrogênio na enxaqueca com aura.
- `epilepsia` contém trava de teratogenicidade do valproato em mulheres em idade fértil e itens C1 corretamente classificados por `classificarReceita`.
- `dor-toracica-sca` contém contraindicação de nitrato com inibidores PDE-5 / IAM de VD e ECG `< 10 min`.
- `miopatia-inflamatoria` contém rastreio de neoplasia oculta e profilaxia com ácido fólico para metotrexato.
- `hipotireoidismo` contém espaçamento >= 4h de ferro/cálcio e ajuste de 25–30% na gestação.

- [ ] **Step 2: Rodar o teste para confirmar falha esperada**

Run: `npx vitest run src/__tests__/prescriptionsAndProtocols.test.tsx`
Expected: FAIL por ausência dos 9 IDs.

- [ ] **Step 3: Implementar `protocolsCardioHemaEndo.ts` e `protocolsNeuroRheumOrl.ts` e registrar em `index.ts`**

Preencher os 9 protocolos com exatamente 6 tópicos obrigatórios, diretrizes atualizadas da Seção 2 da Spec e `defaultSelected` seguro.

- [ ] **Step 4: Rodar testes e lint**

Run: `npx vitest run src/__tests__/prescriptionsAndProtocols.test.tsx; npm run lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/data/protocols/protocolsCardioHemaEndo.ts src/data/protocols/protocolsNeuroRheumOrl.ts src/data/protocols/index.ts src/__tests__/prescriptionsAndProtocols.test.tsx
git commit -m "feat(protocols): add chest pain, anemia, hypothyroidism, neuro, rheum, OMA and hordeolum"
```

---

### Task 5: Adicionar Novos Protocolos — Bloco Clínico B (Ginecologia/Obstetrícia/Uroginecologia e Dermatologia)

**Files:**
- Create: `src/data/protocols/protocolsGynecoObsUro.ts` (`vaginites-vaginoses`, `sop`, `menopausa-climaterio`, `pre-eclampsia`, `incontinencia-urinaria`)
- Create: `src/data/protocols/protocolsDermatology.ts` (`dermatite-contato`, `dermatite-alergica-urticaria`, `dermatite-atopica`, `tinha-dermatofitoses`, `psoriase`)
- Modify: `src/data/protocols/index.ts`
- Test: `src/__tests__/prescriptionsAndProtocols.test.tsx`

**Interfaces:**
- Consumes: `PEDIATRIC_MEDICATIONS` (`desloratadina-xarope`).
- Produces: `PROTOCOLS_GYNECO_OBS_URO` e `PROTOCOLS_DERMATOLOGY` agregados em `UNIFIED_CLINICAL_PROTOCOLS`.

- [ ] **Step 1: Escrever testes de segurança clínica para os 10 protocolos deste bloco**

Assertions obrigatórios:
- `pre-eclampsia`: `clinicalWarning` destaca contraindicação absoluta de IECA/BRA na gestação, proibição de nifedipino sublingual e indicação de Sulfato de Magnésio na gravidade.
- `psoriase`: `clinicalWarning` destaca proibição de corticoide sistêmico (risco de rebote) e teratogenicidade da Acitretina (Lista C2).
- `tinha-dermatofitoses`: alerta contra uso de creme combinado antifúngico + corticoide (*tinea incognito*).
- `vaginites-vaginoses`: diferencia Vaginose Bacteriana vs Tricomoníase (tratamento obrigatório de parceria sexual na tricomoníase) com `defaultSelected: false` nas alternativas mútuas.
- `menopausa-climaterio`: alerta de proteção endometrial com progestagênio em mulheres com útero.

- [ ] **Step 2: Rodar o teste para confirmar falha esperada**

Run: `npx vitest run src/__tests__/prescriptionsAndProtocols.test.tsx`
Expected: FAIL por ausência dos 10 IDs.

- [ ] **Step 3: Implementar `protocolsGynecoObsUro.ts` e `protocolsDermatology.ts` e registrar em `index.ts`**

Seguir rigorosamente a Seção 2 da Spec (FEBRASGO/RBEHG, Consenso SBD Dermatologia 2024, PCDT IST).

- [ ] **Step 4: Rodar testes e lint**

Run: `npx vitest run src/__tests__/prescriptionsAndProtocols.test.tsx; npm run lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/data/protocols/protocolsGynecoObsUro.ts src/data/protocols/protocolsDermatology.ts src/data/protocols/index.ts src/__tests__/prescriptionsAndProtocols.test.tsx
git commit -m "feat(protocols): add gynecology, obstetrics, urology and dermatology official protocols"
```

---

### Task 6: Adicionar Novos Protocolos — Bloco Clínico C (Infectologia, ISTs e Programas MS: TB, HIV/SIDA, PrEP, PEP, Sífilis, Herpes, Cancro Mole/Duro, Hanseníase, Leishmaniose, Rubéola)

**Files:**
- Create: `src/data/protocols/protocolsInfectiousIst.ts` (`hiv-sida`, `prep-hiv`, `pep-hiv`, `sifilis`, `herpes-simples-zoster`, `cancro-mole-duro`)
- Create: `src/data/protocols/protocolsInfectiousEndemic.ts` (`tuberculose-pulmonar`, `hanseniase`, `leishmaniose`, `rubeola`)
- Modify: `src/data/protocols/index.ts`
- Test: `src/__tests__/prescriptionsAndProtocols.test.tsx`

**Interfaces:**
- Consumes: Motor sanitário Lista C4 / C3 / RDC 471/2021 (Task 1) e `PEDIATRIC_MEDICATIONS` (`paracetamol-gotas`, `dipirona-gotas`).
- Produces: `PROTOCOLS_INFECTIOUS_IST` e `PROTOCOLS_INFECTIOUS_ENDEMIC` agregados em `UNIFIED_CLINICAL_PROTOCOLS`.

- [ ] **Step 1: Escrever testes de segurança clínica e sanitária para os 10 protocolos deste bloco**

Assertions obrigatórios:
- `sifilis`: alerta de que apenas Penicilina G Benzatina trata o feto na gestante (dessensibilização se alérgica).
- `pep-hiv`: janela máxima explícita de 72 horas e duração de 28 dias; itens ARV classificados em `controle_especial` com `notificacaoExigida(...)?.lista === "C4"`.
- `prep-hiv`: diferencia PrEP Diária vs Sob Demanda (2+1+1) com restrição explícita para mulheres cis / uso de estradiol / HBV.
- `hanseniase`: PQT-U (Rifampicina + Dapsona + Clofazimina) classificada como `antimicrobiano`, e Talidomida (Reação Tipo 2) com aviso Lista C3.
- `leishmaniose`: inclui Miltefosina VO com alerta de teratogenicidade e Glucantime/Anfotericina B Lipossomal.
- `rubeola`: notificação compulsória imediata e alerta para gestante (Síndrome da Rubéola Congênita).
- `tuberculose-pulmonar`: esquema RHZE (2m) + RH (4m) + Piridoxina + testagem HIV obrigatória.

- [ ] **Step 2: Rodar o teste para confirmar falha esperada**

Run: `npx vitest run src/__tests__/prescriptionsAndProtocols.test.tsx`
Expected: FAIL por ausência dos 10 IDs.

- [ ] **Step 3: Implementar `protocolsInfectiousIst.ts` e `protocolsInfectiousEndemic.ts` e registrar em `index.ts`**

Seguir fielmente os PCDTs vigentes do Ministério da Saúde documentados na Seção 2 da Spec.

- [ ] **Step 4: Rodar testes e lint**

Run: `npx vitest run src/__tests__/prescriptionsAndProtocols.test.tsx; npm run lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/data/protocols/protocolsInfectiousIst.ts src/data/protocols/protocolsInfectiousEndemic.ts src/data/protocols/index.ts src/__tests__/prescriptionsAndProtocols.test.tsx
git commit -m "feat(protocols): add MS PCDT infectious, STI, HIV/PrEP/PEP, TB, leprosy, leishmaniasis and rubella protocols"
```

---

### Task 7 (Opcional — Condicional à Aprovação do Usuário): Adicionar Protocolos Recorrentes Complementares + Verificação Final Completa

**Files:**
- Create (se aprovado): `src/data/protocols/protocolsRecurrentExtras.ts` (até 14 protocolos recorrentes aprovados na Seção 4 da Spec)
- Modify: `src/data/protocols/index.ts`
- Modify: `src/__tests__/prescriptionsAndProtocols.test.tsx` (atualizar contagem exata de patologias e validações de busca/filtro por letra e categoria)

- [ ] **Step 1: Incorporar protocolos recorrentes aprovados (e Amenorreia, caso confirmada pelo usuário)**
- [ ] **Step 2: Atualizar contagem e assertions de integridade global em `src/__tests__/prescriptionsAndProtocols.test.tsx`**
- [ ] **Step 3: Executar suíte completa de verificação do repositório**

Run:
```powershell
npm run lint
npm run design:lint
npm run test
npm run build
```
Expected:
- `tsc --noEmit` exit 0
- `design:lint` exit 0
- Vitest: 100% das suites e testes passando (zero falhas)
- `vite build`: bundle `dist/` gerado com sucesso

- [ ] **Step 4: Auditoria clínica final com `prescmed-clinical-reviewer`**

Despachar revisão clínica read-only sobre todos os arquivos de protocolos e medicamentos adicionados para dupla checagem de doses, tetos pediátricos, CID-10 e regras sanitárias.

- [ ] **Step 5: Commit final**

```bash
git add src/data/protocols/ src/__tests__/prescriptionsAndProtocols.test.tsx
git commit -m "feat(protocols): finalize recurrent clinical protocols and full verification"
```
