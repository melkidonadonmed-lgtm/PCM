# Plano de Sanitização de Navegação, Ergonomia Mobile e Redesign do Chat Nüwa em Acrílico

> **Data:** 2026-12-10  
> **Status:** `ARQUIVADO / EXECUTADO (FASES 1–4 CONCLUÍDAS E MERGIDAS NA MAIN)`  
> **Nota:** Documento histórico. Para o estado vivo atual, consulte [`.context/context.md`](../../.context/context.md).  
> **Worktree Alvo:** `database_backend_assessment` (`PCM`)  
> **Marca do Assistente:** **Nüwa** *(女娲 — Nǚwā)*  
> **Governança Inegociável:** **Executor ≠ Revisor** (`ui-judge` + `egm-codebase-details` em todas as fases; `prescmed-clinical-reviewer` na Fase 2 caso haja alteração em `AiAssistantCards.tsx` e na Fase 3 se houver alteração funcional em fluxos de prescrição/editor).

---

## 1. Diagnóstico Consolidado (Código + Inspeção Ao Vivo)

A auditoria cruzada entre o ambiente publicado (`https://precmed.web.app/` em Desktop `1440x900` e Mobile `390x844`), o `@[plugin:ui-kits]` e os arquivos-fonte reais da worktree `database_backend_assessment` identificou 10 pontos em 3 níveis de severidade:

### P0 — Bugs Funcionais & Colisões Críticas

| # | Problema | Causa Exata no Código | Impacto |
| :-: | :--- | :--- | :--- |
| **1** | **Histórico do navegador quebrado (Voltar / Avançar)** | `src/hooks/useNavigationSync.ts` (`L85-L95`) grava apenas `window.history.replaceState` e mantém `[activeTab]` nas dependências do efeito de `hashchange` (`L82`). | O botão Voltar do browser/celular não retorna à tela anterior. |
| **2** | **Colisão direta entre FAB IA, 4 emissores de Toast e conteúdo** | `AppGlobalModalsAndOverlays.tsx:522-532` fixa o FAB em `bottom-24 right-4 lg:bottom-6 lg:right-6`, colidindo com **4 toasts fixos independentes** (`AppGlobalModalsAndOverlays.tsx:543-556`, `DocumentEditorView.tsx:363-368`, `PrescriptionBuilder.tsx:518-538`, `SusDocumentsFiller.tsx:459-468`) e sobrepondo `2ª VIA` da `FolhaA4`, `+ Prescrever` em Pediatria e controles em `#hospital` no mobile. | Toasts e FAB disputam o mesmo quadrante; `MobileBottomNav` (`z-50`) e o painel IA (`z-[60]`) cobrem ou competem com os toasts. |
| **3** | **Login Google inacessível no Mobile `< 640px`** | `CloudAuthButton` em `src/components/Header.tsx` (`L41-L188`) usa `hidden sm:flex` e não existe em `Sidebar.tsx`, enquanto `ClinicalAiAssistantPanel.tsx` (`L163`) orienta autenticar *"na barra lateral"*. | Usuário no celular (`390px`) fica sem botão acessível para autenticar na nuvem e liberar o chat IA. |

### P1 — Arquitetura de Informação & Consistência de Navegação

| # | Problema | Causa Exata | Direção Alvo |
| :-: | :--- | :--- | :--- |
| **4** | **Topbar Desktop mutante e redundante** | `Header.tsx` (`L210-L263`) troca os 3 macro-contextos por `quickNavTabs` (6 rótulos diferentes, incluindo `Receitas`, mas omitindo `Prescrições` e `Editor A4`) ao recolher a Sidebar. | Manter a Sidebar/Rail (`lg:w-16` / `64px`) como dona dos módulos e deixar a Topbar estável com os 3 macro-contextos + utilidades globais. |
| **5** | **Nomenclatura inconsistente (4 nomes por rota)** | Divergência entre `Header.tsx`, `SidebarKitsAndFooterSection.tsx`, `MobileBottomNav.tsx` e `CommandPaletteModal.tsx` (`Prescrever` vs `Receitas`; `APAC` vs `Guias SUS`; `Scores` vs `Escores`; `Pediatria` vs `Doses`). | Centralizar dicionário único (`SSOT`) de rotas, `shortLabel` (mobile) e rótulos em `src/config/navigation.ts`. |
| **6** | **Ordem espacial desalinhada de `Alt+1..8`** | `useNavigationSync.ts` (`L125-L134`), `SidebarKitsAndFooterSection.tsx` (`L15-96`) e `CommandPaletteModal.tsx` (`L531`) mapeiam `Alt+1..8` fora da ordem vertical. | Alinhar `Alt+1..7` de cima para baixo (`1..7`), unificando `sus` em `Documentos` (`#documents/sus`). |
| **7** | **Gatilho duplo do Drawer no Mobile + retorno fixo em `#editor`** | `Header.tsx` (`btn-toggle-sidebar`, `L314`) e `MobileBottomNav.tsx` (`Mais`, `L117`) abrem o mesmo drawer no mobile; `EditorTopActionsBar.tsx` (`L277-L288`) exibe botão de retorno fixo como `"Receita"` independentemente da origem. | Manter apenas `Mais` no mobile (`< 1024px`) e sincronizar retorno contextual em `#editor` com `history.state?.pcmNavDepth`. |

