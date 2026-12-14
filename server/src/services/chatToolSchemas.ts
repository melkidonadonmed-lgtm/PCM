import { z } from "zod";
import {
  type A2uiCardPayload,
  AI_LIMITS,
  type AiChatStreamRequest,
  type AiChatTurnStep,
  CERTIFICATE_PERIOD_OPTIONS,
  type CertificateReferralCardPayload,
  type ExamOrderCardPayload,
  type FreeDocumentA4CardPayload,
  type PrescriptionDraftCardPayload,
} from "../../../shared/contracts/ai.js";
import { ApiError } from "../middleware/errors.js";
import {
  normalizeClinicalDosageText,
  validateDocumentImportResult,
} from "./documentImportValidator.js";

const historyTurnSchema = z.object({
  role: z.enum(["user", "model"]),
  text: z.string().max(AI_LIMITS.MAX_HISTORY_CHARS),
  createdAtIso: z.string().min(1).max(60),
  cards: z.array(z.record(z.string(), z.unknown())).max(10).optional(),
});

const clinicalContextSchema = z
  .object({
    patientAgeText: z.string().trim().max(40).optional(),
    patientWeightKg: z.number().finite().positive().max(400).optional(),
    patientSex: z.enum(["", "M", "F"]).optional(),
    patientAllergies: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
    activePrescriptionCount: z.number().int().min(0).max(50).optional(),
    activeTab: z.string().trim().max(40).optional(),
  })
  .optional();

const chatStreamRequestSchema = z.object({
  sessionId: z.string().trim().min(1).max(80),
  message: z.string().trim().min(1).max(8000),
  history: z.array(historyTurnSchema).max(40).default([]),
  enableGrounding: z.boolean().optional().default(false),
  clinicalContext: clinicalContextSchema,
});

const prescriptionItemToolSchema = z.object({
  name: z.string().trim().min(1).max(200),
  activeIngredient: z.string().trim().max(200).optional().default(""),
  presentation: z.string().trim().max(200).optional().default(""),
  route: z.string().trim().max(80).optional().default("Oral"),
  quantity: z.string().trim().max(100).optional().default("1 unidade"),
  doseCalculatedText: z.string().trim().max(200).optional().default(""),
  frequencyText: z.string().trim().max(200).optional().default(""),
  scheduleInterval: z.string().trim().max(80).optional().default("Conforme posologia"),
  durationDays: z.number().int().min(1).max(365).optional(),
  instructions: z.string().trim().max(1000).optional().default(""),
  isContinuous: z.boolean().optional().default(false),
  pediatricMedId: z.string().trim().max(100).optional(),
  unmappedPediatricItem: z.boolean().optional(),
  requiresWeightVerification: z.boolean().optional(),
});

const groundingSourceSchema = z
  .object({
    kind: z.enum(["curated_protocol", "ai_suggestion"]),
    label: z.string().trim().min(1).max(160),
    reference: z.string().trim().max(240).optional(),
  })
  .optional();

const prescriptionDraftToolSchema = z.object({
  items: z.array(prescriptionItemToolSchema).min(1).max(25),
  clinicalRationale: z.string().trim().max(600).optional(),
  groundingSource: groundingSourceSchema,
});

const examOrderToolSchema = z.object({
  exams: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(200),
        category: z.string().trim().max(100).optional().default("Laboratorial"),
        urgency: z.enum(["routine", "urgent"]).optional().default("routine"),
      }),
    )
    .min(1)
    .max(30),
  clinicalIndication: z.string().trim().min(1).max(600),
  groundingSource: groundingSourceSchema,
});

const certificateToolSchema = z.object({
  kind: z.literal("certificate"),
  daysOff: z.number().int().min(1).max(180),
  startDateIso: z.string().trim().max(20).optional(),
  periodText: z.string().trim().max(200).optional(),
  suggestedCid10Code: z.string().trim().max(20).optional(),
  suggestedCid10Description: z.string().trim().max(200).optional(),
  observations: z.string().trim().max(800).optional().default(""),
});

const referralToolSchema = z.object({
  kind: z.literal("referral"),
  destinationSpecialty: z.string().trim().min(1).max(160),
  destinationInstitution: z.string().trim().max(200).optional(),
  priority: z.enum(["eletivo", "prioritario", "urgente"]).optional().default("eletivo"),
  reason: z.string().trim().min(1).max(500),
  clinicalSummary: z.string().trim().min(1).max(1200),
  relevantExams: z.string().trim().max(600).optional(),
  hypothesisCID: z.string().trim().max(20).optional(),
});

const certificateOrReferralToolSchema = z.discriminatedUnion("kind", [
  certificateToolSchema,
  referralToolSchema,
]);

