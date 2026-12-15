import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AiSseEvent } from "../../shared/contracts/ai.js";

const mockInteractionsCreate = vi.fn();
vi.mock("@google/genai", () => ({
  GoogleGenAI: class MockGoogleGenAI {
    public interactions = { create: mockInteractionsCreate };
  },
}));

import { createApp } from "../src/app.js";
import { loadEnv } from "../src/config/env.js";
import {
  parseChatStreamRequest,
  validateToolCallToCardDetailed,
} from "../src/services/chatToolSchemas.js";
import { type ChatAiService, createGeminiChatService } from "../src/services/geminiChatService.js";
import {
  GEMINI_CLINICAL_MODEL,
  GEMINI_DEEP_MODEL,
} from "../src/services/geminiMultimodalService.js";
import { createStructuredLogger } from "../src/services/logger.js";
import { InMemoryQuotaService, PLAN_QUOTA_LIMITS } from "../src/services/quotaService.js";

function createHttpTestContext(overrides?: {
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
      if (token === "valid-token") return { uid: "doctor-modes-1", email_verified: true };
      throw new Error("Invalid token");
    },
  };
  const appCheckVerifier = {
    verifyToken: async () => ({ appId: "app-1" }),
  };

  const streamSpy = vi.fn<ChatAiService["streamClinicalChat"]>(
    overrides?.streamClinicalChat ??
      (async (_req, onEvent) => {
        onEvent({ event: "text_delta", data: { text: "Conduta clínica validada." } });
        onEvent({ event: "usage", data: { inputTokens: 60, outputTokens: 25 } });
        return { usage: { inputTokens: 60, outputTokens: 25 }, finishReason: "completed" };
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

function makeChatHttpRequest(body: unknown): Request {
  return new Request("http://localhost:8080/api/v1/ai/chat/stream", {
    method: "POST",
    headers: {
      Origin: "http://localhost:3001",
      Authorization: "Bearer valid-token",
      "Content-Type": "application/json",
      "X-Prescmed-Ai-Consent": "granted",
    },
    body: JSON.stringify(body),
  });
}

describe("Task 5 — Motor Gemini Híbrido, Loop Multi-Step Stateless, Auto-Reparo Zod & Quota Weight", () => {
  beforeEach(() => {
    mockInteractionsCreate.mockReset();
  });

  it("1. reasoningMode fast usa gemini-4-hydrogen (low, costUnits=1) e deep usa gemini-4-neon (medium, costUnits=2 com refund de 2 em falha)", async () => {
    expect(GEMINI_CLINICAL_MODEL).toBe("gemini-4-hydrogen");
    expect(GEMINI_DEEP_MODEL).toBe("gemini-4-neon");

    async function* simpleStream(text: string) {
      yield { event_type: "step.start", index: 0, step: { type: "model_output" } };
      yield { event_type: "step.delta", index: 0, delta: { type: "text", text } };
      yield {
        event_type: "interaction.completed",
        interaction: {
          id: "int-mode",
          status: "completed",
          usage: { total_input_tokens: 50, total_output_tokens: 20 },
        },
      };
    }

    mockInteractionsCreate
      .mockResolvedValueOnce(simpleStream("Resposta rápida."))
      .mockResolvedValueOnce(simpleStream("Análise profunda."));

    const service = createGeminiChatService("key-hybrid");
    const fastEvents: AiSseEvent[] = [];
    await service.streamClinicalChat(
      {
        sessionId: "s-fast",
        message: "Dose dipirona adulto",
        history: [],
        reasoningMode: "fast",
      },
      (ev) => fastEvents.push(ev),
    );

    expect(mockInteractionsCreate).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        model: "gemini-4-hydrogen",
        store: false,
        stream: true,
        generation_config: expect.objectContaining({
          thinking_level: "low",
        }),
      }),
      { timeout_ms: 120_000 },
    );

    const deepEvents: AiSseEvent[] = [];
    await service.streamClinicalChat(
      {
        sessionId: "s-deep",
        message: "Diagnóstico diferencial complexo de febre de origem indeterminada",
        history: [],
        reasoningMode: "deep",
      },
      (ev) => deepEvents.push(ev),
    );

    expect(mockInteractionsCreate).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        model: "gemini-4-neon",
        store: false,
        stream: true,
        generation_config: expect.objectContaining({
          thinking_level: "medium",
        }),
      }),
      { timeout_ms: 120_000 },
    );

    // Rota HTTP: cota fast=1, deep=2 e log do modelo efetivo sem PHI
    const { app, quotaService, logs } = createHttpTestContext();
    const resFast = await app.fetch(
      makeChatHttpRequest({
        sessionId: "http-fast",
        message: "Conduta IVAS",
        reasoningMode: "fast",
      }),
    );
    expect(resFast.status).toBe(200);
    await resFast.text();
    expect((await quotaService.getEntitlements("doctor-modes-1")).monthlyRequestsUsed).toBe(1);

    const resDeep = await app.fetch(
      makeChatHttpRequest({
        sessionId: "http-deep",
        message: "Discussão caso sepse",
        reasoningMode: "deep",
      }),
    );
    expect(resDeep.status).toBe(200);
    await resDeep.text();
    expect((await quotaService.getEntitlements("doctor-modes-1")).monthlyRequestsUsed).toBe(3);

    const joinedLogs = logs.join("\n");
    expect(joinedLogs).toContain('"model":"gemini-4-hydrogen"');
    expect(joinedLogs).toContain('"model":"gemini-4-neon"');
    expect(joinedLogs).not.toContain("sepse");

    // Falha no modo deep reembolsa exatamente 2 unidades
    const failingDeep = createHttpTestContext({
      streamClinicalChat: async () => {
        throw new Error("Upstream Neon timeout");
      },
    });
    const failDeepRes = await failingDeep.app.fetch(
      makeChatHttpRequest({
        sessionId: "http-deep-fail",
        message: "Caso complexo",
        reasoningMode: "deep",
      }),
    );
    expect(failDeepRes.status).toBe(200);
    expect(await failDeepRes.text()).toContain("event: error");
    expect(
      (await failingDeep.quotaService.getEntitlements("doctor-modes-1")).monthlyRequestsUsed,
    ).toBe(0);

    // QuotaService bloqueia deep (costUnits=2) quando resta apenas 1 unidade no plano free
    const tightQuota = new InMemoryQuotaService();
    const fixedNow = new Date("2026-12-14T10:00:00.000Z");
    for (let i = 0; i < PLAN_QUOTA_LIMITS.free.monthlyRequestLimit - 1; i += 1) {
      const minuteOffset = Math.floor(i / 5);
      await tightQuota.reserveQuota("u-tight", {
        costUnits: 1,
        now: new Date(fixedNow.getTime() + minuteOffset * 60_000),
      });
    }
    await expect(
      tightQuota.reserveQuota("u-tight", {
        costUnits: 2,
        now: new Date(fixedNow.getTime() + 20 * 60_000),
      }),
    ).rejects.toMatchObject({ status: 429, code: "QUOTA_EXCEEDED" });
  });

  it("2. Loop multi-step stateless (store: false): lookup_pediatric_medications -> propose_prescription_draft com pediatricMedId real e texto nunca vazio", async () => {
    let capturedSecondCallParams: Record<string, unknown> | undefined;

    async function* turn1LookupStream() {
      yield {
        event_type: "step.start",
        index: 0,
        step: {
          type: "function_call",
          id: "fc-lookup-ped-1",
          name: "lookup_pediatric_medications",
          arguments: { query: "amoxicilina" },
        },
      };
      yield { event_type: "step.stop", index: 0 };
      yield {
        event_type: "interaction.completed",
        interaction: {
          id: "int-turn-1",
          status: "requires_action",
          usage: { total_input_tokens: 120, total_output_tokens: 25 },
        },
      };
    }

    async function* turn2ProposalStream(pediatricMedId: string) {
      // Modelo emite apenas tool_card SEM text_delta -> servidor deve sintetizar texto não vazio
      yield {
        event_type: "step.start",
        index: 0,
        step: {
          type: "function_call",
          id: "fc-rx-1",
          name: "propose_prescription_draft",
          arguments: {},
        },
      };
      yield {
        event_type: "step.delta",
        index: 0,
        delta: {
          type: "arguments_delta",
          arguments: JSON.stringify({
            items: [
              {
                name: "Amoxicilina 250 mg/5 mL",
                activeIngredient: "amoxicilina",
                presentation: "Suspensão oral 250 mg/5 mL",
                route: "Oral",
                quantity: "1 frasco",
                doseCalculatedText: "5 mL",
                frequencyText: "8/8h",
                scheduleInterval: "8/8h",
                durationDays: 7,
                instructions: "Administrar 5 mL por via oral de 8 em 8 horas por 7 dias.",
                pediatricMedId,
              },
            ],
            clinicalRationale:
              "Amoxicilina pediátrica do catálogo curado para OMA em criança de 15 kg.",
            groundingSource: {
              kind: "curated_protocol",
              label: "Catálogo Pediátrico PresCMed",
            },
          }),
        },
      };
      yield { event_type: "step.stop", index: 0 };
      yield {
        event_type: "interaction.completed",
        interaction: {
          id: "int-turn-2",
          status: "completed",
          usage: { total_input_tokens: 240, total_output_tokens: 95 },
        },
      };
    }

    mockInteractionsCreate.mockImplementationOnce(async () => turn1LookupStream());
    mockInteractionsCreate.mockImplementationOnce(async (params: Record<string, unknown>) => {
      capturedSecondCallParams = params;
      const inputSteps = params.input as Array<Record<string, unknown>>;
      const resultStep = inputSteps.find((s) => s.type === "function_result");
      const parsedResult = JSON.parse(String(resultStep?.result ?? "{}")) as {
        results?: Array<{ pediatricMedId?: string }>;
      };
      const realPedId = parsedResult.results?.[0]?.pediatricMedId ?? "missing";
      return turn2ProposalStream(realPedId);
    });

    const service = createGeminiChatService("key-loop");
    const emitted: AiSseEvent[] = [];

    const result = await service.streamClinicalChat(
      {
        sessionId: "s-loop",
        message: "Prescrever amoxicilina para criança de 15 kg com OMA",
        history: [],
        clinicalContext: { patientAgeText: "3 anos", patientWeightKg: 15 },
      },
      (ev) => emitted.push(ev),
    );

    expect(mockInteractionsCreate).toHaveBeenCalledTimes(2);
    // Ambas as voltas com store: false e sem previous_interaction_id
    for (const call of mockInteractionsCreate.mock.calls) {
      expect(call[0]).toMatchObject({ store: false, stream: true });
      expect(call[0]).not.toHaveProperty("previous_interaction_id");
    }

    // SSE status de catalog_lookup emitido
    expect(emitted).toContainEqual(
      expect.objectContaining({
        event: "status",
        data: expect.objectContaining({ phase: "catalog_lookup" }),
      }),
    );

    // Turno 2 recebeu function_call + function_result com pediatricMedId real
    const turn2Steps = (capturedSecondCallParams?.input ?? []) as Array<Record<string, unknown>>;
    const fnCallStep = turn2Steps.find((s) => s.type === "function_call");
    const fnResultStep = turn2Steps.find((s) => s.type === "function_result");
    expect(fnCallStep).toMatchObject({
      type: "function_call",
      id: "fc-lookup-ped-1",
      name: "lookup_pediatric_medications",
    });
    expect(fnResultStep).toMatchObject({
      type: "function_result",
      call_id: "fc-lookup-ped-1",
      name: "lookup_pediatric_medications",
    });

    const toolCardEvent = emitted.find((e) => e.event === "tool_card");
    expect(toolCardEvent).toBeDefined();
    if (
      toolCardEvent?.event === "tool_card" &&
      toolCardEvent.data.card.cardType === "prescription_draft"
    ) {
      const pedId = toolCardEvent.data.card.items[0]?.pediatricMedId;
      expect(pedId).toBeTruthy();
      expect(pedId).not.toBe("missing");
      expect(pedId).toContain("amox");
    }

    // Texto nunca vazio quando tool_card é emitido sem text_delta
    const textDeltas = emitted
      .filter((e): e is Extract<AiSseEvent, { event: "text_delta" }> => e.event === "text_delta")
      .map((e) => e.data.text)
      .join("");
    expect(textDeltas.trim().length).toBeGreaterThan(10);

    // Usage acumulado das 2 voltas
    expect(result.usage).toEqual({ inputTokens: 360, outputTokens: 120 });
  });

  it("3. Auto-reparo Zod: coage durationDays: 0 -> undefined e repara falha real de schema em 1 tentativa em vez de silenciar", async () => {
    // Coerção segura sem descartar o card
    const coerced = validateToolCallToCardDetailed("propose_prescription_draft", {
      items: [
        {
          name: "Dipirona 500 mg",
          activeIngredient: "dipirona",
          durationDays: 0,
          instructions: "Tomar 1 comprimido VO de 6/6h se dor ou febre.",
        },
        {
          name: "Ibuprofeno 600 mg",
          activeIngredient: "ibuprofeno",
          durationDays: "5",
          instructions: "Tomar 1 comprimido VO de 8/8h após refeições.",
        },
      ],
    });
    expect(coerced.ok).toBe(true);
    if (coerced.ok && coerced.card.cardType === "prescription_draft") {
      expect(coerced.card.items[0]?.durationDays).toBeUndefined();
      expect(coerced.card.items[1]?.durationDays).toBe(5);
    }

    // Falha real de schema dispara 1 tentativa de reparo com function_result(is_error: true)
    let secondTurnInput: Array<Record<string, unknown>> = [];
    async function* brokenExamTurn1() {
      yield {
        event_type: "step.start",
        index: 0,
        step: {
          type: "function_call",
          id: "fc-bad-exam",
          name: "propose_exam_order",
          arguments: { clinicalIndication: "Investigação de anemia" }, // faltando exams!
        },
      };
      yield { event_type: "step.stop", index: 0 };
      yield {
        event_type: "interaction.completed",
        interaction: {
          id: "int-bad-1",
          status: "requires_action",
          usage: { total_input_tokens: 80, total_output_tokens: 20 },
        },
      };
    }

    async function* repairedExamTurn2() {
      yield {
        event_type: "step.start",
        index: 0,
        step: { type: "model_output" },
      };
      yield {
        event_type: "step.delta",
        index: 0,
        delta: { type: "text", text: "Exames corrigidos para investigação de anemia." },
      };
      yield {
        event_type: "step.start",
        index: 1,
        step: {
          type: "function_call",
          id: "fc-good-exam",
          name: "propose_exam_order",
          arguments: {
            exams: [{ name: "Hemograma completo", category: "Hematologia", urgency: "routine" }],
            clinicalIndication: "Investigação de anemia",
          },
        },
      };
      yield { event_type: "step.stop", index: 1 };
      yield {
        event_type: "interaction.completed",
        interaction: {
          id: "int-good-2",
          status: "completed",
          usage: { total_input_tokens: 130, total_output_tokens: 40 },
        },
      };
    }

    mockInteractionsCreate.mockImplementationOnce(async () => brokenExamTurn1());
    mockInteractionsCreate.mockImplementationOnce(async (params: Record<string, unknown>) => {
      secondTurnInput = (params.input ?? []) as Array<Record<string, unknown>>;
      return repairedExamTurn2();
    });

    const service = createGeminiChatService("key-repair");
    const emitted: AiSseEvent[] = [];
    const res = await service.streamClinicalChat(
      {
        sessionId: "s-repair",
        message: "Pedir exames para anemia",
        history: [],
      },
      (ev) => emitted.push(ev),
    );

    expect(mockInteractionsCreate).toHaveBeenCalledTimes(2);
    const errorResultStep = secondTurnInput.find(
      (s) => s.type === "function_result" && s.call_id === "fc-bad-exam",
    );
    expect(errorResultStep).toMatchObject({
      type: "function_result",
      call_id: "fc-bad-exam",
      name: "propose_exam_order",
      is_error: true,
    });
    expect(emitted).toContainEqual(
      expect.objectContaining({
        event: "tool_card",
        data: expect.objectContaining({
          card: expect.objectContaining({ cardType: "exam_order" }),
        }),
      }),
    );
    expect(res.usage).toEqual({ inputTokens: 210, outputTokens: 60 });

    // Caso adversarial: falha dupla encerra após 1 tentativa de reparo e emite aviso explícito (nunca silencia)
    mockInteractionsCreate.mockReset();
    mockInteractionsCreate
      .mockImplementationOnce(async () => brokenExamTurn1())
      .mockImplementationOnce(async () => brokenExamTurn1());

    const emittedDoubleFail: AiSseEvent[] = [];
    await service.streamClinicalChat(
      {
        sessionId: "s-repair-double-fail",
        message: "Pedir exames",
        history: [],
      },
      (ev) => emittedDoubleFail.push(ev),
    );
    expect(mockInteractionsCreate).toHaveBeenCalledTimes(2);
    expect(emittedDoubleFail.some((e) => e.event === "tool_card")).toBe(false);
    const warningText = emittedDoubleFail
      .filter((e): e is Extract<AiSseEvent, { event: "text_delta" }> => e.event === "text_delta")
      .map((e) => e.data.text)
      .join("");
    expect(warningText).toContain("Aviso de validação clínica");
  });

  it("4. enableGrounding aplica resolveAndFilterCitations, marca web_evidence sem protocolo curado e emite grounding_warning se só houver blogs leigos", async () => {
    // Caso A: 1 fonte PubMed aprovada + 1 blog leigo descartado + card sem protocolo curado -> web_evidence
    async function* mixedGroundingStream() {
      yield { event_type: "step.start", index: 0, step: { type: "model_output" } };
      yield {
        event_type: "step.delta",
        index: 0,
        delta: { type: "text", text: "Segundo literatura recente do PubMed." },
      };
      yield {
        event_type: "step.delta",
        index: 0,
        delta: {
          type: "text_annotation_delta",
          annotations: [
            {
              type: "url_citation",
              title: "Blog Leigo",
              url: "https://www.tuasaude.com/pneumonia/",
            },
            {
              type: "url_citation",
              title: "CAP Management PubMed",
              url: "https://pubmed.ncbi.nlm.nih.gov/12345678/",
            },
          ],
        },
      };
      yield {
        event_type: "step.start",
        index: 1,
        step: {
          type: "function_call",
          id: "fc-rx-web",
          name: "propose_prescription_draft",
          arguments: {
            items: [
              {
                name: "Azitromicina 500 mg",
                activeIngredient: "azitromicina",
                instructions: "Tomar 1 comp VO 1x/dia por 5 dias.",
              },
            ],
            groundingSource: {
              kind: "ai_suggestion",
              label: "Sugestão baseada em busca",
            },
          },
        },
      };
      yield { event_type: "step.stop", index: 1 };
      yield {
        event_type: "interaction.completed",
        interaction: {
          id: "int-ground-ok",
          status: "completed",
          usage: { total_input_tokens: 90, total_output_tokens: 40 },
        },
      };
    }

    mockInteractionsCreate.mockResolvedValueOnce(mixedGroundingStream());
    const service = createGeminiChatService("key-grounding");
    const emittedOk: AiSseEvent[] = [];

    await service.streamClinicalChat(
      {
        sessionId: "s-ground-ok",
        message: "Qual evidência para macrolídeo em PAC?",
        history: [],
        enableGrounding: true,
      },
      (ev) => emittedOk.push(ev),
    );

    expect(emittedOk).toContainEqual(
      expect.objectContaining({
        event: "status",
        data: expect.objectContaining({ phase: "web_search" }),
      }),
    );

    const citationsEvent = emittedOk.find((e) => e.event === "citations");
    expect(citationsEvent).toBeDefined();
    if (citationsEvent?.event === "citations") {
      expect(citationsEvent.data.citations).toHaveLength(1);
      expect(citationsEvent.data.citations[0]).toMatchObject({
        url: "https://pubmed.ncbi.nlm.nih.gov/12345678/",
        tier: "tier2_peer_reviewed",
        sourceLabel: "PubMed / NCBI",
      });
    }
    expect(emittedOk.some((e) => e.event === "grounding_warning")).toBe(false);

    const cardEvent = emittedOk.find((e) => e.event === "tool_card");
    expect(cardEvent).toBeDefined();
    if (cardEvent?.event === "tool_card" && cardEvent.data.card.cardType === "prescription_draft") {
      expect(cardEvent.data.card.groundingSource?.kind).toBe("web_evidence");
    }

    // Caso B (adversarial): apenas blogs leigos -> emite grounding_warning e zero citations
    async function* layBlogsOnlyStream() {
      yield { event_type: "step.start", index: 0, step: { type: "model_output" } };
      yield {
        event_type: "step.delta",
        index: 0,
        delta: { type: "text", text: "Encontrei informações gerais." },
      };
      yield {
        event_type: "step.delta",
        index: 0,
        delta: {
          type: "text_annotation_delta",
          annotations: [
            { type: "url_citation", title: "Tua Saúde", url: "https://www.tuasaude.com/febre" },
            {
              type: "url_citation",
              title: "Minha Vida",
              url: "https://www.minhavida.com.br/gripe",
            },
          ],
        },
      };
      yield {
        event_type: "interaction.completed",
        interaction: {
          id: "int-ground-warn",
          status: "completed",
          usage: { total_input_tokens: 70, total_output_tokens: 20 },
        },
      };
    }

    mockInteractionsCreate.mockResolvedValueOnce(layBlogsOnlyStream());
    const emittedWarn: AiSseEvent[] = [];

    await service.streamClinicalChat(
      {
        sessionId: "s-ground-warn",
        message: "Chá para gripe?",
        history: [],
        enableGrounding: true,
      },
      (ev) => emittedWarn.push(ev),
    );

    expect(emittedWarn.some((e) => e.event === "citations")).toBe(false);
    expect(emittedWarn).toContainEqual(
      expect.objectContaining({
        event: "grounding_warning",
        data: expect.objectContaining({
          filteredOutCount: 2,
          message: expect.stringContaining("diretriz oficial"),
        }),
      }),
    );
  });

  it("5. parseChatStreamRequest aceita clinicalContext expandido e descarta qualquer campo PII injetado", () => {
    const parsed = parseChatStreamRequest({
      sessionId: "sess-ctx",
      message: "Revisar receita e pendências do leito",
      reasoningMode: "deep",
      surface: "hospital_bed",
      history: [],
      clinicalContext: {
        patientAgeText: "64 anos",
        patientWeightKg: 78,
        patientSex: "M",
        patientAllergies: ["Penicilina"],
        activePrescriptionCount: 1,
        activeTab: "hospital",
        // PII injetada (deve ser removida)
        patientName: "José da Silva",
        patientCpf: "123.456.789-00",
        patientCns: "700000000000001",
        medicalRecordNumber: "PRONT-998877",
        activePrescriptionItems: [
          {
            id: "rx-1",
            name: "Dipirona 500 mg",
            presentation: "Comprimido",
            route: "Oral",
            quantity: "1 caixa",
            regimeReceita: "simples",
            patientName: "VAZAMENTO",
          },
        ],
        selectedExams: [
          {
            name: "Creatinina sérica",
            category: "Bioquímica",
            urgency: "urgent",
            patientCpf: "000.000.000-00",
          },
        ],
        activeDocumentSummary: {
          kind: "editor_a4",
          id: "doc-1",
          title: "Relatório de Alta",
          excerpt: "Paciente evoluiu estável em enfermaria clínica.",
          patientName: "VAZAMENTO DOC",
        },
        activeHospitalBedContext: {
          wardAndBed: "Enfermaria B - Leito 04",
          stayDays: 5,
          specialtyTemplate: "Clínica Médica",
          allergiesText: "Penicilina",
          diagnosticHypotheses: ["PAC grave"],
          latestLabDeltas: ["PCR 120 -> 45 mg/L"],
          latestScores: ["CURB-65: 2"],
          pendingItems: ["Checar hemocultura"],
          activeConductSummary: "Ceftriaxona + Claritromicina D3",
          patientName: "VAZAMENTO LEITO",
          medicalRecordNumber: "PRONT-123",
        },
      },
    });

    expect(parsed.reasoningMode).toBe("deep");
    expect(parsed.surface).toBe("hospital_bed");
    expect(parsed.clinicalContext?.activePrescriptionItems).toHaveLength(1);
    expect(parsed.clinicalContext?.selectedExams).toHaveLength(1);
    expect(parsed.clinicalContext?.activeDocumentSummary?.kind).toBe("editor_a4");
    expect(parsed.clinicalContext?.activeHospitalBedContext?.wardAndBed).toBe(
      "Enfermaria B - Leito 04",
    );

    const serialized = JSON.stringify(parsed);
    expect(serialized).not.toContain("patientName");
    expect(serialized).not.toContain("patientCpf");
    expect(serialized).not.toContain("patientCns");
    expect(serialized).not.toContain("medicalRecordNumber");
    expect(serialized).not.toContain("José da Silva");
    expect(serialized).not.toContain("123.456.789-00");
    expect(serialized).not.toContain("PRONT-998877");
  });

  it("6. Valida propose_sus_form (anti-invenção/strip PII e lab sem verifiedExcerpts), propose_hospital_action, propose_clinical_score, remove_items e revise_current", () => {
    // 6a. propose_sus_form remove PII e campos lab/vigilância sem verifiedExcerpts, mantendo campos regulatórios
    const susUnverified = validateToolCallToCardDetailed("propose_sus_form", {
      docId: "apac_principal",
      fields: {
        sigtapCode: "0206010079",
        procedureName: "Tomografia computadorizada de crânio",
        cid10Code: "G43.9",
        clinicalJustification: "Cefaleia com sinais de alarme para investigação neurovascular.",
        // PII e campos objetivos sem verifiedExcerpts -> devem ser removidos!
        patientName: "Maria Oliveira",
        patientCpf: "111.222.333-44",
        patientCns: "898001234567890",
        renalCreatinine: "1,8 mg/dL",
        renalEtfg: "42 mL/min",
        sinanNumber: "2026-9999",
        symptomsStartDate: "2026-12-01",
        gynecologyDum: "2026-11-10",
      },
    });
    expect(susUnverified.ok).toBe(true);
    if (susUnverified.ok && susUnverified.card.cardType === "sus_form_draft") {
      expect(susUnverified.card.docId).toBe("apac_principal");
      expect(susUnverified.card.fields.sigtapCode).toBe("0206010079");
      expect(susUnverified.card.fields.cid10Code).toBe("G43.9");
      expect(susUnverified.card.fields.renalCreatinine).toBeUndefined();
      expect(susUnverified.card.fields.renalEtfg).toBeUndefined();
      expect(susUnverified.card.fields.sinanNumber).toBeUndefined();
      expect(susUnverified.card.fields.symptomsStartDate).toBeUndefined();
      expect(susUnverified.card.fields.gynecologyDum).toBeUndefined();
      expect((susUnverified.card.fields as Record<string, unknown>).patientName).toBeUndefined();
      expect(susUnverified.strippedFields).toEqual(
        expect.arrayContaining([
          "patientName",
          "patientCpf",
          "patientCns",
          "renalCreatinine",
          "renalEtfg",
          "sinanNumber",
          "symptomsStartDate",
          "gynecologyDum",
        ]),
      );
    }

    // 6b. propose_sus_form preserva campo objetivo quando ancorado em verifiedExcerpts válido
    const susVerified = validateToolCallToCardDetailed("propose_sus_form", {
      docId: "lme_medicamentos",
      fields: {
        cid10Code: "N18.3",
        clinicalJustification: "Doença renal crônica estágio 3 em acompanhamento nefro.",
        renalCreatinine: "1,6 mg/dL",
      },
      lmeMedications: [{ name: "Alfaepoetina 4000 UI", quantities: ["12", "12", "12"] }],
      verifiedExcerpts: [
        {
          field: "renalCreatinine",
          value: "1,6 mg/dL",
          sourceQuote: "Creatinina sérica de 1,6 mg/dL em 10/12/2026",
          isCriticalNumeric: true,
        },
      ],
    });
    expect(susVerified.ok).toBe(true);
    if (susVerified.ok && susVerified.card.cardType === "sus_form_draft") {
      expect(susVerified.card.fields.renalCreatinine).toBe("1,6 mg/dL");
      expect(susVerified.card.lmeMedications).toHaveLength(1);
    }

    // 6b-adversarial: divergência decimal 10x (16 mg/dL vs quote 1,6 mg/dL) descarta renalCreatinine
    const susDecimalMismatch = validateToolCallToCardDetailed("propose_sus_form", {
      docId: "lme_medicamentos",
      fields: {
        cid10Code: "N18.3",
        renalCreatinine: "16 mg/dL",
      },
      verifiedExcerpts: [
        {
          field: "renalCreatinine",
          value: "16 mg/dL",
          sourceQuote: "Creatinina sérica de 1,6 mg/dL em 10/12/2026",
          isCriticalNumeric: true,
        },
      ],
    });
    expect(susDecimalMismatch.ok).toBe(true);
    if (susDecimalMismatch.ok && susDecimalMismatch.card.cardType === "sus_form_draft") {
      expect(susDecimalMismatch.card.fields.renalCreatinine).toBeUndefined();
      expect(susDecimalMismatch.strippedFields).toContain("renalCreatinine");
    }

    // 6c. propose_hospital_action válido e rejeição de ação vazia
    const hospitalOk = validateToolCallToCardDetailed("propose_hospital_action", {
      bedId: "bed-04",
      wardAndBed: "Enfermaria B - Leito 04",
      evolutionAppendText: "Afebril há 48h, melhora de dispneia.",
      addPendingItems: ["Reavaliar alta após PCR de controle"],
      completePendingItems: ["Checar hemocultura"],
    });
    expect(hospitalOk.ok).toBe(true);
    if (hospitalOk.ok && hospitalOk.card.cardType === "hospital_action") {
      expect(hospitalOk.card.addPendingItems).toEqual(["Reavaliar alta após PCR de controle"]);
    }

    const hospitalEmpty = validateToolCallToCardDetailed("propose_hospital_action", {
      bedId: "bed-04",
    });
    expect(hospitalEmpty.ok).toBe(false);

    // 6d. propose_clinical_score valida ID contra catálogo real de 114 escores
    const scoreOk = validateToolCallToCardDetailed("propose_clinical_score", {
      calculatorId: "calc_curb65",
      rationale: "Estratificar gravidade de pneumonia adquirida na comunidade.",
      suggestedInputs: { "curb65-idade": true },
    });
    expect(scoreOk.ok).toBe(true);
    if (scoreOk.ok && scoreOk.card.cardType === "clinical_score") {
      expect(scoreOk.card.calculatorId).toBe("calc_curb65");
      expect(scoreOk.card.acronym).toBe("CURB-65");
    }

    const scoreFake = validateToolCallToCardDetailed("propose_clinical_score", {
      calculatorId: "calc_inexistente_xyz",
      rationale: "Teste adversarial",
    });
    expect(scoreFake.ok).toBe(false);

    // 6e. propose_prescription_draft permite items: [] apenas em mode === "remove_items" com removeItemIds >= 1
    const removeOk = validateToolCallToCardDetailed("propose_prescription_draft", {
      mode: "remove_items",
      removeItemIds: ["rx-1"],
      items: [],
      clinicalRationale: "Remover item duplicado da receita.",
    });
    expect(removeOk.ok).toBe(true);
    if (removeOk.ok && removeOk.card.cardType === "prescription_draft") {
      expect(removeOk.card.mode).toBe("remove_items");
      expect(removeOk.card.removeItemIds).toEqual(["rx-1"]);
      expect(removeOk.card.items).toEqual([]);
    }

    const removeEmptyIds = validateToolCallToCardDetailed("propose_prescription_draft", {
      mode: "remove_items",
      removeItemIds: [],
      items: [],
    });
    expect(removeEmptyIds.ok).toBe(false);

    const appendEmptyItems = validateToolCallToCardDetailed("propose_prescription_draft", {
      mode: "append",
      items: [],
    });
    expect(appendEmptyItems.ok).toBe(false);

    // 6f. propose_free_document_a4 aceita mode: "revise_current"
    const revisedDoc = validateToolCallToCardDetailed("propose_free_document_a4", {
      mode: "revise_current",
      title: "Relatório Clínico Revisado",
      documentKind: "report",
      sections: [
        { heading: "Conclusão", paragraphs: ["Paciente apto a acompanhamento ambulatorial."] },
      ],
    });
    expect(revisedDoc.ok).toBe(true);
    if (revisedDoc.ok && revisedDoc.card.cardType === "free_document_a4") {
      expect(revisedDoc.card.mode).toBe("revise_current");
    }
  });

  it("7. Adversarial SUS (susSemDadosInventados): rejeita sourceQuote sem números e ex.field de 1 caractere", () => {
    // 7a. sourceQuote genérica sem números com ex.value auto-atestado -> deve descartar ambos
    const numberlessQuote = validateToolCallToCardDetailed("propose_sus_form", {
      docId: "apac_principal",
      fields: {
        cid10Code: "N18.3",
        clinicalJustification: "Acompanhamento de doença renal crônica em ambulatório.",
        renalCreatinine: "2,4 mg/dL",
        sinanNumber: "2026-4455",
      },
      verifiedExcerpts: [
        {
          field: "renalCreatinine",
          value: "2,4 mg/dL",
          sourceQuote: "Paciente com doença renal crônica",
          isCriticalNumeric: true,
        },
        {
          field: "sinanNumber",
          value: "2026-4455",
          sourceQuote: "Paciente notificado no SINAN",
        },
      ],
    });
    expect(numberlessQuote.ok).toBe(true);
    if (numberlessQuote.ok && numberlessQuote.card.cardType === "sus_form_draft") {
      expect(numberlessQuote.card.fields.renalCreatinine).toBeUndefined();
      expect(numberlessQuote.card.fields.sinanNumber).toBeUndefined();
      expect(numberlessQuote.strippedFields).toEqual(
        expect.arrayContaining(["renalCreatinine", "sinanNumber"]),
      );
    }

    // 7b. ex.field de 1 caractere ("s", "a") mesmo com número na quote -> deve descartar
    const oneCharField = validateToolCallToCardDetailed("propose_sus_form", {
      docId: "apac_principal",
      fields: {
        cid10Code: "N18.3",
        renalCreatinine: "1,9 mg/dL",
        sinanNumber: "2026-7788",
      },
      verifiedExcerpts: [
        {
          field: "a",
          value: "1,9 mg/dL",
          sourceQuote: "Creatinina 1,9 mg/dL",
        },
        {
          field: "s",
          value: "2026-7788",
          sourceQuote: "SINAN 2026-7788",
        },
      ],
    });
    expect(oneCharField.ok).toBe(true);
    if (oneCharField.ok && oneCharField.card.cardType === "sus_form_draft") {
      expect(oneCharField.card.fields.renalCreatinine).toBeUndefined();
      expect(oneCharField.card.fields.sinanNumber).toBeUndefined();
      expect(oneCharField.strippedFields).toEqual(
        expect.arrayContaining(["renalCreatinine", "sinanNumber"]),
      );
    }

    // 7c. Controle positivo: alias exato de 2 chars ("cr") + número literal na quote -> aceito
    const exactShortAlias = validateToolCallToCardDetailed("propose_sus_form", {
      docId: "apac_principal",
      fields: {
        cid10Code: "N18.3",
        renalCreatinine: "1,4 mg/dL",
      },
      verifiedExcerpts: [
        {
          field: "cr",
          value: "1,4 mg/dL",
          sourceQuote: "Cr sérica 1,4 mg/dL em 12/12/2026",
        },
      ],
    });
    expect(exactShortAlias.ok).toBe(true);
    if (exactShortAlias.ok && exactShortAlias.card.cardType === "sus_form_draft") {
      expect(exactShortAlias.card.fields.renalCreatinine).toBe("1,4 mg/dL");
    }
  });

  it("8. enableGrounding sobrescreve curated_protocol não respaldado por lookup para web_evidence, mas preserva quando há match real de catálogo", async () => {
    // Caso A: modelo alega curated_protocol sem nenhum lookup -> sobrescrito para web_evidence
    async function* unbackedCuratedStream() {
      yield { event_type: "step.start", index: 0, step: { type: "model_output" } };
      yield {
        event_type: "step.delta",
        index: 0,
        delta: { type: "text", text: "Sugestão terapêutica." },
      };
      yield {
        event_type: "step.start",
        index: 1,
        step: {
          type: "function_call",
          id: "fc-unbacked-curated",
          name: "propose_prescription_draft",
          arguments: {
            items: [
              {
                name: "Amoxicilina 500 mg",
                activeIngredient: "amoxicilina",
                instructions: "Tomar 1 cápsula VO 8/8h por 7 dias.",
              },
            ],
            groundingSource: {
              kind: "curated_protocol",
              label: "Protocolo alegado sem consulta",
            },
          },
        },
      };
      yield { event_type: "step.stop", index: 1 };
      yield {
        event_type: "interaction.completed",
        interaction: {
          id: "int-unbacked",
          status: "completed",
          usage: { total_input_tokens: 40, total_output_tokens: 20 },
        },
      };
    }

    mockInteractionsCreate.mockResolvedValueOnce(unbackedCuratedStream());
    const service = createGeminiChatService("key-curated-check");
    const unbackedEvents: AiSseEvent[] = [];
    await service.streamClinicalChat(
      {
        sessionId: "s-unbacked",
        message: "Amoxicilina adulto",
        history: [],
        enableGrounding: true,
      },
      (ev) => unbackedEvents.push(ev),
    );
    const unbackedCardEv = unbackedEvents.find((e) => e.event === "tool_card");
    expect(unbackedCardEv).toBeDefined();
    if (
      unbackedCardEv?.event === "tool_card" &&
      unbackedCardEv.data.card.cardType === "prescription_draft"
    ) {
      expect(unbackedCardEv.data.card.groundingSource?.kind).toBe("web_evidence");
    }

    // Caso B: turno 1 faz lookup_pediatric_medications com match real -> turno 2 preserva curated_protocol
    async function* turn1CuratedLookup() {
      yield {
        event_type: "step.start",
        index: 0,
        step: {
          type: "function_call",
          id: "fc-lookup-ok",
          name: "lookup_pediatric_medications",
          arguments: { query: "amoxicilina" },
        },
      };
      yield { event_type: "step.stop", index: 0 };
      yield {
        event_type: "interaction.completed",
        interaction: {
          id: "int-cur-1",
          status: "requires_action",
          usage: { total_input_tokens: 50, total_output_tokens: 15 },
        },
      };
    }

    async function* turn2CuratedCard() {
      yield { event_type: "step.start", index: 0, step: { type: "model_output" } };
      yield {
        event_type: "step.delta",
        index: 0,
        delta: { type: "text", text: "Amoxicilina confirmada no catálogo pediátrico." },
      };
      yield {
        event_type: "step.start",
        index: 1,
        step: {
          type: "function_call",
          id: "fc-backed-curated",
          name: "propose_prescription_draft",
          arguments: {
            items: [
              {
                name: "Amoxicilina 250 mg/5 mL",
                activeIngredient: "amoxicilina",
                instructions: "Administrar 5 mL VO 8/8h por 7 dias.",
              },
            ],
            groundingSource: {
              kind: "curated_protocol",
              label: "Catálogo Pediátrico PresCMed",
            },
          },
        },
      };
      yield { event_type: "step.stop", index: 1 };
      yield {
        event_type: "interaction.completed",
        interaction: {
          id: "int-cur-2",
          status: "completed",
          usage: { total_input_tokens: 70, total_output_tokens: 30 },
        },
      };
    }

    mockInteractionsCreate
      .mockResolvedValueOnce(turn1CuratedLookup())
      .mockResolvedValueOnce(turn2CuratedCard());

    const backedEvents: AiSseEvent[] = [];
    await service.streamClinicalChat(
      {
        sessionId: "s-backed",
        message: "Amoxicilina criança 15 kg",
        history: [],
        enableGrounding: true,
        clinicalContext: { patientWeightKg: 15 },
      },
      (ev) => backedEvents.push(ev),
    );
    const backedCardEv = backedEvents.find((e) => e.event === "tool_card");
    expect(backedCardEv).toBeDefined();
    if (
      backedCardEv?.event === "tool_card" &&
      backedCardEv.data.card.cardType === "prescription_draft"
    ) {
      expect(backedCardEv.data.card.groundingSource?.kind).toBe("curated_protocol");
    }
  });

  it("9. Omite GEMINI_LOOKUP_TOOLS no último turno do loop e evita stream vazio ao esgotar turnos", async () => {
    const toolsByTurn: Array<Array<{ type: string; name?: string }>> = [];

    async function* makeLookupTurn(id: string, name: string, query: string) {
      yield {
        event_type: "step.start",
        index: 0,
        step: {
          type: "function_call",
          id,
          name,
          arguments: { query },
        },
      };
      yield { event_type: "step.stop", index: 0 };
      yield {
        event_type: "interaction.completed",
        interaction: {
          id: `int-${id}`,
          status: "requires_action",
          usage: { total_input_tokens: 30, total_output_tokens: 10 },
        },
      };
    }

    mockInteractionsCreate
      .mockImplementationOnce(async (params: Record<string, unknown>) => {
        toolsByTurn.push(params.tools as Array<{ type: string; name?: string }>);
        return makeLookupTurn("l1", "lookup_curated_protocols", "pneumonia");
      })
      .mockImplementationOnce(async (params: Record<string, unknown>) => {
        toolsByTurn.push(params.tools as Array<{ type: string; name?: string }>);
        return makeLookupTurn("l2", "lookup_medication_catalog", "amoxicilina");
      })
      .mockImplementationOnce(async (params: Record<string, unknown>) => {
        toolsByTurn.push(params.tools as Array<{ type: string; name?: string }>);
        // Mesmo que o modelo ainda tente chamar lookup ou não emita texto/card na volta final:
        return makeLookupTurn("l3", "lookup_sus_forms", "apac");
      });

    const service = createGeminiChatService("key-exhaust");
    const emitted: AiSseEvent[] = [];
    const result = await service.streamClinicalChat(
      {
        sessionId: "s-exhaust",
        message: "Consultar múltiplos catálogos",
        history: [],
      },
      (ev) => emitted.push(ev),
    );

    expect(mockInteractionsCreate).toHaveBeenCalledTimes(3);
    expect(toolsByTurn[0]?.some((t) => t.name?.startsWith("lookup_"))).toBe(true);
    expect(toolsByTurn[1]?.some((t) => t.name?.startsWith("lookup_"))).toBe(true);
    // No 3º e último turno, todas as tools lookup_* foram omitidas
    expect(toolsByTurn[2]?.some((t) => t.name?.startsWith("lookup_"))).toBe(false);
    expect(toolsByTurn[2]?.some((t) => t.name === "propose_prescription_draft")).toBe(true);

    // Fallback textual garante que o stream nunca termina vazio nem preso em requires_action
    const fullText = emitted
      .filter((e): e is Extract<AiSseEvent, { event: "text_delta" }> => e.event === "text_delta")
      .map((e) => e.data.text)
      .join("");
    expect(fullText.trim().length).toBeGreaterThan(10);
    expect(result.finishReason).toBe("stop");
  });

  it("10. Emite aviso de validação clínica mesmo em falha parcial quando outro cartão foi bem-sucedido no mesmo turno", async () => {
    async function* partialFailureTurn1() {
      yield {
        event_type: "step.start",
        index: 0,
        step: {
          type: "function_call",
          id: "fc-good-exam-partial",
          name: "propose_exam_order",
          arguments: {
            exams: [{ name: "Hemograma completo", urgency: "routine" }],
            clinicalIndication: "Avaliação inicial",
          },
        },
      };
      yield { event_type: "step.stop", index: 0 };
      yield {
        event_type: "step.start",
        index: 1,
        step: {
          type: "function_call",
          id: "fc-bad-score-1",
          name: "propose_clinical_score",
          arguments: {
            calculatorId: "calc_nao_existe_1",
            rationale: "Teste falha parcial",
          },
        },
      };
      yield { event_type: "step.stop", index: 1 };
      yield {
        event_type: "interaction.completed",
        interaction: {
          id: "int-partial-1",
          status: "requires_action",
          usage: { total_input_tokens: 60, total_output_tokens: 25 },
        },
      };
    }

    async function* stillBrokenScoreTurn2() {
      yield {
        event_type: "step.start",
        index: 0,
        step: {
          type: "function_call",
          id: "fc-bad-score-2",
          name: "propose_clinical_score",
          arguments: {
            calculatorId: "calc_nao_existe_2",
            rationale: "Continua inválido",
          },
        },
      };
      yield { event_type: "step.stop", index: 0 };
      yield {
        event_type: "interaction.completed",
        interaction: {
          id: "int-partial-2",
          status: "completed",
          usage: { total_input_tokens: 80, total_output_tokens: 20 },
        },
      };
    }

    mockInteractionsCreate
      .mockResolvedValueOnce(partialFailureTurn1())
      .mockResolvedValueOnce(stillBrokenScoreTurn2());

    const service = createGeminiChatService("key-partial");
    const emitted: AiSseEvent[] = [];
    await service.streamClinicalChat(
      {
        sessionId: "s-partial",
        message: "Pedir hemograma e abrir escore",
        history: [],
      },
      (ev) => emitted.push(ev),
    );

    // Cartão 1 válido foi emitido
    expect(emitted).toContainEqual(
      expect.objectContaining({
        event: "tool_card",
        data: expect.objectContaining({
          card: expect.objectContaining({ cardType: "exam_order" }),
        }),
      }),
    );

    // Aviso de falha do cartão 2 NÃO foi suprimido
    const fullText = emitted
      .filter((e): e is Extract<AiSseEvent, { event: "text_delta" }> => e.event === "text_delta")
      .map((e) => e.data.text)
      .join("");
    expect(fullText).toContain("Aviso de validação clínica");
    expect(fullText).toContain("propose_clinical_score");
  });

  it("11. Final Fix Wave — C3 SUS data/SINAN ordenados exatos, I1 downgrade de curated_protocol sem grounding, I2 ID do leito e Item 9 agrupamento paralelo de function_call", async () => {
    // C3 (server): rejeita transposição DD/MM, repetição de dígitos, ano +1 e SINAN adulterado; aceita equivalência ISO/BR e SINAN exato
    const susAdversarial = validateToolCallToCardDetailed("propose_sus_form", {
      docId: "siscan_citopatologico",
      fields: {
        cid10Code: "N87.0",
        gynecologyDum: "10/03/2025",
        symptomsStartDate: "05/05/2025",
        sinanNumber: "1239999",
      },
      verifiedExcerpts: [
        { field: "gynecologyDum", value: "10/03/2025", sourceQuote: "DUM 03/10/2025" },
        { field: "symptomsStartDate", value: "05/05/2025", sourceQuote: "Início 05/03/2025" },
        { field: "sinanNumber", value: "1239999", sourceQuote: "SINAN 1234567" },
      ],
    });
    expect(susAdversarial.ok).toBe(true);
    if (susAdversarial.ok && susAdversarial.card.cardType === "sus_form_draft") {
      expect(susAdversarial.card.fields.gynecologyDum).toBeUndefined();
      expect(susAdversarial.card.fields.symptomsStartDate).toBeUndefined();
      expect(susAdversarial.card.fields.sinanNumber).toBeUndefined();
      expect(susAdversarial.strippedFields).toEqual(
        expect.arrayContaining(["gynecologyDum", "symptomsStartDate", "sinanNumber"]),
      );
    }

    const susOffByOne = validateToolCallToCardDetailed("propose_sus_form", {
      docId: "gal_lacen_geral",
      fields: {
        cid10Code: "A90",
        symptomsStartDate: "10/03/2026",
        sinanNumber: "1234568",
      },
      verifiedExcerpts: [
        { field: "symptomsStartDate", value: "10/03/2026", sourceQuote: "Início 10/03/2025" },
        { field: "sinanNumber", value: "1234568", sourceQuote: "SINAN 1234567" },
      ],
    });
    expect(susOffByOne.ok).toBe(true);
    if (susOffByOne.ok && susOffByOne.card.cardType === "sus_form_draft") {
      expect(susOffByOne.card.fields.symptomsStartDate).toBeUndefined();
      expect(susOffByOne.card.fields.sinanNumber).toBeUndefined();
    }

    const susValidIsoAndExact = validateToolCallToCardDetailed("propose_sus_form", {
      docId: "gal_lacen_geral",
      fields: {
        cid10Code: "A90",
        symptomsStartDate: "2025-03-10",
        gynecologyDum: "2025-02-14",
        sinanNumber: "1234567",
      },
      verifiedExcerpts: [
        { field: "symptomsStartDate", value: "2025-03-10", sourceQuote: "Início 10/03/2025" },
        { field: "gynecologyDum", value: "2025-02-14", sourceQuote: "DUM 14/02/2025" },
        { field: "sinanNumber", value: "1234567", sourceQuote: "Notificação SINAN 1234567" },
      ],
    });
    expect(susValidIsoAndExact.ok).toBe(true);
    if (susValidIsoAndExact.ok && susValidIsoAndExact.card.cardType === "sus_form_draft") {
      expect(susValidIsoAndExact.card.fields.symptomsStartDate).toBe("2025-03-10");
      expect(susValidIsoAndExact.card.fields.gynecologyDum).toBe("2025-02-14");
      expect(susValidIsoAndExact.card.fields.sinanNumber).toBe("1234567");
    }

    // I1 (server): enableGrounding=false + hasCuratedCatalogMatch=false rebaixa curated_protocol fabricado para ai_suggestion
    const fabricatedDefault = validateToolCallToCardDetailed(
      "propose_prescription_draft",
      {
        items: [
          { name: "Dipirona 500 mg", activeIngredient: "dipirona", instructions: "Tomar 1 comp" },
        ],
        groundingSource: { kind: "curated_protocol", label: "Protocolo Inventado" },
      },
      { enableGrounding: false, hasCuratedCatalogMatch: false },
    );
    expect(fabricatedDefault.ok).toBe(true);
    if (fabricatedDefault.ok && fabricatedDefault.card.cardType === "prescription_draft") {
      expect(fabricatedDefault.card.groundingSource?.kind).toBe("ai_suggestion");
      expect(fabricatedDefault.card.groundingSource?.label).toBe("Sugestão IA (Revisão Médica)");
    }

    // I2 + Item 9: banner do leito inclui ID anônimo e chamadas paralelas agrupam function_call antes de function_result
    let capturedTurn1Prompt = "";
    let capturedTurn2Steps: Array<{ type: string; id?: string; call_id?: string }> = [];

    async function* parallelLookupTurn1() {
      yield {
        event_type: "step.start",
        index: 0,
        step: {
          type: "function_call",
          id: "fc-par-1",
          name: "lookup_curated_protocols",
          arguments: { query: "pneumonia" },
        },
      };
      yield { event_type: "step.stop", index: 0 };
      yield {
        event_type: "step.start",
        index: 1,
        step: {
          type: "function_call",
          id: "fc-par-2",
          name: "lookup_pediatric_medications",
          arguments: { query: "amoxicilina" },
        },
      };
      yield { event_type: "step.stop", index: 1 };
      yield {
        event_type: "interaction.completed",
        interaction: {
          id: "int-par-1",
          status: "requires_action",
          usage: { total_input_tokens: 70, total_output_tokens: 30 },
        },
      };
    }

    async function* parallelDoneTurn2() {
      yield { event_type: "step.start", index: 0, step: { type: "model_output" } };
      yield {
        event_type: "step.delta",
        index: 0,
        delta: { type: "text", text: "Leito revisado." },
      };
      yield {
        event_type: "interaction.completed",
        interaction: {
          id: "int-par-2",
          status: "completed",
          usage: { total_input_tokens: 120, total_output_tokens: 15 },
        },
      };
    }

    mockInteractionsCreate
      .mockImplementationOnce(
        async (params: { input: Array<{ content?: Array<{ text?: string }> }> }) => {
          capturedTurn1Prompt = params.input[0]?.content?.[0]?.text ?? "";
          return parallelLookupTurn1();
        },
      )
      .mockImplementationOnce(
        async (params: { input: Array<{ type: string; id?: string; call_id?: string }> }) => {
          capturedTurn2Steps = [...params.input];
          return parallelDoneTurn2();
        },
      );

    const service = createGeminiChatService("key-final-wave");
    await service.streamClinicalChat(
      {
        sessionId: "s-bed-parallel",
        message: "Revisar conduta antibiótica",
        history: [],
        surface: "hospital_bed",
        clinicalContext: {
          activeTab: "hospital",
          activeDocumentSummary: { kind: "hospital_bed", id: "bed-110-15", title: "Leito 110-15" },
          activeHospitalBedContext: { wardAndBed: "110-15", allergiesText: "Dipirona" },
        },
      },
      () => {},
    );

    expect(capturedTurn1Prompt).toContain("ID do leito: bed-110-15");
    expect(capturedTurn2Steps.map((s) => s.type)).toEqual([
      "user_input",
      "function_call",
      "function_call",
      "function_result",
      "function_result",
    ]);
    expect(capturedTurn2Steps[1]?.id).toBe("fc-par-1");
    expect(capturedTurn2Steps[2]?.id).toBe("fc-par-2");
    expect(capturedTurn2Steps[3]?.call_id).toBe("fc-par-1");
    expect(capturedTurn2Steps[4]?.call_id).toBe("fc-par-2");
  });

  it("12. Modo stateless Gemini 4 (store: false): preserva ThoughtStep + thought_signature, GoogleSearch* + signature, ev.interaction.steps e auto-reparo Zod sem duplicar function_call", async () => {
    // 12a. Turno 1 emite google_search_call + google_search_result + thought (summary + signature) + lookup_medication_catalog (arguments_delta)
    let capturedCombinedTurn2: Array<Record<string, unknown>> = [];

    async function* combinedSearchThoughtLookupTurn1() {
      yield {
        event_type: "step.start",
        index: 0,
        step: { type: "google_search_call", id: "gs-call-1", signature: "", arguments: {} },
      };
      yield {
        event_type: "step.delta",
        index: 0,
        delta: {
          type: "google_search_call",
          signature: "sig_gs_call_001",
          arguments: { queries: ["dipirona posologia anvisa"] },
        },
      };
      yield { event_type: "step.stop", index: 0 };

      yield {
        event_type: "step.start",
        index: 1,
        step: { type: "google_search_result", call_id: "gs-call-1", signature: "", result: [] },
      };
      yield {
        event_type: "step.delta",
        index: 1,
        delta: {
          type: "google_search_result",
          signature: "sig_gs_res_002",
          is_error: false,
          result: [{ title: "ANVISA", url: "https://www.gov.br/anvisa" }],
        },
      };
      yield { event_type: "step.stop", index: 1 };

      yield { event_type: "step.start", index: 2, step: { type: "thought" } };
      yield {
        event_type: "step.delta",
        index: 2,
        delta: {
          type: "thought_summary",
          content: { type: "text", text: "Consultando catálogo PresCMed." },
        },
      };
      yield {
        event_type: "step.delta",
        index: 2,
        delta: { type: "thought_signature", signature: "sig_thought_abc123" },
      };
      yield { event_type: "step.stop", index: 2 };

      yield {
        event_type: "step.start",
        index: 3,
        step: {
          type: "function_call",
          id: "fc-med-1",
          name: "lookup_medication_catalog",
          arguments: {},
        },
      };
      yield {
        event_type: "step.delta",
        index: 3,
        delta: { type: "arguments_delta", arguments: '{"query":"dipirona"}' },
      };
      yield { event_type: "step.stop", index: 3 };

      yield {
        event_type: "interaction.completed",
        interaction: {
          id: "int-comb-1",
          status: "requires_action",
          usage: { total_input_tokens: 100, total_output_tokens: 40 },
        },
      };
    }

    async function* combinedTurn2Done() {
      yield { event_type: "step.start", index: 0, step: { type: "model_output" } };
      yield {
        event_type: "step.delta",
        index: 0,
        delta: { type: "text", text: "Prescrição validada com busca e catálogo." },
      };
      yield {
        event_type: "interaction.completed",
        interaction: {
          id: "int-comb-2",
          status: "completed",
          usage: { total_input_tokens: 180, total_output_tokens: 30 },
        },
      };
    }

    mockInteractionsCreate
      .mockImplementationOnce(async () => combinedSearchThoughtLookupTurn1())
      .mockImplementationOnce(async (params: { input: Array<Record<string, unknown>> }) => {
        capturedCombinedTurn2 = [...params.input];
        return combinedTurn2Done();
      });

    const service = createGeminiChatService("key-stateless-sig");
    await service.streamClinicalChat(
      {
        sessionId: "s-sig-combined",
        message: "Prescreva dipirona 500 mg com evidência web",
        history: [],
        enableGrounding: true,
      },
      () => {},
    );

    expect(capturedCombinedTurn2.map((s) => s.type)).toEqual([
      "user_input",
      "google_search_call",
      "google_search_result",
      "thought",
      "function_call",
      "function_result",
    ]);
    expect(capturedCombinedTurn2[1]).toMatchObject({
      type: "google_search_call",
      id: "gs-call-1",
      signature: "sig_gs_call_001",
      arguments: { queries: ["dipirona posologia anvisa"] },
    });
    expect(capturedCombinedTurn2[2]).toMatchObject({
      type: "google_search_result",
      call_id: "gs-call-1",
      signature: "sig_gs_res_002",
      is_error: false,
    });
    expect(capturedCombinedTurn2[3]).toMatchObject({
      type: "thought",
      signature: "sig_thought_abc123",
      summary: [{ type: "text", text: "Consultando catálogo PresCMed." }],
    });
    expect(capturedCombinedTurn2[4]).toMatchObject({
      type: "function_call",
      id: "fc-med-1",
      name: "lookup_medication_catalog",
      arguments: { query: "dipirona" },
    });
    expect(capturedCombinedTurn2[5]).toMatchObject({
      type: "function_result",
      call_id: "fc-med-1",
      name: "lookup_medication_catalog",
    });

    // 12b. Auto-reparo Zod (is_error: true) também preserva ThoughtStep + signature e faz merge quando interaction.completed traz steps sem signature
    let capturedRepairTurn2: Array<Record<string, unknown>> = [];
    async function* repairWithThoughtTurn1() {
      yield { event_type: "step.start", index: 0, step: { type: "thought" } };
      yield {
        event_type: "step.delta",
        index: 0,
        delta: { type: "thought_signature", signature: "sig_repair_xyz" },
      };
      yield { event_type: "step.stop", index: 0 };
      yield {
        event_type: "step.start",
        index: 1,
        step: {
          type: "function_call",
          id: "fc-bad-repair",
          name: "propose_exam_order",
          arguments: { clinicalIndication: "Sem lista de exames" },
        },
      };
      yield { event_type: "step.stop", index: 1 };
      yield {
        event_type: "interaction.completed",
        interaction: {
          id: "int-rep-1",
          status: "requires_action",
          // Simula payload SSE que inclui steps mas omite signature -> deve herdar do delta
          steps: [
            { type: "thought" },
            {
              type: "function_call",
              id: "fc-bad-repair",
              name: "propose_exam_order",
              arguments: { clinicalIndication: "Sem lista de exames" },
            },
          ],
          usage: { total_input_tokens: 90, total_output_tokens: 20 },
        },
      };
    }

    mockInteractionsCreate
      .mockImplementationOnce(async () => repairWithThoughtTurn1())
      .mockImplementationOnce(async (params: { input: Array<Record<string, unknown>> }) => {
        capturedRepairTurn2 = [...params.input];
        return combinedTurn2Done();
      });

    await service.streamClinicalChat(
      {
        sessionId: "s-sig-repair",
        message: "Solicitar exames de rotina",
        history: [],
      },
      () => {},
    );

    expect(capturedRepairTurn2.map((s) => s.type)).toEqual([
      "user_input",
      "thought",
      "function_call",
      "function_result",
    ]);
    expect(capturedRepairTurn2[1]).toMatchObject({
      type: "thought",
      signature: "sig_repair_xyz",
    });
    expect(capturedRepairTurn2[3]).toMatchObject({
      type: "function_result",
      call_id: "fc-bad-repair",
      is_error: true,
    });

    // 12c. Log de erro upstream extrai upstreamReason técnico sem vazar PHI do paciente
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const fakeErr = Object.assign(
        new Error(
          'Status 400. Body: {"error":{"code":400,"message":"Thought signature is missing for step 1 on prompt for João Silva CPF 123.456.789-00","status":"INVALID_ARGUMENT"}}',
        ),
        { name: "BadRequestError", status: 400 },
      );
      mockInteractionsCreate.mockRejectedValueOnce(fakeErr);

      await expect(
        service.streamClinicalChat(
          {
            sessionId: "s-err-log",
            message: "Teste de erro",
            history: [],
          },
          () => {},
        ),
      ).rejects.toMatchObject({ status: 502, code: "UPSTREAM_AI_ERROR" });

      const loggedLine = String(warnSpy.mock.calls.at(-1)?.[0] ?? "");
      expect(loggedLine).toContain("thought signature");
      expect(loggedLine).toContain("invalid_argument");
      expect(loggedLine).not.toContain("João Silva");
      expect(loggedLine).not.toContain("123.456.789-00");
    } finally {
      warnSpy.mockRestore();
    }

    // 12d. Busca Web ativa + cartão A2UI sem texto no turno 1 -> dispara turno final exclusivo de síntese fundamentada com citações Tier 1/2
    let capturedSynthesisTools: unknown;
    async function* webCardOnlyTurn1() {
      yield { event_type: "step.start", index: 0, step: { type: "thought" } };
      yield {
        event_type: "step.delta",
        index: 0,
        delta: { type: "thought_signature", signature: "sig_web_card_1" },
      };
      yield { event_type: "step.stop", index: 0 };
      yield {
        event_type: "step.start",
        index: 1,
        step: {
          type: "function_call",
          id: "fc-ceftriaxona",
          name: "propose_prescription_draft",
          arguments: {
            items: [
              {
                name: "Ceftriaxona 1 g",
                activeIngredient: "ceftriaxona",
                instructions: "Administrar 2 g EV dose única inicial.",
              },
            ],
          },
        },
      };
      yield { event_type: "step.stop", index: 1 };
      yield {
        event_type: "interaction.completed",
        interaction: {
          id: "int-web-card-1",
          status: "requires_action",
          usage: { total_input_tokens: 110, total_output_tokens: 35 },
        },
      };
    }

    async function* webGroundedSynthesisTurn2() {
      yield { event_type: "step.start", index: 0, step: { type: "model_output" } };
      yield {
        event_type: "step.delta",
        index: 0,
        delta: {
          type: "text",
          text: "Conforme a Surviving Sepsis Campaign (SCCM), iniciar antibiótico na 1ª hora.",
        },
      };
      yield {
        event_type: "step.delta",
        index: 0,
        delta: {
          type: "text_annotation_delta",
          annotations: [
            {
              type: "url_citation",
              title: "Surviving Sepsis Campaign — SCCM",
              url: "https://www.sccm.org/survivingsepsiscampaign/guidelines-and-resources",
            },
          ],
        },
      };
      yield {
        event_type: "interaction.completed",
        interaction: {
          id: "int-web-synth-2",
          status: "completed",
          usage: { total_input_tokens: 160, total_output_tokens: 45 },
        },
      };
    }

    mockInteractionsCreate
      .mockImplementationOnce(async () => webCardOnlyTurn1())
      .mockImplementationOnce(async (params: { tools?: unknown }) => {
        capturedSynthesisTools = params.tools;
        return webGroundedSynthesisTurn2();
      });

    const webSynthEvents: AiSseEvent[] = [];
    await service.streamClinicalChat(
      {
        sessionId: "s-web-synth",
        message: "Resuma o pacote de 1h da Surviving Sepsis Campaign e sugira Ceftriaxona 2 g IV.",
        history: [],
        enableGrounding: true,
      },
      (ev) => webSynthEvents.push(ev),
    );

    expect(capturedSynthesisTools).toEqual([{ type: "google_search" }]);
    expect(webSynthEvents.some((e) => e.event === "tool_card")).toBe(true);
    expect(webSynthEvents.some((e) => e.event === "citations")).toBe(true);
    expect(webSynthEvents.some((e) => e.event === "grounding_warning")).toBe(false);
  });
});
