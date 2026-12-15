import { AI_LIMITS } from "../../../shared/contracts/ai";
import { AI_ABORT_STREAMS_EVENT } from "../../services/lgpdConsentService";

const AUDIO_MIME_CANDIDATES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/ogg;codecs=opus",
  "audio/mp4",
] as const;

export interface NormalizedRecordedAudio {
  blob: Blob;
  mimeType: string;
  filename: string;
  sizeBytes: number;
}

export interface RecordedClinicalAudio extends NormalizedRecordedAudio {
  durationSec: number;
}

export interface RecorderLike {
  state: string;
  mimeType?: string;
  ondataavailable: ((ev: { data: Blob }) => void) | null;
  onstop: (() => void) | null;
  onerror: ((ev: unknown) => void) | null;
  start(timeslice?: number): void;
  stop(): void;
}

export interface ClinicalAudioRecorderDeps {
  getUserMedia?: (constraints: MediaStreamConstraints) => Promise<MediaStream>;
  createMediaRecorder?: (stream: MediaStream, options?: MediaRecorderOptions) => RecorderLike;
  isTypeSupported?: (mimeType: string) => boolean;
  maxDurationMs?: number;
  now?: () => number;
  onAutoStop?: (audio: RecordedClinicalAudio) => void;
  onError?: (error: Error) => void;
}

/**
 * Seleciona o melhor MIME de gravação suportado pelo navegador atual,
 * garantindo fallback explícito para `audio/mp4` no Safari/iOS.
 */
export function selectSupportedAudioMimeType(
  isTypeSupported?: (mimeType: string) => boolean,
): string {
  const check =
    isTypeSupported ??
    (typeof MediaRecorder !== "undefined" && typeof MediaRecorder.isTypeSupported === "function"
      ? (mime: string) => MediaRecorder.isTypeSupported(mime)
      : () => false);

  for (const candidate of AUDIO_MIME_CANDIDATES) {
    if (check(candidate)) {
      return candidate;
    }
  }
  return "";
}

/**
 * Normaliza MIME de áudio (ex.: `audio/mp4` Safari -> `audio/m4a`, remove `;codecs=...`)
 * para compatibilidade estrita com o backend e `@google/genai`.
 */
