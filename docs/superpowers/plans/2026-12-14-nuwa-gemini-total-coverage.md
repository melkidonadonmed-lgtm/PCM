# Estabilização da `main`, Nüwa Gemini Híbrida, Cobertura Total de Documentos & Busca Científica Segura — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Corrigir todas as regressões visuais, de navegação e de higiene da `main` (Onda 0) e evoluir o ecossistema de IA do PresCMed (Ondas 1–3) para um motor Gemini 4 híbrido (`gemini-4-hydrogen` / `gemini-4-neon`) com consulta real aos catálogos curados, busca web restrita a fontes médicas de alto nível e atuação estruturada em todos os documentos clínicos (Receitas, Exames, Atestados/Encaminhamentos, Editor A4, Importação completa, 9 Guias SUS, Módulo Hospitalar unificado e 114 Escores CDSS).

**Architecture:** Agente clínico em 2 camadas: o BFF isolado (`server/`, Hono + `@google/genai`) executa um loop multi-step stateless (`store: false`, máx. 3 voltas) consultando um índice somente-leitura versionado dos catálogos curados (`610` meds, `57` protocolos + `6` urgências, `50` pediátricos, `9` guias SUS, `114` escores) e filtrando citações web por uma allowlist científica determinística (Tier 1 diretrizes/órgãos oficiais + Tier 2 periódicos revisados por pares) com resolução segura de redirects `vertexaisearch`. No cliente (`src/`), o `ClinicalSessionContext` entrega contexto zero-PII de todos os módulos ativos, valida cada card A2UI com travas YMYL/HITL determinísticas, oferece edição inline + Undo de 1 clique e unifica a Nüwa global com o chat do Módulo Hospitalar (`#hospital/ia`) mantendo fallback offline honesto.

**Tech Stack:** TypeScript `7.0.2` (client) / `~5.8.2` (server), React `19.3.1`, Vite `8.4.1` (Rolldown), Tailwind CSS `4.3.5`, Dexie `4.4.7`, Vitest `5.1.2`, Biome `2.6.9`, Hono `5.0.1`, `@google/genai ^3.9.0`, Zod `^4.6.7`.

**Spec:** [docs/superpowers/specs/2026-12-14-nuwa-gemini-total-coverage-design.md](../specs/2026-12-14-nuwa-gemini-total-coverage-design.md)

## Global Constraints

