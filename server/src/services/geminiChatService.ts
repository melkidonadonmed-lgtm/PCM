import { GoogleGenAI } from "@google/genai";
import type {
  AiChatStreamRequest,
  AiClinicalContextSummary,
  AiGroundingCitation,
  AiSseEvent,
  AiTokenUsage,
} from "../../../shared/contracts/ai.js";
import { ApiError } from "../middleware/errors.js";
import { GEMINI_A2UI_TOOLS, validateToolCallToCard } from "./chatToolSchemas.js";
import { GEMINI_CLINICAL_MODEL } from "./geminiMultimodalService.js";

export interface ChatStreamRunResult {
  usage: AiTokenUsage;
  finishReason: string;
}

export interface ChatAiService {
  streamClinicalChat(
    req: AiChatStreamRequest,
    onEvent: (event: AiSseEvent) => void,
    signal?: AbortSignal,
  ): Promise<ChatStreamRunResult>;
}

const CHAT_TIMEOUT_MS = 120_000;

const CLINICAL_COPILOT_SYSTEM_PROMPT = `Você é o Copiloto Clínico PresCMed assistindo médicos brasileiros em tempo real.
Regras inegociáveis (YMYL):
1. Responda sempre em português brasileiro objetivo, técnico e claro. Nunca invente dados do paciente ou resultados laboratoriais.
2. Quando sugerir conduta aplicável ao prontuário (prescrição, exames, atestado/encaminhamento ou relatório clínico), use as ferramentas A2UI estruturadas (\`propose_prescription_draft\`, \`propose_exam_order\`, \`propose_certificate_or_referral\`, \`propose_free_document_a4\`).
3. Pediatria ("Sem peso, sem dose"): se \`patientWeightKg\` estiver ausente no contexto clínico, NUNCA calcule dose pediátrica por mg/kg; oriente aferir o peso e marque \`requiresWeightVerification: true\`.
4. Miligramas: use vírgula decimal e zero separador de milhar (ex.: "7,5 mg", "1000 mg"). Nunca escreva instruções de "Notificação de Receita" ou "talonário amarelo/azul" dentro do texto da posologia.
5. Sigilo CFM 1.658/2002: em atestados médicos, NUNCA inclua código CID-10 nas observações nem no texto de período; utilize sempre \`includeCID: false\`.
6. \`propose_free_document_a4\` aceita APENAS blocos estruturados JSON (\`sections\`), nunca HTML bruto e nunca receituário médico.`;

function buildContextBanner(ctx?: AiClinicalContextSummary): string {
  if (!ctx) return "";
  const parts: string[] = [];
  if (ctx.activeTab) parts.push(`Módulo ativo: ${ctx.activeTab}`);
  if (ctx.patientAgeText) parts.push(`Idade informada: ${ctx.patientAgeText}`);
  if (ctx.patientWeightKg && ctx.patientWeightKg > 0) {
    parts.push(`Peso informado: ${ctx.patientWeightKg} kg`);
  } else {
    parts.push("Peso informado: AUSENTE (regra pediátrica Sem peso, sem dose ativa)");
  }
  if (ctx.patientSex) parts.push(`Sexo: ${ctx.patientSex}`);
  if (ctx.patientAllergies && ctx.patientAllergies.length > 0) {
    parts.push(`Alergias registradas: ${ctx.patientAllergies.join(", ")}`);
  }
  if (typeof ctx.activePrescriptionCount === "number") {
    parts.push(`Itens já na receita: ${ctx.activePrescriptionCount}`);
  }
  return parts.length > 0 ? `[Contexto Clínico Anônimo]\n${parts.join(" | ")}\n\n` : "";
}

function buildStatelessSteps(req: AiChatStreamRequest) {
  const steps: Array<
    | { type: "user_input"; content: Array<{ type: "text"; text: string }> }
    | { type: "model_output"; content: Array<{ type: "text"; text: string }> }
  > = req.history.map((turn) => ({
    type: turn.role === "user" ? ("user_input" as const) : ("model_output" as const),
    content: [{ type: "text" as const, text: turn.text }],
  }));

  const currentPrompt = `${buildContextBanner(req.clinicalContext)}${req.message}`;
  steps.push({
    type: "user_input",
    content: [{ type: "text", text: currentPrompt }],
  });
  return steps;
}

function mapChatUpstreamError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  const status =
    err && typeof err === "object" && "status" in err ? Number((err as { status?: unknown }).status) : 0;
  if (status === 429) {
    return new ApiError(
      429,
      "RATE_LIMITED",
      "Provedor de IA temporariamente congestionado. Tente novamente em instantes.",
      15,
    );
  }
  return new ApiError(502, "UPSTREAM_AI_ERROR", "Falha no streaming com o modelo clínico.");
}

