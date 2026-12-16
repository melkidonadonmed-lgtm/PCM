# Design Spec — Reforma Visual Híbrida (Contornos Ópticos, Sombras em Camadas, Glass & Enxugamento Editorial)

> **Data:** 2026-12-16 | **Projeto:** PresCMed (`PCM`) | **Status:** Aguardando aprovação do usuário antes do plano de implementação

---

## 1. Intenção e Diagnóstico (Porquê)

O levantamento técnico no código atual identificou 3 causas raiz diretas para o desconforto visual relatado nos temas Claro e Escuro:

1. **Contornos duros nos botões (Claro e Escuro):** `src/styles/visual-craft.css` define `--control-border` como traço sólido uniforme nos 4 lados (`oklch(0.605 0.018 248)` cinza-chumbo no Claro e `oklch(0.515 0.006 268)` cinza-claro no Escuro) aplicado diretamente em `.tactile-btn-secondary`, `.btn-tactile-icon`, `.chip-neutral`, `.nav-segmented-pill-active` e sobrescrito por `border-[var(--border-control)]` em componentes como `Header.tsx`. No Dark Mode, o contorno claro nos 4 lados transforma cada botão em uma caixa chamativa, em vez de atuar como um efeito óptico de luz superior.
2. **Ausência de elevação / drop-shadow em camadas:**
   - No **Claro**, `--surface-canvas` (`L 0.962`) é muito próximo de `--surface-card` (`#FFFFFF`), e botões brancos sobre cards brancos usam sombra de apenas `6%–8%` com spread negativo que quase anula o blur — a separação depende quase inteiramente da borda cinza pesada.
   - No **Escuro**, os degraus entre superfícies são curtos (`canvas 0.155 → card 0.188 → lit 0.222`, `ΔL ≈ 0.033`), e existem 4 definições paralelas de sombra espalhadas entre `globals.css`, `dark-theme.css`, `satin-surface.css` e `tactile-components.css` sem progressão exponencial unificada.
3. **Poluição visual e excesso de legendas/texto repetido (especialmente no Dark Mode):** Cabeçalhos de módulo acumulam título + sub-legenda óbvia + badges de contagem já presentes nas abas + banners fixos; grids repetem o mesmo badge em todos os cards (`"A4 Editável"` nos 9 cards SUS) ou repetem botões primários sólidos em cada item (`"Abrir Escore"` em 114 cards de Escores CDSS). No Dark Mode, cada caixa extra multiplica bordas brilhantes e peso cognitivo.

---

## 2. Objetivos, Não-Objetivos e Anti-Objetivos

### Objetivos

- Implantar uma composição **Híbrida Clínica Multi-Material** coerente com `ui-satin`, `ui-glassmorphism`, `ui-oklch-gradients`, `ui-layout-architecture` e `ui-visual-tokens`:
  - **Corpo e formulários:** Satin limpo com degraus nítidos de luminosidade e sombras em 4 camadas sobrepostas.
  - **Fundo (Canvas):** Lavagem zenital/atmosférica OKLCH discreta (`--in-oklab`) dando profundidade sem comprometer leitura.
  - **Vidro translúcido (`ui-glassmorphism`):** Iced Glass calibrado restrito a topo (`#prescmed-header`), modais flutuantes (`.tactile-modal` / `.modal-content`), popovers/dropdowns (`.tactile-floating`, `.tactile-dropdown`) e **Nüwa** (`.surface-ai-acrylic`).
- Substituir o contorno sólido cinza nos botões por **contorno óptico direcional** (`border: 1px solid transparent` + `background` em dupla camada `padding-box` / `border-box`) + **drop-shadow em 3 camadas**:
  - **Claro:** contorno translúcido ultra-delicado (`~10%` topo → `~18%` base) + filete branco interno no topo + sombra projetada em 3 camadas que faz o botão branco saltar do card.
  - **Escuro:** contorno branco usado **exclusivamente como efeito de luz superior** (`white 22%` no topo → `6%` nas laterais → undercut escuro na base) + drop-shadow projetado em 3 camadas.