### P2 — Ergonomia Mobile (`390px`), Overflow & Semântica de Overlays

| # | Problema | Detalhe |
| :-: | :--- | :--- |
| **8** | **Overflow horizontal no Mobile (`390x844`)** | Em `#editor`, `EditorTextFormattingToolbar.tsx` (`L163`) + pai excedem `390px`; em `#hospital`, `HospitalWardModuleView.tsx` (`L235-260`), `HospitalAnalyticsDashboardSection.tsx` (`L149-174`) e `.breadcrumbsList` (`src/styles/globals.css:214`) sofrem corte ou estouro lateral. |
| **9** | **Painel IA sem semântica de diálogo, altura `100vh` & `:hover` preso** | `ClinicalAiAssistantPanel.tsx` (`L64-L66`) usa `<aside>`; `useNavigationSync.ts` (`L120`) bloqueia `Alt+*` para qualquer `[role="dialog"]` (mesmo não modal); `src/index.css` (`L102`) e `src/App.tsx` (`L374`) usam `100vh`/`min-h-screen`; CSS em `tactile-components.css`, `satin-controls.css`, `globals.css` e `a4-and-editor.css` tem `:hover` fora de `@media (hover: hover) and (pointer: fine)`. |
| **10** | **Hierarquia visual em `AcoesDaReceita.tsx` & sub-abas sem URL** | Em `AcoesDaReceita.tsx` (`L69-L82`), `Imprimir / Gerar PDF` usa destaque primário mesmo com `itemsCount === 0` (embora deva permanecer **habilitado** para receita em branco); as **5** sub-visões de `HospitalWardModuleView.tsx` (`L28-L33`) e **2** de `PrescriptionsAndProtocolsView.tsx` (`L51`) vivem só em `useState` local sem URL. |

---

## 2. Arquitetura Alvo, Orçamento PWA & Reconciliação `@[plugin:ui-kits]`

```mermaid
flowchart TB
    subgraph Topbar["Topbar Estável (64px / h-16) — 100% Matte (zero backdrop-blur no Header)"]
        direction LR
        TL["Hambúrguer (lg+) + Logo PCM"] --- TC["3 Macro-Contextos (Ambulatorial · Escores · Hospitalar)"] --- TR["Buscar (Ctrl+K) · Nüwa (Alt+N) · Nuvem · LGPD · Tema"]
    end

    subgraph Nav["Navegação Principal — SSOT Único (src/config/navigation.ts)"]
        direction LR
        NS["Mobile/Tablet < 1024px (lg): MobileBottomNav (5 itens com shortLabel) + Drawer exclusivo em Mais<br/>Desktop >= 1024px (lg): Rail 4rem (64px) <-> Sidebar 16rem (256px)"]
    end

    subgraph Mods["7 Módulos Padronizados (Alt+1..7) — APAC/SUS unificado em Documentos"]
        M1["1. Receitas (Alt+1)"]
        M2["2. Protocolos (Alt+2)"]
        M3["3. Documentos & SUS (Alt+3)"]
        M4["4. Editor A4 (Alt+4)"]
        M5["5. Pediatria (Alt+5)"]
        M6["6. Escores (Alt+6)"]
        M7["7. Hospitalar (Alt+7)"]
    end

    Topbar --> Nav --> Mods
    TR -->|"AiAssistantUiContext isolado (zero re-render em FolhaA4) -> lazy chunk ai-assistant"| Chat["Painel Nüwa Acrílico (Obsidiana/Alabastro WCAG AA + Fresnel + role=dialog aria-modal=false)"]
```

### Reconciliação `@[plugin:ui-kits]` (`ui-glassmorphism` + `ui-layout-architecture`) vs. `DESIGN.md` v8.0.0

