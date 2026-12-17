---
name: PresCMed Design System
version: "alpha"
description: "Contrato Arquitetural e Design System Canônico do PresCMed (PCM) — regido por design-md v8.0.0 (9 Eixos SSOT, Tokens em 3 Camadas OKLCH 60-30-10 + 90/8/2, Física Óptica Zenital, Macro/Microlayouts @container, 4 Variantes de Cards, Navegação em 3 Camadas e Adendos A–I) e design-interface-medica-minimalista v4.0.0."
colors:
  primary: "#243447"
  on-primary: "#FFFFFF"
  secondary: "#334155"
  on-secondary: "#FFFFFF"
  neutral: "#E6EBF0"
  on-neutral: "#0F172A"
  surface: "#FFFFFF"
  on-surface: "#0F172A"
  clinical: "#115E59"
  on-clinical: "#FFFFFF"
  obsidian: "#0D0E11"
  on-obsidian: "#F8FAFC"
  rose: "#9F1239"
  on-rose: "#FFFFFF"
typography:
  display:
    fontFamily: IBM Plex Sans
    fontSize: 2.25rem
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.02em
  h1:
    fontFamily: IBM Plex Sans
    fontSize: 1.5625rem
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: -0.02em
  h2:
    fontFamily: IBM Plex Sans
    fontSize: 1.5rem
    fontWeight: 600
    lineHeight: 1.3
  h3:
    fontFamily: IBM Plex Sans
    fontSize: 1.25rem
    fontWeight: 600
    lineHeight: 1.4
  body-lg:
    fontFamily: IBM Plex Sans
    fontSize: 1.125rem
    fontWeight: 400
    lineHeight: 1.5
  body-md:
    fontFamily: IBM Plex Sans
    fontSize: 1rem
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: IBM Plex Sans
    fontSize: 0.875rem
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: IBM Plex Sans
    fontSize: 0.75rem
    fontWeight: 500
    lineHeight: 1
    letterSpacing: 0.05em
  document-heading:
    fontFamily: Cormorant Garamond
    fontSize: 1.75rem
    fontWeight: 700
    lineHeight: 1.2
  document-body:
    fontFamily: Cormorant Garamond
    fontSize: 1.125rem
    fontWeight: 500
    lineHeight: 1.4
rounded:
  sm: 6px
  md: 10px
  lg: 16px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 64px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.md}"
    padding: 12px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    rounded: "{rounded.md}"
    padding: 12px
  button-clinical:
    backgroundColor: "{colors.clinical}"
    textColor: "{colors.on-clinical}"
    rounded: "{rounded.md}"
    padding: 12px
  button-danger:
    backgroundColor: "{colors.rose}"
    textColor: "{colors.on-rose}"
    rounded: "{rounded.md}"
    padding: 12px
  card-surface:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
    padding: 24px
  card-canvas:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.on-neutral}"
    rounded: "{rounded.lg}"
    padding: 24px
  card-dark:
    backgroundColor: "{colors.obsidian}"
    textColor: "{colors.on-obsidian}"
    rounded: "{rounded.lg}"
    padding: 24px
---

# Diretrizes e Arquitetura de Design System Frontend — PresCMed (`DESIGN.md` v8.0.0)

> **Escopo do Contrato:** Especificação normativa de engenharia de interface, tokens em 3 camadas (`OKLCH`), física óptica zenital, macro/microlayouts (`@container`), acessibilidade WCAG 2.2 AA/AAA, navegação semântica em 3 camadas, máquina de estados Real-State e adendos especializados (A–I) para o **PresCMed (`PCM`)**, em conformidade com `design-md v8.0.0`, `design-interface-medica-minimalista v4.0.0`, `shredded-shape` e `@google/design.md`.

---

## Overview

O **PresCMed (`PCM`)** é uma plataforma clínica assistencial de **precisão cirúrgica, ergonomia anti-TDAH e composição Híbrida Clínica Multi-Material sob luz zenital única (`--light-angle-deg: 180`)**, projetada para prescrição médica digital ambulatorial e hospitalar, cálculo pediátrico por peso (`mg/kg -> mL/gotas`), gestão de leitos (`MOD-03`), apoio à decisão clínica (`114 calculadoras CDSS` + `EPARADA` + `BIC` + `Rastreio INCA/MS`) e emissão de documentos CFM/SUS em folha A4 vetorial única.

### Diagnóstico de Propósito, Nível de Complexidade e Arquétipos Espaciais (`[AUDIT-DESIGN-01]`)

1. **Parâmetros Canônicos de Identidade**:
   - **`project_purpose`**: `medtech_clinico` — Sistema clínico crítico (YMYL) de prescrição médica, suporte avançado à decisão clínica (CDSS), evolução hospitalar multimodal e impressão A4 regulatória (Portaria SVS/MS 344/98, RDC Anvisa 471/2021, Res. CFM 1.658/2002, 1.819/2007 e 2.381/2024, e guias SUS APAC/LME/SISREG/GAL/SISCAN/TRM-TB).
   - **`complexity_tier`**: `tier_2_spa_feature_driven` (**Nível 2: SPA Modular Feature-Driven + PWA 100% Offline-First** em React 19.3 + TypeScript 7.0 + Vite 8.4 Rolldown + Tailwind CSS v4 + Dexie.js 4, pareada com BFF opcional Cloud Run `prescmed-api`).
   - **`spatial_archetype`**: Composição multi-arquétipo governada pela tarefa clínica ativa:
     - **Arquétipo 1 (`Workbench Split-View`) + Arquétipo 6 (`Folha Vetorial de Impressão A4`)**: Aplicado no Construtor de Receitas (`PrescriptionBuilder`), Central de Documentos (`ClinicalDocumentsHub`) e Guias SUS (`SusDocumentsFiller`), combinando painel de parâmetros à esquerda (`xl:col-span-7`) com a bancada A4 ao vivo à direita (`xl:col-span-5`, `xl:sticky xl:top-20`).
     - **Arquétipo 3 (`Command Center / Data Grid de Alta Densidade`) + Arquétipo 2 (`Bento Grid Assimétrico 12 Colunas`)**: Aplicado no Módulo Hospitalar (`MOD-03`, `Alt+7`) e no Scoreboard CDSS (`Alt+6`), com cabeçalhos `sticky`, métricas em `tabular-nums`, cruzamento Conduta × Evolução em 6 eixos e gavetas contextuais (*Slide-over Drawers*).
2. **Polaridade Luminosa Assistencial (`clinical-day` & `clinical-night` — Escada OKLCH Calibrada)**:
   - **Modo Diurno (`clinical-day`)**: Canvas mineral alabastro calibrado (`--surface-canvas: oklch(0.938 0.008 248)` / `#e6ebf0`) com lavagem zenital OKLCH sutil (`--in-oklab`), campos rebaixados (`--surface-recessed: oklch(0.962 0.006 248)` / `#eff3f6`), cartões em branco puro (`#FFFFFF` / `oklch(1.000 0.000 0)`) e superfície elevada (`--surface-card-lit: oklch(0.988 0.004 248)`), garantindo contraste WCAG 2.2 AAA (`>= 7.20:1`, `18.28:1` em texto primário) e borda de inputs SC 1.4.11 (`3.28–3.66:1`).
   - **Modo Plantão Noturno (`clinical-night` — Obsidiana Acetinada `ui-satin`)**: Escada monotônica neutra calibrada em `OKLCH` (`C = 0.006–0.008`, `H = 262`; `L = 0.145 -> 0.165 -> 0.212 -> 0.262 -> 0.285`, via `--surface-recessed` `#090a0d` < `--surface-canvas` `#0d0e11` < `--surface-card` `#17191c` [`ΔL +0.047`] < `--surface-card-lit` `#222528` [`ΔL +0.050`] < `--surface-modal-solid` `0.285`), eliminando pretos abissais (`#000000`) que causam *OLED smearing*, preservando contraste WCAG 2.2 AAA (`15.47:1` primário / `>= 7.32:1` muted) e SC 1.4.11 (`3.13–3.52:1` em inputs).
3. **Composição Híbrida Clínica Multi-Material & Imutabilidade da Folha Física A4**:
   - **Corpo, Formulários & Drawers Clínicos Densos (Satin Opaco):** Formulários, cartões clínicos e os 3 drawers laterais de leitura/cálculo extenso (`ProtocolDetailDrawer`, drawer da `PediatricCalculator` em `PrescriptionPreviewColumn` e `EditorModelsAndStylesDrawer`) permanecem 100% Satin opaco elevado (`--surface-card` + `--elevation-low/high` + contorno óptico `border-box`) para legibilidade máxima em plantão prolongado.
   - **Iced Glass Canônico (`src/styles/hybrid-glass.css <= 220` linhas):** Vidro translúcido calibrado (`--surface-topbar-glass` em `0.70` Light / `0.66` Dark; `--surface-modal` em `0.72` Light / `0.68` Dark; `backdrop-filter: blur(24px) saturate(1.75)` Light / `blur(24px) saturate(1.80) brightness(1.06)` Dark + aro Fresnel diagonal bipolar `::before` `calc(var(--light-angle, 180deg) - 45deg)` com `mask-composite: exclude`) estritamente restrito a: barra superior `#prescmed-header` (`.surface-glass-topbar`, zero utilitário Tailwind `backdrop-blur-md`), modais flutuantes (`.tactile-modal` / `.modal-content`) e popovers/dropdowns leves (`.tactile-dropdown`, `.tactile-floating`, `.editor-actions-popover`, `select.pcm-select::picker(select)`), com degradação automática para superfície opaca em `@supports not`, `prefers-reduced-transparency: reduce`, `:root[data-fx="reduced"]`, `prefers-contrast: more`, `forced-colors: active` e `@media print`.
   - **Nüwa (`Alt+N`) em Acrílico Lazy Isolado:** O painel da assistente clínica mantém `.surface-ai-acrylic` exclusivamente no chunk CSS lazy `src/styles/ai-acrylic.css` (`<= 220` linhas), fora de `src/index.css` e excluído do precache `dist/sw.js` (`verify:dist`).
   - **`Sidebar` & `MobileBottomNav` em Grafite Anodizado Acetinado (`.panel-navy`)**: Ancoram o perímetro de navegação em ambos os temas (`--sidebar-surface-bg: oklch(0.185 0.008 262)` Light / `oklch(0.172 0.005 268)` Dark), com seleção em tecla acetinada elevada sem entalhes laterais/superiores e micro-textura SVG `feTurbulence` isolada.
   - **Folha Física A4 (`#printable-a4-sheet`, `.folha-a4`, `.a4-editor-canvas`, `#pcm-print-root`, `.sus-grid`)**: Simula papel físico real (`210mm × 297mm` retrato / `297mm × 210mm` paisagem) e permanece **incondicionalmente branca (`#FFFFFF`) com tinta escura (`#0F172A`)** em qualquer tema.

