# Registro de Pendências — Framework PACIF (`PresCMed` / `PCM`)

> **SSOT Único de Pendências Abertas** | **Atualizado em:** `2026-12-17` | **Mapa Documental:** [`./README.md`](./README.md) | **Histórico Arquivado v2→v3:** [`./archive/BACKLOG_PRODUTO_V3_MULTI_CLINICA_E_HISTORICO.md`](./archive/BACKLOG_PRODUTO_V3_MULTI_CLINICA_E_HISTORICO.md)
>
> **Framework adotado — PACIF:**
>
> - **P — Papel:** Especialidade ou agente responsável pela execução.
> - **A — Ação:** Tarefa concreta a executar.
> - **C — Contexto:** Estado técnico atual, arquivos envolvidos e restrições do repositório.
> - **I — Intenção:** Objetivo de negócio, segurança, clínica (YMYL) ou operação esperado.
> - **F — Formato:** Entregável concreto e critério objetivo de conclusão (*Definition of Done*).

---

## 0. Entregas Recentemente Encerradas (`2026-12-15` – `2026-12-17`)

- [x] **Deploy SPA v3 (`86236393`) & `firestore.rules` v3:** Publicados no Cloud Run (`prescmed-00163-geg` / `https://precmed.web.app`) e Firebase Rules (`8310c5a8-1a3f-4651-8de2-e5d5cbdf5a95` com `vault_meta`, `vault_blobs` e `scopeMode`).
- [x] **Refinamento UI/UX (`PEND-09..14`), Hybrid Depth & `ui-kits` v2.7:** Cards compactos de patologia, trilho lateral A–Z, lista de filtros, botões concisos em Documentos, remoção de `.nav-segmented-tray`, `<ChatComposerBox />` e `<ToggleSwitch />` (`70/70` suítes client `524/524` + `7/7` server `45/45` + `verify:dist` OK).
- [x] **Remediação Forense Ondas 1–5A & `PEND-14` (`ui-kit-check.mjs` = `0` erros):** Correções clínicas YMYL P0/P1 aprovadas por `prescmed-clinical-reviewer` (`doseCalculator.ts`, gotas ANVISA + bloqueio `< 1 gota`, inputs `;`, wipe LGPD + isolamento `formularios-sus-offline.html`, atestados `daysOff === 0` + `startDate`, EPARADA/Rastreio/BIC), hardening runtime/AppSec (Ondas 2 & 5A: abort mid-stream SSE + watchdog `60 s`, desacoplamento `cloudAuthService`/`cloudSyncManager`, split `AiAssistantUiContext`), tokens sRGB/OKLCH com `0` erros no `ui-kit-check.mjs` e `0` avisos CSS no Biome (Ondas 3 & 5A: `ai-acrylic.css` `0.76/0.78`, `ToggleSwitch` semântico, `--control-border` Dark `0.545`), e `<PageHeader />`/`<SegmentedControl />` + desaturação de shell e MOD-01/02/03 (Onda 4) — `75/75` suítes client (`555/555`) + `7/7` server (`45/45`) + `verify:dist` OK (`5.49 MiB`, gate `<= 6.00 MiB`).
- [x] **Reorganização Documental EGM & `PEND-08` (`lint:md` no CI):** Criados [`docs/README.md`](./README.md) e blueprints macro ([`src/README.md`](../src/README.md), [`server/README.md`](../server/README.md), [`shared/README.md`](../shared/README.md), [`scripts/README.md`](../scripts/README.md)); planos executados arquivados em `docs/archive/`; `.markdownlint-cli2.jsonc` e etapa `npm run lint:md` no `.github/workflows/quality.yml` validando 100% da documentação viva com saída `0`.

---

## 1. Visão Geral das Pendências

| ID | Prioridade | Área | Título | Status |
| :---: | :---: | :--- | :--- | :---: |
| `PEND-01` | **P1** | Segurança / Firebase | Ativar Firebase App Check Enforcement em produção | Aberta |
| `PEND-02` | **P1** | CI/CD / Firebase | Automatizar validação e deploy de `firestore.rules` | Aberta |
| `PEND-03` | **P2** | Segurança / Firestore | Endurecer `work_contexts` e `prescription_models` com `hasOnly` | Aberta |
| `PEND-04` | **P2** | Segurança / Deps | Resolver alerta Dependabot `#1` na branch `main` | Aberta |
| `PEND-05` | **P2** | QA / E2E Produção | Validar ao vivo Cofre E2EE e fluxos binários da Nüwa | Aberta |
| `PEND-06` | **P2** | UX Clínica / Pediatria | Avaliar atalho humano de confirmação de peso no card A2UI | Aberta |
| `PEND-07` | **P3** | PWA / Performance | Monitorar orçamento de precache do Service Worker (`~5.49 MiB`, gate `<= 6.00 MiB`) | Aberta |
| `PEND-08` | **P3** | Qualidade / Docs | Alinhar escopo do `npm run lint:md` no CI | Concluída |
| `PEND-09..14` | **P1/P2** | UI/UX & Design System | Refinamento Protocolos, Documentos e tokens `ui-satin` | Concluída |

