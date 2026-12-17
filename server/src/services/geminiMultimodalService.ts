import { GoogleGenAI } from "@google/genai";
import type { AiTokenUsage } from "../../../shared/contracts/ai.js";
import { ApiError } from "../middleware/errors.js";

export const GEMINI_CLINICAL_MODEL = "gemini-4-hydrogen";
export const GEMINI_DEEP_MODEL = "gemini-4-neon";
export const GEMINI_TRANSCRIBE_MODEL = "gemini-3.5-transcribe";
const GEMINI_TIMEOUT_MS = 90_000;
const CLINICAL_ASR_VOCABULARY = [
  "PresCMed",
  "amoxicilina",
  "dipirona",
  "azitromicina",
  "paracetamol",
  "ibuprofeno",
  "ceftriaxona",
  "creatinina",
  "hemoglobina",
  "potássio",
  "posologia",
  "mg/kg",
  "mEq/L",
  "CID-10",
  "RDC 471",
];

export interface DocumentExtractionInput {
  kind: "pdf" | "image" | "docx" | "text";
  mimeType: string;
  buffer?: Buffer;
  plainText?: string;
}

export interface DocumentExtractionResult {
  rawJson: unknown;
  usage: AiTokenUsage;
}

export interface AudioTranscriptionInput {
  mimeType: string;
  buffer: Buffer;
}

export interface AudioTranscriptionResult {
  text: string;
  usage: AiTokenUsage;
}

export interface MultimodalAiService {
  extractClinicalDocument(input: DocumentExtractionInput): Promise<DocumentExtractionResult>;
  transcribeClinicalAudio(input: AudioTranscriptionInput): Promise<AudioTranscriptionResult>;
}

const CLINICAL_IMPORT_SYSTEM_PROMPT = `Você é um extrator clínico documental para o sistema médico brasileiro PresCMed.
Regras inegociáveis de segurança (YMYL):
1. Extraia EXCLUSIVAMENTE dados explicitamente escritos no documento recebido. NUNCA invente, deduza ou complete doses, pesos, idades, alergias ou resultados laboratoriais.
2. Para CADA dado preenchido em extractedPatient, extractedMedications ou extractedExams, inclua obrigatoriamente uma entrada em verifiedExcerpts com:
   - field: nome do campo
   - value: valor extraído normalizado
   - sourceQuote: trecho literal exato copiado do documento original
   - isCriticalNumeric: true se envolver peso, dose, unidade clínica, valor com vírgula/ponto decimal ou exame crítico (K+, Cr, Hb, Na+, Plq, INR, glicemia).
3. Preserve rigorosamente separadores decimais (ex.: "5,8" nunca vira "58"; "12,5 kg" nunca vira "125 kg").
4. Em miligramas e doses, use vírgula decimal e zero separador de milhar (ex.: "7,5 mg", "1000 mg").
5. Alergias: defina allergyStatement como "none_reported" SOMENTE se o documento negar alergias literalmente (ex.: "nega alergias", "NKDA", "sem alergias"); caso contrário use "unknown".
6. Pediatria ("Sem peso, sem dose"): NUNCA calcule ou deduza dose pediátrica se o peso não estiver escrito no documento. Preencha requiresWeightVerification: true sempre que houver prescrição por peso (/kg, mg/kg) ou formulação/contexto pediátrico (gotas, xarope, suspensão, lactente, RN, meses), e nunca invente pediatricMedId.
7. Responda estritamente em JSON válido conforme o schema solicitado.`;

const DOCUMENT_IMPORT_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    extractedPatient: {
      type: "object",
      properties: {
        name: { type: "string" },
        birthDate: { type: "string" },
        ageText: { type: "string" },
        weightKg: { type: "number" },
        sex: { type: "string", enum: ["", "M", "F"] },
        documentNumber: { type: "string" },
        cns: { type: "string" },
        phone: { type: "string" },
        allergies: { type: "array", items: { type: "string" } },
        allergyStatement: {
          type: "string",
          enum: ["none_reported", "present", "unknown"],
        },
      },
    },
    extractedMedications: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          activeIngredient: { type: "string" },
          presentation: { type: "string" },
          route: { type: "string" },
          quantity: { type: "string" },
          doseCalculatedText: { type: "string" },
          frequencyText: { type: "string" },
          scheduleInterval: { type: "string" },
          durationDays: { type: "number" },
          instructions: { type: "string" },
          isContinuous: { type: "boolean" },
          requiresWeightVerification: { type: "boolean" },
        },
        required: ["name"],
      },
    },
    extractedExams: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          category: { type: "string" },
          resultSummary: { type: "string" },
          dateBr: { type: "string" },
        },
        required: ["name"],
      },
    },
    extractedSummary: { type: "string" },
    verifiedExcerpts: {
      type: "array",
      items: {
        type: "object",
        properties: {
          field: { type: "string" },
          value: { type: "string" },
          sourceQuote: { type: "string" },
          isCriticalNumeric: { type: "boolean" },
        },
        required: ["field", "value", "sourceQuote"],
      },
    },
  },
  required: ["verifiedExcerpts"],
};

