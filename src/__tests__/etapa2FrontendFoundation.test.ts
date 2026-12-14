import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AiSseEvent } from "../../shared/contracts/ai";
import {
  ClinicalSessionProvider,
  createClinicalSessionBridgeActions,
  mergeExamItemsDedup,
  useClinicalSessionActions,
  useClinicalSessionState,
} from "../contexts/ClinicalSessionContext";
import {
  createDefaultCertificate,
  createDefaultReferral,
  DEFAULT_DOCTOR,
  DEFAULT_PATIENT,
} from "../hooks/usePrescriptionSession";
import { ApiClientError, createApiClient, parseSseChunkBuffer } from "../services/api/apiClient";
import { getOptionalAppCheckToken } from "../services/cloud/firebaseClient";
import { db } from "../services/db";
import {
  AI_ABORT_STREAMS_EVENT,
  DEFAULT_LGPD_CONSENT,
  lgpdConsentService,
} from "../services/lgpdConsentService";
import type { ExamItem } from "../types";
import {
  clearLocalAiSessions,
  getLocalAiSession,
  listLocalAiSessions,
  saveLocalAiSession,
  sliceHistoryForApi,
} from "../utils/ai/aiSessionStorage";
import { createPiiRedactionSession, isValidCns, isValidCpf } from "../utils/ai/piiRedactor";

function installMockWindowWithEvents() {
  const listeners = new Map<string, Set<EventListener>>();
  const store = new Map<string, string>();
  const mockLocalStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(k: string) {
      return store.has(k) ? (store.get(k) ?? null) : null;
    },
    key(i: number) {
      return Array.from(store.keys())[i] ?? null;
    },
    removeItem(k: string) {
      store.delete(k);
    },
    setItem(k: string, v: string) {
      store.set(k, String(v));
    },
  };

  const mockWindow = {
    localStorage: mockLocalStorage,
    addEventListener(type: string, fn: EventListener) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)?.add(fn);
    },
    removeEventListener(type: string, fn: EventListener) {
      listeners.get(type)?.delete(fn);
    },
    dispatchEvent(ev: Event) {
      for (const fn of listeners.get(ev.type) ?? []) {
        fn(ev);
      }
      return true;
    },
  };

  Object.defineProperty(globalThis, "localStorage", {
    value: mockLocalStorage,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, "window", {
    value: mockWindow,
    configurable: true,
    writable: true,
  });

  return mockWindow;
}

const ClinicalContextProbe: React.FC = () => {
  const s = useClinicalSessionState();
  const a = useClinicalSessionActions();
  return React.createElement("span", null, `${s.activeTab}:${typeof a.addPrescriptionItems}`);
};

