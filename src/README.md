# `src/` — Offline-First Clinical SPA (EGM Blueprint)

## Overview

Client-side React `19.3.1` + TypeScript `7.0.2` (`strict: true`) + Tailwind CSS `4.3.5` + Vite `8.4.1` (Rolldown) offline-first SPA for Brazilian clinical practice (`pt-BR`). Operates 100% locally without login (`localStorage` + IndexedDB via Dexie `v5`), with strictly lazy-loaded optional integrations for Firebase Auth/Firestore non-PHI sync, opt-in E2EE Zero-Knowledge Vault, and the **Nüwa** clinical AI panel communicating with [`server/`](../server/README.md) through [`shared/contracts/ai.ts`](../shared/README.md).

## Local Entrypoints & Subdirectories

- **`src/main.tsx` & `src/App.tsx`** — Bootstraps `<StrictMode><AiAssistantUiProvider><App /></AiAssistantUiProvider></StrictMode>` (`main.tsx:createRoot`), parses initial hash route synchronously (`parseRouteFromHash`), composes `ClinicalSessionProvider` + `PatientsWorkspaceProvider`, and idle-preloads the Editor A4 chunk (`loadDocumentEditor`).
- **`src/types.ts` & `src/types/index.ts`** — Shared client domain interfaces (`DoctorProfile`, `Patient`, `PrescriptionItem`, `WorkContext`, `SavedDocument`, `SusFilledFormData`, `LgpdConsentPreferences`, `UIState`, `ComponentFSMState`).
- **`src/config/`** — Navigation SSOT (`navigation.ts`: `PRIMARY_NAV_ITEMS` `Alt+1..8`, `parseRouteFromHash`, `normalizeNavigationTarget`, `formatHashFromRoute`), Nüwa identity (`aiBrand.ts:AI_BRAND` `Alt+N`), and semantic token contract (`tokens.ts:PRESCMED_TOKENS`, `DESIGN.md v8.0.0`).
- **`src/contexts/`** — Isolated UI and domain contexts:
  - `AiAssistantUiContext.tsx` (`AiAssistantUiProvider`, `useAiAssistantUi`, `useAiAssistantUiState`, `useAiAssistantUiActions`, `NuwaDockedWorkspaceContainer`) — splits mutable UI state from referentially stable actions so toggling Nüwa (`Alt+N`) never re-renders `App` or `FolhaA4`.
  - `ClinicalSessionContext.tsx` + `clinicalSessionBridgeHelpers.ts` — split State/Actions contexts, 10 s AI Undo snapshots (`AI_UNDO_TTL_MS`), and cross-patient safe hospital-bed patch resolution.
  - `PatientsWorkspaceContext.tsx` — v3 Daily Queue, Patient Directory, Multi-Clinic scope, Historical Preview, and Vault modal UI state.
- **`src/core/`** — Pure domain & storage abstraction:
  - `domain/` (`clinicalEntities.ts`, `patientDomain.ts`, `patientAdapters.ts`, `templateScopeHelpers.ts`) — PNSP Goal 1 CNS/CPF-only auto-matching, fail-closed pediatric weight freshness (`0d` newborn / `14d` infant / `30d` child), immutable encounter cloning (never clones medical certificates), historical validity (RDC 471/2021 & Portaria 344/98), and multi-clinic template scoping.
  - `storage/` (`clinicalRepository.ts`, `patientEncounterStore.ts`) — `LocalDexieClinicalRepository` (`local-dexie-v5`), atomic `finalizeEncounterAtomic`, medico-legal immutability on `finalized`/`signed`/`voided` encounters, and `vaultOutbox` queuing (`pat_`/`enc_`/`bed_`).
- **`src/services/`** — Persistence, crypto, LGPD, cloud, vault, and BFF API clients:
  - `db.ts` (`PresCMedDatabase`, `db` — Dexie `v5`: `workContexts`, `savedDocuments`, `hospitalBeds`, `aiSessions`, `patients`, `encounters`, `vaultOutbox`).
  - `storageService.ts`, `configMigrationService.ts` (`ensureBootMigration`), `lgpdConsentService.ts` (active-consultation clear vs shift sanitization vs Art. 18 VI full wipe), `backupService.ts` + `backupCrypto.ts` (`.pcm.enc.json` AES-GCM-256 + PBKDF2 600k).
  - `vault/` (`vaultCrypto.ts`, `vaultSessionManager.ts`, `vaultSyncService.ts`, `vaultMergeHelpers.ts`, `vaultAutoSyncController.ts`) — RAM-only non-extractable DEK, 15 min idle lock, `BroadcastChannel("prescmed-vault-lock")`, `navigator.locks("prescmed-vault-sync")`, Pull-before-Push ciphertext sync.
  - `cloud/` (`firebaseClient.ts`, `cloudAuthService.ts`, `cloudSyncManager.ts`, `cloudSyncHelpers.ts`) — 100% dynamic-imported Firebase Auth (same-origin `precmed.web.app`) and strictly non-PHI sync (`profile/doctor`, `work_contexts`, `prescription_models`).
  - `api/apiClient.ts` — HTTPS-only BFF client (`getEntitlements`, `streamChat`, `postMultipart`), single 401 refresh retry, 90 s standard / 115 s multipart timeout, 60 s SSE idle watchdog, and live mid-stream `AbortSignal` / `AI_ABORT_STREAMS_EVENT` cancellation.