---

## 2. Detalhamento das Pendências Abertas (PACIF)

### `PEND-01` — Ativar Firebase App Check Enforcement em Produção (**P1**)

- **Papel:** Engenheiro de Segurança Cloud / DevOps Firebase.
- **Ação:** Registrar a chave de site reCAPTCHA v3 no Firebase App Check, configurar `_FIREBASE_APP_CHECK_SITE_KEY` no trigger `gcpmain` (`cloudbuild.yaml`), validar emissão do cabeçalho `X-Firebase-AppCheck` pelo cliente em produção e habilitar `APP_CHECK_ENFORCE=true` no trigger `gcpmain-api` (`prescmed-api`).
- **Contexto:** Atualmente `APP_CHECK_ENFORCE` está `'false'` em `prescmed-api` e `_FIREBASE_APP_CHECK_SITE_KEY` está vazio em `cloudbuild.yaml`. O cliente já possui inicialização lazy resiliente de App Check e CSP preparada para `www.google.com` e `www.recaptcha.net`.
- **Intenção:** Proteger os endpoints do BFF de IA (`prescmed-api`) contra abuso automatizado, scraping e consumo indevido de cota da Gemini API sem degradar a experiência offline-first do SPA.
- **Formato:** PR/alteração nos triggers `gcpmain` e `gcpmain-api` + evidência de requisição autenticada em `https://precmed.web.app` retornando `200` com `X-Firebase-AppCheck` válido e rejeição `401`/`403` para chamada sem token App Check.

---

### `PEND-02` — Automatizar Validação e Deploy de `firestore.rules` (**P1**)

- **Papel:** Engenheiro de Plataforma / CI-CD.
- **Ação:** Adicionar validação sintática automatizada de `firestore.rules` no GitHub Actions e incluir etapa controlada de publicação de regras (somente quando `firestore.rules` mudar na `main` ou via workflow dedicado com conta de serviço restrita) para o projeto `agent-md-506215`.
- **Contexto:** O `cloudbuild.yaml` atual publica apenas a imagem Docker no Cloud Run (`prescmed`). Na entrega da v3, o código foi publicado automaticamente, mas `firestore.rules` permaneceu desatualizado em produção até ser publicado manualmente.
- **Intenção:** Eliminar deriva (*drift*) entre o repositório Git e o release ativo do Firestore em produção, evitando erros `PERMISSION_DENIED` silenciosos após deploys de novas coleções ou schemas.
- **Formato:** Workflow/step versionado em `.github/workflows/` ou `cloudbuild.yaml` + teste bem-sucedido de dry-run/validação no CI + atualização da seção CI/CD em `.context/context.md`.

---

### `PEND-03` — Endurecer `work_contexts` e `prescription_models` com Whitelists Explícitas (**P2**)

- **Papel:** Especialista em Firestore Security Rules (`firestore-rules-author`).
- **Ação:** Substituir a validação genérica `data.keys().size() <= 30` em `isValidWorkContextDoc` e `isValidPrescriptionModelDoc` por whitelists explícitas (`hasOnly`) e limites individuais de tipo/tamanho por campo, mantendo compatibilidade retroativa com logos Base64 opcionais, `contentJson` do Tiptap e campos legados.
- **Contexto:** `profile/doctor`, `vault_meta/config` e `vault_blobs/{blobId}` já possuem `hasOnly` estrito, enquanto `work_contexts` e `prescription_models` ainda permitem chaves arbitrárias até o limite de 30 campos.
- **Intenção:** Bloquear poluição de schema e vetores de escrita excessiva por campo individual nessas duas subcoleções, mantendo 100% de compatibilidade com documentos já sincronizados pelos médicos.
- **Formato:** Patch em `firestore.rules` + novos casos adversariais em Vitest (`src/__tests__/`) + validação sintática + publicação de novo ruleset no Firebase.

---

### `PEND-04` — Resolver Alerta Dependabot `#1` na Branch `main` (**P2**)

