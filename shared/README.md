# `shared/` — Cross-Boundary AI & A2UI Contracts (EGM Blueprint)

## Overview

Pure TypeScript contract boundary shared between the offline-first SPA ([`src/`](../src/README.md)) and the optional BFF ([`server/`](../server/README.md)). Contains zero runtime Node, DOM, Firebase, or third-party imports (including zero Zod imports — all runtime Zod schemas live strictly inside `server/`).

## Interface

- [`./contracts/ai.ts`](./contracts/ai.ts) (`388` lines) — Single source of shared constants and TypeScript interfaces:
  - **Runtime Constants:** `AI_LIMITS` (`MAX_UPLOAD_BYTES = 15 MiB`, `MAX_DOCX_UNCOMPRESSED_BYTES = 20 MiB`, `MAX_AUDIO_BYTES = 10 MiB`, `MAX_AUDIO_SECONDS = 120`, `MAX_HISTORY_TURNS = 10`, `MAX_HISTORY_CHARS = 24_000`) and `CERTIFICATE_PERIOD_OPTIONS` (`6` canonical `pt-BR` options).
  - **Auth, Quota & Error Types:** `PlanTier`, `AiErrorCode` (`13` codes), `AiErrorResponse`, `AiEntitlementsResponse`, `AiTokenUsage`.
  - **SSE & Grounding Types:** `AiReasoningMode`, `AiChatSurface` (`"nuwa_global" | "hospital_bed"`), `AiCitationTier`, `AiStreamStatusPhase`, `AiPrescriptionEditMode`, `AiGroundingSource`, `AiGroundingCitation`, `AiSseEvent` (`9` discriminated frame variants).
  - **8 A2UI Card Payloads (`A2uiCardPayload` union):** `PrescriptionDraftCardPayload`, `ExamOrderCardPayload`, `CertificateReferralCardPayload` (`CertificateDraftData.includeCID: false` literal), `FreeDocumentA4CardPayload`, `DocumentImportCardPayload`, `SusFormDraftCardPayload` (`AiSusDocumentId` covering `9` SUS forms), `HospitalActionCardPayload`, and `ClinicalScoreCardPayload`.
  - **Request / Response Contracts:** `AiChatTurnStep`, `AiClinicalContextSummary` (zero-PII summary), `AiChatStreamRequest`, `AiTranscribeResponse`, `AiImportDocumentResponse`.

## Invariants

- **Zero Runtime Dependencies:** Never import Node built-ins, browser DOM globals, `@google/genai`, `firebase`, `zod`, or `src/` modules inside `shared/contracts/ai.ts`.
- **Bundle Routing (`vite.config.ts:resolvePwaManualChunk`):** `shared/contracts/ai` is mapped to `clinical-catalogs` so `ClinicalAiAssistantPanel` stays isolated inside the lazy `ai-assistant` chunk without leaking into `dist/sw.js`.
- **CFM Confidentiality at Type Level:** `CertificateDraftData` enforces literal `includeCID: false` so AI-proposed medical certificates can never auto-enable ICD-10 printing.

## Side Effects

- None (compile-time types and frozen constant objects only).

## Verification

- Run: `npm run lint && npm --prefix server run lint`
- Run: `npx biome lint shared/ server/src/`
