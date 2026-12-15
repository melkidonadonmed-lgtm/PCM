import { GoogleGenAI, type Interactions } from "@google/genai";
import type {
  A2uiCardPayload,
  AiChatStreamRequest,
  AiClinicalContextSummary,
  AiSseEvent,
  AiTokenUsage,
} from "../../../shared/contracts/ai.js";
import {
  type CatalogSanitaryRegime,
  lookupClinicalScores,
  lookupCuratedProtocols,
  lookupEmergencyProtocols,
  lookupMedicationCatalog,
  lookupPediatricMedications,
  lookupSusForms,
  type ProtocolAgeGroupFilter,
} from "../data/clinicalCatalogIndex.js";
import { ApiError } from "../middleware/errors.js";
import {
  GEMINI_A2UI_TOOLS,
  GEMINI_LOOKUP_TOOLS,
  validateToolCallToCardDetailed,
} from "./chatToolSchemas.js";
import { type RawCitationInput, resolveAndFilterCitations } from "./evidenceAllowlist.js";
import { GEMINI_CLINICAL_MODEL, GEMINI_DEEP_MODEL } from "./geminiMultimodalService.js";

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

export interface CreateGeminiChatServiceOptions {
  fetchFn?: typeof fetch;
}

const CHAT_TIMEOUT_MS = 120_000;
const MAX_STATELESS_LOOP_TURNS = 3;
const MAX_SCHEMA_REPAIR_ATTEMPTS = 1;

const GROUNDING_WARNING_MESSAGE =
  "Nenhuma fonte de diretriz oficial ou periódico revisado por pares foi confirmada para esta consulta. Verifique em diretrizes/bula antes de adotar conduta.";

const EXHAUSTED_LOOP_FALLBACK_MESSAGE =
  "Não foi possível concluir a síntese clínica após o limite de consultas ao catálogo. Reformule ou tente novamente.";

const LOOKUP_TOOL_STATUS_LABELS: Readonly<Record<string, string>> = {
  lookup_curated_protocols: "Consultando protocolos curados PresCMed…",
  lookup_medication_catalog: "Consultando catálogo de medicamentos PresCMed…",
  lookup_pediatric_medications: "Consultando catálogo pediátrico PresCMed…",
  lookup_sus_forms: "Consultando guias oficiais SUS…",
  lookup_clinical_scores: "Consultando escores clínicos CDSS…",
};

const CURATED_GROUNDING_LOOKUP_TOOLS: ReadonlySet<string> = new Set([
  "lookup_curated_protocols",
  "lookup_pediatric_medications",
  "lookup_medication_catalog",
  "lookup_sus_forms",
]);

function hasLookupMatches(payload: Record<string, unknown>): boolean {
  for (const val of Object.values(payload)) {
    if (Array.isArray(val) && val.length > 0) {
      return true;
    }
  }
  return false;
}

const SAFE_UPSTREAM_REASON_RE =
  /\b(?:INVALID_ARGUMENT|FAILED_PRECONDITION|PERMISSION_DENIED|NOT_FOUND|RESOURCE_EXHAUSTED|DEADLINE_EXCEEDED|UNAVAILABLE|INTERNAL|UNAUTHENTICATED|thought[_ ]?signature|function_call|function_result|google_search|thinking_level|max_output_tokens|previous_interaction_id|requires_action|bad_request|schema|tool|step|store|model|quota|rate[_ ]?limit|timeout|signature|missing|mismatch|invalid|empty|unsupported|deprecated)\b/gi;

function extractSafeUpstreamReason(err: unknown): string | undefined {
  const raw = err instanceof Error ? err.message : "";
  if (!raw) return undefined;
  const matches = raw.match(SAFE_UPSTREAM_REASON_RE);
  if (!matches || matches.length === 0) return undefined;
  const unique = Array.from(new Set(matches.map((m) => m.toLowerCase())));
  return unique.slice(0, 8).join(",").slice(0, 120);
}

function mergeSignatureValue(
  existing: string | undefined,
  incoming: string | undefined,
): string | undefined {
  if (!incoming) return existing;
  if (!existing) return incoming;
  if (existing === incoming) return existing;
  return `${existing}${incoming}`;
}

