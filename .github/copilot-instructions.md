# PresCMed repository instructions

`AGENTS.md` at the repository root is the concise governance & clinical-invariants guide; [`docs/CLINICAL_AND_RUNTIME_SPEC.md`](../docs/CLINICAL_AND_RUNTIME_SPEC.md) is the detailed `pt-BR` guide covering clinical rules, sanitary regimes, document-emission rules, and file-by-file structure. Read them before any non-trivial change. This file is the short version.

## Commands

- Install dependencies with `npm ci` (and `npm --prefix server ci` for the BFF). The repository uses `package-lock.json`.
- Run the Vite development server with `npm run dev`; it listens on `0.0.0.0:3001` (and proxies `/api` and `/health` to `http://127.0.0.1:8080`).
- Create the production bundle in `dist/` with `npm run build`, then verify chunk/SW isolation with `npm run verify:dist`.
- Type-check with `npm run lint` (`tsc --noEmit` v7.0.2 strict) and `npm --prefix server run lint`. There is no ESLint configuration; use `npm run check` / `npm run lint:biome` for Biome.
- Run the test suites with `npm run test` (`43` Vitest suites / `361` tests) and `npm --prefix server run test` (`3` suites / `17` tests). Run a single file with `npx vitest run src/__tests__/<file>`.
- Check `DESIGN.md` conformance with `npm run design:lint`.
- `npm run clean` removes `dist/`.
- After changing dose logic, clinical kits, medication catalogs, A2UI validators, or sanitary compliance, run `npm run test`, `npm run lint`, and `npm run design:lint`.
- For medication, dose, protocol, CID, A2UI safety, legal wording, or other safety-critical changes, request review from the `prescmed-clinical-reviewer` agent (defined in `.github/agents/` and `.agents/agents/`).

## Deploy

- **A push to `main` deploys the SPA to production** (Google Cloud Run, service `prescmed`, region `southamerica-east1`) via `cloudbuild.yaml`; the optional AI BFF `prescmed-api` deploys via `cloudbuild-api.yaml`.
- The `Dockerfile` runs `npm run lint && npm run test` and `npm run build && npm run verify:dist`; a red test or leaked chunk means no image and no deploy.
- Work on a branch and open a pull request; never push to `main` without the owner's confirmation.

## Architecture

PresCMed is a React 19.3 + TypeScript 7.0 + Vite 8.4 (Rolldown) offline-first SPA for Brazilian medical prescriptions (`610` meds), `57` unified A–Z clinical protocols, pediatric dose calculations (`50` meds), exam requests, certificates, referrals, `9` SUS documents, `114` CDSS scores, hospital ward management, and A4/PDF output. Core clinical workflows stay 100% client-side and work offline without sign-in; optional cloud sync uses Firebase 13.4 (loaded on demand), and optional AI/multimodal BFF endpoints are strictly isolated under `server/` (`prescmed-api`, see `docs/PLAN_V2_BACKEND_AI_A2UI.md`). Never import `@google/genai`, `firebase-admin`, `hono`, `busboy`, `mammoth`, `express`, `dotenv`, or `motion` inside `src/`.

- `src/main.tsx` mounts `App` inside `StrictMode` and `AiAssistantUiProvider`.
- `src/App.tsx` is the application shell (`<= 600` lines). Navigation routes, labels, and shortcuts (`Alt+1..7` + `Alt+N`) are defined in `src/config/navigation.ts` and synchronized with real browser history (`pushState`/`popstate` + `pcmNavDepth`) via `src/hooks/useNavigationSync.ts`. The `documents`, `certificate`, `referral`, and `exams` tabs all render `ClinicalDocumentsHub.tsx` on the matching sub-tab; SUS documents are its fourth sub-tab.
- **Nüwa** (`Alt+N`, `src/components/ai/ClinicalAiAssistantPanel.tsx`) uses `AiAssistantUiContext` (`src/contexts/AiAssistantUiContext.tsx`) so toggling it never re-renders `FolhaA4`, and mounts lazily via `hasOpenedAi` in `AppGlobalModalsAndOverlays.tsx` with `src/styles/ai-acrylic.css` and `ai-assistant` kept out of `dist/sw.js` precache and `dist/index.html` preload (`verify:dist`).
- Session state (doctor, patient, prescription, exams, certificate, referral) lives in `src/hooks/usePrescriptionSession.ts` (exposed via `ClinicalSessionContext`) and is persisted to `localStorage` under `prescmed_*` keys through `src/services/storageService.ts`.
- Work contexts (workplaces), saved documents, hospital beds, and local Nüwa AI sessions live in IndexedDB through Dexie (`src/services/db.ts`, schema `v4`: tables `workContexts`, `savedDocuments`, `hospitalBeds`, `aiSessions`). `src/services/cloud/` optionally syncs doctor identity, work contexts, and reusable templates to Firestore; patient and consultation data are not part of that sync.
- `src/types.ts` is the shared domain model; `shared/contracts/ai.ts` defines client/server AI & A2UI contracts.
- `src/data/` contains static clinical catalogs (`pediatricMeds.ts`, `protocols/` with `21` slices, `examCatalog.ts`, `cidCatalog.ts`, `susDocumentsCatalog.ts`, `formulariosOficiaisSus.ts`, `medicationDatabase.ts` with `16` slices, `scores/`).
- `src/utils/doseCalculator.ts` is the only dose calculator, shared by the pediatric calculator, protocols, and `src/utils/ai/a2uiClinicalValidator.ts`.
- Document output has a single source: `components/documento/DocumentoClinico.tsx` rendered inside `FolhaA4.tsx` (with shared 2-via regulatory shell `ReceitaViaShell.tsx`). Never add manual `jsPDF` drawing calls.
- APAC and LME are printed on the official form image (`public/formularios-sus/`) or `.sus-grid` 12-column interactive sheet (`SusInteractiveVectorSheet.tsx`).

## Project-specific conventions

- User-facing text, medication data, legal notices, and generated documents are in Brazilian Portuguese (`pt-BR`). Doses in milligrams use a decimal comma and **no thousands separator** (`"1000 mg"`, never `"1.000 mg"`).
- This is medical/YMYL software. Keep `"No weight, no dose"`, 3 separate sanitary regimes (`simples`, `antimicrobiano` RDC 471/2021, `controle_especial` Portaria 344/98 with `.no-print` warnings), nothing invented, explicit CID-10 consent (`authorizedByPatient`), and `medicoConfigurado` before document output.
- Styling uses Tailwind CSS v4 through `@tailwindcss/vite` in `src/index.css` and `src/styles/*.css` (keep `src/**/*.{ts,tsx} <= 600` lines and `ai-acrylic.css <= 220` lines). Header and standard modals stay 100% matte; translucent acrylic is strictly confined to `.surface-ai-acrylic`.
- Icons: use the canonical `<Icon name="..." />` component (`src/components/Icon.tsx`, `137` Material Symbols glyphs offline, `39,952` bytes WOFF2). Do not add other icon packages.
- HTML sanitization (`src/utils/sanitizeHtml.ts`) uses a strict `DOMParser` W3C allowlist in the browser + multi-pass Node fallback (no `dompurify` runtime import in `src/`).
- PDF capture uses `html2canvas-pro` (never `html2canvas`). Document dates use `dataLocalISO`.
- `vite.config.ts` uses `DISABLE_HMR=true` to disable both HMR and file watching in AI Studio-style environments; preserve that behavior.