Extraem-se os ganhos ergonômicos e ópticos **sem quebrar** `DESIGN.md` v8.0.0, o contraste WCAG AA nem os testes automatizados:

| Origem | Princípios Extraídos e Adaptados ao PCM | O que foi Ignorado / Adaptado e Por Quê |
| :--- | :--- | :--- |
| **`ui-glassmorphism`** | `isolation: isolate`; `border: 1px solid transparent` + aro Fresnel `1.5px` em `::before` (`mask-composite: exclude` / `-webkit-mask-composite: xor`) + fallback válido `@supports not ((mask-composite: exclude) or (-webkit-mask-composite: xor))`; sombras externas tingidas exclusivamente via `color-mix(in oklab, ...)` (zero `rgba(0,0,0,>0)` ou preto puro); campo `.surface-ai-recessed` restrito ao `<textarea>`; fallbacks `@supports not (backdrop-filter: blur(1px))`, `@media (prefers-reduced-transparency: reduce)`, `:root[data-fx="reduced"]`, `@media (prefers-contrast: more)` (`border: 1px solid var(--ink-primary)` + fundo sólido) e `@media (forced-colors: active)` (`Canvas`/`CanvasText`/`ButtonBorder`, ocultando `::before`/`::after`). | **Adaptação obrigatória de opacidade sobre `FolhaA4` branca (`#FFFFFF`):** `ui-glassmorphism` prevê `alpha 0.40` em cards sobre fotos; sobre `FolhaA4` branca no Modo Escuro, `0.78` cai para ~3,39:1 (`REPROVADO` em WCAG AA). Logo, usar **Obsidiana neutra `DESIGN.md` (`C <= 0.006, H = 268`) em `oklch(0.165 0.006 268 / 0.92)`** (`0.94` no header e `>= 0.92` nos cards clínicos internos, elevando `--ink-secondary` e `--ink-muted` locais dentro do painel para garantir `>= 4.5:1` sobre `#FFFFFF`), e **Alabastro `oklch(0.985 0.004 268 / 0.88)`** no Claro (`0.93` no header). Ignorados também: troca de fonte (`IBM Plex Sans` é contrato `DESIGN.md`), `.glass-topbar` no `Header` (`visualCraftAndTokensAudit.test.tsx:439`), `[data-specular]::after` via JS e `<feDisplacementMap>`. |
| **`ui-layout-architecture`** | Alvos `>= 48px` (`3rem`) sob `@media (pointer: coarse)`; isolamento de `:hover` em `@media (hover: hover) and (pointer: fine)`; `<textarea>` com `>= 16px` (`text-base`) anti-zoom iOS; `min-w-0` em flex/grid filhos contra overflow; barra inferior mobile `<= 64px` + `env(safe-area-inset-bottom)` + `scroll-padding-bottom`; máx. 1 CTA primário visual por dobra; classe `.ai-toast` unificada acima da bottom nav e fora do header da Nüwa; `100dvh`. | Reescrita estrutural para `.ui-app-shell`/`.ui-btn` ou alteração global de breakpoints de `lg:` (`1024px`) para `md:` (`768px`) — mantém-se a grade real (`< 1024px` mobile/tablet compacto com `MobileBottomNav` + drawer; `>= 1024px` rail `64px` / sidebar `256px`), preservando todos os testes responsivos sem quebras colaterais. |

### Restrições Arquiteturais Críticas (Teto `<= 600` Linhas, Zero Re-render em `FolhaA4` & PWA `< 5 MiB`)

1. **Estado da IA desacoplado de `App.tsx` e `ClinicalSessionContext` (`AiAssistantUiContext.tsx`):**
   - Contagens reais verificadas no repositório: `src/App.tsx` (**586L** — só 14L de margem até o limite de 600L), `src/components/layout/AppGlobalModalsAndOverlays.tsx` (**559L**), `src/components/Sidebar.tsx` (**542L**), `src/components/layout/AppWorkspaceAndModals.tsx` (**533L**), `src/components/Header.tsx` (**529L**), `src/index.css` (**579L**).
   - **Proibido** adicionar estado `isAiAssistantOpen` dentro de `App.tsx` (estouraria `600L` e causaria re-render em `AppModuleWorkspaceSection` → `PrescriptionBuilder` → `FolhaA4`, que não usam `React.memo`) ou adicionar métodos obrigatórios em `ClinicalSessionActions` (quebraria mocks em `etapa2ClinicalSessionAndPii.test.ts:464` e `etapa4A2uiValidatorAndUi.test.tsx:52`).
   - **Solução obrigatória:** criar **`src/contexts/AiAssistantUiContext.tsx`** (`AiAssistantUiProvider` montado em `src/main.tsx` envolvendo `<App />` + `useAiAssistantUi` expondo `isAiOpen`, `openAi`, `closeAi`, `toggleAi`, `triggerRef`, `focusPanelOnOpenRef` **com fallback *no-op* seguro quando fora de Provider** para testes SSR isolados de `<Header />` e `<CommandPaletteModal />`), consumido **exclusivamente** por `Header.tsx`, `CommandPaletteModal.tsx`, `useNavigationSync.ts` (`Alt+N`) e `AppGlobalModalsAndOverlays.tsx`. Resultado: **0** linhas de estado adicionadas a `App.tsx` e **0** re-renders na `FolhaA4`.