describe("Etapa 2 — ClinicalSessionContext, apiClient, piiRedactor & Dexie v4 aiSessions", () => {
  const originalWindow = globalThis.window;
  const originalLocalStorage = globalThis.localStorage;

  beforeEach(() => {
    installMockWindowWithEvents();
  });

  afterEach(() => {
    Object.defineProperty(globalThis, "window", {
      value: originalWindow,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "localStorage", {
      value: originalLocalStorage,
      configurable: true,
      writable: true,
    });
  });

  it("piiRedactor valida CPF mod-11 e CNS MS, evita falso positivo em códigos TUSS e re-hidrata com segurança", () => {
    expect(isValidCpf("52998224725")).toBe(true);
    expect(isValidCpf("11111111111")).toBe(false);
    expect(isValidCpf("12345678900")).toBe(false);

    // CNS válido iniciando em 7 (7*15 + 5*1 = 110, div 11 == 0) e iniciando em 1 (PIS + DV)
    expect(isValidCns("700000000000005")).toBe(true);
    expect(isValidCns("100000000000007")).toBe(true);
    expect(isValidCns("123456789012345")).toBe(false);

    const session = createPiiRedactionSession();
    const raw =
      "Paciente Joao da Silva (mãe Maria Aparecida), CPF 529.982.247-25, CNS 700000000000005, " +
      "tel (11) 98765-4321, email joao@exemplo.com, CEP 01001-000, código TUSS 12345678900.";

    const res = session.redact(raw, {
      enabled: true,
      patient: { name: "João da Silva", motherName: "Maria Aparecida" },
    });

    expect(res.redactedText).not.toContain("Joao da Silva");
    expect(res.redactedText).not.toContain("Maria Aparecida");
    expect(res.redactedText).not.toContain("529.982.247-25");
    expect(res.redactedText).not.toContain("700000000000005");
    expect(res.redactedText).not.toContain("98765-4321");
    expect(res.redactedText).not.toContain("joao@exemplo.com");
    expect(res.redactedText).not.toContain("01001-000");
    // Código de 11 dígitos com DV inválido NÃO deve ser confundido com CPF
    expect(res.redactedText).toContain("12345678900");
    expect(res.redactionsCount).toBeGreaterThanOrEqual(6);

    // Roundtrip em memória
    const restored = session.rehydrate(res.redactedText);
    expect(restored).toBe(raw);

    // Adversarial PII checks: e-mail com nome do paciente, NFD combining mark, nome 3 letras, SIGTAP 10 dígitos,
    // endereço, colisão com placeholder literal e rehydrate single-pass
    const advSession = createPiiRedactionSession();
    const advRaw =
      "Email ana@hospital.com.br, paciente Ana e Jose\u0301, mãe Maria Aparecida, " +
      "tel (11) 98765 4321, Rua das Flores 123, doc PACIENTE, ref [PACIENTE_NOME], SIGTAP 0301010072.";
    const advRes = advSession.redact(advRaw, {
      enabled: true,
      patient: {
        name: "Ana José Aparecida",
        motherName: "Maria Aparecida",
        documentNumber: "[PACIENTE_NOME]",
        address: "Rua das Flores 123",
      },
    });
    expect(advRes.redactedText).not.toContain("@hospital.com.br");
    expect(advRes.redactedText).not.toContain("Jose\u0301");
    expect(advRes.redactedText).not.toContain("\u0301");
    expect(advRes.redactedText).not.toContain("(11) 98765 4321");
    expect(advRes.redactedText).not.toContain("Rua das Flores 123");
    expect(advRes.redactedText).not.toContain("Maria Aparecida");
    expect(advRes.redactedText).toContain("0301010072");
    expect(advSession.rehydrate(advRes.redactedText)).toBe(advRaw);
    advSession.dispose();

    // Evento de limpeza de plantão apaga mapa de PII em memória
    window.dispatchEvent(new Event(AI_ABORT_STREAMS_EVENT));
    expect(session.rehydrate(res.redactedText)).toBe(res.redactedText);

    // Opt-out mantém texto intacto
    const disabled = session.redact(raw, { enabled: false });
    expect(disabled.redactedText).toBe(raw);
    expect(disabled.redactionsCount).toBe(0);
    session.dispose();
  });

  it("apiClient rejeita baseUrl/path inseguros, aborta postMultipart e cancela reader se onEvent falhar", async () => {
    expect(() => createApiClient({ baseUrl: "http://evil.example.com" })).toThrow(/HTTPS/);
    expect(() => createApiClient({ baseUrl: "//evil.example.com" })).toThrow(/inválida/);
    expect(() => createApiClient({ baseUrl: "https://api.example.com?leak=1" })).toThrow(/query/);
    expect(() => createApiClient({ baseUrl: "http://127.0.0.1:8080" })).not.toThrow();

    const fetchSpy = vi.fn();
    const safeClient = createApiClient({
      baseUrl: "https://prescmed-api.example.com",
      fetchFn: fetchSpy as unknown as typeof fetch,
      isOnline: () => true,
      getIdToken: async () => "ok",
      getAiConsentGranted: () => true,
    });
    await expect(safeClient.postMultipart("//evil.com/leak", new FormData())).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
    await expect(safeClient.postMultipart("/\\evil.com/leak", new FormData())).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
    expect(fetchSpy).not.toHaveBeenCalled();

    let readerCancelled = false;
    const cancelableStream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('event: text_delta\ndata: {"text":"Oi"}\n\n'));
      },
      cancel() {
        readerCancelled = true;
      },
    });
    const errorStreamClient = createApiClient({
      fetchFn: (async () =>
        new Response(cancelableStream, {
          status: 200,
          headers: { "Content-Type": "text/event-stream" },
        })) as unknown as typeof fetch,
      isOnline: () => true,
      getIdToken: async () => "ok",
      getAiConsentGranted: () => true,
    });
    await expect(
      errorStreamClient.streamChat({ sessionId: "s-err", message: "oi", history: [] }, () => {
        throw new Error("Consumer crash");
      }),
    ).rejects.toThrow("Consumer crash");
    expect(readerCancelled).toBe(true);

    let uploadSignal: AbortSignal | undefined;
    const multipartClient = createApiClient({
      fetchFn: ((_url: RequestInfo | URL, init?: RequestInit) => {
        uploadSignal = init?.signal ?? undefined;
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
        });
      }) as unknown as typeof fetch,
      isOnline: () => true,
      getIdToken: async () => "ok",
      getAiConsentGranted: () => true,
    });
    const uploadPending = multipartClient.postMultipart("/api/v1/ai/documents/extract", new FormData());
    await new Promise((r) => setTimeout(r, 10));
    window.dispatchEvent(new Event(AI_ABORT_STREAMS_EVENT));
    expect(uploadSignal?.aborted).toBe(true);
    await expect(uploadPending).rejects.toThrow();
  });

  it("apiClient bloqueia offline/sem consentimento, faz retry único em 401 UNAUTHENTICATED e recusa retry em TOKEN_REVOKED", async () => {
    // 1. Offline bloqueia antes do fetch
    const fetchSpy = vi.fn();
    const offlineClient = createApiClient({
      fetchFn: fetchSpy as unknown as typeof fetch,
      isOnline: () => false,
      getIdToken: async () => "t1",
      getAiConsentGranted: () => true,
    });
    await expect(offlineClient.getEntitlements()).rejects.toMatchObject({
      code: "UPSTREAM_AI_ERROR",
    });
    expect(fetchSpy).not.toHaveBeenCalled();

    // 2. Sem consentimento IA bloqueia streamChat antes do fetch
    const noConsentClient = createApiClient({
      fetchFn: fetchSpy as unknown as typeof fetch,
      isOnline: () => true,
      getIdToken: async () => "t1",
      getAiConsentGranted: () => false,
    });
    await expect(
      noConsentClient.streamChat(
        { sessionId: "s1", message: "oi", history: [] },
        () => {},
      ),
    ).rejects.toMatchObject({ status: 403, code: "CONSENT_REQUIRED" });
    expect(fetchSpy).not.toHaveBeenCalled();

    // 3. Retry único em 401 UNAUTHENTICATED
    const getIdTokenMock = vi
      .fn<(force?: boolean) => Promise<string | null>>()
      .mockResolvedValueOnce("expired-jwt")
      .mockResolvedValueOnce("fresh-jwt");
    const retryFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { code: "UNAUTHENTICATED", message: "Expirado" } }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            planTier: "free",
            monthlyRequestLimit: 60,
            monthlyRequestsUsed: 1,
            dailyGroundingLimit: 10,
            dailyGroundingUsed: 0,
            maxUploadBytes: 15_728_640,
            maxAudioSeconds: 120,
            resetAtIso: "2027-01-01T00:00:00.000Z",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );
    const retryClient = createApiClient({
      fetchFn: retryFetch as unknown as typeof fetch,
      isOnline: () => true,
      getIdToken: getIdTokenMock,
      getAiConsentGranted: () => true,
      getAppCheckToken: () => "app-check-ok",
    });
    const ent = await retryClient.getEntitlements();
    expect(ent.planTier).toBe("free");
    expect(getIdTokenMock).toHaveBeenNthCalledWith(1, false);
    expect(getIdTokenMock).toHaveBeenNthCalledWith(2, true);
    expect(retryFetch).toHaveBeenCalledTimes(2);

    // 4. TOKEN_REVOKED NÃO faz retry e 429 extrai Retry-After
    const revokedFetch = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { code: "TOKEN_REVOKED", message: "Revogado" } }), {
        status: 401,
      }),
    );
    const revokedClient = createApiClient({
      fetchFn: revokedFetch as unknown as typeof fetch,
      isOnline: () => true,
      getIdToken: async () => "revoked",
      getAiConsentGranted: () => true,
    });
    await expect(revokedClient.getEntitlements()).rejects.toMatchObject({
      status: 401,
      code: "TOKEN_REVOKED",
    });
    expect(revokedFetch).toHaveBeenCalledTimes(1);

    const rateFetch = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { code: "RATE_LIMITED", message: "Devagar" } }), {
        status: 429,
        headers: { "Retry-After": "37" },
      }),
    );
    const rateClient = createApiClient({
      fetchFn: rateFetch as unknown as typeof fetch,
      isOnline: () => true,
      getIdToken: async () => "ok",
      getAiConsentGranted: () => true,
    });
    try {
      await rateClient.getEntitlements();
      expect.unreachable("Deveria lançar ApiClientError 429");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiClientError);
      expect((err as ApiClientError).retryAfterSec).toBe(37);
    }
  });

  it("apiClient.streamChat decodifica SSE fragmentado com UTF-8 multi-byte, ignora ping e aborta no evento LGPD", async () => {
    // 1. Parser puro fragmentado
    const part1 = parseSseChunkBuffer(': ping\n\nevent: text_delta\ndata: {"text":"Prescri');
    expect(part1.events).toHaveLength(0);
    const part2 = parseSseChunkBuffer(`${part1.remainder}ção"}\n\nevent: done\ndata: {"finishReason":"stop"}\n\n`);
    expect(part2.events).toEqual([
      { event: "text_delta", data: { text: "Prescrição" } },
      { event: "done", data: { finishReason: "stop" } },
    ]);

    // 2. Stream real com UTF-8 dividido no meio do caractere 'ç' (bytes 0xC3 0xA7)
    const encoder = new TextEncoder();
    const fullBytes = encoder.encode(
      ': ping\n\nevent: text_delta\ndata: {"text":"Atenção"}\n\nevent: done\ndata: {"finishReason":"stop"}\n\n',
    );
    const splitAt = fullBytes.indexOf(0xc3) + 1; // Corta exatamente entre os 2 bytes de 'ç'!
    const chunkA = fullBytes.slice(0, splitAt);
    const chunkB = fullBytes.slice(splitAt);

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(chunkA);
        controller.enqueue(chunkB);
        controller.close();
      },
    });

    const received: AiSseEvent[] = [];
    const client = createApiClient({
      fetchFn: (async () =>
        new Response(stream, {
          status: 200,
          headers: { "Content-Type": "text/event-stream" },
        })) as unknown as typeof fetch,
      isOnline: () => true,
      getIdToken: async () => "valid",
      getAiConsentGranted: () => true,
    });

    await client.streamChat({ sessionId: "s1", message: "oi", history: [] }, (ev) => {
      received.push(ev);
    });
    expect(received).toEqual([
      { event: "text_delta", data: { text: "Atenção" } },
      { event: "done", data: { finishReason: "stop" } },
    ]);

    // 3. Aborta stream quando AI_ABORT_STREAMS_EVENT dispara
    let observedSignal: AbortSignal | undefined;
    const hangingClient = createApiClient({
      fetchFn: ((_url: RequestInfo | URL, init?: RequestInit) => {
        observedSignal = init?.signal ?? undefined;
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
        });
      }) as unknown as typeof fetch,
      isOnline: () => true,
      getIdToken: async () => "valid",
      getAiConsentGranted: () => true,
    });

    const pending = hangingClient.streamChat({ sessionId: "s2", message: "oi", history: [] }, () => {});
    await new Promise((r) => setTimeout(r, 10));
    window.dispatchEvent(new Event(AI_ABORT_STREAMS_EVENT));
    expect(observedSignal?.aborted).toBe(true);
    await expect(pending).rejects.toThrow();
  });

  it("ClinicalSessionContext fornece State/Actions separados e mergeExamItemsDedup evita duplicatas sem acento", () => {
    const existing: ExamItem[] = [
      { id: "e1", category: "Lab", name: "Hemograma Completo", selected: true, urgency: "routine" },
    ];
    const merged = mergeExamItemsDedup(existing, [
      { id: "e2", category: "Lab", name: "  hemograma completo ", selected: true, urgency: "urgent" },
      { id: "e3", category: "Lab", name: "Função Renal (Creatinina)", selected: true, urgency: "routine" },
    ]);
    expect(merged).toHaveLength(2);
    expect(merged[1].name).toBe("Função Renal (Creatinina)");
    expect(mergeExamItemsDedup(existing, [existing[0]])).toBe(existing);

    expect(() => renderToStaticMarkup(React.createElement(ClinicalContextProbe))).toThrow(
      /ClinicalSessionProvider/,
    );

    const noop = () => {};
    const bridgeParams = {
      activeTab: "prescription" as const,
      doctor: DEFAULT_DOCTOR,
      patient: DEFAULT_PATIENT,
      activeContext: null,
      prescriptionItems: [],
      selectedExams: [],
      examIndication: "",
      certificate: createDefaultCertificate(),
      referral: createDefaultReferral(),
      lgpdConsent: DEFAULT_LGPD_CONSENT,
      cloudUser: null,
      setPatient: noop,
      setPrescriptionItems: noop,
      addPrescriptionItems: noop,
      setSelectedExams: noop,
      setExamIndication: noop,
      setCertificate: noop,
      setReferral: noop,
      selectTab: noop,
      navigateToPrint: noop,
      navigateToEditor: noop,
      navigateToEditorWithHtml: noop,
      openLgpdModal: noop,
      showToast: noop,
      startNewConsultation: noop,
    };
    const bridge = createClinicalSessionBridgeActions({
      getParams: () => bridgeParams,
      onCanUndoChange: noop,
      onPendingSusDraftChange: noop,
    });
    const html = renderToStaticMarkup(
      React.createElement(
        ClinicalSessionProvider,
        {
          state: { ...bridgeParams, activeHospitalBed: null, pendingSusDraft: null, canUndoAiAction: false },
          actions: bridge.actions,
        },
        React.createElement(ClinicalContextProbe),
      ),
    );
    bridge.dispose();
    expect(html).toContain("prescription:function");
  });

  it("Dexie v4 expõe aiSessions, sliceHistoryForApi respeita limites e LGPD dispara abort no plantão", async () => {
    expect(db.aiSessions).toBeDefined();

    await clearLocalAiSessions();
    await saveLocalAiSession({
      id: "sess-1",
      title: "Caso PAC",
      turns: Array.from({ length: 15 }, (_, idx) => ({
        role: idx % 2 === 0 ? "user" : "model",
        text: `Turno ${idx}`,
        createdAtIso: "2026-12-10T10:00:00.000Z",
      })),
      createdAt: 100,
      updatedAt: 200,
    });

    const loaded = await getLocalAiSession("sess-1");
    expect(loaded?.turns).toHaveLength(15);
    const list = await listLocalAiSessions();
    expect(list).toHaveLength(1);

    const sliced = sliceHistoryForApi(loaded?.turns ?? []);
    expect(sliced[0].role).toBe("user");
    expect(sliced).toHaveLength(9);
    expect(sliced[0].text).toBe("Turno 6");

    const abortEvents: string[] = [];
    window.addEventListener(AI_ABORT_STREAMS_EVENT, () => abortEvents.push("aborted"));

    lgpdConsentService.saveConsent({ aiCloudProcessing: true });
    lgpdConsentService.saveConsent({ aiCloudProcessing: false });
    expect(abortEvents).toHaveLength(1);

    await saveLocalAiSession({
      id: "sess-temp",
      title: "Temporária",
      turns: [{ role: "user", text: "Olá", createdAtIso: "2026-12-10T10:00:00.000Z" }],
      createdAt: 100,
      updatedAt: 300,
    });
    lgpdConsentService.sanitizeSharedShiftClinicalData();
    expect(await listLocalAiSessions()).toEqual([]);

    await saveLocalAiSession({
      id: "sess-temp-2",
      title: "Temporária 2",
      turns: [{ role: "user", text: "Olá", createdAtIso: "2026-12-10T10:00:00.000Z" }],
      createdAt: 100,
      updatedAt: 301,
    });
    await lgpdConsentService.eraseAllLocalData();
    expect(await listLocalAiSessions()).toEqual([]);
    expect(abortEvents).toHaveLength(3);
  });

  it("apiClient rejeita resposta 200 non-SSE (ex: fallback HTML) e converte falha de rede em ApiClientError", async () => {
    const htmlFallbackClient = createApiClient({
      fetchFn: (async () =>
        new Response("<!doctype html><html><body>SPA</body></html>", {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        })) as unknown as typeof fetch,
      isOnline: () => true,
      getIdToken: async () => "ok",
      getAiConsentGranted: () => true,
    });

    await expect(
      htmlFallbackClient.streamChat({ sessionId: "s-html", message: "oi", history: [] }, () => {}),
    ).rejects.toMatchObject({ status: 502, code: "UPSTREAM_AI_ERROR" });

    const networkErrorClient = createApiClient({
      fetchFn: (async () => {
        throw new TypeError("Failed to fetch");
      }) as unknown as typeof fetch,
      isOnline: () => true,
      getIdToken: async () => "ok",
      getAiConsentGranted: () => true,
    });

    await expect(
      networkErrorClient.streamChat({ sessionId: "s-net", message: "oi", history: [] }, () => {}),
    ).rejects.toMatchObject({ status: 0, code: "UPSTREAM_AI_ERROR" });
  });

  it("App Check opcional retorna null sem site key e envia X-Firebase-AppCheck apenas com token válido", async () => {
    expect(await getOptionalAppCheckToken()).toBeNull();
    const captured: Headers[] = [];
    const okFetch = (async (_url: RequestInfo | URL, init?: RequestInit) => {
      captured.push(new Headers(init?.headers));
      return new Response(JSON.stringify({ planTier: "free" }), { status: 200 });
    }) as unknown as typeof fetch;

    const baseOpts = { fetchFn: okFetch, isOnline: () => true, getIdToken: async () => "ok" };
    await createApiClient(baseOpts).getEntitlements();
    expect(captured[0]?.get("X-Firebase-AppCheck")).toBeNull();

    await createApiClient({ ...baseOpts, getAppCheckToken: async () => "async-appcheck-jwt" }).getEntitlements();
    expect(captured[1]?.get("X-Firebase-AppCheck")).toBe("async-appcheck-jwt");
  });
});
