import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AI_LIMITS } from "../../shared/contracts/ai";
import { AI_ABORT_STREAMS_EVENT } from "../services/lgpdConsentService";
import {
  createClinicalAudioRecorder,
  normalizeAudioMimeType,
  normalizeRecordedAudioBlob,
  selectSupportedAudioMimeType,
} from "../utils/ai/audioRecorder";

function installMockWindow() {
  const listeners = new Map<string, Set<EventListener>>();
  const mockWindow = {
    addEventListener(type: string, fn: EventListener) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)?.add(fn);
    },
    removeEventListener(type: string, fn: EventListener) {
      listeners.get(type)?.delete(fn);
    },
    dispatchEvent(ev: Event) {
      for (const fn of listeners.get(ev.type) ?? []) {
        fn(ev);
      }
      return true;
    },
  };
  Object.defineProperty(globalThis, "window", {
    value: mockWindow,
    configurable: true,
    writable: true,
  });
  return mockWindow;
}

describe("Etapa 3 — audioRecorder clínico (MIME Safari, limite 10 MB, 120s & LGPD)", () => {
  const originalWindow = globalThis.window;

  beforeEach(() => {
    vi.useFakeTimers();
    installMockWindow();
  });

  afterEach(() => {
    vi.useRealTimers();
    Object.defineProperty(globalThis, "window", {
      value: originalWindow,
      configurable: true,
      writable: true,
    });
  });

  it("seleciona MIME em ordem Opus/WebM/OGG/Safari e normaliza audio/mp4 para audio/m4a", () => {
    expect(
      selectSupportedAudioMimeType((m) => m === "audio/webm;codecs=opus" || m === "audio/mp4"),
    ).toBe("audio/webm;codecs=opus");
    expect(selectSupportedAudioMimeType((m) => m === "audio/mp4")).toBe("audio/mp4");
    expect(normalizeAudioMimeType("audio/mp4;codecs=mp4a.40.2")).toBe("audio/m4a");
    expect(normalizeAudioMimeType("audio/x-m4a")).toBe("audio/m4a");

    const normalized = normalizeRecordedAudioBlob(
      new Blob([new Uint8Array(64)], { type: "audio/mp4" }),
    );
    expect(normalized.mimeType).toBe("audio/m4a");
    expect(normalized.filename).toBe("dictation.m4a");

    expect(() => normalizeRecordedAudioBlob(new Blob([], { type: "audio/webm" }))).toThrow(/vazia/);
    const big = new Blob([new Uint8Array(AI_LIMITS.MAX_AUDIO_BYTES + 1)], { type: "audio/webm" });
    expect(() => normalizeRecordedAudioBlob(big)).toThrow(/10 MB/);
  });

  it("executa auto-stop aos 120s, libera microfone ao parar e cancela imediatamente no evento LGPD", async () => {
    const trackStop = vi.fn();
    const fakeStream = {
      getTracks: () => [{ stop: trackStop }],
    } as unknown as MediaStream;

    let currentRec: {
      state: string;
      mimeType: string;
      ondataavailable: ((ev: { data: Blob }) => void) | null;
      onstop: (() => void) | null;
      onerror: ((ev: unknown) => void) | null;
      start: () => void;
      stop: () => void;
    } | null = null;

    const onAutoStop = vi.fn();
    let clock = 10_000;

    const recorder = createClinicalAudioRecorder({
      getUserMedia: async () => fakeStream,
      isTypeSupported: (m) => m === "audio/mp4",
      now: () => clock,
      onAutoStop,
      createMediaRecorder: (_stream, opts) => {
        currentRec = {
          state: "inactive",
          mimeType: opts?.mimeType ?? "audio/mp4",
          ondataavailable: null,
          onstop: null,
          onerror: null,
          start() {
            this.state = "recording";
            this.ondataavailable?.({
              data: new Blob([new Uint8Array(128)], { type: this.mimeType }),
            });
          },
          stop() {
            this.state = "inactive";
            this.onstop?.();
          },
        };
        return currentRec;
      },
    });

    await recorder.start();
    expect(recorder.isRecording()).toBe(true);

    clock = 10_000 + 120_000;
    await vi.advanceTimersByTimeAsync(AI_LIMITS.MAX_AUDIO_SECONDS * 1000);

    expect(recorder.isRecording()).toBe(false);
    expect(trackStop).toHaveBeenCalledTimes(1);
    expect(onAutoStop).toHaveBeenCalledWith(
      expect.objectContaining({
        mimeType: "audio/m4a",
        filename: "dictation.m4a",
        durationSec: 120,
      }),
    );

    // Segundo ciclo: aborto LGPD durante gravação deve descartar áudio e parar track imediatamente
    await recorder.start();
    expect(recorder.isRecording()).toBe(true);
    window.dispatchEvent(new Event(AI_ABORT_STREAMS_EVENT));
    expect(recorder.isRecording()).toBe(false);
    expect(trackStop).toHaveBeenCalledTimes(2);
    recorder.dispose();
  });

  it("evita corrida stop() + cancel() (pendingStopPromise rejeita sem travar) e libera track se rec.start falhar", async () => {
    const trackStop = vi.fn();
    const fakeStream = {
      getTracks: () => [{ stop: trackStop }],
    } as unknown as MediaStream;

    const deferredOnStopQueue: Array<() => void> = [];
    const raceRecorder = createClinicalAudioRecorder({
      getUserMedia: async () => fakeStream,
      isTypeSupported: (m) => m === "audio/webm",
      createMediaRecorder: () => ({
        state: "recording",
        mimeType: "audio/webm",
        ondataavailable: null,
        onstop: null,
        onerror: null,
        start() {
          this.state = "recording";
        },
        stop() {
          this.state = "inactive";
          if (this.onstop) {
            deferredOnStopQueue.push(this.onstop);
          }
        },
      }),
    });

    await raceRecorder.start();
    const stopPromise = raceRecorder.stop();
    // Cancela antes de o evento assíncrono onstop disparar -> track fecha imediatamente
    raceRecorder.cancel();
    expect(trackStop).toHaveBeenCalledTimes(1);
    deferredOnStopQueue.shift()?.();
    await expect(stopPromise).rejects.toThrow(/cancelada/);
    raceRecorder.dispose();

    // Falha em rec.start() deve fechar track imediatamente
    const failTrackStop = vi.fn();
    const failingRecorder = createClinicalAudioRecorder({
      getUserMedia: async () =>
        ({ getTracks: () => [{ stop: failTrackStop }] }) as unknown as MediaStream,
      createMediaRecorder: () => ({
        state: "inactive",
        ondataavailable: null,
        onstop: null,
        onerror: null,
        start() {
          throw new Error("AudioHardwareFailure");
        },
        stop() {},
      }),
    });

    await expect(failingRecorder.start()).rejects.toThrow("AudioHardwareFailure");
    expect(failTrackStop).toHaveBeenCalledTimes(1);
    failingRecorder.dispose();
  });
});