### 1. Estrutura de Diretórios e Organização de Arquivos (*Feature-Driven + Colocation*)

Para garantir escalabilidade, isolamento de domínio clínico e zero acoplamento circular, o projeto adota **Arquitetura Orientada a Funcionalidades (*Feature-Driven Architecture*)** aliada à **Colocalização (*Colocation*)**:

```text
PCM/
├── public/                       # Ativos estáticos, ícones PWA e impressos oficiais SUS (formularios-sus/)
├── src/
│   ├── core/                     # FUNDAÇÃO MULTI-MÓDULO (MOD-01, MOD-02, MOD-03)
│   │   ├── domain/               # Entidades clínicas canônicas (clinicalEntities.ts)
│   │   └── storage/              # Persistência Dexie.js v5 IndexedDB (clinicalRepository.ts, patientEncounterStore.ts)
│   ├── components/               # BIBLIOTECA DE COMPONENTES & DOMÍNIOS VISUAIS (19 subpastas)
│   │   ├── ai/                   # Assistente Clínica Nüwa (Alt+N, superfície .surface-ai-acrylic)
│   │   ├── ui/                   # Primitivas atômicas (PageHeader, SegmentedControl, ChatComposerBox, ToggleSwitch, SurfaceCard, SoftCard, ActionButton, Badge, IconMedallion, AiToastSlot)
│   │   ├── bento/                # Faixa operacional compacta (ConsultationReadinessBar)
│   │   ├── layout/               # Casca espacial e modais (AppWorkspaceAndModals, AppGlobalModalsAndOverlays, NuwaOverlayAndToastHost)
│   │   ├── documento/            # Motor de folha A4 única (FolhaA4, DocumentoClinico, ReceitaViaShell, FormularioOficialSus)
│   │   ├── sus/                  # Grade vetorial 12 colunas SUS (SusInteractiveVectorSheet)
│   │   ├── hospital/             # Módulo Hospitalar MOD-03 (Alt+7: Leitos, Evolução, Ingestor IA, #hospital/ia Gemini)
│   │   ├── scores/               # Scoreboard CDSS (Alt+6: 114 escores, EPARADA, BIC, Rastreio INCA)
│   │   ├── editor/               # Editor rico Tiptap 3 A4 sob demanda
│   │   └── (backup, lgpd, logo, patients, prescription, print, protocols, settings, sidebar, vault)
│   ├── contexts/                 # ClinicalSessionContext + AiAssistantUiContext (State/Actions split)
│   ├── hooks/                    # Hooks de sessão, navegação, editor, leitos e IA
│   ├── config/                   # Contratos tipados de navegação e tokens (navigation.ts, tokens.ts)
│   ├── data/                     # Catálogos determinísticos (medicationDatabase, pediatricMeds, protocols/, scores/)
│   ├── services/                 # Backup portátil .pcm.enc.json/.pcm.json, Dexie v5, Cofre E2EE e sync opcional Firebase 13.4
│   ├── styles/                   # TOKENS EM 3 CAMADAS E REGRAS DE BASE (9 folhas + src/index.css, <= 600 linhas/arquivo)
│   │   ├── globals.css           # Camadas semânticas OKLCH, luz zenital 5 variáveis, clamp() e @container
│   │   ├── dark-theme.css        # Escada Obsidiana OKLCH (0.145 -> 0.285) e sombras Dark
│   │   ├── satin-surface.css     # Acabamento acetinado mineral e micro-textura isolada
│   │   ├── satin-controls.css    # Chips, pills e controles de barra com contorno óptico border-box
│   │   ├── tactile-components.css# Botões, inputs rebaixados SC 1.4.11 e superfícies táteis
│   │   ├── visual-craft.css      # Lavagem zenital do canvas, aros ópticos e hierarquia
│   │   ├── hybrid-glass.css      # Iced Glass canônico (topo, modais, popovers + fallbacks, <= 220 linhas)
│   │   ├── a4-and-editor.css     # Folha A4 física (#FFFFFF), Tiptap 3, selects e controles de impressão
│   │   └── ai-acrylic.css        # Superfície acrílica lazy isolada da Nüwa (<= 220 linhas, fora do SW)
│   ├── utils/                    # Motores matemáticos puros (doseCalculator, isSpecialControlOrAntibiotic)
│   └── __tests__/                # Suítes determinísticas Vitest (contagem viva em .context/context.md)
├── shared/                       # Contratos compartilhados SPA <-> BFF (shared/contracts/ai.ts)
├── server/                       # BFF opcional isolado Cloud Run (prescmed-api: Hono + @google/genai)
├── DESIGN.md                     # Contrato canônico do Design System (validado por npm run design:lint)
├── AGENTS.md                     # Diretrizes operacionais e invariantes clínicos
└── package.json
```

#### Convenção Equivalente para Evolução Fullstack (Next.js 15+ App Router) & Regras de Colocalização

1. **Regra de Proximidade (*Colocation*)**: Componentes (`.tsx`), estilos (`.module.css` ou camadas `@layer components`), testes (`.test.tsx`) e tipos (`.types.ts`) devem permanecer colocalizados por domínio.
2. **Isolamento de Rotas e Pastas Privadas (`_components`)**: Em arquiteturas App Router (`src/app/(dashboard)/`), componentes pesados exclusivos de uma rota residem em pastas privadas `_components/` para não expor rotas públicas acidentais, enquanto domínios de negócio ficam encapsulados em `src/features/<dominio>/{api,components,hooks,types}/`.

---

## Colors

O sistema cromático opera no espaço perceptual **`OKLCH` (`oklch(L C H)`)** em **3 Camadas Hierárquicas** (*1. Primitivos*, *2. Semânticos Reativos*, *3. Componentes*), harmonizando a **Regra 60-30-10** (proporção espacial de superfícies) com a **Regra Clínica 90 / 8 / 2** (`90%` superfícies neutras calmeantes, `8%` estrutura/bordas sutis e `2%` acento sólido restrito ao único CTA primário da vista) (`[AUDIT-DESIGN-02]`). Todos os pares foram validados em gamut sRGB (`in_srgb=True`) com contraste **WCAG 2.2 AAA (`>= 7.20:1`)** e borda de inputs **SC 1.4.11 (`>= 3.13:1`)**.

### 1. Escada OKLCH Calibrada Light & Dark (Composição Híbrida Multi-Material)

| Plano / Token | Tema Claro (`:root`) | Tema Escuro (`:root.dark`, `:root[data-mode="dark"]`) | Função Óptica |
| :--- | :--- | :--- | :--- |
| `--surface-recessed` (`Z--1`) | `oklch(0.962 0.006 248)` (`#eff3f6`) | `oklch(0.145 0.006 262)` (`#090a0d`) | Campos de escrita (`input`, `textarea`, `select`) |
| `--surface-canvas` (`Z-0`) | `oklch(0.938 0.008 248)` (`#e6ebf0`) | `oklch(0.165 0.006 262)` (`#0d0e11`) | Fundo base com lavagem zenital OKLCH sutil (`--in-oklab`) |
| `--surface-card` (`Z-1`) | `oklch(1.000 0.000 0)` (`#ffffff`) | `oklch(0.212 0.007 262)` (`#17191c`, `ΔL +0.047`) | Cartões clínicos, painéis e drawers densos (Satin opaco) |
| `--surface-card-lit` (`Z-2`) | `oklch(0.988 0.004 248)` | `oklch(0.262 0.008 262)` (`#222528`, `ΔL +0.050`) | Botões secundários elevados, abas ativas, hover |
| `--surface-modal` (`Z-3`) | `oklch(0.990 0.004 248 / 0.72)` *(fallback `#ffffff`)* | `oklch(0.185 0.008 262 / 0.68)` *(fallback `0.285`)* | Modais, Command Palette, dropdowns e popovers (Iced Glass) |
| `--surface-topbar-glass` (`Z-2`) | `oklch(0.990 0.004 248 / 0.70)` *(fallback `#ffffff`)* | `oklch(0.165 0.007 262 / 0.66)` *(fallback `0.212`)* | Barra superior `#prescmed-header` (Iced Glass canônico) |
| `--ink-primary` | `oklch(0.195 0.024 252)` *(18.28:1)* | `oklch(0.955 0.004 265)` *(15.47:1)* | Títulos, doses, nomes de pacientes/fármacos |
| `--ink-secondary` | `oklch(0.325 0.020 252)` *(12.43:1)* | `oklch(0.845 0.005 265)` *(10.97:1)* | Corpo de texto, posologia, labels secundários |
| `--ink-muted` | `oklch(0.415 0.016 248)` *(7.20:1 no canvas)* | `oklch(0.765 0.006 265)` *(8.36:1 card / 7.32:1 lit)* | Metadados discretos e legendas (placeholders usam `--text-placeholder`) |
| `--border-control` *(inputs)* | `oklch(0.618 0.014 248)` *(3.28–3.66:1)* | `oklch(0.515 0.008 262)` *(3.13–3.52:1)* | Borda funcional exclusiva de campos de escrita (`SC 1.4.11`) |

### 2. Tokens em 3 Camadas (`OKLCH`, `:root` / `:root.dark` Explícitos, `color-mix()` e Sintaxe de Cor Relativa `from`)

