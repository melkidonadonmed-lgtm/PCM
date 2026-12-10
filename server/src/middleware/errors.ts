import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { AiErrorCode, AiErrorResponse } from "../../../shared/contracts/ai.js";

/**
 * Erro operacional tipado da API `prescmed-api`, mapeado para `AiErrorResponse`.
 */
export class ApiError extends Error {
  public readonly status: ContentfulStatusCode;
  public readonly code: AiErrorCode;
  public readonly retryAfterSec?: number;

  constructor(
    status: ContentfulStatusCode,
    code: AiErrorCode,
    message: string,
    retryAfterSec?: number,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.retryAfterSec = retryAfterSec;
  }
}

export function toAiErrorResponse(
  error: unknown,
  requestId?: string,
): { status: ContentfulStatusCode; body: AiErrorResponse } {
  if (error instanceof ApiError) {
    return {
      status: error.status,
      body: {
        error: {
          code: error.code,
          message: error.message,
          ...(error.retryAfterSec !== undefined ? { retryAfterSec: error.retryAfterSec } : {}),
          ...(requestId ? { requestId } : {}),
        },
      },
    };
  }

  return {
    status: 500,
    body: {
      error: {
        code: "INTERNAL_ERROR",
        message: "Erro interno ao processar a solicitação.",
        ...(requestId ? { requestId } : {}),
      },
    },
  };
}
