import { beforeEach, describe, expect, it, vi } from "vitest";
import { AI_LIMITS, type AiSseEvent } from "../../shared/contracts/ai.js";

const mockInteractionsCreate = vi.fn();
vi.mock("@google/genai", () => ({
  GoogleGenAI: class MockGoogleGenAI {
    public interactions = { create: mockInteractionsCreate };
  },
}));

import { createApp } from "../src/app.js";
import { loadEnv } from "../src/config/env.js";
import { parseChatStreamRequest, validateToolCallToCard } from "../src/services/chatToolSchemas.js";
import { type ChatAiService, createGeminiChatService } from "../src/services/geminiChatService.js";
import { createStructuredLogger } from "../src/services/logger.js";
import { InMemoryQuotaService } from "../src/services/quotaService.js";

function createChatTestContext(overrides?: {
  streamClinicalChat?: ChatAiService["streamClinicalChat"];
}) {
  const logs: string[] = [];
  const env = loadEnv({
    NODE_ENV: "test",
    FIREBASE_PROJECT_ID: "agent-md-506215",
    CORS_ALLOWED_ORIGINS: "https://precmed.web.app,http://localhost:3001",
    APP_CHECK_ENFORCE: "false",
  });
  const quotaService = new InMemoryQuotaService(env.founderUids);
  const logger = createStructuredLogger((line) => logs.push(line));
  const authVerifier = {
    verifyIdToken: async (token: string) => {
      if (token === "valid-token") return { uid: "doctor-chat-1", email_verified: true };
      throw new Error("Invalid token");
    },
  };
  const appCheckVerifier = {
    verifyToken: async () => ({ appId: "app-1" }),
  };

  const streamSpy = vi.fn<ChatAiService["streamClinicalChat"]>(
    overrides?.streamClinicalChat ??
      (async (_req, onEvent) => {
        onEvent({ event: "text_delta", data: { text: "Sugestão clínica estruturada." } });
        const rxCard = validateToolCallToCard("propose_prescription_draft", {
          items: [
            {
              name: "Amoxicilina 1.000 mg",
              activeIngredient: "amoxicilina",
              doseCalculatedText: "7.5 mg",
              instructions: "Tomar 1 comp VO 12/12h. Emitir Notificação de Receita.",
            },
          ],
        });
        if (rxCard) onEvent({ event: "tool_card", data: { card: rxCard } });
        onEvent({
          event: "citations",
          data: { citations: [{ title: "PCDT MS", url: "https://www.gov.br/saude" }] },
        });
        onEvent({ event: "usage", data: { inputTokens: 80, outputTokens: 45 } });
        return { usage: { inputTokens: 80, outputTokens: 45 }, finishReason: "completed" };
      }),
  );

  const app = createApp({
    env,
    authVerifier,
    appCheckVerifier,
    quotaService,
    logger,
    chatService: { streamClinicalChat: streamSpy },
  });

  return { app, quotaService, logs, streamSpy };
}