2. **Isolamento do CSS acrílico fora do precache PWA (`dist/sw.js`):**
   - Importar `src/styles/ai-acrylic.css` exclusivamente em `src/components/ai/ClinicalAiAssistantPanel.tsx` (não em `src/index.css`).
   - Atualizar **`vite.config.ts`** em 3 pontos na **Fase 2**:
     1. `PWA_WORKBOX_GLOB_IGNORES`: adicionar `"**/ai-assistant-*.css"` ao lado de `"**/ai-assistant-*.js"`;
     2. `isIgnoredFromPwaPrecache` (`vite.config.ts:28`): atualizar regex para `\.(?:js|css)$`;
     3. `resolvePwaManualChunk` (`vite.config.ts:148-159`): incluir `"src/styles/ai-acrylic"` no chunk `"ai-assistant"`.
   - Atualizar `src/__tests__/firestoreRulesAiPhase1.test.ts:64-75` para validar exclusão de `.js` e `.css` do chunk `ai-assistant` em `dist/sw.js`.
3. **Teto `<= 600` linhas nos componentes de navegação:** extrair obrigatoriamente **`src/components/sidebar/SidebarCloudAuthCard.tsx`** (tokens `--sidebar-*` escuros sem `hidden sm:flex`) para não pressionar `Sidebar.tsx` (`542L`) nem misturar estilos claros do `Header.tsx`.

---

## 3. Matriz de Execução por Fases (Executor ≠ Revisor)

| Fase | Escopo Objetivo | Executor | Revisor Independente | Portão de Aceite (Gate) | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **Fase 1** | SSOT `src/config/navigation.ts` (`Alt+1..7` + `shortLabel` + `parseRouteFromHash` cobrindo **5** sub-rotas `#hospital/*` e **2** `#presc_comum/*`); histórico real (`pushState` + `popstate` + `pcmNavDepth` + consumo de `isHandlingPopStateRef` dentro do `useEffect` pós-`startTransition`); guarda `[role="dialog"][aria-modal="true"]`; Topbar estável sem `quickNavTabs`; gatilho único mobile (`Mais`); `SidebarCloudAuthCard.tsx`; sincronização de `DESIGN.md` (`Alt+1..7`) + testes impactados na Fase 1. | Executor Frontend | `egm-codebase-details` + `ui-judge` | `npm run lint`, `npm run design:lint`, `npm run test` (incl. `uiFourAxesRefactorAudit`, `uiNavigationAndLayout`, `uiErgonomicsAndA11y`, `editorRoutingAndActions`) + aprovação. | `[x]` |
| **Fase 2** | `src/contexts/AiAssistantUiContext.tsx`; `src/config/aiBrand.ts` (**Nüwa**); remoção do FAB; botão `Nüwa` na Topbar (`Alt+N`, compacto `< 640px` e `lg`, borda `var(--control-border)` `>= 3:1` SC 1.4.11, zero `backdrop-blur`); `CommandPaletteModal`; `src/styles/ai-acrylic.css` + atualização `vite.config.ts` (`ai-assistant-*.css` fora de `dist/sw.js`); ajuste translúcido interno de `ClinicalAiAssistantPanel.tsx` (`role="dialog" aria-modal="false"`, `min-h-0 flex-1`, `text-base`, `docked` abaixo da Topbar `lg:top-16`, retorno de foco em fechamento explícito); unificação dos **4 emissores de Toast** (`.ai-toast`); atualização `etapa4A2uiValidatorAndUi` + `firestoreRulesAiPhase1`. | Executor Frontend + `ui-worker` | `ui-judge` + `prescmed-clinical-reviewer` (se tocar `AiAssistantCards.tsx`) | `npm run lint`, `npm run design:lint`, `npm run test`, `npm run build` (`Select-String ... "ai-assistant"` em `dist/sw.js` = `False`) + aprovação. | `[x]` |
| **Fase 3** | Sanitização Mobile (`390px`): overflow `#editor` (`EditorTextFormattingToolbar.tsx` + pai `min-w-0`), `#hospital` (`HospitalWardModuleView.tsx:235-260`, `HospitalAnalyticsDashboardSection.tsx:149-174`, `HospitalWardCensusGrid.tsx`), `.breadcrumbsList` (`globals.css:214`); `100dvh` (`src/index.css:102` + `src/App.tsx:374` `min-h-dvh`); `:hover` isolado em `@media (hover: hover) and (pointer: fine)` nos **4 arquivos CSS**; `AcoesDaReceita.tsx:69-82` (`variant="secondary"` com `itemsCount === 0`, mantendo botão **habilitado** para receita em branco); retorno contextual em `EditorTopActionsBar.tsx` + `pcmNavDepth`. | Executor Frontend | `ui-judge` + `egm-codebase-details` (+ `prescmed-clinical-reviewer` se tocar `AcoesDaReceita`) | `npm run lint`, `npm run design:lint`, `npm run test` (`editorRoutingAndActions`, `editorMobileAndResponsiveness`, `visualCraftAndTokensAudit`, `uiErgonomicsAndA11y`) + aprovação. | `[x]` |
| **Fase 4** | Auditoria final: `npm run lint:biome`, `npm run design:lint`, `npm run test`, `npm run build` (`dist/sw.js < 5 MiB`), checagem teto `<= 600L` e validação visual/navegação ao vivo em navegador (`390x844`, `820x1180`, `1440x900` — Claro, Escuro & `prefers-reduced-transparency: reduce`). | Executor QA / UI | `ui-judge` + `egm-codebase-details` | Todos os gates verdes + `scrollWidth <= innerWidth` em todos os módulos + `0` erros no console + aprovação final. | `[x]` |