function cloneInitialInteractionStep(
  step: Interactions.Step,
  fallbackId: string,
): Interactions.Step {
  if (step.type === "thought") {
    return {
      type: "thought",
      ...(step.signature ? { signature: step.signature } : {}),
      ...(step.summary ? { summary: [...step.summary] } : {}),
    };
  }
  if (step.type === "function_call") {
    return {
      type: "function_call",
      id: step.id || fallbackId,
      name: step.name,
      arguments: step.arguments ? { ...step.arguments } : {},
    };
  }
  if (step.type === "model_output") {
    return {
      type: "model_output",
      content: step.content ? [...step.content] : [],
      ...(step.error ? { error: step.error } : {}),
    };
  }
  if (step.type === "google_search_call") {
    return {
      type: "google_search_call",
      id: step.id || fallbackId,
      arguments: step.arguments
        ? {
            ...step.arguments,
            ...(step.arguments.queries ? { queries: [...step.arguments.queries] } : {}),
          }
        : {},
      ...(step.search_type ? { search_type: step.search_type } : {}),
      ...(step.signature ? { signature: step.signature } : {}),
    };
  }
  if (step.type === "google_search_result") {
    return {
      type: "google_search_result",
      call_id: step.call_id,
      result: Array.isArray(step.result) ? [...step.result] : [],
      ...(step.is_error !== undefined ? { is_error: step.is_error } : {}),
      ...(step.signature ? { signature: step.signature } : {}),
    };
  }
  return { ...step };
}

function applyStepDeltaToMap(
  turnStepsByIndex: Map<number, Interactions.Step>,
  index: number,
  delta: Interactions.StepDelta["delta"],
): void {
  if (delta.type === "thought_signature") {
    let existing = turnStepsByIndex.get(index);
    if (!existing) {
      existing = { type: "thought" };
      turnStepsByIndex.set(index, existing);
    }
    if (existing.type === "thought" && delta.signature) {
      existing.signature = mergeSignatureValue(existing.signature, delta.signature);
    }
    return;
  }

  if (delta.type === "thought_summary") {
    let existing = turnStepsByIndex.get(index);
    if (!existing) {
      existing = { type: "thought" };
      turnStepsByIndex.set(index, existing);
    }
    if (
      existing.type === "thought" &&
      delta.content &&
      (delta.content.type === "text" || delta.content.type === "image")
    ) {
      if (!existing.summary) {
        existing.summary = [];
      }
      if (delta.content.type === "text") {
        const last = existing.summary[existing.summary.length - 1];
        if (last && last.type === "text" && !last.annotations && !delta.content.annotations) {
          last.text = `${last.text ?? ""}${delta.content.text ?? ""}`;
        } else {
          existing.summary.push({ ...delta.content });
        }
      } else {
        existing.summary.push({ ...delta.content });
      }
    }
    return;
  }

  if (delta.type === "text" && delta.text) {
    let existing = turnStepsByIndex.get(index);
    if (!existing) {
      existing = { type: "model_output", content: [] };
      turnStepsByIndex.set(index, existing);
    }
    if (existing.type === "model_output") {
      if (!existing.content) {
        existing.content = [];
      }
      const last = existing.content[existing.content.length - 1];
      if (last && last.type === "text" && !last.annotations) {
        last.text = `${last.text ?? ""}${delta.text}`;
      } else {
        existing.content.push({ type: "text", text: delta.text });
      }
    }
    return;
  }

  if (delta.type === "google_search_call") {
    const existing = turnStepsByIndex.get(index);
    if (existing?.type === "google_search_call") {
      const mergedSig = mergeSignatureValue(existing.signature, delta.signature);
      if (mergedSig) existing.signature = mergedSig;
      if (delta.arguments) {
        const prevQueries = existing.arguments?.queries ?? [];
        const nextQueries = delta.arguments.queries;
        existing.arguments = {
          ...existing.arguments,
          ...delta.arguments,
          ...(Array.isArray(nextQueries) ? { queries: [...prevQueries, ...nextQueries] } : {}),
        };
      }
    }
    return;
  }

  if (delta.type === "google_search_result") {
    const existing = turnStepsByIndex.get(index);
    if (existing?.type === "google_search_result") {
      const mergedSig = mergeSignatureValue(existing.signature, delta.signature);
      if (mergedSig) existing.signature = mergedSig;
      if (delta.is_error !== undefined) {
        existing.is_error = delta.is_error;
      }
      if (Array.isArray(delta.result) && delta.result.length > 0) {
        existing.result = [...existing.result, ...delta.result];
      }
    }
    return;
  }

  // Preserva assinatura de outros steps built-in (ex.: url_context_call/result, code_execution_*)
  if ("signature" in delta && typeof delta.signature === "string" && delta.signature) {
    const existing = turnStepsByIndex.get(index);
    if (existing && "signature" in existing) {
      const target = existing as { signature?: string };
      target.signature = mergeSignatureValue(target.signature, delta.signature);
    }
  }
}

function resolveTurnModelSteps(
  turnStepsByIndex: Map<number, Interactions.Step>,
  completedSteps?: Interactions.Step[],
): Interactions.Step[] {
  const reconstructed = Array.from(turnStepsByIndex.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([, step]) => step)
    .filter((step) => {
      if (step.type === "model_output") {
        return (Array.isArray(step.content) && step.content.length > 0) || Boolean(step.error);
      }
      return true;
    });

  if (Array.isArray(completedSteps) && completedSteps.length > 0) {
    return completedSteps.map((step, idx) => {
      const fallback = reconstructed[idx];
      if (
        fallback &&
        fallback.type === step.type &&
        "signature" in fallback &&
        typeof fallback.signature === "string" &&
        fallback.signature &&
        (!("signature" in step) || !step.signature)
      ) {
        return { ...step, signature: fallback.signature } as Interactions.Step;
      }
      return step;
    });
  }

  return reconstructed;
}

