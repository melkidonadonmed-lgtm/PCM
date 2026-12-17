import type { Hono } from "hono";
import mammoth from "mammoth";
import {
  AI_LIMITS,
  type AiImportDocumentResponse,
  type AiTranscribeResponse,
} from "../../../shared/contracts/ai.js";
import type { AppEnv } from "../app.js";
import type { ServerEnv } from "../config/env.js";
import { authMiddleware } from "../middleware/auth.js";
import { ApiError } from "../middleware/errors.js";
import { validateDocumentImportResult } from "../services/documentImportValidator.js";
import type { AppCheckVerifier, AuthVerifier } from "../services/firebaseAdmin.js";
import {
  GEMINI_CLINICAL_MODEL,
  GEMINI_TRANSCRIBE_MODEL,
  type MultimodalAiService,
} from "../services/geminiMultimodalService.js";
import { hashUidForLog, type StructuredLogger } from "../services/logger.js";
import type { QuotaService } from "../services/quotaService.js";
import {
  detectAudioMediaType,
  detectDocumentMediaType,
  sanitizeFilename,
} from "../utils/mediaValidation.js";
import { parseSingleFileMultipart } from "../utils/multipartUpload.js";

export interface MultimodalRoutesDeps {
  env: ServerEnv;
  authVerifier: AuthVerifier;
  appCheckVerifier: AppCheckVerifier;
  quotaService: QuotaService;
  logger: StructuredLogger;
  multimodalService: MultimodalAiService;
}

function parseOptionalDurationSec(raw?: string): number | undefined {
  if (!raw?.trim()) return undefined;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > AI_LIMITS.MAX_AUDIO_SECONDS) {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      `Duração de áudio inválida (máximo permitido: ${AI_LIMITS.MAX_AUDIO_SECONDS} segundos).`,
    );
  }
  return Math.round(parsed * 10) / 10;
}

/**
 * Registra endpoints multimodais da Etapa 3:
 * - `POST /api/v1/ai/import-document` (`<= 15 MB`, magic bytes + ZIP-bomb guard DOCX `<= 20 MB`)
 * - `POST /api/v1/ai/transcribe` (`<= 10 MB`, `<= 120s`, `gemini-3.5-transcribe` `v1beta`)
 */
export function registerMultimodalRoutes(app: Hono<AppEnv>, deps: MultimodalRoutesDeps): void {
  const { env, authVerifier, appCheckVerifier, quotaService, logger, multimodalService } = deps;

  const protectedAiMiddleware = authMiddleware({
    authVerifier,
    appCheckVerifier,
    appCheckEnforce: env.appCheckEnforce,
    requireAiConsent: true,
  });

  app.post("/api/v1/ai/import-document", protectedAiMiddleware, async (c) => {
    const startMs = Date.now();
    const uid = c.get("uid");
    if (!uid) {
      throw new ApiError(401, "UNAUTHENTICATED", "Usuário não autenticado.");
    }

    const uploaded = await parseSingleFileMultipart(c.req.raw, {
      maxBytes: AI_LIMITS.MAX_UPLOAD_BYTES,
    });
    const media = await detectDocumentMediaType(uploaded.buffer, uploaded.declaredMime);

    let plainText: string | undefined;
    if (media.kind === "docx") {
      let extractedText = "";
      try {
        const extracted = await mammoth.extractRawText({ buffer: uploaded.buffer });
        extractedText = extracted.value?.trim() ?? "";
      } catch {
        throw new ApiError(
          415,
          "UNSUPPORTED_MEDIA_TYPE",
          "Conteúdo XML interno do arquivo DOCX está corrompido ou ilegível.",
        );
      }
      plainText = extractedText;
      if (!plainText) {
        throw new ApiError(
          400,
          "VALIDATION_ERROR",
          "O documento DOCX não possui texto legível extraível.",
        );
      }
    } else if (media.kind === "text") {
      plainText = new TextDecoder("utf-8", { fatal: true }).decode(uploaded.buffer).trim();
    }

    const sourceLabel = sanitizeFilename(uploaded.filename || uploaded.fields.sourceLabel);
    const reservation = await quotaService.reserveQuota(uid, { useGrounding: false });

    try {
      const aiResult = await multimodalService.extractClinicalDocument({
        kind: media.kind,
        mimeType: media.mimeType,
        ...(media.kind === "pdf" || media.kind === "image" ? { buffer: uploaded.buffer } : {}),
        ...(plainText !== undefined ? { plainText } : {}),
      });

      const card = validateDocumentImportResult(aiResult.rawJson, {
        sourceLabel,
        sourcePlainText: plainText,
      });

      if (c.req.raw.signal.aborted) {
        await quotaService.refundQuota(reservation);
        return c.body(null, 499 as never);
      }

      await quotaService.commitQuota(reservation, {
        inputTokens: aiResult.usage.inputTokens,
        outputTokens: aiResult.usage.outputTokens,
      });

      logger.info({
        event: "ai_import_document",
        requestId: c.get("requestId"),
        uidHash: hashUidForLog(uid),
        method: c.req.method,
        route: c.req.path,
        statusCode: 200,
        model: GEMINI_CLINICAL_MODEL,
        planTier: reservation.planTier,
        inputTokens: aiResult.usage.inputTokens,
        outputTokens: aiResult.usage.outputTokens,
        latencyMs: Date.now() - startMs,
      });

      const body: AiImportDocumentResponse = {
        card,
        usage: aiResult.usage,
      };
      return c.json(body, 200);
    } catch (err) {
      await quotaService.refundQuota(reservation);
      throw err;
    }
  });

  app.post("/api/v1/ai/transcribe", protectedAiMiddleware, async (c) => {
    const startMs = Date.now();
    const uid = c.get("uid");
    if (!uid) {
      throw new ApiError(401, "UNAUTHENTICATED", "Usuário não autenticado.");
    }

    const uploaded = await parseSingleFileMultipart(c.req.raw, {
      maxBytes: AI_LIMITS.MAX_AUDIO_BYTES,
    });
    const durationSec = parseOptionalDurationSec(uploaded.fields.durationSec);
    const audioMedia = detectAudioMediaType(uploaded.buffer, uploaded.declaredMime);

    const reservation = await quotaService.reserveQuota(uid, { useGrounding: false });

    try {
      const result = await multimodalService.transcribeClinicalAudio({
        mimeType: audioMedia.mimeType,
        buffer: uploaded.buffer,
      });

      if (c.req.raw.signal.aborted) {
        await quotaService.refundQuota(reservation);
        return c.body(null, 499 as never);
      }

      await quotaService.commitQuota(reservation, {
        inputTokens: result.usage.inputTokens,
        outputTokens: result.usage.outputTokens,
      });

      logger.info({
        event: "ai_transcribe",
        requestId: c.get("requestId"),
        uidHash: hashUidForLog(uid),
        method: c.req.method,
        route: c.req.path,
        statusCode: 200,
        model: GEMINI_TRANSCRIBE_MODEL,
        planTier: reservation.planTier,
        inputTokens: result.usage.inputTokens,
        outputTokens: result.usage.outputTokens,
        latencyMs: Date.now() - startMs,
      });

      const body: AiTranscribeResponse = {
        text: result.text,
        ...(durationSec !== undefined ? { durationSec } : {}),
        languageCode: "pt-BR",
      };
      return c.json(body, 200);
    } catch (err) {
      await quotaService.refundQuota(reservation);
      throw err;
    }
  });
}
