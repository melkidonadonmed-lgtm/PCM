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
} from "../../shared/contracts/ai";
import {
  useClinicalSessionActions,
  useClinicalSessionState,
} from "../contexts/ClinicalSessionContext";
import { useOptionalPatientsWorkspace } from "../contexts/PatientsWorkspaceContext";
import { ApiClientError, apiClient } from "../services/api/apiClient";
import type { LocalAiSessionRecord } from "../services/db";
import { AI_ABORT_STREAMS_EVENT } from "../services/lgpdConsentService";
import type { AiCardOriginToken } from "../utils/ai/a2uiCardOrigin";
import {
  type AiGroundingWarningState,
  type AiStreamStatusState,
  createEmptyAiSession,
  resolveRefreshedActiveSession,
  type UiChatTurn,
  type UseClinicalAiAssistantOptions,
} from "../utils/ai/aiAssistantHookHelpers";
import {
  clearLocalAiSessions,
  deleteLocalAiSession,
  getLocalAiSession,
  listLocalAiSessions,
  saveLocalAiSession,
  sliceHistoryForApi,
} from "../utils/ai/aiSessionStorage";
import {
  buildAnonymousClinicalContext,
  redactTextWithClinicalContext,
} from "../utils/ai/clinicalContextBuilder";
import { createPiiRedactionSession } from "../utils/ai/piiRedactor";
import { useAiAudioDictation } from "../utils/ai/useAiAudioDictation";
import { PATIENT_CONTEXT_SWITCH_EVENT } from "./patientEncounterEventBus";

export type {
  AiGroundingWarningState,
  AiStreamStatusState,
  UiChatTurn,
  UseClinicalAiAssistantOptions,
};