const CLINICAL_COPILOT_SYSTEM_PROMPT = `Você é a Nüwa, Copiloto Clínico do sistema médico brasileiro PresCMed assistindo médicos em tempo real.
Regras inegociáveis (YMYL):
1. Responda sempre em português brasileiro objetivo, técnico e claro. Nunca invente dados do paciente, pesos, alergias ou resultados laboratoriais.
2. Antes de propor prescrições, doses pediátricas, guias SUS ou escores clínicos, consulte os catálogos curados PresCMed usando as ferramentas \`lookup_*\` (\`lookup_curated_protocols\`, \`lookup_medication_catalog\`, \`lookup_pediatric_medications\`, \`lookup_sus_forms\`, \`lookup_clinical_scores\`) para obter IDs exatos (\`pediatricMedId\`, \`docId\`, \`calculatorId\`), apresentações e esquemas curados.
3. Quando sugerir conduta aplicável ao prontuário, utilize as ferramentas A2UI estruturadas: \`propose_prescription_draft\` (suportando \`mode\`: \`append\`, \`replace\`, \`update_items\` ou \`remove_items\`), \`propose_exam_order\`, \`propose_certificate_or_referral\`, \`propose_free_document_a4\` (\`new\` ou \`revise_current\`), \`propose_sus_form\`, \`propose_hospital_action\` e \`propose_clinical_score\`. Sempre acompanhe qualquer chamada de ferramenta A2UI com uma resposta textual objetiva em português respondendo integralmente às perguntas clínicas do médico (incluindo o resumo das evidências quando a busca web estiver ativa).
4. Pediatria ("Sem peso, sem dose"): se \`patientWeightKg\` estiver ausente no contexto clínico E o médico não informou o peso corporal na mensagem atual (ou histórico), responda imediatamente em 1 turno solicitando a aferição do peso — NÃO chame \`lookup_pediatric_medications\`, NÃO emita card \`propose_prescription_draft\` e NUNCA calcule ou estime dose/volume (mL, gotas, mg/kg). Quando o peso estiver presente (no contexto ou informado na mensagem), consulte \`lookup_pediatric_medications\` para enviar o \`pediatricMedId\` real do catálogo e calcule a dose respeitando a dose máxima diária.
5. Miligramas: use vírgula decimal e zero separador de milhar (ex.: "7,5 mg", "1000 mg"). Nunca escreva instruções de "Notificação de Receita" ou "talonário amarelo/azul" dentro do texto da posologia.
6. Sigilo CFM 1.658/2002 e 2.381/2024: em atestados médicos, NUNCA inclua código CID-10 nas observações nem no texto de período; utilize sempre \`includeCID: false\`.
7. \`propose_free_document_a4\` aceita APENAS blocos estruturados JSON (\`sections\`), nunca HTML bruto e nunca receituário médico.
8. Guias SUS (\`propose_sus_form\` — trava anti-invenção): NUNCA preencha PII do paciente e só informe campos laboratoriais/vigilância (\`renalCreatinine\`, \`renalEtfg\`, \`sinanNumber\`, \`symptomsStartDate\`, \`gynecologyDum\`) quando ancorados em \`verifiedExcerpts\` literais presentes na mensagem ou contexto.`;

const HOSPITAL_SURFACE_PROMPT_SUFFIX = `

[Modo Hospitalar MOD-03 ativo]
Você está atuando no copiloto do leito hospitalar ativo. Priorize análise de evolução, tendências laboratoriais, escores seriados, pendências e conduta do leito. Use \`propose_hospital_action\` para atualizar evolução, conduta e pendências do leito, e use as ferramentas canônicas \`propose_prescription_draft\` e \`propose_exam_order\` para receitas ou exames de alta.`;

const GROUNDING_PROMPT_SUFFIX = `

[Busca Científica Segura ativada]
Diretiva obrigatória de busca web: consulte exclusivamente diretrizes oficiais (Ministério da Saúde/CONITEC/ANVISA, OMS, CDC, NICE, sociedades médicas) e periódicos revisados por pares (PubMed/NCBI, Cochrane, NEJM, Lancet, JAMA, BMJ, SciELO). Indique o ano e a sociedade/fonte da evidência e nunca extrapole dados não sustentados pelas fontes.`;

export function resolveChatModel(req: Pick<AiChatStreamRequest, "reasoningMode">): string {
  return req.reasoningMode === "deep" ? GEMINI_DEEP_MODEL : GEMINI_CLINICAL_MODEL;
}