- Executar **Enxugamento Editorial Cirúrgico** (máx. 2 níveis textuais por card) nos 6 módulos principais (`Prescrição`, `Protocolos`, `Documentos/SUS`, `Escores CDSS`, `Hospitalar MOD-03`, `Pacientes`) e no `Header`.
- Atualizar `src/config/tokens.ts`, `DESIGN.md`, os testes de contrato visual e realizar **revisão visual ao vivo no navegador** (Claro e Escuro, desktop e mobile).

### Não-Objetivos

- Não alterar a folha física A4 (`FolhaA4.tsx`, `DocumentoClinico.tsx`, `.folha-a4`, `#printable-a4-sheet`, `.sus-grid`) — permanece incondicionalmente `#FFFFFF` com tinta `#0F172A` e fiel à exportação PDF (`html2canvas-pro`).
- Não alterar lógica clínica, fórmulas de dose, regras sanitárias (CFM 1.658/2002, 1.819/2007, 2.381/2024, Portaria 344/98, RDC 471/2021), rotas/atalhos (`Alt+1..8`, `Alt+N`) ou backend (`server/`).
- Não adicionar novas dependências de runtime (`motion`, etc.) nem alterar o formato retangular de botões (`10px`) e cards (`16px`).

### Anti-Objetivos (Falhas Inaceitáveis)

- Usar `light-dark()` no CSS (quebra captura do `html2canvas-pro`).
- Usar sombra preta chapada `oklch(0 0 0 / ...)` ou fundo `#000000` puro (OLED smearing).
- Manter borda sólida cinza/clara nos 4 lados em botões secundários, ícones ou chips fora de `prefers-contrast: more` / `forced-colors: active`.
- Remover ou esconder qualquer alerta clínico/sanitário real (alergias, peso pediátrico desatualizado, `"sem peso, sem dose"`, Portaria 344/98, RDC 471/2021, carimbo de 2ª via histórica).
- Vazar `ai-assistant` no precache do Service Worker (`dist/sw.js`) ou violar os tetos de arquivo (`src/**/*.{ts,tsx,css} <= 600` linhas; `src/styles/ai-acrylic.css <= 220` linhas).
- Deixar de fornecer fallback sólido automático para vidro em `@supports not (backdrop-filter)`, `prefers-reduced-transparency: reduce`, `:root[data-fx="reduced"]`, `prefers-contrast: more`, `forced-colors: active` e `@media print`.

---

## 3. Abordagens Consideradas (Decisão do `/grill-me`)

| Abordagem | Trade-offs | Decisão |
| :--- | :--- | :--- |
| **1. Híbrido Clínico Multi-Material** *(Satin no corpo + lavagem OKLCH sutil no fundo + Iced Glass em topo/modais/overlays/Nüwa + contornos ópticos direcionais + enxugamento editorial)* | Combina máxima legibilidade clínica em formulários/cards com sofisticação óptica em topo/modais e profundidade real por sombras em camadas. Exige atualizar guardas antigas de teste no Header e em tokens OKLCH. | **Selecionada pelo usuário** |
| **2. Acetinado Sculpted Puro** *(100% opaco no app, vidro só na Nüwa)* | Menor risco de contraste em overlays, porém não aproveita `ui-glassmorphism` nem traz leveza translúcida no topo e nos modais. | Descartada |
| **3. Atmosférico Translúcido** *(Painéis translúcidos no corpo + gradientes OKLCH fortes)* | Visual chamativo, porém prejudica legibilidade em plantão prolongado, tabelas densas e formulários com alta carga numérica. | Descartada |

---

## 4. Arquitetura Visual & Tokens Calibrados (Verificados `in_srgb=True` + WCAG 2.2)

### 4.1. Escada de Luminosidade em Camadas (Light & Dark)

Todos os valores foram validados via `ui-kit-check.mjs contrast` (100% dentro do gamut sRGB, texto em **WCAG 2.2 AAA >= 7.2:1** e borda de inputs **SC 1.4.11 >= 3.5:1**):

