# AGENTS.md — Repository Delta & Clinical YMYL Invariants (`PCM` / PresCMed v3 Opção A)

> **Workspace Inheritance:** Inherits workspace hygiene, anti-pollution invariants, and coding standards from `$HOME\dev\AGENTS.md`. Keep Technical English internals and **Portuguese (`pt-BR`)** user dialogue.

## 0. PROJECT CONTEXT & COMMANDS

- **Project:** `PCM` (**PresCMed** — Digital Medical Prescription System, Pediatric Dose Calculator, Unified A–Z Protocols, SUS Forms, Hospital Module `MOD-03`, CDSS Scoreboard, Multi-Clinic Daily Queue & Longitudinal Patient History with E2EE Zero-Knowledge Vault, and **Nüwa** Clinical AI Assistant).
- **Active Stack:** TypeScript `7.0.2` (`strict: true`, `noUnusedLocals: true`, `noImplicitReturns: true`) / Node 24 LTS + React `19.3.1` + Vite `8.4.1` (Rolldown `codeSplitting`) + `vite-plugin-pwa 2.0.0` + Tailwind CSS `4.3.5` + Tiptap `3.35.1` + Dexie.js `4.4.7` (v5) + `html2canvas-pro 2.6.6` + Firebase `13.4.0` (optional + E2EE Zero-Knowledge Vault) + Biome `2.6.9` — Offline-First SPA (`src/`) with optional dedicated BFF API (`server/`, TypeScript `~5.8.2` -> Cloud Run `prescmed-api`, see [`.context/context.md`](.context/context.md) for live counts).
- **Executable Commands (`Command-First`):**
  - `npm ci` / `npm --prefix server ci` — Reproducible installs from lockfiles
  - `npm run dev` — Vite dev server on port `3001` (`host 0.0.0.0`, proxies `/api` & `/health` to `:8080`)
  - `npm run lint` — Strict client type-check (`tsc --noEmit` v7.0.2)
  - `npm --prefix server run lint` — Strict server BFF type-check (`tsc -p ../tsconfig.server.json --noEmit`)
  - `npm run check` / `npm run lint:biome` / `npm run lint:md` — Biome & Markdown lint/formatting checks
  - `npm run design:lint` — Validate [`DESIGN.md`](DESIGN.md) compliance
  - `npm run test` — Full client Vitest suite (see [`.context/context.md`](.context/context.md) for current count)
  - `npm --prefix server run test` — Full server BFF Vitest suite
  - `npm run catalog:build` — Regenerate `server/src/data/generatedCatalogIndex.json`
  - `npm run icons:subset` — Regenerate offline WOFF2 icon subset (`137` glyphs)
  - `npm run build` — Production build in `dist/` (Vite 8 / Rolldown)
  - `npm run verify:dist` / `npm run verify` / `npm run verify:server` — Post-build chunk/SW isolation & end-to-end verification gates
- **State Triad & Blueprints:** [`.context/context.md`](.context/context.md) | [`.context/spec.md`](.context/spec.md) | [`docs/CLINICAL_AND_RUNTIME_SPEC.md`](docs/CLINICAL_AND_RUNTIME_SPEC.md) | [`docs/README.md`](docs/README.md) (`src/`, `server/`, `shared/`, `scripts/` EGM blueprints)

## 1. NON-NEGOTIABLE CLINICAL (YMYL) & A4 PRINT INVARIANTS

