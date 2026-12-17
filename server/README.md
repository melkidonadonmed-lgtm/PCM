# `server/` — BFF `prescmed-api` (EGM Blueprint)

## Overview

Optional isolated Backend-for-Frontend (`prescmed-api`) powering the **Nüwa** clinical AI assistant (`Alt+N`), `#hospital/ia`, multimodal clinical document import, and `pt-BR` clinical audio dictation. Runs on Node 24 LTS + Hono (`5.0.1`) + `@google/genai` (`3.9.0`) + `firebase-admin` (`14.6.0`), compiled via [`tsconfig.server.json`](../tsconfig.server.json) and deployed independently to Cloud Run (`southamerica-east1`) via [`cloudbuild-api.yaml`](../cloudbuild-api.yaml).

The offline-first SPA in [`src/`](../src/README.md) must never import from `server/`. Shared TypeScript contracts live exclusively in [`shared/contracts/ai.ts`](../shared/README.md).

## Interface

### HTTP Endpoints (`src/app.ts:createApp`)

- `GET /health` (`src/app.ts`) — Plain-text liveness probe (`"ok\n"`), behind `securityHeadersMiddleware`.
- `GET /api/v1/health` (`src/app.ts`) — JSON service probe (`{ status, service, projectId }`), behind `securityHeadersMiddleware` + `strictCorsMiddleware`.
- `GET /api/v1/ai/entitlements` (`src/app.ts`) — Authenticated plan tier and quota status (`AiEntitlementsResponse`); requires Firebase ID token (`authMiddleware({ requireAiConsent: false })`).
- `POST /api/v1/ai/chat/stream` (`src/routes/chatRoutes.ts:registerChatRoutes`) — Stateless SSE chat streaming (`text/event-stream`, 15 s `: ping` heartbeat, max 128 KiB JSON body); requires Firebase Auth + `X-Prescmed-Ai-Consent: granted`.
- `POST /api/v1/ai/import-document` (`src/routes/multimodalRoutes.ts:registerMultimodalRoutes`) — Single-file multipart upload (`<= 15 MiB`: PDF, PNG, JPEG, WebP, HEIC/HEIF, DOCX, UTF-8 TXT) returning verified A2UI extraction (`AiImportDocumentResponse`); requires Auth + AI consent.
- `POST /api/v1/ai/transcribe` (`src/routes/multimodalRoutes.ts:registerMultimodalRoutes`) — Single-file audio dictation (`<= 10 MiB`, `<= 120 s`: WebM, OGG, WAV, MP4/M4A, FLAC, MP3, AAC) returning `pt-BR` transcript (`AiTranscribeResponse`); requires Auth + AI consent.

### Internal Subsystems (`src/`)