export function normalizeAudioMimeType(rawMime?: string): string {
  const base = (rawMime ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
  if (base === "audio/mp4" || base === "audio/x-m4a") {
    return "audio/m4a";
  }
  return base || "audio/webm";
}

function filenameForAudioMime(mimeType: string): string {
  if (mimeType === "audio/m4a") return "dictation.m4a";
  if (mimeType === "audio/ogg") return "dictation.ogg";
  if (mimeType === "audio/wav") return "dictation.wav";
  if (mimeType === "audio/mpeg" || mimeType === "audio/mp3") return "dictation.mp3";
  return "dictation.webm";
}

/**
 * Normaliza Blob de áudio gravado em memória e valida tamanho máximo (10 MB).
 */
export function normalizeRecordedAudioBlob(blob: Blob): NormalizedRecordedAudio {
  if (blob.size <= 0) {
    throw new Error("A gravação de áudio está vazia.");
  }
  if (blob.size > AI_LIMITS.MAX_AUDIO_BYTES) {
    throw new Error("O áudio gravado excede o limite de 10 MB.");
  }
  const mimeType = normalizeAudioMimeType(blob.type);
  const normalizedBlob = blob.type === mimeType ? blob : blob.slice(0, blob.size, mimeType);
  return {
    blob: normalizedBlob,
    mimeType,
    filename: filenameForAudioMime(mimeType),
    sizeBytes: normalizedBlob.size,
  };
}

function stopStreamTracks(stream: MediaStream | null): void {
  if (!stream || typeof stream.getTracks !== "function") return;
  for (const track of stream.getTracks()) {
    try {
      track.stop();
    } catch {
      // Ignora track já encerrada
    }
  }
}

/**
 * Gravador clínico efêmero em RAM (zero persistência em storage/IndexedDB),
 * com auto-stop aos 120s e liberação imediata do microfone em cancel/abort LGPD.
 */
export function createClinicalAudioRecorder(deps: ClinicalAudioRecorderDeps = {}) {
  const maxDurationMs = deps.maxDurationMs ?? AI_LIMITS.MAX_AUDIO_SECONDS * 1000;
  const now = deps.now ?? (() => Date.now());

  let activeStream: MediaStream | null = null;
  let recorder: RecorderLike | null = null;
  let chunks: Blob[] = [];
  let startedAtMs = 0;
  let selectedMime = "";
  let stopTimer: ReturnType<typeof setTimeout> | null = null;
  let disposed = false;
  let cancelled = false;
  let pendingStopPromise: Promise<RecordedClinicalAudio> | null = null;

  const clearStopTimer = () => {
    if (stopTimer !== null) {
      clearTimeout(stopTimer);
      stopTimer = null;
    }
  };

  const cleanupResources = () => {
    clearStopTimer();
    stopStreamTracks(activeStream);
    activeStream = null;
    recorder = null;
    chunks = [];
  };

  const stop = (): Promise<RecordedClinicalAudio> => {
    if (pendingStopPromise) return pendingStopPromise;
    if (!recorder || recorder.state === "inactive") {
      cleanupResources();
      return Promise.reject(new Error("Nenhuma gravação de áudio ativa."));
    }

    clearStopTimer();
    const currentRecorder = recorder;
    let settled = false;
    const stopPromise = new Promise<RecordedClinicalAudio>((resolve, reject) => {
      currentRecorder.onstop = () => {
        settled = true;
        const elapsedSec = Math.max(0.1, Math.round(((now() - startedAtMs) / 1000) * 10) / 10);
        const captured = chunks;
        const mimeForBlob = selectedMime || currentRecorder.mimeType || "audio/webm";
        cleanupResources();
        pendingStopPromise = null;

        if (cancelled || disposed) {
          reject(new Error("Gravação de áudio cancelada."));
          return;
        }

        try {
          const rawBlob = new Blob(captured, { type: mimeForBlob });
          const normalized = normalizeRecordedAudioBlob(rawBlob);
          resolve({
            ...normalized,
            durationSec: Math.min(AI_LIMITS.MAX_AUDIO_SECONDS, elapsedSec),
          });
        } catch (err) {
          reject(err instanceof Error ? err : new Error("Falha ao finalizar áudio."));
        }
      };

      try {
        currentRecorder.stop();
      } catch (err) {
        settled = true;
        cleanupResources();
        pendingStopPromise = null;
        reject(err instanceof Error ? err : new Error("Falha ao interromper gravação."));
      }
    });

    if (!settled) {
      pendingStopPromise = stopPromise;
    }
    return stopPromise;
  };

  const cancel = () => {
    cancelled = true;
    clearStopTimer();
    stopStreamTracks(activeStream);
    activeStream = null;
    if (pendingStopPromise) {
      return;
    }
    const currentRecorder = recorder;
    if (currentRecorder && currentRecorder.state !== "inactive") {
      currentRecorder.onstop = () => {
        cleanupResources();
      };
      try {
        currentRecorder.stop();
      } catch {
        cleanupResources();
      }
      return;
    }
    cleanupResources();
  };

  const onLgpdAbort = () => {
    cancel();
  };

  if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
    window.addEventListener(AI_ABORT_STREAMS_EVENT, onLgpdAbort);
  }

  return {
    isRecording(): boolean {
      return Boolean(!cancelled && !disposed && recorder && recorder.state === "recording");
    },

    async start(): Promise<void> {
      if (disposed) {
        throw new Error("Gravador clínico já foi descartado.");
      }
      if (recorder && recorder.state === "recording") {
        throw new Error("Já existe uma gravação de áudio em andamento.");
      }

      const getUserMediaFn =
        deps.getUserMedia ??
        ((constraints: MediaStreamConstraints) => {
          if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
            return Promise.reject(new Error("Microfone indisponível neste dispositivo."));
          }
          return navigator.mediaDevices.getUserMedia(constraints);
        });

      const createRecorderFn =
        deps.createMediaRecorder ??
        ((stream: MediaStream, opts?: MediaRecorderOptions) => {
          if (typeof MediaRecorder === "undefined") {
            throw new Error("API MediaRecorder não suportada neste navegador.");
          }
          return new MediaRecorder(stream, opts) as unknown as RecorderLike;
        });

      cancelled = false;
      chunks = [];
      const stream = await getUserMediaFn({ audio: true });
      if (disposed || cancelled) {
        stopStreamTracks(stream);
        throw new Error("Gravação de áudio cancelada.");
      }

      try {
        activeStream = stream;
        selectedMime = selectSupportedAudioMimeType(deps.isTypeSupported);
        const rec = createRecorderFn(stream, selectedMime ? { mimeType: selectedMime } : undefined);
        recorder = rec;
        startedAtMs = now();

        rec.ondataavailable = (ev) => {
          if (!cancelled && !disposed && ev.data && ev.data.size > 0) {
            chunks.push(ev.data);
          }
        };

        rec.onerror = () => {
          cleanupResources();
          deps.onError?.(new Error("Erro durante a captura de áudio do microfone."));
        };

        clearStopTimer();
        stopTimer = setTimeout(() => {
          void stop()
            .then((audio) => {
              deps.onAutoStop?.(audio);
            })
            .catch((err) => {
              if (!cancelled && !disposed) {
                deps.onError?.(
                  err instanceof Error ? err : new Error("Erro no auto-stop do áudio."),
                );
              }
            });
        }, maxDurationMs);

        rec.start(1000);
      } catch (err) {
        cleanupResources();
        throw err;
      }
    },

    stop,
    cancel,

    dispose(): void {
      disposed = true;
      cancel();
      if (typeof window !== "undefined" && typeof window.removeEventListener === "function") {
        window.removeEventListener(AI_ABORT_STREAMS_EVENT, onLgpdAbort);
      }
    },
  };
}
