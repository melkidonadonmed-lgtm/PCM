# SPEC.MD — Contrato de Implementação: PresCMed (`PCM` v2.0.0)

## 1. Objetivo e Fronteiras (Scope Lock)

- **O que construir:**
  1. **Módulo de Prescrição & Documentos (`MOD-01`, `Alt+1..5`):** Receituário digital em 3 regimes sanitários (`simples`, `antimicrobiano` RDC 471/2021 e `controle_especial` Portaria 344/98) com `610` fármacos (`16` slices), `57` protocolos clínicos A–Z (`21` slices + `6` protocolos de urgência em `Alt+2`), Central de Documentos (`Alt+3` — Atestados CFM 1.658/2002, Encaminhamentos, Exames e `9` impressos oficiais do SUS em `.sus-grid` 12 colunas), Editor Livre A4 (`Alt+4`, Tiptap `3.35.1`) e calculadora pediátrica por peso (`Alt+5`, `50` fármacos).
  2. **Scoreboard CDSS & Emergência (`MOD-02`, `Alt+6`):** `114` calculadoras clínicas determinísticas em `9` blocos de especialidade, painel de PCR `EPARADA` (ACLS/PALS + 5H/5T), Rastreio Oncológico INCA/MS, Bomba de Infusão Contínua (`BIC`), Radar Fisiológico e vínculo com leitos (`HospitalBedScoreEntry`).
  3. **Módulo Hospitalar (`MOD-03`, `Alt+7`):** Gestão de leitos (`Dexie v4`), admissão e evolução padronizada, ingestão multimodal sem alucinação, monitoramento longitudinal (`tabular-nums`) e cruzamento *Conduta × Evolução* em 6 eixos.
  4. **Assistente Clínica Nüwa & BFF Opcional (`Alt+N` + `server/`):** Painel acrílico flutuante/acoplável (`ClinicalAiAssistantPanel.tsx`), estado UI isolado (`AiAssistantUiContext`), histórico local `aiSessions` no IndexedDB (zero PHI no Firestore), redação best-effort de PII (`piiRedactor.ts`), validação clínica YMYL/HITL (`a2uiClinicalValidator.ts`), ditado clínico por voz (`audioRecorder.ts` + ícone `mic`/`stop_circle` offline), e backend isolado `server/` (`prescmed-api`: Hono + Gemini `gemini-4-hydrogen` / `gemini-3.5-transcribe`, `store: false`, cota atômica Reserve/Commit/Refund).
  5. **Padronização Visual Fosca Mineral (`DESIGN.md` v8.0.0) & Build Rolldown:** Superfícies foscas minerais (`IBM Plex Sans` + `JetBrains Mono`), Header/Modais 100% matte (acrílico restrito a `.surface-ai-acrylic`), subset offline WOFF2 de `137` glifos (`39.952 B`), e verificação obrigatória do grafo de chunks (`npm run verify:dist`).
- **Não-Objetivos e Fronteiras de Isolamento (Proibido fazer):**
  - Proibido importar dependências de backend ou IA dentro de `src/` (`@google/genai`, `firebase-admin`, `hono`, `busboy`, `mammoth`) — toda a camada BFF/IA opcional vive estritamente isolada em `server/` (`prescmed-api`, ver `docs/PLAN_V2_BACKEND_AI_A2UI.md`). Proibido `express`, `dotenv` e `motion` no repositório.
  - Proibido importar `src/styles/ai-acrylic.css` em `src/index.css` ou permitir vazamento de `ai-assistant-*`, `vendor-firebase-*` ou `vendor-canvg-*` no boot ou no precache `dist/sw.js`.
  - Proibido usar classes responsivas (`sm:`, `md:`) ou `dark:` dentro da `FolhaA4` (`794×1123 px`) ou criar um segundo motor de layout manual em `jsPDF`.
  - Proibido inventar dados clínicos default (CID-10 sem `authorizedByPatient === true`, posologias pediátricas sem peso, valores em guias SUS ou extração multimodal sem `sourceQuote` literal) ou persistir PHI no Firestore na Fase 1.

## 2. Contratos de Dados e Interfaces (I/O)