function buildSystemInstruction(req: AiChatStreamRequest): string {
  let prompt = CLINICAL_COPILOT_SYSTEM_PROMPT;
  if (req.surface === "hospital_bed") {
    prompt += HOSPITAL_SURFACE_PROMPT_SUFFIX;
  }
  if (req.enableGrounding) {
    prompt += GROUNDING_PROMPT_SUFFIX;
  }
  return prompt;
}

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

  const sections: string[] = [];
  if (parts.length > 0) {
    sections.push(`[Contexto Clínico Anônimo]\n${parts.join(" | ")}`);
  }

  if (ctx.activePrescriptionItems && ctx.activePrescriptionItems.length > 0) {
    const rxLines = ctx.activePrescriptionItems.map((item) => {
      const meta = [
        item.presentation,
        item.route,
        item.quantity,
        item.doseCalculatedText,
        item.regimeReceita,
      ]
        .filter(Boolean)
        .join(", ");
      return `- [${item.id}] ${item.name}${meta ? ` (${meta})` : ""}`;
    });
    sections.push(`[Itens Atuais da Receita]\n${rxLines.join("\n")}`);
  }

  if (ctx.selectedExams && ctx.selectedExams.length > 0) {
    const examLines = ctx.selectedExams.map(
      (ex) => `- ${ex.name}${ex.urgency ? ` (${ex.urgency})` : ""}`,
    );
    sections.push(`[Exames Selecionados]\n${examLines.join("\n")}`);
  }

  if (ctx.activeDocumentSummary) {
    const doc = ctx.activeDocumentSummary;
    const header = [doc.kind, doc.id, doc.title].filter(Boolean).join(" | ");
    sections.push(
      `[Documento Ativo: ${header}]${doc.excerpt ? `\n${doc.excerpt.slice(0, 3000)}` : ""}`,
    );
  }

  if (ctx.activeHospitalBedContext) {
    const bed = ctx.activeHospitalBedContext;
    const bedLines: string[] = [`Leito: ${bed.wardAndBed}`];
    if (ctx.activeDocumentSummary?.kind === "hospital_bed" && ctx.activeDocumentSummary.id) {
      bedLines.push(`ID do leito: ${ctx.activeDocumentSummary.id}`);
    }
    if (typeof bed.stayDays === "number") bedLines.push(`DIH: ${bed.stayDays} dia(s)`);
    if (bed.specialtyTemplate) bedLines.push(`Especialidade: ${bed.specialtyTemplate}`);
    if (bed.allergiesText) bedLines.push(`Alergias: ${bed.allergiesText}`);
    if (bed.diagnosticHypotheses?.length) {
      bedLines.push(`Hipóteses: ${bed.diagnosticHypotheses.join("; ")}`);
    }
    if (bed.latestLabDeltas?.length) {
      bedLines.push(`Tendências Lab: ${bed.latestLabDeltas.join("; ")}`);
    }
    if (bed.latestScores?.length) {
      bedLines.push(`Escores: ${bed.latestScores.join("; ")}`);
    }
    if (bed.pendingItems?.length) {
      bedLines.push(`Pendências: ${bed.pendingItems.join("; ")}`);
    }
    if (bed.activeConductSummary) {
      bedLines.push(`Conduta Atual: ${bed.activeConductSummary}`);
    }
    sections.push(`[Contexto do Leito Hospitalar (Zero-PII)]\n${bedLines.join("\n")}`);
  }

  return sections.length > 0 ? `${sections.join("\n\n")}\n\n` : "";
}

function buildInitialStatelessSteps(req: AiChatStreamRequest): Interactions.Step[] {
  const steps: Interactions.Step[] = req.history.map((turn) => ({
    type: turn.role === "user" ? ("user_input" as const) : ("model_output" as const),
    content: [{ type: "text" as const, text: turn.text }],
  }));

  const currentPrompt = `${buildContextBanner(req.clinicalContext)}${req.message}`;
  const lastStep = steps[steps.length - 1];
  if (lastStep?.type === "user_input") {
    const prevText = Array.isArray(lastStep.content)
      ? lastStep.content
          .filter(
            (c): c is { type: "text"; text: string } =>
              c.type === "text" && typeof c.text === "string",
          )
          .map((c) => c.text)
          .join("\n")
      : typeof lastStep.content === "string"
        ? lastStep.content
        : "";
    lastStep.content = [
      { type: "text", text: prevText ? `${prevText}\n\n${currentPrompt}` : currentPrompt },
    ];
  } else {
    steps.push({
      type: "user_input",
      content: [{ type: "text", text: currentPrompt }],
    });
  }
  return steps;
}

function toArgumentsRecord(rawArgs: unknown): Record<string, unknown> {
  if (rawArgs && typeof rawArgs === "object" && !Array.isArray(rawArgs)) {
    return rawArgs as Record<string, unknown>;
  }
  return {};
}