| Plano / Token | Tema Claro (`:root`) | Tema Escuro (`:root.dark`, `:root[data-mode="dark"]`) | Função Óptica |
| :--- | :--- | :--- | :--- |
| `--surface-recessed` (`Z--1`) | `oklch(0.962 0.006 248)` (`#eff3f6`) | `oklch(0.145 0.006 262)` (`#090a0d`) | Campos de escrita (`input`, `textarea`, `select`) |
| `--surface-canvas` (`Z-0`) | `oklch(0.938 0.008 248)` (`#e6ebf0`) | `oklch(0.165 0.006 262)` (`#0d0e11`) | Fundo base com lavagem zenital OKLCH sutil |
| `--surface-card` (`Z-1`) | `oklch(1.000 0.000 0)` (`#ffffff`) | `oklch(0.212 0.007 262)` (`#17191c`, `ΔL +0.047`) | Cartões clínicos e painéis principais |
| `--surface-card-lit` (`Z-2`) | `oklch(0.988 0.004 248)` | `oklch(0.262 0.008 262)` (`#222528`, `ΔL +0.050`) | Botões secundários elevados, abas ativas, hover |
| `--surface-modal` (`Z-3`) | `oklch(0.992 0.004 248 / 0.86)` *(fallback `#ffffff`)* | `oklch(0.235 0.008 262 / 0.84)` *(fallback `oklch(0.285 0.008 262)`)* | Modais, Command Palette, dropdowns e popovers (Iced Glass canônico) |
| `--surface-topbar-glass` (`Z-2`) | `oklch(0.992 0.004 248 / 0.86)` *(fallback `#ffffff`)* | `oklch(0.195 0.007 262 / 0.84)` *(fallback `oklch(0.212 0.007 262)`)* | Barra superior `#prescmed-header` (Iced Glass canônico) |
| `--ink-primary` | `oklch(0.195 0.024 252)` *(18.28:1)* | `oklch(0.955 0.004 265)` *(15.47:1)* | Títulos, doses, nomes de pacientes/fármacos |
| `--ink-secondary` | `oklch(0.325 0.020 252)` *(12.43:1)* | `oklch(0.845 0.005 265)` *(10.97:1)* | Corpo de texto, posologia, labels secundários |
| `--ink-muted` | `oklch(0.415 0.016 248)` *(7.20:1 no canvas)* | `oklch(0.765 0.006 265)` *(8.36:1 card / 7.32:1 lit)* | Metadados discretos e placeholders |
| `--border-control` *(inputs apenas)* | `oklch(0.560 0.018 248)` *(4.34–4.64:1)* | `oklch(0.545 0.008 262)` *(3.56–3.99:1)* | Borda funcional exclusiva de campos de escrita (`SC 1.4.11`) |

### 4.2. Fundo com Lavagem Atmosférica OKLCH (`body`)

- **Progressivo sem quebra em browsers antigos:** definir `--in-oklab: ;` (e `--in-oklch: ;` se usado em gradientes multi-matiz) promovidos em `@supports (background: linear-gradient(in oklab, white, black))`. Misturas com neutros/transparente sempre usam `in oklab` (evitando shift magenta em Chromium para croma baixo).
- **Light Mode:** lavagem zenital luminosa superior (`radial-gradient(ellipse 95% 52% at 50% -6% var(--in-oklab), oklch(1 0 0 / 0.78), transparent 68%)`) combinada com segundo gradiente periférico ultra-sutil (`radial-gradient(ellipse 65% 40% at 88% 4% var(--in-oklab), oklch(0.90 0.022 195 / 0.22), transparent 65%)`) sobre `--surface-canvas` (`L 0.938`).
- **Dark Mode:** lavagem atmosférica controlada no topo (`radial-gradient(ellipse 90% 48% at 50% -8% var(--in-oklab), oklch(0.275 0.024 248 / 0.34), transparent 66%)`) + contraponto sutil (`radial-gradient(ellipse 55% 36% at 86% 0% var(--in-oklab), oklch(0.265 0.028 192 / 0.16), transparent 64%)`) sobre `--surface-canvas` (`L 0.165`). Zero aura neon; apenas profundidade arquitetônica.

### 4.3. Sistema Unificado de Sombras em 5 Variáveis (`--light-angle-deg: 180`)

Unificar todas as elevações em `globals.css` (Light) e `dark-theme.css` (Dark), consumidas por `visual-craft.css`, `tactile-components.css`, `satin-controls.css` e `satin-surface.css`, eliminando sombras hardcoded divergentes:

