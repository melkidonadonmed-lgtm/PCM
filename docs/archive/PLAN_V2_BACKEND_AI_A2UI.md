# Plano v2 — Backend Cloud Run (`prescmed-api`), Banco Firestore, Chat Copiloto A2UI & Importação Multimodal

> **Status:** `ARQUIVADO / EXECUTADO (ETAPAS 0–5 CONCLUÍDAS — SUPERADO POR TASK-32/TASK-33)`  
> **Nota:** Documento histórico de arquitetura da Fase 1. Para o estado vivo atual, consulte [`.context/context.md`](../../.context/context.md).  
> **Histórico:** `APROVADO_PELO_USUARIO` (pós-`/grill-me` + auditoria independente de 4 revisores: `egm-design`, `egm-implementation-readiness`, `egm-codebase-details` e `prescmed-clinical-reviewer`)  
> **Escopo:** Fase 1 (`MOD-01`: Prescrições, Exames, Atestados/Encaminhamentos, Editor A4 e Importação Multimodal) — com fundação preparada para Fase 1.2 (9 Guias SUS), Fase 2 (`MOD-03` Leitos na nuvem) e Fase Comercial (SaaS).  
> **Regra de Governança Inegociável:** **Quem executa uma etapa NUNCA revisa essa etapa.** Cada etapa só é encerrada após aprovação formal do **Revisor Independente** nos portões objetivos (*Gates*).

---

## 1. Decisões Arquiteturais & Correções da Revisão Independente

| Eixo | Decisão Consolidada (Plano v2) | Origem / Proteção |
| :--- | :--- | :--- |
| **Topologia Cloud Run** | Manter SPA estática atual (`prescmed` / Firebase Hosting `precmed.web.app`) **isolada e 100% offline-first sem login**. Criar serviço Cloud Run **dedicado** `prescmed-api` (`Node 24 + Hono`, `southamerica-east1`, projeto `agent-md-506215`, `--memory=1Gi`, `--concurrency=15`, `--timeout=300`, SA dedicada `prescmed-api-sa`, deploy canary `--no-traffic`). | `egm-design` P0-1 & P0-4 (evita buffering/timeout 60s do Firebase Hosting em SSE e OOM/blast radius na SPA). |
| **Banco de Dados (Fase 1)** | **Histórico do Chat IA 100% local no IndexedDB (Dexie v4 `aiSessions`)** — zero PHI persistido no Firestore na Fase 1. Firestore mantém `profile/doctor`, `work_contexts`, `prescription_models`, fecha escrita no doc raiz `/users/{userId}` (`allow write: if false`) e adiciona apenas `users/{uid}/ai_usage/{YYYY-MM}` e `users/{uid}/entitlements/current` (`planTier: "founder" \| "free" \| "pro"`, escrita exclusiva Admin SDK). | `egm-design` P0-5, `egm-readiness` P1-1, `prescmed-clinical-reviewer` P0. |
| **Anexos & Storage (Fase 1)** | **Zero Cloud Storage na Fase 1 para arquivos `<= 15 MB`:** `busboy` streaming + validação de magic bytes + proteção DOCX ZIP bomb (`<= 20 MB` descompactado) → envio como **`inline data` base64** para a Gemini API (persistência zero no Google). Storage privado por leito entra apenas na Fase 2 (`MOD-03`). | `egm-design` P0-3 (`inline data` suporta até 100 MB / 50 MB PDF com retenção zero, sem falhas de `gs://` via API Key). |
| **Provedor de IA (`@google/genai >= 3.5.0`)** | Chave `GEMINI_API_KEY` obrigatoriamente em **Paid Tier** via Secret Manager (`store: false` em 100% das chamadas `interactions.create`; `steps` stateless com janela `<= 10 turnos` / `<= 24k chars`). Modelos: `gemini-4-hydrogen` (chat/A2UI/PDF/foto/grounding opcional) e `gemini-3.5-transcribe` (`v1beta`, `pt-BR`, `mode: "smart"`, normalizando `audio/mp4` Safari → `audio/m4a`). | `egm-design` P0-3, P1-1, P1-2 & `egm-readiness` P0-2. |
| **Auth, Cotas & Hardening** | Login Google (`Firebase Auth`) obrigatório apenas para o Chat IA (`verifyIdToken(token, true)` + `email_verified`) + Firebase App Check + opt-in LGPD específico (`aiCloudProcessing: false` por padrão) + cota atômica 2-phase (**Reserve → Commit/Refund**) + rate-limit/min + **zero PHI em logs**. | `egm-design` P1-1, P1-3, P2-3 & `egm-readiness` P1-2, P1-3. |
| **Frontend & Orçamento PWA** | `ClinicalSessionStateContext` + `ClinicalSessionActionsContext` (zero re-render cascata em `FolhaA4`), `apiClient.ts` (token + SSE), `piiRedactor.ts` (best-effort + mod-11 CPF/CNS). UI em Drawer flutuante / Painel lateral acoplável (**não** nova `ActiveTab`, **não** novo `<nav>`), chunk lazy `ai-assistant` **fora do precache PWA** (`dist/sw.js < 5 MB`), apenas os 135 glifos offline de `Icon.tsx`, `src/**/*.{ts,tsx}` `<= 600` linhas. | `egm-codebase-details` Blockers 2–4 & Major 4, `egm-design` P3-2. |
| **XSS & Higiene Local** | `propose_free_document_a4` emite **blocos JSON estruturados (zero HTML bruto vindo da LLM)**; `sanitizeHtml.ts` endurecido com `DOMParser` W3C allowlist no browser + fallback Node multi-pass (zero import de `dompurify` em `src/` para preservar PWA `< 5 MB`, mantendo override `dompurify >= 3.5.1` no root); endurecer CSP (`img-src` sem `https:` genérico); `Permissions-Policy: microphone=(self)`; remover `prescmed_hospital_beds_v3` do `localStorage` (`clinicalRepository.ts` e `backupService.ts`) com migração única no boot. | `egm-design` P0-2, `egm-readiness` P0-6, `egm-codebase-details` Major 2–3. |