export function useClinicalAiAssistant(isOpen: boolean, options?: UseClinicalAiAssistantOptions) {
  const state = useClinicalSessionState();
  const actions = useClinicalSessionActions();
  const patientsWs = useOptionalPatientsWorkspace();
  const surface: AiChatSurface = options?.surface ?? "nuwa_global";
  const activeBedOverride = options?.activeBedOverride;
  const effectiveBedId =
    activeBedOverride?.id ??
    (state.activeTab === "hospital" ? state.activeHospitalBed?.id : undefined);
  const currentOriginToken: AiCardOriginToken = {
    encounterId: patientsWs?.activeEncounterId ?? null,
    revision: patientsWs?.encounterRevision ?? 0,
    patientId: state.patient.id || "",
    ...(effectiveBedId ? { bedId: effectiveBedId } : {}),
  };
  const currentOriginRef = useRef<AiCardOriginToken>(currentOriginToken);
  currentOriginRef.current = currentOriginToken;

  const [sessions, setSessions] = useState<LocalAiSessionRecord[]>([]);
  const [activeSession, setActiveSession] = useState<LocalAiSessionRecord>(() =>
    createEmptyAiSession(),
  );
  const activeSessionRef = useRef(activeSession);
  activeSessionRef.current = activeSession;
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
  const [entitlements, setEntitlements] = useState<AiEntitlementsResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine !== false : true,
  );

  const piiSessionRef = useRef<ReturnType<typeof createPiiRedactionSession> | null>(null);
  const streamAbortRef = useRef<AbortController | null>(null);
  const auxAbortControllersRef = useRef<Set<AbortController>>(new Set());
  const [streamingOriginToken, setStreamingOriginToken] = useState<AiCardOriginToken | undefined>(
    undefined,
  );

  const refreshEntitlements = useCallback(async () => {
    if (!isOnline || !state.cloudUser) return;
    try {
      const next = await apiClient.getEntitlements();
      setEntitlements(next);
    } catch {
      // Silencioso se não autenticado ou rede instável
    }
  }, [isOnline, state.cloudUser]);

  const {
    isTranscribing,
    isRecording,
    recordingSec,
    toggleRecording,
    cancelRecording,
    resetAudioOnAbort,
    disposeAudio,
  } = useAiAudioDictation({
    auxAbortControllersRef,
    setComposerText,
    setErrorMessage,
    refreshEntitlements,
  });

  const abortAllAuxRequests = useCallback(() => {
    for (const ctrl of auxAbortControllersRef.current) ctrl.abort();
    auxAbortControllersRef.current.clear();
    setIsImportingDoc(false);
    resetAudioOnAbort();
  }, [resetAudioOnAbort]);

  if (!piiSessionRef.current) {
    piiSessionRef.current = createPiiRedactionSession();
  }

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
      abortAllAuxRequests();
      resetStreamFeedback();
      setSessions([]);
      setActiveSession(createEmptyAiSession());
      setComposerText("");
      piiSessionRef.current?.dispose();
      piiSessionRef.current = createPiiRedactionSession();
    };
    const onPatientSwitch = () => {
      streamAbortRef.current?.abort();
      abortAllAuxRequests();
      resetStreamFeedback();
      setComposerText("");
      setActiveSession(createEmptyAiSession());
      piiSessionRef.current?.dispose();
      piiSessionRef.current = createPiiRedactionSession();
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener(AI_ABORT_STREAMS_EVENT, onLgpdAbort);
    window.addEventListener(PATIENT_CONTEXT_SWITCH_EVENT, onPatientSwitch);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener(AI_ABORT_STREAMS_EVENT, onLgpdAbort);
      window.removeEventListener(PATIENT_CONTEXT_SWITCH_EVENT, onPatientSwitch);
      streamAbortRef.current?.abort();
      abortAllAuxRequests();
      disposeAudio();
      piiSessionRef.current?.dispose();
    };
  }, [abortAllAuxRequests, disposeAudio, resetStreamFeedback]);

  const refreshSessions = useCallback(async () => {
    const all = await listLocalAiSessions();
    setSessions(all);
    if (all.length > 0) {
      setActiveSession((prev) => resolveRefreshedActiveSession(all, prev));
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    void refreshSessions();
  }, [isOpen, refreshSessions]);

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
        setActiveSession(remaining[0] ?? createEmptyAiSession());
      }
    },
    [activeSession.id, resetStreamFeedback],
  );

  const startNewSession = useCallback(() => {
    streamAbortRef.current?.abort();
    resetStreamFeedback();
    setActiveSession(createEmptyAiSession());
  }, [resetStreamFeedback]);

  const handleClearAllSessions = useCallback(async () => {
    streamAbortRef.current?.abort();
    await clearLocalAiSessions();
    setSessions([]);
    setActiveSession(createEmptyAiSession());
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
      const isHospitalContext = Boolean(
        effectiveBed && (surface === "hospital_bed" || state.activeTab === "hospital"),
      );
      const redactionCtx = {
        enabled: piiRedactionEnabled,
        patient: isHospitalContext ? null : state.patient,
        bed: effectiveBed,
      };
      const redactedPrompt = redactTextWithClinicalContext(rawPrompt, pii, redactionCtx);
      const slicedHistory = sliceHistoryForApi(historySourceTurns).map((turn) => ({
        ...turn,
        text: redactTextWithClinicalContext(turn.text, pii, redactionCtx),
      }));
      const clinicalContext = buildAnonymousClinicalContext({
        activeTab: state.activeTab,
        surface,
        documentsSubTab: state.documentsSubTab,
        patient: state.patient,
        prescriptionItems: isHospitalContext ? [] : state.prescriptionItems,
        selectedExams: isHospitalContext ? [] : state.selectedExams,
        examIndication: isHospitalContext ? "" : state.examIndication,
        certificate: isHospitalContext ? null : state.certificate,
        referral: isHospitalContext ? null : state.referral,
        activeHospitalBed: effectiveBed,
        editorSnapshot: isHospitalContext ? null : actions.getActiveEditorSnapshot(),
        piiSession: pii,
      });

      const originSnapshot: AiCardOriginToken = { ...currentOriginRef.current };
      const abortController = new AbortController();
      streamAbortRef.current = abortController;
      setStreamingOriginToken(originSnapshot);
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
            if (abortController.signal.aborted) return;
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
          if (abortController.signal.aborted) return;
          setLastFailedPrompt(null);
          const modelTurn: UiChatTurn & { originToken?: AiCardOriginToken } = {
            role: "model",
            text: finalText || "Proposta clínica estruturada pronta para conferência abaixo.",
            createdAtIso: new Date().toISOString(),
            originToken: originSnapshot,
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
        if (streamAbortRef.current === abortController) {
          setIsStreaming(false);
          setStreamStatus(null);
          setStreamingText("");
          setStreamingCards([]);
          setStreamingCitations([]);
          streamAbortRef.current = null;
        }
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
      const originSnapshot: AiCardOriginToken = { ...currentOriginRef.current };
      const targetSessionId = activeSessionRef.current.id;
      const ctrl = new AbortController();
      auxAbortControllersRef.current.add(ctrl);
      setErrorMessage(null);
      setIsImportingDoc(true);
      try {
        const formData = new FormData();
        formData.append("file", file);
        const res = await apiClient.postMultipart<AiImportDocumentResponse>(
          "/api/v1/ai/import-document",
          formData,
          ctrl.signal,
        );
        if (ctrl.signal.aborted) return;

        const currentSession = activeSessionRef.current;
        if (currentSession.id !== targetSessionId) return;

        const userTurn: AiChatTurnStep = {
          role: "user",
          text: `Documento enviado para extração clínica: ${file.name}`,
          createdAtIso: new Date().toISOString(),
        };
        const modelTurn: AiChatTurnStep & { originToken?: AiCardOriginToken } = {
          role: "model",
          text: "Extração concluída com excertos literais verificáveis. Confira os valores antes de aplicar.",
          createdAtIso: new Date().toISOString(),
          originToken: originSnapshot,
          cards: [res.card],
        };
        const updated: LocalAiSessionRecord = {
          ...currentSession,
          title:
            currentSession.turns.length === 0
              ? `Importação: ${res.card.sourceLabel.slice(0, 32)}`
              : currentSession.title,
          turns: [...currentSession.turns, userTurn, modelTurn],
          updatedAt: Date.now(),
        };
        setActiveSession(updated);
        await saveLocalAiSession(updated);
        await refreshSessions();
        void refreshEntitlements();
      } catch (err) {
        if (!ctrl.signal.aborted) {
          setErrorMessage(
            err instanceof ApiClientError ? err.message : "Falha ao importar o documento clínico.",
          );
        }
      } finally {
        auxAbortControllersRef.current.delete(ctrl);
        if (!ctrl.signal.aborted) setIsImportingDoc(false);
      }
    },
    [refreshEntitlements, refreshSessions],
  );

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
    streamingOriginToken,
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
