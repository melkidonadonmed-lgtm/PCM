import type {
  AiChatStreamRequest,
  AiEntitlementsResponse,
  AiErrorCode,
  AiErrorResponse,
  AiSseEvent,
} from "../../../shared/contracts/ai";
import { cloudAuthService } from "../cloud/cloudAuthService";
import { getOptionalAppCheckToken } from "../cloud/firebaseClient";
import { AI_ABORT_STREAMS_EVENT, lgpdConsentService } from "../lgpdConsentService";

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: AiErrorCode;
  public readonly retryAfterSec?: number;
  public readonly requestId?: string;

  constructor(
    status: number,
    code: AiErrorCode,
    message: string,
    retryAfterSec?: number,
    requestId?: string,
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.retryAfterSec = retryAfterSec;
    this.requestId = requestId;
  }
}

export interface ApiClientDependencies {
  baseUrl?: string;
  fetchFn?: typeof fetch;
  getIdToken?: (forceRefresh?: boolean) => Promise<string | null>;
  getAiConsentGranted?: () => boolean;
  getAppCheckToken?: () => Promise<string | null> | string | null;
  isOnline?: () => boolean;
}

const VALID_SSE_EVENT_NAMES = new Set<AiSseEvent["event"]>([
  "session",
  "status",
  "text_delta",
  "tool_card",
  "citations",
  "grounding_warning",
  "usage",
  "done",
  "error",
]);

/**
 * Faz parsing incremental de chunks SSE (`\r\n` ou `\n`), preservando fragmentos incompletos
 * no `remainder` e ignorando linhas de comentário/heartbeat (`: ping`).
 */
export function parseSseChunkBuffer(buffer: string): {
  events: AiSseEvent[];
  remainder: string;
} {
  const normalized = buffer.replace(/\r\n/g, "\n");
  const blocks = normalized.split("\n\n");
  const remainder = blocks.pop() ?? "";
  const events: AiSseEvent[] = [];

  for (const block of blocks) {
    const trimmedBlock = block.trim();
    if (!trimmedBlock) continue;

    let eventName: string | null = null;
    const dataLines: string[] = [];

    for (const rawLine of block.split("\n")) {
      if (rawLine.startsWith(":")) {
        continue;
      }
      if (rawLine.startsWith("event:")) {
        eventName = rawLine.slice("event:".length).trim();
      } else if (rawLine.startsWith("data:")) {
        dataLines.push(rawLine.slice("data:".length).trimStart());
      }
    }

    if (dataLines.length === 0) continue;
    const rawJson = dataLines.join("\n");
    try {
      const parsed = JSON.parse(rawJson) as unknown;
      const resolvedEvent = (eventName ?? "text_delta") as AiSseEvent["event"];
      if (!VALID_SSE_EVENT_NAMES.has(resolvedEvent)) continue;
      events.push({ event: resolvedEvent, data: parsed } as AiSseEvent);
    } catch {
      // Ignora bloco JSON corrompido sem derrubar o stream restante
    }
  }

  return { events, remainder };
}

function defaultErrorMessage(status: number, code: AiErrorCode): string {
  switch (code) {
    case "UNAUTHENTICATED":
    case "TOKEN_REVOKED":
      return "Autenticação Google necessária ou expirada. Faça login novamente.";
    case "CONSENT_REQUIRED":
      return "Ative o consentimento de Assistente IA nas configurações LGPD.";
    case "PAYLOAD_TOO_LARGE":
      return "O arquivo excede o tamanho máximo permitido.";
    case "UNSUPPORTED_MEDIA_TYPE":
      return "Formato de arquivo não suportado.";
    case "QUOTA_EXCEEDED":
    case "RATE_LIMITED":
      return "Limite de uso do assistente atingido temporariamente.";
    default:
      return status >= 500
        ? "Serviço de IA temporariamente indisponível."
        : "Não foi possível processar a solicitação.";
  }
}

function mapStatusToFallbackCode(status: number): AiErrorCode {
  if (status === 401) return "UNAUTHENTICATED";
  if (status === 403) return "CONSENT_REQUIRED";
  if (status === 413) return "PAYLOAD_TOO_LARGE";
  if (status === 415) return "UNSUPPORTED_MEDIA_TYPE";
  if (status === 429) return "RATE_LIMITED";
  if (status >= 500) return "UPSTREAM_AI_ERROR";
  return "VALIDATION_ERROR";
}