- **Primary (`#243447` / `oklch(0.300 0.036 248)`):** Mineral Slate Navy sólido e refinado (zero azul cobalto elétrico), reservado ao CTA primário de emissão/impressão e ao anel `:focus-visible`.
- **Secondary (`#334155` / `oklch(0.325 0.020 252)`):** Slate estrutural para ações secundárias, barras segmentadas e controles de apoio.
- **Clinical (`#115E59` / `oklch(0.415 0.072 186)`):** Mineral Sage Teal sóbrio (sem verde neon, contraste WCAG AAA `>= 7.4:1` com `#FFFFFF`) para confirmação de posologia, inclusão na receita e prontidão assistencial.
- **Neutral, Surface & Lavagem Atmosférica OKLCH (`body`):** Escada monotônica acetinada neutra utilizando seletores explícitos `:root` e `:root.dark, :root[data-mode="dark"], [data-theme="dark"]` (sem usar a função CSS `light-dark` para garantir fidelidade de captura no `html2canvas-pro`). O canvas (`body` e `.dark body`) aplica lavagem zenital/periférica dupla (`radial-gradient(... var(--in-oklab))`), sempre interpolando misturas com neutros/transparente em `in oklab` para evitar desvio magenta em croma baixo. Inputs usam cavidade rebaixada `--surface-input-recessed` (`--satin-recessed`) com borda exclusiva `--border-control` (`SC 1.4.11 >= 3.13:1`).
- **Rose (`#9F1239` / `oklch(0.445 0.175 18)` Light · `oklch(0.785 0.120 18)` Dark):** Carmim farmacêutico sólido **estritamente reservado** a alergias medicamentosas, doses acima do teto seguro, interações graves e exclusão destrutiva.

```css
/* ==========================================================================
   ARQUITETURA DE TOKENS EM 3 CAMADAS (OKLCH + :root/:root.dark + color-mix + RCS)
   Sem a função CSS light-dark para compatibilidade integral com html2canvas-pro
   ========================================================================== */
:root {
  color-scheme: light;

  /* --- CAMADA 1: TOKENS PRIMITIVOS (Paleta Mineral Refinada, Sem Cobalto/Neon) --- */
  --p-navy-700: oklch(0.300 0.036 248);
  --p-navy-800: oklch(0.245 0.032 248);
  --p-teal-600: oklch(0.415 0.072 186);
  --p-teal-700: oklch(0.365 0.062 186);
  --p-rose-700: oklch(0.445 0.175 18);
  --p-amber-700: oklch(0.490 0.115 60);

  --primitive-navy-700: var(--p-navy-700);
  --primitive-blue-500: oklch(0.390 0.042 248);
  --primitive-teal-600: var(--p-teal-600);
  --primitive-emerald-500: oklch(0.455 0.074 184);
  --primitive-amber-600: var(--p-amber-700);
  --primitive-rose-700: var(--p-rose-700);

  --primitive-neutral-50: oklch(0.962 0.006 248);
  --primitive-neutral-100: oklch(0.938 0.008 248);
  --primitive-neutral-800: oklch(0.295 0.020 248);
  --primitive-neutral-900: oklch(0.185 0.015 248);

  /* --- CAMADA 2: TOKENS SEMÂNTICOS (60-30-10 & WCAG 2.2 AAA >= 7.20:1) --- */
  --brand-primary: var(--p-navy-700);
  --brand-accent: var(--p-teal-600);
  --color-success: var(--p-teal-600);
  --color-warning: var(--p-amber-700);
  --color-danger: var(--p-rose-700);

  /* 60% Superfície Dominante (Nível 0 + Cavidade Rebaixada Z--1) */
  --surface-recessed: oklch(0.962 0.006 248);
  --surface-sunken: oklch(0.916 0.010 248);
  --surface-canvas: oklch(0.938 0.008 248);
  --bg-app: var(--surface-canvas);
  --bg-canvas: var(--surface-canvas);

  /* 30% Superfícies Secundárias (Nível 1, Nível 2 e Iced Glass Canônico Z-2/Z-3) */
  --surface-card: oklch(1.000 0.000 0);
  --surface-card-lit: oklch(0.988 0.004 248);
  --surface-topbar-glass: oklch(0.990 0.004 248 / 0.70);
  --surface-modal: oklch(0.990 0.004 248 / 0.72);
  --surface-modal-solid: oklch(1.000 0.000 0);
  --surface-modal-subbar: oklch(0.965 0.006 248 / 0.52);
  --bg-surface: var(--surface-card);
  --bg-surface-1: var(--surface-card);
  --bg-card: var(--surface-card);
  --bg-surface-2: var(--surface-card-lit);
  --surface-elevated: var(--surface-card-lit);
  --surface-glass: var(--surface-card);

  /* Tipografia e Tinta Semântica (WCAG 2.2 AAA: 18.28:1 primário / 12.43:1 secundário / 7.20:1 muted) */
  --ink-primary: oklch(0.195 0.024 252);
  --ink-secondary: oklch(0.325 0.020 252);
  --ink-muted: oklch(0.415 0.016 248);
  --ink-accent: oklch(0.300 0.036 248);
  --ink-clinical: oklch(0.395 0.068 186);
  --status-danger: oklch(0.445 0.175 18);
  --text-primary: var(--ink-primary);
  --text-secondary: var(--ink-secondary);
  --text-muted: var(--ink-muted);

  /* Bordas de Inputs (SC 1.4.11) e Divisores */
  --border-control: oklch(0.618 0.014 248);
  --hairline: color-mix(in oklab, var(--ink-primary) 10%, transparent);
  --border-subtle: var(--hairline);

  /* --- CAMADA 3: TOKENS DE COMPONENTE DERIVADOS --- */
  --btn-primary-bg: var(--p-navy-700);
  --btn-primary-hover: var(--p-navy-800);
  --btn-primary-active: oklch(0.215 0.030 248);
  --badge-bg: color-mix(in oklab, var(--ink-accent) 12%, transparent);
}

/* Reconfiguração explícita para Dark Mode (Escada Monotônica OKLCH Obsidiana Acetinada AAA) */
:root.dark,
.dark:is(.dark),
:root[data-mode="dark"],
[data-theme="dark"]:is([data-theme="dark"]) {
  color-scheme: dark;
  --p-navy-700: oklch(0.310 0.014 260);
  --p-navy-800: oklch(0.365 0.015 260);
  --p-teal-600: oklch(0.435 0.074 186);
  --p-rose-700: oklch(0.785 0.120 18);

  --surface-recessed: oklch(0.145 0.006 262);       /* Z--1: Cavidade rebaixada de inputs */
  --surface-sunken: var(--surface-recessed);
  --surface-canvas: oklch(0.165 0.006 262);         /* Z-0: Canvas Obsidiana (sem #000 puro) */
  --surface-card: oklch(0.212 0.007 262);           /* Z-1: Cartões acetinados (ΔL +0.047) */
  --surface-card-lit: oklch(0.262 0.008 262);       /* Z-2: Botões elevados / hover (ΔL +0.050) */
  --surface-topbar-glass: oklch(0.165 0.007 262 / 0.66);
  --surface-modal: oklch(0.185 0.008 262 / 0.68);   /* Z-3: Modais / popovers (Iced Glass) */
  --surface-modal-solid: oklch(0.285 0.008 262);    /* Fallback opaco de modais */
  --surface-modal-subbar: oklch(0.185 0.006 262 / 0.52);

  --ink-primary: oklch(0.955 0.004 265);            /* 15.47:1 */
  --ink-secondary: oklch(0.845 0.005 265);          /* 10.97:1 */
  --ink-muted: oklch(0.765 0.006 265);              /* 8.36:1 card / 7.32:1 lit */
  --ink-accent: oklch(0.935 0.005 265);
  --ink-clinical: oklch(0.945 0.005 265);
  --status-danger: oklch(0.785 0.120 18);

  --border-control: oklch(0.515 0.008 262);         /* 3.13–3.52:1 (inputs apenas) */
  --hairline: color-mix(in oklab, var(--ink-primary) 10%, transparent);
  --btn-primary-bg: var(--p-navy-700);
  --btn-primary-hover: var(--p-navy-800);
  --btn-primary-active: oklch(0.265 0.012 260);
}
```

- **Lavagem Atmosférica do Canvas (`body` e `.dark body`, `visual-craft.css`):**
  - *Light Mode:* dupla lavagem sutil com `var(--in-oklab)` — `radial-gradient(ellipse 95% 52% at 50% -6% var(--in-oklab), oklch(1 0 0 / 0.78), transparent 68%)` + `radial-gradient(ellipse 65% 40% at 88% 4% var(--in-oklab), oklch(0.90 0.022 195 / 0.22), transparent 65%)` sobre `--surface-canvas` (`L 0.938`).
  - *Dark Mode:* profundidade arquitetônica sem neon — `radial-gradient(ellipse 90% 48% at 50% -8% var(--in-oklab), oklch(0.275 0.024 248 / 0.34), transparent 66%)` + `radial-gradient(ellipse 55% 36% at 86% 0% var(--in-oklab), oklch(0.265 0.028 192 / 0.16), transparent 64%)` sobre `--surface-canvas` (`L 0.165`).

---

## Typography

A tipografia do PresCMed combina **3 famílias tipográficas especializadas**, **escala modular fluida (`clamp()`)**, **travas de nitidez anti-borrão GPU** e **alinhamento numérico tabular obrigatório** (`[AUDIT-DESIGN-03]`).

### 1. Motores Tipográficos e Escala Fluida (`clamp()`)

1. **IBM Plex Sans (`--font-sans` — UI & Clinical Narrative Engine)**:
   - Utilizada na casca da aplicação, modais, prontuário hospitalar e formulários (`line-height: 1.55`, medida confortável limitada a `max-inline-size: 60ch`–`65ch`).
   - **Escala Tipográfica Fluida (`1.2` Clinical Compact)**:
     - `--step--2` / `--text-xs`: `clamp(0.6875rem, 0.65rem + 0.15vw, 0.75rem)` (`11–12px`)
     - `--step--1` / `--text-sm`: `clamp(0.8125rem, 0.78rem + 0.16vw, 0.875rem)` (`13–14px`)
     - `--step-0` / `--text-base`: `clamp(0.9375rem, 0.90rem + 0.20vw, 1rem)` (`15–16px`)
     - `--step-1` / `--text-lg`: `clamp(1.125rem, 1.05rem + 0.35vw, 1.25rem)` (`18–20px`)
     - `--step-2` / `--text-xl`: `clamp(1.375rem, 1.20rem + 0.45vw, 1.5625rem)` (`22–25px`)
     - `--step-3` / `--text-2xl`: `clamp(1.625rem, 1.45rem + 0.75vw, 2rem)` (`26–32px`)
2. **JetBrains Mono / IBM Plex Mono (`--font-mono` — Precision Tabular Engine)**:
   - Obrigatória com `font-variant-numeric: tabular-nums` em todas as doses (`mg`, `mL`, `gotas`), pesos (`kg`), escores CDSS, vazões de bomba de infusão (`mL/h`, `mcg/kg/min`), códigos `CID-10`/`SIGTAP`, `CNS`/`CNES` e atalhos (`Alt+1..8`, `Ctrl+K`).
   - **Blindagem de Unidades (`.clinical-unit`)**: Unidades clínicas usam `white-space: nowrap; flex-shrink: 0` para jamais quebrar linha separadas do algarismo.
