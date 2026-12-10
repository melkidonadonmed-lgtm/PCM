import { randomUUID } from "node:crypto";
import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "../app.js";

const VALID_REQUEST_ID = /^[a-zA-Z0-9._-]{1,64}$/;

/**
 * Aplica cabeçalhos de segurança obrigatórios e `X-Request-Id` validado em todas as respostas da API.
 */
export function securityHeadersMiddleware(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const incomingId = c.req.header("X-Request-Id")?.trim();
    const requestId = incomingId && VALID_REQUEST_ID.test(incomingId) ? incomingId : randomUUID();
    c.set("requestId", requestId);

    await next();

    c.header("X-Content-Type-Options", "nosniff");
    c.header("X-Frame-Options", "DENY");
    c.header("Referrer-Policy", "no-referrer");
    c.header("X-Request-Id", requestId);
    if (c.req.path.startsWith("/api/") && !c.res.headers.has("Cache-Control")) {
      c.header("Cache-Control", "no-store");
    }
  };
}