---

## 4. Detalhamento Cirúrgico por Fase

### Fase 1 — Fonte Única de Navegação, Sub-rotas Completas, Histórico Real & Login Mobile

1. **Criar `src/config/navigation.ts` (SSOT de Rotas, Rótulos e Sub-rotas):**
   - Catálogo único de **7 módulos** em ordem vertical (`Alt+1..7`):
     - `prescription` -> `{ label: "Receitas", shortLabel: "Receitas", shortcut: "Alt+1", hash: "#prescription" }`
     - `presc_comum` -> `{ label: "Protocolos", shortLabel: "Protocolos", shortcut: "Alt+2", hash: "#presc_comum" }` (sub-rotas: `patologias`, `urgencia`)
     - `documents` -> `{ label: "Documentos", shortLabel: "Docs", shortcut: "Alt+3", hash: "#documents" }` (contendo `certificate`, `referral`, `exams`, `sus` via `#documents/<subTab>`)
     - `editor` -> `{ label: "Editor A4", shortLabel: "Editor", shortcut: "Alt+4", hash: "#editor" }`
     - `pediatric_calc` -> `{ label: "Pediatria", shortLabel: "Doses", shortcut: "Alt+5", hash: "#pediatric_calc" }`
     - `scores` -> `{ label: "Escores", shortLabel: "Escores", shortcut: "Alt+6", hash: "#scores" }`
     - `hospital` -> `{ label: "Hospitalar", shortLabel: "Leitos", shortcut: "Alt+7", hash: "#hospital" }`
   - Mapear explicitamente todas as **5** sub-visões reais de `HospitalSubViewId` (`HospitalWardModuleView.tsx:28-33`):
     - `ward_map` ↔ `#hospital/leitos`
     - `evolution_form` ↔ `#hospital/evolution`
     - `longitudinal_labs` ↔ `#hospital/labs` *(evita colisão com `#documents/exams`)*
     - `analytics_dashboard` ↔ `#hospital/conduta`
     - `science_and_chat` ↔ `#hospital/ia`
   - Exportar `parseRouteFromHash(rawHash)` (retornando `{ tab, documentsSubTab?, hospitalSubView?, protocolsSubTab? }`) mantendo `parseTabFromHash(rawHash)` compatível (`ActiveTab | null`) para não quebrar `uiErgonomicsAndA11y.test.tsx:25` e `editorMobileAndResponsiveness.test.tsx:258-260`.
   - Adicionar props controladas opcionais (`subView`/`onSubViewChange` em `HospitalWardModuleView.tsx` e `subTab`/`onSubTabChange` em `PrescriptionsAndProtocolsView.tsx`), preservando `activeTab` como `"hospital"` / `"presc_comum"` para `Sidebar`, `Header` e `MobileBottomNav`.