3. **Cormorant Garamond (`--font-serif-doc` — A4 Document Engine)**:
   - Exclusiva do interior editorial da folha A4 de receituários, atestados e encaminhamentos.

### 2. Nitidez Anti-Borrão GPU, `text-wrap` e Hierarquia Squint Test

- **Travas de Renderização de Subpixel e GPU**:

  ```css
  html, body {
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
    text-rendering: auto;
    font-optical-sizing: auto;
    font-synthesis: none;
  }

  h1, h2, h3, h4 {
    text-rendering: optimizeLegibility;
    text-wrap: balance;
    line-height: 1.18;
    letter-spacing: -0.02em;
    color: var(--text-primary);
  }

  p, li {
    line-height: 1.6;
    max-inline-size: 65ch;
    text-wrap: pretty;
    hyphens: auto;
    color: var(--text-secondary);
  }

  .tabular-data, .clinical-unit, table td, input[type="number"], .metricValue {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
  }
  ```

- **Proibição de `scale()` Fracionário em Textos**: É proibido animar containers de texto com `transform: scale(0.97)` ou valores fracionários em repouso/hover que borrem a rasterização de glifos na GPU; utilize `translateY(-1px)` / `translateY(0px)`.
- **Hierarquia em 3 Níveis (Squint Test)**:
  - *Nível 1 (Âncora Primária)*: Título da vista, dose calculada e o único CTA sólido.
  - *Nível 2 (Agrupamentos Operacionais)*: Títulos de cartão em **sentence case** (`font-weight: 600`), sem subtítulos redundantes.
  - *Nível 3 (Micro-rótulos e Badges)*: Caixa alta compacta (`0.6875rem–0.75rem`, `letter-spacing: 0.05em`) restrita a siglas regulatórias (`SUS / RENAME`, `1ª VIA FARMÁCIA`, `CRM`, `MOD-01..03`).

---

## Layout & Spacing

A arquitetura espacial separa rigorosamente **Macrolayouts** (casca da página) de **Microlayouts** (componentes autônomos regidos por `@container`), apoiada em **Box Model Lógico**, **prevenção de colapso de margem** e grade **Base-4 / Base-8 (`4px, 8px, 12px, 16px, 24px, 32px, 64px`)** (`[AUDIT-DESIGN-01]`, `[AUDIT-DESIGN-04]`).

### 1. Box Model Lógico, `100dvh` e Prevenção de Colapso de Margem (BFC)

- **Propriedades Lógicas Internacionais**: Prefira `inline-size`, `block-size`, `max-inline-size`, `padding-inline`, `padding-block`, `margin-inline`, `margin-block` e `inset-inline-start` em vez de propriedades físicas legadas.
- **Dynamic Viewport Height (`100dvh`)**: Toda casca de tela cheia e gaveta móvel utiliza `min-block-size: 100dvh` (ou `h-dvh`), adaptando-se às barras retráteis de navegadores mobile e ao modo instalado PWA (`@media (display-mode: standalone)`).
- **Anti-Colapso de Margem**: Contêineres de seção aplicam `display: flow-root` (criando um *Block Formatting Context* limpo), espaçamento entre irmãos é governado por `gap` no elemento pai Flex/Grid (`w-full max-w-7xl mx-auto flex flex-col gap-4 sm:gap-5`) e blocos editoriais usam o seletor coruja (`.prose > * + * { margin-block-start: var(--flow-space, 1.25em); }`).
- **Tokens Semânticos de Espaçamento de Box (`.card-surface` / `.tactile-card`)**:
  - `--card-padding: clamp(1rem, 1.5vw, 1.25rem)` (`p-4 sm:p-5`, unificando todas as abas ao ritmo da página inicial `PrescriptionBuilder`).
  - `--grid-gutter: clamp(1rem, 1.5vw, 1.25rem)` (`gap-4 xl:gap-5`).
  - `--form-gap: 0.75rem` (`gap-3`).

### 2. Macrolayouts (`CSS Grid` + `@media`) vs. Microlayouts Autônomos (`@container`)

- **Macrolayouts**: Coordenam a casca global (`Header` `64px`, `Sidebar` `256px`/`64px`, área principal `max-w-[1600px]` e `MobileBottomNav` abaixo de `1024px`).
- **Microlayouts Autônomos (`@container`)**: Cartões clínicos, blocos do Scoreboard CDSS, cards de leitos hospitalares e a gaveta pediátrica declaram `container-type: inline-size` e adaptam sua grade interna pela própria largura útil (`cqw`), sem depender da viewport:

```css
.cardContainer {
  container-type: inline-size;
  container-name: cardComponent;
  background-color: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: 14px;
  padding: clamp(1rem, 3cqw, 1.5rem);
  box-shadow: var(--elevation-low);
}

.metricsGrid {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

@container cardComponent (min-width: 320px) {
  .metricsGrid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
  }
}
```

### 3. Os 6 Arquétipos Espaciais Canônicos da SSOT

| Arquétipo Espacial | Domínio / Aplicação no PresCMed (`PCM`) | Composição Macro (`@media`) e Micro (`@container`) |
| :--- | :--- | :--- |
| **1. Workbench Split-View** | `PrescriptionBuilder`, `ClinicalDocumentsHub`, `SusDocumentsFiller`. | Coluna esquerda de edição (`xl:col-span-7`) + bancada A4 sticky à direita (`xl:col-span-5`) + gaveta `@container`. |
| **2. Bento Grid Assimétrico (12 col)** | `ConsultationReadinessBar`, painéis de resumo de leito e sinais vitais. | CSS Grid 12 colunas (`col-span-4`, `col-span-8`, `gap: var(--space-6)`) + `grid-template-rows: subgrid`. |
| **3. Command Center / Data Grid** | `HospitalWardModuleView` (`MOD-03`, `Alt+7`) e `ScoreboardModuleView` (`Alt+6`). | Cabeçalhos `sticky`, linhas `nowrap` em `tabular-nums`, barra `Cluster` de filtros e *Slide-over Drawer*. |
| **4. Canvas Editorial & Leitura** | `DocumentEditorView` (Tiptap A4), notas científicas e relatórios SOAP/SBAR. | Coluna central `max-inline-size: 65ch`, `.prose > * + *`, *Table of Contents* local e Breadcrumbs. |
| **5. HUD Espacial com Dock Flutuante** | Visualizadores, popovers do Editor (`.editor-actions-popover`), Command Palette e alertas `EPARADA`. | Overlays Iced Glass `--surface-modal` (`backdrop-filter: blur(24px) saturate(1.75)` + aro Fresnel diagonal bipolar) + `--elevation-high`. |
| **6. Folha Vetorial de Impressão A4** | `FolhaA4.tsx`, `ReceitaDuasVias.tsx`, `SusInteractiveVectorSheet.tsx`. | Folha `210mm × 297mm` (`794×1123px`) em **100% CSS Grid vetorial e SVG** (zero bitmaps Base64 pesados). |

---

## Elevation & Depth

A profundidade visual rejeita sombras lavadas de camada única e sombras pretas chapadas, aplicando **Sistema Unificado de Sombras em 5 Variáveis sob Luz Zenital Única (`--light-angle-deg: 180`, `--light-dir-x: 0`, `--light-dir-y: 1`)**, **contornos ópticos direcionais `border-box`**, **drop-shadow em 3 camadas nos botões** e **`isolation: isolate`** (`[AUDIT-DESIGN-03]`).

### 1. Os 3 Tipos de Sombra e `isolation: isolate`

1. **`box-shadow` Multi-Camadas (5 Variáveis Unificadas)**: Composta por **Catch-Light especular superior** (`inset 0 1px 0 var(--rim-lit)`), **Halo sutil noturno** (`--shadow-glow`), **Oclusão ambiental de contato** (`--shadow-ao`), **Sombra principal** (`--shadow-key`), **Sombra intermediária** (`--shadow-mid`) e **Penumbra difusa** (`--shadow-penumbra`), eliminando sombras hardcoded divergentes entre folhas de estilo.
2. **`text-shadow`**: Aplicada sutilmente em títulos sobre superfícies de gradiente ou painéis Deep Navy (`.heroTitleOverGradient { text-shadow: 0px 2px 8px oklch(0.05 0.02 260 / 0.8); }`).
3. **`filter: drop-shadow()`**: Utilizada em ícones vetoriais e brasões SVG transparentes onde `box-shadow` recortaria a caixa retangular.
4. **Isolamento de Empilhamento (`isolation: isolate`)**: Aplicado em cartões interativos, modais Iced Glass e na bancada A4 para confinar `z-index`, máscaras Fresnel `::before` e *blend modes* sem vazar para o canvas.

### 2. Sistema Unificado em 5 Variáveis (`--elevation-low/medium/high`) e Recesso Côncavo (`--shadow-inset`)