- `src/index.ts` — Server bootstrap (`loadEnv`, `getFirebaseAdminServices`, `FirestoreQuotaService`, `createApp`) and graceful `SIGTERM`/`SIGINT` shutdown (`shutdown`, 10 s force-exit timeout).
- `src/config/env.ts` — Zod environment validation (`envSchema`, `loadEnv`, `ServerEnv`: `PORT`, `NODE_ENV`, `FIREBASE_PROJECT_ID`, `CORS_ALLOWED_ORIGINS`, `APP_CHECK_ENFORCE`, `GEMINI_API_KEY`, `FOUNDER_UIDS`).
- `src/middleware/` — `securityHeadersMiddleware` (`securityHeaders.ts`), `strictCorsMiddleware` (`cors.ts`), `authMiddleware` (`auth.ts`), and `ApiError` / `toAiErrorResponse` (`errors.ts`).
- `src/data/clinicalCatalogIndex.ts` — Read-only NFD accent-insensitive search over `src/data/generatedCatalogIndex.json` (`57` protocols, `6` emergency protocols, `610` meds, `50` pediatric meds, `9` SUS forms, `114` scores; regenerated via `npm run catalog:build`).
- `src/services/geminiChatService.ts` — Stateless Gemini 4 loop (`createGeminiChatService`, `resolveChatModel`: `gemini-4-hydrogen` fast / `gemini-4-neon` deep `costUnits=2`), 5 catalog lookup tools + 8 A2UI tool declarations (`src/services/chatToolSchemas.ts`).
- `src/services/geminiMultimodalService.ts` — Document extraction (`gemini-4-hydrogen`) and `pt-BR` ASR (`gemini-3.5-transcribe` on `v1beta` with `CLINICAL_ASR_VOCABULARY`).
- `src/services/documentImportValidator.ts` — Strict Zod + literal `sourceQuote` grounding, unit/decimal mismatch guards (`hasClinicalUnitMismatch`, `hasDecimalFactorMismatch`), and pediatric `< 12y` weight lock.
- `src/services/evidenceAllowlist.ts` — Anti-SSRF HTTPS allowlist (`classifyClinicalCitationUrl`, `resolveAndFilterCitations`: `30` Tier 1 guideline + `20` Tier 2 peer-reviewed domains + `vertexaisearch.cloud.google.com` `HEAD` redirect resolution).
- `src/services/quotaService.ts` — Atomic `Reserve / Commit / Refund` quota engine (`FirestoreQuotaService`, `InMemoryQuotaService`, `PLAN_QUOTA_LIMITS`: `free` 60/mo, `pro` 1500/mo, `founder` 10000/mo).
- `src/services/firebaseAdmin.ts` & `src/services/logger.ts` — Admin SDK initialization (`getFirebaseAdminServices`) and zero-PHI JSON logging (`createStructuredLogger`, `hashUidForLog`).
- `src/utils/` — Streaming `busboy` parser (`multipartUpload.ts:parseSingleFileMultipart`), magic-byte sniffing (`mediaValidation.ts`), and DOCX ZIP-bomb guard (`zipBombGuard.ts:validateDocxArchive`, `<= 20 MiB` uncompressed, `<= 100:1` ratio).

## Invariants

- **Zero Retention (`store: false`):** Every Gemini `interactions.create` call sets `store: false` and reconstructs all model-emitted `Interactions.Step[]` in exact `ev.index` order (preserving `ThoughtStep.signature`, `GoogleSearch*` signatures, `ModelOutputStep`, and 1-to-1 `FunctionResultStep`).
- **Auth, Consent & Origin Isolation:** Every `/api/v1/ai/*` route verifies Firebase ID token revocation (`checkRevoked: true`) and `email_verified === true`; AI execution routes enforce `X-Prescmed-Ai-Consent: granted`; unlisted `Origin` headers fail closed with `403` and zero CORS headers; `APP_CHECK_ENFORCE` defaults to `true` in `production` (override via env).
- **Clinical YMYL Server Gates:** Certificates hardcode `includeCID: false` with CID-10 redaction (`redactCid10Codes`); `propose_prescription_draft` strips notification/talonário text (`stripNotificationMentions`) and downgrades unverified `curated_protocol` citations; `propose_sus_form` drops unanchored objective fields (`renalCreatinine`, `renalEtfg`, `sinanNumber`, `symptomsStartDate`, `gynecologyDum`) and strips `lmeResponsibleName`; multimodal extraction drops any field lacking a surviving `sourceQuote`.
- **Zero-PHI Observability:** Structured logs allowlist 13 metadata keys (`uidHash` = 12-hex SHA-256 prefix) and never log clinical text, patient identifiers, or raw prompts.
- **Dependency Isolation:** `tsconfig.server.json` includes only `server/**/*.ts` and `shared/**/*.ts` (excludes `src/`).

## Side Effects

- **Firestore Admin SDK:** Reads `users/{uid}/entitlements/current`; transactionally reads and writes `users/{uid}/ai_usage/{YYYY-MM}` (client writes denied in [`firestore.rules`](../firestore.rules)).
- **Outbound Network:** Calls Google GenAI API (`gemini-4-hydrogen`, `gemini-4-neon`, `gemini-3.5-transcribe`), Firebase Auth/App Check verification APIs, and `HEAD` (`redirect: "manual"`, 2500 ms timeout, max 8) exclusively to `vertexaisearch.cloud.google.com` for grounding citation verification.
- **Process / Stdout:** Emits zero-PHI JSON telemetry lines to `console.log`/`console.warn` and binds HTTP listener on `0.0.0.0:${PORT}`.

## Verification

- Run: `npm run verify:server` (`npm --prefix server run lint && npm --prefix server run test`)
- Regenerate catalog index after editing `src/data/`: `npm run catalog:build`