2. **Corrigir histórico real e corrida de `startTransition` (`src/hooks/useNavigationSync.ts`):**
   - Remover `activeTab` das dependências do `useEffect` de listeners (`popstate` e `hashchange`, `L82`) e manter estado `pcmNavDepth` em `history.state` (`{ pcmNavDepth: number }`, incrementado a cada `pushState` interno e preservado no `replaceState` inicial).
   - Como `handleSelectTab` usa `startTransition` (`App.tsx:225`), setar `isHandlingPopStateRef.current = true` no handler de `popstate`/`hashchange` e **consumir/resetar `isHandlingPopStateRef.current = false` exclusivamente dentro do `useEffect` de sincronia de URL** (após o commit da transition), evitando que re-renders tardios executem `pushState` e apaguem o histórico *Avançar*.
   - Atualizar a guarda de atalhos (`L120`) para `document.querySelector('[role="dialog"][aria-modal="true"], [aria-modal="true"]')` (mantendo atalhos ativos com a Nüwa aberta).
3. **Topbar estável, gatilho único Mobile & `SidebarCloudAuthCard.tsx`:**
   - Remover `quickNavTabs` de `Header.tsx` (mantendo os 3 macro-contextos estáveis em desktop expandido ou rail).
   - Ocultar `btn-toggle-sidebar` em `< 1024px` (`hidden lg:flex`), deixando `Mais` (`MobileBottomNav.tsx`) como gatilho único do drawer mobile.
   - Criar `src/components/sidebar/SidebarCloudAuthCard.tsx` (adaptado aos tokens `--sidebar-*` escuros sem `hidden sm:flex`): no drawer expandido/mobile renderiza cartão completo de conta Google + botão Entrar/Sair; no rail recolhido desktop (`lg:w-16`) exibe ícone compacto acessível com tooltip/title e `aria-label`.
   - Atualizar já nesta fase: `DESIGN.md` (`Alt+1..8` → `Alt+1..7` em `L141, L146, L167-168, L324, L421, L522`), `CommandPaletteModal.tsx` (`L531`), `uiFourAxesRefactorAudit.test.tsx:64-111`, `uiNavigationAndLayout.test.tsx`, `uiErgonomicsAndA11y.test.tsx:386-399` e `editorRoutingAndActions.test.ts:377-378`.

---

### Fase 2 — `AiAssistantUiContext`, Botão **Nüwa** na Topbar, Painel Acrílico & Toasts Unificados

1. **Desacoplar estado UI em `src/contexts/AiAssistantUiContext.tsx` (montado em `src/main.tsx`) & Brand `src/config/aiBrand.ts`:**
   - `AiAssistantUiProvider` em `src/main.tsx` (envolvendo `<App />` para `useNavigationSync` acessar direto sem inflar `App.tsx`) provê `isAiOpen`, `openAi`, `closeAi`, `toggleAi`, `triggerRef`, `focusPanelOnOpenRef`, com fallback *no-op* seguro fora do Provider (preservando testes SSR isolados). Consumido apenas por `Header.tsx`, `CommandPaletteModal.tsx`, `useNavigationSync.ts` (`Alt+N`) e `AppGlobalModalsAndOverlays.tsx`.
   - `AI_BRAND` em `src/config/aiBrand.ts`: `name: "Nüwa"`, `fullTitle: "Nüwa · Assistente Clínica IA"`, `openLabel: "Abrir assistente clínica Nüwa"`, `closeLabel: "Fechar assistente Nüwa"`, `panelId: "nuwa-assistant-panel"`, `titleId: "nuwa-assistant-title"`.
   - Substituir `"Copiloto Clínico IA"` / `"Copiloto IA"` em `ClinicalAiAssistantPanel.tsx`, `AppGlobalModalsAndOverlays.tsx` e `AiAssistantCards.tsx` (`L44`), ajustando a mensagem de login para *"autentique sua conta Google (menu superior no computador ou menu Mais no celular)"*. *(Se `AiAssistantCards.tsx` for modificado, incluir revisão do `prescmed-clinical-reviewer` no gate desta fase.)*