```css
:root {
  /* Vetor de Luz Zenital Único */
  --light-angle-deg: 180;
  --light-dir-x: 0;
  --light-dir-y: 1;

  /* 5 Variáveis de Tinta de Sombra OKLCH (in_srgb=True, zero preto chapado) */
  --rim-lit: oklch(1 0 0 / 0.94);
  --shadow-ao: oklch(0.20 0.026 252 / 0.11);
  --shadow-key: oklch(0.20 0.026 252 / 0.095);
  --shadow-mid: oklch(0.20 0.026 252 / 0.075);
  --shadow-penumbra: oklch(0.20 0.026 252 / 0.055);
  --shadow-glow: transparent;

  /* Z-1: Cartões clínicos em repouso */
  --shadow-elevation-1:
    inset 0 1px 0 var(--rim-lit),
    0 0 18px -6px var(--shadow-glow),
    0 1px 2px 0 var(--shadow-ao),
    0 4px 10px -2px var(--shadow-key),
    0 12px 24px -6px var(--shadow-mid);

  /* Z-2: Hover, popovers e dropdowns */
  --shadow-elevation-2:
    inset 0 1px 0 var(--rim-lit),
    0 0 24px -6px var(--shadow-glow),
    0 2px 4px 0 var(--shadow-ao),
    0 8px 18px -3px var(--shadow-key),
    0 18px 34px -6px var(--shadow-mid),
    0 26px 46px -10px var(--shadow-penumbra);

  /* Z-3: Modais, Command Palette (Ctrl+K), Drawers e Folha A4 flutuante */
  --shadow-elevation-3:
    inset 0 1px 0 var(--rim-lit),
    0 0 30px -6px var(--shadow-glow),
    0 3px 6px 0 var(--shadow-ao),
    0 14px 28px -4px var(--shadow-key),
    0 28px 52px -8px var(--shadow-mid),
    0 42px 72px -14px var(--shadow-penumbra);

  /* Recesso sutil sem cavidade côncava excessiva */
  --shadow-inset-sunken: 0 1px 2px var(--shadow-penumbra);
  --shadow-inset: var(--shadow-inset-sunken);

  --elevation-low: var(--shadow-elevation-1);
  --elevation-medium: var(--shadow-elevation-2);
  --elevation-high: var(--shadow-elevation-3);
  --sunken-recess: var(--shadow-inset-sunken);
}

:root.dark,
:root[data-mode="dark"] {
  --rim-lit: oklch(1 0 0 / 0.13);
  --shadow-ao: oklch(0.085 0.010 262 / 0.66);
  --shadow-key: oklch(0.085 0.010 262 / 0.48);
  --shadow-mid: oklch(0.085 0.010 262 / 0.34);
  --shadow-penumbra: oklch(0.085 0.010 262 / 0.24);
  --shadow-glow: oklch(0.86 0.022 252 / 0.14);
  --floating-backlight-rim: oklch(0.90 0.026 242 / 0.18);
  --floating-backlight-aura: oklch(0.68 0.058 232 / 0.22);
  --text-placeholder: oklch(0.495 0.006 262);
}
```

### 3. Drop-Shadow em 3 Camadas nos Botões (Sem Transição de `box-shadow`)

- **Repouso (`--btn-shadow-rest`):**
  - *Light:* `inset 0 1px 0 oklch(1 0 0 / 0.98)`, `0 1px 2px 0 oklch(0.20 0.026 252 / 0.11)`, `0 3px 8px -2px oklch(0.20 0.026 252 / 0.10)`, `0 8px 16px -6px oklch(0.20 0.026 252 / 0.07)`.
  - *Dark:* `inset 0 1px 0 oklch(1 0 0 / 0.14)`, `inset 0 -1px 0 oklch(0.085 0.008 262 / 0.55)`, `0 1px 2px 0 oklch(0.085 0.010 262 / 0.65)`, `0 4px 10px -2px oklch(0.085 0.010 262 / 0.48)`, `0 10px 20px -6px oklch(0.085 0.010 262 / 0.34)`.
- **Hover (`@media (hover: hover) and (pointer: fine)`):** `transform: translate3d(0, -1px, 0)` + `--btn-shadow-hover` (proibido transicionar `box-shadow` para manter orçamento `60fps`).
- **Active (pressão física):** `transform: scale(0.985) translate3d(0, 1px, 0)` + `--btn-shadow-press`.

---

## Shapes

A geometria de bordas obedece à **Harmonia de Raios Concêntricos** para eliminar calombos ópticos entre contêineres externos e elementos filhos:

$$R_{\text{interno}} = \max(0, R_{\text{externo}} - P_{\text{padding}})$$

- **Cartões e Painéis Clínicos (`16px` – `20px` / `rounded.lg`)**: Contenção principal com borda hairline de `1px` (`--border-subtle`). Quando o padding interno é `6px`–`8px`, o item filho recebe `border-radius: calc(var(--radius-outer) - var(--padding-card))` (`8px`–`12px`).
- **Trilhos Segmentados, Botões e Inputs (`8px` – `14px` / `rounded.sm` e `rounded.md`)**: Geometria de alta precisão para controles operacionais.
- **Badges, Pílulas de Status e Contadores (`9999px` / `rounded.full`)**: Formato pílula para indicadores de via sanitária (`1ª VIA FARMÁCIA`), escores e contadores tabulares.

---

## Components

Todos os componentes interativos seguem **Engenharia Real-State (Máquina de Estados Finitos Executável)**, **4 Variantes Canônicas de Cards**, **Navegação em 3 Camadas** e **Acessibilidade Tátil e de Teclado** (`[AUDIT-DESIGN-04]`).

### 1. As 4 Variantes Canônicas de Cards (`SurfaceCard.tsx`)

1. **`Elevated` (`data-variant="elevated"`)**: Superfície Satin opaca `--surface-card`, contorno óptico direcional `border: 1px solid transparent` + `border-box` (`--panel-rim-*`) e sombra `--elevation-low` com Catch-Light zenital; usado em cartões primários de prescrição e evolução.
2. **`Outlined` (`data-variant="outlined"`)**: Fundo transparente ou `--surface-card`, borda estrutural `1px solid var(--border-medium)` e sombra zero; usado em agrupamentos secundários e tabelas clínicas.
3. **`Filled / Subtle` (`data-variant="filled"`)**: Superfície suave `--surface-inset` / `--surface-sunken` com `--shadow-inset` sutil; usado em poços de métricas e áreas de resumo.
4. **`Interactive` (`data-variant="interactive"`)**: Eleva-se no `:hover` (`transform: translateY(-1px); box-shadow: var(--elevation-medium)`) e responde no `:active` (`transform: translateY(0px)`) com curva física `--ease-out-natural: cubic-bezier(0.22, 1, 0.36, 1)`, anel `:focus-visible` e `isolation: isolate`.

### 2. Arquitetura de Navegação Semântica em 3 Camadas

1. **Camada 1 — Navegação Global (Perímetro da Aplicação)**:
   - `Header.tsx` (`h-16` / `64px`): Gatilho da Sidebar (`lg+`), botão Início, **Segmented Workspace Track** estável (3 Macro-Contextos: `Ambulatorial & SUS`, `Escores CDSS`, `Hospitalar`) e **Command & Context Cluster** (`Ctrl+K`, Nüwa `Alt+N`, Cofre E2EE condicional, Nuvem, LGPD, Tema).
   - `Sidebar.tsx` (Deep Navy `.panel-navy`, `256px` expandida / `64px` recolhida, com os 8 módulos `Alt+1..8`, `SidebarDailyQueuePopover` e `SidebarCloudAuthCard` para acesso mobile) e `MobileBottomNav.tsx` (5 destinos abaixo de `1024px`, gatilho único `Mais`).
2. **Camada 2 — Navegação Local / In-Page (Trilhos de Domínio)**:
   - Trilhos segmentados planos sem borda (`.nav-segmented-tray` / `.nav-segmented-track` + `.nav-segmented-pill-active`, via `<SegmentedControl />`) com `role="tablist"` e `role="tab"` (`aria-selected`, `aria-controls`, roving `tabIndex`) na Central de Documentos (`Atestado`, `Encaminhamento`, `Exames`, `Guias SUS`), nos 9 blocos de especialidade do `ScoreboardModuleView` e nas sub-abas do paciente internado (`MOD-03`).
3. **Camada 3 — Navegação Estrutural e Breadcrumbs Silenciosos**:
   - Estruturada com `<nav aria-label="Caminho de navegação">` e lista ordenada `<ol role="list" class="breadcrumbsList">`, injetando separadores `/` via CSS (`::before`) para não poluir leitores de tela e marcando a página ativa com `aria-current="page"`:

   ```html
   <nav aria-label="Caminho de navegação">
     <ol role="list" class="breadcrumbsList">
       <li><a href="#mod-03">Hospitalar (MOD-03)</a></li>
       <li><a href="#enfermaria">Enfermaria Clínica</a></li>
       <li><a href="#leito-110-15" aria-current="page">Leito 110-15</a></li>
     </ol>
   </nav>
   ```

   ```css
   .breadcrumbsList {
     display: flex;
     list-style: none;
     gap: 0.5rem;
     font-size: 0.8125rem;
   }
   .breadcrumbsList li + li::before {
     content: "/";
     margin-inline-end: 0.5rem;
     color: var(--text-muted);
   }
   .breadcrumbsList a[aria-current="page"] {
     color: var(--brand-primary);
     font-weight: 600;
   }
   ```

### 3. Engenharia de Interatividade, Acessibilidade e Entrada

- **Ordem de Origem (DOM) = Ordem Visual**: O foco do teclado (`Tab`) segue estritamente a árvore HTML. É proibido usar `order`, `flex-direction: row-reverse` ou posicionamento absoluto que desconecte a sequência visual da ordem de tabulação.
- **Regra LVHA e `:focus-visible`**: Links respeitam `:link -> :visited -> :hover -> :active`. Nunca remova `outline` sem fornecer `:focus-visible` (`outline: 2px solid var(--brand-primary); outline-offset: 2px`).
- **Lei de Fitts e Apontadores Físicos (`pointer: fine` vs. `any-pointer: coarse`)**:
  - `@media (pointer: fine)`: Densidade otimizada para mouse e atalhos de teclado.
  - `@media (pointer: coarse)`, `@media (any-pointer: coarse)`: Alvos interativos expandidos para área mínima de **48 × 48 px** (`min-block-size: 44px` a `48px`; `min-inline-size: 44px` a `48px`) com espaçamento mínimo de `8px`.
- **Acessibilidade Vestibular (`prefers-reduced-motion`)**:
  - `@media (prefers-reduced-motion: reduce)` desativa ou atenua transições e animações espaciais.
- **Máquina de Estados Finitos Real-State (`UIState`)**:
  - Todo componente declara estados reais (`'idle' | 'loading' | 'success' | 'empty' | 'error'`) refletidos em atributos executáveis (`data-state`, `data-theme`, `data-variant`, `aria-busy`, `aria-pressed`, `aria-selected`, `role="status"`, `role="alert"`).
- **Invariantes Clínicos de Componente**:
  - **Isolamento de Acento**: Apenas **1 botão sólido primário** por seção (`button-primary` `#243447` ou `button-clinical` `#115E59`).
  - **Placeholders Padronizados (`Ex.:`)**: Todo input inicia seu placeholder com `"Ex.:"`.
  - **Sem Peso, Sem Dose**: Calculadora pediátrica e protocolos bloqueiam doses enquanto `weightKg <= 0`.

### 4. Diretrizes de Hooks de Tema (`useTheme`) e Interpolação `color-mix()`

