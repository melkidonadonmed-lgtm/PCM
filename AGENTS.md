# AGENTS.md — Repository Delta & Clinical YMYL Invariants (`PCM` / PresCMed v2.0.0)

> **Workspace Inheritance:** Inherits workspace hygiene, anti-pollution invariants, and coding standards from `$HOME\dev\AGENTS.md`. Keep Technical English internals and **Portuguese (`pt-BR`)** user dialogue.

## 0. PROJECT CONTEXT & COMMANDS

- **Project:** `PCM` (**PresCMed** — Digital Medical Prescription System, Pediatric Dose Calculator, SUS Forms, Hospital Module `MOD-03`, CDSS Scoreboard, and **Nüwa** Clinical AI Assistant).
- **Active Stack (this branch `database_backend_assessment`):** TypeScript `~5.8.2` (`strict: true`) / Node 24 LTS + React `19.0.1` + Vite `6.4.4` + `vite-plugin-pwa 1.3.0` + Tailwind CSS `4.3.5` + Dexie.js `4.4.7` (v4) + `html2canvas-pro 2.4.5` + Firebase `12.19.0` (optional) — Offline-First SPA (`src/`, `263` files) with optional dedicated BFF API (`server/`, `22` files -> Cloud Run `prescmed-api`, see [`docs/PLAN_V2_BACKEND_AI_A2UI.md`](docs/PLAN_V2_BACKEND_AI_A2UI.md)). *(Note: `origin/main` separately holds `PR #21` Vite 8 / TS 7 / Firebase 13 / `57` protocols and `PR #22`; reconcile via merge/rebase before pushing.)*
- **Executable Commands (`Command-First`):**
  - `npm ci` — Reproducible install from `package-lock.json`
  - `npm run dev` — Vite dev server on port `3001` (`host 0.0.0.0`, proxies `/api` & `/health` to `:8080`)
  - `npm run lint` — Strict client type-check (`tsc --noEmit`)
  - `npm --prefix server run lint` — Strict server BFF type-check (`tsc -p ../tsconfig.server.json --noEmit`)
  - `npm run lint:biome` — Biome lint check
  - `npm run design:lint` — Validate [`DESIGN.md`](DESIGN.md) compliance
  - `npm run test` — Full client Vitest suite (`41` suites / `329` deterministic tests)
  - `npm --prefix server run test` — Full server BFF Vitest suite (`3` suites / `17` tests)
  - `npm run build` — Production build in `dist/` (verify `dist/sw.js` excludes `ai-assistant` and `< 5 MB`)
- **State Triad:** [`.context/context.md`](.context/context.md) | [`.context/spec.md`](.context/spec.md) | [`docs/CLINICAL_AND_RUNTIME_SPEC.md`](docs/CLINICAL_AND_RUNTIME_SPEC.md)

## 1. NON-NEGOTIABLE CLINICAL (YMYL) & A4 PRINT INVARIANTS

1. **Offline-First SPA (`src/`) Isolation & `html2canvas-pro`:** `src/` remains 100% client-side and functional offline without login; `@google/genai`, `firebase-admin`, `hono`, `busboy`, `mammoth`, `express`, `dotenv`, and `motion` must **never** be imported in `src/` (AI/API BFF code lives strictly isolated under `server/` with its own `server/package.json`). Never replace `html2canvas-pro` with standard `html2canvas`.
2. **Navigation SSOT & Nüwa Overlay Isolation:** Route labels, hashes, and `Alt+1..7` live solely in `src/config/navigation.ts`; **Nüwa** (`Alt+N`) UI open/close state lives in `src/contexts/AiAssistantUiContext.tsx` (never inside `App.tsx` or `ClinicalSessionContext`) with lazy CSS `src/styles/ai-acrylic.css` (`<= 220` lines) and `ai-assistant-*.{js,css}` excluded from `dist/sw.js` precache. Keep all `src/**/*.{ts,tsx}` files `<= 600` lines.
3. **Single-Source Physical `FolhaA4` (`794×1123 px`):** What renders inside `FolhaA4` is exactly what exports to PDF. Never use responsive breakpoints (`sm:`, `md:`) or `dark:` classes inside the physical sheet (always `#FFFFFF` background and dark ink).
4. **Clinical Safety Locks:**
   - `"Sem peso, sem dose"` (no weight, no dose) in pediatrics, emergency calculators, and A2UI cards (with HITL #1 manual dosing for unmapped pediatric drugs).
   - Format milligrams with a decimal comma and **zero thousands separators** (`"7,5 mg"`, `"1000 mg"`).
   - Print ICD-10 (`CID-10`) on medical certificates strictly when `authorizedByPatient = true` (CFM Resolution 1.658/2002); A2UI certificates always default `includeCID: false` with deterministic CID-10 redaction.
   - Enforce 3 separate sanitary regimes (*Simples*, *Antimicrobiano* RDC 471/2021, and *Controle Especial* Portaria 344/98) with Notification warnings in `.no-print`.
   - Format local dates exclusively via `dataLocalISO` and render icons exclusively via `<Icon name="..." />` (`src/components/Icon.tsx`, `137` canonical offline glyphs / `39,952` bytes WOFF2).

## 2. EVOLUTIONARY MEMORY (Project-Learned Rules)

- **Adversarial Clinical & Cloud Boundary Tests:** Every test for sanitary rules (CFM 1.658/2002, Portaria 344/98, RDC 471/2021), dose math (`"sem peso, sem dose"`), A2UI HITL safety, HTML sanitization (`sanitizeHtml.ts` `DOMParser` allowlist), or Cloud sync (`firestore.rules`) must include adversarial rejection cases.
- **Mineral Matte Visual Consistency (`DESIGN.md` v8.0.0):** Keep compact headers (`text-sm font-semibold` + `<Icon size={18} />`), side-by-side ID fields, tight spacing (`p-3.5 sm:p-4`, `gap-3`), `.chip-neutral` clear buttons, and keep translucent acrylic strictly isolated to `.surface-ai-acrylic`.