function isLookupToolName(name: string): boolean {
  return Object.hasOwn(LOOKUP_TOOL_STATUS_LABELS, name);
}

function executeCatalogLookup(name: string, rawArgs: unknown): Record<string, unknown> {
  const args = toArgumentsRecord(rawArgs);
  const query = typeof args.query === "string" ? args.query.trim() : "";
  if (!query) {
    return { results: [], note: "Informe um termo em query para consultar o catálogo." };
  }

  if (name === "lookup_curated_protocols") {
    const rawAge = typeof args.ageGroup === "string" ? args.ageGroup : undefined;
    const ageGroup: ProtocolAgeGroupFilter | undefined =
      rawAge === "all" || rawAge === "adult" || rawAge === "pediatric" ? rawAge : undefined;
    const protocols = lookupCuratedProtocols(query, ageGroup);
    const emergencyProtocols = lookupEmergencyProtocols(query);
    return {
      protocols,
      ...(emergencyProtocols.length > 0 ? { emergencyProtocols } : {}),
    };
  }

  if (name === "lookup_medication_catalog") {
    const rawRegime = typeof args.regime === "string" ? args.regime : undefined;
    const regime: CatalogSanitaryRegime | undefined =
      rawRegime === "simples" || rawRegime === "antimicrobiano" || rawRegime === "controle_especial"
        ? rawRegime
        : undefined;
    return { results: lookupMedicationCatalog(query, regime) };
  }

  if (name === "lookup_pediatric_medications") {
    return { results: lookupPediatricMedications(query) };
  }

  if (name === "lookup_sus_forms") {
    return { results: lookupSusForms(query) };
  }

  if (name === "lookup_clinical_scores") {
    return { results: lookupClinicalScores(query) };
  }

  return { results: [] };
}

function synthesizeCardFallbackText(cards: A2uiCardPayload[]): string {
  const summaries: string[] = [];
  for (const card of cards) {
    if (card.cardType === "prescription_draft") {
      if (card.clinicalRationale) {
        summaries.push(card.clinicalRationale);
      } else if (card.mode === "remove_items") {
        summaries.push(
          `Remoção estruturada de ${card.removeItemIds?.length ?? 0} item(ns) da prescrição pronta para conferência.`,
        );
      } else {
        const names = card.items
          .slice(0, 3)
          .map((i) => i.name)
          .join(", ");
        summaries.push(`Rascunho de prescrição estruturado (${names}) pronto para revisão.`);
      }
    } else if (card.cardType === "exam_order") {
      summaries.push(
        `Solicitação de ${card.exams.length} exame(s) estruturada (${card.clinicalIndication}).`,
      );
    } else if (card.cardType === "certificate_or_referral") {
      summaries.push(
        card.kind === "certificate"
          ? `Rascunho de atestado médico (${card.daysOff} dia(s), sem CID-10 impresso por padrão) pronto para conferência.`
          : `Guia de encaminhamento para ${card.destinationSpecialty} pronta para revisão.`,
      );
    } else if (card.cardType === "free_document_a4") {
      summaries.push(`Documento estruturado "${card.title}" pronto para conferência no Editor A4.`);
    } else if (card.cardType === "sus_form_draft") {
      summaries.push(
        card.clinicalRationale ||
          `Rascunho da guia oficial SUS (${card.docId}) pronto para revisão.`,
      );
    } else if (card.cardType === "hospital_action") {
      summaries.push(
        card.clinicalRationale ||
          "Proposta de atualização do leito hospitalar pronta para revisão.",
      );
    } else if (card.cardType === "clinical_score") {
      summaries.push(`Escore clínico ${card.acronym} (${card.name}): ${card.rationale}`);
    } else if (card.cardType === "document_import") {
      summaries.push(
        `Extração documental "${card.sourceLabel}" com ${card.verifiedExcerpts.length} trecho(s) verificado(s).`,
      );
    }
  }
  return summaries.join(" ") || "Proposta clínica estruturada pronta para conferência médica.";
}