- **Sincronização de Tema sem FOUC**: O estado `darkMode` sincroniza a classe `.dark`, `data-theme="satin"` e `data-mode="light|dark"` em `document.documentElement` e persiste em `localStorage` (`prescmed_theme`). Na exportação PDF (`renderSheetToPdf.ts`), `onclone` força `data-mode="light"` e `data-fx="reduced"`.
- **Micro-textura Acetinada (`feTurbulence`)**: Aplicada em tile `128x128` via `satin-surface.css` e `visual-craft.css` (opacidade `0.020` Light / `0.032` Dark), estritamente isolada fora da Folha A4 e desativada em `@media print`, `data-fx="reduced"`, `prefers-reduced-transparency: reduce` e `forced-colors: active`.
- **Badges Semânticos com `color-mix(in oklab)`**:

  ```css
  .badgeInfo {
    background-color: color-mix(in oklab, var(--brand-primary) 15%, transparent);
    color: var(--brand-primary);
    border: 1px solid color-mix(in oklab, var(--brand-primary) 30%, transparent);
    padding: 0.2rem 0.5rem;
    border-radius: 6px;
    font-size: 0.75rem;
    font-weight: 600;
  }
  ```

### 5. Camada Visual Craft & Composição Híbrida Multi-Material (`visual-craft.css`, `hybrid-glass.css`)

1. **Interpolação Perceptual Progressiva (`--in-oklab`)**: Declarada vazia em `:root` (`--in-oklab: ;`) e promovida via `@supports (background: linear-gradient(in oklab, white, black)) { :root { --in-oklab: in oklab; } }` em `globals.css`. Todos os gradientes acetinados `180deg`, a lavagem zenital dupla do `body` e os contornos ópticos direcionais consomem `var(--in-oklab)` (toda mistura com neutros/transparente usa `in oklab`), preservando `linear-gradient(to right, ...)` nas máscaras horizontais de rolagem (`.fade-scroll-x`, `.fade-scroll-dual-x`).
2. **Contornos Ópticos Direcionais (`border-box`) em Cartões e Botões vs. Borda de Inputs SC 1.4.11**:
   - **Cartões e Painéis Satin (`--panel-rim-*`):** `.card-surface`, `.surface-card-minimal`, `.tactile-card`, `.tactile-flat`, `.ui-card-soft`, `.satin-silk`, `.satin-matte` e `.tactile-card-interactive` (`:not(.bg-transparent)`) aplicam `border: 1px solid transparent` + `background` multi-camada (`padding-box` acetinado com micro-grão + `border-box` direcional `--panel-rim-top -> --panel-rim-edge -> --panel-rim-bottom`), entregando definição limpa no Claro (`oklch(0.22 0.02 252 / 0.07 -> 0.13)`) e contorno contínuo anodizado no Escuro (`oklch(1 0 0 / 0.11 -> 0.065 -> 0.045)`), sem `border` Tailwind colidente nem `inset +1px` duplicado em `--shadow-card-surface`.
   - **Botões, Chips e Abas Ativas (`--grazing-rim*` + `--btn-rim-*` + `--btn-shadow-*`):** `.tactile-btn-secondary`, `.btn-tactile-secondary`, `.tactile-btn-danger`, `.btn-tactile-danger`, `.btn-tactile-icon`, `.chip-neutral`, `.nav-segmented-pill-active`, `.tactile-btn-primary`, `.btn-tactile-primary`, `.btn-tactile-clinical`, `.pill-tactile-*` e `.btn-tactile-toolbar[aria-pressed="true"]` substituem contornos sólidos cinzas por `border: 1px solid transparent` + `background-clip: padding-box, border-box` (`--btn-rim-grad` harmonizado, sem quebra brusca no Escuro), **filamento único de luz rasante afunilada (`::before`, `90deg`, `transparent -> var(--grazing-rim) -> transparent`, `inset-inline: min(14px, 22%)`)** que intensifica no hover e apaga ao pressionar/travar, somado a 3 camadas de sombra (`--btn-shadow-rest` com undercut `-1px` + `--shadow-glow` + AO + key), **sem** `inset +1px` duplicado, **sem** `border-top-color`/`border-bottom-color` soltos e **sem** transicionar `box-shadow`.
   - **Campos de Escrita & Acessibilidade (`--border-control`):** `--border-control` permanece exclusivo de campos de entrada (`.tactile-input`, `.satin-recessed`, `SC 1.4.11 >= 3.13:1`), enquanto `@media (prefers-contrast: more)` restaura `border: 1px solid var(--ink-primary)` (e oculta o filamento `::before`) e `@media (forced-colors: active)` restaura `ButtonBorder` / `Highlight` em todos os botões, chips e tabs ativos.
3. **Iced Glass Canônico (`src/styles/hybrid-glass.css <= 220` linhas) vs. Superfícies Satin Opacas**:
   - **Escopo estrito de Iced Glass & Retroiluminação Dark:** `#prescmed-header.surface-glass-topbar` (sem utilitário Tailwind `backdrop-blur-md`), modais flutuantes (`.tactile-modal`, `.modal-content` e `VaultSyncStatusPill`, com cabeçalhos/rodapés internos em transparente ou `--surface-modal-subbar` e `tactile-input` opacos), e popovers/dropdowns leves (`.tactile-dropdown`, `.tactile-floating`, `.editor-actions-popover`, `select.pcm-select::picker(select)`). Usa `--surface-topbar-glass` (`0.70` Light / `0.66` Dark) e `--surface-modal` (`0.72` Light / `0.68` Dark — WCAG AA+ inclusive sobre `FolhaA4` `#FFFFFF`), `backdrop-filter: blur(24px) saturate(1.75)` Light / `blur(24px) saturate(1.80) brightness(1.06)` Dark, aro Fresnel diagonal bipolar `::before` (`calc(var(--light-angle, 180deg) - 45deg)`, `1.5px`) com `mask-composite: exclude` / `-webkit-mask-composite: xor`, sem anel sólido `0 0 0 1px`, e no tema escuro aplica retroiluminação ambiente suave (`--floating-backlight-aura`, zerada em `data-fx="reduced"` / `prefers-contrast: more` / `forced-colors: active` / `@media print`).
   - **Nüwa (`Alt+N`) em Acrílico Leve Lazy Isolado + Composer Unificado:** `.surface-ai-acrylic` permanece isolada em `src/styles/ai-acrylic.css` (`<= 220` linhas, fora de `src/index.css` e de `dist/sw.js`), calibrada em acrílico translúcido real nos modos `drawer` e `docked` (`0.56` Light / `0.64` Dark com `L = 0.145`, `blur(26px) saturate(1.85)` Light / `blur(26px) saturate(1.90) brightness(1.08)` Dark, cabeçalho/rodapé translúcidos `0.12`, cards `.ai-a2ui-card` translúcidos dentro da Nüwa, popovers internos sem `backdrop-filter` aninhado, aro Fresnel diagonal bipolar e `--ink-primary: oklch(0.965 0.004 265)` / `--ink-muted: oklch(0.920 0.004 268)` Dark garantindo WCAG AA `>= 4.80:1` até sobre `FolhaA4` `#FFFFFF` e `>= 6.04:1` no Claro). Tanto a Nüwa quanto `#hospital/ia` compartilham o primitivo UI puro `ChatComposerBox` (`src/components/ui/ChatComposerBox.tsx`, zero imports de `ai/`), consolidando `+` (`Enviar arquivo` + switches ON/OFF de `Web`, `Thinking` e `PII`), chips ativos inline e `Ditar` + `Enviar` internos à caixa.
   - **Placeholders Fantasma, `<ToggleSwitch />` Proporcional & Estado *Latched*:** `--text-placeholder` desacoplado de `--ink-muted` (`oklch(0.610 0.010 248)` Light / `oklch(0.495 0.006 262)` Dark) para distinção imediata entre exemplo e texto preenchido; foco calibrado em ardósia clínica (`--accent-focus: oklch(0.420 0.055 248)` Light / `oklch(0.870 0.008 265)` Dark) sem anéis duplos (`outline + ring`); seletores `role="switch"` padronizados em `ToggleSwitch` (`src/components/ui/ToggleSwitch.tsx`: alvo tátil `44px` invisível com foco aderente ao trilho compacto `36×20px`, eliminando círculos `44×44` desproporcionais); e controles selecionados em `.chip-neutral[aria-pressed="true"]` / `.satin-latched` via `--surface-pressed` + `--shadow-latched` (`0` blur inset).
   - **Isolamento Satin Opaco:** corpo, formulários, `FolhaA4` (`#FFFFFF`) e os 3 drawers clínicos densos (`ProtocolDetailDrawer`, drawer da `PediatricCalculator` e `EditorModelsAndStylesDrawer`) permanecem 100% opacos (sem `backdrop-blur-`).
   - **Degradação obrigatória:** `@supports not ((mask-composite: exclude) or (-webkit-mask-composite: xor))`, `@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))`, `@media (prefers-reduced-transparency: reduce)`, `:root[data-fx="reduced"]`, `@media (prefers-contrast: more)`, `@media (forced-colors: active)` e `@media print` convergem automaticamente para superfícies sólidas (`--surface-card` / `--surface-modal-solid`) sem blur, máscara ou sombras.
4. **Enxugamento Editorial Clínico & 11 Tokens `--icon-*` / `Badge` (6 Tons OKLCH)**:
   - **Contenção Cognitiva (`ui-layout-architecture`):** máximo de **2 níveis textuais por card de grid**, zero sub-legendas descritivas óbvias em cabeçalhos de módulo, zero badges repetidos em todos os itens de uma grade, no máximo **1 CTA sólido primário por dobra**, e zero `<button>` aninhado em `<button>` (cards clicáveis em `SusCatalogListView` e `ScoreCatalogTabSection` usam gatilho estendido irmão do checkbox/estrela com `min-h-[44px]`). `100%` dos alertas clínicos/sanitários permanecem intactos, incluindo detecção de alergias mistas via `parseBedAllergiesList` e distinção YMYL entre NKDA explícito discreto e campo vazio em `HospitalWardCensusGrid`.
   - **Ícones & Badges:** 11 tokens `--icon-*` em Light/Dark, `.icon-medallion` (`32x32px`, `border-radius: 9px`, `<Icon size={18} />`) em 6 variantes e `Badge` (`src/components/ui/Badge.tsx`) em 6 tons `OKLCH` (`neutral`, `info`, `clinical`, `warning`, `danger`, `navy`).
