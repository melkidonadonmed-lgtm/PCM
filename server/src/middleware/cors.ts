import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "../app.js";
import { ApiError } from "./errors.js";

/**
 * Middleware de CORS estrito por allowlist: origens desconhecidas recebem 403 sem header CORS.
 */
export function strictCorsMiddleware(allowedOrigins: readonly string[]): MiddlewareHandler<AppEnv> {
  const allowlist = new Set(allowedOrigins);

  return async (c, next) => {
    const origin = c.req.header("Origin")?.trim();
    if (!origin) {
      await next();
      return;
    }

    if (!allowlist.has(origin)) {
      throw new ApiError(403, "VALIDATION_ERROR", "Origem não autorizada para acessar esta API.");
    }

    c.header("Access-Control-Allow-Origin", origin);
    c.header("Vary", "Origin");
    c.header(
      "Access-Control-Allow-Headers",
      "Authorization, Content-Type, X-Firebase-AppCheck, X-Prescmed-Ai-Consent, X-Request-Id",
    );
    c.header("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
    c.header("Access-Control-Max-Age", "600");

    if (c.req.method === "OPTIONS") {
      return c.body(null, 204);
    }

    await next();
  };
}
