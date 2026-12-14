import { useCallback, useEffect, useRef, useState } from "react";
import {
  type A2uiCardPayload,
  AI_LIMITS,
  type AiChatSurface,
  type AiChatTurnStep,
  type AiEntitlementsResponse,
  type AiGroundingCitation,
  type AiImportDocumentResponse,
  type AiReasoningMode,
  type AiStreamStatusPhase,
  type AiTranscribeResponse,
} from "../../shared/contracts/ai";
import {
  useClinicalSessionActions,
  useClinicalSessionState,
} from "../contexts/ClinicalSessionContext";
import type { HospitalBedPatientRecord } from "../core/domain/clinicalEntities";
import { ApiClientError, apiClient } from "../services/api/apiClient";
import type { LocalAiSessionRecord } from "../services/db";
import { AI_ABORT_STREAMS_EVENT } from "../services/lgpdConsentService";
import {
  clearLocalAiSessions,
  deleteLocalAiSession,
  getLocalAiSession,
  listLocalAiSessions,
  saveLocalAiSession,
  sliceHistoryForApi,
} from "../utils/ai/aiSessionStorage";
import { createClinicalAudioRecorder } from "../utils/ai/audioRecorder";
import {
  buildAnonymousClinicalContext,
  redactTextWithClinicalContext,
} from "../utils/ai/clinicalContextBuilder";
import { createPiiRedactionSession } from "../utils/ai/piiRedactor";

export interface UiChatTurn extends AiChatTurnStep {
  citations?: AiGroundingCitation[];
}

export interface UseClinicalAiAssistantOptions {
  surface?: AiChatSurface;
  activeBedOverride?: HospitalBedPatientRecord | null;
}

export interface AiStreamStatusState {
  phase: AiStreamStatusPhase;
  label: string;
}

export interface AiGroundingWarningState {
  message: string;
  filteredOutCount: number;
}

function createSessionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `ai-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createEmptySession(): LocalAiSessionRecord {
  const now = Date.now();
  return {
    id: createSessionId(),
    title: "Nova conversa clínica",
    turns: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function useClinicalAiAssistant(isOpen: boolean, options?: UseClinicalAiAssistantOptions) {
  const state = useClinicalSessionState();
  const actions = useClinicalSessionActions();
  const surface: AiChatSurface = options?.surface ?? "nuwa_global";
  const activeBedOverride = options?.activeBedOverride;

  const [sessions, setSessions] = useState<LocalAiSessionRecord[]>([]);
  const [activeSession, setActiveSession] = useState<LocalAiSessionRecord>(() =>
    createEmptySession(),
  );
  const [composerText, setComposerText] = useState("");
  const [enableGrounding, setEnableGrounding] = useState(false);
  const [reasoningMode, setReasoningMode] = useState<AiReasoningMode>("fast");
  const [piiRedactionEnabled, setPiiRedactionEnabled] = useState(true);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamStatus, setStreamStatus] = useState<AiStreamStatusState | null>(null);
  const [groundingWarning, setGroundingWarning] = useState<AiGroundingWarningState | null>(null);
  const [streamingText, setStreamingText] = useState("");
  const [streamingCards, setStreamingCards] = useState<A2uiCardPayload[]>([]);
  const [streamingCitations, setStreamingCitations] = useState<AiGroundingCitation[]>([]);
  const [isImportingDoc, setIsImportingDoc] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [entitlements, setEntitlements] = useState<AiEntitlementsResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine !== false : true,
  );

  const piiSessionRef = useRef<ReturnType<typeof createPiiRedactionSession> | null>(null);
  const streamAbortRef = useRef<AbortController | null>(null);
  const recorderRef = useRef<ReturnType<typeof createClinicalAudioRecorder> | null>(null);
  const recordingTickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  if (!piiSessionRef.current) {
    piiSessionRef.current = createPiiRedactionSession();
  }

  const stopRecordingTimer = useCallback(() => {
    if (recordingTickRef.current !== null) {
      clearInterval(recordingTickRef.current);
      recordingTickRef.current = null;
    }
    setRecordingSec(0);
  }, []);

  const resetStreamFeedback = useCallback(() => {
    setIsStreaming(false);
    setStreamStatus(null);
    setGroundingWarning(null);
    setStreamingText("");
    setStreamingCards([]);
    setStreamingCitations([]);
    setErrorMessage(null);
    setLastFailedPrompt(null);
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onLgpdAbort = () => {
      streamAbortRef.current?.abort();
      recorderRef.current?.cancel();
      stopRecordingTimer();
      setIsRecording(false);
      resetStreamFeedback();
      setSessions([]);
      setActiveSession(createEmptySession());
      setComposerText("");
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener(AI_ABORT_STREAMS_EVENT, onLgpdAbort);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener(AI_ABORT_STREAMS_EVENT, onLgpdAbort);
      streamAbortRef.current?.abort();
      recorderRef.current?.dispose();
      piiSessionRef.current?.dispose();
      stopRecordingTimer();
    };
  }, [resetStreamFeedback, stopRecordingTimer]);

  const refreshSessions = useCallback(async () => {
    const all = await listLocalAiSessions();
    setSessions(all);
    if (all.length > 0) {
      setActiveSession((prev) => all.find((s) => s.id === prev.id) ?? all[0]);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    void refreshSessions();
  }, [isOpen, refreshSessions]);

  const refreshEntitlements = useCallback(async () => {
    if (!isOnline || !state.cloudUser) return;
    try {
      const next = await apiClient.getEntitlements();
      setEntitlements(next);
    } catch {
      // Silencioso se não autenticado ou rede instável
    }
  }, [isOnline, state.cloudUser]);

  useEffect(() => {
    if (isOpen && state.cloudUser && state.lgpdConsent.aiCloudProcessing && isOnline) {
      void refreshEntitlements();
    }
  }, [isOpen, state.cloudUser, state.lgpdConsent.aiCloudProcessing, isOnline, refreshEntitlements]);

  const selectSession = useCallback(async (sessionId: string) => {
    const loaded = await getLocalAiSession(sessionId);
    if (loaded) {
      setActiveSession(loaded);
      setStreamStatus(null);
      setGroundingWarning(null);
      setLastFailedPrompt(null);
      setErrorMessage(null);
    }
  }, []);

  const deleteSession = useCallback(
    async (sessionId: string) => {
      if (!sessionId) return;
      if (activeSession.id === sessionId) {
        streamAbortRef.current?.abort();
        resetStreamFeedback();
      }
      await deleteLocalAiSession(sessionId);
      const remaining = await listLocalAiSessions();
      setSessions(remaining);
      if (activeSession.id === sessionId) {
        setActiveSession(remaining[0] ?? createEmptySession());
      }
    },
    [activeSession.id, resetStreamFeedback],
  );

  const startNewSession = useCallback(() => {
    streamAbortRef.current?.abort();
    resetStreamFeedback();
    setActiveSession(createEmptySession());
  }, [resetStreamFeedback]);

  const handleClearAllSessions = useCallback(async () => {
    streamAbortRef.current?.abort();
    await clearLocalAiSessions();
    setSessions([]);
    setActiveSession(createEmptySession());
    resetStreamFeedback();
  }, [resetStreamFeedback]);

  const abortActiveStream = useCallback(() => {
    streamAbortRef.current?.abort();
    setIsStreaming(false);
    setStreamStatus(null);
  }, []);

  const executeChatStream = useCallback(
    async (
      rawPrompt: string,
      sessionWithUser: LocalAiSessionRecord,
      historySourceTurns: AiChatTurnStep[],
    ) => {
      const pii = piiSessionRef.current;
      const effectiveBed =
        activeBedOverride !== undefined
          ? activeBedOverride
          : state.activeTab === "hospital"
            ? state.activeHospitalBed
            : null;
      const redactionCtx = {
        enabled: piiRedactionEnabled,
        patient: state.patient,
        bed: effectiveBed,
      };
      const redactedPrompt = redactTextWithClinicalContext(rawPrompt, pii, redactionCtx);
      const slicedHistory = sliceHistoryForApi(historySourceTurns).map((turn) => ({
        ...turn,
        text: redactTextWithClinicalContext(turn.text, pii, redactionCtx),
      }));
      const clinicalContext = buildAnonymousClinicalContext({
        activeTab: state.activeTab,
        documentsSubTab: state.documentsSubTab,
        patient: state.patient,
        prescriptionItems: state.prescriptionItems,
        selectedExams: state.selectedExams,
        examIndication: state.examIndication,
        certificate: state.certificate,
        referral: state.referral,
        activeHospitalBed: effectiveBed,
        editorSnapshot: actions.getActiveEditorSnapshot(),
        piiSession: pii,
      });

      const abortController = new AbortController();
      streamAbortRef.current = abortController;
      setIsStreaming(true);
      setStreamStatus(null);
      setGroundingWarning(null);
      setStreamingText("");
      setStreamingCards([]);
      setStreamingCitations([]);

      let accumulatedRawText = "";
      const collectedCards: A2uiCardPayload[] = [];
      let collectedCitations: AiGroundingCitation[] = [];
      let receivedErrorEvent = false;

      try {
        await apiClient.streamChat(
          {
            sessionId: sessionWithUser.id,
            message: redactedPrompt,
            history: slicedHistory,
            enableGrounding,
            reasoningMode,
            surface,
            clinicalContext,
          },
          (ev) => {
            if (ev.event === "status") {
              setStreamStatus(ev.data);
            } else if (ev.event === "grounding_warning") {
              setGroundingWarning(ev.data);
            } else if (ev.event === "text_delta") {
              accumulatedRawText += ev.data.text;
              const hydrated = pii ? pii.rehydrate(accumulatedRawText) : accumulatedRawText;
              setStreamingText(hydrated);
            } else if (ev.event === "tool_card") {
              collectedCards.push(ev.data.card);
              setStreamingCards([...collectedCards]);
            } else if (ev.event === "citations") {
              collectedCitations = ev.data.citations;
              setStreamingCitations(ev.data.citations);
            } else if (ev.event === "error") {
              receivedErrorEvent = true;
              setErrorMessage(ev.data.message);
            }
          },
          abortController.signal,
        );

        const finalText = pii
          ? pii.rehydrate(accumulatedRawText).trim()
          : accumulatedRawText.trim();
        if (finalText || collectedCards.length > 0) {
          setLastFailedPrompt(null);
          const modelTurn: UiChatTurn = {
            role: "model",
            text: finalText || "Proposta clínica estruturada pronta para conferência abaixo.",
            createdAtIso: new Date().toISOString(),
            ...(collectedCards.length > 0 ? { cards: collectedCards } : {}),
            ...(collectedCitations.length > 0 ? { citations: collectedCitations } : {}),
          };
          const finished: LocalAiSessionRecord = {
            ...sessionWithUser,
            turns: [...sessionWithUser.turns, modelTurn],
            updatedAt: Date.now(),
          };
          setActiveSession(finished);
          await saveLocalAiSession(finished);
          await refreshSessions();
        } else if (!abortController.signal.aborted) {
          setLastFailedPrompt(rawPrompt);
          if (!receivedErrorEvent) {
            setErrorMessage(
              "A assistente Nüwa não retornou conteúdo para esta mensagem. Tente novamente.",
            );
          }
        }
        void refreshEntitlements();
      } catch (err) {
        if (!abortController.signal.aborted) {
          setLastFailedPrompt(rawPrompt);
          setErrorMessage(
            err instanceof ApiClientError
              ? err.message
              : "Não foi possível concluir a resposta do assistente clínico.",
          );
        }
      } finally {
        setIsStreaming(false);
        setStreamStatus(null);
        setStreamingText("");
        setStreamingCards([]);
        streamAbortRef.current = null;
      }
    },
    [
      actions,
      activeBedOverride,
      enableGrounding,
      piiRedactionEnabled,
      reasoningMode,
      refreshEntitlements,
      refreshSessions,
      state.activeHospitalBed,
      state.activeTab,
      state.certificate,
      state.documentsSubTab,
      state.examIndication,
      state.patient,
      state.prescriptionItems,
      state.referral,
      state.selectedExams,
      surface,
    ],
  );

  const sendMessage = useCallback(
    async (overrideText?: string) => {
      const rawPrompt = (overrideText ?? composerText).trim();
      if (!rawPrompt || isStreaming) return;
      setErrorMessage(null);
      setLastFailedPrompt(null);

      const userTurn: AiChatTurnStep = {
        role: "user",
        text: rawPrompt,
        createdAtIso: new Date().toISOString(),
      };
      const baseTitle =
        activeSession.turns.length === 0 ? rawPrompt.slice(0, 48) : activeSession.title;
      const updatedWithUser: LocalAiSessionRecord = {
        ...activeSession,
        title: baseTitle,
        turns: [...activeSession.turns, userTurn],
        updatedAt: Date.now(),
      };
      setActiveSession(updatedWithUser);
      await saveLocalAiSession(updatedWithUser);
      if (!overrideText) setComposerText("");

      await executeChatStream(rawPrompt, updatedWithUser, activeSession.turns);
    },
    [activeSession, composerText, executeChatStream, isStreaming],
  );

  const retryLastMessage = useCallback(async () => {
    const promptToRetry = lastFailedPrompt?.trim();
    if (!promptToRetry || isStreaming) return;
    setErrorMessage(null);

    const lastTurn = activeSession.turns[activeSession.turns.length - 1];
    if (lastTurn?.role === "user" && lastTurn.text === promptToRetry) {
      await executeChatStream(promptToRetry, activeSession, activeSession.turns.slice(0, -1));
      return;
    }

    await sendMessage(promptToRetry);
  }, [activeSession, executeChatStream, isStreaming, lastFailedPrompt, sendMessage]);

  const importDocument = useCallback(
    async (file: File) => {
      if (file.size > AI_LIMITS.MAX_UPLOAD_BYTES) {
        setErrorMessage("Arquivo excede o limite máximo de 15 MB.");
        return;
      }
      setErrorMessage(null);
      setIsImportingDoc(true);
      try {
        const formData = new FormData();
        formData.append("file", file);
        const res = await apiClient.postMultipart<AiImportDocumentResponse>(
          "/api/v1/ai/import-document",
          formData,
        );

        const userTurn: AiChatTurnStep = {
          role: "user",
          text: `Documento enviado para extração clínica: ${file.name}`,
          createdAtIso: new Date().toISOString(),
        };
        const modelTurn: AiChatTurnStep = {
          role: "model",
          text: "Extração concluída com excertos literais verificáveis. Confira os valores antes de aplicar.",
          createdAtIso: new Date().toISOString(),
          cards: [res.card],
        };
        const updated: LocalAiSessionRecord = {
          ...activeSession,
          title:
            activeSession.turns.length === 0
              ? `Importação: ${res.card.sourceLabel.slice(0, 32)}`
              : activeSession.title,
          turns: [...activeSession.turns, userTurn, modelTurn],
          updatedAt: Date.now(),
        };
        setActiveSession(updated);
        await saveLocalAiSession(updated);
        await refreshSessions();
        void refreshEntitlements();
      } catch (err) {
        setErrorMessage(
          err instanceof ApiClientError ? err.message : "Falha ao importar o documento clínico.",
        );
      } finally {
        setIsImportingDoc(false);
      }
    },
    [activeSession, refreshEntitlements, refreshSessions],
  );

  const transcribeAudioBlob = useCallback(
    async (blob: Blob, filename: string, durationSec: number) => {
      setIsTranscribing(true);
      setErrorMessage(null);
      try {
        const formData = new FormData();
        formData.append("file", blob, filename);
        formData.append("durationSec", String(durationSec));
        const res = await apiClient.postMultipart<AiTranscribeResponse>(
          "/api/v1/ai/transcribe",
          formData,
        );
        setComposerText((prev) => (prev.trim() ? `${prev.trim()} ${res.text}` : res.text));
        void refreshEntitlements();
      } catch (err) {
        setErrorMessage(
          err instanceof ApiClientError ? err.message : "Falha ao transcrever o áudio clínico.",
        );
      } finally {
        setIsTranscribing(false);
      }
    },
    [refreshEntitlements],
  );

  const toggleRecording = useCallback(async () => {
    if (isRecording && recorderRef.current) {
      stopRecordingTimer();
      setIsRecording(false);
      try {
        const audio = await recorderRef.current.stop();
        await transcribeAudioBlob(audio.blob, audio.filename, audio.durationSec);
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : "Erro ao finalizar gravação.");
      }
      return;
    }

    setErrorMessage(null);
    const recorder = createClinicalAudioRecorder({
      onAutoStop: (audio) => {
        stopRecordingTimer();
        setIsRecording(false);
        void transcribeAudioBlob(audio.blob, audio.filename, audio.durationSec);
      },
      onError: (err) => {
        stopRecordingTimer();
        setIsRecording(false);
        setErrorMessage(err.message);
      },
    });
    recorderRef.current = recorder;

    try {
      await recorder.start();
      setIsRecording(true);
      setRecordingSec(0);
      recordingTickRef.current = setInterval(() => {
        setRecordingSec((s) => Math.min(AI_LIMITS.MAX_AUDIO_SECONDS, s + 1));
      }, 1000);
    } catch (err) {
      stopRecordingTimer();
      setIsRecording(false);
      setErrorMessage(err instanceof Error ? err.message : "Permissão de microfone negada.");
    }
  }, [isRecording, stopRecordingTimer, transcribeAudioBlob]);

  const cancelRecording = useCallback(() => {
    recorderRef.current?.cancel();
    stopRecordingTimer();
    setIsRecording(false);
  }, [stopRecordingTimer]);

  return {
    state,
    actions,
    sessions,
    activeSession,
    composerText,
    setComposerText,
    enableGrounding,
    setEnableGrounding,
    reasoningMode,
    setReasoningMode,
    piiRedactionEnabled,
    setPiiRedactionEnabled,
    isStreaming,
    streamStatus,
    groundingWarning,
    streamingText,
    streamingCards,
    streamingCitations,
    isImportingDoc,
    isTranscribing,
    isRecording,
    recordingSec,
    entitlements,
    errorMessage,
    setErrorMessage,
    canRetryLastMessage: lastFailedPrompt !== null,
    isOnline,
    selectSession,
    deleteSession,
    startNewSession,
    handleClearAllSessions,
    abortActiveStream,
    sendMessage,
    retryLastMessage,
    importDocument,
    toggleRecording,
    cancelRecording,
  };
}