async function buildApiErrorFromResponse(res: Response): Promise<ApiClientError> {
  let parsedBody: Partial<AiErrorResponse> | null = null;
  try {
    parsedBody = (await res.json()) as Partial<AiErrorResponse>;
  } catch {
    parsedBody = null;
  }

  const code = parsedBody?.error?.code ?? mapStatusToFallbackCode(res.status);
  const message = parsedBody?.error?.message || defaultErrorMessage(res.status, code);
  const retryAfterHeader = res.headers.get("Retry-After");
  const parsedRetryAfter = retryAfterHeader ? Number.parseInt(retryAfterHeader, 10) : NaN;
  const retryAfterSec =
    typeof parsedBody?.error?.retryAfterSec === "number"
      ? parsedBody.error.retryAfterSec
      : Number.isFinite(parsedRetryAfter)
        ? parsedRetryAfter
        : undefined;
  const requestId = parsedBody?.error?.requestId ?? res.headers.get("X-Request-Id") ?? undefined;

  return new ApiClientError(res.status, code, message, retryAfterSec, requestId);
}

function validateBaseUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("//")) {
    throw new ApiClientError(
      400,
      "VALIDATION_ERROR",
      "URL base da API inválida (protocolo relativo).",
    );
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new ApiClientError(400, "VALIDATION_ERROR", "URL base da API inválida.");
  }
  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new ApiClientError(
      400,
      "VALIDATION_ERROR",
      "URL base da API não pode conter credenciais, query string ou fragmento.",
    );
  }
  const isLoopbackHttp =
    parsed.protocol === "http:" &&
    (parsed.hostname === "localhost" ||
      parsed.hostname === "127.0.0.1" ||
      parsed.hostname === "[::1]");
  if (parsed.protocol !== "https:" && !isLoopbackHttp) {
    throw new ApiClientError(
      400,
      "VALIDATION_ERROR",
      "URL base da API deve usar HTTPS (HTTP permitido apenas em localhost).",
    );
  }
  return trimmed.replace(/\/+$/, "");
}

function hasWhitespaceOrControlChar(value: string): boolean {
  if (/\s/.test(value)) return true;
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

function validateRelativeApiPath(path: string): string {
  if (
    !path.startsWith("/") ||
    path.startsWith("//") ||
    path.includes("\\") ||
    path.includes("://") ||
    hasWhitespaceOrControlChar(path)
  ) {
    throw new ApiClientError(400, "VALIDATION_ERROR", "Caminho de endpoint da API inválido.");
  }
  return path;
}

function resolveDefaultBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL?.trim();
  if (!configured) return "";
  return validateBaseUrl(configured);
}

function linkAbortSignals(externalSignal?: AbortSignal): {
  signal: AbortSignal;
  cleanup: () => void;
} {
  const controller = new AbortController();

  const onExternalAbort = () => controller.abort();
  const onLgpdAbort = () => controller.abort();

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
    window.addEventListener(AI_ABORT_STREAMS_EVENT, onLgpdAbort);
  }

  const cleanup = () => {
    externalSignal?.removeEventListener("abort", onExternalAbort);
    if (typeof window !== "undefined" && typeof window.removeEventListener === "function") {
      window.removeEventListener(AI_ABORT_STREAMS_EVENT, onLgpdAbort);
    }
  };

  return { signal: controller.signal, cleanup };
}

