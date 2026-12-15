# Registro de Pendências — Framework PACIF (`PresCMed` / `PCM`)

> **Atualizado em:** `2026-12-15` | **Projeto Firebase:** `agent-md-506215` | **Produção:** `https://precmed.web.app` (`prescmed-00163-geg` + `prescmed-api-00016-qub`)
>
> **Framework adotado — PACIF:**
>
> - **P — Papel:** Especialidade ou agente responsável pela execução.
> - **A — Ação:** Tarefa concreta a executar.
> - **C — Contexto:** Estado técnico atual, arquivos envolvidos e restrições do repositório.
> - **I — Intenção:** Objetivo de negócio, segurança, clínica (YMYL) ou operação esperado.
> - **F — Formato:** Entregável concreto e critério objetivo de conclusão (*Definition of Done*).

---

## 0. Status Recente (Encerrado em `2026-12-15`)

- [x] **Deploy SPA v3 (`86236393`):** Build `gcpmain` (`308711d2-b9da-49dc-bda3-a87e4d96f1da`) concluído com `SUCCESS` no Cloud Run (`prescmed-00163-geg`) e servindo via Firebase Hosting (`https://precmed.web.app`, `HTTP/2 200`).
- [x] **Publicação de `firestore.rules` v3:** Auditado via `firestore-rules-author`, validado com `21/21` testes Vitest e compilador Firebase Rules (`0` erros/avisos), publicado no release `projects/agent-md-506215/releases/cloud.firestore` (ruleset `8310c5a8-1a3f-4651-8de2-e5d5cbdf5a95`) com correspondência exata byte a byte (`11.164` bytes — `vault_meta`, `vault_blobs` e `scopeMode` ativos).
- [x] **Refinamento UI/UX & Conformidade `ui-satin` / `ui-visual-tokens` (`PEND-09` a `PEND-14`):** Entalhe removido de `.nav-segmented-tray`/`.panel-recessed`, `99` erros do auditor `ui-kit-check.mjs` zerados (`0` erros em `src/index.css` e `src/styles/*`), cards de patologia compactos com corpo expansível (`ProtocolPathologyCard`), índice `A–Z` lateral fixo junto à rolagem (`ProtocolAlphabetRail`), lista consolidada de filtros aplicáveis (`ProtocolFiltersMenu`), ações enxutas em Documentos (`Exportar`, `Editor A4`, `PDF`), anti-zoom iOS nos inputs e controles `.satin-soft` na Nüwa — `npm run verify` (`490/490` testes + `verify:dist` OK) e `npm run design:lint` (`0` erros) verdes.

---

## 1. Visão Geral das Pendências Abertas

| ID | Prioridade | Área | Título | Status |
| :---: | :---: | :--- | :--- | :---: |
| `PEND-01` | **P1** | Segurança / Firebase | Ativar Firebase App Check Enforcement em produção | Aberta |
| `PEND-02` | **P1** | CI/CD / Firebase | Automatizar validação e deploy de `firestore.rules` | Aberta |
| `PEND-03` | **P2** | Segurança / Firestore | Endurecer `work_contexts` e `prescription_models` com `hasOnly` | Aberta |
| `PEND-04` | **P2** | Segurança / Deps | Resolver alerta Dependabot `#1` na branch `main` | Aberta |
| `PEND-05` | **P2** | QA / E2E Produção | Validar ao vivo Cofre E2EE e fluxos binários da Nüwa | Aberta |
| `PEND-06` | **P2** | UX Clínica / Pediatria | Avaliar atalho humano de confirmação de peso no card A2UI | Aberta |
| `PEND-07` | **P3** | PWA / Performance | Monitorar orçamento de precache do Service Worker (`~5.38 MiB`) | Aberta |
| `PEND-08` | **P3** | Qualidade / Docs | Alinhar escopo do `npm run lint:md` no CI | Aberta |
| `PEND-09` | **P1** | UI/UX · Protocolos | Tornar card de patologia compacto por padrão com corpo expansível | Concluída |
| `PEND-10` | **P1** | UI/UX · Protocolos | Migrar índice A–Z para barra lateral fixa junto à rolagem (scrubber) | Concluída |
| `PEND-11` | **P2** | UI/UX · Protocolos | Substituir carrossel de especialidades por lista de filtros aplicáveis | Concluída |
| `PEND-12` | **P2** | UI/UX · Documentos | Enxugar rótulos de ação em Atestado/Encaminhamento (ícone WPP + PDF) | Concluída |
| `PEND-13` | **P1** | Design System · `ui-satin` | Retirar entalhe rebaixado (`.nav-segmented-tray`) das barras de abas | Concluída |
| `PEND-14` | **P2** | Design System · Tokens | Sanear conformidade `ui-satin` / `ui-visual-tokens` (`99` erros -> `0`) | Concluída |

