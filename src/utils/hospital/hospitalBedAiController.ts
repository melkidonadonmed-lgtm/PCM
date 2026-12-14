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
import { AI_ABORT_STREAMS_EVENT } from "../../services/lgpdConsentService";
import type { ExamItem, LgpdConsentPreferences, Patient, PrescriptionItem } from "../../types";
import type {
  ClinicalAudioRecorderDeps,
  createClinicalAudioRecorder,
  RecordedClinicalAudio,
} from "../ai/audioRecorder";
import type { PiiRedactionSession } from "../ai/piiRedactor";
import { generateBedCopilotResponse } from "./hospitalAiAssistantService";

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

function sliceHospitalHistory(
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

/**
 * Controlador isolado para o chat unificado de `#hospital/ia`.
 * Carrega módulos do chunk lazy `ai-assistant` sob demanda via dynamic `import()`
 * para manter `dist/sw.js` 100% livre de `ai-assistant-*.js` e garantir aborto
 * determinístico ao trocar de leito ou revogar consentimento LGPD.
 */
export function createHospitalBedAiController(options: CreateHospitalBedAiControllerOptions) {
  let requestSeq = 0;
  let activeStreamAbort: AbortController | null = null;
  let activeTranscribeAbort: AbortController | null = null;
  let activeRecorder: ReturnType<typeof createClinicalAudioRecorder> | null = null;
  let piiSession: PiiRedactionSession | null = null;
  let recordingTimer: ReturnType<typeof setInterval> | null = null;
  let isRecording = false;
  let isStartingRecording = false;
  let recordingSec = 0;
  let isTranscribing = false;
  let disposed = false;
  let listenerAttached = false;

  const emitRecordingState = () =>
    options.onRecordingStateChange?.({ isRecording, recordingSec, isTranscribing });

  const stopRecordingTimer = () => {
    if (recordingTimer !== null) {
      clearInterval(recordingTimer);
      recordingTimer = null;
    }
    recordingSec = 0;
  };

  const resetStreamUi = () => {
    options.onStreamingChange?.(false);
    options.onStreamStatusChange?.(null);
    options.onStreamingTextChange?.("");
    options.onStreamingCardsChange?.([]);
    options.onStreamingCitationsChange?.([]);
  };

  const abortStream = () => {
    requestSeq += 1;
    activeStreamAbort?.abort();
    activeStreamAbort = null;
    resetStreamUi();
  };

  const cancelDictation = () => {
    activeTranscribeAbort?.abort();
    activeTranscribeAbort = null;
    if (activeRecorder) {
      activeRecorder.cancel();
      activeRecorder.dispose();
      activeRecorder = null;
    }
    stopRecordingTimer();
    isRecording = false;
    isStartingRecording = false;
    isTranscribing = false;
    emitRecordingState();
  };

  const resetOnContextSwitch = () => {
    abortStream();
    cancelDictation();
    piiSession?.clear();
    options.onGroundingWarning?.(null);
    options.onError?.(null);
  };

  const transcribeCapturedAudio = async (
    audio: RecordedClinicalAudio,
    expectedBedId: string,
    expectedSeq: number,
  ) => {
    const isStale = () =>
      disposed || requestSeq !== expectedSeq || options.getActiveBed().id !== expectedBedId;
    if (isStale()) return;

    const transcribeAbort = new AbortController();
    activeTranscribeAbort = transcribeAbort;
    isTranscribing = true;
    options.onError?.(null);
    emitRecordingState();

    try {
      const postMultipart =
        options.runtimeDeps?.postMultipart ??
        ((path: string, body: FormData, signal?: AbortSignal) =>
          import("../../services/api/apiClient").then((m) =>
            m.apiClient.postMultipart<AiTranscribeResponse>(path, body, signal),
          ));
      if (isStale() || transcribeAbort.signal.aborted) return;

      const formData = new FormData();
      formData.append("file", audio.blob, audio.filename);
      formData.append("durationSec", String(audio.durationSec));
      const res = await postMultipart("/api/v1/ai/transcribe", formData, transcribeAbort.signal);
      if (!isStale() && !transcribeAbort.signal.aborted && res.text?.trim()) {
        options.onTranscriptReady?.(res.text.trim());
      }
    } catch (err) {
      if (!isStale() && !transcribeAbort.signal.aborted) {
        options.onError?.(
          err instanceof Error && err.message
            ? err.message
            : "Falha ao transcrever o ditado clínico.",
        );
      }
    } finally {
      if (activeTranscribeAbort === transcribeAbort) activeTranscribeAbort = null;
      isTranscribing = false;
      emitRecordingState();
    }
  };

  const sendMessage = async (input: SendHospitalBedMessageInput): Promise<void> => {
    const trimmed = input.prompt.trim();
    if (!trimmed || disposed) return;

    const sessionCtx = options.getSessionContext();
    const availability = resolveHospitalAiAvailability(sessionCtx);
    const requestBed = options.getActiveBed();
    const requestBedId = requestBed.id;
    const nowMs = Date.now();
    const userMsg: HospitalBedChatMessage = {
      id: `usr-${nowMs}`,
      role: "user",
      channel: input.channel,
      content: trimmed,
      attachedFileName: input.attachedFileName || undefined,
      createdAtIso: new Date(nowMs).toISOString(),
    };

    options.onError?.(null);
    options.onGroundingWarning?.(null);

    if (!availability.canUseCloudAi) {
      const offlineReply: HospitalBedChatMessage = {
        ...generateBedCopilotResponse(trimmed, requestBed, input.channel, nowMs),
        isOfflineFallback: true,
      };
      options.onUpdateBed({
        ...requestBed,
        chatMessages: [...requestBed.chatMessages, userMsg, offlineReply],
        updatedAt: Date.now(),
      });
      return;
    }

    abortStream();
    const mySeq = ++requestSeq;
    const abortController = new AbortController();
    activeStreamAbort = abortController;

    const bedWithUser: HospitalBedPatientRecord = {
      ...requestBed,
      chatMessages: [...requestBed.chatMessages, userMsg],
      updatedAt: nowMs,
    };
    options.onUpdateBed(bedWithUser);
    options.onStreamingChange?.(true);

    const isStale = () =>
      disposed ||
      abortController.signal.aborted ||
      requestSeq !== mySeq ||
      options.getActiveBed().id !== requestBedId;

    let accumulatedRawText = "";
    const collectedCards: A2uiCardPayload[] = [];
    let collectedCitations: AiGroundingCitation[] = [];
    let receivedErrorEvent = false;

    try {
      const [contextMod, piiMod, apiMod] = await Promise.all([
        import("../ai/clinicalContextBuilder"),
        import("../ai/piiRedactor"),
        options.runtimeDeps?.streamChat
          ? Promise.resolve(null)
          : import("../../services/api/apiClient"),
      ]);
      if (isStale()) return;

      if (!piiSession) piiSession = piiMod.createPiiRedactionSession();
      const pii = piiSession;
      const redactLine = (raw: string) =>
        contextMod.redactTextWithClinicalContext(raw, pii, {
          enabled: true,
          patient: sessionCtx.patient,
          bed: requestBed,
        });

      const clinicalContext = contextMod.buildAnonymousClinicalContext({
        activeTab: "hospital",
        patient: sessionCtx.patient,
        prescriptionItems: sessionCtx.prescriptionItems,
        selectedExams: sessionCtx.selectedExams,
        activeHospitalBed: requestBed,
        piiSession: pii,
      });
      const streamChatFn = options.runtimeDeps?.streamChat ?? apiMod?.apiClient.streamChat;
      if (!streamChatFn) throw new Error("Cliente de streaming Gemini indisponível.");

      await streamChatFn(
        {
          sessionId: `hospital-bed-${requestBedId}`,
          message: redactLine(trimmed),
          history: sliceHospitalHistory(requestBed.chatMessages, redactLine),
          enableGrounding: input.channel === "science_protocol",
          reasoningMode: input.reasoningMode,
          surface: "hospital_bed",
          clinicalContext,
        },
        (ev) => {
          if (isStale()) return;
          if (ev.event === "status") options.onStreamStatusChange?.(ev.data);
          else if (ev.event === "grounding_warning") options.onGroundingWarning?.(ev.data);
          else if (ev.event === "text_delta") {
            accumulatedRawText += ev.data.text;
            options.onStreamingTextChange?.(pii.rehydrate(accumulatedRawText));
          } else if (ev.event === "tool_card") {
            collectedCards.push(ev.data.card);
            options.onStreamingCardsChange?.([...collectedCards]);
          } else if (ev.event === "citations") {
            collectedCitations = ev.data.citations;
            options.onStreamingCitationsChange?.([...collectedCitations]);
          } else if (ev.event === "error") {
            receivedErrorEvent = true;
            options.onError?.(ev.data.message);
          }
        },
        abortController.signal,
      );
      if (isStale()) return;

      const finalText = pii.rehydrate(accumulatedRawText).trim();
      if (finalText || collectedCards.length > 0) {
        const replyMsg: HospitalBedChatMessage = {
          id: `msg-${Date.now()}`,
          role: input.channel === "science_protocol" ? "science" : "assistant",
          channel: input.channel,
          content: finalText || "Proposta clínica estruturada pronta para conferência abaixo.",
          createdAtIso: new Date().toISOString(),
          ...(collectedCards.length > 0 ? { cards: collectedCards } : {}),
          ...(collectedCitations.length > 0 ? { citations: collectedCitations } : {}),
          isOfflineFallback: false,
        };
        const latestBed = options.getActiveBed();
        const baseBed =
          latestBed.id === requestBedId && latestBed.chatMessages.some((m) => m.id === userMsg.id)
            ? latestBed
            : bedWithUser;
        options.onUpdateBed({
          ...baseBed,
          chatMessages: [...baseBed.chatMessages, replyMsg],
          updatedAt: Date.now(),
        });
      } else if (!receivedErrorEvent) {
        options.onError?.(
          "A assistente Nüwa não retornou conteúdo para esta consulta. Tente novamente.",
        );
      }
    } catch (err) {
      if (!isStale()) {
        options.onError?.(
          err instanceof Error && err.message
            ? err.message
            : "Não foi possível concluir a resposta do assistente do leito.",
        );
      }
    } finally {
      if (activeStreamAbort === abortController) activeStreamAbort = null;
      if (!disposed && requestSeq === mySeq) resetStreamUi();
    }
  };

  const DICTATION_OFFLINE_ERROR =
    "Ditado clínico por voz requer conexão ativa, login Google e consentimento LGPD para IA (Modo Offline / Local ativo).";

  const toggleDictation = async (): Promise<void> => {
    if (disposed) return;

    const expectedBedId = options.getActiveBed().id;
    const expectedSeq = requestSeq;
    const isStale = () =>
      disposed || requestSeq !== expectedSeq || options.getActiveBed().id !== expectedBedId;

    // 1. Parar gravação ativa sempre libera o microfone/timer, mesmo se a rede/auth/LGPD cair no meio
    if (isRecording && activeRecorder) {
      const recorder = activeRecorder;
      activeRecorder = null;
      stopRecordingTimer();
      isRecording = false;
      emitRecordingState();
      const canTranscribe = resolveHospitalAiAvailability(
        options.getSessionContext(),
      ).canUseCloudAi;
      try {
        const audio = await recorder.stop();
        recorder.dispose();
        if (!canTranscribe) {
          if (!isStale()) options.onError?.(DICTATION_OFFLINE_ERROR);
          return;
        }
        await transcribeCapturedAudio(audio, expectedBedId, expectedSeq);
      } catch (err) {
        recorder.dispose();
        if (!isStale()) {
          options.onError?.(
            err instanceof Error && err.message ? err.message : "Erro ao finalizar ditado clínico.",
          );
        }
      }
      return;
    }

    // 2. Evita corrida de duplo clique enquanto aguarda import dinâmico / getUserMedia / start()
    if (isStartingRecording) return;

    if (!resolveHospitalAiAvailability(options.getSessionContext()).canUseCloudAi) {
      options.onError?.(DICTATION_OFFLINE_ERROR);
      return;
    }

    isStartingRecording = true;
    options.onError?.(null);
    try {
      const createRecorderFn =
        options.runtimeDeps?.createAudioRecorder ??
        (await import("../ai/audioRecorder")).createClinicalAudioRecorder;
      if (isStale()) return;

      const recorder = createRecorderFn({
        onAutoStop: (audio) => {
          activeRecorder = null;
          stopRecordingTimer();
          isRecording = false;
          emitRecordingState();
          if (!resolveHospitalAiAvailability(options.getSessionContext()).canUseCloudAi) {
            if (!isStale()) options.onError?.(DICTATION_OFFLINE_ERROR);
            return;
          }
          void transcribeCapturedAudio(audio, expectedBedId, expectedSeq);
        },
        onError: (err) => {
          activeRecorder = null;
          stopRecordingTimer();
          isRecording = false;
          emitRecordingState();
          if (!isStale()) options.onError?.(err.message);
        },
      });
      activeRecorder = recorder;
      await recorder.start();
      if (isStale()) {
        recorder.cancel();
        recorder.dispose();
        if (activeRecorder === recorder) activeRecorder = null;
        return;
      }

      isRecording = true;
      stopRecordingTimer();
      emitRecordingState();
      recordingTimer = setInterval(() => {
        recordingSec = Math.min(AI_LIMITS.MAX_AUDIO_SECONDS, recordingSec + 1);
        emitRecordingState();
      }, 1000);
    } catch (err) {
      activeRecorder?.dispose();
      activeRecorder = null;
      stopRecordingTimer();
      isRecording = false;
      emitRecordingState();
      if (!isStale()) {
        options.onError?.(
          err instanceof Error && err.message ? err.message : "Permissão de microfone negada.",
        );
      }
    } finally {
      isStartingRecording = false;
    }
  };

  const dispose = () => {
    disposed = true;
    abortStream();
    cancelDictation();
    piiSession?.dispose();
    piiSession = null;
    if (
      listenerAttached &&
      typeof window !== "undefined" &&
      typeof window.removeEventListener === "function"
    ) {
      window.removeEventListener(AI_ABORT_STREAMS_EVENT, resetOnContextSwitch);
      listenerAttached = false;
    }
  };

  const mount = () => {
    disposed = false;
    if (
      !listenerAttached &&
      typeof window !== "undefined" &&
      typeof window.addEventListener === "function"
    ) {
      window.addEventListener(AI_ABORT_STREAMS_EVENT, resetOnContextSwitch);
      listenerAttached = true;
    }
    return dispose;
  };

  return {
    mount,
    sendMessage,
    toggleDictation,
    cancelDictation,
    abortStream,
    handleBedChanged: (_nextBedId: string) => resetOnContextSwitch(),
    dispose,
  };
}