- **Projeção:** `--light-angle-deg: 180` (`--light-dir-x: 0`, `--light-dir-y: 1` — luz zenital única).
- **Tintas de sombra OKLCH (`in_srgb=True`, zero `oklch(0 0 0 / ...)`):**
  - **Light:** `--shadow-ao: oklch(0.20 0.026 252 / 0.11)`, `--shadow-key: oklch(0.20 0.026 252 / 0.095)`, `--shadow-mid: oklch(0.20 0.026 252 / 0.075)`, `--shadow-penumbra: oklch(0.20 0.026 252 / 0.055)`, `--shadow-glow: transparent`.
  - **Dark:** `--shadow-ao: oklch(0.06 0.010 262 / 0.66)`, `--shadow-key: oklch(0.06 0.010 262 / 0.48)`, `--shadow-mid: oklch(0.06 0.010 262 / 0.34)`, `--shadow-penumbra: oklch(0.06 0.010 262 / 0.24)`, `--shadow-glow: oklch(0.84 0.014 262 / 0.07)`.
- **Escala de Elevação de Cards e Overlays (`--elevation-low` / `medium` / `high`):**
  - `--elevation-low` (`Z-1` cards em repouso): `inset 0 1px 0 var(--rim-lit)`, `0 0 18px -6px var(--shadow-glow)`, `0 1px 2px 0 var(--shadow-ao)`, `0 4px 10px -2px var(--shadow-key)`, `0 12px 24px -6px var(--shadow-mid)`.
  - `--elevation-medium` (`Z-2` hover, popovers, dropdowns): `inset 0 1px 0 var(--rim-lit)`, `0 0 24px -6px var(--shadow-glow)`, `0 2px 4px 0 var(--shadow-ao)`, `0 8px 18px -3px var(--shadow-key)`, `0 18px 34px -6px var(--shadow-mid)`, `0 26px 46px -10px var(--shadow-penumbra)`.
  - `--elevation-high` (`Z-3` modais, command palette, drawers): `inset 0 1px 0 var(--rim-lit)`, `0 0 30px -6px var(--shadow-glow)`, `0 3px 6px 0 var(--shadow-ao)`, `0 14px 28px -4px var(--shadow-key)`, `0 28px 52px -8px var(--shadow-mid)`, `0 42px 72px -14px var(--shadow-penumbra)`.
- **Cards (`border-box` óptico em vez de caixa uniforme):**
  - `.card-surface`, `.tactile-card`, `.tactile-flat`, `.ui-card-soft`, `.tactile-card-interactive` usam `border: 1px solid transparent` + camada `border-box` direcional (`--panel-rim-top` → `--panel-rim-edge` → `--panel-rim-bottom`) + `padding-box` satin com micro-grão sutil, dando contorno leve no Claro (`oklch(0.22 0.02 252 / 0.08 → 0.14)`) e filete superior refinado no Escuro (`oklch(1 0 0 / 0.13) → oklch(1 0 0 / 0.04) → oklch(0.06 0.008 262 / 0.35)`).

### 4.4. Contornos Ópticos Direcionais & Drop-Shadow dos Botões

Substituir a borda sólida cinza nos 4 lados em `.tactile-btn-secondary`, `.btn-tactile-secondary`, `.tactile-btn-danger`, `.btn-tactile-danger`, `.btn-tactile-icon`, `.chip-neutral` e `.nav-segmented-pill-active` por:

- **Estrutura base (Light & Dark):**
  - `border: 1px solid transparent;`
  - `background-clip: padding-box, border-box;` (sem `border-top-color` / `border-bottom-color` separados)
  - Camada `padding-box`: face acetinada com leve gradiente zenital `180deg var(--in-oklab)`.
  - Camada `border-box`: contorno óptico direcional em degradê `180deg var(--in-oklab)`:
    - **Light (botão branco elevado):** topo `oklch(0.24 0.020 252 / 0.07)` → meio `oklch(0.24 0.020 252 / 0.11)` → base `oklch(0.24 0.020 252 / 0.19)` (definição limpa de borda sem traço cinza chumbo pesado!).
    - **Dark (botão escuro com contorno branco como efeito de luz):** topo `oklch(1 0 0 / 0.24)` → meio `oklch(1 0 0 / 0.07)` → base `oklch(0.06 0.008 262 / 0.50)` (brilho rasante apenas na aresta superior, sumindo suavemente nas laterais e fechando em sombra na base!).