/**
 * Orquestrador SSE stateless (`store: false`) via `@google/genai` (`gemini-4-hydrogen`),
 * com 5 tools A2UI validadas e `google_search` opcional.
 */
export function createGeminiChatService(apiKey?: string): ChatAiService {
  return {
    async streamClinicalChat(
      req: AiChatStreamRequest,
      onEvent: (event: AiSseEvent) => void,
      signal?: AbortSignal,
    ): Promise<ChatStreamRunResult> {
      const cleanKey = apiKey?.trim();
      if (!cleanKey) {
        throw new ApiError(
          502,
          "UPSTREAM_AI_ERROR",
          "Chave GEMINI_API_KEY não configurada no servidor.",
        );
      }

      const ai = new GoogleGenAI({ apiKey: cleanKey });
      const tools = req.enableGrounding
        ? [...GEMINI_A2UI_TOOLS, { type: "google_search" as const }]
        : GEMINI_A2UI_TOOLS;

      const pendingTools = new Map<
        number,
        { name: string; initialArgs?: Record<string, unknown>; argsChunks: string[] }
      >();
      const citationsMap = new Map<string, AiGroundingCitation>();
      let usage: AiTokenUsage = { inputTokens: 0, outputTokens: 0 };
      let finishReason = "stop";

      try {
        const stream = await ai.interactions.create(
          {
            model: GEMINI_CLINICAL_MODEL,
            store: false,
            stream: true,
            system_instruction: CLINICAL_COPILOT_SYSTEM_PROMPT,
            input: buildStatelessSteps(req),
            tools,
            generation_config: {
              max_output_tokens: 4096,
              thinking_level: "low",
            },
          },
          { timeout_ms: CHAT_TIMEOUT_MS },
        );

        for await (const ev of stream) {
          if (signal?.aborted) {
            break;
          }

          if (ev.event_type === "step.start") {
            if (ev.step.type === "function_call") {
              pendingTools.set(ev.index, {
                name: ev.step.name,
                initialArgs:
                  ev.step.arguments && Object.keys(ev.step.arguments).length > 0
                    ? ev.step.arguments
                    : undefined,
                argsChunks: [],
              });
            }
            continue;
          }

          if (ev.event_type === "step.delta") {
            if (ev.delta.type === "text" && ev.delta.text) {
              onEvent({ event: "text_delta", data: { text: ev.delta.text } });
            } else if (ev.delta.type === "arguments_delta" && ev.delta.arguments) {
              const entry = pendingTools.get(ev.index);
              if (entry) {
                entry.argsChunks.push(ev.delta.arguments);
              }
            } else if (ev.delta.type === "text_annotation_delta" && ev.delta.annotations) {
              for (const ann of ev.delta.annotations) {
                if (
                  ann.type === "url_citation" &&
                  ann.url &&
                  ann.url.startsWith("https://")
                ) {
                  citationsMap.set(ann.url, {
                    title: ann.title?.trim() || ann.url,
                    url: ann.url,
                  });
                }
              }
            }
            continue;
          }

          if (ev.event_type === "step.stop") {
            const pending = pendingTools.get(ev.index);
            if (pending) {
              pendingTools.delete(ev.index);
              let rawArgs: unknown = pending.initialArgs;
              if (pending.argsChunks.length > 0) {
                try {
                  rawArgs = JSON.parse(pending.argsChunks.join(""));
                } catch {
                  rawArgs = undefined;
                }
              }
              const card = rawArgs ? validateToolCallToCard(pending.name, rawArgs) : null;
              if (card) {
                onEvent({ event: "tool_card", data: { card } });
              }
            }
            continue;
          }

          if (ev.event_type === "interaction.completed") {
            if (ev.interaction.usage) {
              usage = {
                inputTokens: Math.max(0, Number(ev.interaction.usage.total_input_tokens ?? 0) || 0),
                outputTokens: Math.max(0, Number(ev.interaction.usage.total_output_tokens ?? 0) || 0),
              };
            }
            if (ev.interaction.status) {
              finishReason = ev.interaction.status;
            }
          }
        }

        const citations = Array.from(citationsMap.values());
        if (citations.length > 0) {
          onEvent({ event: "citations", data: { citations } });
        }
        onEvent({ event: "usage", data: usage });
        return { usage, finishReason };
      } catch (err) {
        throw mapChatUpstreamError(err);
      }
    },
  };
}
