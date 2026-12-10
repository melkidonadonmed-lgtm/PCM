import { Hono } from "hono";
import type { ServerEnv } from "./config/env.js";
import { authMiddleware } from "./middleware/auth.js";
import { strictCorsMiddleware } from "./middleware/cors.js";
import { ApiError, toAiErrorResponse } from "./middleware/errors.js";
import { securityHeadersMiddleware } from "./middleware/securityHeaders.js";
import { registerChatRoutes } from "./routes/chatRoutes.js";
import { registerMultimodalRoutes } from "./routes/multimodalRoutes.js";
import type { AppCheckVerifier, AuthVerifier } from "./services/firebaseAdmin.js";
import { type ChatAiService, createGeminiChatService } from "./services/geminiChatService.js";
import {
  createGeminiMultimodalService,
  type MultimodalAiService,
} from "./services/geminiMultimodalService.js";
import { hashUidForLog, type StructuredLogger } from "./services/logger.js";
import type { QuotaService } from "./services/quotaService.js";

export interface AppVariables {
  requestId: string;
  uid?: string;
}

export type AppEnv = {
  Variables: AppVariables;
};

export interface AppDependencies {
  env: ServerEnv;
  authVerifier: AuthVerifier;
  appCheckVerifier: AppCheckVerifier;
  quotaService: QuotaService;
  logger: StructuredLogger;
  multimodalService?: MultimodalAiService;
  chatService?: ChatAiService;
}

/**
 * Constrói a aplicação Hono `prescmed-api` com middlewares de segurança, Auth, CORS e cotas.
 */
export function createApp(deps: AppDependencies): Hono<AppEnv> {
  const { env, authVerifier, appCheckVerifier, quotaService, logger } = deps;
  const multimodalService =
    deps.multimodalService ?? createGeminiMultimodalService(env.geminiApiKey);
  const chatService = deps.chatService ?? createGeminiChatService(env.geminiApiKey);
  const app = new Hono<AppEnv>();

  app.use("*", securityHeadersMiddleware());
  app.use("/api/*", strictCorsMiddleware(env.corsAllowedOrigins));

  app.use("*", async (c, next) => {
    const start = Date.now();
    await next();
    if (c.error) {
      return;
    }
    const uid = c.get("uid");
    logger.info({
      event: "http_request",
      requestId: c.get("requestId"),
      ...(uid ? { uidHash: hashUidForLog(uid) } : {}),
      method: c.req.method,
      route: c.req.path,
      statusCode: c.res.status,
      latencyMs: Date.now() - start,
    });
  });

  app.get("/health", (c) => c.text("ok\n", 200));

  app.get("/api/v1/health", (c) =>
    c.json({ status: "ok", service: "prescmed-api", projectId: env.firebaseProjectId }, 200),
  );

  app.get(
    "/api/v1/ai/entitlements",
    authMiddleware({
      authVerifier,
      appCheckVerifier,
      appCheckEnforce: env.appCheckEnforce,
      requireAiConsent: false,
    }),
    async (c) => {
      const uid = c.get("uid");
      if (!uid) {
        throw new ApiError(401, "UNAUTHENTICATED", "Usuário não autenticado.");
      }
      const entitlements = await quotaService.getEntitlements(uid);
      return c.json(entitlements, 200);
    },
  );

  registerMultimodalRoutes(app, {
    env,
    authVerifier,
    appCheckVerifier,
    quotaService,
    logger,
    multimodalService,
  });

  registerChatRoutes(app, {
    env,
    authVerifier,
    appCheckVerifier,
    quotaService,
    logger,
    chatService,
  });

  app.notFound((c) => {
    const { status, body } = toAiErrorResponse(
      new ApiError(404, "VALIDATION_ERROR", "Rota não encontrada."),
      c.get("requestId"),
    );
    return c.json(body, status);
  });

  app.onError((err, c) => {
    const requestId = c.get("requestId");
    const uid = c.get("uid");
    const mapped = toAiErrorResponse(err, requestId);

    logger.warn({
      event: "http_error",
      requestId,
      ...(uid ? { uidHash: hashUidForLog(uid) } : {}),
      method: c.req.method,
      route: c.req.path,
      statusCode: mapped.status,
      code: mapped.body.error.code,
    });

    if (mapped.body.error.retryAfterSec !== undefined) {
      c.header("Retry-After", String(mapped.body.error.retryAfterSec));
    }
    return c.json(mapped.body, mapped.status);
  });

  return app;
}