- **Drop-Shadow em 3 Camadas nos Botões (efeito elevado real):**
  - **Repouso (`--btn-shadow-rest`):**
    - Light: `inset 0 1px 0 oklch(1 0 0 / 0.98)`, `0 1px 2px 0 oklch(0.20 0.026 252 / 0.11)`, `0 3px 8px -2px oklch(0.20 0.026 252 / 0.10)`, `0 8px 16px -6px oklch(0.20 0.026 252 / 0.07)`.
    - Dark: `inset 0 1px 0 oklch(1 0 0 / 0.14)`, `inset 0 -1px 0 oklch(0.06 0.008 262 / 0.55)`, `0 1px 2px 0 oklch(0.06 0.010 262 / 0.65)`, `0 4px 10px -2px oklch(0.06 0.010 262 / 0.48)`, `0 10px 20px -6px oklch(0.06 0.010 262 / 0.34)`.
  - **Hover (`@media (hover: hover) and (pointer: fine)`):** micro-elevação `transform: translate3d(0, -1px, 0)` + reforço do brilho superior (`--btn-shadow-hover`, sem transicionar `box-shadow` para manter 60fps).
  - **Active (pressão física sem `inset` côncavo):** `transform: scale(0.985) translate3d(0, 1px, 0)` + `--btn-shadow-press` (`inset 0 1px 0 ...` + `0 1px 2px` curto).
- **Botões Primários e Clínicos (`.btn-tactile-primary`, `.btn-tactile-clinical`, `.pill-tactile-active`, `.pill-tactile-clinical`, `.pill-tactile-danger`):** aplicam a mesma linguagem de `border: 1px solid transparent` + `border-box` direcional + 3 camadas de sombra tingida, garantindo unidade total entre botões primários e secundários.
- **Limpeza de classes utilitárias que quebravam o contorno:** remover `border-[var(--border-control)]` aplicado diretamente sobre botões em `Header.tsx` (botão `Nüwa`, `CloudAuthButton`) e componentes correlatos, mantendo `--border-control` estritamente em inputs (`tactile-input`, `satin-recessed`) e nos estados de acessibilidade `@media (prefers-contrast: more)` e `@media (forced-colors: active)`.

### 4.5. Vidro Translúcido (`ui-glassmorphism`) em Topo, Modais e Overlays

- **Superfícies com Iced Glass (escopo explícito):**
  - `#prescmed-header` (via classe CSS semântica `.surface-glass-topbar`, sem utilitário Tailwind `backdrop-blur-md`)
  - Modais flutuantes (`.tactile-modal`, `.modal-content`) e `VaultSyncStatusPill` (removendo `bg-[var(--surface-card-lit)]` opaco redundante)
  - Popovers e dropdowns leves (`.tactile-dropdown`, `.tactile-floating`, `.editor-actions-popover`, `select.pcm-select::picker(select)` e listbox de autocomplete em `DailyQueuePanel.tsx`)
  - Painel **Nüwa** (`.surface-ai-acrylic` mantido em chunk CSS lazy isolado `src/styles/ai-acrylic.css <= 220` linhas, fora de `index.css` e de `dist/sw.js`)
- **Superfícies mantidas em Satin elevado opaco (respeitando `ui-glassmorphism` para leitura/formulários densos):**
  - Os 3 drawers clínicos laterais de leitura/cálculo extenso (`ProtocolDetailDrawer.tsx`, drawer da `PediatricCalculator` em `PrescriptionPreviewColumn.tsx` e `EditorModelsAndStylesDrawer.tsx`) permanecem em Satin sólido elevado (`--surface-card` + `--elevation-high` + contorno óptico), preservando `src/__tests__/prescriptionsAndProtocols.test.tsx`.
