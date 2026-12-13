/**
 * Contratos compartilhados (SPA <-> BFF `prescmed-api`) para Assistente IA,
 * Importação Multimodal, Transcrição de Áudio e 5 Cards A2UI Core.
 *
 * Restrição arquitetural: zero dependências de runtime Node ou DOM.
 */

export type PlanTier = "founder" | "free" | "pro";

export type AiErrorCode =
  | "UNAUTHENTICATED"
  | "TOKEN_REVOKED"
  | "EMAIL_UNVERIFIED"
  | "APP_CHECK_FAILED"
  | "CONSENT_REQUIRED"
  | "QUOTA_EXCEEDED"
  | "RATE_LIMITED"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "ZIP_BOMB_REJECTED"
  | "UPSTREAM_AI_ERROR"
  | "VALIDATION_ERROR"
  | "INTERNAL_ERROR";

export interface AiErrorResponse {
  error: {
    code: AiErrorCode;
    message: string;
    retryAfterSec?: number;
    requestId?: string;
  };
}

export interface AiEntitlementsResponse {
  planTier: PlanTier;
  monthlyRequestLimit: number;
  monthlyRequestsUsed: number;
  dailyGroundingLimit: number;
  dailyGroundingUsed: number;
  maxUploadBytes: number;
  maxAudioSeconds: number;
  resetAtIso: string;
}

export const AI_LIMITS = {
  MAX_UPLOAD_BYTES: 15 * 1024 * 1024,
  MAX_DOCX_UNCOMPRESSED_BYTES: 20 * 1024 * 1024,
  MAX_AUDIO_BYTES: 10 * 1024 * 1024,
  MAX_AUDIO_SECONDS: 120,
  MAX_HISTORY_TURNS: 10,
  MAX_HISTORY_CHARS: 24_000,
} as const;

export interface AiGroundingSource {
  kind: "curated_protocol" | "ai_suggestion";
  label: string;
  reference?: string;
}

export interface AiPrescriptionDraftItem {
  name: string;
  activeIngredient: string;
  presentation: string;
  route: string;
  quantity: string;
  doseCalculatedText: string;
  frequencyText: string;
  scheduleInterval: string;
  durationDays?: number;
  instructions: string;
  isContinuous: boolean;
  pediatricMedId?: string;
  unmappedPediatricItem?: boolean;
  requiresWeightVerification?: boolean;
}

export interface PrescriptionDraftCardPayload {
  cardType: "prescription_draft";
  items: AiPrescriptionDraftItem[];
  clinicalRationale?: string;
  groundingSource?: AiGroundingSource;
}

export interface AiExamOrderItem {
  name: string;
  category: string;
  urgency: "routine" | "urgent";
}

export interface ExamOrderCardPayload {
  cardType: "exam_order";
  exams: AiExamOrderItem[];
  clinicalIndication: string;
  groundingSource?: AiGroundingSource;
}

export const CERTIFICATE_PERIOD_OPTIONS = [
  "por motivo de doença e necessidade de repouso",
  "para fins de comparecimento a consulta médica e realização de exames",
  "para fins de acompanhamento de dependente menor de idade",
  "para fins de aptidão física e práticas desportivas",
  "por motivo de pós-operatório e recuperação cirúrgica",
  "para fins de perícia médica e avaliação previdenciária",
] as const;

export type CertificatePeriodText = (typeof CERTIFICATE_PERIOD_OPTIONS)[number];

export interface CertificateDraftData {
  kind: "certificate";
  daysOff: number;
  startDateIso?: string;
  periodText: CertificatePeriodText;
  includeCID: false;
  suggestedCid10Code?: string;
  suggestedCid10Description?: string;
  observations: string;
}

export interface ReferralDraftData {
  kind: "referral";
  destinationSpecialty: string;
  destinationInstitution?: string;
  priority: "eletivo" | "prioritario" | "urgente";
  reason: string;
  clinicalSummary: string;
  relevantExams?: string;
  hypothesisCID?: string;
}

export type CertificateReferralCardPayload =
  | ({ cardType: "certificate_or_referral" } & CertificateDraftData)
  | ({ cardType: "certificate_or_referral" } & ReferralDraftData);

export interface FreeDocumentSection {
  heading?: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface FreeDocumentA4CardPayload {
  cardType: "free_document_a4";
  title: string;
  documentKind: "report" | "declaration" | "medical_opinion" | "other";
  sections: FreeDocumentSection[];
}

export interface DocumentImportPatientData {
  name?: string;
  birthDate?: string;
  ageText?: string;
  weightKg?: number;
  sex?: "" | "M" | "F";
  documentNumber?: string;
  cns?: string;
  phone?: string;
  allergies?: string[];
  allergyStatement?: "none_reported" | "present" | "unknown";
}

export interface DocumentImportExamItem {
  name: string;
  category?: string;
  resultSummary?: string;
  dateBr?: string;
}

export interface DocumentImportVerifiedExcerpt {
  field: string;
  value: string;
  sourceQuote: string;
  isCriticalNumeric?: boolean;
}

export interface DocumentImportCardPayload {
  cardType: "document_import";
  sourceLabel: string;
  extractedPatient?: DocumentImportPatientData;
  extractedMedications?: AiPrescriptionDraftItem[];
  extractedExams?: DocumentImportExamItem[];
  extractedSummary?: string;
  verifiedExcerpts: DocumentImportVerifiedExcerpt[];
}

export type A2uiCardPayload =
  | PrescriptionDraftCardPayload
  | ExamOrderCardPayload
  | CertificateReferralCardPayload
  | FreeDocumentA4CardPayload
  | DocumentImportCardPayload;

export interface AiChatTurnStep {
  role: "user" | "model";
  text: string;
  createdAtIso: string;
  cards?: A2uiCardPayload[];
}

export interface AiClinicalContextSummary {
  patientAgeText?: string;
  patientWeightKg?: number;
  patientSex?: "" | "M" | "F";
  patientAllergies?: string[];
  activePrescriptionCount?: number;
  activeTab?: string;
}

export interface AiChatStreamRequest {
  sessionId: string;
  message: string;
  history: AiChatTurnStep[];
  enableGrounding?: boolean;
  clinicalContext?: AiClinicalContextSummary;
}

export interface AiTokenUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface AiGroundingCitation {
  title: string;
  url: string;
}

export type AiSseEvent =
  | { event: "session"; data: { sessionId: string } }
  | { event: "text_delta"; data: { text: string } }
  | { event: "tool_card"; data: { card: A2uiCardPayload } }
  | { event: "citations"; data: { citations: AiGroundingCitation[] } }
  | { event: "usage"; data: AiTokenUsage }
  | { event: "done"; data: { finishReason: string } }
  | { event: "error"; data: AiErrorResponse["error"] };

export interface AiTranscribeResponse {
  text: string;
  durationSec?: number;
  languageCode: string;
}

export interface AiImportDocumentResponse {
  card: DocumentImportCardPayload;
  usage?: AiTokenUsage;
}
