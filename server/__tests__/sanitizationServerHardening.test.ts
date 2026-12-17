import { describe, expect, it } from "vitest";
import { loadEnv } from "../src/config/env.js";
import { GEMINI_A2UI_TOOLS, parseChatStreamRequest } from "../src/services/chatToolSchemas.js";
import { FirestoreQuotaService, type QuotaReservation } from "../src/services/quotaService.js";

describe("Sanitization Hardening — Server BFF Quota, Schemas & History", () => {
  it("impede duplo estorno concorrente em FirestoreQuotaService.refundQuota (idempotência in-flight)", async () => {
    let txCalls = 0;
    const fakeFirestore = {
      doc: () => ({ id: "usage" }),
      runTransaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
        txCalls += 1;
        await new Promise((r) => setTimeout(r, 15));
        const tx = {
          get: async () => ({
            exists: true,
            data: () => ({
              monthlyRequestsUsed: 1,
              monthlyGroundedRequestsUsed: 0,
              dailyRequestsUsed: 1,
              dayKey: "2026-12-15",
              minuteWindow: 1,
              minuteRequestsUsed: 1,
              inputTokensUsed: 0,
              outputTokensUsed: 0,
            }),
          }),
          set: () => {},
        };
        return fn(tx);
      },
    };

    const svc = new FirestoreQuotaService(fakeFirestore as never);
    const reservation: QuotaReservation = {
      reservationId: "res-concurrent-1",
      uid: "u1",
      planTier: "free",
      periodKey: "2026-12",
      dayKey: "2026-12-15",
      useGrounding: false,
      costUnits: 1,
    };

    await Promise.all([svc.refundQuota(reservation), svc.refundQuota(reservation)]);
    expect(txCalls).toBe(1);
  });

  it("coalesce turnos consecutivos do usuário no histórico e expõe campos completos nos schemas A2UI", () => {
    const parsed = parseChatStreamRequest({
      sessionId: "sess-1",
      message: "Qual a dose?",
      history: [
        { role: "model", text: "Descartar inicial", createdAtIso: "2026-12-15T00:00:00.000Z" },
        { role: "user", text: "Primeira tentativa", createdAtIso: "2026-12-15T00:01:00.000Z" },
        { role: "user", text: "Segunda tentativa", createdAtIso: "2026-12-15T00:02:00.000Z" },
        { role: "model", text: "Resposta clínica", createdAtIso: "2026-12-15T00:03:00.000Z" },
      ],
    });

    expect(parsed.history).toHaveLength(2);
    expect(parsed.history[0]?.role).toBe("user");
    expect(parsed.history[0]?.text).toContain("Primeira tentativa");
    expect(parsed.history[0]?.text).toContain("Segunda tentativa");

    const importTool = GEMINI_A2UI_TOOLS.find((t) => t.name === "propose_document_import");
    const certTool = GEMINI_A2UI_TOOLS.find((t) => t.name === "propose_certificate_or_referral");
    const susTool = GEMINI_A2UI_TOOLS.find((t) => t.name === "propose_sus_form");
    expect(importTool?.parameters.properties).toHaveProperty("extractedMedications");
    expect(importTool?.parameters.properties).toHaveProperty("extractedExams");
    const extractedExamsSchema = importTool?.parameters.properties?.extractedExams as {
      items?: { type?: string; properties?: Record<string, unknown> };
    };
    expect(extractedExamsSchema?.items?.type).toBe("object");
    expect(extractedExamsSchema?.items?.properties).toHaveProperty("name");
    expect(extractedExamsSchema?.items?.properties).toHaveProperty("resultSummary");
    expect(susTool?.parameters.properties).not.toHaveProperty("extractedPatient");
    expect(susTool?.parameters.properties).not.toHaveProperty("extractedMedications");
    expect(susTool?.parameters.properties).not.toHaveProperty("extractedExams");
    expect(susTool?.parameters.properties).not.toHaveProperty("extractedSummary");
    expect(certTool?.parameters.properties).toHaveProperty("startDateIso");
    expect(certTool?.parameters.properties).toHaveProperty("suggestedCid10Code");

    const prodEnv = loadEnv({
      NODE_ENV: "production",
      CORS_ALLOWED_ORIGINS: "https://precmed.web.app,https://prescmed-syqnqsm4iq-rj.a.run.app",
    });
    expect(prodEnv.corsAllowedOrigins).toEqual([
      "https://precmed.web.app",
      "https://prescmed-syqnqsm4iq-rj.a.run.app",
    ]);
  });
});