- **Acabamento Iced Glass Canônico (única especificação — WCAG AAA inclusive sobre `FolhaA4` `#FFFFFF`):**
  - **Light:** `--surface-modal: oklch(0.992 0.004 248 / 0.86)` e `--surface-topbar-glass: oklch(0.992 0.004 248 / 0.86)` (`fallback: #ffffff`) + `backdrop-filter: blur(22px) saturate(1.55)` + aro Fresnel `1px`/`1.5px` em `::before` com `mask-composite: exclude` (`oklch(1 0 0 / 0.92)` → `oklch(0.24 0.02 252 / 0.14)`) + `--elevation-high` (modais) / `--shadow-header-projected` (Header).
  - **Dark:** `--surface-modal: oklch(0.235 0.008 262 / 0.84)` (`fallback: oklch(0.285 0.008 262)`) e `--surface-topbar-glass: oklch(0.195 0.007 262 / 0.84)` (`fallback: oklch(0.212 0.007 262)`) + `backdrop-filter: blur(22px) saturate(1.55)` + aro Fresnel em `::before` (`mask-composite: exclude`, `oklch(1 0 0 / 0.22)` → `oklch(1 0 0 / 0.06)` → `oklch(0.06 0.008 262 / 0.42)`) + `--elevation-high`.
  - **Interiores dos Modais (`.tactile-modal.modal-content`):** retirar `.tactile-modal, .modal-content` do seletor de micro-grão `::before` em `satin-surface.css` (liberando `::before` para o aro Fresnel) e substituir fundos opacos de sub-barras internas (`bg-[var(--surface-card)]`, `bg-[var(--bg-app)]`, `bg-[var(--surface-canvas)]`) por transparente ou `--surface-modal-subbar` (`oklch(... / 0.48)`) nos modais afetados (`CommandPaletteModal`, `BackupModal`, `LogoGeneratorModal`, `PatientModal`, `LgpdSecurityModal`, `PrescriptionConfigModal`, `HospitalQuickAdmissionModal`, `HospitalMultimodalImportModal`), mantendo todos os inputs (`tactile-input`) rebaixados e opacos para nitidez máxima de digitação.
- **Degradação obrigatória (A11y & PDF):**
  - `@supports not ((mask-composite: exclude) or (-webkit-mask-composite: xor))` restaura `border: 1px solid var(--border-medium)` e oculta `::before`.
  - `@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))`, `@media (prefers-reduced-transparency: reduce)` e `:root[data-fx="reduced"]` convergem todas essas superfícies para cores sólidas opacas (`--surface-card` / `--surface-modal-solid`) com `backdrop-filter: none`.
  - `@media (prefers-contrast: more)` restaura `border: 1px solid var(--ink-primary)` e superfície opaca, ocultando `::before`.
  - `@media (forced-colors: active)` restaura `Canvas` / `CanvasText` / `ButtonBorder` / `Highlight`, oculta `::before` e zera sombras/blur.
  - `@media print` e exportação PDF (`renderSheetToPdf.ts` já força `data-mode="light"` + `data-fx="reduced"`) removem 100% de blur e sombras.

---

## 5. Especificação de Enxugamento Editorial (6 Módulos + Shell)

Regra transversal (`ui-layout-architecture`): **máximo de 2 níveis textuais por card de grid**, zero sub-legendas descritivas óbvias em cabeçalhos, zero badges repetidos em todos os itens de uma grade e no máximo **1 CTA sólido primário por dobra**. **100% dos alertas clínicos/sanitários permanecem intactos.**

