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

export type AiReasoningMode = "fast" | "deep";

export type AiChatSurface = "nuwa_global" | "hospital_bed";

export type AiCitationTier = "tier1_guideline" | "tier2_peer_reviewed";

export type AiStreamStatusPhase = "catalog_lookup" | "web_search" | "reasoning" | "drafting";

export type AiPrescriptionEditMode = "append" | "replace" | "update_items" | "remove_items";

export interface AiGroundingSource {
  kind: "curated_protocol" | "web_evidence" | "ai_suggestion";
  label: string;
  reference?: string;
}

export interface AiPrescriptionDraftItem {
  targetItemId?: string;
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
  mode?: AiPrescriptionEditMode;
  removeItemIds?: string[];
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
  mode?: "new" | "revise_current";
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

export type AiSusDocumentId =
  | "apac_principal"
  | "apac_complementar"
  | "sisreg_guia"
  | "lme_medicamentos"
  | "siscan_citopatologico"
  | "gal_lacen_geral"
  | "siscan_histopatologico"
  | "siscan_mamografia"
  | "gal_trm_tb";

export interface AiApacSecondaryProcedureRow {
  sigtapCode: string;
  procedureName: string;
  quantity?: string;
}

export interface AiLmeMedicationRow {
  name: string;
  quantities: string[];
}

export interface AiSusFormFields {
  sigtapCode?: string;
  procedureName?: string;
  procedureQuantity?: string;
  cid10Code?: string;
  cid10Description?: string;
  cid10Secondary?: string;
  cid10AssociatedCauses?: string;
  clinicalJustification?: string;
  sinanNumber?: string;
  symptomsStartDate?: string;
  renalCreatinine?: string;
  renalEtfg?: string;
  isContrastNeeded?: boolean;
  gynecologyDum?: string;
  gynecologyPreviousExam?: string;
  specimenType?: string;
  tuberculosisSymptomsDuration?: string;
  lmeMedicationName?: string;
  lmeMedicationPosology?: string;
  lmeMedicationQuantityMonthly?: string;
  lmePreviousTreatment?: "" | "nao" | "sim";
  lmePreviousTreatmentReport?: string;
  lmeIncapable?: "" | "nao" | "sim";
  lmeResponsibleName?: string;
  apacSecondaryProcedures?: AiApacSecondaryProcedureRow[];
  lmeMedications?: AiLmeMedicationRow[];
  [key: string]: unknown;
}

export interface SusFormDraftCardPayload {
  cardType: "sus_form_draft";
  docId: AiSusDocumentId;
  fields: AiSusFormFields;
  lmeMedications?: AiLmeMedicationRow[];
  verifiedExcerpts?: DocumentImportVerifiedExcerpt[];
  clinicalRationale?: string;
  groundingSource?: AiGroundingSource;
}

export interface HospitalActionCardPayload {
  cardType: "hospital_action";
  bedId?: string;
  wardAndBed?: string;
  evolutionAppendText?: string;
  conductUpdateText?: string;
  addPendingItems?: string[];
  completePendingItems?: string[];
  clinicalRationale?: string;
  groundingSource?: AiGroundingSource;
}

export interface ClinicalScoreCardPayload {
  cardType: "clinical_score";
  calculatorId: string;
  acronym: string;
  name: string;
  rationale: string;
  suggestedInputs?: Record<string, string | number | boolean>;
}

export type A2uiCardPayload =
  | PrescriptionDraftCardPayload
  | ExamOrderCardPayload
  | CertificateReferralCardPayload
  | FreeDocumentA4CardPayload
  | DocumentImportCardPayload
  | SusFormDraftCardPayload
  | HospitalActionCardPayload
  | ClinicalScoreCardPayload;

export interface AiChatTurnStep {
  role: "user" | "model";
  text: string;
  createdAtIso: string;
  cards?: A2uiCardPayload[];
}

export interface AiActivePrescriptionItemSummary {
  id: string;
  name: string;
  presentation?: string;
  route?: string;
  quantity?: string;
  doseCalculatedText?: string;
  instructions?: string;
  regimeReceita?: string;
}

export interface AiSelectedExamSummary {
  name: string;
  category?: string;
  urgency?: string;
}

export interface AiActiveDocumentSummary {
  kind: "certificate" | "referral" | "editor_a4" | "sus" | "hospital_bed" | "score";
  id?: string;
  title?: string;
  excerpt?: string;
}

export interface AiActiveHospitalBedContext {
  wardAndBed: string;
  stayDays?: number;
  specialtyTemplate?: string;
  allergiesText?: string;
  diagnosticHypotheses?: string[];
  latestLabDeltas?: string[];
  latestScores?: string[];
  pendingItems?: string[];
  activeConductSummary?: string;
}

export interface AiClinicalContextSummary {
  patientAgeText?: string;
  patientWeightKg?: number;
  patientSex?: "" | "M" | "F";
  patientAllergies?: string[];
  activePrescriptionCount?: number;
  activeTab?: string;
  activePrescriptionItems?: AiActivePrescriptionItemSummary[];
  selectedExams?: AiSelectedExamSummary[];
  activeDocumentSummary?: AiActiveDocumentSummary;
  activeHospitalBedContext?: AiActiveHospitalBedContext;
}

export interface AiChatStreamRequest {
  sessionId: string;
  message: string;
  history: AiChatTurnStep[];
  enableGrounding?: boolean;
  reasoningMode?: AiReasoningMode;
  surface?: AiChatSurface;
  clinicalContext?: AiClinicalContextSummary;
}

export interface AiTokenUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface AiGroundingCitation {
  title: string;
  url: string;
  tier?: AiCitationTier;
  sourceLabel?: string;
  citedExcerpt?: string;
}

export type AiSseEvent =
  | { event: "session"; data: { sessionId: string } }
  | { event: "status"; data: { phase: AiStreamStatusPhase; label: string } }
  | { event: "text_delta"; data: { text: string } }
  | { event: "tool_card"; data: { card: A2uiCardPayload } }
  | { event: "citations"; data: { citations: AiGroundingCitation[] } }
  | { event: "grounding_warning"; data: { message: string; filteredOutCount: number } }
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
