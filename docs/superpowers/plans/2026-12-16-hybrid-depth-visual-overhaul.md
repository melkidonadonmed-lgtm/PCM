# Reforma Visual Híbrida (Contornos Ópticos, Sombras em Camadas, Iced Glass & Enxugamento Editorial) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` to implement this plan task-by-task with strict role separation (**Quem planeja não executa; quem executa não revisa; revisor final independente obrigatório**). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminar os contornos cinzas/claros duros dos botões (Claro e Escuro), implantar elevação real por drop-shadow unificado em 3–5 camadas com lavagem OKLCH sutil e Iced Glass em topo/modais/overlays, e enxugar o excesso de legendas/sub-legendas/badges repetitivos nos 6 módulos clínicos principais do PresCMed.

**Architecture:** Composição Híbrida Clínica Multi-Material (Camada 1 `ui-visual-tokens` + `ui-layout-architecture` + Camada 2 `ui-satin` no corpo/formulários/drawers densos + `ui-oklch-gradients` sutil no canvas + `ui-glassmorphism` Iced Glass em `#prescmed-header`, `.tactile-modal`/`.modal-content`, dropdowns/popovers e Nüwa). Controles interativos trocam `border: 1px solid var(--control-border)` por `border: 1px solid transparent` + `background-clip: padding-box, border-box` direcional (topo iluminado → undercut na base) e drop-shadow em 3 camadas; `--border-control` permanece exclusivo de campos de escrita (`SC 1.4.11 >= 3.0:1`) e acessibilidade (`prefers-contrast: more` / `forced-colors: active`).

**Tech Stack:** TypeScript `7.0.2` (strict), React `19.3.1`, Vite `8.4.1` (Rolldown), Tailwind CSS `4.3.5`, Vitest, Biome `2.6.9`, `@google/design.md` (`design:lint`), `ui-kit-check.mjs`.

**Spec:** [`docs/superpowers/specs/2026-12-16-hybrid-depth-visual-overhaul-design.md`](../specs/2026-12-16-hybrid-depth-visual-overhaul-design.md)

---

## Governança de Papéis (Separação Obrigatória)

1. **Planejador (Sessão Coordenadora — somente leitura de código):** redige e mantém o plano, despacha tarefas e consolida evidências; **nunca edita arquivos de produto diretamente**.
2. **Executores (Subagentes Implementadores isolados por tarefa — `ui-worker` ou `self`):** cada tarefa abaixo (Tasks 1–6) é executada por um subagente dedicado em escopo de arquivos fechado, seguindo TDD (`teste falha → implementação mínima → teste passa → commit`); **um executor nunca revisa nem aprova o próprio trabalho**.
3. **Revisores Independentes (Gate por tarefa + Revisor Final em Task 7):**
   - Ao final de cada tarefa (Tasks 1–6), um subagente revisor independente (que não editou a tarefa) audita aderência ao plano, limites de arquivo e testes antes da tarefa seguinte iniciar.
   - Na **Task 7 (Revisor Final)**, **3 auditores independentes** (`ui-judge`, `prescmed-clinical-reviewer` e `browser` em Light & Dark) revisam o branch completo antes de qualquer declaração de conclusão.

---

## Global Constraints

- **Offline-First & Zero Dependências Extras:** zero imports de `motion`, `@google/genai`, `firebase-admin`, `hono`, `express` em `src/`; nenhuma nova dependência de runtime em `package.json`.
- **Invariantes CSS & PDF (`html2canvas-pro`):** proibido `light-dark(`, proibido `oklch(0 0 0 /`, proibido `!important`, proibido `border-top-color:` / `border-bottom-color:` soltos em `tactile-components.css` e `satin-controls.css`; toda mistura com neutros/transparente usa `in oklab` (nunca `in oklch`), e todo `linear-gradient(180deg ...)` usa `var(--in-oklab)`.
- **Isolamento da `FolhaA4` e da `Nüwa`:** `.folha-a4`, `#printable-a4-sheet`, `.a4-editor-canvas` e `#pcm-print-root` permanecem incondicionalmente `#FFFFFF` com tinta `#0F172A`, zero `dark:` interno; `src/styles/ai-acrylic.css` (`<= 220` linhas) permanece fora de `src/index.css` e `ai-assistant` permanece fora do precache `dist/sw.js` (`npm run verify:dist`).
- **Teto de Modularidade:** todo arquivo em `src/**/*.{ts,tsx,css}` deve ter `<= 600` linhas.
- **Ergonomia & A11y:** todos os alvos interativos `>= 44×44px` (`48px` em `pointer: coarse`), zero `<button>` aninhado em `<button>`, ordem DOM = ordem visual (`Tab`), `:focus-visible` nítido, suporte completo a `prefers-reduced-transparency`, `prefers-reduced-motion`, `prefers-contrast: more`, `forced-colors: active` e `:root[data-fx="reduced"]`.
- **Invariantes Clínicos YMYL:** zero remoção de alertas de alergia, peso pediátrico (`"Sem peso, sem dose"`), regimes sanitários (Portaria 344/98, RDC 471/2021), sigilo CID-10 (CFM 1.658/2002, 1.819/2007, 2.381/2024) ou 2ª via histórica.

---

## Review Focus

1. **Alergia mista com prefixo `"Nega"` no censo hospitalar (`HospitalWardCensusGrid`):** `"Nega alergias alimentares, Ibuprofeno"` deve disparar alerta vermelho de alergia via `parseBedAllergiesList`, enquanto `"Nega alergias medicamentosas conhecidas"` exibe NKDA discreto sem caixa e `""` omite o ruído `"Alergias não registradas"` — coberto na **Task 5**.
2. **Iced Glass sobre `FolhaA4` branca (`#FFFFFF`) e degradação completa (`prefers-reduced-transparency`, `data-fx="reduced"`, `prefers-contrast: more`, `forced-colors: active`, `@media print`):** `#prescmed-header`, `.tactile-modal`/`.modal-content` e `.tactile-dropdown`/`.editor-actions-popover` mantêm opacidade canônica (`0.86` Claro / `0.84` Escuro) e caem para superfície opaca sem blur/máscara quando qualquer guarda está ativa — coberto na **Task 3**.
3. **Botões com `border: 1px solid transparent` em alto contraste (`prefers-contrast: more` e `forced-colors: active`):** contornos ópticos `border-box` não podem sumir em alto contraste; devem restaurar borda explícita `var(--ink-primary)` / `ButtonBorder` e `Highlight` no estado ativo — coberto na **Task 2**.
4. **Cards clicáveis sem controles interativos aninhados (`SusCatalogListView` e `ScoreCatalogTabSection`):** checkbox de seleção (SUS) e estrela de favoritos (Escores) permanecem botões irmãos independentes do gatilho estendido (`before:absolute before:inset-0`) com `min-h-[44px]` e zero `<button>` dentro de `<button>` — coberto nas **Tasks 4 e 5**.
5. **Isolamento de drawers clínicos densos e chunk Nüwa:** `ProtocolDetailDrawer`, drawer da `PediatricCalculator` e `EditorModelsAndStylesDrawer` continuam Satin opaco (sem `backdrop-blur-`), `ai-acrylic.css` fora de `index.css` e `dist/sw.js` limpo via `verify:dist` — coberto nas **Tasks 3 e 6**.

---

## File Structure Map