| Módulo / Arquivo | O que remover / enxugar | O que permanece intacto (Invariantes) |
| :--- | :--- | :--- |
| **Shell (`Header.tsx`)** | Remover sub-legenda `"PEC • CFM • A4"` sob o wordmark; remover `border-[var(--border-control)]` manual no botão Nüwa e no chip `CloudAuthButton`; usar `.surface-glass-topbar` via CSS em `#prescmed-header`. | 3 Macro-Módulos estáveis (`>= 13px`, `gap-1.5/2`, `min-h-[44px]`), atalhos `Ctrl+K`, Nüwa, Nuvem, Cofre, LGPD, Tema, `<= 3` `<nav>` no shell. |
| **1. Prescrição** (`PrescriptionBuilder.tsx`, `PatientQuickCard.tsx`, `PrescriptionPreviewColumn.tsx`) | Remover sub-legenda `"Instrumento clínico • prévia simultânea em folha A4"` do cabeçalho desktop; encurtar `"Prévia da folha A4 — fiel à impressão"` para `"Prévia A4"`; remover borda `border-[var(--clinical)]` manual no botão `"Finalizar e salvar"` (deixar o contorno óptico do botão agir com ícone clínico). | Nome/peso lado a lado, alerta de alergia, banner de peso pediátrico desatualizado, aviso Portaria 344/98 e RDC 471/2021, segregação de regimes, `FolhaA4` 100% branca. |
| **2. Protocolos** (`PrescriptionsAndProtocolsView.tsx`, `ProtocolPathologyCard.tsx`) | Remover sub-legenda longa `"Condutas clínicas atualizadas (A–Z)..."` no cabeçalho; exibir contador `"X de 57"` apenas quando houver busca ou filtro ativo (evitando duplicar o badge `57` da aba); mover o aviso genérico de diretrizes (`notice-discreet` de 2 linhas) para uma nota discreta no **rodapé** da vista (liberando o topo acima da dobra). | Abas `Patologias & Protocolos` / `Urgência & Volêmia`, busca `/`, filtros, badges sanitários reais (`RDC 471`, `Controle Especial`, `Notif. B1`, `C4`), alergias, ajuste pediátrico por peso e checkboxes individuais. |
| **3. Documentos & SUS** (`ClinicalDocumentsHub.tsx`, `SusCatalogListView.tsx`) | Em `ClinicalDocumentsHub`, unificar identificação do paciente e título numa linha limpa sem badges redundantes de borda dupla; em `SusCatalogListView`, remover o sub-cabeçalho redundante `"Documentos & Requisições Oficiais do SUS"` + `"9 modelos A4 editáveis"` (o hub já tem a aba `Documentos SUS (9)`), mantendo a barra compacta de filtros + busca + `"Central A4 Vetorial"`; nos 9 cards SUS, remover o badge repetido `"A4 Editável"` em todos os cards, mantendo título + sigla discreta do sistema + `doc.description` (escopo clínico que distingue APAC Principal/Complementar e GAL Geral/TRM-TB) + `SIGTAP` discreto no rodapé com botão estendido acessível (`aria-label="Preencher ${doc.shortTitle}"`) e checkbox irmão independente. | 4 abas WAI-ARIA (`role="tablist"`), selos de dias/especialidade/exames, busca `#sus-catalog-search`, escopo + SIGTAP dos 9 formulários SUS vetoriais, seleção múltipla sem botões aninhados (`onda0VisualRegressions.test.tsx`). |
| **4. Escores CDSS** (`ScoreboardModuleView.tsx`, `ScoreCatalogTabSection.tsx`) | Remover badge `"114 Escores Monográficos"` e breadcrumbs redundantes no cabeçalho (contagem já visível no Header e nos filtros); em `ScoreCatalogTabSection`, trocar os botões `.btn-tactile-secondary` de filtro de blocos por `.chip-neutral` / `.pill-tactile-active` mais leves; nos 114 cards do grid, eliminar o botão sólido `.btn-tactile-primary` `"Abrir Escore"` repetido em cada card, substituindo por card interativo limpo (título/sigla + resumo conciso 1–2 linhas + rodapé sutil com categoria e seta discreta, mantendo estrela de favorito como botão irmão independente). | 114 escores, favoritos, busca, ponte de leito (`Voltar ao Leito`), `EPARADA`, `BIC`, `Rastreio INCA`, `tabular-nums`, peso pediátrico sem fallback `70 kg`. |
| **5. Hospitalar MOD-03** (`HospitalWardModuleView.tsx`, `HospitalWardCensusGrid.tsx`) | Remover badge `"MOD-03 Ativo"` e texto `"• X leito(s) no censo"` do cabeçalho (a aba `"Leitos (X)"` já informa o total); em `HospitalWardCensusGrid`, encurtar `"Hipótese Diagnóstica Principal (HD 1)"` para `"HD 1"` em texto discreto; omitir o chip neutro `"Alergias não registradas"` quando `bed.allergiesText` estiver vazio, manter NKDA explícito (`"Nega..."`) como metadado textual discreto sem caixa pesada (preservando a distinção YMYL entre "não avaliado" e "negado") e usar `parseBedAllergiesList` para detectar alergias reais mesmo em entradas mistas; remover sub-legenda redundante da faixa inferior `"+ Admitir Novo Paciente"`. | Alerta vermelho destacado de alergia documentada, visibilidade discreta de NKDA explícito, dias de internação (`D{N}`), contagem de medicações em uso, último escore, pendências, ações `Evoluir Leito` / `Exames` / `Dashboard` / `Alta` (`min-h-[44px]`). |
| **6. Pacientes** (`PatientsHubView.tsx`, `DailyQueuePanel.tsx`, `PatientDirectoryPanel.tsx`) | Remover sub-legenda longa `"Fila diária isolada por clínica e prontuário criptografável"` do cabeçalho (manter apenas nome da clínica ativa em linha compacta); em `PatientDirectoryPanel`, mover `"CPF"` / `"CNS"` para texto discreto de metadado na linha 2 em vez de caixas `<Badge>`, reservando `<Badge>` apenas para alertas clínicos (alergias, peso pediátrico desatualizado) e status de atendimento; remover `border-[var(--clinical)]` manual nos botões secundários. | Autocomplete de pacientes, carryover de plantão, isolamento por clínica (`isolated`), badges de alergia/peso pediátrico, histórico longitudinal e 2ª via histórica segura. |