---

## 2. Detalhamento em PACIF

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
- **Contexto:** O `cloudbuild.yaml` atual publica apenas a imagem Docker no Cloud Run (`prescmed`). Na entrega da v3, o código foi publicado automaticamente, mas `firestore.rules` permaneceu desatualizado em produção por 5 dias até ser publicado manualmente.
- **Intenção:** Eliminar deriva (*drift*) entre o repositório Git e o release ativo do Firestore em produção, evitando erros `PERMISSION_DENIED` silenciosos após deploys de novas coleções ou schemas.
- **Formato:** Workflow/step versionado em `.github/workflows/` ou `cloudbuild.yaml` + teste bem-sucedido de dry-run/validação no CI + atualização da seção CI/CD em `.context/context.md`.

---

### `PEND-03` — Endurecer `work_contexts` e `prescription_models` com Whitelists Explícitas (**P2**)

- **Papel:** Especialista em Firestore Security Rules (`firestore-rules-author`).
- **Ação:** Substituir a validação genérica `data.keys().size() <= 30` em `isValidWorkContextDoc` e `isValidPrescriptionModelDoc` por whitelists explícitas (`hasOnly`) e limites individuais de tipo/tamanho por campo, mantendo compatibilidade retroativa com logos Base64 opcionais, `contentJson` do Tiptap e campos legados.
- **Contexto:** A auditoria de `2026-12-15` confirmou que `profile/doctor`, `vault_meta/config` e `vault_blobs/{blobId}` já possuem `hasOnly` estrito, enquanto `work_contexts` e `prescription_models` ainda permitem chaves arbitrárias até o limite de 30 campos.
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
- **Contexto:** Os testes unitários/integração locais (`490` client + `45` server) passam e a bateria textual da Nüwa está validada em produção (`9/9 PASS`), mas os fluxos binários reais e o Cofre E2EE em produção com o novo ruleset ainda precisam de validação ponta a ponta ao vivo.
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
- **Ação:** Monitorar o tamanho total do precache do PWA (`~5.38 MiB` em `63` entradas) e, caso novas adições de protocolos ou catálogos aproximem o bundle do teto de `6 MiB`, avaliar divisão sob demanda de `protocols-catalog` ou compressão de ativos mantendo o funcionamento 100% offline dos recursos essenciais.
- **Contexto:** O gate `scripts/verify-dist-chunks.mjs` (`npm run verify:dist`) já bloqueia vazamento de `vendor-firebase`, `vendor-canvg`, `vendor-pdf-canvas` (no entry) e `ai-assistant` para dentro do `dist/sw.js`.
- **Intenção:** Preservar tempo rápido de instalação/atualização do PWA em conexões móveis de plantão sem comprometer o modo offline-first.
- **Formato:** Registro periódico pós-build no relatório de `verify:dist` e, se ultrapassar `6 MiB`, PR de otimização de chunking com `verify:dist` verde.

---

### `PEND-08` — Alinhar Escopo do `npm run lint:md` para Uso no CI (**P3**)

