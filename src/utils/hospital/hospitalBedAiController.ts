import {
  type A2uiCardPayload,
  AI_LIMITS,
  type AiGroundingCitation,
  type AiTranscribeResponse,
} from "../../../shared/contracts/ai";
import type {
  HospitalBedChatMessage,
  HospitalBedPatientRecord,
} from "../../core/domain/clinicalEntities";
import { AI_ABORT_STREAMS_EVENT } from "../../services/lgpdConsentService";
import type { createClinicalAudioRecorder, RecordedClinicalAudio } from "../ai/audioRecorder";
import type { PiiRedactionSession } from "../ai/piiRedactor";
import { generateBedCopilotResponse } from "./hospitalAiAssistantService";
import {
  type CreateHospitalBedAiControllerOptions,
  type HospitalAiAvailability,
  type HospitalAiOfflineReason,
  type HospitalBedAiRuntimeDeps,
  type HospitalBedGroundingWarning,
  type HospitalBedSessionContext,
  type HospitalBedStreamStatus,
  type HospitalChatChannel,
  resolveHospitalAiAvailability,
  type SendHospitalBedMessageInput,
  sliceHospitalHistory,
} from "./hospitalBedAiHelpers";
import { buildPatientFromHospitalBed } from "./hospitalBedPatientAdapter";

export type {
  CreateHospitalBedAiControllerOptions,
  HospitalAiAvailability,
  HospitalAiOfflineReason,
  HospitalBedAiRuntimeDeps,
  HospitalBedGroundingWarning,
  HospitalBedSessionContext,
  HospitalBedStreamStatus,
  HospitalChatChannel,
  SendHospitalBedMessageInput,
};
export { resolveHospitalAiAvailability };

const DICTATION_OFFLINE_ERROR =
  "Ditado clínico por voz requer conexão ativa, login Google e consentimento LGPD para IA (Modo Offline / Local ativo).";

/**
 * Controlador isolado para o chat unificado de `#hospital/ia`.
 * Carrega módulos do chunk lazy `ai-assistant` sob demanda via dynamic `import()`
 * para manter `dist/sw.js` 100% livre de `ai-assistant-*.js` e garantir aborto
 * determinístico ao trocar de leito ou revogar consentimento LGPD.
 */
export function createHospitalBedAiController(options: CreateHospitalBedAiControllerOptions) {
  let requestSeq = 0;
  let dictationStartSeq = 0;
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
    dictationStartSeq += 1;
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
      if (activeTranscribeAbort === transcribeAbort) {
        activeTranscribeAbort = null;
        isTranscribing = false;
        emitRecordingState();
      }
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
        chatMessages: [...requestBed.chatMessages, userMsg, offlineReply].slice(-50),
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
      chatMessages: [...requestBed.chatMessages, userMsg].slice(-50),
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
      const bedPatient = buildPatientFromHospitalBed(requestBed);
      const redactLine = (raw: string) =>
        contextMod.redactTextWithClinicalContext(raw, pii, {
          enabled: true,
          patient: bedPatient,
          bed: requestBed,
        });

      const clinicalContext = contextMod.buildAnonymousClinicalContext({
        activeTab: "hospital",
        surface: "hospital_bed",
        patient: bedPatient,
        prescriptionItems: [],
        selectedExams: [],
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
          chatMessages: [...baseBed.chatMessages, replyMsg].slice(-50),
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

    const myStartSeq = ++dictationStartSeq;
    let localRecorder: ReturnType<typeof createClinicalAudioRecorder> | null = null;
    isStartingRecording = true;
    options.onError?.(null);

    try {
      const createRecorderFn =
        options.runtimeDeps?.createAudioRecorder ??
        (await import("../ai/audioRecorder")).createClinicalAudioRecorder;
      if (isStale() || dictationStartSeq !== myStartSeq) return;

      const recorder = createRecorderFn({
        onAutoStop: (audio) => {
          if (activeRecorder !== recorder) return;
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
          if (activeRecorder !== recorder) return;
          activeRecorder = null;
          stopRecordingTimer();
          isRecording = false;
          emitRecordingState();
          if (!isStale()) options.onError?.(err.message);
        },
      });
      localRecorder = recorder;
      activeRecorder = recorder;
      await recorder.start();
      if (isStale() || dictationStartSeq !== myStartSeq || activeRecorder !== recorder) {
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
      localRecorder?.dispose();
      const ownsCurrentRecorder =
        localRecorder !== null
          ? activeRecorder === localRecorder
          : dictationStartSeq === myStartSeq;
      if (ownsCurrentRecorder) {
        activeRecorder = null;
        stopRecordingTimer();
        isRecording = false;
        emitRecordingState();
      }
      if (!isStale() && dictationStartSeq === myStartSeq) {
        options.onError?.(
          err instanceof Error && err.message ? err.message : "Permissão de microfone negada.",
        );
      }
    } finally {
      if (dictationStartSeq === myStartSeq) {
        isStartingRecording = false;
      }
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