function mapUpstreamGeminiError(err: unknown, operation?: string): ApiError {
  if (err instanceof ApiError) return err;
  const status =
    err && typeof err === "object" && "status" in err
      ? Number((err as { status?: unknown }).status)
      : 0;
  console.warn(
    JSON.stringify({
      severity: "WARNING",
      event: "gemini_multimodal_upstream_error",
      operation: operation ?? "unknown",
      upstreamStatus: status || undefined,
      errorName: err instanceof Error ? err.name : typeof err,
    }),
  );
  if (status === 429) {
    return new ApiError(
      429,
      "RATE_LIMITED",
      "Provedor de IA temporariamente congestionado. Tente novamente em instantes.",
      15,
    );
  }
  return new ApiError(
    502,
    "UPSTREAM_AI_ERROR",
    "Falha ao processar o conteúdo com o modelo de IA.",
  );
}

function extractUsage(rawUsage?: {
  total_input_tokens?: number;
  total_output_tokens?: number;
}): AiTokenUsage {
  return {
    inputTokens: Math.max(0, Number(rawUsage?.total_input_tokens ?? 0) || 0),
    outputTokens: Math.max(0, Number(rawUsage?.total_output_tokens ?? 0) || 0),
  };
}

function parseJsonOutputText(rawText: string): unknown {
  const trimmed = rawText.trim();
  const unwrapped = trimmed.startsWith("```")
    ? trimmed
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/, "")
        .trim()
    : trimmed;
  try {
    return JSON.parse(unwrapped);
  } catch {
    throw new ApiError(
      502,
      "UPSTREAM_AI_ERROR",
      "Resposta estruturada inválida retornada pela IA.",
    );
  }
}

/**
 * Cliente Gemini API (`@google/genai`) isolado exclusivamente em `server/`,
 * sempre com `store: false` (retenção zero) para documentos e transcrição clínica.
 */
export function createGeminiMultimodalService(apiKey?: string): MultimodalAiService {
  let cachedClients: { standard: GoogleGenAI; v1beta: GoogleGenAI } | null = null;
  const ensureClients = (): { standard: GoogleGenAI; v1beta: GoogleGenAI } => {
    const cleanKey = apiKey?.trim();
    if (!cleanKey) {
      throw new ApiError(
        502,
        "UPSTREAM_AI_ERROR",
        "Chave GEMINI_API_KEY não configurada no servidor.",
      );
    }
    if (!cachedClients) {
      cachedClients = {
        standard: new GoogleGenAI({ apiKey: cleanKey }),
        v1beta: new GoogleGenAI({ apiKey: cleanKey, apiVersion: "v1beta" }),
      };
    }
    return cachedClients;
  };

  return {
    async extractClinicalDocument(
      input: DocumentExtractionInput,
    ): Promise<DocumentExtractionResult> {
      const { standard } = ensureClients();
      try {
        const instructionBlock = {
          type: "text" as const,
          text: "Extraia dados clínicos estruturados e citações literais verificáveis (verifiedExcerpts) deste documento.",
        };

        const mediaBlock =
          input.kind === "pdf"
            ? {
                type: "document" as const,
                mime_type: "application/pdf" as const,
                data: input.buffer?.toString("base64") ?? "",
              }
            : input.kind === "image"
              ? {
                  type: "image" as const,
                  mime_type: input.mimeType,
                  data: input.buffer?.toString("base64") ?? "",
                }
              : {
                  type: "text" as const,
                  text: `CONTEÚDO DO DOCUMENTO:\n${input.plainText ?? ""}`,
                };

        const interaction = await standard.interactions.create(
          {
            model: GEMINI_CLINICAL_MODEL,
            store: false,
            system_instruction: CLINICAL_IMPORT_SYSTEM_PROMPT,
            input: [instructionBlock, mediaBlock],
            response_format: {
              type: "text",
              mime_type: "application/json",
              schema: DOCUMENT_IMPORT_RESPONSE_SCHEMA,
            },
            generation_config: {
              max_output_tokens: 4096,
              thinking_level: "low",
            },
          },
          { timeout_ms: GEMINI_TIMEOUT_MS },
        );

        const text = interaction.output_text ?? "";
        if (!text.trim()) {
          throw new ApiError(
            502,
            "UPSTREAM_AI_ERROR",
            "Modelo de IA não retornou conteúdo extraído.",
          );
        }

        return {
          rawJson: parseJsonOutputText(text),
          usage: extractUsage(interaction.usage),
        };
      } catch (err) {
        throw mapUpstreamGeminiError(err, "extractClinicalDocument");
      }
    },

    async transcribeClinicalAudio(
      input: AudioTranscriptionInput,
    ): Promise<AudioTranscriptionResult> {
      const { v1beta } = ensureClients();
      try {
        const interaction = await v1beta.interactions.create(
          {
            model: GEMINI_TRANSCRIBE_MODEL,
            store: false,
            input: [
              {
                type: "audio",
                mime_type: input.mimeType,
                data: input.buffer.toString("base64"),
              },
            ],
            generation_config: {
              transcription_config: {
                language_codes: ["pt-BR"],
                mode: "smart",
                custom_vocabulary: CLINICAL_ASR_VOCABULARY,
              },
            },
          },
          { timeout_ms: GEMINI_TIMEOUT_MS },
        );

        const text = (interaction.output_text ?? "").trim();
        if (!text) {
          throw new ApiError(
            502,
            "UPSTREAM_AI_ERROR",
            "Não foi possível transcrever fala compreensível no áudio.",
          );
        }

        return {
          text,
          usage: extractUsage(interaction.usage),
        };
      } catch (err) {
        throw mapUpstreamGeminiError(err, "transcribeClinicalAudio");
      }
    },
  };
}