5. **Ergonomia de Plantão nos 57 Protocolos Clínicos (`visual-craft.css`, `PrescriptionsAndProtocolsView.tsx`, `ProtocolPathologyCard.tsx`, `ProtocolCompactRow.tsx`)**:
   - **Virtualização Nativa & Transição Discreta**: `.protocol-card-cv` (`content-visibility: auto; contain-intrinsic-size: auto 380px;`), `.scroll-fade-x` (máscara horizontal responsiva abaixo de `1024px`) e `::view-transition-old/new(root)` (`160ms ease-out`, desativado em `prefers-reduced-motion: reduce`).
   - **Sinalização Sanitária & Simetria de Grade**: selo `<Badge>` automático (`ARV • C4 (SICLOM)`, `Lista C3`, `Lista C2`, `Notif. B1/A1..A3`, `Controle Especial • C1`, `RDC 471 (2 vias)`), checklist colapsável acima de 3 itens (`Ver +N opções terapêuticas`), alternância de densidade (`Cards` vs. `Lista A–Z`), contador condicional apenas com filtro/busca ativa, atalho `/` para busca rápida e nota discreta de responsabilidade médica posicionada no rodapé da vista.

---

## Do's and Don'ts

### Do's (Práticas Obrigatórias)

- **Do** estruturar tokens nas 3 camadas (`Primitivos OKLCH` -> `Semânticos :root / :root.dark + color-mix(in oklab) / RCS from` -> `Componente`) mantendo a regra `60-30-10` e a contenção de acento `90 / 8 / 2` (sem a função CSS `light-dark` para fidelidade do `html2canvas-pro`).
- **Do** restringir Iced Glass canônico (`hybrid-glass.css`) a `#prescmed-header` (`.surface-glass-topbar`), modais flutuantes (`.tactile-modal`/`.modal-content`) e popovers/dropdowns leves (`.tactile-dropdown`/`.tactile-floating`/`.editor-actions-popover`), manter `.surface-ai-acrylic` lazy isolada para a Nüwa (`ai-acrylic.css <= 220` linhas), preservar corpo/formulários/drawers densos em Satin opaco e reservar `.panel-navy` para `Sidebar` e `MobileBottomNav`.
- **Do** manter a folha A4 (`FolhaA4.tsx` e `.sus-grid`) estritamente em fundo `#FFFFFF` e tinta `#0F172A` nos dois temas.
- **Do** aplicar `font-variant-numeric: tabular-nums` e `.clinical-unit` (`white-space: nowrap`) em todas as doses, pesos, contadores, escores CDSS e atalhos.
- **Do** usar propriedades lógicas (`inline-size`, `padding-inline`, `margin-block`), `display: flow-root`, `100dvh`, `text-wrap: balance/pretty` e `font-synthesis: none`.
- **Do** garantir alvos de toque $\ge 44\times 44\text{px}$ (`48\times 48\text{px}$ em`any-pointer: coarse`), Ordem DOM = Ordem Visual, anel`:focus-visible` e suporte a `@media (prefers-reduced-motion: reduce)`.
- **Do** formatar doses em miligramas com vírgula decimal e zero separador de milhar (`"7,5 mg"`, `"1000 mg"`).

### Don'ts (Práticas Proibidas)

- **Don't** usar emojis decorativos em controles, alertas, cabeçalhos ou badges (`AUDIT-VIS-EMOJI`).
- **Don't** usar `#000000` puro em fundos de modo escuro ou sombras simples lavadas de camada única (`0 4px 12px rgba(0,0,0,0.4)`).
- **Don't** aplicar `transform: scale()` fracionário em textos ou usar `order` / `row-reverse` quebrando a sequência da tecla `Tab`.
- **Don't** embutir ativos Base64 pesados (`> 50 KB`) no código ou substituir grades `.sus-grid` vetoriais por imagens estáticas (`AUDIT-VIS-BLOAT`).
- **Don't** usar classes responsivas (`sm:`, `md:`) ou `dark:` no interior da `FolhaA4`.
- **Don't** incluir CID-10 em atestados sem `authorizedByPatient === true` (Res. CFM nº 2.381/2024, que revogou a 1.658/2002) ou inventar dados clínicos não preenchidos em guias SUS.

### Checklist de Qualidade de Design e Acessibilidade (10 Itens Verificáveis)

- [x] **1. Modelo de Caixa e BFC**: Reset `box-sizing: border-box`, propriedades lógicas (`inline-size`, `margin-inline`, `padding-block`), `display: flow-root` e `gap` no pai ativos.
- [x] **2. Tokens em 3 Camadas OKLCH**: Primitivos, Semânticos (`:root` / `:root.dark` explícitos, `color-mix(in oklab)`, RCS `from`) e Componente com Regra 60-30-10.
- [x] **3. Modo Escuro Progressivo**: Superfícies com luminosidade $L$ progressiva (`0.145 -> 0.165 -> 0.212 -> 0.262 -> 0.285`) e lavagem zenital sutil (`--in-oklab`) sem `#000000` puro.
- [x] **4. Arquitetura Macro/Micro**: Macrolayouts em CSS Grid (`100dvh`) e Microlayouts autônomos com `@container` (`container-type: inline-size` + `cqw`).
- [x] **5. Leitura e Nitidez GPU**: Extensão limitada a `60ch`–`65ch`, `text-wrap: balance/pretty`, `antialiased`, `font-synthesis: none` e `tabular-nums` (`.clinical-unit`).
- [x] **6. Acessibilidade de Foco**: Anel `:focus-visible` nítido e Regra LVHA sem remoção global de contorno.
- [x] **7. Ordem de Teclado**: Sequência do DOM coincide 100% com a ordem visual na tela sem saltos por `order`.
- [x] **8. Telas de Toque (Lei de Fitts)**: Alvos interativos com área $\ge 48 \times 48\text{ px}$ em `@media (any-pointer: coarse)`.
- [x] **9. Navegação em 3 Camadas**: Global, Local (`role="tablist"`) e Breadcrumbs semânticos (`<ol role="list">` + `aria-current="page"`) com separadores CSS `::before`.
- [x] **10. Sensibilidade Vestibular e Real-State**: Transições desativadas em `@media (prefers-reduced-motion: reduce)` e 100% dos controles com estados FSM reais (`data-state`).

---

## 8. Adendos por Escopo de Projeto (`design-md` v8.0.0 — A a I)

Diretrizes técnicas especializadas para os subdomínios atuais e expansões modulares do PresCMed:

### 8.1. Adendo A: Canvas Infinito, Geometria, Nós Reativos e Editores Visuais (`Canvas, Nodes, Geometry, Resize`)

Aplicável a mapas clínicos de evolução, fluxogramas de protocolos assistenciais, árvore de decisão CDSS e editores visuais:

- **Grelha de Fundo (`.canvasPattern`)**:

  ```css
  .canvasPattern {
    background-image: radial-gradient(var(--border-subtle) 1px, transparent 1px);
    background-size: 24px 24px;
  }
  ```

- **Redimensionamento Nativo de Nós (`.nodeResizable`)**:

  ```css
  .nodeResizable {
    resize: both;
    overflow: auto;
    min-width: 200px;
    min-height: 120px;
    max-width: 600px;
    max-height: 500px;
  }
  ```

- **Sinalização Reativa em Tempo Real (`.nodeFlashing`)**: Destaca atualizações de sinais vitais, exames ou nós de conduta sem re-renderizar a árvore inteira:

  ```css
  @keyframes flashYellow {
    0% {
      background-color: oklch(0.85 0.14 85);
      box-shadow: 0 0 20px oklch(0.85 0.14 85);
      transform: scale(1.12);
    }
    100% {
      background-color: var(--bg-card);
      box-shadow: var(--elevation-low);
      transform: scale(1);
    }
  }
  .nodeFlashing {
    animation: flashYellow 1.5s cubic-bezier(0.4, 0, 0.2, 1) forwards;
  }
  ```

- **Alta Escala (+1.000 nós)**: Ative `onlyRenderVisibleElements={true}`, processe layouts automáticos (Dagre/ELK) em **Web Workers** fora da *main thread* e encapsule nós em `React.memo`.

### 8.2. Adendo B: Transições Discretas (`allow-discrete` + `@starting-style`) e Scroll-Driven Animations

Aplicável a modais nativos (`PatientModal`, `DoctorProfileModal`, `CommandPaletteModal`) e revelação progressiva de cartões:

```css
.modalOverlay {
  display: none;
  opacity: 0;
  transform: scale(0.95);
  transition:
    display 0.25s allow-discrete,
    opacity 0.25s ease,
    transform 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}

.modalOverlay[open] {
  display: flex;
  opacity: 1;
  transform: scale(1);
  @starting-style {
    opacity: 0;
    transform: scale(0.95);
  }
}

@keyframes revealCard {
  from { opacity: 0; transform: translateY(40px) scale(0.95); }
  to   { opacity: 1; transform: translateY(0) scale(1); }
}

.scrollRevealCard {
  animation: revealCard linear both;
  animation-timeline: view();
  animation-range: entry 10% cover 30%;
}
```

### 8.3. Adendo C: Sombras Limpas, Dark Mode Glow, `text-shadow` e Variáveis Tipadas (`@property`)

```css
:root {
  --shadow-clean-card:
    0px 1px 2px oklch(0.15 0.02 250 / 0.05),
    0px 4px 8px oklch(0.15 0.02 250 / 0.04),
    0px 12px 24px -4px oklch(0.15 0.02 250 / 0.03);
}

.heroTitleOverGradient {
  color: oklch(0.98 0 0);
  text-shadow: 0px 2px 8px oklch(0.05 0.02 260 / 0.8);
}

.menuDropdownShadow {
  box-shadow:
    0px 10px 25px -5px oklch(0.02 0.01 260 / 0.7),
    0px 0px 1px 1px oklch(1.0 0 0 / 0.12);
}

@property --gradient-angle {
  syntax: '<angle>';
  initial-value: 0deg;
  inherits: false;
}

.animatedGradientCard {
  background-image: linear-gradient(
    var(--gradient-angle),
    oklch(0.55 0.11 248),
    oklch(0.58 0.10 186)
  );
  animation: rotateGrad 8s linear infinite;
}

@keyframes rotateGrad {
  to { --gradient-angle: 360deg; }
}
```

### 8.4. Adendo D: Grid Sliders com CSS Scroll Snap e `TabControl` Acessível

Aplicável a carrosséis de kits clínicos de plantão, filtros de categorias pediátricas e barras de abas com rolagem horizontal:

```css
.sliderGrid {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: clamp(260px, 40vw, 360px);
  gap: 1.25rem;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scroll-behavior: smooth;
  padding-block-end: 1rem;
  scrollbar-width: thin;
}

.sliderCard {
  scroll-snap-align: start;
}

.tabsOverflowContainer {
  display: flex;
  gap: 0.5rem;
  overflow-x: auto;
  white-space: nowrap;
  user-select: none;
  border-block-end: 1px solid var(--border-subtle);
  padding-block-end: 2px;
}

.tabItem[aria-selected="true"] {
  color: var(--brand-primary);
  border-block-end: 2px solid var(--brand-primary);
  font-weight: 600;
}
```

### 8.5. Adendo E: Pseudoclasses Relacionais, Pseudoelementos e Anatomia de Cards (`.cardStructured`)

| Seletor | Tipo | Aplicação Prática no PresCMed (`PCM`) |
| :--- | :--- | :--- |
| **`:has()`** | Pseudoclasse Relacional | Destaca o cartão de prescrição ou leito quando contém alerta crítico (`.card:has(.clinical-alert-rose)`). |
| **`:is()` / `:not()`** | Pseudoclasses Lógicas | Isola a folha física A4 do filtro anti-ofuscamento noturno (`.dark img:not(:is(#printable-a4-sheet, .folha-a4) *)`). |
| **`:focus-visible`** | Pseudoclasse de Estado | Exibe anel de foco `2px solid var(--brand-primary)` exclusivamente na navegação por teclado. |
| **`::before` / `::after`** | Pseudoelementos | Separadores silenciosos de breadcrumbs (`/`) e barras luminosas de item ativo. |
| **`::selection`** | Pseudoelemento | Seleção clínica de alto contraste em posologias e notas SOAP. |

```css
.cardStructured {
  background-color: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: 12px;
  padding: clamp(1rem, 2.5vw, 1.75rem);
  box-shadow: var(--elevation-low);
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
```

### 8.6. Adendo F: Cascata `@layer`, Grid Responsivo Intrínseco (RAM Pattern) e CSS Subgrid

- **Ordem Explícita de Camadas**: `@layer reset, base, tokens, layout, theme, surfaces, components, utilities;` eliminando conflitos de especificidade.
- **RAM Pattern & CSS Subgrid**: Alinha cabeçalhos, corpos e rodapés de cartões clínicos vizinhos no Scoreboard CDSS e no painel de leitos (`MOD-03`):

```css
.bentoGrid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
  gap: clamp(1rem, 2vw, 1.5rem);
}

.bentoCardSubgrid {
  grid-row: span 3;
  display: grid;
  grid-template-rows: subgrid;
  gap: 0.75rem;
  background-color: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: 12px;
  padding: 1.25rem;
}
```

### 8.7. Adendo G: Geometria Concêntrica, Bordas `conic-gradient` (`background-clip`) e Trigonometria CSS (`sin()`, `cos()`)

```css
.outerCard {
  --radius-outer: 16px;
  --padding-card: 8px;
  border-radius: var(--radius-outer);
  padding: var(--padding-card);
}

.innerMedia {
  border-radius: calc(var(--radius-outer) - var(--padding-card));
}

.glowBorderCard {
  border: 1px solid transparent;
  border-radius: 12px;
  background:
    linear-gradient(var(--bg-card), var(--bg-card)) padding-box,
    conic-gradient(from var(--gradient-angle), var(--brand-primary), var(--brand-accent), var(--brand-primary)) border-box;
  animation: rotateGrad 6s linear infinite;
}

.radialMenuItem {
  --angle: calc(360deg / var(--total-items) * var(--item-index));
  --orbit-radius: 96px;
  transform: translate(
    calc(cos(var(--angle)) * var(--orbit-radius)),
    calc(sin(var(--angle)) * var(--orbit-radius))
  );
}
```

### 8.8. Adendo H: Primitivas HTML Semânticas (`<dialog>`, `popover="auto"`, `inert`), Validação Tardia (`:user-invalid`) e View Transitions

- **Primitivas Nativas**: Uso de `<dialog>` modal, `popover="auto"`, acordeões `<details name="grupo-clinico">` e atributo `inert` no fundo quando gavetas modais estiverem ativas.
- **Validação Tardia (`:user-invalid` / `:user-valid`)**: Nunca marque campos obrigatórios vazios como vermelhos antes da interação do médico; utilize `:user-invalid`:

```css
.inputField {
  inline-size: 100%;
  padding: 0.625rem 0.875rem;
  background-color: var(--surface-sunken);
  color: var(--text-primary);
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  accent-color: var(--brand-primary);
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.inputField:focus-visible {
  outline: 2px solid var(--accent-focus);
  outline-offset: 2px;
  border-color: var(--brand-primary);
  box-shadow: 0 0 0 3px oklch(from var(--brand-primary) l c h / 0.2);
}

.inputField:user-invalid {
  border-color: var(--color-danger);
  box-shadow: 0 0 0 3px oklch(from var(--color-danger) l c h / 0.18);
}

.inputField:user-valid {
  border-color: var(--color-success);
}
```

- **Transições de Aba Concorrentes**: Trocas de aba principal (`runTabViewTransition` em `useNavigationSync.ts`) usam `React.startTransition(updateFn)` respeitando `prefers-reduced-motion` (evitando `document.startViewTransition` para preservar estabilidade do DOM clínico e da `FolhaA4`).

### 8.9. Adendo I: Sistemas Agênticos Clínicos (Nüwa & `MOD-03`) e Grafos em Tempo Real (`Batch 150ms + LOD Zoom`)

Aplicável ao **Ingestor Multimodal sob Diretriz de Rigor Terapêutico**, **Assistente Nüwa (`Alt+N`)** e **Assistente do Leito / Agente Science (`#hospital/ia`)** do Módulo Hospitalar (`MOD-03`):

1. **Streaming e Raciocínio Clínico Progressivo**: Blocos de raciocínio (*Chain-of-Thought*) são encapsulados em `<details class="reasoningAccordion">` colapsáveis com *Scroll Lock Override* (o auto-scroll pausa imediatamente se o médico rolar para cima para ler uma evidência).
2. **Cartões de Inspeção de Tool Calls & Evidências**: Exibem status semântico (`pending`, `running`, `success`, `error`), parâmetros estruturados e latência em `tabular-nums`.
3. **Portões de Aprovação Humana (HITL Approval Gates)**: Nenhuma sugestão de admissão ou cruzamento Conduta × Evolução altera a prescrição ou o leito sem confirmação explícita do médico responsável (`approval_token` + `idempotency_key`, zero alucinação de dados não informados).
4. **Fronteira Server vs. Client (Interoperabilidade Next.js 15+ App Router)**: Em rotas híbridas, layouts e páginas operam como Server Components com `params` e `searchParams` tipados como `Promise` (`const { id } = await params;`), empurrando `'use client'` para folhas interativas.
5. **Grafos Interativos em Tempo Real (Batching `150ms` + LOD Semântico por Zoom)**:
   - **Janela de Batching (`150ms`)**: Eventos de alta frequência acumulam em buffer de `150ms` antes de atualizar o estado visual, preservando `60fps`.
   - **Nível de Detalhe Dinâmico (*LOD* por Zoom)**:
     - **Zoom $< 0.4$ (Visão Macro)**: Oculta metadados secundários e controles internos; exibe apenas o bloco semântico e identificação do leito/nó.
     - **Zoom $\ge 0.4$ (Visão Micro)**: Revela sinais vitais completos, badges de escores CDSS e ações rápidas.

---

## 9. Matriz de Decisão Rápida de Arquitetura Visual

| Desafio de Interface no PresCMed (`PCM`) | Solução Padrão Canônica (`DESIGN.md` v8.0.0) |
| :--- | :--- |
| **Layout geral da aplicação (Shell)** | CSS Grid + Media Queries + `100dvh` (`App.tsx` + `AppWorkspaceAndModals.tsx` + `Header` `64px` + `Sidebar` Grafite Anodizado) |
| **Componente adaptável a qualquer coluna ou gaveta** | `@container` (`container-type: inline-size`) + unidades `cqw` (Microlayout) |
| **Alinhamento interno entre cards de escores/leitos** | `display: grid` + `grid-template-rows: subgrid` (`grid-row: span 3`) |
| **Grade responsiva sem Media Queries** | `grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr))` (RAM Pattern) |
| **Paleta de cores consistente e acessível** | Espaço `oklch(L C H)` em 3 camadas + Regra 60-30-10 / 90-8-2 + `:root` / `:root.dark` + `color-mix()` / RCS |
| **Elevação no Modo Escuro (`clinical-night`)** | Clareamento progressivo de $L$ em OKLCH (`0.145 -> 0.165 -> 0.212 -> 0.262 -> 0.285`) + 5 variáveis de sombra + aros ópticos `border-box` |
| **Arredondamento de card com item interno** | Raios concêntricos: $R_{\text{interno}} = \max(0, R_{\text{externo}} - P_{\text{padding}})$ |
| **Animação de entrada de `<dialog>` / Modal** | `transition: display 0.25s allow-discrete` + `@starting-style` |
| **Validação visual de campos clínicos** | Pseudoclasses `:user-invalid` e `:user-valid` + placeholders iniciados por `"Ex.:"` |
| **Impressão e exportação PDF de documentos médicos** | Componente único `FolhaA4.tsx` / `.sus-grid` 100% vetorial (`#FFFFFF` imutável) + `html2canvas-pro` |
| **Grafo / Monitoramento em tempo real (+1.000 nós)** | `onlyRenderVisibleElements` + Web Worker (Dagre/ELK) + Batch `150ms` + LOD Zoom ($< 0.4$ vs. $\ge 0.4$) |

---

## Iconography

O PresCMed utiliza exclusivamente o **Google Material Design Symbols** empacotado 100% offline (`material-symbols` via `woff2` precacheado no PWA):

- **Componente Canônico Anti-Mutação**: `<Icon name="receita" size={20} />` (`src/components/Icon.tsx`), com container blindado (`overflow-hidden`, `select-none`, `aria-hidden="true"`).
- **Resolução Determinística de Aliases Clínicos**: Mapeamento tipado de `176` termos em português (`receita`, `documentos`, `balanca`, `coracao`, `editor`, `sus`, `guias_sus`, `atestado`, `encaminhamento`, `exame`, `imprimir`, `verified`, `hospital`, `escores`).
- **Regra Inegociável**: É estritamente proibido utilizar emojis decorativos ou instalar pacotes de ícones paralelos fora do componente `<Icon />`.