2. **Remover FAB e inserir gatilho **Nüwa** no `Header.tsx`:**
   - Remover o FAB flutuante (`AppGlobalModalsAndOverlays.tsx:522-532`).
   - Botão pill **Nüwa** no cluster direito do `Header.tsx` (100% matte sem `backdrop-blur`, borda `var(--control-border)` `>= 3:1` SC 1.4.11, ícone `<Icon name="auto_awesome" size={16} />`, rótulo `"Nüwa"` compacto em `< 640px` e `lg`, `aria-expanded={isAiOpen}`, `aria-controls="nuwa-assistant-panel"`, `min-h-[44px]` e `48px` sob `pointer: coarse`).
   - Registrar atalho **`Alt+N`** em `useNavigationSync.ts` e item direto em `CommandPaletteModal.tsx`.
3. **Acrílico calibrado + Chunk PWA (`src/styles/ai-acrylic.css` + `vite.config.ts`):**
   - `ai-acrylic.css` importado **somente** em `ClinicalAiAssistantPanel.tsx` e excluído de `dist/sw.js` em `vite.config.ts` (`"**/ai-assistant-*.css"` em `PWA_WORKBOX_GLOB_IGNORES`, `\.(?:js|css)$` em `isIgnoredFromPwaPrecache`, `"src/styles/ai-acrylic"` em `resolvePwaManualChunk`).
   - CSS `.surface-ai-acrylic`:
     - Claro: `oklch(0.985 0.004 268 / 0.88)` (header interno `/ 0.93`).
     - Escuro: `oklch(0.165 0.006 268 / 0.92)` (header interno `/ 0.94`, croma neutro `C <= 0.006` + `H = 268`, elevando `--ink-secondary` e `--ink-muted` locais para `>= 4.5:1` mesmo sobre `FolhaA4` branca).
     - Remover fundos opacos bloqueantes (`bg-[var(--surface-canvas)]` / `bg-[var(--surface-card)]`) nos painéis internos estruturais do `ClinicalAiAssistantPanel.tsx` para permitir transparência controlada do acrílico, mantendo os cartões clínicos A2UI com legibilidade sólida (`>= 0.92`) e `<textarea>` com `.surface-ai-recessed` + `text-base` (`>= 16px`).
     - Bordas Fresnel `::before` com `mask-composite: exclude` + `@supports not ((mask-composite: exclude) or (-webkit-mask-composite: xor))`, sombras `color-mix(in oklab, ...)`, `@supports not (backdrop-filter: blur(1px))`, `prefers-reduced-transparency: reduce`, `:root[data-fx="reduced"]`, `prefers-contrast: more` e `forced-colors: active`.
4. **Posicionamento, Mobile Ergonomia, Foco & 4 Emissores de Toast (`.ai-toast`):**
   - `<section id="nuwa-assistant-panel" role="dialog" aria-modal="false" aria-labelledby="nuwa-assistant-title" tabIndex={-1}>` (sem `aria-label` conflitante):
     - Desktop `drawer`: `fixed top-[4.5rem] right-4 bottom-4 w-[min(420px,calc(100vw-2rem))] z-[60]`.
     - Desktop `docked`: `fixed lg:top-16 bottom-0 right-0 h-[calc(100dvh-4rem)] w-[min(420px,100vw)] rounded-none border-l z-[60]` (não cobre `Header` `z-50`).
     - Mobile `< 640px`: `inset-x-2 top-16 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-[60]`, trocando `min-h-[220px]` do log por `min-h-0 flex-1` (não corta `<textarea>`/`Enviar` com teclado virtual) e ocultando o botão `layoutMode` (`hidden sm:inline-flex`).
     - Foco gerenciado: ao abrir pela ação do usuário, focar o painel/campo; ao fechar explicitamente sem `[aria-modal="true"]` ativo, retornar foco para `triggerRef.current`.
   - Unificar posicionamento visual dos **4 emissores fixos de Toast** via classe `.ai-toast` (`fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-6 right-4 z-[70]`; quando `isAiOpen`: `bottom: calc(12.5rem + env(safe-area-inset-bottom))` no mobile `< 640px`, `bottom: calc(4.75rem + env(safe-area-inset-bottom)); right: 444px` em tablet `640–1023px`, ou `bottom: 1.5rem; right: 444px` no desktop `>= 1024px`): atualizar `AppGlobalModalsAndOverlays.tsx:543-556`, `DocumentEditorView.tsx`, `PrescriptionBuilder.tsx` (empilhando os 2 toasts quando simultâneos) e `SusDocumentsFiller.tsx` (isolando `useAiAssistantUi()` no microcomponente `AiToastSlot` para zero re-renders na `FolhaA4`).
   - Atualizar já nesta fase: `etapa4A2uiValidatorAndUi.test.tsx` (`AI_BRAND.fullTitle`, `role="dialog"`, `aria-modal="false"`, `.surface-ai-acrylic`, sem FAB) e `firestoreRulesAiPhase1.test.ts` (`.css` fora do precache).

