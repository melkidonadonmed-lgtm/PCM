import type { Hono } from "hono";
import type { AiSseEvent } from "../../../shared/contracts/ai.js";
import type { AppEnv } from "../app.js";
import type { ServerEnv } from "../config/env.js";
import { authMiddleware } from "../middleware/auth.js";
import { ApiError, toAiErrorResponse } from "../middleware/errors.js";
import { parseChatStreamRequest } from "../services/chatToolSchemas.js";
import type { AppCheckVerifier, AuthVerifier } from "../services/firebaseAdmin.js";
import { type ChatAiService, resolveChatModel } from "../services/geminiChatService.js";
import { hashUidForLog, type StructuredLogger } from "../services/logger.js";
import type { QuotaService } from "../services/quotaService.js";

export interface ChatRoutesDeps {
  env: ServerEnv;
  authVerifier: AuthVerifier;
  appCheckVerifier: AppCheckVerifier;
  quotaService: QuotaService;
  logger: StructuredLogger;
  chatService: ChatAiService;
}

const SSE_HEARTBEAT_INTERVAL_MS = 15_000;
const MAX_JSON_BODY_BYTES = 128 * 1024;

function formatSseFrame(ev: AiSseEvent): string {
  return `event: ${ev.event}\ndata: ${JSON.stringify(ev.data)}\n\n`;
}

/**
 * Registra `POST /api/v1/ai/chat/stream` com SSE direto (zero buffering, heartbeat 15s),
 * janela stateless (`store: false`), cota atômica `Reserve -> Commit / Refund` e logs zero-PHI.
 */
export function registerChatRoutes(app: Hono<AppEnv>, deps: ChatRoutesDeps): void {
  const { env, authVerifier, appCheckVerifier, quotaService, logger, chatService } = deps;

  const protectedAiMiddleware = authMiddleware({
    authVerifier,
    appCheckVerifier,
    appCheckEnforce: env.appCheckEnforce,
    requireAiConsent: true,
  });

  app.post("/api/v1/ai/chat/stream", protectedAiMiddleware, async (c) => {
    const startMs = Date.now();
    const requestId = c.get("requestId");
    const uid = c.get("uid");
    if (!uid) {
      throw new ApiError(401, "UNAUTHENTICATED", "Usuário não autenticado.");
    }

    const rawText = await c.req.text();
    if (Buffer.byteLength(rawText, "utf8") > MAX_JSON_BODY_BYTES) {
      throw new ApiError(413, "PAYLOAD_TOO_LARGE", "Payload de mensagem excede limite permitido.");
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      throw new ApiError(400, "VALIDATION_ERROR", "JSON inválido no corpo da requisição.");
    }

    const chatRequest = parseChatStreamRequest(parsedJson);
    const costUnits = chatRequest.reasoningMode === "deep" ? 2 : 1;
    const effectiveModel = resolveChatModel(chatRequest);
    const reservation = await quotaService.reserveQuota(uid, {
      useGrounding: Boolean(chatRequest.enableGrounding),
      costUnits,
    });

    const encoder = new TextEncoder();
    const reqSignal = c.req.raw.signal;
    const streamAbortController = new AbortController();
    const onReqAbort = () => streamAbortController.abort();
    if (reqSignal.aborted) {
      streamAbortController.abort();
    } else {
      reqSignal.addEventListener("abort", onReqAbort, { once: true });
    }
    let committed = false;
    let settlingQuota = false;

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let closed = false;

        const safeEnqueue = (chunk: string) => {
          if (closed || streamAbortController.signal.aborted) return;
          try {
            controller.enqueue(encoder.encode(chunk));
          } catch {
            closed = true;
          }
        };

        const heartbeatTimer = setInterval(() => {
          safeEnqueue(": ping\n\n");
        }, SSE_HEARTBEAT_INTERVAL_MS);
        if (typeof heartbeatTimer.unref === "function") {
          heartbeatTimer.unref();
        }

        try {
          safeEnqueue(
            formatSseFrame({
              event: "session",
              data: { sessionId: chatRequest.sessionId },
            }),
          );

          const result = await chatService.streamClinicalChat(
            chatRequest,
            (ev) => {
              safeEnqueue(formatSseFrame(ev));
            },
            streamAbortController.signal,
          );

          if (streamAbortController.signal.aborted) {
            if (!committed && !settlingQuota) {
              settlingQuota = true;
              await quotaService.refundQuota(reservation);
            }
            return;
          }

          settlingQuota = true;
          await quotaService.commitQuota(reservation, {
            inputTokens: result.usage.inputTokens,
            outputTokens: result.usage.outputTokens,
          });
          committed = true;

          safeEnqueue(
            formatSseFrame({
              event: "done",
              data: { finishReason: result.finishReason },
            }),
          );

          logger.info({
            event: "ai_chat_stream",
            requestId,
            uidHash: hashUidForLog(uid),
            method: "POST",
            route: c.req.path,
            statusCode: 200,
            model: effectiveModel,
            planTier: reservation.planTier,
            inputTokens: result.usage.inputTokens,
            outputTokens: result.usage.outputTokens,
            latencyMs: Date.now() - startMs,
          });
        } catch (err) {
          if (!committed && !settlingQuota) {
            settlingQuota = true;
            await quotaService.refundQuota(reservation);
          }
          const mapped = toAiErrorResponse(err, requestId);
          logger.warn({
            event: "ai_chat_stream_error",
            requestId,
            uidHash: hashUidForLog(uid),
            method: "POST",
            route: c.req.path,
            statusCode: mapped.status,
            model: effectiveModel,
            code: mapped.body.error.code,
          });
          safeEnqueue(
            formatSseFrame({
              event: "error",
              data: mapped.body.error,
            }),
          );
        } finally {
          clearInterval(heartbeatTimer);
          reqSignal.removeEventListener("abort", onReqAbort);
          if (!closed) {
            closed = true;
            try {
              controller.close();
            } catch {
              // Ignora stream já fechado
            }
          }
        }
      },
      async cancel() {
        streamAbortController.abort();
        reqSignal.removeEventListener("abort", onReqAbort);
        if (!committed && !settlingQuota) {
          settlingQuota = true;
          await quotaService.refundQuota(reservation);
        }
      },
    });

    return c.newResponse(stream, 200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
  });
}