- **Papel:** Engenheiro de Qualidade / Documentação.
- **Ação:** Configurar `.markdownlint-cli2.jsonc` para focar nas documentações canônicas (`README.md`, `AGENTS.md`, `DESIGN.md`, `SECURITY.md`, `docs/*.md`, `.context/*.md`) ou corrigir os avisos `MD022`/`MD032` nos arquivos legados de `.agents/` e `docs/superpowers/`.
- **Contexto:** Atualmente `npm run lint:md` reporta avisos em arquivos históricos/legados, impedindo sua ativação como portão obrigatório no CI.
- **Intenção:** Garantir consistência automática da documentação viva sem ruído de arquivos arquivados.
- **Formato:** Configuração atualizada de markdownlint + `npm run lint:md` saindo com código `0`.

---

### `PEND-09` — Card de Patologia Compacto por Padrão com Corpo Expansível (**P1**)

- **Papel:** Product Designer Clínico / Engenheiro Frontend (`ui-satin` + `ui-layout-architecture`).
- **Ação:** Refatorar `ProtocolPathologyCard.tsx` para iniciar recolhido exibindo apenas o cabeçalho essencial do card (nome da patologia, metadados enxutos e indicador de expansão), revelando resumo de 1ª linha, lista de medicamentos com checkboxes, alerta clínico e botões de ação somente ao expandir o card (ou abrir o drawer de detalhe).
- **Contexto:** Em `src/components/protocols/ProtocolPathologyCard.tsx`, cada `<article>` hoje nasce aberto com badges, resumo, até 3 medicamentos em caixa `.panel-recessed`, nota clínica e rodapé de ações, gerando altíssima altura vertical no mobile/desktop e dificultando a varredura rápida dos 57 protocolos.
- **Intenção:** Maximizar a densidade escaneável da lista de patologias em plantão (redução de ruído cognitivo) mantendo acesso imediato por 1 toque às condutas e aplicação na receita.
- **Formato:** Patch em `ProtocolPathologyCard.tsx` com semântica acessível (`<button aria-expanded aria-controls>`), estado recolhido por padrão, preservação integral da trava `"Sem peso, sem dose"` e dos selos sanitários (RDC 471 / Portaria 344) + testes Vitest atualizados.

---

### `PEND-10` — Índice Alfabético A–Z Fixo na Barra de Rolagem (Scrubber Rail) (**P1**)

- **Papel:** Engenheiro Frontend / Especialista em Ergonomia Mobile & Desktop.
- **Ação:** Remover a fileira horizontal estática de botões A–Z no topo de `PrescriptionsAndProtocolsView.tsx` e implementar um trilho alfabético vertical (`A–Z`) fixo/`sticky` ancorado à borda direita junto à barra de rolagem, com agrupamento por âncoras (`data-letter`) na lista de patologias, destaque da letra visível atual (*scroll-spy*) e salto suave sem filtrar/ocultar o restante da lista nem perder a posição.
- **Contexto:** A barra horizontal atual (`fieldset[aria-label="Índice alfabético A a Z"]`) rola para fora da viewport e aplica filtro duro por letra, fazendo o médico perder o contexto de onde está na lista ao clicar ou rolar.
- **Intenção:** Oferecer navegação alfabética contínua estilo lista de contatos (sempre acessível ao polegar/cursor durante a rolagem) e liberar altura útil no cabeçalho da tela de protocolos.
- **Formato:** Componente dedicado de trilho lateral A–Z (`sticky`/fixo respeitando `MobileBottomNav`, safe-area e alvos táteis) + remoção da faixa horizontal no topo + testes de navegação por letra e acessibilidade por teclado.

---

### `PEND-11` — Lista Estruturada de Filtros Aplicáveis em Protocolos (**P2**)

