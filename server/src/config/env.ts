import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(8080),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  FIREBASE_PROJECT_ID: z.string().min(1).default("agent-md-506215"),
  CORS_ALLOWED_ORIGINS: z.string().optional(),
  APP_CHECK_ENFORCE: z.enum(["true", "false"]).optional(),
  GEMINI_API_KEY: z.string().optional(),
  FOUNDER_UIDS: z.string().default(""),
});

export interface ServerEnv {
  port: number;
  nodeEnv: "development" | "test" | "production";
  firebaseProjectId: string;
  corsAllowedOrigins: string[];
  appCheckEnforce: boolean;
  geminiApiKey?: string;
  founderUids: Set<string>;
}

/**
 * Valida e normaliza as variáveis de ambiente do BFF `prescmed-api`.
 */
export function loadEnv(rawEnv: NodeJS.ProcessEnv = process.env): ServerEnv {
  const parsed = envSchema.parse(rawEnv);
  const defaultOrigins =
    parsed.NODE_ENV === "production"
      ? "https://precmed.web.app"
      : "https://precmed.web.app,http://localhost:3001";
  const corsAllowedOrigins = (parsed.CORS_ALLOWED_ORIGINS ?? defaultOrigins)
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  const founderUids = new Set(
    parsed.FOUNDER_UIDS.split(",")
      .map((uid) => uid.trim())
      .filter((uid) => uid.length > 0),
  );

  const appCheckEnforce =
    parsed.APP_CHECK_ENFORCE !== undefined
      ? parsed.APP_CHECK_ENFORCE === "true"
      : parsed.NODE_ENV === "production";

  return {
    port: parsed.PORT,
    nodeEnv: parsed.NODE_ENV,
    firebaseProjectId: parsed.FIREBASE_PROJECT_ID,
    corsAllowedOrigins,
    appCheckEnforce,
    geminiApiKey: parsed.GEMINI_API_KEY?.trim() || undefined,
    founderUids,
  };
}