export function createApiClient(deps: ApiClientDependencies = {}) {
  const baseUrl = validateBaseUrl(deps.baseUrl ?? resolveDefaultBaseUrl());
  const fetchFn = deps.fetchFn ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const getIdToken =
    deps.getIdToken ?? ((forceRefresh) => cloudAuthService.getIdToken(forceRefresh));
  const getAiConsentGranted =
    deps.getAiConsentGranted ?? (() => Boolean(lgpdConsentService.loadConsent().aiCloudProcessing));
  const getAppCheckToken =
    deps.getAppCheckToken ??
    (() => {
      const staticToken = import.meta.env.VITE_FIREBASE_APP_CHECK_TOKEN?.trim();
      return staticToken ? staticToken : getOptionalAppCheckToken();
    });
  const isOnline =
    deps.isOnline ?? (() => (typeof navigator !== "undefined" ? navigator.onLine !== false : true));

  async function requestWithAuthRetry(
    path: string,
    init: RequestInit & { requireAiConsent?: boolean },
  ): Promise<{
    res: Response;
    requestController: AbortController | null;
    detachAbort: () => void;
  }> {
    const safePath = validateRelativeApiPath(path);
    const { requireAiConsent: _requireAiConsent, ...fetchInit } = init;
    if (!isOnline()) {
      throw new ApiClientError(
        0,
        "UPSTREAM_AI_ERROR",
        "Sem conexão com a internet. O assistente IA requer rede ativa.",
      );
    }

    if (init.requireAiConsent && !getAiConsentGranted()) {
      throw new ApiClientError(
        403,
        "CONSENT_REQUIRED",
        "Ative o processamento assistido por IA nas configurações LGPD para continuar.",
      );
    }

    const executeFetch = async (
      forceRefresh: boolean,
    ): Promise<{
      res: Response;
      requestController: AbortController | null;
      detachAbort: () => void;
    }> => {
      const token = await getIdToken(forceRefresh);
      if (!token) {
        throw new ApiClientError(
          401,
          "UNAUTHENTICATED",
          "Faça login com sua conta Google para usar o assistente IA.",
        );
      }

      const headers = new Headers(init.headers);
      headers.set("Authorization", `Bearer ${token}`);
      if (init.requireAiConsent) {
        headers.set("X-Prescmed-Ai-Consent", "granted");
      }
      let appCheck: string | null = null;
      try {
        appCheck = await getAppCheckToken();
      } catch {
        appCheck = null;
      }
      if (appCheck) {
        headers.set("X-Firebase-AppCheck", appCheck);
      }

      let timeoutId: ReturnType<typeof setTimeout> | null = null;
      let timedOutFlag = false;
      let requestController: AbortController | null = null;
      let effectiveSignal = fetchInit.signal;
      let detachCallerAbort: (() => void) | null = null;
      const timeoutMs = fetchInit.body instanceof FormData ? 115_000 : 90_000;

      if (typeof AbortController !== "undefined") {
        requestController = new AbortController();
        effectiveSignal = requestController.signal;

        if (fetchInit.signal) {
          if (fetchInit.signal.aborted) {
            requestController.abort();
          } else {
            const onCallerAbort = () => requestController?.abort();
            fetchInit.signal.addEventListener("abort", onCallerAbort, { once: true });
            detachCallerAbort = () => fetchInit.signal?.removeEventListener("abort", onCallerAbort);
          }
        }

        if (!requestController.signal.aborted) {
          timeoutId = setTimeout(() => {
            timedOutFlag = true;
            requestController?.abort();
          }, timeoutMs);
        }
      }

      try {
        const res = await fetchFn(`${baseUrl}${safePath}`, {
          ...fetchInit,
          ...(effectiveSignal ? { signal: effectiveSignal } : {}),
          headers,
        });
        if (timeoutId) {
          clearTimeout(timeoutId);
          timeoutId = null;
        }
        return {
          res,
          requestController,
          detachAbort: () => detachCallerAbort?.(),
        };
      } catch (err) {
        if (timeoutId) {
          clearTimeout(timeoutId);
          timeoutId = null;
        }
        detachCallerAbort?.();
        if (err instanceof ApiClientError) {
          throw err;
        }
        const timedOut = timedOutFlag && !fetchInit.signal?.aborted;
        if (timedOut) {
          throw new ApiClientError(
            504,
            "UPSTREAM_AI_ERROR",
            "Tempo esgotado ao aguardar resposta do servidor da assistente Nüwa. Tente novamente.",
          );
        }
        const isAbort =
          fetchInit.signal?.aborted ||
          (err instanceof DOMException && err.name === "AbortError") ||
          (err instanceof Error && err.name === "AbortError");
        if (isAbort) {
          throw err;
        }
        throw new ApiClientError(
          0,
          "UPSTREAM_AI_ERROR",
          "Não foi possível conectar ao servidor da assistente Nüwa. Verifique sua conexão ou se a API está ativa.",
        );
      }
    };

    const firstAttempt = await executeFetch(false);
    if (firstAttempt.res.ok) {
      return firstAttempt;
    }

    let firstErr: ApiClientError;
    try {
      firstErr = await buildApiErrorFromResponse(firstAttempt.res);
    } finally {
      firstAttempt.detachAbort();
    }
    if (firstAttempt.res.status === 401 && firstErr.code === "UNAUTHENTICATED") {
      const retryAttempt = await executeFetch(true);
      if (retryAttempt.res.ok) {
        return retryAttempt;
      }
      try {
        throw await buildApiErrorFromResponse(retryAttempt.res);
      } finally {
        retryAttempt.detachAbort();
      }
    }

    throw firstErr;
  }

  return {
    async getEntitlements(signal?: AbortSignal): Promise<AiEntitlementsResponse> {
      const { signal: linkedSignal, cleanup } = linkAbortSignals(signal);
      let detachAbort: (() => void) | null = null;
      try {
        const attempt = await requestWithAuthRetry("/api/v1/ai/entitlements", {
          method: "GET",
          signal: linkedSignal,
          requireAiConsent: false,
        });
        detachAbort = attempt.detachAbort;
        return (await attempt.res.json()) as AiEntitlementsResponse;
      } finally {
        detachAbort?.();
        cleanup();
      }
    },

    async postMultipart<T>(path: string, formData: FormData, signal?: AbortSignal): Promise<T> {
      const { signal: linkedSignal, cleanup } = linkAbortSignals(signal);
      let detachAbort: (() => void) | null = null;
      try {
        const attempt = await requestWithAuthRetry(path, {
          method: "POST",
          body: formData,
          signal: linkedSignal,
          requireAiConsent: true,
        });
        detachAbort = attempt.detachAbort;
        return (await attempt.res.json()) as T;
      } finally {
        detachAbort?.();
        cleanup();
      }
    },

    async streamChat(
      payload: AiChatStreamRequest,
      onEvent: (ev: AiSseEvent) => void,
      externalSignal?: AbortSignal,
    ): Promise<void> {
      const { signal, cleanup } = linkAbortSignals(externalSignal);
      let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
      let streamCompleted = false;
      let detachAbort: (() => void) | null = null;
      let detachStreamCancel: (() => void) | null = null;
      let idleTimer: ReturnType<typeof setTimeout> | null = null;
      let streamIdleTimedOut = false;
      try {
        const attempt = await requestWithAuthRetry("/api/v1/ai/chat/stream", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "text/event-stream",
          },
          body: JSON.stringify(payload),
          signal,
          requireAiConsent: true,
        });
        detachAbort = attempt.detachAbort;
        const { res, requestController } = attempt;

        if (!res.body) {
          throw new ApiClientError(
            502,
            "UPSTREAM_AI_ERROR",
            "Stream SSE indisponível na resposta.",
          );
        }

        const contentType = res.headers.get("content-type")?.toLowerCase() ?? "";
        if (contentType && !contentType.includes("text/event-stream")) {
          throw new ApiClientError(
            502,
            "UPSTREAM_AI_ERROR",
            "A API da assistente Nüwa não retornou uma resposta em streaming (SSE). Verifique a configuração de VITE_API_BASE_URL / prescmed-api.",
          );
        }

        const activeReader = res.body.getReader();
        reader = activeReader;
        const cancelActiveReader = () => {
          requestController?.abort();
          void activeReader.cancel().catch(() => {});
        };
        if (signal.aborted) {
          cancelActiveReader();
          return;
        }
        signal.addEventListener("abort", cancelActiveReader, { once: true });
        detachStreamCancel = () => signal.removeEventListener("abort", cancelActiveReader);

        const decoder = new TextDecoder("utf-8");
        let buffer = "";
        const SSE_IDLE_TIMEOUT_MS = 60_000;

        while (true) {
          if (signal.aborted) break;
          idleTimer = setTimeout(() => {
            streamIdleTimedOut = true;
            cancelActiveReader();
          }, SSE_IDLE_TIMEOUT_MS);
          let readResult: ReadableStreamReadResult<Uint8Array>;
          try {
            readResult = await activeReader.read();
          } finally {
            if (idleTimer) {
              clearTimeout(idleTimer);
              idleTimer = null;
            }
          }
          if (streamIdleTimedOut && !signal.aborted) {
            throw new ApiClientError(
              504,
              "UPSTREAM_AI_ERROR",
              "A conexão de streaming com a assistente Nüwa ficou inativa. Tente novamente.",
            );
          }
          if (signal.aborted) break;
          const { done, value } = readResult;
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parsed = parseSseChunkBuffer(buffer);
          buffer = parsed.remainder;
          for (const ev of parsed.events) {
            if (signal.aborted) break;
            onEvent(ev);
          }
        }

        if (!signal.aborted) {
          buffer += decoder.decode();
          if (buffer.trim()) {
            const flushed = parseSseChunkBuffer(`${buffer}\n\n`);
            for (const ev of flushed.events) {
              if (signal.aborted) break;
              onEvent(ev);
            }
          }
          streamCompleted = true;
        }
      } finally {
        if (idleTimer) {
          clearTimeout(idleTimer);
        }
        detachStreamCancel?.();
        if (reader && !streamCompleted) {
          void reader.cancel().catch(() => {});
        }
        detachAbort?.();
        cleanup();
      }
    },
  };
}

export const apiClient = createApiClient();