- **Papel:** Product Designer / Engenheiro Frontend.
- **Ação:** Substituir o carrossel horizontal longo de especialidades (`fieldset[aria-label="Filtrar por especialidade"]`, com 16 chips lado a lado que cortam na borda) por um botão/controle de **Filtros** que abre uma lista estruturada de filtros aplicáveis (Especialidade com contadores, Público/Pediátrico, Regime Sanitário — Simples / RDC 471 / Controle Especial), exibindo na barra apenas chips resumidos dos filtros ativos e o botão `.chip-neutral` para limpar.
- **Contexto:** Em `src/components/PrescriptionsAndProtocolsView.tsx` (linhas 495–513), os 16 botões de especialidade em linha única com `overflow-x-auto` estouram a largura útil e ocultam opções além da 4ª categoria no mobile/tablet.
- **Intenção:** Tornar todos os filtros combináveis visíveis em uma lista limpa e escaneável, reduzindo poluição visual no topo da tela de protocolos.
- **Formato:** Popover/lista de filtros acessível (teclado + mobile) em `PrescriptionsAndProtocolsView.tsx` com contagem de protocolos por opção e chips removíveis de estado ativo + cobertura em `prescriptionsAndProtocols.test.tsx`.

---

### `PEND-12` — Rótulos Concisos nos Botões de Ação de Documentos Clínicos (**P2**)

- **Papel:** Product Designer Clínico / Engenheiro Frontend.
- **Ação:** Reduzir a verbosidade do cluster de ações em `CertificateAndReferral.tsx` e `ReferralFormSection.tsx`: (1) substituir `"Enviar no WhatsApp"` por botão icônico (ícone WhatsApp/Exportar com `aria-label` e `title` descritivos) ou rótulo curto `"Exportar"`; (2) encurtar `"Visualizar & Baixar PDF"` para um único rótulo curto (ex.: `"PDF"` ou `"Emitir PDF"`), mantendo paridade com `PrintPreview.tsx` (`"WhatsApp"` / `"Baixar PDF"`); e (3) alinhar `"Editar no Editor A4"` (ex.: `"Editor A4"`) para eliminar o truncamento do título `"Emissão de Atesta..."` em viewports estreitos.
- **Contexto:** Nos cabeçalhos de `src/components/CertificateAndReferral.tsx` (linhas 246–291) e `src/components/ReferralFormSection.tsx` (linhas 216–261), os 3 botões longos quebram em duas linhas e espremam o título `<h2>` no mobile/tablet.
- **Intenção:** Garantir leitura imediata das ações sem quebra desbalanceada nem truncamento do título do documento, seguindo a hierarquia enxuta de `DESIGN.md` e `ui-satin`.
- **Formato:** Atualização dos botões em `CertificateAndReferral.tsx` e `ReferralFormSection.tsx` com `min-h-[44px]`/`48px`, `aria-label` completo para acessibilidade e testes atualizados.

---

### `PEND-13` — Remover Entalhe Rebaixado (`.nav-segmented-tray`) das Barras de Abas (**P1**)

- **Papel:** Engenheiro Frontend / Design System (`ui-satin`).
- **Ação:** Eliminar o aspecto de "entalhe" côncavo (`--surface-recessed` + `--bench-recess-shadow` com `box-shadow: inset 0 1px 3px ...`) da classe `.nav-segmented-tray` em `src/styles/visual-craft.css` e nos containers de abas (`ClinicalDocumentsHub.tsx`, `HospitalWardModuleView.tsx`, `ScoreboardModuleView.tsx`, `PatientsHubView.tsx`, `PrescriptionBuilder.tsx`, `PrescriptionPreviewColumn.tsx`, `HospitalQuickAdmissionModal.tsx`), migrando-os para superfície plana/acolchoada `.satin-soft` (`--satin-surface-2`, `border: 1px solid transparent`, filete superior `inset 0 1px 0 var(--satin-rim-top)` + sombra externa de contato, zero `inset` côncavo) ou `.nav-segmented-track` limpo sem poço rebaixado.
- **Contexto:** Hoje `.nav-segmented-tray` aplica `--bench-recess-shadow` (`inset 0 1px 3px` no Light e `inset 0 2px 5px` no Dark), criando um sulco visual pesado que também acentua o corte horizontal das abas à direita no mobile. A especificação canônica de `ui-satin` proíbe explicitamente `.satin-recessed` ou `box-shadow: inset` côncavo em switches/segmented controls, restringindo depressão tonal exclusivamente a campos de escrita (`input`, `textarea`, `select`).
- **Intenção:** Unificar visualmente todas as barras de abas sob a família **Soft** do `ui-satin`, eliminando o entalhe que o usuário reprovou em Documentos Clínicos e no Módulo Hospitalar.
- **Formato:** Refatoração de `.nav-segmented-tray` em `src/styles/visual-craft.css` (e ajuste dos wrappers de abas) + atualização dos testes em `src/__tests__/visualCraftAndTokensAudit.test.tsx` + verificação visual Light/Dark em mobile e desktop.