function mapChatUpstreamError(err: unknown, model?: string): ApiError {
  if (err instanceof ApiError) return err;
  const status =
    err && typeof err === "object" && "status" in err
      ? Number((err as { status?: unknown }).status)
      : 0;
  const errorCode =
    err && typeof err === "object" && "code" in err
      ? String((err as { code?: unknown }).code ?? "")
      : "";
  const upstreamReason = extractSafeUpstreamReason(err);
  console.warn(
    JSON.stringify({
      severity: "WARNING",
      event: "gemini_chat_upstream_error",
      model: model ?? "unknown",
      upstreamStatus: status || undefined,
      errorName: err instanceof Error ? err.name : typeof err,
      errorCode: errorCode || undefined,
      upstreamReason,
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
  return new ApiError(502, "UPSTREAM_AI_ERROR", "Falha no streaming com o modelo clínico.");
}

function isAbortLikeError(err: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) return true;
  if (!err || typeof err !== "object") return false;
  return (err as { name?: string }).name === "AbortError";
}

/**
 * Orquestrador SSE híbrido (`gemini-4-hydrogen` fast / `gemini-4-neon` deep) e stateless (`store: false`)
 * via `@google/genai`, com loop de catálogos curados (até 3 voltas), auto-reparo Zod de 1 tentativa
 * e filtro determinístico de evidências científicas (`evidenceAllowlist.ts`).
 */
export function createGeminiChatService(
  apiKey?: string,
  opts?: CreateGeminiChatServiceOptions,
): ChatAiService {
  let cachedAi: GoogleGenAI | null = null;
  const getAiClient = (): GoogleGenAI => {
    const cleanKey = apiKey?.trim();
    if (!cleanKey) {
      throw new ApiError(
        502,
        "UPSTREAM_AI_ERROR",
        "Chave GEMINI_API_KEY não configurada no servidor.",
      );
    }
    if (!cachedAi) {
      cachedAi = new GoogleGenAI({ apiKey: cleanKey });
    }
    return cachedAi;
  };

  return {
    async streamClinicalChat(
      req: AiChatStreamRequest,
      onEvent: (event: AiSseEvent) => void,
      signal?: AbortSignal,
    ): Promise<ChatStreamRunResult> {
      const ai = getAiClient();
      const isDeep = req.reasoningMode === "deep";
      const model = resolveChatModel(req);
      const thinkingLevel = isDeep ? "medium" : "low";
      const systemInstruction = buildSystemInstruction(req);

      const fullTools = req.enableGrounding
        ? [...GEMINI_LOOKUP_TOOLS, ...GEMINI_A2UI_TOOLS, { type: "google_search" as const }]
        : [...GEMINI_LOOKUP_TOOLS, ...GEMINI_A2UI_TOOLS];
      const finalTurnTools = req.enableGrounding
        ? [...GEMINI_A2UI_TOOLS, { type: "google_search" as const }]
        : [...GEMINI_A2UI_TOOLS];

      const steps: Interactions.Step[] = buildInitialStatelessSteps(req);
      const rawCitations: RawCitationInput[] = [];
      const emittedCards: A2uiCardPayload[] = [];
      const emittedCardSignatures = new Set<string>();
      const failedToolWarnings: string[] = [];

      const usage: AiTokenUsage = { inputTokens: 0, outputTokens: 0 };
      let finishReason = "stop";
      let totalEmittedTextChars = 0;
      let repairAttemptsUsed = 0;
      let hasCuratedCatalogMatch = false;
      let forceGroundingSynthesisOnly = false;

      if (req.enableGrounding) {
        onEvent({
          event: "status",
          data: {
            phase: "web_search",
            label: "Pesquisando diretrizes e literatura médica…",
          },
        });
      } else if (isDeep) {
        onEvent({
          event: "status",
          data: {
            phase: "reasoning",
            label: "Executando análise clínica aprofundada…",
          },
        });
      }

      try {
        for (let turn = 0; turn < MAX_STATELESS_LOOP_TURNS; turn += 1) {
          if (signal?.aborted) break;
          const isFinalTurn = turn === MAX_STATELESS_LOOP_TURNS - 1;

          const turnTools = forceGroundingSynthesisOnly
            ? [{ type: "google_search" as const }]
            : isFinalTurn
              ? finalTurnTools
              : fullTools;

          const stream = await ai.interactions.create(
            {
              model,
              store: false,
              stream: true,
              system_instruction: systemInstruction,
              input: [...steps],
              tools: turnTools,
              generation_config: {
                max_output_tokens: 4096,
                thinking_level: thinkingLevel,
              },
            },
            { timeout_ms: CHAT_TIMEOUT_MS, ...(signal ? { signal } : {}) },
          );

          const turnStepsByIndex = new Map<number, Interactions.Step>();
          let completedInteractionSteps: Interactions.Step[] | undefined;

          const pendingTools = new Map<
            number,
            {
              index: number;
              id: string;
              name: string;
              initialArgs?: Record<string, unknown>;
              argsChunks: string[];
            }
          >();
          const completedCalls: Array<{
            id: string;
            name: string;
            rawArgs: unknown;
            jsonParseError?: string;
          }> = [];

          const finalizeToolEntry = (entry: {
            index: number;
            id: string;
            name: string;
            initialArgs?: Record<string, unknown>;
            argsChunks: string[];
          }) => {
            let rawArgs: unknown = entry.initialArgs;
            let jsonParseError: string | undefined;
            if (entry.argsChunks.length > 0) {
              try {
                rawArgs = JSON.parse(entry.argsChunks.join(""));
              } catch {
                rawArgs = undefined;
                jsonParseError = "Argumentos JSON malformados na chamada da ferramenta.";
              }
            }
            const existingStep = turnStepsByIndex.get(entry.index);
            if (existingStep?.type === "function_call") {
              existingStep.arguments = toArgumentsRecord(rawArgs);
            }
            completedCalls.push({
              id: entry.id,
              name: entry.name,
              rawArgs,
              jsonParseError,
            });
          };

          for await (const ev of stream) {
            if (signal?.aborted) {
              break;
            }

            if (ev.event_type === "step.start") {
              const fallbackId = `call_${turn}_${ev.index}`;
              const clonedStep = cloneInitialInteractionStep(ev.step, fallbackId);
              turnStepsByIndex.set(ev.index, clonedStep);
              if (clonedStep.type === "function_call") {
                pendingTools.set(ev.index, {
                  index: ev.index,
                  id: clonedStep.id,
                  name: clonedStep.name,
                  initialArgs:
                    clonedStep.arguments && Object.keys(clonedStep.arguments).length > 0
                      ? clonedStep.arguments
                      : undefined,
                  argsChunks: [],
                });
              }
              continue;
            }

            if (ev.event_type === "step.delta") {
              applyStepDeltaToMap(turnStepsByIndex, ev.index, ev.delta);
              if (ev.delta.type === "text" && ev.delta.text) {
                totalEmittedTextChars += ev.delta.text.length;
                onEvent({ event: "text_delta", data: { text: ev.delta.text } });
              } else if (ev.delta.type === "arguments_delta" && ev.delta.arguments) {
                const entry = pendingTools.get(ev.index);
                if (entry) {
                  entry.argsChunks.push(ev.delta.arguments);
                }
              } else if (ev.delta.type === "text_annotation_delta" && ev.delta.annotations) {
                for (const ann of ev.delta.annotations) {
                  if (ann.type === "url_citation" && ann.url) {
                    const maybeExcerpt =
                      "cited_text" in ann && typeof ann.cited_text === "string"
                        ? ann.cited_text
                        : undefined;
                    rawCitations.push({
                      title: ann.title?.trim() || undefined,
                      url: ann.url,
                      ...(maybeExcerpt ? { citedExcerpt: maybeExcerpt } : {}),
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
                finalizeToolEntry(pending);
              }
              continue;
            }

            if (ev.event_type === "interaction.completed") {
              if (Array.isArray(ev.interaction.steps) && ev.interaction.steps.length > 0) {
                completedInteractionSteps = ev.interaction.steps;
              }
              if (ev.interaction.usage) {
                usage.inputTokens += Math.max(
                  0,
                  Number(ev.interaction.usage.total_input_tokens ?? 0) || 0,
                );
                usage.outputTokens += Math.max(
                  0,
                  Number(ev.interaction.usage.total_output_tokens ?? 0) || 0,
                );
              }
              if (ev.interaction.status) {
                finishReason = ev.interaction.status;
              }
            }
          }

          if (signal?.aborted) break;

          for (const dangling of pendingTools.values()) {
            finalizeToolEntry(dangling);
          }

          if (completedCalls.length === 0) {
            break;
          }

          let needsNextTurn = false;
          const nextResultSteps: Interactions.Step[] = [];

          for (const call of completedCalls) {
            if (isLookupToolName(call.name)) {
              if (isFinalTurn) {
                continue;
              }
              const label =
                LOOKUP_TOOL_STATUS_LABELS[call.name] ?? "Consultando catálogos PresCMed…";
              onEvent({
                event: "status",
                data: { phase: "catalog_lookup", label },
              });
              const lookupPayload = executeCatalogLookup(call.name, call.rawArgs);
              if (
                CURATED_GROUNDING_LOOKUP_TOOLS.has(call.name) &&
                hasLookupMatches(lookupPayload)
              ) {
                hasCuratedCatalogMatch = true;
              }
              nextResultSteps.push({
                type: "function_result",
                call_id: call.id,
                name: call.name,
                result: JSON.stringify(lookupPayload),
              });
              needsNextTurn = true;
              continue;
            }

            const validation = call.jsonParseError
              ? ({ ok: false, errorSummary: call.jsonParseError } as const)
              : validateToolCallToCardDetailed(call.name, call.rawArgs, {
                  enableGrounding: Boolean(req.enableGrounding),
                  hasCuratedCatalogMatch,
                });

            if (validation.ok) {
              const cardSignature = JSON.stringify(validation.card);
              if (!emittedCardSignatures.has(cardSignature)) {
                emittedCardSignatures.add(cardSignature);
                emittedCards.push(validation.card);
                onEvent({ event: "tool_card", data: { card: validation.card } });
              }
              nextResultSteps.push({
                type: "function_result",
                call_id: call.id,
                name: call.name,
                result: JSON.stringify({
                  ok: true,
                  cardType: validation.card.cardType,
                  ...(validation.strippedFields
                    ? { strippedFields: validation.strippedFields }
                    : {}),
                  ...(req.enableGrounding && totalEmittedTextChars === 0
                    ? {
                        instruction:
                          "Cartão estruturado já exibido ao médico. Escreva agora a síntese clínica concisa em português respondendo integralmente à pergunta com base nas diretrizes/fontes web consultadas, sem chamar novas ferramentas A2UI.",
                      }
                    : {}),
                }),
              });
            } else if (
              repairAttemptsUsed < MAX_SCHEMA_REPAIR_ATTEMPTS &&
              turn + 1 < MAX_STATELESS_LOOP_TURNS
            ) {
              repairAttemptsUsed += 1;
              needsNextTurn = true;
              onEvent({
                event: "status",
                data: {
                  phase: "drafting",
                  label: "Corrigindo estrutura do cartão clínico…",
                },
              });
              nextResultSteps.push({
                type: "function_result",
                call_id: call.id,
                name: call.name,
                is_error: true,
                result: JSON.stringify({
                  error: validation.errorSummary,
                  instruction:
                    "Corrija os campos inválidos conforme o schema da ferramenta e reenvie a chamada.",
                }),
              });
            } else {
              failedToolWarnings.push(
                `Não foi possível validar o cartão "${call.name}": ${validation.errorSummary}`,
              );
              nextResultSteps.push({
                type: "function_result",
                call_id: call.id,
                name: call.name,
                is_error: true,
                result: JSON.stringify({
                  error: validation.errorSummary,
                  instruction:
                    "Validação falhou e o limite de reparo foi atingido; não reenvie esta ferramenta.",
                }),
              });
            }
          }

          // Quando Busca Web está ativa e o modelo emitiu apenas cartão A2UI sem texto/citações ainda,
          // executa 1 turno final exclusivo de síntese fundamentada para emitir resumo + citações Tier 1/2.
          if (
            !needsNextTurn &&
            req.enableGrounding &&
            totalEmittedTextChars === 0 &&
            emittedCards.length > 0 &&
            turn + 1 < MAX_STATELESS_LOOP_TURNS
          ) {
            needsNextTurn = true;
            forceGroundingSynthesisOnly = true;
          }

          if (!needsNextTurn) {
            break;
          }

          // Em modo stateless (store: false) com Gemini 4, TODOS os steps gerados pelo modelo no turno
          // (incluindo ThoughtStep + signature e GoogleSearch* + signature) devem ser reenviados na ordem exata.
          const turnModelSteps = resolveTurnModelSteps(turnStepsByIndex, completedInteractionSteps);
          steps.push(...turnModelSteps, ...nextResultSteps);
        }

        if (!signal?.aborted) {
          if (totalEmittedTextChars === 0 && emittedCards.length > 0) {
            const fallbackSummary = synthesizeCardFallbackText(emittedCards);
            totalEmittedTextChars += fallbackSummary.length;
            onEvent({ event: "text_delta", data: { text: fallbackSummary } });
          }

          if (failedToolWarnings.length > 0) {
            const warningText = `${totalEmittedTextChars > 0 ? "\n\n" : ""}Aviso de validação clínica: ${failedToolWarnings.join(" ")}`;
            totalEmittedTextChars += warningText.length;
            onEvent({ event: "text_delta", data: { text: warningText } });
          }

          if (totalEmittedTextChars === 0 && emittedCards.length === 0) {
            totalEmittedTextChars += EXHAUSTED_LOOP_FALLBACK_MESSAGE.length;
            onEvent({ event: "text_delta", data: { text: EXHAUSTED_LOOP_FALLBACK_MESSAGE } });
            if (finishReason === "requires_action") {
              finishReason = "stop";
            }
          }

          if (req.enableGrounding) {
            const { citations, filteredOutCount } = await resolveAndFilterCitations(rawCitations, {
              fetchFn: opts?.fetchFn,
            });
            if (citations.length > 0) {
              onEvent({ event: "citations", data: { citations } });
            } else {
              onEvent({
                event: "grounding_warning",
                data: {
                  message: GROUNDING_WARNING_MESSAGE,
                  filteredOutCount,
                },
              });
            }
          } else if (rawCitations.length > 0) {
            const { citations } = await resolveAndFilterCitations(rawCitations, {
              fetchFn: opts?.fetchFn,
            });
            if (citations.length > 0) {
              onEvent({ event: "citations", data: { citations } });
            }
          }

          onEvent({ event: "usage", data: usage });
        }

        return { usage, finishReason };
      } catch (err) {
        if (isAbortLikeError(err, signal)) {
          return { usage, finishReason: "cancelled" };
        }
        throw mapChatUpstreamError(err, model);
      }
    },
  };
}