---

## 2. Travas Clínicas YMYL Obrigatórias (Incluindo Decisões HITL)

1. **Pediatria (`"Sem peso, sem dose"`) & Decisão HITL #1:**
   - Derivar `isPediatric` deterministicamente no código (`birthDate`, `ageText`, `weightCalcEnabled` ou item pediátrico), nunca confiando em flag da LLM.
   - Validar `Number.isFinite(patient.weightKg) && patient.weightKg > 0` **antes** de chamar `calculatePediatricDose()` (evitando o clamp silencioso de `0,5 kg`).
   - Se o fármaco pediátrico **não** constar em `PEDIATRIC_MEDICATIONS`: **bloquear cálculo automático** pela LLM e exigir conferência/preenchimento manual explícito com aviso visual destacado (*"Fármaco fora do catálogo pediátrico curado — dose não calculada pelo motor PresCMed"*).
   - Normalizar miligramas com vírgula decimal e **zero separador de milhar** (`"1000 mg"`, `"7,5 mg"`). Itens livres recebem `scheduleInterval: "Conforme posologia"` e `scheduleTimes: []`.
2. **Alergias (`Append-Only` + Decisão HITL #2):**
   - Na importação (`DocumentImportCard`): política **Append-Only** — nunca sobrescrever ou apagar alergias prévias em `patient.allergies` se o documento disser *"Nega alergias"* (exibir badge de conflito para decisão humana).
   - Na prescrição (`PrescriptionDraftCard`): cruzar `name` + `activeIngredient` contra `patient.allergies` (incluindo classes de reatividade cruzada: penicilinas, AINEs, dipirona/pirazolonas, sulfas, cefalosporinas) → **alerta crítico vermelho + confirmação consciente em 2 etapas** (checkbox explícito de ciência clínica antes de liberar o botão *Aplicar*).
3. **Regimes Sanitários & Notificações (RDC 471/2021 e Portaria 344/98):**
   - Exigir DCB (`activeIngredient`) em cada item e aplicar `escalarRegimeItem(item, classificarReceita(item))` (catraca unidirecional; IA nunca rebaixa regime).
   - Remover qualquer menção a *"Notificação de Receita"* / *"talonário amarelo/azul"* que a IA insira em `instructions`, mantendo a renderização exclusivamente em `<AvisoNotificacaoReceita />` (`.no-print`).
   - Bloquear tentativa de gerar receituário pelo `FreeDocumentA4Card` (redirecionamento para `PrescriptionDraftCard`).
4. **Sigilo CFM 1.658/2002 (Atestados):**
   - `includeCID` nasce **sempre `false`** na origem da IA (`CertificateReferralCard`).
   - Scanner determinístico anti-CID-10 bloqueando/redigindo códigos (`/\b[A-TV-Z]\d{2}(?:\.\d{1,2})?\b/i`) em `observations`, `periodText` e atestados no `FreeDocumentA4Card` quando `includeCID === false`.
   - Validar `periodText` contra o conjunto fechado de `CertificateAndReferral.tsx` e calcular datas locais exclusivamente via `dataLocalISO()`.
5. **Importação Multimodal & Grounding:**
   - Exigir `sourceQuote` literal verificável para cada campo extraído; campos sem evidência são descartados.
   - Destaque obrigatório para confirmação de valores numéricos críticos com decimais (peso, doses, K+, Cr, Hb, Na+, Plq, INR).
   - Hierarquia de grounding: priorizar os 12 protocolos curados (`src/data/protocols/`) com selo explícito (*Protocolo Curado PresCMed* vs. *Sugestão IA*).

---

## 3. Matriz de Execução por Etapas (Executor ≠ Revisor)

| Etapa | Escopo & Entregáveis | Executor | Revisor Independente | Portão de Aceite (Gate) | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **Etapa 0** | Versionar Plano v2 (`docs/PLAN_V2_BACKEND_AI_A2UI.md`); atualizar ADR (`AGENTS.md`, `.context/spec.md`, `.github/copilot-instructions.md`); criar `shared/contracts/ai.ts`; setup tooling (`server/package.json`, `tsconfig.server.json`, `tsconfig.json`, `biome.jsonc`, `.gitignore`, `.dockerignore`, `vite.config.ts`); atualizar `.github/workflows/quality.yml` (CodeQL + Gitleaks); atualizar `firestore.rules` + testes adversariais (`firestoreRulesAiPhase1.test.ts`). | Executor Principal + `firestore-rules-author` | `firebase-security-rules-auditor` + `egm-codebase-details` | `npm run lint`, `npm run test`, `npm run design:lint`, `npm run build` + aprovação dos 2 revisores. | `[x]` |
| **Etapa 1** | Backend `prescmed-api` (`server/` com Hono, Auth `checkRevoked`, App Check, CORS estrito, logger zero-PHI, cota atômica Reserve/Commit/Refund, `entitlements`, `server/Dockerfile`, `cloudbuild-api.yaml` canary); higiene local (`getIdToken()` lazy, remover `prescmed_hospital_beds_v3` de `clinicalRepository.ts` + `backupService.ts` com migração no boot, `aiCloudProcessing` LGPD, `DOMParser` allowlist + fallback endurecido em `sanitizeHtml.ts`, headers/CSP). | Executor Backend / Core | `egm-design` + `egm-codebase-details` | `npm --prefix server test` & `npm run lint`, `npm run test` (incl. `server/__tests__` `401`/`429`/CORS/`FirestoreQuotaService`/XSS/zero-PHI), `server/Dockerfile` revisado + aprovação dos revisores. | `[x]` |
| **Etapa 2** | Fundação Frontend: `ClinicalSessionContext` (State + Actions separados, `App.tsx <= 600L`), `src/services/api/apiClient.ts` (retry `401`, SSE, Abort), `src/utils/ai/piiRedactor.ts` (CPF mod-11, CNS, nome/`motherName`), Dexie v4 (`aiSessions` local + limpeza em `sanitizeSharedShiftClinicalData` e `eraseAllLocalData`). | Executor Frontend | `egm-design` + `egm-codebase-details` | `npm run lint`, `npm run test`, `npm run build`, `uiFourAxesRefactorAudit.test.tsx` verde + aprovação dos revisores. | `[x]` |
| **Etapa 3** | Pipeline Multimodal (`POST /api/v1/ai/import-document` via `busboy` `<= 15 MB`, magic bytes, DOCX ZIP-bomb guard `<= 20 MB`, `inline data` base64 `store: false`, `sourceQuote` obrigatório; `POST /api/v1/ai/transcribe` via `gemini-3.5-transcribe` `v1beta` com normalização `audio/mp4` → `audio/m4a`; frontend `audioRecorder.ts`). | Executor Multimodal | `prescmed-clinical-reviewer` + `egm-design` | Testes adversariais (`415`, `413`, ZIP bomb, MIME Safari, descarte sem `sourceQuote`, erro decimal) + aprovação dos revisores. | `[x]` |
| **Etapa 4** | Orquestrador SSE (`/api/v1/ai/chat/stream`, `steps` stateless `store: false`, janela `<= 10 turnos`/`24k chars`, `google_search` opcional, 5 tools Zod); `a2uiClinicalValidator.ts` (todas as travas YMYL + 2 decisões HITL); UI `src/components/ai/` (chunk lazy `ai-assistant` fora do precache PWA, Mineral Matte, 135 glifos `Icon.tsx`, FAB + Drawer/Docked ao lado da `FolhaA4`). | Executor Backend + `ui-worker` | `prescmed-clinical-reviewer` + `ui-judge` | `npm run lint`, `npm run design:lint`, suíte adversarial YMYL completa verde, `npm run build` (`dist/sw.js < 5 MB`) + aprovação clínica e visual. | `[x]` |
| **Etapa 5** | Infra & Deploy GCP (`GEMINI_API_KEY` Paid Tier no Secret Manager, Budget Alert, SA `prescmed-api-sa`, deploy `firestore.rules`, canary `prescmed-api` + smoke-test + promoção tráfego, deploy SPA/Hosting). | Executor Infra / Deploy | Revisor Independente de Produção | `/health`, `401`, `429`, CORS negativo, SSE streaming real, `Permissions-Policy: microphone=(self)`, zero PHI no Cloud Logging. | `[x]` |
