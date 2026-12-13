import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "../app.js";
import type { AppCheckVerifier, AuthVerifier, DecodedAuthUser } from "../services/firebaseAdmin.js";
import { ApiError } from "./errors.js";

export interface AuthMiddlewareOptions {
  authVerifier: AuthVerifier;
  appCheckVerifier: AppCheckVerifier;
  appCheckEnforce: boolean;
  requireAiConsent?: boolean;
}

function extractErrorCode(err: unknown): string {
  if (!err || typeof err !== "object") return "";
  const code = (err as { code?: unknown }).code;
  return typeof code === "string" ? code : "";
}

/**
 * Valida Firebase ID Token (`checkRevoked: true`), `email_verified`, App Check e opt-in LGPD IA.
 */
export function authMiddleware(options: AuthMiddlewareOptions): MiddlewareHandler<AppEnv> {
  const {
    authVerifier,
    appCheckVerifier,
    appCheckEnforce,
    requireAiConsent = false,
  } = options;

  return async (c, next) => {
    const authHeader = c.req.header("Authorization") ?? "";
    const match = /^Bearer\s+([^\s]+)$/i.exec(authHeader.trim());
    if (!match?.[1]) {
      throw new ApiError(401, "UNAUTHENTICATED", "Autenticação Google obrigatória.");
    }

    let decoded: DecodedAuthUser;
    try {
      decoded = await authVerifier.verifyIdToken(match[1], true);
    } catch (error) {
      const code = extractErrorCode(error);
      if (code === "auth/id-token-revoked") {
        throw new ApiError(
          401,
          "TOKEN_REVOKED",
          "Sua sessão foi encerrada. Faça login novamente.",
        );
      }
      throw new ApiError(401, "UNAUTHENTICATED", "Token de autenticação inválido ou expirado.");
    }

    if (decoded.email_verified !== true) {
      throw new ApiError(
        403,
        "EMAIL_UNVERIFIED",
        "Verifique o e-mail da sua conta Google para usar o assistente.",
      );
    }

    if (appCheckEnforce) {
      const appCheckToken = c.req.header("X-Firebase-AppCheck")?.trim();
      if (!appCheckToken) {
        throw new ApiError(401, "APP_CHECK_FAILED", "Validação de integridade do app ausente.");
      }
      try {
        await appCheckVerifier.verifyToken(appCheckToken);
      } catch {
        throw new ApiError(401, "APP_CHECK_FAILED", "Token do Firebase App Check inválido.");
      }
    }

    if (requireAiConsent) {
      const consentHeader = c.req.header("X-Prescmed-Ai-Consent")?.trim();
      if (consentHeader !== "granted") {
        throw new ApiError(
          403,
          "CONSENT_REQUIRED",
          "Aceite o processamento de IA nas configurações LGPD antes de continuar.",
        );
      }
    }

    c.set("uid", decoded.uid);
    await next();
  };
}
