# Design Doc — Estabilização da `main`, Nüwa Gemini Híbrida, Cobertura Total de Documentos & Busca Científica Segura

> **Data:** 2026-12-14  
> **Status:** `EM_REVISAO` (pós-`/grill-me` + auditoria visual ao vivo da Onda 0 em Desktop `1440×900` e Mobile `390×844`)  
> **Escopo:** Estabilização pós-merge da `main` + evolução completa da assistente clínica **Nüwa** e unificação do chat hospitalar sobre o motor **Gemini 4** (`gemini-4-hydrogen` / `gemini-4-neon` + `gemini-3.5-transcribe`), atuando em **todos os documentos clínicos do PresCMed** com busca web restrita a fontes médicas de alto nível.

---

## 1. Intenção e Motivação ("O Porquê")

Após a unificação da `main` (PR #23 — Vite 8, TS 7, Firebase 13, 57 protocolos / 610 medicamentos, Navigation SSOT e fundação da Nüwa + BFF `prescmed-api`), a auditoria do repositório e a inspeção ao vivo revelaram quatro dores principais que impedem o sistema de entregar uma experiência clínica coesa e confiável:

1. **Regressões visuais, de navegação e de higiene na `main`:**
   - Em desktop (`1440×900`), a Nüwa no modo **acoplado** (`docked`) fica sobreposta por cima da `FolhaA4` e dos botões de impressão/PDF/Editor (`x=1010..1430` sobre `<main>` que não encolhe), tocando 1px no cabeçalho (`top-16` vs header `65px`).
   - Em mobile (`390×844`), os breadcrumbs de `#hospital/ia` colidem e cortam à direita; o cabeçalho da APAC em `#documents/sus` (`SusFormHeaderBar`) estoura o card por falta de `min-w-0 flex-1`; os cards do catálogo SUS possuem `<button>` dentro de `role="button"`; o placeholder `"Ex.: Peso"` corta para `"Ex.: Pes"`; abas de documentos truncam com badges.
   - A inspeção `100%` da `FolhaA4` em `#prescription` e `#documents/sus` precisa de rolagem e contenção previsíveis sem empurrar controles para fora da viewport.
   - `npm run check` (Biome) falha com 570 diagnósticos (206 erros de lint + formatação), quebrando `npm run verify`.
2. **Criação de prescrições “cega” e frágil:**
   - A Nüwa recebe apenas `activePrescriptionCount` (um número), sem saber quais medicamentos, exames ou documentos já estão abertos; portanto, só consegue *adicionar* itens (nunca editar, remover duplicatas ou substituir).
   - O backend não consulta os catálogos curados (`610` meds, `57` protocolos, `50` pediátricos). Em pediatria, divergências sutis de nome/concentração acionam `unmappedPediatricItem` e zeram a dose determinística mesmo para medicamentos que existem no catálogo.
   - Em `server/src/services/chatToolSchemas.ts`, qualquer erro de Zod descarta o card silenciosamente (`return null`), e chamadas de tool sem texto caem em fallback genérico.
   - Em `AiAssistantCards.tsx`, `DocumentImportCardView` aplica apenas `extractedPatient`, descartando `extractedMedications` e `extractedExams` já extraídos pelo servidor.
3. **Cobertura incompleta de documentos e chat duplicado:**
   - Os **9 Formulários Oficiais SUS**, o **Editor A4 aberto** (leitura/revisão), os **114 Escores Clínicos** e o **Módulo Hospitalar (`MOD-03`)** estão fora do alcance da Nüwa.
   - A aba `#hospital/ia` (`HospitalBedChatAndSciencePanel.tsx`) ainda roda um chat 100% simulado/estático (5 diretrizes hardcoded + botão `"Live API (Voz)"` usando `SpeechRecognition` local).
4. **Busca Web sem curadoria científica e UX do chat incompleta:**
   - O botão `Fontes Web` liga `{ type: "google_search" }` aberto para toda a internet, sem filtro contra blogs/sites leigos, sem classificação de confiabilidade e sem separar pesquisa web de prescrição.
   - O chat renderiza Markdown cru (`whitespace-pre-wrap`), não mostra seletor para trocar entre sessões locais do Dexie v4 e não exibe progresso das etapas em streaming.

---

## 2. Objetivos, Não-Objetivos e Anti-Objetivos

### Objetivos
- **Estabilidade visual e técnica:** Corrigir todas as regressões confirmadas na auditoria ao vivo (`1440×900` e `390×844`) e deixar `npm run check`, `npm run lint`, `npm run test`, `npm --prefix server run lint/test`, `npm run build` e `npm run verify:dist` 100% verdes.
- **Prescrição inteligente, editável e auditada:** Gemini consulta os catálogos curados do PresCMed antes de propor a receita; enxerga a receita atual; permite adicionar, editar, remover ou substituir itens; oferece conferência editável inline no card + abrir Folha A4 + **Desfazer (Undo)**; e aplica paciente + medicamentos + exames na importação documental.
- **Cobertura total de documentos:** Nüwa atuando de forma estruturada e validada em Receitas, Exames, Atestados, Encaminhamentos, Editor A4 (novo ou revisão), Importação Multimodal, **9 Guias Oficiais SUS**, **Módulo Hospitalar (`MOD-03`)** e **Escores Clínicos (`MOD-02`)**.
- **Unificação de motor:** Um único motor **Gemini 4** híbrido (`gemini-4-hydrogen` rápido por padrão + chave *Análise Profunda* com `gemini-4-neon`) atendendo tanto a Nüwa global quanto a aba `#hospital/ia`, com fallback offline honesto.
- **Pesquisa Web segura:** Allowlist estrita de fontes médicas de alto nível (Tier 1 diretrizes/órgãos oficiais + Tier 2 periódicos revisados por pares) com filtro determinístico no servidor, descarte de fontes leigas e selo explícito de revisão.

### Não-Objetivos
- Não migrar o histórico de chat IA ou prontuários de pacientes para o Firestore (histórico continua 100% local no Dexie v4).
- Não habilitar `store: true` nem File Search hospedado na nuvem do Google (retenção zero `store: false` permanece inegociável).
- Não exigir configuração manual de reCAPTCHA Enterprise no GCP para liberar este pacote (o código do cliente App Check será preparado como opcional via env var, sem quebrar `_APP_CHECK_ENFORCE: "false"` atual).
- Não criar backend de pagamento/assinatura SaaS nesta entrega.

### Anti-Objetivos (Critérios de Falha Mesmo se Funcionar Tecnicamente)
- Quebrar o funcionamento **100% offline sem login** da SPA (`src/`).
- Permitir que a IA aplique doses pediátricas sem peso real (`"Sem peso, sem dose"`), burle conflito de alergia sem confirmação explícita (HITL #2), rebaixe regime sanitário (RDC 471/2021 / Portaria 344/98), imprima CID-10 sem autorização expressa em atestado (CFM 1.658/2002) ou invente dados clínicos em guias SUS.
- Exibir links de blogs leigos/comerciais como se fossem evidência médica no modo *Fontes Web*.
- Enviar PII identificável (nome do paciente, CPF, CNS, telefone, endereço) no contexto automático do chat ou em logs do servidor.
- Regredir o orçamento PWA (`ai-assistant`, `vendor-firebase`, `vendor-canvg` jamais entram em `dist/sw.js` precache) ou violar `src/**/*.{ts,tsx} <= 600` linhas / `src/styles/ai-acrylic.css <= 220` linhas.

---

## 3. Restrições Inegociáveis (Invariantes do Repositório)

1. **Isolamento SPA Offline (`src/`) vs BFF (`server/`):** Zero imports de `@google/genai`, `firebase-admin`, `hono`, `busboy`, `mammoth`, `express`, `dotenv` ou `motion` em `src/`.
2. **Privacidade LGPD (`store: false` + Zero PHI):** Todas as chamadas `ai.interactions.create()` usam `store: false`. Todo contexto clínico enviado automaticamente pela SPA exclui campos identificadores (`name`, `documentNumber`, `cns`, `phone`, `address`, `motherName`) e passa texto livre (como trecho do Editor A4 ou evolução hospitalar) pelo `piiRedactor.ts`.
3. **Single Source of Print Truth (`FolhaA4`):** `794×1123 px`, sempre `#FFFFFF` e tinta escura, zero utilitários `sm:`/`md:`/`dark:` internos, `html2canvas-pro` preservado.
4. **Limites de Arquivo & Design System (`DESIGN.md` v8.0.0):** Todo `src/**/*.{ts,tsx} <= 600` linhas; `src/styles/ai-acrylic.css <= 220` linhas; ícones exclusivamente via `<Icon name="..." />` (glifos existentes no subset WOFF2 ou regeneração controlada se estritamente necessário); acrílico isolado exclusivamente a `.surface-ai-acrylic`.
5. **Isolamento de Renderização:** Estado de abrir/fechar/acoplar da Nüwa fica em `AiAssistantUiContext.tsx` (nunca em `ClinicalSessionContext`), evitando re-renderizações em cascata da `FolhaA4` durante streaming SSE.

---

## 4. Abordagens Consideradas e Escolha Aprovada

| Abordagem | Descrição | Trade-offs | Decisão |
| :--- | :--- | :--- | :---: |
| **A — Agente em 2 Camadas (Tools de Catálogo no Servidor + Cards A2UI Editáveis no Cliente)** | O `server/` carrega um índice compacto somente-leitura dos catálogos curados (protocolos, meds, pediatria, SUS, escores) e expõe tools de leitura executadas em loop stateless (`store: false`, máx. 3 voltas) antes de o Gemini emitir os cards A2UI finais. | Exige script/módulo de índice compartilhado e loop stateless no BFF, mas permite que o Gemini raciocine primeiro e busque exatamente a 1ª/2ª linha correta (inclusive `pediatricMedId` e concentração exata), mantendo a SPA leve. | **Aprovada** |
| **B — Busca Fuzzy Prévia no Cliente** | O navegador faz busca fuzzy pela mensagem antes do `fetch` e anexa top-5 protocolos/meds no `clinicalContext`. | 1 único round-trip no servidor, porém erra quando o caso exige raciocínio antes da busca (ex.: sintomas sem nome do fármaco ou troca por alergia/função renal). | Descartada |
| **C — Managed Agent / File Search (`store: true`)** | Subir catálogos no Vector Store do Google e usar `previous_interaction_id`. | Viola a invariante LGPD de retenção zero (`store: false`) e cria estado externo difícil de sincronizar com git. | Descartada |

---

## 5. Arquitetura Detalhada por Onda

### Onda 0 — Estabilização Pós-Merge da `main`, Correções Visuais & Higiene

1. **Nüwa Docked Reflow (`AiAssistantUiContext.tsx`, `ClinicalAiAssistantPanel.tsx`, `App.tsx`):**
   - Mover `layoutMode: "drawer" | "docked"` para `AiAssistantUiContext` (default `"drawer"`).
   - Quando `isAiOpen && layoutMode === "docked"` em desktop (`>= 1024px`), aplicar deslocamento estrutural limpo no container principal (`lg:pr-[436px]` com transição suave respeitando `prefers-reduced-motion`) e posicionar o painel acoplado em `top-[65px] h-[calc(100dvh-65px)]` (sem invadir 1px do header). Assim a `FolhaA4` e seus botões continuam 100% visíveis e clicáveis lado a lado.
2. **Correções Mobile & Desktop Confirmadas na Auditoria:**
   - **Breadcrumbs (`src/styles/globals.css`):** Em `.breadcrumbsList li`, aplicar `flex: 0 0 auto` (`shrink-0`) para eliminar a sobreposição de ~23px em `#hospital/ia` (`390×844`), preservando rolagem horizontal limpa.
   - **Cabeçalho e Catálogo SUS (`SusSheetPreviewAndActionsColumn.tsx`, `SusCatalogListView.tsx`, `SusVectorSheetBlocks.tsx`):**
     - Em `SusFormHeaderBar`, adicionar `min-w-0 flex-1` nos containers flex e substituir `truncate max-w-lg` por `line-clamp-2 sm:truncate` para eliminar clipping em `390px` e truncamento prematuro em `1440px`.
     - Em `SusCatalogListView`, remover o aninhamento inválido de `<button>` dentro de `<div role="button">` (usar `<article>` com botão primário dedicado para abrir o formulário e botão checkbox irmão independente para seleção múltipla).
     - Auditar e alinhar numeração de seções/campos na APAC Principal (`SusVectorSheetBlocks.tsx`) para garantir correspondência fiel ao layout oficial SUS sem lacunas acidentais.
   - **Folha A4 Zoom `100%` (`FolhaA4.tsx`):** Quando `inspecaoReal === true`, limitar a altura do viewport de inspeção (`max-h-[72dvh] overflow-auto custom-scrollbar`) para que o médico inspecione a folha em tamanho real nos dois eixos sem empurrar os botões de ação para fora da tela e sem cortar silenciosamente. Garantir que o botão `100%` funcione de forma consistente tanto em `#prescription` quanto em `#documents/sus`.
   - **Micro-ergonomia Mobile (`390×844`):** Ajustar placeholder de peso em `PatientQuickCard.tsx` (`"Peso"` em vez de `"Ex.: Peso"`) e espaçamento/truncamento das abas em `ClinicalDocumentsHub.tsx` para não cortar `"Encaminhamento"` / `"Atestado médico"` com badges.
3. **Higiene do Repositório & App Check Opcional:**
   - Corrigir os erros de `npm run check` (Biome) em `src/`, `server/` e `public/` (ignorando apenas arquivos HTML estáticos gerados/offline se necessário em `biome.jsonc`, sem mascarar lint real em `src/`/`server/`).
   - Adicionar script utilitário na raiz (`npm run check:all` / `verify:all`) que também roda `server` lint e testes quando `server/node_modules` estiver presente, e documentar `npm --prefix server ci`.
   - Em `src/services/cloud/firebaseClient.ts` e `src/services/api/apiClient.ts`, suportar inicialização lazy opcional de `firebase/app-check` (`ReCaptchaEnterpriseProvider` ou `ReCaptchaV3Provider`) exclusivamente quando `VITE_FIREBASE_APP_CHECK_SITE_KEY` estiver definida no build, mantendo fallback inativo (sem erro) quando não configurada.

---

### Onda 1 — Motor Gemini Híbrido, Loop de Catálogo Curado & Allowlist Web Estrita

#### 1.1 Contrato Compartilhado (`shared/contracts/ai.ts`)
- Expandir `AiChatStreamRequest`:
  - `reasoningMode?: "fast" | "deep"` (default `"fast"`).
  - `surface?: "nuwa_global" | "hospital_bed"` (permite adaptar instruções de contexto mantendo o mesmo endpoint `/api/v1/ai/chat/stream`).
  - `clinicalContext` enriquecido (estritamente **zero-PII**, validado por allowlist Zod no servidor):
    - `activePrescriptionItems?: Array<{ id: string; name: string; presentation?: string; route?: string; quantity?: string; doseCalculatedText?: string; instructions?: string; regimeReceita?: string }>` (máx. 25 itens).
    - `selectedExams?: Array<{ name: string; category?: string; urgency?: string }>` (máx. 30 itens).
    - `activeDocumentSummary?: { kind: "certificate" | "referral" | "editor_a4" | "sus" | "hospital_bed" | "score"; id?: string; title?: string; excerpt?: string }` (trecho já sanitizado pelo `piiRedactor`, máx. 3.000 chars).
    - `activeHospitalBedContext?: { wardAndBed: string; stayDays?: number; specialtyTemplate?: string; allergiesText?: string; diagnosticHypotheses?: string[]; latestLabDeltas?: string[]; latestScores?: string[]; pendingItems?: string[]; activeConductSummary?: string }` (zero nome/prontuário identificável).
- Novos eventos SSE em `AiSseEvent`:
  - `{ event: "status"; data: { phase: "catalog_lookup" | "web_search" | "reasoning" | "drafting"; label: string } }`
  - `{ event: "grounding_warning"; data: { message: string; filteredOutCount: number } }`
- Expandir `AiGroundingCitation`:
  - `tier: "tier1_guideline" | "tier2_peer_reviewed"`
  - `sourceLabel: string` (ex.: `"PubMed / NCBI"`, `"Ministério da Saúde / PCDT"`, `"NEJM"`, `"Cochrane"`)
  - `citedExcerpt?: string`
- Expandir `AiGroundingSource["kind"]`:
  - `"curated_protocol" | "web_evidence" | "ai_suggestion"`

#### 1.2 Índice Curado Somente-Leitura para o Servidor (`server/src/data/clinicalCatalogIndex.ts` + script gerador)
- **[Decisão Arquitetural — Isolamento do Container `server/`]:** O script determinístico `scripts/build-server-catalog-index.mjs` (acionado via `npm run catalog:build` na raiz) gera e versiona `server/src/data/generatedCatalogIndex.json` no git, com um teste de paridade em Vitest garantindo zero drift contra `src/data/*`. Assim `server/Dockerfile` e `server/Dockerfile.dockerignore` permanecem 100% isolados de `src/` (habilitando `resolveJsonModule: true` em `tsconfig.server.json` para embutir/copiar o JSON em `dist-server/`).
- Conteúdo compacto somente-leitura do índice:
  - **57 protocolos A–Z + 6 urgências:** `id`, `name`, `category`, `icd10`, `ageGroup`, `regimenSummary`, `medications` (DCB, apresentação, posologia, regime), `redFlags`, `exams`.
  - **610 medicamentos unificados:** `name`, `activeIngredient`, `presentation`, `route`, `defaultQuantity`, `defaultPosology`, `regime` (`simples` | `antimicrobiano` | `controle_especial`).
  - **50 medicamentos pediátricos (`PEDIATRIC_MEDICATIONS`):** `id` (`pediatricMedId`), `name`, `presentation`, `concentrationMgPerMl`, `doseMgPerKg`, `maxDoseMg`, `frequency`, `route`, `unitType`, `defaultDays`, `isSpecialControl`.
  - **9 guias SUS (`SUS_DOCUMENTS_CATALOG`):** `id`, `shortTitle`, `system`, `category`, `defaultSigtap`, `requiredFields`.
  - **114 escores CDSS (`manifest.json`):** `id`, `acronym`, `name`, `specialty`, `keywords`, `inputFieldKeys`.

#### 1.3 Loop Multi-Step Stateless (`store: false`) & Roteamento de Modelos (`geminiChatService.ts`)
- **Seleção de modelo:**
  - `reasoningMode === "deep"` → `GEMINI_DEEP_MODEL = "gemini-4-neon"` com `generation_config: { thinking_level: "medium", max_output_tokens: 4096 }`.
  - `reasoningMode === "fast"` (padrão) → `GEMINI_CLINICAL_MODEL = "gemini-4-hydrogen"` com `generation_config: { thinking_level: "low", max_output_tokens: 4096 }`.
  - Quota: `fast` consome 1 unidade mensal; `deep` consome 2 unidades mensais (contabilizado na reserva atômica `Reserve -> Commit / Refund`).
- **Tools de Consulta Server-Side (executadas internamente no loop):**
  - `lookup_curated_protocols(query, ageGroup?)`
  - `lookup_medication_catalog(query, regime?)`
  - `lookup_pediatric_medications(query)`
  - `lookup_sus_forms(query)`
  - `lookup_clinical_scores(query)`
- **Loop Stateless (máx. 3 iterações):**
  1. Envia `steps` acumulados com `store: false`, `stream: true`.
  2. Se o modelo chamar uma **tool de consulta (`lookup_*`)**: emite SSE `status` (*"Consultando protocolos PresCMed…"*), executa a busca determinística em memória no servidor, anexa `function_call` + `function_result` aos `steps` locais e inicia a próxima volta do stream (tudo dentro da mesma resposta SSE HTTP, sem `store: true`).
  3. Se o modelo chamar uma **tool A2UI de proposta (`propose_*`)**: valida com Zod + sanitizadores YMYL.
     - **Fim dos descartes silenciosos:** Coerções seguras (ex.: `durationDays <= 0` → `undefined`, strings numéricas → number quando seguro) são aplicadas antes da rejeição. Se ainda assim falhar Zod, o servidor envia o erro estruturado de validação como `function_result` para o modelo corrigir em 1 tentativa de auto-reparo; se falhar novamente, emite um aviso claro em texto/SSE em vez de sumir silenciosamente.
     - Se o modelo emitir `propose_*` sem nenhum `text_delta` prévio, o servidor garante uma síntese clínica objetiva baseada no `clinicalRationale` / resumo do card (em vez de frase genérica).

#### 1.4 Busca Web Segura com Allowlist Científica Estrita (`server/src/services/evidenceAllowlist.ts`)
- Quando `enableGrounding === true`:
  - Adiciona `{ type: "google_search" }` às tools e injeta diretiva de sistema obrigando consultas focadas em literatura revisada por pares e diretrizes oficiais, exigindo indicação do ano/sociedade da evidência e proibindo extrapolar dados não sustentados.
  - Emite SSE `status` (`phase: "web_search"`, `"Pesquisando diretrizes e literatura médica…"`).
  - **Resolução Segura de Redirects do Grounding (`[Decisão Arquitetural]`):** Quando o Gemini retorna URLs opacas de `https://vertexaisearch.cloud.google.com/grounding-api-redirect/...`, o BFF executa resolução bounded server-side (`HEAD` com `redirect: "manual"`, timeout `2500 ms`, máx. 8 URLs em paralelo, estritamente restrito ao host `vertexaisearch.cloud.google.com`, rejeitando destinos não-HTTPS ou IPs privados/loopback) para inspecionar o `Location` canônico contra a allowlist de hostname + path e enviar a URL real e legível ao cliente. Redirects que não puderem ser resolvidos ou cujo destino final estiver fora da allowlist são descartados.
  - **Filtro determinístico de citações (`classifyClinicalCitationUrl(url)`):**
    - Valida protocolo `https://` estrito e compara `hostname` (match exato ou subdomínio `.domain`) + path quando exigido:
      - **Tier 1 (`tier1_guideline`):** `gov.br` (restrito a paths/subdomínios de saúde: `saude`, `conitec`, `anvisa`, `inca`, `bvsms`, `sus`), `bvsms.saude.gov.br`, `who.int`, `cdc.gov`, `nice.org.uk`, `fda.gov`, `ema.europa.eu`, `portal.cfm.org.br`, `cfm.org.br`, `cardiol.br`, `sbp.com.br`, `sbpt.org.br`, `febrasgo.org.br`, `amib.org.br`, `sbim.org.br`, `diabetes.org.br`, `sbn.org.br`, `sbot.org.br`, `idsociety.org`, `kdigo.org`, `heart.org`, `escardio.org`, `ersnet.org`, `ginasthma.org`, `goldcopd.org`, `diabetesjournals.org`, `aap.org`, `acog.org`.
      - **Tier 2 (`tier2_peer_reviewed`):** `pubmed.ncbi.nlm.nih.gov`, `pmc.ncbi.nlm.nih.gov`, `ncbi.nlm.nih.gov`, `cochranelibrary.com`, `nejm.org`, `thelancet.com`, `jamanetwork.com`, `bmj.com`, `scielo.br`, `scielo.org`, `annals.org`, `nature.com`, `uptodate.com`, `dynamed.com`, `ahajournals.org`, `ersjournals.com`, `aappublications.org`, `academic.oup.com`, `sciencedirect.com`, `springer.com`.
    - Qualquer citação fora de Tier 1/2 é **descartada** e contabilizada em `filteredOutCount`.
    - Se `enableGrounding === true` e restarem `0` citações aprovadas, emitir evento `grounding_warning`: *"Nenhuma fonte de diretriz oficial ou periódico revisado por pares foi confirmada para esta consulta. Verifique em diretrizes/bula antes de adotar conduta."*
  - **Separação pesquisa vs prescrição:** Qualquer `PrescriptionDraftCardPayload` ou `ExamOrderCardPayload` emitido em um turno com `enableGrounding === true` (e sem match em protocolo curado PresCMed) recebe `groundingSource.kind = "web_evidence"` e exibe badge âmbar/esmeralda explícito *"Baseado em busca web — conferir bula/protocolo"* no card, exigindo conferência visual do médico antes de aplicar.

---

### Onda 2 — Prescrições Editáveis, Importação Completa & UX do Chat

1. **Prescrição com Operações Completas (`propose_prescription_draft`):**
   - Adicionar `mode: "append" | "replace" | "update_items" | "remove_items"`, `removeItemIds?: string[]` e `targetItemId?: string` por item.
   - **[Decisão Arquitetural — Travas YMYL na Edição Inline e Remoção]:**
     - Para fármacos pediátricos **mapeados** em `PEDIATRIC_MEDICATIONS` (`curatedPed`), `doseCalculatedText` e `instructions` permanecem **somente-leitura** no card (calculados deterministicamente por `calculatePediatricDose(curatedPed, patient.weightKg)`), permitindo edição inline apenas de `quantity` e `durationDays` — garantindo que `"Sem peso, sem dose"` e o motor pediátrico nunca sejam burlados no card.
     - Quando `mode === "remove_items"`, o schema aceita `items: []` desde que `removeItemIds.length >= 1`, e remoções puras **não** são bloqueadas por `missingWeightBlock` (remover item não calcula dose).
     - Para `mode === "append" | "replace"` quando já há itens na receita, mostra alternador compacto *Adicionar à receita* vs *Substituir receita*; para `mode === "update_items"` ou `"remove_items"`, exibe banner explícito da operação (*Atualizar N item(ns)* / *Remover N item(ns)*) com a lista alvo.
   - Em `PrescriptionCardView` (`AiAssistantCards.tsx` modularizado em subcomponentes `<= 600` linhas):
     - Cada item tem checkbox de inclusão + botão discreto *Editar* para ajuste inline dos campos permitidos antes de aplicar.
     - Ações: **Aplicar na Receita** e botão secundário **Aplicar e ir para Folha A4**.
     - **Desfazer (Undo):** `ClinicalSessionContext` mantém o último snapshot pré-IA (`undoLastAiAction`, expirável em 10s ou na próxima alteração manual), renderizando botão *"Desfazer"* no `AiToastSlot`.
   - **Travas YMYL 100% preservadas:** `"Sem peso, sem dose"`, HITL #1 (pediátrico não mapeado), HITL #2 (conflito de alergia com reatividade cruzada), catraca unidirecional RDC 471/2021 & Portaria 344/98, vírgula decimal sem ponto de milhar.
2. **Importação Multimodal Completa (`DocumentImportCardView`):**
   - **[Decisão Arquitetural — Destino Seguro de Exames Extraídos]:** Exames já realizados/laudados (`resultSummary` preenchido) **nunca** são mesclados em `selectedExams` (que gera pedido de novos exames). O card oferece checkboxes independentes conforme os blocos com `verifiedExcerpts`:
     1. **Dados do Paciente** (alergias Append-Only + conflito destacado).
     2. **Medicamentos Extraídos** (passam obrigatoriamente por `validatePrescriptionDraftCard` — com bloqueio de peso pediátrico, alergia HITL #2 e classificação sanitária!).
     3. **Pedidos de Exames Pendentes** (`extractedExams` *sem* `resultSummary`) → `actions.mergeExams`.
     4. **Resultados de Exames Laudados** (`extractedExams` *com* `resultSummary`) → opção para anexar em `referral.relevantExams` (resumo de exames relevantes), importar no leito ativo em `MOD-03` ou abrir resumo estruturado no Editor A4.
   - Mantém o bloqueio de conferência manual (`numericAck`) sempre que `isCriticalNumeric === true`.
3. **UX do Chat (`ClinicalAiAssistantPanel.tsx` + `src/utils/ai/safeMarkdown.tsx`):**
   - **Markdown Seguro:** Parser declarativo em React (sem `dangerouslySetInnerHTML`) suportando títulos `##`/`###`, negrito, itálico, listas ordenadas/não ordenadas, blocos de alerta e tabelas compactas.
   - **Seletor de Sessões Locais (Dexie v4):** Botão/popover no cabeçalho do painel listando as conversas locais (`sessions` de `useClinicalAiAssistant`) com título, data relativa, troca imediata (`selectSession`) e exclusão individual ou total.
   - **Barra de Controles Enxuta:** `PII Oculta`, `Fontes Web`, `Análise Profunda` (Neon), indicador de cota e indicador de etapa ao vivo (`status.label`) durante o streaming.
   - **Cartões de Citação Científica:** Exibem selo de nível (*Diretriz Oficial* / *Periódico Revisado*), título da fonte, link HTTPS canônico e aviso de `grounding_warning` quando aplicável.

---

### Onda 3 — Cobertura Total de Documentos (9 Guias SUS, Editor A4, Hospitalar Unificado & Escores)

1. **9 Guias Oficiais SUS (`propose_sus_form` + ponte em `ClinicalSessionContext`):**
   - Novo card `SusFormDraftCardPayload`: `{ cardType: "sus_form_draft"; docId: SusDocumentId; fields: Partial<SusFilledFormData>; lmeMedications?: LmeMedicationRow[]; verifiedExcerpts?: DocumentImportVerifiedExcerpt[]; clinicalRationale?: string; groundingSource?: AiGroundingSource }`.
   - **[Decisão Arquitetural — Trava Anti-Invenção SUS (`susSemDadosInventados`) & Merge]:**
     - Campos de identidade pessoal/PII (`patientName`, `patientCns`, `patientCpf`, `patientAddress`, `patientPhone`, etc.) são **sempre removidos** (stripped) deterministicamente pelo validador (com aviso discreto dos campos descartados).
     - Campos objetivos de laboratório/vigilância (`renalCreatinine`, `renalEtfg`, `sinanNumber`, `symptomsStartDate`, `gynecologyDum`) só são aceitos quando acompanhados de `verifiedExcerpts` literais ancorados na mensagem do médico ou no contexto do leito + checkbox HITL de conferência numérica; caso contrário, são descartados mantendo os campos regulatórios válidos (SIGTAP, procedimento, CID-10, justificativa anti-glosa, linhas LME).
     - Ao aplicar no `SusDocumentsFiller`, o merge **preenche apenas campos em branco por padrão**, oferecendo checkbox opcional *"Sobrescrever campos já preenchidos"* (`false` por padrão) + Undo de 1 clique.
   - `ClinicalSessionContext` ganha `pendingSusDraft` + `applySusFormDraft(docId, fields, { overwriteExisting })`: abre `#documents/sus` direto no formulário `docId` e aplica os campos validados.
2. **Editor A4 — Leitura e Revisão (`propose_free_document_a4`):**
   - `DocumentEditorView` sincroniza um resumo/texto atual (somente quando aberto) em um ref/estado leve acessível ao contexto da Nüwa (passado pelo `piiRedactor`).
   - `propose_free_document_a4` ganha `mode: "new" | "revise_current"`. Quando o médico pede *"melhore a redação deste laudo"* ou *"adicione uma seção de conclusão"*, a Nüwa gera a revisão estruturada em blocos JSON (zero HTML bruto, bloqueio absoluto de receituário médico e redação automática de CID-10 em declarações/atestados) e aplica no Editor A4 com Undo.
3. **Módulo Hospitalar Unificado (`propose_hospital_action` + `HospitalBedChatAndSciencePanel.tsx`):**
   - **[Decisão Arquitetural — Contrato `propose_hospital_action` & Persistência por Leito]:**
     - Contrato estruturado `HospitalActionCardPayload`: `{ cardType: "hospital_action"; bedId?: string; wardAndBed?: string; evolutionAppendText?: string; conductUpdateText?: string; addPendingItems?: string[]; completePendingItems?: string[]; clinicalRationale?: string; groundingSource?: AiGroundingSource }`.
     - `pendingItemsList` mantém formato retrocompatível `string[]` no Dexie (`completePendingItems` remove os itens correspondentes por match normalizado; Undo restaura o snapshot exato do leito).
     - **Receitas e pedidos de exames de alta** continuam emitindo os cards canônicos `propose_prescription_draft` e `propose_exam_order` (reutilizando 100% das travas YMYL pediátricas, de alergia e sanitárias sem duplicação!).
     - O histórico de `#hospital/ia` permanece persistido por leito em `HospitalBedPatientRecord.chatMessages`, estendendo `HospitalBedChatMessage` de forma retrocompatível com `cards?: A2uiCardPayload[]` e `citations?: AiGroundingCitation[]`.
   - **Mesmo motor Gemini:** `HospitalBedChatAndSciencePanel` (`#hospital/ia`) passa a usar o fluxo compartilhado de streaming com `surface: "hospital_bed"` e o contexto anônimo do leito ativo (`activeBed`).
     - No modo **Assistente do Leito**: Gemini recebe evolução, tendências laboratoriais, escores seriados, alergias, conduta atual e pendências, respondendo à pergunta real do médico e podendo emitir `propose_hospital_action`, `propose_prescription_draft` ou `propose_exam_order`.
     - No modo **Agente Science**: liga automaticamente `enableGrounding: true` (allowlist científica estrita) + `reasoningMode: "deep"` opcional, retornando diretrizes reais com citações Tier 1/2.
     - **Ditado por voz real:** Substitui o botão simulado `"Live API (Voz)"` pelo gravador clínico `audioRecorder.ts` → `/api/v1/ai/transcribe` (`gemini-3.5-transcribe`), mantendo fallback claro quando offline.
     - **Fallback offline transparente:** Se offline ou sem login/consentimento LGPD IA, exibe aviso claro e mantém o resumo determinístico local (`generateBedCopilotResponse`) como modo offline explícito — nunca fingindo ser IA em nuvem.
   - A Nüwa global (`Alt+N`) também enxerga `activeBed` sempre que `activeTab === "hospital"`, permitindo trabalhar no leito a partir de qualquer sub-aba hospitalar.
4. **Escores Clínicos (`propose_clinical_score`):**
   - Novo card `ClinicalScoreCardPayload`: `{ cardType: "clinical_score"; calculatorId: string; acronym: string; name: string; rationale: string; suggestedInputs?: Record<string, string | number | boolean> }`.
   - Validador verifica se `calculatorId` existe no `scoreboardManifest` real (`114` calculadoras). Ao clicar **"Abrir Calculadora"**, navega para `#scores` selecionando o escore exato (e pré-aplicando parâmetros sugeridos validados quando suportado, ou exibindo os valores extraídos para conferência rápida), além de oferecer ponte para registrar no leito hospitalar ativo.

---

## 6. O Que Fica a Cargo do Construtor (Detalhes de Implementação)

- Quebra modular exata de novos arquivos em `src/components/ai/` (ex.: `AiPrescriptionCard.tsx`, `AiDocumentImportCard.tsx`, `AiExtendedCards.tsx`, `AiSessionPicker.tsx`) e `server/src/services/` para manter estritamente todo arquivo `src/**/*.{ts,tsx} <= 600` linhas e `ai-assistant` fora do precache PWA.
- Estratégia exata de debounce/snapshot da pilha de Undo de 1 clique em `ClinicalSessionContext`.
- Detalhes de estilização Tailwind/OKLCH do Markdown seguro e badges de Tier 1/2, desde que sigam 100% `DESIGN.md` v8.0.0 e WCAG 2.2 AA/AAA.
- Nomes exatos dos novos arquivos de teste em `src/__tests__/` e `server/__tests__/` (desde que incluam casos adversariais para cada trava YMYL, allowlist de domínios, anti-invenção SUS e zero-PHI).

---

## 7. Portões de Verificação por Onda

| Onda | Portões Obrigatórios |
| :--- | :--- |
| **Onda 0** | `npm run check` (`0` erros Biome), `npm run lint`, `npm run test`, `npm --prefix server run lint && npm --prefix server run test`, `npm run build && npm run verify:dist`, re-auditoria visual `1440×900` e `390×844` confirmando 0 sobreposições na Nüwa acoplada, breadcrumbs hospitalares, cabeçalho/catálogo SUS e zoom `100%` da `FolhaA4`. |
| **Onda 1** | Testes unitários e adversariais em `server/__tests__/`: loop multi-step stateless (`store: false`), roteamento `gemini-4-hydrogen` vs `gemini-4-neon`, paridade de `generatedCatalogIndex.json` com `PEDIATRIC_MEDICATIONS`/`UNIFIED_CLINICAL_PROTOCOLS`, auto-reparo de erro Zod, e testes adversariais da allowlist web (bloqueando `http://`, blogs leigos, subdomínios falsos como `pubmed.ncbi.nlm.nih.gov.evil.com`, e emitindo `grounding_warning` quando 0 fontes passam). |
| **Onda 2** | Testes em `src/__tests__/`: edição inline no card de prescrição, `append` vs `replace` vs `update_items` vs `remove_items`, Undo de 1 clique, travas YMYL (`"Sem peso, sem dose"`, alergia HITL #2, Portaria 344/98, RDC 471/2021) tanto na prescrição quanto nos medicamentos de `DocumentImportCardView`, renderização Markdown sem XSS e troca de sessões Dexie v4. |
| **Onda 3** | Testes em `src/__tests__/` e `server/__tests__/`: preenchimento de Guias SUS respeitando `susSemDadosInventados` (zero PII/lab fabricado), revisão no Editor A4 bloqueando receituário e CID-10 sem consentimento, chat hospitalar integrado ao Gemini com fallback offline honesto, e abertura validada de Escores CDSS + `verify:dist` garantindo `ai-assistant` fora de `dist/sw.js`. |
