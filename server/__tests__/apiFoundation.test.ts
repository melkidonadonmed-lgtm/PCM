import type { Firestore } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";
import type { AiEntitlementsResponse, AiErrorResponse } from "../../shared/contracts/ai.js";
import { createApp } from "../src/app.js";
import { loadEnv } from "../src/config/env.js";
import { authMiddleware } from "../src/middleware/auth.js";
import { ApiError } from "../src/middleware/errors.js";
import { createStructuredLogger, hashUidForLog } from "../src/services/logger.js";
import { FirestoreQuotaService, InMemoryQuotaService } from "../src/services/quotaService.js";

function createTestDeps(overrides?: {
  appCheckEnforce?: boolean;
  verifyIdToken?: (token: string, checkRevoked: boolean) => Promise<{ uid: string; email_verified?: boolean }>;
  verifyAppCheck?: (token: string) => Promise<{ appId: string }>;
  founderUids?: string;
}) {
  const logs: string[] = [];
  const env = loadEnv({
    NODE_ENV: "test",
    FIREBASE_PROJECT_ID: "agent-md-506215",
    CORS_ALLOWED_ORIGINS: "https://precmed.web.app,http://localhost:3001",
    APP_CHECK_ENFORCE: overrides?.appCheckEnforce ? "true" : "false",
    FOUNDER_UIDS: overrides?.founderUids ?? "founder-uid-1",
  });
  const quotaService = new InMemoryQuotaService(env.founderUids);
  const logger = createStructuredLogger((line) => logs.push(line));
  const authVerifier = {
    verifyIdToken:
      overrides?.verifyIdToken ??
      (async (token: string) => {
        if (token === "revoked-token") {
          const err = new Error("Token revoked") as Error & { code?: string };
          err.code = "auth/id-token-revoked";
          throw err;
        }
        if (token === "unverified-token") {
          return { uid: "user-unverified", email_verified: false };
        }
        if (token === "valid-token") {
          return { uid: "user-123", email_verified: true };
        }
        if (token === "founder-token") {
          return { uid: "founder-uid-1", email_verified: true };
        }
        throw new Error("Invalid token");
      }),
  };
  const appCheckVerifier = {
    verifyToken:
      overrides?.verifyAppCheck ??
      (async (token: string) => {
        if (token === "valid-app-check") {
          return { appId: "app-1" };
        }
        throw new Error("Invalid app check");
      }),
  };

  const app = createApp({
    env,
    authVerifier,
    appCheckVerifier,
    quotaService,
    logger,
  });

  // Rota auxiliar para validar requireAiConsent: true do authMiddleware
  app.get(
    "/api/v1/ai/consent-probe",
    authMiddleware({
      authVerifier,
      appCheckVerifier,
      appCheckEnforce: env.appCheckEnforce,
      requireAiConsent: true,
    }),
    (c) => c.json({ ok: true }, 200),
  );

  return { app, quotaService, logs, env };
}