- **Tokens & Camadas de Profundidade (Task 1):** `src/index.css`, `src/styles/globals.css`, `src/styles/dark-theme.css`, `src/styles/visual-craft.css`, `src/styles/satin-surface.css`, `src/config/tokens.ts`.
- **Contornos Ópticos & Drop-Shadow de Botões (Task 2):** `src/index.css` (bloco `@layer components` CTAs primário/clínico), `src/styles/globals.css` (`.nav-segmented-pill-active`), `src/styles/tactile-components.css`, `src/styles/satin-controls.css`.
- **Iced Glass Topo/Modais/Popovers & Interiores de Modais (Task 3):** `src/styles/hybrid-glass.css` (create, importado em `src/index.css` após `visual-craft.css` para manter `globals.css <= 599` L e `tactile-components.css <= 585` L), `src/styles/tactile-components.css`, `src/styles/satin-surface.css`, `src/styles/globals.css`, `src/styles/a4-and-editor.css`, `src/components/Header.tsx`, `src/components/layout/CommandPaletteModal.tsx`, `src/components/BackupModal.tsx`, `src/components/PatientModal.tsx`, `src/components/lgpd/LgpdSecurityModal.tsx`, `src/components/settings/PrescriptionConfigModal.tsx`, `src/components/LogoGeneratorModal.tsx`, `src/components/hospital/HospitalQuickAdmissionModal.tsx`, `src/components/hospital/HospitalMultimodalImportModal.tsx`, `src/components/vault/VaultSyncStatusPill.tsx`.
- **Enxugamento Ambulatorial & Shell (Task 4):** `src/components/Header.tsx`, `src/components/PrescriptionBuilder.tsx`, `src/components/prescription/PatientQuickCard.tsx`, `src/components/prescription/PrescriptionPreviewColumn.tsx`, `src/components/PrescriptionsAndProtocolsView.tsx`, `src/components/ClinicalDocumentsHub.tsx`, `src/components/sus/SusCatalogListView.tsx`.
- **Enxugamento Alta Densidade & YMYL Alergias (Task 5):** `src/components/scores/ScoreboardModuleView.tsx`, `src/components/scores/ScoreCatalogTabSection.tsx`, `src/components/hospital/HospitalWardModuleView.tsx`, `src/components/hospital/HospitalWardCensusGrid.tsx`, `src/components/patients/PatientsHubView.tsx`, `src/components/patients/DailyQueuePanel.tsx`, `src/components/patients/PatientDirectoryPanel.tsx`.
- **SSOT Docs & Testes de Contrato (Tasks 1–6):** `DESIGN.md`, `AGENTS.md`, `src/__tests__/visualCraftAndTokensAudit.test.tsx`, `src/__tests__/designInterfaceMedicaMinimalista.test.tsx`, `src/__tests__/nuwaAcrylicFase2.test.tsx`, `src/__tests__/scoreboardIntegrationAndTools.test.tsx`, `src/__tests__/hospitalModuleAndPatientManagement.test.tsx`, `src/__tests__/hybridVisualOverhaul.test.tsx` (novo).

---

### Task 1: Escada OKLCH Calibrada, Lavagem Atmosférica do Canvas & Sombras em 5 Variáveis

**Files:**

- Modify: `src/index.css:168-309`
- Modify: `src/styles/globals.css:5-156`
- Modify: `src/styles/dark-theme.css:1-239`
- Modify: `src/styles/visual-craft.css:1-150`
- Modify: `src/styles/satin-surface.css:6-148`
- Modify: `src/config/tokens.ts:38-165`
- Test: `src/__tests__/hybridVisualOverhaul.test.tsx` (create), `src/__tests__/designInterfaceMedicaMinimalista.test.tsx:212-222,301-312`, `src/__tests__/visualCraftAndTokensAudit.test.tsx:180-225`

**Interfaces:**

- Consumes: `@layer reset, base, tokens, layout, theme, surfaces, components, utilities;` em `src/index.css:1` e `--in-oklab` em `src/styles/globals.css:9,151-155`.
- Produces:
  - Tokens de superfície calibrados:
    - Light: `--surface-recessed: oklch(0.962 0.006 248)`, `--surface-canvas: oklch(0.938 0.008 248)`, `--surface-card: oklch(1.000 0.000 0)`, `--surface-card-lit: oklch(0.988 0.004 248)`, `--border-control: oklch(0.560 0.018 248)`, `--ink-secondary: oklch(0.325 0.020 252)`, `--ink-muted: oklch(0.415 0.016 248)`.
    - Dark: `--surface-recessed: oklch(0.145 0.006 262)`, `--surface-canvas: oklch(0.165 0.006 262)`, `--surface-card: oklch(0.212 0.007 262)`, `--surface-card-lit: oklch(0.262 0.008 262)`, `--surface-modal-solid: oklch(0.285 0.008 262)`, `--border-control: oklch(0.545 0.008 262)`, `--ink-muted: oklch(0.765 0.006 265)`.
  - Tokens de luz e 5 variáveis de sombra (consumidos pelas Tasks 2 e 3): `--light-angle-deg: 180`, `--light-dir-x: 0`, `--light-dir-y: 1`, `--rim-lit`, `--rim-undercut`, `--shadow-ao`, `--shadow-key`, `--shadow-mid`, `--shadow-penumbra`, `--shadow-glow`, `--elevation-low`, `--elevation-medium`, `--elevation-high`, `--panel-rim-top`, `--panel-rim-edge`, `--panel-rim-bottom`.
  - `PRESCMED_TOKENS.oklch.light` e `PRESCMED_TOKENS.oklch.dark` sincronizados.

- [ ] **Step 1: Escrever teste de contrato TDD em `src/__tests__/hybridVisualOverhaul.test.tsx`**

Criar `src/__tests__/hybridVisualOverhaul.test.tsx` com o bloco inicial `describe("Task 1 — Escada OKLCH, Lavagem de Fundo e Sombras 5 Variáveis")` validando:

- `index.css` declara `--surface-canvas: oklch(0.938 0.008 248);`, `--border-control: oklch(0.560 0.018 248);`, `--ink-secondary: oklch(0.325 0.020 252);`, `--ink-muted: oklch(0.415 0.016 248);`.
- `dark-theme.css` declara `--surface-canvas: oklch(0.165 0.006 262);`, `--surface-card: oklch(0.212 0.007 262);`, `--surface-card-lit: oklch(0.262 0.008 262);`, `--surface-sunken: oklch(0.145 0.006 262);`, `--border-control: oklch(0.545 0.008 262);`, `--shadow-ao:`, `--shadow-key:`, `--shadow-mid:`, `--shadow-penumbra:`, `--shadow-glow:` e **zero** `oklch(0 0 0 /`.
- `globals.css` declara `--light-angle-deg: 180;`, `--shadow-ao:`, `--shadow-key:`, `--shadow-mid:`, `--shadow-penumbra:` e compõe `--shadow-layer-sm` / `md` / `lg` usando essas 5 variáveis.
- `visual-craft.css` aplica dupla lavagem radial OKLCH em `body` e `.dark body` usando `var(--in-oklab)` e aplica `border: 1px solid transparent` + `border-box` com `--panel-rim-top` / `--panel-rim-edge` / `--panel-rim-bottom` em `:is(.card-surface, .surface-card-minimal, .tactile-card, .tactile-flat, .ui-card-soft):not(.bg-transparent)`.
- `PRESCMED_TOKENS.oklch.light.surfaceCanvas === "oklch(0.938 0.008 248)"` e `PRESCMED_TOKENS.oklch.dark.surfaceCard === "oklch(0.212 0.007 262)"`.
- Todos os arquivos CSS em `src/` permanecem `<= 600` linhas, sem `light-dark(` nem `!important`.

- [ ] **Step 2: Rodar o teste para confirmar que falha antes da implementação**

Run: `npx vitest run src/__tests__/hybridVisualOverhaul.test.tsx`
Expected: FAIL (tokens ainda nos valores antigos `0.962` / `0.155` / `0.188`).

- [ ] **Step 3: Implementar os tokens OKLCH, sombras em 5 variáveis, lavagem do canvas e borda óptica dos cards**