- **`src/components/`** (`19` domain subfolders + root components) — `Header`, `Sidebar`, `MobileBottomNav`, `layout/` (including `NuwaOverlayAndToastHost.tsx`), `bento/`, `prescription/`, `protocols/`, `documento/` (single print source `FolhaA4` + `DocumentoClinico` + `ReceitaViaShell` + `FormularioOficialSus`), `sus/`, `editor/`, `scores/`, `hospital/` (including `useSemicolonListDraft.ts`), `patients/`, `print/`, `vault/`, `backup/`, `lgpd/`, `settings/`, `logo/`, `sidebar/`, `ai/` (lazy Nüwa chunk), `ui/` (`PageHeader`, `SegmentedControl`, `ChatComposerBox`, `ToggleSwitch`, `ActionButton`, `SurfaceCard`, `SoftCard`, `Badge`, `IconMedallion`, `AiToastSlot`), `Icon.tsx` (`137` offline glyphs + `176` aliases in `iconAliases.ts`).
- **`src/data/`** — Curated offline clinical catalogs: `610` medications (`16` slices in `medications/`), `57` A–Z protocols (`20` slices + `index.ts` in `protocols/`), `50` pediatric meds + `6` urgency protocols (`pediatricMeds.ts`, `pediatricHospitalAndProtocols.ts`), `114` CDSS scores (`9` lazy JSON blocks in `scores/blocks/`), `9` SUS forms (`susDocumentsCatalog.ts`, `formulariosOficiaisSus.ts`), `49` exams + `14` packages (`examCatalog.ts`), `107` CID-10 entries (`cidCatalog.ts`).
- **`src/hooks/`** — Session, navigation, editor, hospital ward, patients/encounters, work contexts, models, modal accessibility, PWA install, and Nüwa AI orchestrators (`useClinicalAiAssistant.ts`).
- **`src/utils/`** — Deterministic clinical engines (`doseCalculator.ts`, `isSpecialControlOrAntibiotic.ts`, `notificacaoDeReceita.ts`, `protocolPrescriptionBuilder.ts`, `documentoClinico.ts`, `folhaA4.ts`, `renderSheetToPdf.ts`, `sanitizeHtml.ts` W3C `DOMParser` allowlist, `fuzzySearch.ts`, plus domain subfolders `ai/`, `clinical/`, `editor/`, `hospital/`, `scores/` including `eparadaCauses.ts`).
- **`src/styles/` & `src/index.css`** (`10` stylesheets) — Ordered `@layer` cascade (`globals`, `dark-theme`, `tactile-components`, `satin-controls`, `visual-craft`, `hybrid-glass` `<= 220L`, `satin-surface`, `a4-and-editor`), plus strictly isolated lazy `ai-acrylic.css` (`<= 220L`, imported only by `ClinicalAiAssistantPanel.tsx`).
- **`src/__tests__/`** — Deterministic client Vitest suites (live counts in [`.context/context.md`](../.context/context.md); excluded from production bundle).

## Global Invariants

- **Offline SPA Isolation:** Never import `@google/genai`, `firebase-admin`, `hono`, `busboy`, `mammoth`, `express`, `dotenv`, or `motion` inside `src/`. Keep `src/**/*.{ts,tsx} <= 600` lines, `src/styles/hybrid-glass.css <= 220` lines, and `src/styles/ai-acrylic.css <= 220` lines (never imported in `src/index.css`).
- **Single-Source Physical `FolhaA4` (`794×1123 px`):** Screen preview, `window.print()`, and `html2canvas-pro` -> `jsPDF` export share `FolhaA4.tsx` + `DocumentoClinico.tsx` + `ReceitaViaShell.tsx` (`#FFFFFF` background, dark ink, zero responsive `sm:`/`md:` or `dark:` classes inside the sheet).
- **Clinical Safety Locks (YMYL):** `"Sem peso, sem dose"` across pediatrics, emergency protocols, `EPARADA`, `BIC`, and A2UI cards; mg formatted with decimal comma and zero thousands separators (`"1000 mg"`, `"7,5 mg"`); ICD-10 printed on certificates strictly when `authorizedByPatient === true` (CFM `2.381/2024`); 3 segregated sanitary regimes (`simples`, `antimicrobiano` RDC 471/2021, `controle_especial` Portaria 344/98) with `.no-print` notification warnings; local dates exclusively via `dataLocalISO`; cross-patient A2UI origin lock (`a2uiCardOrigin.ts`); historical reprint watermarks/guards (`HistoricalReprintGuardBanner.tsx`).
- **Icons & XSS Defense:** Render icons exclusively through `<Icon name="..." />` (offline WOFF2 subset); sanitize HTML exclusively via `src/utils/sanitizeHtml.ts` (zero runtime `dompurify` in `src/`).

## Global Side Effects

- **Browser Storage:** Writes session/config keys (`prescmed_*`) to `localStorage`, active encounter pointer (`prescmed_active_encounter_id_v3`) to `sessionStorage`, and 7 tables to IndexedDB `PresCMed_DB` (`Dexie v5`).
- **Window Event Bus & Concurrency:** Dispatches/listens to `prescmed:*` `CustomEvent`s (`patient-context-switch`, `vault-outbox-changed`, `hospital-beds-synced`, `active-consultation-cleared`, `doctor-profile-synced`, `work-contexts-synced`, `prescription-models-synced`, `cancel-pending-autosaves`, `abort-ai-streams`, `clinical-data-cleared`, `storage-quota-exceeded`, `db-versionchange`), `BroadcastChannel("prescmed-vault-lock")`, `navigator.locks("prescmed-vault-sync")`, and History API `pushState`/`popstate`.
- **Optional Lazy Network:** Loads Firebase Auth/Firestore only when signed in / opt-in enabled; calls `/api/v1/ai/*` only when online, authenticated, and `aiCloudProcessing === true`.

## System Verification

- Run: `npm run verify` (`check`, `lint`, `test`, `build`, `verify:dist`)
- Run: `npm run design:lint`