describe("Etapa 1 — BFF prescmed-api (Auth, App Check, CORS, Cotas Atômicas & Zero PHI Logs)", () => {
  it("responde /health e /api/v1/health com headers de segurança e X-Request-Id", async () => {
    const { app } = createTestDeps();

    const healthRes = await app.request("/health");
    expect(healthRes.status).toBe(200);
    expect(await healthRes.text()).toBe("ok\n");
    expect(healthRes.headers.get("x-content-type-options")).toBe("nosniff");
    expect(healthRes.headers.get("x-frame-options")).toBe("DENY");
    expect(healthRes.headers.get("referrer-policy")).toBe("no-referrer");
    expect(healthRes.headers.get("x-request-id")).toBeTruthy();

    const apiHealthRes = await app.request("/api/v1/health");
    expect(apiHealthRes.status).toBe(200);
    expect(apiHealthRes.headers.get("cache-control")).toBe("no-store");
    expect(await apiHealthRes.json()).toEqual({
      status: "ok",
      service: "prescmed-api",
      projectId: "agent-md-506215",
    });
  });

  it("bloqueia acessos não autenticados, tokens revogados, e-mail não verificado, App Check inválido e sem consentimento LGPD", async () => {
    const { app } = createTestDeps({ appCheckEnforce: true });

    // 1. Sem token
    const noAuth = await app.request("/api/v1/ai/entitlements");
    expect(noAuth.status).toBe(401);
    expect(((await noAuth.json()) as AiErrorResponse).error.code).toBe("UNAUTHENTICATED");

    // 2. Token revogado (checkRevoked: true)
    const revoked = await app.request("/api/v1/ai/entitlements", {
      headers: { Authorization: "Bearer revoked-token" },
    });
    expect(revoked.status).toBe(401);
    expect(((await revoked.json()) as AiErrorResponse).error.code).toBe("TOKEN_REVOKED");

    // 3. E-mail não verificado
    const unverified = await app.request("/api/v1/ai/entitlements", {
      headers: { Authorization: "Bearer unverified-token" },
    });
    expect(unverified.status).toBe(403);
    expect(((await unverified.json()) as AiErrorResponse).error.code).toBe("EMAIL_UNVERIFIED");

    // 4. App Check ausente / inválido
    const missingAppCheck = await app.request("/api/v1/ai/entitlements", {
      headers: { Authorization: "Bearer valid-token" },
    });
    expect(missingAppCheck.status).toBe(401);
    expect(((await missingAppCheck.json()) as AiErrorResponse).error.code).toBe(
      "APP_CHECK_FAILED",
    );

    const invalidAppCheck = await app.request("/api/v1/ai/entitlements", {
      headers: {
        Authorization: "Bearer valid-token",
        "X-Firebase-AppCheck": "bad-app-check",
      },
    });
    expect(invalidAppCheck.status).toBe(401);
    expect(((await invalidAppCheck.json()) as AiErrorResponse).error.code).toBe(
      "APP_CHECK_FAILED",
    );

    // 5. Consentimento IA ausente
    const missingConsent = await app.request("/api/v1/ai/consent-probe", {
      headers: {
        Authorization: "Bearer valid-token",
        "X-Firebase-AppCheck": "valid-app-check",
      },
    });
    expect(missingConsent.status).toBe(403);
    expect(((await missingConsent.json()) as AiErrorResponse).error.code).toBe(
      "CONSENT_REQUIRED",
    );

    // 6. Acesso autorizado completo
    const okRes = await app.request("/api/v1/ai/entitlements", {
      headers: {
        Authorization: "Bearer founder-token",
        "X-Firebase-AppCheck": "valid-app-check",
      },
    });
    expect(okRes.status).toBe(200);
    const body = (await okRes.json()) as AiEntitlementsResponse;
    expect(body.planTier).toBe("founder");
    expect(body.monthlyRequestLimit).toBe(10_000);
  });

  it("impõe CORS estrito por allowlist (403 em origem maliciosa, 200/204 em origem autorizada)", async () => {
    const { app } = createTestDeps();

    const evilRes = await app.request("/api/v1/health", {
      headers: { Origin: "https://evil.example" },
    });
    expect(evilRes.status).toBe(403);
    expect(evilRes.headers.get("access-control-allow-origin")).toBeNull();

    const preflight = await app.request("/api/v1/ai/entitlements", {
      method: "OPTIONS",
      headers: { Origin: "https://precmed.web.app" },
    });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-origin")).toBe("https://precmed.web.app");
  });

  it("garante cota atômica 2-phase (Promise.all concorrente respeita rpmLimit, commit e refund idempotente)", async () => {
    const { quotaService } = createTestDeps();
    const fixedNow = new Date("2026-12-10T10:00:15.000Z");

    const results = await Promise.allSettled(
      Array.from({ length: 15 }, () => quotaService.reserveQuota("user-burst", { now: fixedNow })),
    );

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(10);
    expect(rejected).toHaveLength(5);
    for (const r of rejected) {
      expect(r.reason).toBeInstanceOf(ApiError);
      expect((r.reason as ApiError).code).toBe("RATE_LIMITED");
      expect((r.reason as ApiError).retryAfterSec).toBe(45);
    }

    const firstReservation = (fulfilled[0] as PromiseFulfilledResult<Awaited<ReturnType<typeof quotaService.reserveQuota>>>).value;
    await quotaService.commitQuota(firstReservation, {
      inputTokens: 320,
      outputTokens: 180,
      now: fixedNow,
    });
    // Refund após commit não deve duplicar nem estornar se já liquidado
    await quotaService.refundQuota(firstReservation, fixedNow);
    const entAfterCommit = await quotaService.getEntitlements("user-burst", fixedNow);
    expect(entAfterCommit.monthlyRequestsUsed).toBe(10);

    // Nova reserva no minuto seguinte, com refund real
    const nextMinute = new Date("2026-12-10T10:01:05.000Z");
    const secondReservation = await quotaService.reserveQuota("user-burst", {
      useGrounding: true,
      now: nextMinute,
    });
    await quotaService.refundQuota(secondReservation, nextMinute);
    await quotaService.refundQuota(secondReservation, nextMinute); // idempotente
    const entAfterRefund = await quotaService.getEntitlements("user-burst", nextMinute);
    expect(entAfterRefund.monthlyRequestsUsed).toBe(10);
    expect(entAfterRefund.dailyGroundingUsed).toBe(0);
  });

  it("descarta qualquer campo com PHI/PII ou segredo no logger estruturado", () => {
    const emitted: string[] = [];
    const logger = createStructuredLogger((line) => emitted.push(line));

    logger.info({
      event: "ai_chat",
      uidHash: hashUidForLog("uid-real-medico"),
      statusCode: 200,
      prompt: "Paciente João da Silva CPF 123.456.789-00",
      cpf: "123.456.789-00",
      patientName: "João da Silva",
      authorization: "Bearer segredo-super-sensivel",
      transcript: "prescrever dipirona",
    });

    expect(emitted).toHaveLength(1);
    const raw = emitted[0];
    expect(raw).not.toContain("João da Silva");
    expect(raw).not.toContain("123.456.789-00");
    expect(raw).not.toContain("segredo-super-sensivel");
    expect(raw).not.toContain("prescrever dipirona");
    expect(raw).not.toContain("uid-real-medico");

    const parsed = JSON.parse(raw) as Record<string, unknown>;
    expect(parsed.service).toBe("prescmed-api");
    expect(parsed.event).toBe("ai_chat");
    expect(parsed.uidHash).toHaveLength(12);
    expect(parsed.prompt).toBeUndefined();
    expect(parsed.cpf).toBeUndefined();
    expect(parsed.authorization).toBeUndefined();
  });

  it("FirestoreQuotaService preserva contagem na virada de meia-noite UTC e permite retry quando transação falha", async () => {
    const docs = new Map<string, Record<string, unknown>>();
    let failNextTx = false;

    const fakeFirestore = {
      doc: (docPath: string) => ({
        path: docPath,
        get: async () => ({
          exists: docs.has(docPath),
          data: () => docs.get(docPath),
        }),
      }),
      runTransaction: async <T>(
        fn: (tx: {
          get: (ref: { path: string }) => Promise<{
            exists: boolean;
            data: () => Record<string, unknown> | undefined;
          }>;
          set: (ref: { path: string }, data: Record<string, unknown>) => void;
        }) => Promise<T>,
      ): Promise<T> => {
        if (failNextTx) {
          failNextTx = false;
          throw new Error("TRANSIENT_CONFLICT");
        }
        const pending = new Map<string, Record<string, unknown>>();
        const res = await fn({
          get: async (ref) => ({
            exists: docs.has(ref.path),
            data: () => docs.get(ref.path),
          }),
          set: (ref, data) => {
            pending.set(ref.path, data);
          },
        });
        for (const [k, v] of pending) {
          docs.set(k, v);
        }
        return res;
      },
    } as unknown as Firestore;

    const svc = new FirestoreQuotaService(fakeFirestore);

    // 23:59:58 UTC do dia 10 -> reserva 1 com grounding
    const day1 = new Date("2026-12-10T23:59:58.000Z");
    const rDay1 = await svc.reserveQuota("u1", { useGrounding: true, now: day1 });

    // 00:00:02 UTC do dia 11 -> nova reserva com grounding no novo dia
    const day2 = new Date("2026-12-11T00:00:02.000Z");
    const rDay2 = await svc.reserveQuota("u1", { useGrounding: true, now: day2 });

    // Refund da reserva do dia 1 acontece após a virada -> NÃO deve zerar dailyGroundingUsed do dia 2!
    await svc.refundQuota(rDay1, new Date("2026-12-11T00:00:05.000Z"));
    const entAfterDay1Refund = await svc.getEntitlements("u1", day2);
    expect(entAfterDay1Refund.dailyGroundingUsed).toBe(1);
    expect(entAfterDay1Refund.monthlyRequestsUsed).toBe(1);

    // Se a transação de commit falhar por conflito, retry posterior DEVE funcionar (não marcar settled antes do commit)
    failNextTx = true;
    await expect(
      svc.commitQuota(rDay2, { inputTokens: 100, outputTokens: 50, now: day2 }),
    ).rejects.toThrow("TRANSIENT_CONFLICT");

    await svc.commitQuota(rDay2, { inputTokens: 100, outputTokens: 50, now: day2 });
    const usageDoc = docs.get("users/u1/ai_usage/2026-12") as Record<string, unknown>;
    expect(usageDoc.inputTokens).toBe(100);
    expect(usageDoc.outputTokens).toBe(50);
    expect(usageDoc.dailyGroundingDate).toBe("2026-12-11");
  });

  it("sanitiza X-Request-Id inválido e mantém CORS estrito em produção", async () => {
    const { app } = createTestDeps();
    const res = await app.request("/health", {
      headers: { "X-Request-Id": "id invalido com espaco\r\n" },
    });
    expect(res.status).toBe(200);
    const reqId = res.headers.get("x-request-id") ?? "";
    expect(reqId).toMatch(/^[a-zA-Z0-9._-]{1,64}$/);

    const prodEnv = loadEnv({ NODE_ENV: "production" });
    expect(prodEnv.corsAllowedOrigins).toEqual(["https://precmed.web.app"]);
  });
});