- Em `src/index.css`: atualizar `--surface-canvas`, `--surface-card-lit`, `--ink-secondary`, `--ink-muted`, `--border-control`, `--border-control-hover`, `--surface-sunken` (Light) e garantir que aliases legados apontem para `--elevation-low/medium/high`.
- Em `src/styles/globals.css` *(atenção: arquivo tem `599/600` linhas — substituir os blocos multi-linha antigos de `--shadow-layer-sm/md/lg` por composições concisas usando `--light-angle-deg`, `--shadow-ao`, `--shadow-key`, `--shadow-mid`, `--shadow-penumbra`, `--shadow-glow` de forma a manter ou reduzir para `<= 595` linhas)*: declarar os 5 tokens de sombra (Light) e unificar `--shadow-layer-sm/md/lg` → `--elevation-low/medium/high` exatamente conforme Spec §4.3.
- Em `src/styles/dark-theme.css`: atualizar a escada (`0.145 / 0.165 / 0.212 / 0.262 / 0.285`), `--ink-muted: oklch(0.765 0.006 265)`, `--border-control: oklch(0.545 0.008 262)`, e os tokens de sombra Dark (`--shadow-ao: oklch(0.06 0.010 262 / 0.66)`, `--shadow-key: ... / 0.48`, `--shadow-mid: ... / 0.34`, `--shadow-penumbra: ... / 0.24`, `--shadow-glow: oklch(0.84 0.014 262 / 0.07)`) unificando `--shadow-elevation-1..3` e aliases `--elevation-z1..z4`.
- Em `src/styles/satin-surface.css`: sincronizar `--satin-canvas`, `--satin-surface-1..3`, `--satin-recessed`, `--satin-ao-color`, `--satin-key-color` e `--satin-dark-halo` com a nova escada Light/Dark.
- Em `src/styles/visual-craft.css`: definir `--panel-rim-top`, `--panel-rim-edge`, `--panel-rim-bottom` (Light e Dark), atualizar a lavagem dupla `radial-gradient(... var(--in-oklab))` em `body` e `.dark body` (Spec §4.2), e migrar `:is(.card-surface, .surface-card-minimal, .tactile-card, .tactile-flat, .ui-card-soft):not(.bg-transparent)` e `.tactile-card-interactive:not(.bg-transparent)` para `border: 1px solid transparent` + `background` multi-camada (`svg grain padding-box`, `linear-gradient 180deg var(--in-oklab) padding-box`, `linear-gradient 180deg var(--in-oklab) border-box` com `--panel-rim-*`). Manter `--panel-border` e `--control-border` definidos para compatibilidade de tokens.
- Em `src/config/tokens.ts`: sincronizar `PRESCMED_TOKENS.oklch.light` e `.dark` com os novos literais OKLCH.
- Atualizar as assertions de literais antigos em `src/__tests__/designInterfaceMedicaMinimalista.test.tsx` (linhas `213`, `302`, `304-307`) e `src/__tests__/visualCraftAndTokensAudit.test.tsx` (linhas `186-188`) para os novos valores calibrados da Spec §4.1/4.3.

- [ ] **Step 4: Validar testes e contraste determinístico**

Run:

```bash
npx vitest run src/__tests__/hybridVisualOverhaul.test.tsx src/__tests__/designInterfaceMedicaMinimalista.test.tsx src/__tests__/visualCraftAndTokensAudit.test.tsx
npm run lint
```

Expected: PASS (0 erros TS, todas as suítes verdes).

- [ ] **Step 5: Commit e Gate do Revisor Independente (Task 1)**

```bash
git add src/index.css src/styles/globals.css src/styles/dark-theme.css src/styles/visual-craft.css src/styles/satin-surface.css src/config/tokens.ts src/__tests__/hybridVisualOverhaul.test.tsx src/__tests__/designInterfaceMedicaMinimalista.test.tsx src/__tests__/visualCraftAndTokensAudit.test.tsx
git commit -m "style(tokens): calibrate hybrid OKLCH ladder, canvas wash, and 5-variable shadows"
```

Despachar subagente revisor independente (read-only) para validar Task 1 antes de iniciar Task 2.

---

### Task 2: Contornos Ópticos Direcionais (`border-box`) & Drop-Shadow 3 Camadas nos Botões

**Files:**

- Modify: `src/index.css:327-436` (`.tactile-btn-primary`, `.btn-tactile-primary`, `.tactile-btn-success`, `.btn-tactile-clinical`)
- Modify: `src/styles/globals.css:298-319,566-590` (`.nav-segmented-pill-active` + `prefers-contrast: more` + `forced-colors: active`)
- Modify: `src/styles/tactile-components.css:28-70,268-397` (`.chip-neutral`, `.tactile-btn-secondary`, `.btn-tactile-secondary`, `.tactile-btn-danger`, `.btn-tactile-danger`, `.btn-tactile-icon`)
- Modify: `src/styles/satin-controls.css:7-252` (`.chip-neutral`, `.pill-tactile-active`, `.pill-tactile-clinical`, `.pill-tactile-danger`, `.btn-tactile-toolbar`)
- Modify: `src/styles/visual-craft.css:13-73` (tokens ópticos de botão `--btn-rim-*`, `--btn-shadow-*`)
- Test: `src/__tests__/hybridVisualOverhaul.test.tsx`, `src/__tests__/visualCraftAndTokensAudit.test.tsx:449-464`

**Interfaces:**