---

### Fase 3 — Sanitização Mobile (`390px`), `:hover` em Toque & Hierarquia em `AcoesDaReceita`

1. **Corrigir overflow horizontal em `#editor`, `#hospital` e `.breadcrumbsList`:**
   - `DocumentEditorView.tsx` + `EditorTextFormattingToolbar.tsx` (`L163`) + `src/styles/a4-and-editor.css`: garantir `min-w-0 max-w-full` no wrapper pai e `overflow-x-auto` contido em `.editor-toolbar-scroller`.
   - `#hospital`: ajustar flex/wrap + `min-w-0` em `HospitalWardModuleView.tsx` (`L235-260`), `HospitalAnalyticsDashboardSection.tsx` (`L149-174`) e pílulas em `HospitalWardCensusGrid.tsx` (`L106-139`).
   - `.breadcrumbsList` (`src/styles/globals.css:214-241`): permitir `max-w-full overflow-x-auto` ou truncamento limpo no último item para não estourar `390px`.
2. **Altura dinâmica (`100dvh`), proteção `:hover` & `AcoesDaReceita.tsx`:**
   - Trocar `min-height: 100vh` por `min-height: 100dvh` em `src/index.css:102` e `min-h-screen` por `min-h-dvh` em `src/App.tsx:374`.
   - Envolver regras `:hover` interativas em `@media (hover: hover) and (pointer: fine)` nos **4 arquivos CSS reais**: `src/styles/tactile-components.css` (`L44, L453`), `src/styles/satin-controls.css` (`L266`), `src/styles/globals.css` (`L243, L323, L421, L443`) e `src/styles/a4-and-editor.css` (`L498`), além de revisar utilitários Tailwind críticos no mobile.
   - `src/components/AcoesDaReceita.tsx` (`L68-L82`): quando `itemsCount === 0`, trocar apenas o estilo visual do botão `Imprimir / Gerar PDF` para `variant="secondary"` (mantendo-o **habilitado** para impressão intencional de receita em branco, preservando `editorRoutingAndActions.test.ts:99`).
   - `EditorTopActionsBar.tsx` (`L277-L288, L340-L342`): manter `currentModel.title` intacto no `<h1>` (sem poluir nome salvo no Dexie; prefixo visual `"Editor A4 — "` opcional externo ao botão de edição), exibir rótulo dinâmico da aba de retorno no botão voltar e usar `history.back()` somente se `history.state?.pcmNavDepth >= 1`, com fallback seguro para `onNavigateBack`.

---

### Fase 4 — Auditoria Final Multi-Dispositivo & Fechamento

1. **Executar suíte completa de verificação:**
   ```powershell
   npm run lint
   npm run lint:biome
   npm run design:lint
   npm run test
   npm run build
   Select-String -Path dist/sw.js -Pattern "ai-assistant" -Quiet   # Deve retornar False e dist/sw.js < 5 MiB
   ```
2. **Auditoria no navegador em `390x844`, `820x1180` e `1440x900` (Claro, Escuro e `prefers-reduced-transparency: reduce`):**
   - Navegação ida e volta via Voltar/Avançar do browser entre módulos e sub-rotas (`#documents/sus`, `#hospital/conduta`, `#presc_comum/urgencia`, deep-link `#editor`);
   - Painel acrílico **Nüwa** aberto sobre `FolhaA4` branca nos modos Claro, Escuro (WCAG AA visual e contraste conferido) e teclado mobile focado sem cortar `Enviar`;
   - `scrollWidth <= innerWidth` em `#editor`, `#hospital`, `#prescription`, `#documents`, `#pediatric_calc` e `#scores`;
   - `0` erros no console.

---

## 5. Riscos Residuais & Visão Opcional de Marca

- **Prioridade do `Esc`:** preservar a guarda em `ClinicalAiAssistantPanel.tsx` (`L24`) para que `Esc` feche primeiro modais `[role="dialog"][aria-modal="true"]` (LGPD, Dados do Paciente) antes de fechar a **Nüwa**.
- **Paleta Nüwa (opcional futura):** `DESIGN.md` v8.0.0 já utiliza Jade Mineral (`clinical: #115E59`); o aro Fresnel + acento sutil na **Nüwa** distingue IA de dado prescrito sem refatoração cromática disruptiva agora.
