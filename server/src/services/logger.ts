import { createHash } from "node:crypto";

export type LogLevel = "info" | "warn" | "error";

export interface AllowedLogFields {
  requestId?: string;
  uidHash?: string;
  route?: string;
  method?: string;
  statusCode?: number;
  latencyMs?: number;
  code?: string;
  model?: string;
  inputTokens?: number;
  outputTokens?: number;
  event?: string;
  planTier?: string;
  reason?: string;
}

const ALLOWED_LOG_KEYS: ReadonlySet<keyof AllowedLogFields> = new Set([
  "requestId",
  "uidHash",
  "route",
  "method",
  "statusCode",
  "latencyMs",
  "code",
  "model",
  "inputTokens",
  "outputTokens",
  "event",
  "planTier",
  "reason",
]);

/**
 * Converte um UID Firebase em hash curto irreversível para correlação de logs sem PII.
 */
export function hashUidForLog(uid: string): string {
  return createHash("sha256").update(uid).digest("hex").slice(0, 12);
}

function pickAllowedFields(meta: Record<string, unknown>): AllowedLogFields {
  const safe: Record<string, unknown> = {};
  for (const key of Object.keys(meta)) {
    if (!ALLOWED_LOG_KEYS.has(key as keyof AllowedLogFields)) {
      continue;
    }
    const val = meta[key];
    if (typeof val === "string" || typeof val === "number" || typeof val === "boolean") {
      safe[key] = val;
    }
  }
  return safe as AllowedLogFields;
}

export interface StructuredLogger {
  info(meta: AllowedLogFields & Record<string, unknown>): void;
  warn(meta: AllowedLogFields & Record<string, unknown>): void;
  error(meta: AllowedLogFields & Record<string, unknown>): void;
}

/**
 * Logger JSON estruturado com allowlist estrita de campos (Zero PHI em Cloud Logging).
 */
export function createStructuredLogger(
  sink: (line: string) => void = (line) => console.log(line),
): StructuredLogger {
  const emit = (level: LogLevel, meta: Record<string, unknown>) => {
    const payload = {
      timestamp: new Date().toISOString(),
      level,
      service: "prescmed-api",
      ...pickAllowedFields(meta),
    };
    sink(JSON.stringify(payload));
  };

  return {
    info: (meta) => emit("info", meta),
    warn: (meta) => emit("warn", meta),
    error: (meta) => emit("error", meta),
  };
}