1. **Offline-First SPA (`src/`) Isolation & `html2canvas-pro`:** `src/` remains 100% client-side and functional offline without login; `@google/genai`, `firebase-admin`, `hono`, `busboy`, `mammoth`, `express`, `dotenv`, and `motion` must **never** be imported in `src/` (AI/API BFF code lives strictly isolated under `server/` with its own `server/package.json`). Never replace `html2canvas-pro` with standard `html2canvas`.
2. **Navigation SSOT & Nüwa Overlay Isolation:** Route labels, hashes, and `Alt+1..8` live solely in `src/config/navigation.ts`; **Nüwa** (`Alt+N`) UI open/close state lives in `src/contexts/AiAssistantUiContext.tsx` (never inside `App.tsx` or `ClinicalSessionContext`) with lazy CSS `src/styles/ai-acrylic.css` (`<= 220` lines) and `ai-assistant-*.{js,css}` excluded from `dist/sw.js` precache (`verify:dist` enforces zero leakage). Keep all `src/**/*.{ts,tsx}` files `<= 600` lines.
3. **Single-Source Physical `FolhaA4` (`794×1123 px`):** What renders inside `FolhaA4` is exactly what exports to PDF. Never use responsive breakpoints (`sm:`, `md:`) or `dark:` classes inside the physical sheet (always `#FFFFFF` background and dark ink).
4. **Clinical Safety Locks:**
   - `"Sem peso, sem dose"` (no weight, no dose) in pediatrics, emergency calculators, and A2UI cards (with HITL #1 manual dosing for unmapped pediatric drugs).
   - Format milligrams with a decimal comma and **zero thousands separators** (`"7,5 mg"`, `"1000 mg"`).
   - Print ICD-10 (`CID-10`) on medical certificates strictly when `authorizedByPatient = true` (CFM Resolutions 1.658/2002, 1.819/2007, 2.381/2024); A2UI certificates always default `includeCID: false` with deterministic CID-10 redaction.
   - Enforce 3 separate sanitary regimes (*Simples*, *Antimicrobiano* RDC 471/2021, and *Controle Especial* Portaria 344/98) with Notification / Lista `C4` SICLOM warnings in `.no-print`.
   - Format local dates exclusively via `dataLocalISO` and render icons exclusively via `<Icon name="..." />` (`src/components/Icon.tsx`, `137` canonical offline glyphs / `39,952` bytes WOFF2).

## 2. EVOLUTIONARY MEMORY (Project-Learned Rules)

- **Adversarial Clinical & Cloud Boundary Tests:** Every test for sanitary rules (CFM 1.658/2002, 1.819/2007, 2.381/2024, Portaria 344/98, RDC 471/2021), dose math (`"sem peso, sem dose"`), A2UI HITL safety, HTML sanitization (`sanitizeHtml.ts` `DOMParser` allowlist), or Cloud sync (`firestore.rules`) must include adversarial rejection cases.
- **Gemini 4 Stateless Multi-Step Contract (`store: false`):** On every multi-turn `ai.interactions.create` call (`gemini-4-hydrogen` / `gemini-4-neon`), always reconstruct and resend **all** model-emitted `Interactions.Step` items in exact `ev.index` order (`ThoughtStep` with `thought_signature`/`thought_summary`, `GoogleSearchCallStep`/`GoogleSearchResultStep` with `signature`, `ModelOutputStep`, `FunctionCallStep`) followed by 1-to-1 `FunctionResultStep`s; omitting `thought_signature` causes HTTP `400 BadRequestError` on Turn 2+.
- **Same-Origin Auth & Dual Cloud Build CI/CD:** Keep `authDomain` same-origin (`precmed.web.app` + Workbox `/^\/__\//` denylist + `https://precmed.web.app/__/auth/handler` in OAuth Redirect URIs). Production deploys on `main` are automated via two triggers: `gcpmain` (`cloudbuild.yaml` -> `prescmed`) and `gcpmain-api` (`cloudbuild-api.yaml` -> `prescmed-api`, preserving `_FOUNDER_UIDS`).
- **Hybrid Clinical Multi-Material Visual Contract (`DESIGN.md` v8.0.0):** Use the calibrated OKLCH Light/Dark surface ladder (`L 0.938`/`#FFFFFF` Light; `0.145 -> 0.165 -> 0.212 -> 0.262 -> 0.285` Dark), subtle OKLCH zenithal canvas wash (`--in-oklab`), and unified 5-variable shadow system (`--light-angle-deg: 180`, zero pure-black shadows, zero `light-dark` CSS function, zero CSS `important` overrides). Interactive buttons/chips/pills use directional optical `border: 1px solid transparent` + `border-box` rims and 3-layer drop-shadows (without transitioning `box-shadow`), reserving `--border-control` strictly for text inputs (`SC 1.4.11`) and high-contrast/forced-colors restoration. Restrict canonical Iced Glass (`src/styles/hybrid-glass.css <= 220` lines, with full `prefers-reduced-transparency`/`data-fx="reduced"`/`prefers-contrast: more`/`forced-colors: active`/`@supports not`/`@media print` solid fallbacks) to `#prescmed-header` (`.surface-glass-topbar`), floating modals (`.tactile-modal`/`.modal-content`), and lightweight dropdowns/popovers (`.tactile-dropdown`/`.tactile-floating`/`.editor-actions-popover`), while keeping body forms, dense clinical drawers (`ProtocolDetailDrawer`, `PediatricCalculator` drawer, `EditorModelsAndStylesDrawer`), and `FolhaA4` opaque Satin / `#FFFFFF`, and keeping **Nüwa** `.surface-ai-acrylic` strictly isolated in lazy `src/styles/ai-acrylic.css` (`<= 220` lines, excluded from `src/index.css` and `dist/sw.js`). Maintain compact headers (`text-sm font-semibold` + `<Icon size={18} />`), side-by-side ID fields, tight spacing (`p-3.5 sm:p-4`, `gap-3`), max 2 textual levels per grid card, and zero nested `<button>`.