---

## 6. Sincronização de Contratos, `DESIGN.md`, Testes e Verificação

1. **Contratos de Tokens e Documentação:**
   - Atualizar `src/config/tokens.ts` com os novos valores OKLCH calibrados (Light & Dark), mantendo compatibilidade de chaves existentes (`PRESCMED_TOKENS`).
   - Atualizar `DESIGN.md` (seções *Overview*, *Colors*, *Elevation & Depth*, *Components / Visual Craft*) e `AGENTS.md` (Seção 2 — evoluindo o escopo de vidro para o Híbrido Multi-Material com Iced Glass em Header/modais/popovers + `.surface-ai-acrylic` lazy isolado para Nüwa, mantendo corpo/drawers densos/FolhaA4 opacos), preservando `npm run design:lint` verde.
2. **Testes Automatizados:**
   - Atualizar assertions de contrato que fixavam literais OKLCH antigos (`0.962`, `0.155`, `0.188`, `0.222`) ou proibiam glass no `#prescmed-header` em `src/__tests__/designInterfaceMedicaMinimalista.test.tsx`, `src/__tests__/visualCraftAndTokensAudit.test.tsx` e `src/__tests__/nuwaAcrylicFase2.test.tsx`, garantindo que **nenhuma** guarda de segurança clínica ou acessibilidade seja enfraquecida (e mantendo `prescriptionsAndProtocols.test.tsx` e `onda0VisualRegressions.test.tsx` verdes).
   - Adicionar testes adversariais verificando: zero `oklch(0 0 0 /`, zero `light-dark(`, zero `!important`, presença de `border: 1px solid transparent` + `border-box` direcional nos botões secundários/ícones, detecção segura de alergia mista (`"Nega alergias alimentares, Ibuprofeno"`) no censo hospitalar, presença de fallbacks `prefers-reduced-transparency` / `prefers-contrast: more` / `forced-colors: active` / `data-fx="reduced"`, e preservação do teto `<= 600` linhas por arquivo e `ai-acrylic.css <= 220` linhas.
3. **Portões de Verificação (`verification-before-completion`):**
   - `npm run verify` (`check`, `lint`, `test`, `build`, `verify:dist`)
   - `npm run design:lint`
   - `ui-kit-check.mjs contrast` nos pares atualizados
   - **Revisão Visual no Browser (Claro & Escuro):** subir `npm run dev` e inspecionar visualmente via subagente `browser` as telas principais (Prescrição, Protocolos, Documentos/SUS, Escores, Hospitalar, Pacientes e um modal aberto) nos modos Claro e Escuro, verificando contornos dos botões, profundidade das sombras, translucidez do Header/modais, legibilidade e limpeza visual.

---

## 7. O que Fica a Critério do Implementador

- Ajustes finos de opacidade (`±0.02`) nas camadas de sombra ou no brilho `border-box` caso a revisão visual ao vivo no navegador aponte excesso ou falta de destaque em monitores reais.
- Organização interna de helpers CSS entre `src/styles/globals.css`, `src/styles/dark-theme.css`, `src/styles/tactile-components.css`, `src/styles/satin-controls.css`, `src/styles/visual-craft.css` e `src/styles/satin-surface.css`, desde que cada arquivo permaneça `<= 600` linhas e respeite a cascata `@layer` do Tailwind v4.
- Preservação exata de `aria-label`, `id`, `name` e `data-state` usados nos testes existentes ao enxugar elementos visuais.
