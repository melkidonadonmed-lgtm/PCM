import type React from "react";
import { useCallback, useRef, useState } from "react";
import { AI_LIMITS, type AiTranscribeResponse } from "../../../shared/contracts/ai";
import { ApiClientError, apiClient } from "../../services/api/apiClient";
import { createClinicalAudioRecorder } from "./audioRecorder";

export interface UseAiAudioDictationParams {
  auxAbortControllersRef: React.MutableRefObject<Set<AbortController>>;
  setComposerText: React.Dispatch<React.SetStateAction<string>>;
  setErrorMessage: React.Dispatch<React.SetStateAction<string | null>>;
  refreshEntitlements: () => Promise<void>;
}

export function useAiAudioDictation({
  auxAbortControllersRef,
  setComposerText,
  setErrorMessage,
  refreshEntitlements,
}: UseAiAudioDictationParams) {
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);

  const recorderRef = useRef<ReturnType<typeof createClinicalAudioRecorder> | null>(null);
  const recordingTickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isStartingRef = useRef(false);
  const startSeqRef = useRef(0);

  const stopRecordingTimer = useCallback(() => {
    if (recordingTickRef.current !== null) {
      clearInterval(recordingTickRef.current);
      recordingTickRef.current = null;
    }
    setRecordingSec(0);
  }, []);

  const transcribeAudioBlob = useCallback(
    async (blob: Blob, filename: string, durationSec: number) => {
      const ctrl = new AbortController();
      auxAbortControllersRef.current.add(ctrl);
      setIsTranscribing(true);
      setErrorMessage(null);
      try {
        const formData = new FormData();
        formData.append("file", blob, filename);
        formData.append("durationSec", String(durationSec));
        const res = await apiClient.postMultipart<AiTranscribeResponse>(
          "/api/v1/ai/transcribe",
          formData,
          ctrl.signal,
        );
        if (ctrl.signal.aborted) return;
        setComposerText((prev) => (prev.trim() ? `${prev.trim()} ${res.text}` : res.text));
        void refreshEntitlements();
      } catch (err) {
        if (!ctrl.signal.aborted) {
          setErrorMessage(
            err instanceof ApiClientError ? err.message : "Falha ao transcrever o áudio clínico.",
          );
        }
      } finally {
        auxAbortControllersRef.current.delete(ctrl);
        if (!ctrl.signal.aborted) setIsTranscribing(false);
      }
    },
    [auxAbortControllersRef, refreshEntitlements, setComposerText, setErrorMessage],
  );

  const toggleRecording = useCallback(async () => {
    if (isStartingRef.current) return;

    if (isRecording && recorderRef.current) {
      const activeRecorder = recorderRef.current;
      recorderRef.current = null;
      stopRecordingTimer();
      setIsRecording(false);
      try {
        const audio = await activeRecorder.stop();
        await transcribeAudioBlob(audio.blob, audio.filename, audio.durationSec);
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : "Erro ao finalizar gravação.");
      }
      return;
    }

    isStartingRef.current = true;
    setErrorMessage(null);
    recorderRef.current?.cancel();
    recorderRef.current = null;

    const recorder = createClinicalAudioRecorder({
      onAutoStop: (audio) => {
        if (recorderRef.current === recorder) recorderRef.current = null;
        stopRecordingTimer();
        setIsRecording(false);
        void transcribeAudioBlob(audio.blob, audio.filename, audio.durationSec);
      },
      onError: (err) => {
        if (recorderRef.current === recorder) recorderRef.current = null;
        stopRecordingTimer();
        setIsRecording(false);
        setErrorMessage(err.message);
      },
    });
    recorderRef.current = recorder;

    const startSeq = ++startSeqRef.current;
    try {
      await recorder.start();
      if (recorderRef.current !== recorder || startSeqRef.current !== startSeq) {
        recorder.cancel();
        return;
      }
      setIsRecording(true);
      setRecordingSec(0);
      recordingTickRef.current = setInterval(() => {
        setRecordingSec((s) => Math.min(AI_LIMITS.MAX_AUDIO_SECONDS, s + 1));
      }, 1000);
    } catch (err) {
      recorder.cancel();
      if (startSeqRef.current !== startSeq) return;
      if (recorderRef.current === recorder) recorderRef.current = null;
      stopRecordingTimer();
      setIsRecording(false);
      setErrorMessage(err instanceof Error ? err.message : "Permissão de microfone negada.");
    } finally {
      if (startSeqRef.current === startSeq) {
        isStartingRef.current = false;
      }
    }
  }, [isRecording, setErrorMessage, stopRecordingTimer, transcribeAudioBlob]);

  const cancelRecording = useCallback(() => {
    startSeqRef.current += 1;
    isStartingRef.current = false;
    recorderRef.current?.cancel();
    recorderRef.current = null;
    stopRecordingTimer();
    setIsRecording(false);
  }, [stopRecordingTimer]);

  const resetAudioOnAbort = useCallback(() => {
    startSeqRef.current += 1;
    isStartingRef.current = false;
    recorderRef.current?.cancel();
    recorderRef.current = null;
    stopRecordingTimer();
    setIsRecording(false);
    setIsTranscribing(false);
  }, [stopRecordingTimer]);

  const disposeAudio = useCallback(() => {
    startSeqRef.current += 1;
    isStartingRef.current = false;
    recorderRef.current?.dispose();
    recorderRef.current = null;
    stopRecordingTimer();
  }, [stopRecordingTimer]);

  return {
    isTranscribing,
    isRecording,
    recordingSec,
    toggleRecording,
    cancelRecording,
    resetAudioOnAbort,
    disposeAudio,
  };
}