const freeDocumentA4ToolSchema = z.object({
  title: z.string().trim().min(1).max(160),
  documentKind: z
    .enum(["report", "declaration", "medical_opinion", "other"])
    .optional()
    .default("other"),
  sections: z
    .array(
      z.object({
        heading: z.string().trim().max(160).optional(),
        paragraphs: z.array(z.string().trim().min(1).max(1500)).min(1).max(20),
        bullets: z.array(z.string().trim().min(1).max(400)).max(25).optional(),
      }),
    )
    .min(1)
    .max(15),
});

const CID10_UPPER_RE = /\b[A-Z]\d{2}(?:\.\d{1,2})?\b/g;
const CID10_EXPLICIT_RE = /\bcid(?:-?10)?\s*[:=]?\s*[a-z]\d{2}(?:\.\d{1,2})?\b/gi;
const NOTIFICATION_MENTION_RE =
  /(?:[^.!?\n]*?(?:notifica[cç][aã]o\s+de\s+receita|talon[aá]rio\s+(?:amarelo|azul|branco)|receita\s+(?:amarela|azul)(?:\s+(?:tipo\s+)?[ab])?)[^.!?\n]*[.!?]?)/gi;
const PRESCRIPTION_REDIRECT_RE =
  /\b(?:receitu[aá]rio|receita\s+(?:m[eé]dica|simples|especial|de\s+controle|antimicrobiana|branca|azul|amarela)|prescri[cç][aã]o\s+(?:m[eé]dica|de|pedi[aá]trica|ambulatorial|hospitalar|domiciliar)|notifica[cç][aã]o\s+de\s+receita)\b/i;
const CERTIFICATE_LIKE_TITLE_RE = /\b(?:atestado|atesto|comparecimento)\b/i;

function stripHtmlTags(text: string): string {
  let prev = "";
  let cur = text;
  while (cur !== prev) {
    prev = cur;
    let out = "";
    let inTag = false;
    for (let i = 0; i < cur.length; i += 1) {
      const ch = cur[i];
      if (!inTag && ch === "<") {
        const next = cur[i + 1] ?? "";
        if (next === "/" || next === "!" || next === "?" || /[a-z]/i.test(next)) {
          inTag = true;
          continue;
        }
      }
      if (inTag) {
        if (ch === ">") {
          inTag = false;
        }
        continue;
      }
      out += ch;
    }
    cur = out;
  }
  return cur.trim();
}