- **Papel:** Engenheiro de Aplicação / Segurança de Dependências.
- **Ação:** Inspecionar o alerta `https://github.com/melkidonadonmed-lgtm/PCM/security/dependabot/1`, atualizar a dependência afetada nos lockfiles (`package-lock.json` e/ou `server/package-lock.json`) e reexecutar a bateria completa de verificação.
- **Contexto:** Existe um alerta Dependabot aberto de severidade baixa na branch `main`. O projeto utiliza Node 24 LTS, Vite 8, React 19, TypeScript 7 (`src/`) e Hono/Node (`server/`).
- **Intenção:** Manter a superfície de dependências livre de vulnerabilidades conhecidas (zero alertas abertos no GitHub Security).
- **Formato:** Commit com lockfile atualizado + saída limpa de `npm run verify` e `npm --prefix server run test` + fechamento automático do alerta no GitHub.

---

### `PEND-05` — Validar E2E ao Vivo em Produção: Cofre E2EE e Fluxos Binários da Nüwa (**P2**)

- **Papel:** Engenheiro de QA / Verificação Clínica E2E.
- **Ação:** Executar bateria E2E autenticada em `https://precmed.web.app` cobrindo: (1) criação, sync pull/push e rotação de senha via Recovery Key no Cofre E2EE com o ruleset `8310c5a8`; (2) upload real de PDF/DOCX/imagem em `/api/v1/ai/import-document` (validando `verifiedExcerpts` e checkbox decimal HITL); e (3) ditado de áudio curto `pt-BR` em `/api/v1/ai/transcribe` (`gemini-3.5-transcribe`).
- **Contexto:** As suítes determinísticas locais (`546` client + `45` server) passam e a bateria textual da Nüwa está validada em produção (`9/9 PASS`), mas os fluxos binários reais e o Cofre E2EE em produção com o novo ruleset ainda precisam de validação ponta a ponta ao vivo.
- **Intenção:** Comprovar funcionamento real em produção sem erros de CORS, CSP, `PERMISSION_DENIED`, timeout ou regressão YMYL.
- **Formato:** Checklist E2E com status PASS/FAIL por fluxo, evidência de `0` erros no console do navegador e `0` erros `4xx`/`5xx` nos logs do Cloud Run (`prescmed-api`).

---

### `PEND-06` — Avaliar Atalho Humano de Confirmação de Peso no Card A2UI Pediátrico (**P2**)

- **Papel:** Product Designer Clínico / Engenheiro Frontend YMYL (`prescmed-clinical-reviewer` na revisão).
- **Ação:** Desenhar e avaliar botão explícito de confirmação humana (`"Confirmar peso no prontuário: XX kg"`) exibido quando um card A2UI pediátrico for bloqueado pela trava `"Sem peso, sem dose"`, mas o médico tiver mencionado o peso no texto do chat.
- **Contexto:** A trava determinística `"Sem peso, sem dose"` impede qualquer cálculo pediátrico sem `patient.weightKg` validado no prontuário, o que é inegociável por segurança clínica (YMYL).
- **Intenção:** Reduzir atrito no fluxo ambulatorial pediátrico sem jamais auto-preencher peso silenciosamente pela IA, mantendo o médico como autor explícito da confirmação.
- **Formato:** Especificação curta de UX + implementação com teste adversarial garantindo que o peso nunca é aplicado sem clique explícito do médico + revisão clínica (`prescmed-clinical-reviewer`).

---

### `PEND-07` — Monitorar Orçamento de Precache do Service Worker (`dist/sw.js`) (**P3**)

- **Papel:** Engenheiro Frontend / Performance PWA.
- **Ação:** Monitorar o tamanho total do precache do PWA (`~5.48 MiB` / `69` entradas) e, caso novas adições de protocolos ou catálogos aproximem o bundle do teto de `6 MiB`, avaliar divisão sob demanda de `protocols-catalog` ou compressão de ativos mantendo o funcionamento 100% offline dos recursos essenciais.
- **Contexto:** O gate `scripts/verify-dist-chunks.mjs` (`npm run verify:dist`) já bloqueia vazamento de `vendor-firebase`, `vendor-canvg`, `vendor-pdf-canvas` (no entry) e `ai-assistant` para dentro do `dist/sw.js`.
- **Intenção:** Preservar tempo rápido de instalação/atualização do PWA em conexões móveis de plantão sem comprometer o modo offline-first.
- **Formato:** Registro periódico pós-build no relatório de `verify:dist` e, se ultrapassar `6 MiB`, PR de otimização de chunking com `verify:dist` verde.