| Domínio | Arquivo Principal | Contrato / Invariante Obrigatória |
| :--- | :--- | :--- |
| **Navegação SSOT & Histórico** | `src/config/navigation.ts`, `src/hooks/useNavigationSync.ts` | Catálogo único `Alt+1..7` + `Alt+N`, sub-rotas `#documents/*`, `#hospital/*`, `#presc_comum/*`, `pushState`/`popstate` com `pcmNavDepth` e `ProtocolNavigationRequest`. |
| **Cálculo Pediátrico** | `src/utils/doseCalculator.ts` | Regra estrita `"sem peso, sem dose"`; formatação decimal com vírgula sem separador de milhar (`"1000 mg"`). |
| **Regimes de Receita** | `src/utils/isSpecialControlOrAntibiotic.ts` | Classificação determinística em `simples` (1 via), `antimicrobiano` (2 vias RDC 471/2021) e `controle_especial` (2 vias Portaria 344/98). |
| **Notificação de Receita** | `src/utils/notificacaoDeReceita.ts` | Aviso `.no-print` na tela para listas `A1`, `A2` (> 100 mg), `A3`, `B1`, `B2`, `C2`, `C3` e Lista `C4` (SICLOM) sem jamais incluir na folha impressa. |
| **Folha Única A4** | `src/components/documento/FolhaA4.tsx`, `ReceitaViaShell.tsx` | Geometria fixa A4 (`794×1123 px` retrato / `1123×794 px` paisagem), fundo `#FFFFFF`, casca regulatória compartilhada entre Bancada e Editor A4, exportação via `html2canvas-pro` + `jspdf`. |
| **Configuração de Receitas** | `src/utils/prescriptionConfig.ts`, `src/components/settings/PrescriptionConfigModal.tsx` | Fonte única por `WorkContext` (`sheetConfig`), 4 fontes canônicas, presets 1-clique, travas YMYL em 2 vias, sanitizador SVG TS puro, migração idempotente e sync de `DoctorProfile` em `users/{uid}/profile/doctor`. |
| **Formulários SUS** | `src/data/formulariosOficiaisSus.ts` | Sobreposição exata por coordenadas sobre a imagem oficial (`<img>`) para APAC e LME ou `.sus-grid` vetorial 12 colunas; campos vazios permanecem em branco. |
| **Sigilo CFM & Anti-XSS** | `src/components/CertificateAndReferral.tsx`, `src/utils/sanitizeHtml.ts` | Inclusão de CID-10 em atestados exige `authorizedByPatient === true` (Res. CFM 1.658/2002); sanitização via `DOMParser` allowlist W3C (zero `dompurify` em `src/`). |
| **Módulo Hospitalar (`MOD-03`)** | `src/utils/hospital/hospitalEvolutionFormatter.ts` | Ingestão multimodal sem dados inventados, evolução padronizada, exames e escores em ordem cronológica e cruzamento *Conduta × Evolução* em 6 eixos. |
| **Scoreboard CDSS & EPARADA** | `src/utils/scores/calculationEngine.ts` | 114 calculadoras determinísticas em 9 blocos, trava `"sem peso, sem dose"` no `EPARADA` (PCR) e registro longitudinal direto no leito (`HospitalBedScoreEntry`). |
| **Nüwa IA, A2UI & BFF** | `src/components/ai/ClinicalAiAssistantPanel.tsx`, `src/utils/ai/a2uiClinicalValidator.ts`, `src/services/api/apiClient.ts`, `server/src/app.ts` | Isolamento em `AiAssistantUiContext` + `hasOpenedAi`; validação de `Content-Type: text/event-stream` e falhas de rede; `retryLastMessage`; backdrop/click-outside + scroll-lock em `drawer`; ícone `mic`/`stop_circle`; travas HITL #1/#2 e `store: false` no BFF. |
| **Build Rolldown & SW Guard** | `vite.config.ts`, `scripts/verify-dist-chunks.mjs` | `PWA_ROLLDOWN_CODE_SPLITTING` (`4` grupos: `vendor-react`, `vendor-pdf-canvas`, `ai-assistant` com `includeDependenciesRecursively: false`, `pwa-manual-chunks`); `npm run verify:dist` bloqueia vazamento de chunks excluídos no boot/SW. |

## 3. Critério de Aceite e Parada (Definition of Done)

- [x] Passar no typecheck client (`tsc --noEmit` v7.0.2 estrito) e server sem erros (`npm run lint` e `npm --prefix server run lint`).
- [x] Passar no linter de design tokens sem erros (`npm run design:lint`).
- [x] Passar em 100% das suítes determinísticas Vitest client (`43/43` suítes, `361/361` testes via `npm run test`) e server (`3/3` suítes, `17/17` testes via `npm --prefix server run test`).
- [x] Gerar build de produção Vite 8 / Rolldown e validar isolamento de chunks (`npm run build && npm run verify:dist` — zero `ai-assistant`, `vendor-firebase` ou `vendor-canvg` no boot/SW).

## 4. Active Feature Contract: `TASK-31` — Stack Unificada (Onda 2 + Navigation SSOT + Nüwa + BFF `prescmed-api`) (`2026-12-13`)

- **Scope:**
  1. **Stack Major Unificada:** Vite `8.4.1` (Rolldown `codeSplitting`), TypeScript `7.0.2` (`strict`, `noUnusedLocals`, `noImplicitReturns`), React `19.3.1`, `vite-plugin-pwa 2.0.0`, Firebase `13.4.0`, Tiptap `3.35.1`, `57` patologias A–Z / `610` fármacos, `scripts/verify-dist-chunks.mjs` e `.agents/environment.json`.
  2. **Navegação SSOT, Nüwa (`TASK-29`/`TASK-30`) & BFF `prescmed-api`:** `src/config/navigation.ts` (`Alt+1..7`, `Alt+N`), histórico `pushState`/`popstate`, `ClinicalAiAssistantPanel` (SSE resiliente, `retryLastMessage`, login Google inline, ícone `mic`/`stop_circle` no WOFF2 de `137` glifos / `39.952 B`, `nuwa-drawer-backdrop` + scroll-lock no modo flutuante), validador A2UI YMYL/HITL e backend Hono `server/`.
- **Verification Gate:** `npm run lint`, `npm --prefix server run lint`, `npm run design:lint`, `npm run test` (`43/43`, `361/361`), `npm --prefix server run test` (`3/3`, `17/17`), `npm run build && npm run verify:dist`, e `src/**/*.{ts,tsx} <= 600` linhas.
