import {
  type A2uiCardPayload,
  AI_LIMITS,
  type AiChatStreamRequest,
  type AiChatTurnStep,
  type AiGroundingCitation,
  type AiReasoningMode,
  type AiSseEvent,
  type AiStreamStatusPhase,
  type AiTranscribeResponse,
} from "../../../shared/contracts/ai";
import type {
  HospitalBedChatMessage,
  HospitalBedPatientRecord,
} from "../../core/domain/clinicalEntities";
import type { DoctorUserProfile } from "../../services/cloud/cloudAuthService";
import type { ExamItem, LgpdConsentPreferences, Patient, PrescriptionItem } from "../../types";
import type { ClinicalAudioRecorderDeps, createClinicalAudioRecorder } from "../ai/audioRecorder";

export type HospitalChatChannel = "bed_copilot" | "science_protocol";
export type HospitalAiOfflineReason = "offline" | "unauthenticated" | "lgpd_consent_required";

export interface HospitalAiAvailability {
  canUseCloudAi: boolean;
  offlineReason: HospitalAiOfflineReason | null;
  bannerTitle: string;
  bannerDetail: string;
}

export interface HospitalBedStreamStatus {
  phase: AiStreamStatusPhase;
  label: string;
}

export interface HospitalBedGroundingWarning {
  message: string;
  filteredOutCount: number;
}

export interface HospitalBedSessionContext {
  isOnline: boolean;
  cloudUser: DoctorUserProfile | null;
  lgpdConsent: LgpdConsentPreferences;
  patient: Patient;
  prescriptionItems: readonly PrescriptionItem[];
  selectedExams: readonly ExamItem[];
}

export interface HospitalBedAiRuntimeDeps {
  streamChat: (
    payload: AiChatStreamRequest,
    onEvent: (ev: AiSseEvent) => void,
    signal?: AbortSignal,
  ) => Promise<void>;
  postMultipart: (
    path: string,
    formData: FormData,
    signal?: AbortSignal,
  ) => Promise<AiTranscribeResponse>;
  createAudioRecorder: (
    deps?: ClinicalAudioRecorderDeps,
  ) => ReturnType<typeof createClinicalAudioRecorder>;
}

export interface CreateHospitalBedAiControllerOptions {
  getActiveBed: () => HospitalBedPatientRecord;
  getSessionContext: () => HospitalBedSessionContext;
  onUpdateBed: (updated: HospitalBedPatientRecord) => void;
  onStreamingChange?: (streaming: boolean) => void;
  onStreamStatusChange?: (status: HospitalBedStreamStatus | null) => void;
  onStreamingTextChange?: (text: string) => void;
  onStreamingCardsChange?: (cards: A2uiCardPayload[]) => void;
  onStreamingCitationsChange?: (citations: AiGroundingCitation[]) => void;
  onGroundingWarning?: (warning: HospitalBedGroundingWarning | null) => void;
  onRecordingStateChange?: (state: {
    isRecording: boolean;
    recordingSec: number;
    isTranscribing: boolean;
  }) => void;
  onTranscriptReady?: (text: string) => void;
  onError?: (message: string | null) => void;
  runtimeDeps?: Partial<HospitalBedAiRuntimeDeps>;
}

export interface SendHospitalBedMessageInput {
  prompt: string;
  channel: HospitalChatChannel;
  reasoningMode: AiReasoningMode;
  attachedFileName?: string | null;
}

const OFFLINE_BANNER_TITLE = "Modo Offline / Local — resumo estruturado do prontuário";

/**
 * Avalia se o motor Gemini em nuvem pode ser acionado em `#hospital/ia`.
 * Caso qualquer pré-condição falhe, o módulo opera em fallback local transparente.
 */
export function resolveHospitalAiAvailability(input: {
  isOnline: boolean;
  cloudUser: DoctorUserProfile | null;
  lgpdConsent: LgpdConsentPreferences;
}): HospitalAiAvailability {
  if (!input.isOnline) {
    return {
      canUseCloudAi: false,
      offlineReason: "offline",
      bannerTitle: OFFLINE_BANNER_TITLE,
      bannerDetail:
        "Sem conexão com a internet. As respostas usam o resumo estruturado local do prontuário e a biblioteca offline de diretrizes.",
    };
  }
  if (!input.cloudUser) {
    return {
      canUseCloudAi: false,
      offlineReason: "unauthenticated",
      bannerTitle: OFFLINE_BANNER_TITLE,
      bannerDetail:
        "Sem login Google ativo. Entre com sua conta Google para usar o motor Gemini e ditado por voz; até lá, o chat opera em modo local.",
    };
  }
  if (!input.lgpdConsent.aiCloudProcessing) {
    return {
      canUseCloudAi: false,
      offlineReason: "lgpd_consent_required",
      bannerTitle: OFFLINE_BANNER_TITLE,
      bannerDetail:
        "Consentimento LGPD para Assistente IA (Art. 11) desativado. Ative na central LGPD para usar o motor Gemini; até lá, o chat opera em modo local.",
    };
  }
  return { canUseCloudAi: true, offlineReason: null, bannerTitle: "", bannerDetail: "" };
}

export function sliceHospitalHistory(
  messages: readonly HospitalBedChatMessage[],
  redactText: (raw: string) => string,
): AiChatTurnStep[] {
  const recent = messages.slice(-AI_LIMITS.MAX_HISTORY_TURNS);
  const turns: AiChatTurnStep[] = [];
  let charBudget = AI_LIMITS.MAX_HISTORY_CHARS;

  for (let i = recent.length - 1; i >= 0; i -= 1) {
    const msg = recent[i];
    const cleanText = redactText(msg.content);
    if (!cleanText.trim()) continue;
    if (cleanText.length > charBudget) {
      if (turns.length === 0 && charBudget > 200) {
        turns.unshift({
          role: msg.role === "user" ? "user" : "model",
          text: cleanText.slice(0, charBudget),
          createdAtIso: msg.createdAtIso,
        });
      }
      break;
    }
    charBudget -= cleanText.length;
    turns.unshift({
      role: msg.role === "user" ? "user" : "model",
      text: cleanText,
      createdAtIso: msg.createdAtIso,
    });
  }
  return turns;
}