---

### `PEND-14` — Saneamento Determinístico de Conformidade `ui-satin` & `ui-visual-tokens` (**P2**)

- **Papel:** Arquiteto de Design System Frontend (`ui-satin` + `ui-visual-tokens`).
- **Ação:** Zerar os `83` erros determinísticos reportados por `ui-kit-check.mjs audit src/styles` e alinhar o contrato de superfícies e tokens do PCM:
  1. **Zero preto puro (`oklch(0 0 0 / ...)`)**: substituir ~62 ocorrências em `dark-theme.css`, `satin-controls.css`, `satin-surface.css`, `tactile-components.css`, `globals.css`, `visual-craft.css` e `a4-and-editor.css` por OKLCH tingido no matiz da liga (`L >= 0.08`, ex.: `oklch(0.08 0.008 268 / ...)`).
  2. **100% sRGB (`in_srgb=True`)**: recalibrar as `10` cores fora do gamut sRGB em `dark-theme.css` (`oklch(0.385 0.070 186)`, `oklch(0.785 0.145 18)`, `oklch(0.810 0.145 18)`), `globals.css` (`oklch(0.365 0.068 186)`, `oklch(0.445 0.185 18)`, `oklch(0.490 0.125 60)`) e `satin-controls.css` (`oklch(0.320 0.064 186)`, `oklch(0.358 0.066 186)`, `oklch(0.335 0.145 18)`, `oklch(0.18 0.08 18 / ...)`).
  3. **Zero entalhe `inset` côncavo em `:active` e controles**: remover `inset 0 2px 4px` em `.sidebar-nav-item:active`, `.pill-tactile-*:active`, `.mobile-nav-item:active`, `.btn-tactile-*:active` e `.tactile-input` (campos de escrita devem usar `--shadow-field-soft: 0 1px 0 var(--rim-recessed)` sem sombra côncava interna; botões em `:active` usam `scale(0.985) translateY(1px)` + `--shadow-press`).
  4. **Contrato de pseudo-elementos & camadas**: mover o micro-grão SVG `128×128` de `::after` para `::before` (`z-index: -1`, `isolation: isolate`, reservando `::after` para `[data-specular]`) em `satin-surface.css`; declarar `@layer reset, base, tokens, layout, theme, surfaces, components, utilities;` na 1ª linha de `src/index.css`; corrigir `minmax()` sem `min(100%, ...)` em `globals.css`.
  5. **Anti-zoom iOS e calma visual de bordas**: garantir `font-size: max(1rem, var(--text-base))` em inputs/selects/textareas (evitando `text-xs` em inputs móveis) e suavizar o excesso de bordas opacas simultâneas nos chips/botões internos (inclusive na subbarra da Nüwa em `ClinicalAiAssistantPanel.tsx`, usando `.satin-soft` com `border: 1px solid transparent` em superfícies acolchoadas).
- **Contexto:** Auditoria executada em `2026-12-15` com `node .../ui-visual-tokens/scripts/ui-kit-check.mjs audit src/styles` retornou `AUDIT FAIL (8 arquivos, 83 erros, 4 avisos)`, explicando tecnicamente tanto o "entalhe" percebido pelo usuário quanto o peso excessivo de bordas e sombras escuras chapadas.
- **Intenção:** Atingir paridade real com a física óptica de 5 variáveis de sombra, polaridade assimétrica OKLCH 100% sRGB e família tátil Satin/Matte/Soft sem regressão na Folha A4 nem no contraste WCAG 2.2 AA/AAA.
- **Formato:** PR de tokens/CSS com `ui-kit-check.mjs audit src/styles` em `0` erros, `npm run design:lint` verde, `npm run verify` verde e validação visual Light/Dark.