export function stripNotificationMentions(text: string): string {
  return text
    .replace(NOTIFICATION_MENTION_RE, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function redactCid10Codes(text: string): string {
  return text
    .replace(CID10_EXPLICIT_RE, "[CID OMITIDO — CFM 1.658/2002]")
    .replace(CID10_UPPER_RE, "[CID OMITIDO — CFM 1.658/2002]");
}

function resolveSafePeriodText(raw?: string): (typeof CERTIFICATE_PERIOD_OPTIONS)[number] {
  const norm = (raw ?? "").trim().toLowerCase();
  const matched = CERTIFICATE_PERIOD_OPTIONS.find(
    (opt) => opt.toLowerCase() === norm || opt.toLowerCase().includes(norm),
  );
  return matched ?? CERTIFICATE_PERIOD_OPTIONS[0];
}

function sliceServerHistory(turns: z.infer<typeof historyTurnSchema>[]): AiChatTurnStep[] {
  const recent = turns.slice(-AI_LIMITS.MAX_HISTORY_TURNS);
  const selected: AiChatTurnStep[] = [];
  let chars = 0;

  for (let i = recent.length - 1; i >= 0; i -= 1) {
    const t = recent[i];
    const len = t.text.length;
    if (selected.length > 0 && chars + len > AI_LIMITS.MAX_HISTORY_CHARS) break;
    selected.unshift({
      role: t.role,
      text: t.text.slice(0, AI_LIMITS.MAX_HISTORY_CHARS),
      createdAtIso: t.createdAtIso,
    });
    chars += len;
  }

  while (selected.length > 0 && selected[0]?.role === "model") {
    selected.shift();
  }
  return selected;
}

/**
 * Valida e normaliza o payload `POST /api/v1/ai/chat/stream` com janela stateless e allowlist zero-PII.
 */
export function parseChatStreamRequest(rawBody: unknown): AiChatStreamRequest {
  const parsed = chatStreamRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new ApiError(400, "VALIDATION_ERROR", "Payload de conversa IA inválido.");
  }

  return {
    sessionId: parsed.data.sessionId,
    message: parsed.data.message,
    history: sliceServerHistory(parsed.data.history),
    enableGrounding: parsed.data.enableGrounding,
    ...(parsed.data.clinicalContext ? { clinicalContext: parsed.data.clinicalContext } : {}),
  };
}

/**
 * Converte uma chamada de ferramenta do Gemini (`FunctionCallStep`) em `A2uiCardPayload` validado,
 * aplicando sanitização YMYL no servidor (`includeCID: false`, bloqueio de receita livre, zero HTML).
 */
export function validateToolCallToCard(name: string, rawArgs: unknown): A2uiCardPayload | null {
  if (name === "propose_prescription_draft") {
    const parsed = prescriptionDraftToolSchema.safeParse(rawArgs);
    if (!parsed.success) return null;

    const card: PrescriptionDraftCardPayload = {
      cardType: "prescription_draft",
      items: parsed.data.items.map((item) => ({
        name: normalizeClinicalDosageText(item.name),
        activeIngredient: item.activeIngredient || item.name,
        presentation: normalizeClinicalDosageText(item.presentation),
        route: item.route || "Oral",
        quantity: item.quantity || "1 unidade",
        doseCalculatedText: normalizeClinicalDosageText(item.doseCalculatedText),
        frequencyText: item.frequencyText,
        scheduleInterval: item.scheduleInterval || "Conforme posologia",
        ...(item.durationDays !== undefined ? { durationDays: item.durationDays } : {}),
        instructions: stripNotificationMentions(normalizeClinicalDosageText(item.instructions)),
        isContinuous: Boolean(item.isContinuous),
        ...(item.pediatricMedId ? { pediatricMedId: item.pediatricMedId } : {}),
        ...(item.unmappedPediatricItem !== undefined
          ? { unmappedPediatricItem: item.unmappedPediatricItem }
          : {}),
        ...(item.requiresWeightVerification !== undefined
          ? { requiresWeightVerification: item.requiresWeightVerification }
          : {}),
      })),
      ...(parsed.data.clinicalRationale
        ? { clinicalRationale: parsed.data.clinicalRationale }
        : {}),
      ...(parsed.data.groundingSource ? { groundingSource: parsed.data.groundingSource } : {}),
    };
    return card;
  }

  if (name === "propose_exam_order") {
    const parsed = examOrderToolSchema.safeParse(rawArgs);
    if (!parsed.success) return null;
    const card: ExamOrderCardPayload = {
      cardType: "exam_order",
      exams: parsed.data.exams,
      clinicalIndication: parsed.data.clinicalIndication,
      ...(parsed.data.groundingSource ? { groundingSource: parsed.data.groundingSource } : {}),
    };
    return card;
  }

  if (name === "propose_certificate_or_referral") {
    const parsed = certificateOrReferralToolSchema.safeParse(rawArgs);
    if (!parsed.success) return null;
    if (parsed.data.kind === "certificate") {
      const card: CertificateReferralCardPayload = {
        cardType: "certificate_or_referral",
        kind: "certificate",
        daysOff: parsed.data.daysOff,
        ...(parsed.data.startDateIso ? { startDateIso: parsed.data.startDateIso } : {}),
        periodText: resolveSafePeriodText(parsed.data.periodText),
        includeCID: false,
        ...(parsed.data.suggestedCid10Code
          ? { suggestedCid10Code: parsed.data.suggestedCid10Code }
          : {}),
        ...(parsed.data.suggestedCid10Description
          ? { suggestedCid10Description: parsed.data.suggestedCid10Description }
          : {}),
        observations: redactCid10Codes(stripHtmlTags(parsed.data.observations)),
      };
      return card;
    }

    const card: CertificateReferralCardPayload = {
      cardType: "certificate_or_referral",
      kind: "referral",
      destinationSpecialty: parsed.data.destinationSpecialty,
      ...(parsed.data.destinationInstitution
        ? { destinationInstitution: parsed.data.destinationInstitution }
        : {}),
      priority: parsed.data.priority,
      reason: parsed.data.reason,
      clinicalSummary: parsed.data.clinicalSummary,
      ...(parsed.data.relevantExams ? { relevantExams: parsed.data.relevantExams } : {}),
      ...(parsed.data.hypothesisCID ? { hypothesisCID: parsed.data.hypothesisCID } : {}),
    };
    return card;
  }

  if (name === "propose_free_document_a4") {
    const parsed = freeDocumentA4ToolSchema.safeParse(rawArgs);
    if (!parsed.success) return null;
    const allContent = [
      parsed.data.title,
      ...parsed.data.sections.flatMap((s) => [
        s.heading ?? "",
        ...s.paragraphs,
        ...(s.bullets ?? []),
      ]),
    ].join(" ");
    if (PRESCRIPTION_REDIRECT_RE.test(allContent)) {
      return null;
    }

    const redactCid =
      parsed.data.documentKind === "declaration" || CERTIFICATE_LIKE_TITLE_RE.test(allContent);
    const cleanText = (val: string) => {
      const noHtml = stripHtmlTags(val);
      return redactCid ? redactCid10Codes(noHtml) : noHtml;
    };

    const card: FreeDocumentA4CardPayload = {
      cardType: "free_document_a4",
      title: cleanText(parsed.data.title),
      documentKind: parsed.data.documentKind,
      sections: parsed.data.sections.map((sec) => ({
        ...(sec.heading ? { heading: cleanText(sec.heading) } : {}),
        paragraphs: sec.paragraphs.map(cleanText).filter(Boolean),
        ...(sec.bullets ? { bullets: sec.bullets.map(cleanText).filter(Boolean) } : {}),
      })),
    };
    return card;
  }

  if (name === "propose_document_import") {
    try {
      return validateDocumentImportResult(rawArgs, { sourceLabel: "Documento importado" });
    } catch {
      return null;
    }
  }

  return null;
}

/**
 * Declarações das 5 ferramentas A2UI Core registradas no Gemini API (`@google/genai`).
 */
export const GEMINI_A2UI_TOOLS = [
  {
    type: "function" as const,
    name: "propose_prescription_draft",
    description:
      "Propõe rascunho de prescrição médica estruturada com princípio ativo DCB, dose em vírgula decimal sem ponto de milhar e posologia.",
    parameters: {
      type: "object",
      properties: {
        items: {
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
              pediatricMedId: { type: "string" },
              requiresWeightVerification: { type: "boolean" },
            },
            required: ["name", "activeIngredient", "instructions"],
          },
        },
        clinicalRationale: { type: "string" },
        groundingSource: {
          type: "object",
          properties: {
            kind: { type: "string", enum: ["curated_protocol", "ai_suggestion"] },
            label: { type: "string" },
            reference: { type: "string" },
          },
          required: ["kind", "label"],
        },
      },
      required: ["items"],
    },
  },
  {
    type: "function" as const,
    name: "propose_exam_order",
    description:
      "Propõe solicitação estruturada de exames laboratoriais ou de imagem com justificativa clínica.",
    parameters: {
      type: "object",
      properties: {
        exams: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              category: { type: "string" },
              urgency: { type: "string", enum: ["routine", "urgent"] },
            },
            required: ["name"],
          },
        },
        clinicalIndication: { type: "string" },
        groundingSource: {
          type: "object",
          properties: {
            kind: { type: "string", enum: ["curated_protocol", "ai_suggestion"] },
            label: { type: "string" },
            reference: { type: "string" },
          },
          required: ["kind", "label"],
        },
      },
      required: ["exams", "clinicalIndication"],
    },
  },
  {
    type: "function" as const,
    name: "propose_certificate_or_referral",
    description:
      "Propõe atestado médico (sempre includeCID: false por CFM 1.658/2002) ou guia de encaminhamento estruturada.",
    parameters: {
      type: "object",
      properties: {
        kind: { type: "string", enum: ["certificate", "referral"] },
        daysOff: { type: "number" },
        periodText: { type: "string", enum: [...CERTIFICATE_PERIOD_OPTIONS] },
        observations: { type: "string" },
        destinationSpecialty: { type: "string" },
        destinationInstitution: { type: "string" },
        priority: { type: "string", enum: ["eletivo", "prioritario", "urgente"] },
        reason: { type: "string" },
        clinicalSummary: { type: "string" },
        relevantExams: { type: "string" },
        hypothesisCID: { type: "string" },
      },
      required: ["kind"],
    },
  },
  {
    type: "function" as const,
    name: "propose_free_document_a4",
    description:
      "Propõe documento clínico livre estruturado em seções JSON (relatório, parecer ou declaração — NUNCA receituário e NUNCA HTML bruto).",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string" },
        documentKind: {
          type: "string",
          enum: ["report", "declaration", "medical_opinion", "other"],
        },
        sections: {
          type: "array",
          items: {
            type: "object",
            properties: {
              heading: { type: "string" },
              paragraphs: { type: "array", items: { type: "string" } },
              bullets: { type: "array", items: { type: "string" } },
            },
            required: ["paragraphs"],
          },
        },
      },
      required: ["title", "documentKind", "sections"],
    },
  },
  {
    type: "function" as const,
    name: "propose_document_import",
    description: "Estrutura dados clínicos extraídos com citações literais verifiedExcerpts.",
    parameters: {
      type: "object",
      properties: {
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
    },
  },
];