- Consumes: `--in-oklab`, `--shadow-ao`, `--shadow-key`, `--shadow-mid`, `--rim-lit`, `--rim-undercut` (Task 1).
- Produces:
  - Tokens de contorno óptico e projeção de botão em Light & Dark: `--btn-rim-top`, `--btn-rim-mid`, `--btn-rim-bottom`, `--btn-rim-hover-top`, `--btn-shadow-rest`, `--btn-shadow-hover`, `--btn-shadow-press`.
  - Todas as classes de botão/chip/tab ativo (`.btn-tactile-secondary`, `.tactile-btn-secondary`, `.btn-tactile-danger`, `.tactile-btn-danger`, `.btn-tactile-icon`, `.chip-neutral`, `.nav-segmented-pill-active`, `.btn-tactile-primary`, `.btn-tactile-clinical`, `.pill-tactile-*`, `.btn-tactile-toolbar[aria-pressed="true"]`) usando `border: 1px solid transparent` + `border-box` óptico + 3 camadas de sombra, **sem** `border: 1px solid var(--control-border)` nem transição em `box-shadow`.
  - Restauração explícita de borda em `@media (prefers-contrast: more)` e `@media (forced-colors: active)` (Review Focus #3).

- [ ] **Step 1: Adicionar testes TDD da Task 2 em `src/__tests__/hybridVisualOverhaul.test.tsx`**

Adicionar `describe("Task 2 — Contornos Ópticos Direcionais & Drop-Shadow 3 Camadas nos Botões")` verificando:

- `visual-craft.css` define `--btn-rim-top`, `--btn-rim-mid`, `--btn-rim-bottom`, `--btn-shadow-rest`, `--btn-shadow-hover`, `--btn-shadow-press` nos blocos Light e Dark (no Dark, `--btn-rim-top` tem brilho branco `oklch(1 0 0 / 0.24)` que cai em `--btn-rim-mid` para `0.07` e fecha em undercut escuro `--btn-rim-bottom`).
- `tactile-components.css` não usa `border: 1px solid var(--control-border)` nem `border-color: var(--control-border)` em `.tactile-btn-secondary`, `.btn-tactile-icon` ou `.chip-neutral`; usa `border: 1px solid transparent` + `background-clip: padding-box, border-box` (ou `padding-box`) e `var(--btn-shadow-rest)`.
- `tactile-components.css` mantém `border: 1px solid var(--border-control)` em `.tactile-input` / `.tactile-inset` (SC 1.4.11 exclusivo para campos de escrita).
- `tactile-components.css` e `satin-controls.css` **não** transicionam `box-shadow` na propriedade `transition:` (orçamento 60fps de `ui-visual-tokens`), preservam `background-clip: padding-box` e **não** contêm `border-top-color:` / `border-bottom-color:`.
- `visual-craft.css` contém `@media (prefers-contrast: more)` restaurando `border: 1px solid var(--ink-primary)` nos botões/chips/tabs ativos, e `globals.css` preserva `@media (forced-colors: active)` com `border: 1px solid ButtonBorder` e `border-color: Highlight` nos ativos.

- [ ] **Step 2: Rodar o teste para confirmar que falha**

Run: `npx vitest run src/__tests__/hybridVisualOverhaul.test.tsx`
Expected: FAIL (`.tactile-btn-secondary` e `.btn-tactile-icon` ainda usam `border: 1px solid var(--control-border)`).

- [ ] **Step 3: Implementar os contornos ópticos direcionais e drop-shadow 3 camadas nos botões**

- Em `src/styles/visual-craft.css` (`:root` e bloco Dark): definir `--btn-rim-top`, `--btn-rim-mid`, `--btn-rim-bottom`, `--btn-rim-hover-top`, `--btn-rim-grad` (atalho `linear-gradient(180deg var(--in-oklab), var(--btn-rim-top) 0%, var(--btn-rim-mid) 48%, var(--btn-rim-bottom) 100%)`), `--btn-shadow-rest`, `--btn-shadow-hover`, `--btn-shadow-press` conforme Spec §4.4 (Light: `oklch(0.24 0.020 252 / 0.07 → 0.11 → 0.19)` + 3 camadas `0.11 / 0.10 / 0.07`; Dark: `oklch(1 0 0 / 0.24 → 0.07)` → `oklch(0.06 0.008 262 / 0.50)` + `inset 0 1px 0 oklch(1 0 0 / 0.14)` + `inset 0 -1px 0 ...` + 3 camadas `0.65 / 0.48 / 0.34`), e adicionar o bloco `@media (prefers-contrast: more)` restaurando `border: 1px solid var(--ink-primary)` nos botões/chips/pills/cards elevados (mantendo `globals.css <= 595` linhas).
- Em `src/styles/tactile-components.css` *(atenção: arquivo tem `583/600` linhas — usar `var(--btn-rim-grad)` para manter o arquivo `<= 590` linhas)*:
  - Migrar `.tactile-btn-secondary`, `.btn-tactile-secondary`, `.tactile-btn-danger`, `.btn-tactile-danger`, `.btn-tactile-icon` e `.chip-neutral` para `border: 1px solid transparent`, dupla camada `background-image: linear-gradient(180deg var(--in-oklab), ...), var(--btn-rim-grad)`, `background-origin: border-box`, `background-clip: padding-box, border-box`, e `box-shadow: var(--btn-shadow-rest)`.
  - Em `:hover` (`@media (hover: hover) and (pointer: fine)`): `transform: translate3d(0, -1px, 0); box-shadow: var(--btn-shadow-hover);` e remover `box-shadow` de `transition:`. Em `:active`: `transform: scale(0.985) translate3d(0, 1px, 0); box-shadow: var(--btn-shadow-press);`.
  - Em `.tactile-btn-danger:hover`: manter texto `var(--status-danger)` com aro direcional sutil tingido em carmim (`color-mix(in oklab, var(--status-danger) 42%, var(--btn-rim-mid))`).
- Em `src/styles/satin-controls.css`:
  - Atualizar `.chip-neutral`, `.pill-tactile-active`, `.pill-tactile-clinical`, `.pill-tactile-danger`, `.btn-tactile-toolbar` (hover e ativo) para a mesma linguagem `border: 1px solid transparent` + `background-clip: padding-box, border-box` + 3 camadas de sombra, sem `box-shadow` em `transition:`.
- Em `src/index.css` *(manter `<= 590` linhas)*: atualizar `.tactile-btn-primary` / `.btn-tactile-primary` e `.tactile-btn-success` / `.btn-tactile-clinical` para `border: 1px solid transparent` + `border-box` óptico + 3 camadas de sombra e sem `box-shadow` em `transition:`.
- Em `src/styles/globals.css`: migrar `.nav-segmented-pill-active` (Light e Dark) para o contorno óptico direcional + `--btn-shadow-rest` sem ultrapassar `595` linhas; verificar `@media (forced-colors: active)` cobrindo todos os seletores de botão.
- Atualizar a assertion obsoleta em `src/__tests__/visualCraftAndTokensAudit.test.tsx:461-463` (que exigia `border-color: var(--control-border)` em `.btn-tactile-toolbar[aria-pressed="true"]`) para validar o contorno óptico direcional.

- [ ] **Step 4: Validar testes e lint**

Run:

```bash
npx vitest run src/__tests__/hybridVisualOverhaul.test.tsx src/__tests__/visualCraftAndTokensAudit.test.tsx src/__tests__/uiFourAxesRefactorAudit.test.tsx
npm run check
npm run lint
```

Expected: PASS.

- [ ] **Step 5: Commit e Gate do Revisor Independente (Task 2)**

```bash
git add src/index.css src/styles/globals.css src/styles/tactile-components.css src/styles/satin-controls.css src/styles/visual-craft.css src/__tests__/hybridVisualOverhaul.test.tsx src/__tests__/visualCraftAndTokensAudit.test.tsx
git commit -m "style(buttons): replace harsh control outlines with directional optical rims and 3-layer drop shadows"
```

Despachar subagente revisor independente (read-only) para validar Task 2 antes de iniciar Task 3.

---

### Task 3: Iced Glass Canônico em Topo, Modais Flutuantes, Dropdowns/Popovers & Interiores dos Modais

**Files:**

- Create: `src/styles/hybrid-glass.css` (módulo CSS dedicado `<= 220` linhas para Iced Glass de topo/modais/popovers + Fresnel `::before` `mask-composite: exclude` + todos os fallbacks, importado em `src/index.css` logo após `visual-craft.css`)
- Modify: `src/index.css:1-10` (adicionar `@import "./styles/hybrid-glass.css";`)
- Modify: `src/styles/dark-theme.css:54-56` (`--surface-modal: oklch(0.235 0.008 262 / 0.84);` + `--surface-modal-solid: oklch(0.285 0.008 262);`)
- Modify: `src/styles/visual-craft.css:188-204` (remover overrides opacos legados de `#prescmed-header` e `.dark :is(.tactile-modal, .modal-content)` migrados para `hybrid-glass.css`)
- Modify: `src/styles/tactile-components.css:398-428,488-500` (`.tactile-floating`, `.tactile-modal`, `.modal-content`, `.tactile-dropdown`)
- Modify: `src/styles/satin-surface.css:84-98,164-203` (remover `.tactile-modal, .modal-content` do seletor de micro-grão `::before` para liberar `::before` ao aro Fresnel)
- Modify: `src/styles/globals.css:395-419,558-565` (`select.pcm-select::picker(select)` consumindo `--surface-modal`)
- Modify: `src/styles/a4-and-editor.css:426-436` (`.editor-actions-popover` Iced Glass)
- Modify: `src/components/Header.tsx:100-105,290-294,411-416` (aplicar `.surface-glass-topbar` em `#prescmed-header`, remover `border-[var(--border-control)]` manual de `CloudAuthButton` e `#btn-header-nuwa-ai`)
- Modify: `src/components/layout/CommandPaletteModal.tsx:409-520` (substituir fundos internos opacos `bg-[var(--surface-card)]` / `bg-[var(--bg-app)]` por `bg-transparent` / `bg-[var(--surface-modal-subbar)]`)
- Modify: `src/components/BackupModal.tsx`, `src/components/PatientModal.tsx`, `src/components/lgpd/LgpdSecurityModal.tsx`, `src/components/settings/PrescriptionConfigModal.tsx`, `src/components/LogoGeneratorModal.tsx`, `src/components/hospital/HospitalQuickAdmissionModal.tsx`, `src/components/hospital/HospitalMultimodalImportModal.tsx` (trocar apenas fundos opacos de cabeçalho/corpo/rodapé direto do modal por `bg-transparent` / `bg-[var(--surface-modal-subbar)]`, preservando `tactile-input` rebaixados opacos)
- Modify: `src/components/vault/VaultSyncStatusPill.tsx:81-83` (remover `bg-[var(--surface-card-lit)]` e `border-[var(--border-medium)]` opacos sobre `.tactile-modal`)
- Test: `src/__tests__/hybridVisualOverhaul.test.tsx`, `src/__tests__/nuwaAcrylicFase2.test.tsx:21-43`, `src/__tests__/designInterfaceMedicaMinimalista.test.tsx:201-211,310`, `src/__tests__/visualCraftAndTokensAudit.test.tsx:445-448`

**Interfaces:**

- Consumes: `--elevation-high`, `--elevation-medium`, `--surface-card`, `--surface-modal-solid`, `--in-oklab` (Task 1) e contornos ópticos de botões (Task 2).
- Produces:
  - Tokens de vidro canônico (Light & Dark): `--surface-topbar-glass` (`0.86` L / `0.84` D), `--surface-modal` (`0.86` L / `0.84` D), `--surface-modal-subbar` (`oklch(0.965 0.006 248 / 0.52)` L / `oklch(0.185 0.006 262 / 0.52)` D), `--glass-fresnel-top`, `--glass-fresnel-edge`, `--glass-fresnel-bottom`.
  - Classe `.surface-glass-topbar` em `#prescmed-header` (sem utilitário Tailwind `backdrop-blur-md`).
  - Iced Glass com `backdrop-filter: blur(22px) saturate(1.55)` e aro Fresnel `::before` (`mask-composite: exclude`) em `.tactile-modal` / `.modal-content` / `.tactile-floating` / `.tactile-dropdown` / `.editor-actions-popover`, com 100% de fallbacks sólidos e isolamento total dos 3 drawers clínicos densos (`ProtocolDetailDrawer`, `PediatricCalculator` drawer, `EditorModelsAndStylesDrawer`).

- [ ] **Step 1: Adicionar testes TDD da Task 3 em `src/__tests__/hybridVisualOverhaul.test.tsx`**

Adicionar `describe("Task 3 — Iced Glass Canônico em Topo, Modais e Popovers + Fallbacks")` verificando:

- `hybrid-glass.css` define `--surface-topbar-glass: oklch(0.992 0.004 248 / 0.86)` (Light) e `oklch(0.195 0.007 262 / 0.84)` (Dark), `--surface-modal: oklch(0.992 0.004 248 / 0.86)` (Light) e `oklch(0.235 0.008 262 / 0.84)` (Dark), `--surface-modal-subbar`, `backdrop-filter: blur(22px) saturate(1.55)`, `mask-composite: exclude` (com `-webkit-mask-composite: xor`), e todos os fallbacks obrigatórios (`@supports not ((backdrop-filter`, `@supports not ((mask-composite`, `@media (prefers-reduced-transparency: reduce)`, `:root[data-fx="reduced"]`, `@media (prefers-contrast: more)`, `@media (forced-colors: active)`, `@media print`).
- `satin-surface.css` **não** inclui `.tactile-modal` nem `.modal-content` na regra de micro-grão `::before`.
- `Header` renderiza `surface-glass-topbar`, **não** contém `backdrop-blur-md`, e `#btn-header-nuwa-ai` não carrega `border-[var(--border-control)]`.
- `CommandPaletteModal` renderizado (`isOpen={true}`) não usa `bg-[var(--bg-app)]` nem `bg-[var(--surface-card)]` nos wrappers de cabeçalho/lista/rodapé.
- `VaultSyncStatusPill` não aplica `bg-[var(--surface-card-lit)]` sobre `.tactile-modal`.
- **Adversarial (Review Focus #5):** `ProtocolDetailDrawer`, `PrescriptionPreviewColumn` (drawer pediátrico) e `EditorModelsAndStylesDrawer` não contêm `backdrop-blur` nem `surface-glass`.

- [ ] **Step 2: Rodar o teste para confirmar que falha**

Run: `npx vitest run src/__tests__/hybridVisualOverhaul.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implementar Iced Glass canônico e limpar interiores opacos dos modais**

- Criar `src/styles/hybrid-glass.css` (`<= 220` linhas, importado em `src/index.css` logo após `visual-craft.css`): declarar tokens `--surface-topbar-glass`, `--surface-modal`, `--surface-modal-solid`, `--surface-modal-subbar`, `--glass-fresnel-top/edge/bottom` (Light e Dark); estilizar `#prescmed-header.surface-glass-topbar`, `.tactile-modal`, `.modal-content`, `.tactile-floating`, `.tactile-dropdown`, `.editor-actions-popover` com Iced Glass + aro Fresnel `::before` (`mask-composite: exclude`) + todos os fallbacks sólidos/contraste/print. Atualizar `dark-theme.css` linha `54` (`--surface-modal: oklch(0.235 0.008 262 / 0.84);` + `--surface-modal-solid: oklch(0.285 0.008 262);`) e remover overrides opacos conflitantes em `visual-craft.css:188-204`.
- Em `src/styles/tactile-components.css`: remover regras opacas redundantes em `.tactile-modal` / `.modal-content` / `.tactile-floating` / `.tactile-dropdown` para consumirem `--surface-modal` e `--elevation-high/medium`.
- Em `src/styles/satin-surface.css`: remover `.tactile-modal, .modal-content` das 4 regras `::before` de micro-grão SVG (linhas `85`, `165`, `170`, `200`).
- Em `src/styles/globals.css`: atualizar `select.pcm-select::picker(select)` para consumir `--surface-modal` (Iced Glass).
- Em `src/styles/a4-and-editor.css`: apontar `.editor-actions-popover` para `--surface-modal`.
- Em `src/components/Header.tsx`: trocar `bg-[var(--surface-card)]` em `#prescmed-header` por `surface-glass-topbar`, remover `border-[var(--border-control)]` em `CloudAuthButton` (linha `103` → `border-[var(--hairline)]` + `bg-[var(--surface-card)]/75`) e em `#btn-header-nuwa-ai` (linhas `411-415` — deixar `.btn-tactile-secondary` controlar o contorno óptico no repouso).
- Nos modais listados (`CommandPaletteModal`, `BackupModal`, `PatientModal`, `LgpdSecurityModal`, `PrescriptionConfigModal`, `LogoGeneratorModal`, `HospitalQuickAdmissionModal`, `HospitalMultimodalImportModal`) e `VaultSyncStatusPill`: trocar apenas os fundos opacos dos containers de cabeçalho/corpo/rodapé por `bg-transparent` ou `bg-[var(--surface-modal-subbar)]`, preservando `tactile-input` e cards de alerta internos legíveis e mantendo cada arquivo `<= 600` linhas.
- Atualizar os contratos de Header e modal em `src/__tests__/nuwaAcrylicFase2.test.tsx:21,41`, `src/__tests__/designInterfaceMedicaMinimalista.test.tsx:196,209-210,310` e `src/__tests__/visualCraftAndTokensAudit.test.tsx:445-447` para validar `surface-glass-topbar` e `--surface-modal: oklch(0.235 0.008 262 / 0.84);` mantendo a guarda `not.toContain("backdrop-blur-md")`.

- [ ] **Step 4: Validar testes (incluindo `prescriptionsAndProtocols.test.tsx` e `nuwaAcrylicFase2.test.tsx`)**

Run:

```bash
npx vitest run src/__tests__/hybridVisualOverhaul.test.tsx src/__tests__/nuwaAcrylicFase2.test.tsx src/__tests__/prescriptionsAndProtocols.test.tsx src/__tests__/designInterfaceMedicaMinimalista.test.tsx src/__tests__/visualCraftAndTokensAudit.test.tsx
npm run check && npm run lint
```

Expected: PASS.

- [ ] **Step 5: Commit e Gate do Revisor Independente (Task 3)**

```bash
git add src/index.css src/styles/hybrid-glass.css src/styles/dark-theme.css src/styles/visual-craft.css src/styles/tactile-components.css src/styles/satin-surface.css src/styles/globals.css src/styles/a4-and-editor.css src/components/Header.tsx src/components/layout/CommandPaletteModal.tsx src/components/BackupModal.tsx src/components/PatientModal.tsx src/components/lgpd/LgpdSecurityModal.tsx src/components/settings/PrescriptionConfigModal.tsx src/components/LogoGeneratorModal.tsx src/components/hospital/HospitalQuickAdmissionModal.tsx src/components/hospital/HospitalMultimodalImportModal.tsx src/components/vault/VaultSyncStatusPill.tsx src/__tests__/hybridVisualOverhaul.test.tsx src/__tests__/nuwaAcrylicFase2.test.tsx src/__tests__/designInterfaceMedicaMinimalista.test.tsx src/__tests__/visualCraftAndTokensAudit.test.tsx
git commit -m "style(glass): add calibrated iced glass to topbar, modals, and popovers with full a11y fallbacks"
```

Despachar subagente revisor independente (read-only) para validar Task 3 antes de iniciar Task 4.

---

### Task 4: Enxugamento Editorial — Shell (`Header`) + Módulos Ambulatoriais (`Prescrição`, `Protocolos`, `Documentos & SUS`)

**Files:**

- Modify: `src/components/Header.tsx:322-333`
- Modify: `src/components/PrescriptionBuilder.tsx:353-365`
- Modify: `src/components/prescription/PatientQuickCard.tsx:73-86`
- Modify: `src/components/prescription/PrescriptionPreviewColumn.tsx:80-90`
- Modify: `src/components/PrescriptionsAndProtocolsView.tsx:301-396,530-560`
- Modify: `src/components/ClinicalDocumentsHub.tsx:185-220`
- Modify: `src/components/sus/SusCatalogListView.tsx:31-76,125-206`
- Test: `src/__tests__/hybridVisualOverhaul.test.tsx`, `src/__tests__/onda0VisualRegressions.test.tsx`, `src/__tests__/uiErgonomicsAndA11y.test.tsx`

**Interfaces:**

- Consumes: classes ópticas `.btn-tactile-secondary`, `.chip-neutral`, `.pill-tactile-active`, `.nav-segmented-pill-active` (Task 2) e `.surface-glass-topbar` (Task 3).
- Produces: vistas ambulatoriais enxutas preservando `id`, `name`, `aria-label`, `role="tablist"` e todos os alertas clínicos/sanitários.

- [ ] **Step 1: Adicionar testes TDD da Task 4 em `src/__tests__/hybridVisualOverhaul.test.tsx`**

Adicionar `describe("Task 4 — Enxugamento Editorial: Header, Prescrição, Protocolos e Documentos/SUS")` verificando via `renderToStaticMarkup`:

- `Header` não renderiza `"PEC • CFM • A4"`.
- `PrescriptionBuilder` não renderiza `"Instrumento clínico • prévia simultânea em folha A4"`, e `PrescriptionPreviewColumn` renderiza `"Prévia A4"` (não `"Prévia da folha A4 — fiel à impressão"`).
- `PatientQuickCard` não aplica `border-[var(--clinical)]` no botão `"Finalizar e salvar"`.
- `PrescriptionsAndProtocolsView` (sem filtro ativo) não renderiza `"Condutas clínicas atualizadas (A–Z)"` nem `"patologias em ordem alfabética"`; mantém o aviso de responsabilidade médica (`"responsabilidade exclusiva do médico assistente"`) posicionado **após** o catálogo (no rodapé da vista, com índice no HTML maior que o primeiro card/protocolo!).
- `SusCatalogListView` não renderiza `"9 modelos A4 editáveis"` nem `"A4 Editável"`, preserva `doc.description`, `SIGTAP`, `aria-label="Selecionar ..."`, `aria-label="Preencher ..."` e **zero** `<button>` aninhado em `<button>` (Review Focus #4).

- [ ] **Step 2: Rodar o teste para confirmar que falha**

Run: `npx vitest run src/__tests__/hybridVisualOverhaul.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Aplicar enxugamento cirúrgico nos 4 módulos ambulatoriais + Header**

- `src/components/Header.tsx`: remover `<span>PEC • CFM • A4</span>` (linhas `329-331`).
- `src/components/PrescriptionBuilder.tsx`: remover `<span>Instrumento clínico • prévia simultânea em folha A4</span>` (linhas `358-360`).
- `src/components/prescription/PatientQuickCard.tsx`: remover `border-[var(--clinical)]` da prop `className` do `ActionButton` `"Finalizar e salvar"` (linha `81`).
- `src/components/prescription/PrescriptionPreviewColumn.tsx`: encurtar `"Prévia da folha A4 — fiel à impressão"` para `"Prévia A4"` (linha `83`).
- `src/components/PrescriptionsAndProtocolsView.tsx`: remover o parágrafo de sub-legenda `"Condutas clínicas atualizadas (A–Z)..."` (linhas `315-317`); renderizar o contador filtrado (`"${filteredProtocols.length} de ${UNIFIED_CLINICAL_PROTOCOLS.length}"`) apenas quando `hasActiveFilter === true` na aba `patologias`; mover o bloco `notice-discreet` de diretrizes (linhas `390-395`) para um rodapé discreto ao final do `<section id="presc-comum-view">` (após o conteúdo principal das abas).
- `src/components/ClinicalDocumentsHub.tsx`: compactar a identificação do cabeçalho (`h1` + nome/peso do paciente em linha limpa, removendo o chip com ponto colorido redundante de `regulatoryTag` ou deixando apenas texto sutil separado por `•`, mantendo todas as 4 abas e seus badges funcionais `2d`, especialidade, contagem de exames, `9`).
- `src/components/sus/SusCatalogListView.tsx`: remover o bloco de título duplicado (`"Documentos & Requisições Oficiais do SUS"` + `"9 modelos A4 editáveis"`), consolidando a barra superior numa única linha compacta com filtros de categoria + campo `#sus-catalog-search` + link `"Central A4 Vetorial"` + botão condicional `"Preencher (N)"`; em cada card do grid, remover o badge `"A4 Editável"`, mantendo `doc.shortTitle`, sigla discreta do sistema (`doc.system`), `doc.description` (`line-clamp-2`), `SIGTAP` e o botão estendido acessível (`aria-label="Preencher ${doc.shortTitle}"`, visual discreto com ícone `chevron_right`) irmão do checkbox independente (`aria-label="Selecionar ${doc.shortTitle}"`).

- [ ] **Step 4: Validar testes de regressão ambulatorial e lint**

Run:

```bash
npx vitest run src/__tests__/hybridVisualOverhaul.test.tsx src/__tests__/onda0VisualRegressions.test.tsx src/__tests__/uiErgonomicsAndA11y.test.tsx src/__tests__/prescriptionsAndProtocols.test.tsx src/__tests__/uiFourAxesRefactorAudit.test.tsx
npm run check && npm run lint
```

Expected: PASS.

- [ ] **Step 5: Commit e Gate do Revisor Independente (Task 4)**

```bash
git add src/components/Header.tsx src/components/PrescriptionBuilder.tsx src/components/prescription/PatientQuickCard.tsx src/components/prescription/PrescriptionPreviewColumn.tsx src/components/PrescriptionsAndProtocolsView.tsx src/components/ClinicalDocumentsHub.tsx src/components/sus/SusCatalogListView.tsx src/__tests__/hybridVisualOverhaul.test.tsx
git commit -m "refactor(ui): declutter header and outpatient/SUS headers and catalog cards"
```

Despachar subagente revisor independente (read-only) para validar Task 4 antes de iniciar Task 5.

---

### Task 5: Enxugamento Editorial — Escores CDSS, Hospitalar MOD-03 & Pacientes + Hardening YMYL de Alergias

**Files:**

- Modify: `src/components/scores/ScoreboardModuleView.tsx:226-285`
- Modify: `src/components/scores/ScoreCatalogTabSection.tsx:68-190`
- Modify: `src/components/hospital/HospitalWardModuleView.tsx:207-230`
- Modify: `src/components/hospital/HospitalWardCensusGrid.tsx:1-30,145-260,345-360`
- Modify: `src/components/patients/PatientsHubView.tsx:100-115`
- Modify: `src/components/patients/DailyQueuePanel.tsx:190-200`
- Modify: `src/components/patients/PatientDirectoryPanel.tsx:78-90,120-165`
- Test: `src/__tests__/hybridVisualOverhaul.test.tsx`, `src/__tests__/scoreboardIntegrationAndTools.test.tsx:335-350`, `src/__tests__/hospitalModuleAndPatientManagement.test.tsx:170-185`, `src/__tests__/v3DailyQueueAndHistory.test.tsx`

**Interfaces:**

- Consumes: `parseBedAllergiesList` de `src/utils/hospital/hospitalBedPatientAdapter.ts:12`, `.chip-neutral` / `.pill-tactile-active` (Task 2), `.tactile-dropdown` Iced Glass (Task 3).
- Produces: grids de Escores (cards clicáveis sem 114 botões sólidos repetidos), Censo Hospitalar seguro com detecção mista de alergia via `parseBedAllergiesList` e distinção NKDA vs. vazio, e Diretório de Pacientes sem ruído de badges repetitivos.

- [ ] **Step 1: Adicionar testes TDD da Task 5 em `src/__tests__/hybridVisualOverhaul.test.tsx`**

Adicionar `describe("Task 5 — Enxugamento Editorial: Escores, Hospitalar (YMYL Alergias) e Pacientes")` verificando:

- `ScoreboardModuleView` não renderiza `"114 Escores Monográficos"`.
- `ScoreCatalogTabSection`: não renderiza `btn-tactile-primary` repetido nos cards do catálogo (mantém `pill-tactile-active` / `chip-neutral` nos filtros), cada card tem `<article>` com gatilho acessível (`aria-label="Abrir escore ..."`) irmão independente do botão estrela (`aria-label="Fixar ..."` / `"Remover ..."`), com **zero** `<button>` aninhado em `<button>` (Review Focus #4).
- `HospitalWardModuleView` não renderiza `"MOD-03 Ativo"` nem `"leito(s) no censo"`.
- `HospitalWardCensusGrid` (**3 casos YMYL obrigatórios — Review Focus #1**):
  1. Leito com `allergiesText: ""`: **não** renderiza `"Alergias não registradas"`.
  2. Leito com `allergiesText: "Nega alergias medicamentosas conhecidas"`: **não** renderiza alerta vermelho `Alergia:`, mas mantém o texto NKDA discreto (`"Nega alergias medicamentosas conhecidas"`) visível sem caixa `bg-[var(--surface-chip-muted)]`.
  3. **Caso adversarial:** leito com `allergiesText: "Nega alergias alimentares, Ibuprofeno"`: **renderiza** o alerta vermelho destacado `Alergia:` (detectado via `parseBedAllergiesList`).
  - Também verifica rótulo compacto `"HD 1"` (não `"Hipótese Diagnóstica Principal (HD 1)"`).
- `PatientsHubView` não renderiza `"Fila diária isolada por clínica e prontuário criptografável"`; `DailyQueuePanel` usa `tactile-dropdown` (zero `--elevation-med` quebrado); `PatientDirectoryPanel` não renderiza `<Badge>` `"CPF validado"` nem `"CNS validado"`, mas preserva `<Badge tone="danger">` de alergias e `<Badge tone="warning">` de peso pediátrico desatualizado.

- [ ] **Step 2: Rodar o teste para confirmar que falha**

Run: `npx vitest run src/__tests__/hybridVisualOverhaul.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implementar enxugamento editorial + hardening YMYL de alergias**

- `src/components/scores/ScoreboardModuleView.tsx`: remover o span `"114 Escores Monográficos"` (linhas `234-236`) e o bloco `breadcrumbsList` redundante (linhas `248-280`), mantendo `h1`, `IconMedallion`, botão `"Voltar ao Leito"` quando aplicável e as abas do Scoreboard.
- `src/components/scores/ScoreCatalogTabSection.tsx`: trocar os botões de filtro de especialidade/favoritos para `pill-tactile-active` / `chip-neutral`; em cada item do grid, usar `<article className="cq-card tactile-card-interactive relative flex flex-col justify-between rounded-2xl p-3.5 sm:p-4">`, mantendo o botão estrela de favoritos com `relative z-10` (botão irmão independente) e trocando o botão sólido `btn-tactile-primary` `"Abrir Escore"` por um gatilho discreto estendido (`aria-label={\`Abrir escore \${item.name}\`}`,`before:content-[''] before:absolute before:inset-0 before:rounded-2xl`,`text-xs font-semibold text-[var(--ink-clinical)] inline-flex items-center gap-0.5` + `Icon name="chevron_right"`).
- `src/components/hospital/HospitalWardModuleView.tsx`: remover `<Badge tone="clinical">MOD-03 Ativo</Badge>` e `<span>• {beds.length} leito(s) no censo</span>` (linhas `215-220`), mantendo título e ações globais.
- `src/components/hospital/HospitalWardCensusGrid.tsx`: importar `parseBedAllergiesList` de `../../utils/hospital/hospitalBedPatientAdapter`; calcular `const documentedAllergies = parseBedAllergiesList(bed.allergiesText); const hasDocumentedAllergy = documentedAllergies.length > 0; const nkdaText = !hasDocumentedAllergy && bed.allergiesText.trim() ? bed.allergiesText.trim() : null;`; encurtar `"Hipótese Diagnóstica Principal (HD 1)"` para `"HD 1"`; renderizar alerta vermelho se `hasDocumentedAllergy`, texto discreto (`text-[11px] text-[var(--ink-muted)]`) se `nkdaText`, e nada se vazio; remover a sub-legenda `"• Adicione um novo leito ou extraia dados de prontuário"` da faixa inferior (linhas `351-353`).
- `src/components/patients/PatientsHubView.tsx`: substituir o parágrafo longo (linhas `107-110`) por apenas o nome curto da clínica ativa (`{activeContext?.clinicName || activeContext?.name || "Atendimento Local"}`).
- `src/components/patients/DailyQueuePanel.tsx`: trocar a classe do listbox de autocomplete (linha `194`) para `tactile-dropdown mt-1 rounded-xl p-1 space-y-0.5` (corrigindo o typo `--elevation-med` e aplicando Iced Glass).
- `src/components/patients/PatientDirectoryPanel.tsx`: remover `border-[var(--clinical)]` manual dos botões secundários (linhas `79`, `157`); remover `<Badge tone="neutral">CPF validado</Badge>` e `<Badge tone="neutral">CNS validado</Badge>` (linhas `129-130`), exibindo `CPF` / `CNS` discretamente na linha 2 de metadados se presentes e preservando `<Badge tone="danger">` de alergias e `<Badge tone="warning">` de peso pediátrico desatualizado.
- Atualizar as 2 assertions de copy removida nos testes existentes: `src/__tests__/scoreboardIntegrationAndTools.test.tsx:341` (verificar `"Scoreboard CDSS"` em vez de `"114 Escores Monográficos"`) e `src/__tests__/hospitalModuleAndPatientManagement.test.tsx:176` (verificar `"Módulo Hospitalar e Gestão de Pacientes"` em vez de `"MOD-03 Ativo"`).

- [ ] **Step 4: Validar suítes de Escores, Hospitalar e Pacientes**

Run:

```bash
npx vitest run src/__tests__/hybridVisualOverhaul.test.tsx src/__tests__/scoreboardIntegrationAndTools.test.tsx src/__tests__/hospitalModuleAndPatientManagement.test.tsx src/__tests__/v3DailyQueueAndHistory.test.tsx src/__tests__/v3ClinicalYmyLHardening.test.tsx
npm run check && npm run lint
```

Expected: PASS.

- [ ] **Step 5: Commit e Gate do Revisor Independente (Task 5)**

```bash
git add src/components/scores/ScoreboardModuleView.tsx src/components/scores/ScoreCatalogTabSection.tsx src/components/hospital/HospitalWardModuleView.tsx src/components/hospital/HospitalWardCensusGrid.tsx src/components/patients/PatientsHubView.tsx src/components/patients/DailyQueuePanel.tsx src/components/patients/PatientDirectoryPanel.tsx src/__tests__/hybridVisualOverhaul.test.tsx src/__tests__/scoreboardIntegrationAndTools.test.tsx src/__tests__/hospitalModuleAndPatientManagement.test.tsx
git commit -m "refactor(ui): declutter scoreboard, hospital census, and patients views with YMYL allergy hardening"
```

Despachar subagente revisor independente (read-only) para validar Task 5 antes de iniciar Task 6.

---

### Task 6: Sincronização SSOT (`DESIGN.md`, `AGENTS.md`) & Portões Determinísticos Completos

**Files:**

- Modify: `DESIGN.md` (seções *Overview*, *Colors*, *Elevation & Depth*, *Components / Visual Craft*, mantendo `design-md v8.0.0` válido no `design:lint`, zero `light-dark(`, zero `!important`)
- Modify: `AGENTS.md` (Seção 2 — atualizar nota de `DESIGN.md` para Híbrido Multi-Material com Iced Glass em Header/modais/popovers + `.surface-ai-acrylic` lazy isolado para Nüwa, preservando corpo/drawers densos/FolhaA4 opacos)
- Modify: `.context/context.md` (registrar atualização no changelog)

**Interfaces:**

- Consumes: todos os tokens, classes e testes entregues nas Tasks 1–5.
- Produces: documentação SSOT 100% sincronizada com o código, build de produção validado (`dist/sw.js` limpo) e suíte completa client + server passando.

- [ ] **Step 1: Atualizar `DESIGN.md`, `AGENTS.md` e `.context/context.md`**

- Em `DESIGN.md`: atualizar literais OKLCH Light/Dark (§Colors), escada de 5 variáveis de sombra (§Elevation & Depth), contornos ópticos direcionais (`border: 1px solid transparent` + `border-box`) e escopo Iced Glass em Header/modais/popovers vs. Satin opaco no corpo/drawers densos (§Overview e §Components/Visual Craft), preservando todas as seções exigidas por `designInterfaceMedicaMinimalista.test.tsx:244-256` (`design-md v8.0.0`, `tier_2_spa_feature_driven`, `:root.dark`, `color-mix(in oklab`, `--elevation-low/medium/high`, `@container cardComponent`, `8.1. Adendo A`, `8.9. Adendo I`, `9. Matriz de Decisão Rápida de Arquitetura Visual`).
- Em `AGENTS.md`: atualizar o último bullet da Seção 2 para documentar o Híbrido Multi-Material mantendo o isolamento lazy de `.surface-ai-acrylic` (`src/styles/ai-acrylic.css <= 220` linhas).
- Em `.context/context.md`: adicionar entrada concisa no Changelog registrando o ciclo de reforma visual híbrida.

- [ ] **Step 2: Rodar todos os portões determinísticos de verificação**

Run:

```bash
npm run verify
npm run design:lint
npm --prefix server run test
```

Expected:

- `biome check .`: 0 erros.
- `tsc --noEmit`: 0 erros.
- `vitest run`: 100% das suítes client (incluindo `hybridVisualOverhaul.test.tsx`) PASS.
- `vite build` + `verify:dist`: PASS (`ai-assistant`, `vendor-firebase`, `vendor-canvg` ausentes de `dist/sw.js`).
- `npm run design:lint`: PASS.
- `server` tests: PASS.

- [ ] **Step 3: Commit da sincronização SSOT**

```bash
git add DESIGN.md AGENTS.md .context/context.md
git commit -m "docs(design): sync DESIGN.md, AGENTS.md, and context with hybrid multi-material system"
```

---

### Task 7: Gate de Revisor Final Independente (3 Auditores Não-Executores + Revisão Visual Ao Vivo)

> **Regra Estrita:** Nenhum subagente que executou Tasks 1–6 participa desta etapa. Todos os auditores abaixo operam exclusivamente em modo de inspeção/veredito.

- [ ] **Step 1: Auditoria Visual, Contraste OKLab & Anti-Slop (`ui-judge`)**

Despachar o subagente **`ui-judge`** com o diff completo (`git diff <base>..HEAD`) + spec [`2026-12-16-hybrid-depth-visual-overhaul-design.md`](../specs/2026-12-16-hybrid-depth-visual-overhaul-design.md) para emitir veredito P0..P3 cobrindo:

- Contornos ópticos direcionais nos botões (Claro e Escuro) sem bordas duras residuais.
- Drop-shadow em 3–5 camadas sobrepostas (zero `oklch(0 0 0 /`).
- Contraste WCAG 2.2 AA/AAA em OKLab nos dois temas + `SC 1.4.11` nos inputs + fallbacks de acessibilidade.
- Enxugamento editorial nos 6 módulos (zero regressão de hierarquia, foco ou responsividade).

- [ ] **Step 2: Auditoria Clínica YMYL (`prescmed-clinical-reviewer`)**

Despachar o subagente **`prescmed-clinical-reviewer`** para auditar o diff completo focando em:

- Imutabilidade da `FolhaA4` física (`#FFFFFF`, `#0F172A`, zero `dark:`, fidelidade PDF).
- Regra de alergias / NKDA no censo hospitalar (`parseBedAllergiesList` + casos mistos).
- Preservação integral de alertas sanitários (Portaria 344/98, RDC 471/2021, CFM 2.381/2024, `"sem peso, sem dose"`).

- [ ] **Step 3: Inspeção Visual Real no Navegador (`browser` subagent — Claro & Escuro, Desktop & Mobile)**

Subir servidor local (`npm run dev` na porta `3001` em background `IsDaemon: true`) e despachar o subagente **`browser`** (`Model: "flash"`) para navegar em `http://localhost:3001` e capturar/inspecionar visualmente:

1. **Desktop `1440×900` — Tema Claro:** Prescrição (`#prescription`), Protocolos (`#presc_comum`), Documentos/SUS (`#documents/sus`), Escores (`#scores`), Hospitalar (`#hospital`), Pacientes (`#patients`) e `CommandPaletteModal` (`Ctrl+K`) aberto sobre a tela.
2. **Desktop `1440×900` — Tema Escuro:** as mesmas 6 telas + `CommandPaletteModal` aberto, conferindo especialmente: filete branco superior nos botões escuros (sem caixa cinza dura), drop-shadow visível nos cards/botões, leveza do Dark Mode sem excesso de legendas, translucidez Iced Glass no Header/modal e `FolhaA4` 100% branca.
3. **Mobile `390×844` — Tema Escuro & Claro:** Prescrição e Protocolos sem clipping horizontal nem sobreposição.
Encerrar o daemon `npm run dev` ao concluir.

- [ ] **Step 4: Resolução de Achados P0/P1 (se houver) + Fechamento**

Se qualquer revisor reportar achado **P0 ou P1**: despachar um **executor** para corrigir com TDD, re-rodar `npm run verify` e submeter ao **revisor independente** para re-validação até veredito **PASS** com `0` achados P0/P1. Só então apresentar o relatório final ao usuário.