function makeChatRequest(body: unknown, opts?: { consent?: boolean; token?: string }): Request {
  const headers: Record<string, string> = {
    Origin: "http://localhost:3001",
    Authorization: `Bearer ${opts?.token ?? "valid-token"}`,
    "Content-Type": "application/json",
  };
  if (opts?.consent !== false) {
    headers["X-Prescmed-Ai-Consent"] = "granted";
  }
  return new Request("http://localhost:8080/api/v1/ai/chat/stream", {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("Etapa 4 — Orquestrador SSE & 5 Tools A2UI", () => {
  beforeEach(() => {
    mockInteractionsCreate.mockReset();
  });

  it("parseChatStreamRequest fatia histórico <= 10 turnos / 24k chars e descarta turno model órfão", () => {
    const turns = Array.from({ length: 15 }, (_, idx) => ({
      role: idx % 2 === 0 ? ("user" as const) : ("model" as const),
      text: `Mensagem ${idx}`,
      createdAtIso: "2026-12-10T10:00:00.000Z",
    }));

    const parsed = parseChatStreamRequest({
      sessionId: "sess-1",
      message: "Conduta PAC",
      history: turns,
      clinicalContext: { patientWeightKg: 70, patientName: "PHI BLOQUEADO" },
    });

    expect(parsed.history).toHaveLength(9);
    expect(parsed.history[0]?.role).toBe("user");
    expect(parsed.history[0]?.text).toBe("Mensagem 6");
    expect((parsed.clinicalContext as Record<string, unknown>)?.patientName).toBeUndefined();
    expect(() => parseChatStreamRequest({ sessionId: "", message: "oi" })).toThrow();
  });

  it("validateToolCallToCard aplica travas YMYL nas 5 tools (CFM 1.658, zero HTML, bloqueio de receita livre)", () => {
    const cert = validateToolCallToCard("propose_certificate_or_referral", {
      kind: "certificate",
      daysOff: 3,
      includeCID: true,
      periodText: "Texto fora da lista",
      observations: "Paciente com CID J06.9, U07.1, reposição de b12 e dor abdominal R10.4.",
    });
    expect(cert?.cardType).toBe("certificate_or_referral");
    if (cert?.cardType === "certificate_or_referral" && cert.kind === "certificate") {
      expect(cert.includeCID).toBe(false);
      expect(cert.observations).not.toContain("J06.9");
      expect(cert.observations).not.toContain("U07.1");
      expect(cert.observations).not.toContain("R10.4");
      expect(cert.observations).toContain("b12");
      expect(cert.observations).toContain("CFM 2.381/2024");
    }

    const blockedFree = validateToolCallToCard("propose_free_document_a4", {
      title: "Receituário Especial",
      documentKind: "other",
      sections: [{ paragraphs: ["Amoxicilina"] }],
    });
    expect(blockedFree).toBeNull();

    const blockedMedicalRx = validateToolCallToCard("propose_free_document_a4", {
      title: "Receita Médica",
      documentKind: "other",
      sections: [{ paragraphs: ["Dipirona 500 mg"] }],
    });
    expect(blockedMedicalRx).toBeNull();

    const blockedBodyFree = validateToolCallToCard("propose_free_document_a4", {
      title: "Orientações Gerais",
      documentKind: "other",
      sections: [{ paragraphs: ["Segue prescrição médica de Clonazepam"] }],
    });
    expect(blockedBodyFree).toBeNull();

    const declWithCid = validateToolCallToCard("propose_free_document_a4", {
      title: "Declaração de Saúde",
      documentKind: "declaration",
      sections: [{ paragraphs: ["Atesto para fins administrativos quadro U07.1."] }],
    });
    expect(declWithCid?.cardType).toBe("free_document_a4");
    if (declWithCid?.cardType === "free_document_a4") {
      expect(declWithCid.sections[0]?.paragraphs[0]).not.toContain("U07.1");
      expect(declWithCid.sections[0]?.paragraphs[0]).toContain("CFM 2.381/2024");
    }

    const cleanFree = validateToolCallToCard("propose_free_document_a4", {
      title: "Relatório Clínico",
      documentKind: "report",
      sections: [{ heading: "Evolução <script>xss</script>", paragraphs: ["<b>Estável</b>."] }],
    });
    expect(cleanFree?.cardType).toBe("free_document_a4");
    if (cleanFree?.cardType === "free_document_a4") {
      expect(cleanFree.sections[0]?.heading).toBe("Evolução xss");
      expect(cleanFree.sections[0]?.paragraphs[0]).toBe("Estável.");
    }
  });

  it("POST /api/v1/ai/chat/stream bloqueia 403/400/429 grounding, faz streaming SSE com zero-PHI logs e refund em falha", async () => {
    const { app, quotaService, logs } = createChatTestContext();

    // 403 sem consentimento
    const res403 = await app.fetch(
      makeChatRequest({ sessionId: "s1", message: "oi" }, { consent: false }),
    );
    expect(res403.status).toBe(403);

    // 400 JSON inválido não cobra cota
    const res400 = await app.fetch(makeChatRequest("{bad-json"));
    expect(res400.status).toBe(400);
    expect((await quotaService.getEntitlements("doctor-chat-1")).monthlyRequestsUsed).toBe(0);

    // Fluxo SSE feliz
    const okRes = await app.fetch(
      makeChatRequest({
        sessionId: "s1",
        message: "Prescrever amoxicilina adulto para João",
        enableGrounding: true,
        clinicalContext: { patientWeightKg: 70, patientAllergies: [] },
      }),
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("content-type")).toContain("text/event-stream");
    expect(okRes.headers.get("access-control-allow-origin")).toBe("http://localhost:3001");
    expect(okRes.headers.get("vary")).toBe("Origin");
    expect(okRes.headers.get("x-content-type-options")).toBe("nosniff");
    expect(okRes.headers.get("cache-control")).toContain("no-transform");
    expect(okRes.headers.get("cache-control")).toContain("no-store");
    const sseText = await okRes.text();
    expect(sseText).toContain("event: session");
    expect(sseText).toContain("event: text_delta");
    expect(sseText).toContain("event: tool_card");
    expect(sseText).toContain("event: citations");
    expect(sseText).toContain("event: done");
    expect(sseText).toContain("Amoxicilina 1000 mg");
    expect(sseText).not.toContain("Notificação de Receita");

    // Zero PHI em logs estruturados
    const joinedLogs = logs.join("\n");
    expect(joinedLogs).toContain('"event":"ai_chat_stream"');
    expect(joinedLogs).not.toContain("Amoxicilina");
    expect(joinedLogs).not.toContain("João");

    const entAfter = await quotaService.getEntitlements("doctor-chat-1");
    expect(entAfter.monthlyRequestsUsed).toBe(1);
    expect(entAfter.dailyGroundingUsed).toBe(1);

    // Falha mid-stream dispara refundQuota
    const failing = createChatTestContext({
      streamClinicalChat: async () => {
        throw new Error("Upstream failure");
      },
    });
    const failRes = await failing.app.fetch(
      makeChatRequest({ sessionId: "s-fail", message: "teste falha" }),
    );
    expect(failRes.status).toBe(200);
    const errStream = await failRes.text();
    expect(errStream).toContain("event: error");
    expect((await failing.quotaService.getEntitlements("doctor-chat-1")).monthlyRequestsUsed).toBe(
      0,
    );

    // Grounding diário estoura 429 após 10 pedidos (plano free)
    for (let i = 0; i < 9; i += 1) {
      const r = await app.fetch(
        makeChatRequest({ sessionId: `g-${i}`, message: "check", enableGrounding: true }),
      );
      await r.text();
    }
    const res429 = await app.fetch(
      makeChatRequest({ sessionId: "g-limit", message: "extra", enableGrounding: true }),
    );
    expect(res429.status).toBe(429);
    expect(AI_LIMITS.MAX_HISTORY_TURNS).toBe(10);
  });

  it("createGeminiChatService envia store: false, stream: true e processa arguments_delta + url_citation HTTPS", async () => {
    async function* fakeInteractionStream() {
      yield { event_type: "step.start", index: 0, step: { type: "model_output" } };
      yield {
        event_type: "step.delta",
        index: 0,
        delta: { type: "text", text: "Olá doutor." },
      };
      yield {
        event_type: "step.delta",
        index: 0,
        delta: {
          type: "text_annotation_delta",
          annotations: [
            { type: "url_citation", title: "Unsafe", url: "http://insecure.example.com" },
            { type: "url_citation", title: "Anvisa", url: "https://www.gov.br/anvisa" },
          ],
        },
      };
      yield {
        event_type: "step.start",
        index: 1,
        step: { type: "function_call", id: "fc-1", name: "propose_exam_order", arguments: {} },
      };
      yield {
        event_type: "step.delta",
        index: 1,
        delta: {
          type: "arguments_delta",
          arguments:
            '{"exams":[{"name":"Hemograma","urgency":"routine"}],"clinicalIndication":"Febre"}',
        },
      };
      yield { event_type: "step.stop", index: 1 };
      yield {
        event_type: "interaction.completed",
        interaction: {
          id: "int-1",
          status: "completed",
          usage: { total_input_tokens: 100, total_output_tokens: 35 },
        },
      };
    }

    mockInteractionsCreate.mockResolvedValueOnce(fakeInteractionStream());
    const service = createGeminiChatService("key-chat");
    const emitted: AiSseEvent[] = [];

    const result = await service.streamClinicalChat(
      {
        sessionId: "s-sdk",
        message: "Pedir hemograma",
        history: [],
        enableGrounding: true,
      },
      (ev) => emitted.push(ev),
    );

    expect(mockInteractionsCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "gemini-4-hydrogen",
        store: false,
        stream: true,
        tools: expect.arrayContaining([expect.objectContaining({ type: "google_search" })]),
      }),
      { timeout_ms: 120_000 },
    );
    expect(result).toEqual({
      usage: { inputTokens: 100, outputTokens: 35 },
      finishReason: "completed",
    });
    expect(emitted).toContainEqual({ event: "text_delta", data: { text: "Olá doutor." } });
    expect(emitted).toContainEqual({
      event: "citations",
      data: {
        citations: [
          {
            title: "Anvisa",
            url: "https://www.gov.br/anvisa",
            tier: "tier1_guideline",
            sourceLabel: "ANVISA",
          },
        ],
      },
    });
    expect(emitted.some((e) => e.event === "tool_card")).toBe(true);
  });
});