- **Offline-First SPA Isolation:** `src/` funciona 100% offline sem login; nunca importar `@google/genai`, `firebase-admin`, `hono`, `busboy`, `mammoth`, `express`, `dotenv` ou `motion` em `src/`.
- **Zero Retention & Zero PHI:** 100% das chamadas `ai.interactions.create()` usam `store: false`; nunca enviar `name`, `documentNumber`, `cns`, `phone`, `address` ou `motherName` em `clinicalContext` nem logar conteúdo clínico no servidor.
- **YMYL Clinical Locks:** `"Sem peso, sem dose"` em pediatria (com HITL #1 para itens não mapeados e campos `doseCalculatedText`/`instructions` somente-leitura para `curatedPed`); mg com vírgula decimal e zero separador de milhar (`"7,5 mg"`, `"1000 mg"`); CID-10 em atestados sempre `includeCID: false` com redação determinística; catraca sanitária unidirecional RDC 471/2021 e Portaria 344/98; anti-invenção SUS (`susSemDadosInventados`).
- **Single-Source Physical A4:** `FolhaA4` (`794×1123 px`, sempre `#FFFFFF`, zero `sm:`/`md:`/`dark:` internos, `html2canvas-pro` preservado).
- **Bundle & File Ceilings:** Todo `src/**/*.{ts,tsx} <= 600` linhas; `src/styles/ai-acrylic.css <= 220` linhas; `ai-assistant`, `vendor-firebase` e `vendor-canvg` estritamente fora do precache `dist/sw.js` (`npm run verify:dist` verde); ícones apenas via `<Icon name="..." />`.
- **Server Container Isolation:** `server/Dockerfile` e `server/Dockerfile.dockerignore` nunca copiam `src/`; o índice de catálogo é pré-gerado e versionado em `server/src/data/generatedCatalogIndex.json` com teste de paridade.

## Review Focus

- **Redirect SSRF / Host Spoofing na Busca Web:** URLs `vertexaisearch.cloud.google.com` redirecionando para IP privado (`127.0.0.1`, `169.254.169.254`), protocolo `http://`, subdomínio falso (`pubmed.ncbi.nlm.nih.gov.evil.com`) ou página `gov.br` fora de saúde (`gov.br/receitafederal`) devem ser rejeitadas deterministicamente (exercitado na **Task 4**).
- **Edição Inline Pediátrica vs. Remoção Sem Peso:** Em paciente pediátrico com peso, `PrescriptionCardView` deve impedir alteração livre de dose/instruções em fármaco mapeado (`curatedPed`); em paciente pediátrico *sem* peso, `mode: "remove_items"` com `items: []` deve ser permitido enquanto `append`/`replace`/`update_items` continuam bloqueados (exercitado na **Task 7**).
- **Exames Já Laudados na Importação Multimodal:** Um PDF de hemograma com `resultSummary` preenchido nunca pode ser enviado para `selectedExams` (Pedido de Exames), apenas para `referral.relevantExams` / leito hospitalar / Editor A4 (exercitado na **Task 7**).
- **Campos Laboratoriais Fabricados em Guias SUS:** `propose_sus_form` trazendo `renalCreatinine` ou `patientCns` sem `verifiedExcerpts` literal deve descartar esses campos preservando SIGTAP/CID-10/justificativa, e nunca sobrescrever campos já digitados manualmente sem opt-in explícito (exercitado na **Task 9**).
- **Troca de Leito ou Perda de Conexão Mid-Stream em `#hospital/ia`:** Alternar o leito ativo durante streaming SSE deve abortar o stream do leito anterior sem gravar resposta no leito novo, e modo offline/sem login deve acionar fallback local rotulado claramente sem fingir resposta Gemini (exercitado na **Task 10**).

## File Structure

| Arquivo | Ação | Responsabilidade Única |
| :--- | :---: | :--- |
| `src/contexts/AiAssistantUiContext.tsx` | Modificar | Expor `layoutMode: "drawer" \| "docked"` e `setLayoutMode` fora de `ClinicalSessionContext`. |
| `src/App.tsx` | Modificar | Aplicar reflow lateral `lg:pr-[436px]` quando Nüwa estiver `docked` e ligar pontes SUS/Hospital/Editor/Undo no `ClinicalSessionBridge`. |
| `src/styles/globals.css` | Modificar | Corrigir `flex: 0 0 auto` em `.breadcrumbsList li` para zero colisão no mobile `390px`. |
| `src/components/documento/FolhaA4.tsx` | Modificar | Limitar viewport de inspeção `100%` (`max-h-[72dvh] overflow-auto`) com rolagem X/Y contida e toggle confiável. |
| `src/components/sus/SusSheetPreviewAndActionsColumn.tsx` | Modificar | Corrigir `min-w-0 flex-1` e quebra de título no `SusFormHeaderBar`. |
| `src/components/sus/SusCatalogListView.tsx` | Modificar | Remover `<button>` aninhado dentro de `role="button"` usando `<article>` + botões irmãos. |
| `src/components/prescription/PatientQuickCard.tsx` | Modificar | Ajustar placeholder mobile de peso (`"Peso"`). |
| `src/components/ClinicalDocumentsHub.tsx` | Modificar | Evitar truncamento agressivo de abas com badges em `390px`. |
| `biome.jsonc` & arquivos com erro de lint | Modificar | Zerar `npm run check` (Biome) sem mascarar regras em `src/`/`server/`. |
| `src/services/cloud/firebaseClient.ts` & `src/services/api/apiClient.ts` | Modificar | Inicialização lazy opcional de `firebase/app-check` via `VITE_FIREBASE_APP_CHECK_SITE_KEY` + suporte aos novos eventos SSE (`status`, `grounding_warning`). |
| `shared/contracts/ai.ts` | Modificar | Contratos v2: `reasoningMode`, `surface`, `clinicalContext` expandido zero-PII, `status`/`grounding_warning`, `AiGroundingCitation` com `tier`, `PrescriptionDraftCardPayload` multi-modo, `SusFormDraftCardPayload`, `HospitalActionCardPayload`, `ClinicalScoreCardPayload`. |
| `scripts/build-server-catalog-index.mjs` | Criar | Extrator determinístico dos 5 catálogos curados para `server/src/data/generatedCatalogIndex.json`. |
| `server/src/data/generatedCatalogIndex.json` | Criar | Índice somente-leitura versionado de protocolos, medicamentos, pediatria, SUS e escores. |
| `server/src/data/clinicalCatalogIndex.ts` | Criar | Funções de busca determinística server-side sobre o índice curado (`lookup_*`). |
| `server/src/services/evidenceAllowlist.ts` | Criar | Classificador Tier 1/2 + resolvedor bounded/anti-SSRF de redirects `vertexaisearch.cloud.google.com`. |
| `server/src/services/chatToolSchemas.ts` | Modificar | Schemas Zod v2 (coerções seguras, tools `lookup_*` + 8 tools `propose_*`, validação zero-PII de `clinicalContext`). |
| `server/src/services/geminiChatService.ts` | Modificar | Roteamento `gemini-4-hydrogen` / `gemini-4-neon`, loop multi-step stateless (`store: false`, máx. 3 voltas), auto-reparo Zod (1 tentativa), eventos SSE `status`/`grounding_warning` e filtro allowlist. |
| `server/src/services/quotaService.ts` & `server/src/routes/chatRoutes.ts` | Modificar | Suporte a peso de cota (`costUnits: 1` fast / `2` deep) na reserva atômica `Reserve -> Commit / Refund`. |
| `src/contexts/ClinicalSessionContext.tsx` | Modificar | Ações `updatePrescriptionItems`, `removePrescriptionItems`, `applySusFormDraft`, `applyHospitalAction`, `openScoreCalculator`, `editorExcerptRef` e pilha de `Undo` de 1 clique. |
| `src/utils/ai/aiSessionStorage.ts` & `src/hooks/useClinicalAiAssistant.ts` | Modificar | `deleteLocalAiSession`, `reasoningMode`, `streamStatus`, `groundingWarning`, montagem do `clinicalContext` zero-PII + PII-redacted. |
| `src/utils/ai/a2uiClinicalValidator.ts` | Modificar | Validação para `remove_items`/`update_items`, `sus_form_draft` (`susSemDadosInventados`), `hospital_action`, `clinical_score` e `web_evidence` grounding label. |
| `src/utils/ai/safeMarkdown.tsx` | Criar | Parser declarativo React seguro de Markdown clínico (zero `dangerouslySetInnerHTML`). |
| `src/components/ai/AiPrescriptionCard.tsx` | Criar | Card de prescrição com seleção/edição inline (pediatria mapeada read-only), `append`/`replace`/`update`/`remove`, abrir A4 e Undo. |
| `src/components/ai/AiDocumentImportCard.tsx` | Criar | Card de importação completa separando paciente, medicamentos (via validador YMYL), pedidos de exames e resultados laudados. |
| `src/components/ai/AiExtendedCards.tsx` | Criar | Cards de `sus_form_draft`, `hospital_action` e `clinical_score`. |
| `src/components/ai/AiSessionPicker.tsx` | Criar | Seletor popover de conversas locais (Dexie v4) com troca e exclusão individual. |
| `src/components/ai/AiAssistantCards.tsx` & `src/components/ai/ClinicalAiAssistantPanel.tsx` | Modificar | Orquestrar sub-cards (`<= 600` linhas), Markdown seguro, `AiSessionPicker`, toggle *Análise Profunda*, status ao vivo e citações Tier 1/2. |
| `src/components/SusDocumentsFiller.tsx` | Modificar | Consumir `pendingSusDraft` do `ClinicalSessionContext` respeitando merge não-destrutivo por padrão + Undo. |
| `src/components/DocumentEditorView.tsx` | Modificar | Publicar trecho atual do documento aberto em `editorExcerptRef` (zero re-render) e suportar revisão com Undo. |
| `src/core/domain/clinicalEntities.ts` | Modificar | Estender `HospitalBedChatMessage` retrocompatível com `cards?` e `citations?`. |
| `src/components/hospital/HospitalBedChatAndSciencePanel.tsx` & `HospitalWardModuleView.tsx` | Modificar | Conectar `#hospital/ia` ao motor Gemini real (`surface: "hospital_bed"`), *Agente Science* com allowlist web, ditado `gemini-3.5-transcribe` e fallback offline honesto. |

---

## Onda 0 — Estabilização da `main`, Correções Visuais & Higiene

### Task 1: Corrigir Regressões Visuais & Interativas Auditadas em Desktop (`1440×900`) e Mobile (`390×844`)

**Files:**
- Modify: `src/contexts/AiAssistantUiContext.tsx:4-80`
- Modify: `src/components/ai/ClinicalAiAssistantPanel.tsx:16-189`
- Modify: `src/App.tsx:409-517`
- Modify: `src/styles/globals.css:218-245`
- Modify: `src/components/documento/FolhaA4.tsx:114-165`
- Modify: `src/components/sus/SusSheetPreviewAndActionsColumn.tsx:37-89`
- Modify: `src/components/sus/SusCatalogListView.tsx:125-210`
- Modify: `src/components/prescription/PatientQuickCard.tsx:102-136`
- Modify: `src/components/ClinicalDocumentsHub.tsx:107-230`
- Test: `src/__tests__/onda0VisualRegressions.test.tsx`

**Interfaces:**
- Consumes: `useAiAssistantUi()` em `src/contexts/AiAssistantUiContext.tsx`
- Produces: `AiAssistantUiContextValue` ampliado com `layoutMode: "drawer" | "docked"` e `setLayoutMode: React.Dispatch<React.SetStateAction<"drawer" | "docked">>`

- [ ] **Step 1: Escrever o teste de regressão falhando (`src/__tests__/onda0VisualRegressions.test.tsx`)**

```tsx
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("Onda 0 — Regressões Visuais e Estruturais Pós-Merge", () => {
  it("expõe layoutMode em AiAssistantUiContext e aplica reflow lateral no workspace quando docked", () => {
    const ctxSrc = readFileSync(path.resolve("src/contexts/AiAssistantUiContext.tsx"), "utf8");
    const panelSrc = readFileSync(path.resolve("src/components/ai/ClinicalAiAssistantPanel.tsx"), "utf8");
    const appSrc = readFileSync(path.resolve("src/App.tsx"), "utf8");
    expect(ctxSrc).toContain("layoutMode");
    expect(ctxSrc).toContain("setLayoutMode");
    expect(panelSrc).toContain("top-[65px]");
    expect(appSrc).toContain("lg:pr-[436px]");
  });

  it("evita colisão de breadcrumbs mobile, botão aninhado no catálogo SUS, clipping no header SUS e overflow no zoom 100% da FolhaA4", () => {
    const globalsCss = readFileSync(path.resolve("src/styles/globals.css"), "utf8");
    const susList = readFileSync(path.resolve("src/components/sus/SusCatalogListView.tsx"), "utf8");
    const susHeader = readFileSync(path.resolve("src/components/sus/SusSheetPreviewAndActionsColumn.tsx"), "utf8");
    const folhaA4 = readFileSync(path.resolve("src/components/documento/FolhaA4.tsx"), "utf8");
    const quickCard = readFileSync(path.resolve("src/components/prescription/PatientQuickCard.tsx"), "utf8");

    expect(globalsCss).toMatch(/\.breadcrumbsList\s+li\s*\{[^}]*flex:\s*0\s+0\s+auto/);
    expect(susList).not.toContain('role="button"');
    expect(susHeader).toContain("min-w-0 flex-1");
    expect(folhaA4).toContain("max-h-[72dvh]");
    expect(quickCard).toContain('placeholder="Peso"');
  });
});
```

- [ ] **Step 2: Rodar o teste para confirmar que falha**

Run: `npx vitest run src/__tests__/onda0VisualRegressions.test.tsx`
Expected: FAIL (propriedades/classes ainda não aplicadas)

- [ ] **Step 3: Atualizar `AiAssistantUiContext.tsx`, `ClinicalAiAssistantPanel.tsx` e `App.tsx` para reflow do modo `docked`**

- Em `src/contexts/AiAssistantUiContext.tsx`: adicionar estado `layoutMode: "drawer" | "docked"` (default `"drawer"`) e `setLayoutMode` ao provider, mantendo isolamento fora de `ClinicalSessionContext`.
- Em `src/components/ai/ClinicalAiAssistantPanel.tsx`: ler `layoutMode`/`setLayoutMode` de `useAiAssistantUi()` e ajustar posição `docked` para `lg:top-[65px] lg:h-[calc(100dvh-65px)]`.
- Em `src/App.tsx`: criar um subcomponente fino interno ou ler `useAiAssistantUi()` em um wrapper do container principal (`WorkspaceLayoutShell`) para aplicar `lg:pr-[436px]` **apenas** quando `isAiOpen && layoutMode === "docked"`, sem fazer `App` inteiro re-renderizar `FolhaA4` ao abrir o drawer flutuante.

- [ ] **Step 4: Corrigir CSS de breadcrumbs, `SusFormHeaderBar`, `SusCatalogListView`, `FolhaA4` (`100%`), `PatientQuickCard` e `ClinicalDocumentsHub`**

- `src/styles/globals.css`: em `.breadcrumbsList li`, adicionar `flex: 0 0 auto; white-space: nowrap;`.
- `src/components/sus/SusSheetPreviewAndActionsColumn.tsx`: em `SusFormHeaderBar`, adicionar `min-w-0 flex-1` no flex interno e `min-w-0` no container de texto; trocar `truncate max-w-lg` por `line-clamp-2 sm:line-clamp-1`.
- `src/components/sus/SusCatalogListView.tsx`: trocar `<div role="button" tabIndex={0}>` por `<article>` mantendo o botão checkbox irmão (`onToggleDocSelection`) e um botão principal explícito (`onClick={() => onStartFillingSingle(doc.id)}`) sem aninhamento de controles interativos.
- `src/components/sus/SusInteractiveVectorSheet.tsx`: conferir a numeração de seções e campos da APAC Principal (evitando salto acidental de seção 3 → 5 ou campos 20 → 24 e quebra de `27 - UF` em 2 linhas, mantendo 100% dos campos oficiais testados em `formulariosOficiaisSus.test.tsx`).
- `src/components/documento/FolhaA4.tsx`: quando `inspecaoReal` for `true`, aplicar `max-h-[72dvh] overflow-auto custom-scrollbar` no container `molduraRef` e garantir `aria-pressed={inspecaoReal}` no botão `100%` / `Ajustar`.
- `src/components/prescription/PatientQuickCard.tsx`: trocar `placeholder="Ex.: Peso"` por `placeholder="Peso"`.
- `src/components/ClinicalDocumentsHub.tsx`: em `< 640px`, garantir `shrink-0 whitespace-nowrap` nos rótulos das abas com rolagem horizontal (`overflow-x-auto scrollbar-none`) para impedir `"En... Cardiologia"` / `"Atestado méd... 2d"`.

- [ ] **Step 5: Rodar testes afetados e validar limite de 600 linhas**

Run: `npx vitest run src/__tests__/onda0VisualRegressions.test.tsx src/__tests__/nuwaAcrylicFase2.test.tsx src/__tests__/susEditableVectorAndSync.test.tsx src/__tests__/uiFourAxesRefactorAudit.test.tsx`
Expected: PASS em todas as 4 suítes

- [ ] **Step 6: Commit**

```bash
git add src/contexts/AiAssistantUiContext.tsx src/components/ai/ClinicalAiAssistantPanel.tsx src/App.tsx src/styles/globals.css src/components/documento/FolhaA4.tsx src/components/sus/SusSheetPreviewAndActionsColumn.tsx src/components/sus/SusCatalogListView.tsx src/components/prescription/PatientQuickCard.tsx src/components/ClinicalDocumentsHub.tsx src/__tests__/onda0VisualRegressions.test.tsx
git commit -m "fix(ui,a4,sus): resolve docked Nuwa reflow, mobile breadcrumbs, SUS header/card markup, and A4 100% zoom viewport"
```

---

### Task 2: Higiene do Repositório (Biome `npm run check` Verde, `server` Tooling & App Check Opcional)

**Files:**
- Modify: `biome.jsonc`
- Modify: `tsconfig.server.json`
- Modify: `package.json`
- Modify: `src/services/cloud/firebaseClient.ts`
- Modify: `src/services/api/apiClient.ts`
- Modify: arquivos em `src/` apontados por `npm run lint:biome` / `npm run check`
- Test: `src/__tests__/etapa2FrontendFoundation.test.ts`

**Interfaces:**
- Consumes: `getFirebaseInstances()` em `src/services/cloud/firebaseClient.ts`
- Produces: `getOptionalAppCheckToken(): Promise<string | null>` em `src/services/cloud/firebaseClient.ts` (lazy-loaded apenas se `VITE_FIREBASE_APP_CHECK_SITE_KEY` existir; retorna `null` sem erro quando ausente)

- [ ] **Step 1: Instalar dependências do `server/` no ambiente e inspecionar diagnóstico exato do Biome**

Run: `npm --prefix server ci && npm --prefix server run lint && npm --prefix server run test`
Expected: `server` lint e `3` suítes (`17` testes) PASS

- [ ] **Step 2: Escrever teste unitário para `getOptionalAppCheckToken` opcional em `src/__tests__/etapa2FrontendFoundation.test.ts`**

Adicionar teste verificando que, sem `VITE_FIREBASE_APP_CHECK_SITE_KEY` e sem `VITE_FIREBASE_APP_CHECK_TOKEN`, `createApiClient()` não lança erro nem envia `X-Firebase-AppCheck`, e quando um provedor assíncrono `getAppCheckToken` retorna token válido, o header `X-Firebase-AppCheck` é enviado.

- [ ] **Step 3: Implementar `getOptionalAppCheckToken` lazy em `firebaseClient.ts` e plugar em `apiClient.ts`**

- Em `src/services/cloud/firebaseClient.ts`: adicionar `getOptionalAppCheckToken(): Promise<string | null>` que verifica `import.meta.env.VITE_FIREBASE_APP_CHECK_SITE_KEY?.trim()`; se vazio, retorna `null` imediatamente (zero download de `firebase/app-check`); se presente, faz `import("firebase/app-check")` lazy, inicializa `ReCaptchaV3Provider` uma única vez e retorna `(await getToken(appCheck, false)).token`.
- Em `src/services/api/apiClient.ts`: usar `VITE_FIREBASE_APP_CHECK_TOKEN` se definido, senão delegar para `getOptionalAppCheckToken()`.
- Em `tsconfig.server.json`: adicionar `"resolveJsonModule": true` em `compilerOptions`.
- Em `package.json`: adicionar `"catalog:build": "node scripts/build-server-catalog-index.mjs"` e `"verify:server": "npm --prefix server run lint && npm --prefix server run test"`.

- [ ] **Step 4: Zerar erros de `npm run check` (Biome) de forma cirúrgica**

- Em `biome.jsonc`: manter `!!**/public` ignorado (confirmar sintaxe exata do Biome 2.6.9 para que `public/formularios-sus-offline.html` e `public/favicon.svg` estáticos não gerem falsos erros) e corrigir os erros reais de lint/formatação em `src/` e `server/` (ex.: `noAssignInExpressions` em `hospitalMultimodalIngestor.ts`, `useIterableCallbackReturn` em `pepExportEngine.ts`, `noNonNullAssertion` em `renderSheetToPdf.ts`/`neurovascularEngine.ts`, formatação com `npm run check:write` respeitando os overrides de arquivos próximos de 600 linhas).

- [ ] **Step 5: Validar portão completo da Onda 0**

Run: `npm run check && npm run lint && npm run test && npm run verify:server && npm run build && npm run verify:dist`
Expected: PASS com `0` erros Biome, `0` erros TS, todos os testes verdes e `verify:dist` OK

- [ ] **Step 6: Commit**

```bash
git add biome.jsonc package.json tsconfig.server.json src/ server/
git commit -m "chore(quality,appcheck): fix Biome check errors, enable server JSON imports, and add optional lazy Firebase App Check"
```

---

## Onda 1 — Motor Gemini Híbrido, Catálogo Curado no Servidor & Allowlist Científica Estrita

### Task 3: Contratos Compartilhados v2 & Índice Curado Somente-Leitura para o Servidor

**Files:**
- Modify: `shared/contracts/ai.ts`
- Create: `scripts/build-server-catalog-index.mjs`
- Create: `server/src/data/generatedCatalogIndex.json`
- Create: `server/src/data/clinicalCatalogIndex.ts`
- Test: `src/__tests__/catalogIndexParity.test.ts`
- Test: `server/__tests__/catalogIndexLookup.test.ts`

**Interfaces:**
- Consumes: `src/data/medicationDatabase.ts`, `src/data/protocols/index.ts`, `src/data/pediatricMeds.ts`, `src/data/susDocumentsCatalog.ts`, `src/data/scores/manifest.json`
- Produces:
  - Em `shared/contracts/ai.ts`: `AiReasoningMode = "fast" | "deep"`, `AiChatSurface = "nuwa_global" | "hospital_bed"`, `AiCitationTier = "tier1_guideline" | "tier2_peer_reviewed"`, `AiGroundingCitation` (`title`, `url`, `tier`, `sourceLabel`, `citedExcerpt?`), `AiGroundingSource["kind"] = "curated_protocol" | "web_evidence" | "ai_suggestion"`, `AiPrescriptionEditMode = "append" | "replace" | "update_items" | "remove_items"`, `SusFormDraftCardPayload`, `HospitalActionCardPayload`, `ClinicalScoreCardPayload`, eventos SSE `status` e `grounding_warning`, e `AiClinicalContextSummary` expandido zero-PII.
  - Em `server/src/data/clinicalCatalogIndex.ts`: `lookupCuratedProtocols(query, ageGroup?)`, `lookupMedicationCatalog(query, regime?)`, `lookupPediatricMedications(query)`, `lookupSusForms(query)`, `lookupClinicalScores(query)`.

- [ ] **Step 1: Atualizar `shared/contracts/ai.ts` com todos os contratos v2 (zero deps Node/DOM)**

Adicionar de forma retrocompatível:
- `AiReasoningMode`, `AiChatSurface`, `AiCitationTier`, `AiStreamStatusPhase` (`"catalog_lookup" | "web_search" | "reasoning" | "drafting"`).
- Em `PrescriptionDraftCardPayload`: `mode?: AiPrescriptionEditMode`, `removeItemIds?: string[]`; em `AiPrescriptionDraftItem`: `targetItemId?: string`.
- Em `FreeDocumentA4CardPayload`: `mode?: "new" | "revise_current"`.
- Novos payloads: `SusFormDraftCardPayload`, `HospitalActionCardPayload`, `ClinicalScoreCardPayload`, adicionados à união `A2uiCardPayload`.
- Em `AiClinicalContextSummary`: `activePrescriptionItems?`, `selectedExams?`, `activeDocumentSummary?`, `activeHospitalBedContext?`.
- Em `AiChatStreamRequest`: `reasoningMode?: AiReasoningMode`, `surface?: AiChatSurface`.
- Em `AiSseEvent`: `{ event: "status"; data: { phase: AiStreamStatusPhase; label: string } }` e `{ event: "grounding_warning"; data: { message: string; filteredOutCount: number } }`.

- [ ] **Step 2: Escrever testes de paridade e busca falhando (`src/__tests__/catalogIndexParity.test.ts` e `server/__tests__/catalogIndexLookup.test.ts`)**

- `src/__tests__/catalogIndexParity.test.ts`: verifica que `server/src/data/generatedCatalogIndex.json` existe e bate 1:1 com a contagem e IDs de `UNIFIED_CLINICAL_PROTOCOLS` (`57`), `UNIFIED_MEDICATIONS` (`610`), `PEDIATRIC_MEDICATIONS` (`50`, incluindo `concentrationMgPerMl` exato), `SUS_DOCUMENTS_CATALOG` (`9`) e `scores/manifest.json` (`114`).
- `server/__tests__/catalogIndexLookup.test.ts`: testa `lookupCuratedProtocols("amigdalite")`, `lookupPediatricMedications("amoxicilina")` retornando `pediatricMedId` e `concentrationMgPerMl`, `lookupMedicationCatalog("clonazepam", "controle_especial")`, `lookupSusForms("alto custo lme")` e `lookupClinicalScores("curb 65")`.

- [ ] **Step 3: Rodar os testes para confirmar falha**

Run: `npx vitest run src/__tests__/catalogIndexParity.test.ts && npx --prefix server vitest run __tests__/catalogIndexLookup.test.ts`
Expected: FAIL (arquivos ainda não existem)

- [ ] **Step 4: Implementar `scripts/build-server-catalog-index.mjs`, gerar `generatedCatalogIndex.json` e criar `server/src/data/clinicalCatalogIndex.ts`**

- Usar `tsx` (já devDependency na raiz) ou loader ESM leve no script `scripts/build-server-catalog-index.mjs` para importar os catálogos canônicos de `src/data/*` e gravar JSON determinístico/ordenado em `server/src/data/generatedCatalogIndex.json`.
- Implementar `server/src/data/clinicalCatalogIndex.ts` com normalização NFD sem acento, ranking por match exato/token e limite de top-8 resultados compactos por chamada (para economizar tokens do Gemini).

- [ ] **Step 5: Gerar índice e rodar testes de paridade + lookup**

Run: `npm run catalog:build && npx vitest run src/__tests__/catalogIndexParity.test.ts && npm --prefix server run lint && npx --prefix server vitest run __tests__/catalogIndexLookup.test.ts`
Expected: PASS em todos

- [ ] **Step 6: Commit**

```bash
git add shared/contracts/ai.ts scripts/build-server-catalog-index.mjs server/src/data/generatedCatalogIndex.json server/src/data/clinicalCatalogIndex.ts src/__tests__/catalogIndexParity.test.ts server/__tests__/catalogIndexLookup.test.ts
git commit -m "feat(ai,catalog): add v2 shared AI contracts and read-only server clinical catalog index with parity tests"
```

---

### Task 4: Allowlist Científica Estrita & Resolvedor Anti-SSRF de Redirects (`evidenceAllowlist.ts`)

**Files:**
- Create: `server/src/services/evidenceAllowlist.ts`
- Test: `server/__tests__/evidenceAllowlist.test.ts`

**Interfaces:**
- Consumes: `AiGroundingCitation`, `AiCitationTier` de `shared/contracts/ai.ts`
- Produces:
  - `classifyClinicalCitationUrl(rawUrl: string): { allowed: true; tier: AiCitationTier; sourceLabel: string; canonicalUrl: string } | { allowed: false; reason: string }`
  - `resolveAndFilterCitations(rawCitations: Array<{ url: string; title?: string; citedExcerpt?: string }>, opts?: { fetchFn?: typeof fetch; timeoutMs?: number; maxResolutions?: number }): Promise<{ citations: AiGroundingCitation[]; filteredOutCount: number }>`

- [ ] **Step 1: Escrever suíte adversarial falhando (`server/__tests__/evidenceAllowlist.test.ts`)**

Cobrir obrigatoriamente os casos do **Review Focus**:
1. Aprova Tier 1: `https://www.gov.br/saude/pt-br/assuntos/pcdt`, `https://www.gov.br/conitec/...`, `https://www.gov.br/anvisa/...`, `https://www.who.int/...`, `https://www.nice.org.uk/...`, `https://portal.cfm.org.br/...`, `https://www.sbp.com.br/...`.
2. Aprova Tier 2: `https://pubmed.ncbi.nlm.nih.gov/12345678/`, `https://pmc.ncbi.nlm.nih.gov/articles/PMC1/`, `https://www.cochranelibrary.com/...`, `https://www.nejm.org/...`, `https://www.thelancet.com/...`, `https://www.scielo.br/...`.
3. Rejeita adversarialmente: `http://pubmed.ncbi.nlm.nih.gov/1` (não-HTTPS), `https://pubmed.ncbi.nlm.nih.gov.evil.com/x` (spoofing de subdomínio), `https://www.gov.br/receitafederal/pt-br` (`gov.br` fora de saúde), `https://blogmedicoaleatorio.com.br/dica`, `javascript:alert(1)`.
4. Redirect `https://vertexaisearch.cloud.google.com/grounding-api-redirect/abc` resolvido via `HEAD` (`redirect: "manual"`) para `Location: https://www.gov.br/saude/pcdt/asma` → aprovado com `url` canônica; redirect para `Location: http://169.254.169.254/latest/meta-data` ou `https://127.0.0.1/admin` ou `https://tuasaude.com/asma` → rejeitado e contabilizado em `filteredOutCount`.
5. Timeout no `HEAD` → descartado com segurança sem derrubar o stream.

- [ ] **Step 2: Rodar teste para confirmar falha**

Run: `npx --prefix server vitest run __tests__/evidenceAllowlist.test.ts`
Expected: FAIL (módulo ainda não existe)

- [ ] **Step 3: Implementar `server/src/services/evidenceAllowlist.ts`**

- Implementar allowlists exatas Tier 1 e Tier 2 da spec, validador de path de saúde para `gov.br`, guarda SSRF (rejeita `localhost`, IPv4/IPv6 literais, ranges privados e protocolos != `https:`), e `resolveAndFilterCitations` executando no máximo `maxResolutions = 8` `HEAD` concorrentes com `AbortSignal.timeout(2500)` exclusivamente para `hostname === "vertexaisearch.cloud.google.com"`.

- [ ] **Step 4: Rodar testes para confirmar aprovação**

Run: `npm --prefix server run lint && npx --prefix server vitest run __tests__/evidenceAllowlist.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add server/src/services/evidenceAllowlist.ts server/__tests__/evidenceAllowlist.test.ts
git commit -m "feat(ai-security): implement strict Tier 1/2 scientific citation allowlist with SSRF-safe Vertex redirect resolver"
```

---

### Task 5: Motor Gemini Híbrido, Loop Multi-Step Stateless (`store: false`), Auto-Reparo Zod & Quota Weight

**Files:**
- Modify: `server/src/services/chatToolSchemas.ts`
- Modify: `server/src/services/geminiMultimodalService.ts:1-20`
- Modify: `server/src/services/geminiChatService.ts`
- Modify: `server/src/services/quotaService.ts:50-265`
- Modify: `server/src/routes/chatRoutes.ts:60-165`
- Test: `server/__tests__/etapa4ChatStream.test.ts`
- Test: `server/__tests__/geminiMultiStepAndModes.test.ts`

**Interfaces:**
- Consumes: `clinicalCatalogIndex.ts` (`lookup_*`), `evidenceAllowlist.ts` (`resolveAndFilterCitations`), `shared/contracts/ai.ts`
- Produces:
  - `GEMINI_DEEP_MODEL = "gemini-4-neon"` em `server/src/services/geminiMultimodalService.ts`
  - `validateToolCallToCardDetailed(name, rawArgs, opts?)` em `server/src/services/chatToolSchemas.ts` retornando `{ ok: true; card: A2uiCardPayload; strippedFields?: string[] } | { ok: false; errorSummary: string }`
  - `QuotaService.reserveQuota(uid, { useGrounding?, costUnits?, now? })` suportando `costUnits = 1` (`fast`) ou `2` (`deep`) com commit/refund exatos.

- [ ] **Step 1: Escrever testes falhando em `server/__tests__/geminiMultiStepAndModes.test.ts`**

Testar:
1. `reasoningMode: "fast"` chama `gemini-4-hydrogen` (`thinking_level: "low"`, `costUnits: 1`); `reasoningMode: "deep"` chama `gemini-4-neon` (`thinking_level: "medium"`, `costUnits: 2` com refund de `2` em caso de falha).
2. Loop multi-step stateless (`store: false`): turno 1 Gemini chama `lookup_pediatric_medications({ query: "amoxicilina" })` → servidor emite SSE `status` (`phase: "catalog_lookup"`), executa busca em memória, envia turno 2 com `store: false` contendo `function_call` + `function_result` → Gemini emite `propose_prescription_draft` com `pediatricMedId` real → servidor emite `tool_card` e `text_delta` (nunca texto vazio).
3. Auto-reparo Zod: coerção segura de `durationDays: 0` → `undefined` sem descartar o card; falha real de schema (ex.: `propose_exam_order` sem `exams`) envia `function_result` de erro de volta ao modelo em 1 tentativa de reparo em vez de silenciar.
4. `enableGrounding: true` aplica `resolveAndFilterCitations`, marca cards sem protocolo curado como `groundingSource.kind = "web_evidence"`, e emite `grounding_warning` quando todas as citações retornadas forem de blogs leigos.
5. `parseChatStreamRequest` aceita `clinicalContext` expandido (itens da receita, exames, documento, leito) e descarta qualquer campo PII injetado (`patientName`, `patientCpf`, `patientCns`, `medicalRecordNumber`).
6. Novas tools `propose_sus_form`, `propose_hospital_action` e `propose_clinical_score` validadas (incluindo strip de campos PII/lab sem `verifiedExcerpts` em `propose_sus_form` e permissão de `items: []` quando `mode === "remove_items"` com `removeItemIds.length >= 1`).

- [ ] **Step 2: Rodar os testes para confirmar falha**

Run: `npx --prefix server vitest run __tests__/geminiMultiStepAndModes.test.ts`
Expected: FAIL

- [ ] **Step 3: Atualizar `chatToolSchemas.ts`, `quotaService.ts`, `geminiMultimodalService.ts`, `geminiChatService.ts` e `chatRoutes.ts`**

- `geminiMultimodalService.ts`: exportar `GEMINI_DEEP_MODEL = "gemini-4-neon"`.
- `quotaService.ts`: adicionar `costUnits: number` (default `1`) em `QuotaReservation` e `reserveQuota` / `computeReservedState` / `computeRefundedState` (mantendo 100% compatibilidade com chamadas existentes).
- `chatToolSchemas.ts`:
  - Expandir `clinicalContextSchema` com allowlist estrita zero-PII.
  - Declarar `GEMINI_LOOKUP_TOOLS` (`lookup_curated_protocols`, `lookup_medication_catalog`, `lookup_pediatric_medications`, `lookup_sus_forms`, `lookup_clinical_scores`) e expandir `GEMINI_A2UI_TOOLS` com `propose_sus_form`, `propose_hospital_action`, `propose_clinical_score`, `mode`/`removeItemIds`/`targetItemId` em `propose_prescription_draft`, e `mode` em `propose_free_document_a4`.
  - Implementar `validateToolCallToCardDetailed` (mantendo `validateToolCallToCard` como wrapper compatível) com coerções seguras e sanitização `susSemDadosInventados`.
- `geminiChatService.ts`:
  - Implementar loop stateless até 3 voltas mantendo `store: false`, acumulando `steps` locais (`user_input`, `model_output`, `function_call`, `function_result`), acumulando `usage` de todas as voltas, emitindo SSE `status`, executando `resolveAndFilterCitations` ao fim do stream quando `enableGrounding === true`, emitindo `grounding_warning` quando `citations.length === 0`, e anexando síntese textual curta caso o modelo emita `tool_card` sem `text_delta`.
- `chatRoutes.ts`: passar `costUnits: chatRequest.reasoningMode === "deep" ? 2 : 1` para `quotaService.reserveQuota` e logar `model` efetivo (zero PHI).

- [ ] **Step 4: Rodar toda a suíte do servidor**

Run: `npm --prefix server run lint && npm --prefix server run test`
Expected: PASS em todas as suítes (`apiFoundation`, `etapa3Multimodal`, `etapa4ChatStream`, `catalogIndexLookup`, `evidenceAllowlist`, `geminiMultiStepAndModes`)

- [ ] **Step 5: Commit**

```bash
git add server/src/ server/__tests__/
git commit -m "feat(ai-bff): add hybrid Hydrogen/Neon engine, stateless multi-step catalog loop, Zod self-repair, and grounded allowlist"
```

---

## Onda 2 — Prescrições Editáveis, Importação Completa & UX do Chat

### Task 6: Expandir `ClinicalSessionContext` (Contexto Zero-PII, Operações de Receita, Pontes SUS/Hospital/Editor/Score & Undo) + `apiClient` / `useClinicalAiAssistant`

**Files:**
- Modify: `src/contexts/ClinicalSessionContext.tsx`
- Modify: `src/App.tsx`
- Modify: `src/services/api/apiClient.ts:42-96`
- Modify: `src/utils/ai/aiSessionStorage.ts`
- Modify: `src/hooks/useClinicalAiAssistant.ts`
- Modify: `src/components/layout/AppGlobalModalsAndOverlays.tsx` (exibir botão *"Desfazer"* no `kitToast` quando `canUndoAiAction`)
- Test: `src/__tests__/clinicalSessionAiBridge.test.ts`

**Interfaces:**
- Consumes: `shared/contracts/ai.ts`, `HospitalBedPatientRecord`, `SusDocumentId`, `SusFilledFormData`, `LmeMedicationRow`
- Produces:
  - Em `ClinicalSessionState`: `activeHospitalBed: HospitalBedPatientRecord | null`, `pendingSusDraft: PendingSusDraft | null`, `canUndoAiAction: boolean`
  - Em `ClinicalSessionActions`: `updatePrescriptionItems(updates, label)`, `removePrescriptionItems(itemIds, label)`, `applySusFormDraft(draft, opts?)`, `consumePendingSusDraft()`, `applyHospitalBedAction(bedId, patch, label)`, `openScoreCalculator(calculatorId)`, `setActiveEditorSnapshot(snapshot)`, `getActiveEditorSnapshot()`, `undoLastAiAction()`
  - Em `aiSessionStorage.ts`: `deleteLocalAiSession(sessionId: string): Promise<void>`

- [ ] **Step 1: Escrever testes falhando em `src/__tests__/clinicalSessionAiBridge.test.ts`**

Testar:
1. `updatePrescriptionItems` altera apenas itens alvo preservando demais itens e registra snapshot de Undo; `undoLastAiAction` restaura o array exato anterior.
2. `removePrescriptionItems` remove por ID e restaura com Undo.
3. `parseSseChunkBuffer` em `apiClient.ts` reconhece os novos eventos `status` e `grounding_warning`.
4. `buildAnonymousClinicalContext` (helper puro extraído para `useClinicalAiAssistant.ts` ou `src/utils/ai/clinicalContextBuilder.ts`) serializa receita atual, exames, documento aberto (passado por `piiRedactor`) e leito hospitalar sem vazar `patient.name`, `documentNumber`, `cns`, `phone` ou `medicalRecordNumber`.

- [ ] **Step 2: Rodar teste para confirmar falha**

Run: `npx vitest run src/__tests__/clinicalSessionAiBridge.test.ts`
Expected: FAIL

- [ ] **Step 3: Implementar `clinicalContextBuilder.ts`, expandir `ClinicalSessionContext.tsx`, `apiClient.ts`, `aiSessionStorage.ts`, `useClinicalAiAssistant.ts` e `App.tsx`**

- Criar `src/utils/ai/clinicalContextBuilder.ts` (função pura que monta `AiClinicalContextSummary` zero-PII passando qualquer texto livre pelo `piiRedactor`).
- Em `ClinicalSessionContext.tsx`: manter `actions` com identidade estável (`useMemo(..., [])`), guardar `lastAiUndoSnapshotRef` + estado booleano `canUndoAiAction` (auto-expira em 10s), e manter `editorSnapshotRef` sem causar re-render ao digitar no Tiptap.
- Em `src/services/api/apiClient.ts`: incluir `"status"` e `"grounding_warning"` em `VALID_SSE_EVENT_NAMES`.
- Em `src/hooks/useClinicalAiAssistant.ts`: adicionar `reasoningMode` (`"fast" | "deep"`), `streamStatus`, `groundingWarning`, `deleteSession(id)` e suporte a `surface` / `activeBedOverride` (para reutilização no Módulo Hospitalar na Task 10!).
- Em `AppGlobalModalsAndOverlays.tsx`: quando `kitToast` estiver visível e `canUndoAiAction` for `true`, renderizar botão inline *"Desfazer"* (`min-h-[36px]`) dentro do toast.

- [ ] **Step 4: Rodar testes**

Run: `npm run lint && npx vitest run src/__tests__/clinicalSessionAiBridge.test.ts src/__tests__/etapa2FrontendFoundation.test.ts src/__tests__/uiFourAxesRefactorAudit.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/utils/ai/clinicalContextBuilder.ts src/contexts/ClinicalSessionContext.tsx src/App.tsx src/services/api/apiClient.ts src/utils/ai/aiSessionStorage.ts src/hooks/useClinicalAiAssistant.ts src/components/layout/AppGlobalModalsAndOverlays.tsx src/__tests__/clinicalSessionAiBridge.test.ts
git commit -m "feat(ai-bridge): enrich zero-PII clinical context, add prescription edit/remove/undo actions, and handle status/grounding SSE"
```

---

### Task 7: Prescrições Editáveis Inline, Importação Completa Segura & Validador YMYL v2

**Files:**
- Modify: `src/utils/ai/a2uiClinicalValidator.ts`
- Create: `src/components/ai/AiPrescriptionCard.tsx`
- Create: `src/components/ai/AiDocumentImportCard.tsx`
- Modify: `src/components/ai/AiAssistantCards.tsx`
- Test: `src/__tests__/etapa4A2uiValidatorAndUi.test.tsx`
- Test: `src/__tests__/aiPrescriptionAndImportV2.test.tsx`

**Interfaces:**
- Consumes: `ClinicalSessionContext` v2, `validatePrescriptionDraftCard`, `mergePatientAllergiesAppendOnly`
- Produces:
  - `validatePrescriptionDraftCard` aceitando `mode: "append" | "replace" | "update_items" | "remove_items"`, `removeItemIds`, e `inlineEdits` (ignorando edições em `doseCalculatedText`/`instructions` para `curatedPed`!).
  - `classifyImportedExams(exams)` separando `{ orderableExams, reportedResults }` por presença de `resultSummary`.
  - `AiPrescriptionCard` e `AiDocumentImportCard` modularizados (`<= 300` linhas cada).

- [ ] **Step 1: Escrever testes adversariais falhando em `src/__tests__/aiPrescriptionAndImportV2.test.tsx`**

Cobrir obrigatoriamente os itens do **Review Focus**:
1. Pediatria mapeada (`curatedPed`, ex. Amoxicilina 250 mg/5 mL, paciente 14 kg): tentar sobrescrever `doseCalculatedText` ou `instructions` via `inlineEdits` **não altera** a dose calculada por `calculatePediatricDose`; editar `quantity` e `durationDays` funciona normalmente.
2. `mode: "remove_items"` com `items: []` e `removeItemIds: ["rx-1"]` em paciente pediátrico **sem peso** retorna `canApply: true` (não aciona `missingWeightBlock`); já `mode: "append"` ou `"update_items"` sem peso continua bloqueado (`canApply: false`).
3. `groundingSource.kind = "web_evidence"` gera selo `"Baseado em busca web — conferir bula/protocolo"`.
4. `classifyImportedExams`: exame com `resultSummary: "Hb 11,4 g/dL"` vai exclusivamente para `reportedResults` (nunca `orderableExams`); exame sem `resultSummary` vai para `orderableExams`.
5. `AiDocumentImportCard` aplicando medicamentos extraídos aciona bloqueio de alergia HITL #2 e `"Sem peso, sem dose"` antes de liberar a aplicação.

- [ ] **Step 2: Rodar testes para confirmar falha**

Run: `npx vitest run src/__tests__/aiPrescriptionAndImportV2.test.tsx`
Expected: FAIL

- [ ] **Step 3: Atualizar `a2uiClinicalValidator.ts` e criar `AiPrescriptionCard.tsx` & `AiDocumentImportCard.tsx`**

- Em `a2uiClinicalValidator.ts`:
  - Suportar `mode`, `removeItemIds`, `inlineEdits` respeitando lock read-only em `doseCalculatedText`/`instructions` para `isPediatricMatched === true`.
  - Atualizar `resolveCardGroundingLabel` para suportar `kind: "web_evidence"`.
  - Adicionar `classifyImportedExams(exams)` e manter arquivo `<= 600` linhas (extrair helpers se aproximar de 550 linhas).
- Em `AiPrescriptionCard.tsx`:
  - Checkboxes por item, editor inline discreto (travando dose/instruções com cadeado visual quando `entry.isPediatricMatched`), alternador *Adicionar* vs *Substituir* quando `mode` for `append`/`replace` e houver itens na receita, banner específico para `update_items`/`remove_items`, botões **"Aplicar na Receita"** e **"Aplicar e abrir A4"**.
- Em `AiDocumentImportCard.tsx`:
  - Checkboxes independentes para: (1) Dados do Paciente (Append-Only), (2) Medicamentos Extraídos (validados via `validatePrescriptionDraftCard`, herdando bloqueios HITL #1/#2), (3) Pedidos de Exames (`orderableExams` → `mergeExams`), e (4) Resultados Laudados (`reportedResults` → escolher aplicar em `referral.relevantExams` ou abrir resumo no Editor A4).
- Em `AiAssistantCards.tsx`: delegar `prescription_draft` e `document_import` para os novos componentes.

- [ ] **Step 4: Rodar testes e checar limites de linhas**

Run: `npm run lint && npx vitest run src/__tests__/aiPrescriptionAndImportV2.test.tsx src/__tests__/etapa4A2uiValidatorAndUi.test.tsx src/__tests__/uiFourAxesRefactorAudit.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/utils/ai/a2uiClinicalValidator.ts src/components/ai/AiPrescriptionCard.tsx src/components/ai/AiDocumentImportCard.tsx src/components/ai/AiAssistantCards.tsx src/__tests__/aiPrescriptionAndImportV2.test.tsx
git commit -m "feat(ai-rx): add editable prescription cards with YMYL pediatric locks, remove/update modes, and full multimodal import"
```

---

### Task 8: UX do Chat Nüwa — Markdown Seguro, Seletor de Sessões Dexie, Toggle Análise Profunda & Selos Científicos

**Files:**
- Create: `src/utils/ai/safeMarkdown.tsx`
- Create: `src/components/ai/AiSessionPicker.tsx`
- Modify: `src/components/ai/ClinicalAiAssistantPanel.tsx`
- Test: `src/__tests__/aiChatUxAndMarkdown.test.tsx`

**Interfaces:**
- Consumes: `useClinicalAiAssistant` (`sessions`, `activeSession`, `selectSession`, `deleteSession`, `reasoningMode`, `setReasoningMode`, `streamStatus`, `groundingWarning`)
- Produces: `<SafeClinicalMarkdown content={string} />` (zero `dangerouslySetInnerHTML`) e `<AiSessionPicker />`

- [ ] **Step 1: Escrever testes falhando em `src/__tests__/aiChatUxAndMarkdown.test.tsx`**

Testar:
1. `SafeClinicalMarkdown` renderiza `### Conduta`, `**negrito**`, listas `- item` / `1. item` e tabelas Markdown simples sem expor `**` cru, e **escapa completamente** tentativas de XSS (`<script>alert(1)</script>`, `<img onerror=alert(1)>`, `[link](javascript:alert(1))`).
2. `AiSessionPicker` exibe sessões salvas no Dexie, dispara `onSelectSession` ao clicar e `onDeleteSession` ao remover uma sessão individual.
3. `ClinicalAiAssistantPanel` exibe toggle *Análise Profunda*, pílula de `streamStatus.label` durante streaming, badges de Tier 1 (*Diretriz Oficial*) / Tier 2 (*Periódico Revisado*) nas citações e alerta de `groundingWarning`.

- [ ] **Step 2: Rodar teste para confirmar falha**

Run: `npx vitest run src/__tests__/aiChatUxAndMarkdown.test.tsx`
Expected: FAIL

- [ ] **Step 3: Implementar `safeMarkdown.tsx`, `AiSessionPicker.tsx` e atualizar `ClinicalAiAssistantPanel.tsx`**

- `safeMarkdown.tsx`: parser declarativo React linha-a-linha + inline (`**bold**`, `*italic*`, `` `code` ``, links `https://` apenas), sem `dangerouslySetInnerHTML`, estilos compactos compatíveis com Light/Dark OKLCH.
- `AiSessionPicker.tsx`: popover acessível (`Escape` fecha, foco gerenciado, alvos `min-h-[44px]`) listando sessões locais com data formatada e botão de excluir individual.
- `ClinicalAiAssistantPanel.tsx`: integrar `SafeClinicalMarkdown`, `AiSessionPicker`, chip `Análise Profunda` (`reasoningMode === "deep"`), pílula de etapa ao vivo (`ai.streamStatus?.label`), alerta `ai.groundingWarning` e badges de `tier` (`Diretriz Oficial` / `Periódico Revisado`) nas citações. Manter `ClinicalAiAssistantPanel.tsx <= 600` linhas.

- [ ] **Step 4: Rodar testes e `verify:dist` (conferir zero vazamento de `ai-assistant` no SW)**

Run: `npm run lint && npx vitest run src/__tests__/aiChatUxAndMarkdown.test.tsx src/__tests__/nuwaAcrylicFase2.test.tsx src/__tests__/uiFourAxesRefactorAudit.test.tsx && npm run build && npm run verify:dist`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/utils/ai/safeMarkdown.tsx src/components/ai/AiSessionPicker.tsx src/components/ai/ClinicalAiAssistantPanel.tsx src/__tests__/aiChatUxAndMarkdown.test.tsx
git commit -m "feat(nuwa-ux): add safe Markdown renderer, local Dexie session picker, deep-mode toggle, and Tier 1/2 citation badges"
```

---

## Onda 3 — Cobertura Total de Documentos (9 Guias SUS, Editor A4, Escores & Hospitalar Unificado)

### Task 9: 9 Guias SUS (`propose_sus_form`), Revisão no Editor A4 & Escores CDSS (`propose_clinical_score`)

**Files:**
- Create: `src/utils/ai/a2uiExtendedValidators.ts`
- Create: `src/components/ai/AiExtendedCards.tsx`
- Modify: `src/components/ai/AiAssistantCards.tsx`
- Modify: `src/components/SusDocumentsFiller.tsx`
- Modify: `src/components/DocumentEditorView.tsx`
- Test: `src/__tests__/aiSusEditorScoreCards.test.tsx`

**Interfaces:**
- Consumes: `ClinicalSessionActions` (`applySusFormDraft`, `consumePendingSusDraft`, `setActiveEditorSnapshot`, `openScoreCalculator`, `navigateToEditorWithHtml`)
- Produces:
  - `validateSusFormDraftCard(card, currentSusData?)`: descarta PII e campos objetivos/lab sem `verifiedExcerpts`, retorna `{ docId, safeFields, safeLmeMedications, strippedFields, requiresNumericAck, canApply }`.
  - `validateClinicalScoreCard(card)`: valida `calculatorId` contra `SCOREBOARD_MANIFEST` (`114` escores).
  - `validateHospitalActionCard(card, activeBed?)`: valida alterações de evolução, conduta e pendências do leito.
  - `SusFormDraftCardView`, `HospitalActionCardView` e `ClinicalScoreCardView` em `src/components/ai/AiExtendedCards.tsx`.

- [ ] **Step 1: Escrever testes adversariais falhando em `src/__tests__/aiSusEditorScoreCards.test.tsx`**

Cobrir obrigatoriamente o **Review Focus**:
1. `validateSusFormDraftCard` recebendo `{ docId: "apac_complementar", fields: { patientName: "Falso", patientCns: "7000", renalCreatinine: "1,2", sigtapCode: "02.07.01.006-4", cid10Code: "M54.5", clinicalJustification: "Justificativa..." } }` **sem** `verifiedExcerpts` → descarta `patientName`, `patientCns` e `renalCreatinine` (`strippedFields` os lista) e preserva `sigtapCode`, `cid10Code` e `clinicalJustification`.
2. Mesmo payload **com** `verifiedExcerpts: [{ field: "renalCreatinine", value: "1,2", sourceQuote: "Cr 1,2 mg/dL", isCriticalNumeric: true }]` → mantém `renalCreatinine` e exige `requiresNumericAck: true`.
3. Merge no `SusDocumentsFiller`: com `overwriteExisting: false` (padrão), campo `cid10Code` já digitado manualmente pelo médico **não** é sobrescrito; com `overwriteExisting: true`, é atualizado.
4. `validateClinicalScoreCard` rejeita `calculatorId` inexistente (`"calc_inventado"`) e aceita `"calc_curb65"`.
5. `propose_free_document_a4` com `mode: "revise_current"` continua bloqueando receituário médico e redigindo CID-10 em declarações.

- [ ] **Step 2: Rodar teste para confirmar falha**

Run: `npx vitest run src/__tests__/aiSusEditorScoreCards.test.tsx`
Expected: FAIL

- [ ] **Step 3: Implementar `a2uiExtendedValidators.ts`, `AiExtendedCards.tsx`, e integrar `SusDocumentsFiller.tsx` + `DocumentEditorView.tsx`**

- `a2uiExtendedValidators.ts`: implementar `validateSusFormDraftCard`, `validateClinicalScoreCard` e `validateHospitalActionCard` (arquivo separado mantém `a2uiClinicalValidator.ts <= 600` linhas).
- `AiExtendedCards.tsx`:
  - `SusFormDraftCardView`: exibe nome da guia SUS, lista de campos a preencher, aviso discreto se campos foram descartados por `susSemDadosInventados`, checkbox HITL se `requiresNumericAck`, checkbox *"Sobrescrever campos já preenchidos"* (default `false`) e botão **"Aplicar na Guia SUS"**.
  - `ClinicalScoreCardView`: exibe acrônimo, justificativa, parâmetros sugeridos (se houver) e botão **"Abrir Calculadora no Escores"**.
  - `HospitalActionCardView`: exibe preview das alterações propostas (evolução, conduta, pendências a adicionar/concluir) e botão **"Aplicar no Leito"** com Undo.
- `SusDocumentsFiller.tsx`: ler `pendingSusDraft` do `ClinicalSessionState`, abrir `activeFormDocId = pendingSusDraft.docId` em `viewMode = "form"`, mesclar campos respeitando `overwriteExisting` e chamar `consumePendingSusDraft()`.
- `DocumentEditorView.tsx`: atualizar `actions.setActiveEditorSnapshot({ title, plainText })` via ref ao editar o documento Tiptap (zero re-render extra).

- [ ] **Step 4: Rodar testes**

Run: `npm run lint && npx vitest run src/__tests__/aiSusEditorScoreCards.test.tsx src/__tests__/susSemDadosInventados.test.ts src/__tests__/scoreboardIntegrationAndTools.test.tsx src/__tests__/uiFourAxesRefactorAudit.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/utils/ai/a2uiExtendedValidators.ts src/components/ai/AiExtendedCards.tsx src/components/ai/AiAssistantCards.tsx src/components/SusDocumentsFiller.tsx src/components/DocumentEditorView.tsx src/__tests__/aiSusEditorScoreCards.test.tsx
git commit -m "feat(ai-docs): add SUS forms, A4 editor revision, and CDSS score A2UI cards with susSemDadosInventados guards"
```

---

### Task 10: Unificação do Módulo Hospitalar (`#hospital/ia` no Motor Gemini + Ditado Real + Fallback Offline) & Verificação Final End-to-End

**Files:**
- Modify: `src/core/domain/clinicalEntities.ts:186-198`
- Modify: `src/components/hospital/HospitalBedChatAndSciencePanel.tsx`
- Modify: `src/components/hospital/HospitalWardModuleView.tsx`
- Test: `src/__tests__/hospitalGeminiUnification.test.tsx`

**Interfaces:**
- Consumes: `apiClient.streamChat`, `apiClient.postMultipart("/api/v1/ai/transcribe")`, `createClinicalAudioRecorder`, `buildAnonymousHospitalBedContext`, `AiAssistantCardRenderer`, `SafeClinicalMarkdown`, `generateBedCopilotResponse` (fallback offline explícito)
- Produces: `HospitalBedChatMessage` estendido com `cards?: A2uiCardPayload[]`, `citations?: AiGroundingCitation[]`, `isOfflineFallback?: boolean`

- [ ] **Step 1: Escrever testes falhando em `src/__tests__/hospitalGeminiUnification.test.tsx`**

Cobrir obrigatoriamente o **Review Focus**:
1. Online + autenticado + consentimento LGPD IA: enviar mensagem no modo *Assistente do Leito* chama `apiClient.streamChat` com `surface: "hospital_bed"` e `clinicalContext.activeHospitalBedContext` (zero `patientNameOrInitials`, zero `cns`, zero `medicalRecordNumber`), persiste resposta com `cards` e `citations` em `activeBed.chatMessages`.
2. Modo *Agente Science*: envia `enableGrounding: true` automaticamente e exibe citações Tier 1/2 recebidas do stream.
3. **Troca de leito mid-stream:** iniciar stream no Leito A, chamar `onSelectBed(bedB.id)` antes do fim → aborta `AbortController` do Leito A e **não** grava mensagem no Leito B.
4. **Fallback offline / sem login:** quando `!navigator.onLine` ou `!cloudUser` ou `!lgpdConsent.aiCloudProcessing`, exibe banner transparente *"Modo Offline/Local — resumo estruturado do prontuário"* e usa `generateBedCopilotResponse` sem chamar `apiClient.streamChat`.
5. **Ditado por voz real:** quando online e autenticado, o botão de voz usa `createClinicalAudioRecorder` + `/api/v1/ai/transcribe` (não mais `SpeechRecognition` simulando "Live API").

- [ ] **Step 2: Rodar teste para confirmar falha**

Run: `npx vitest run src/__tests__/hospitalGeminiUnification.test.tsx`
Expected: FAIL

- [ ] **Step 3: Atualizar `clinicalEntities.ts`, `HospitalBedChatAndSciencePanel.tsx` e `HospitalWardModuleView.tsx`**

- `clinicalEntities.ts`: adicionar campos opcionais `cards?: A2uiCardPayload[]`, `citations?: AiGroundingCitation[]`, `isOfflineFallback?: boolean` a `HospitalBedChatMessage`.
- `HospitalBedChatAndSciencePanel.tsx` (manter `<= 600` linhas):
  - Conectar ao `useClinicalSessionState()` (`cloudUser`, `lgpdConsent`) e `apiClient.streamChat` (reutilizando `createPiiRedactionSession` e `AbortController` vinculado a `activeBed.id` via `useEffect` cleanup para abortar automaticamente ao trocar de leito!).
  - Botões: *Assistente do Leito*, *Agente Science (Evidências Web)* (`enableGrounding: true`), toggle *Análise Profunda*, e botão *Ditar* (gravador real `audioRecorder.ts` → `gemini-3.5-transcribe` quando online, aviso honesto quando offline).
  - Renderizar mensagens com `SafeClinicalMarkdown`, `AiAssistantCardRenderer` (carregado via `React.lazy` sob `Suspense` para preservar o isolamento do chunk `ai-assistant` fora do precache `dist/sw.js` validado por `verify:dist`!) e citações Tier 1/2.
  - Exibir banner explícito de *Modo Offline / Local* quando offline, sem login ou sem consentimento LGPD IA, mantendo `generateBedCopilotResponse` como fallback honesto.
- `HospitalWardModuleView.tsx`: garantir sincronização limpa de `activeBed` com `ClinicalSessionContext` (via `App.tsx`) para que a Nüwa global (`Alt+N`) também atue sobre o leito ativo em qualquer sub-aba hospitalar.

- [ ] **Step 4: Rodar portão final completo (Cliente + Servidor + Build + SW Isolation + Re-Auditoria Visual)**

Run: `npm run check && npm run lint && npm run test && npm run verify:server && npm run build && npm run verify:dist`
Expected: 100% PASS (`0` erros Biome, `0` erros TS client/server, todas as suítes verdes, `dist/sw.js` limpo sem `ai-assistant`, `vendor-firebase` ou `vendor-canvg`).

- [ ] **Step 5: Re-auditoria visual no navegador (`1440×900` e `390×844`)**

Confirmar no app rodando:
- Nüwa `docked` lado a lado com `FolhaA4` sem sobrepor a folha nem botões de ação (`1440×900`).
- Zero sobreposição nos breadcrumbs de `#hospital/ia` (`390×844`).
- `SusFormHeaderBar` sem clipping, catálogo SUS sem botão aninhado, `FolhaA4` `100%` com rolagem X/Y contida.
- Markdown renderizado, `AiSessionPicker`, toggle *Análise Profunda* e `#hospital/ia` com banner honesto offline/login.

- [ ] **Step 6: Commit final & atualização de `.context/context.md`**

```bash
git add src/core/domain/clinicalEntities.ts src/components/hospital/HospitalBedChatAndSciencePanel.tsx src/components/hospital/HospitalWardModuleView.tsx src/__tests__/hospitalGeminiUnification.test.tsx .context/context.md
git commit -m "feat(hospital-ai): unify MOD-03 bed chat and Science agent onto Gemini engine with honest offline fallback"
```
