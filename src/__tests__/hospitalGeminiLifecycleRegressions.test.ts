import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import type { AiChatStreamRequest, AiSseEvent } from "../../shared/contracts/ai";
import type { HospitalBedPatientRecord } from "../core/domain/clinicalEntities";
import { DEFAULT_PATIENT } from "../hooks/usePrescriptionSession";
import type { DoctorUserProfile } from "../services/cloud/cloudAuthService";
import { DEFAULT_LGPD_CONSENT } from "../services/lgpdConsentService";
import type { RecordedClinicalAudio } from "../utils/ai/audioRecorder";
import {
  createHospitalBedAiController,
  type HospitalBedSessionContext,
} from "../utils/hospital/hospitalBedAiController";
import { DEFAULT_HOSPITAL_BEDS_SEED } from "../utils/hospital/hospitalMultimodalIngestor";

const MOCK_USER: DoctorUserProfile = {
  uid: "doc-hospital-reg",
  email: "plantonista@prescmed.br",
  displayName: "Dr. Plantonista",
  photoURL: null,
};

const ONLINE_CTX: HospitalBedSessionContext = {
  isOnline: true,
  cloudUser: MOCK_USER,
  lgpdConsent: { ...DEFAULT_LGPD_CONSENT, aiCloudProcessing: true },
  patient: DEFAULT_PATIENT,
  prescriptionItems: [],
  selectedExams: [],
};

const BED_A: HospitalBedPatientRecord = {
  ...DEFAULT_HOSPITAL_BEDS_SEED[0],
  id: "bed-a-reg",
  chatMessages: [],
};

const BED_B: HospitalBedPatientRecord = {
  ...DEFAULT_HOSPITAL_BEDS_SEED[1],
  id: "bed-b-reg",
  chatMessages: [],
};

function makeFakeRecorder(opts?: { startImpl?: () => Promise<void> }) {
  const startSpy = vi.fn(opts?.startImpl ?? (async () => {}));
  const stopSpy = vi.fn(
    async (): Promise<RecordedClinicalAudio> => ({
      blob: new Blob(["audio-bytes"], { type: "audio/webm" }),
      mimeType: "audio/webm",
      filename: "dictation.webm",
      sizeBytes: 11,
      durationSec: 4.2,
    }),
  );
  const cancelSpy = vi.fn();
  const disposeSpy = vi.fn();
  let recording = false;

  const createRecorder = vi.fn(() => ({
    isRecording: () => recording,
    start: async () => {
      recording = true;
      await startSpy();
    },
    stop: async () => {
      recording = false;
      return stopSpy();
    },
    cancel: () => {
      recording = false;
      cancelSpy();
    },
    dispose: () => {
      recording = false;
      disposeSpy();
    },
  }));

  return { createRecorder, startSpy, stopSpy, cancelSpy, disposeSpy };
}

describe("Task 10 Fix Round 1 — Regressões de Ciclo de Vida (StrictMode) e Ditado Clínico", () => {
  it("1. React StrictMode (mount -> dispose -> mount): reativa chat offline, chat online e ditado sem vazar listeners", async () => {
    let bed = BED_A;
    let online = false;
    const streamChat = vi.fn(async (_p: AiChatStreamRequest, onEv: (ev: AiSseEvent) => void) => {
      onEv({ event: "text_delta", data: { text: "Resposta online pós-remount" } });
      onEv({ event: "done", data: { finishReason: "stop" } });
    });
    const rec = makeFakeRecorder();
    const postMultipart = vi.fn(async () => ({
      text: "Ditado ok pós-remount",
      durationSec: 2,
      languageCode: "pt-BR",
    }));

    const ctrl = createHospitalBedAiController({
      getActiveBed: () => bed,
      getSessionContext: () => ({ ...ONLINE_CTX, isOnline: online }),
      onUpdateBed: (updated) => {
        bed = updated;
      },
      runtimeDeps: { streamChat, postMultipart, createAudioRecorder: rec.createRecorder },
    });

    // Simula ciclo React 19 <StrictMode>: mount -> cleanup (dispose) -> remount
    const cleanup1 = ctrl.mount();
    cleanup1();
    const cleanup2 = ctrl.mount();

    await ctrl.sendMessage({
      prompt: "Resumo offline",
      channel: "bed_copilot",
      reasoningMode: "fast",
    });
    expect(bed.chatMessages.some((m) => m.isOfflineFallback)).toBe(true);

    online = true;
    await ctrl.sendMessage({
      prompt: "Conduta online",
      channel: "bed_copilot",
      reasoningMode: "fast",
    });
    expect(streamChat).toHaveBeenCalledTimes(1);
    expect(bed.chatMessages.some((m) => m.content.includes("pós-remount"))).toBe(true);

    await ctrl.toggleDictation();
    await ctrl.toggleDictation();
    expect(postMultipart).toHaveBeenCalledTimes(1);
    cleanup2();

    // Garante no painel que mount() é usado no useEffect e nunca há addEventListener no construtor
    const panelSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/hospital/HospitalBedChatAndSciencePanel.tsx"),
      "utf-8",
    );
    expect(panelSrc).toContain("useEffect(() => controller.mount(), [controller])");
  });

  it("2. Queda de rede/auth/LGPD mid-recording: botão Parar sempre libera microfone/timer sem chamar /transcribe", async () => {
    let netOnline = true;
    const rec = makeFakeRecorder();
    const postMultipart = vi.fn();
    const errors: string[] = [];
    const recStates: boolean[] = [];

    const ctrl = createHospitalBedAiController({
      getActiveBed: () => BED_A,
      getSessionContext: () => ({ ...ONLINE_CTX, isOnline: netOnline }),
      onUpdateBed: vi.fn(),
      onRecordingStateChange: (s) => recStates.push(s.isRecording),
      onError: (msg) => {
        if (msg) errors.push(msg);
      },
      runtimeDeps: {
        streamChat: vi.fn(),
        postMultipart,
        createAudioRecorder: rec.createRecorder,
      },
    });

    await ctrl.toggleDictation();
    expect(recStates[recStates.length - 1]).toBe(true);

    // Perde conexão durante a gravação e médico clica Parar
    netOnline = false;
    await ctrl.toggleDictation();

    expect(rec.stopSpy).toHaveBeenCalledTimes(1);
    expect(rec.disposeSpy).toHaveBeenCalledTimes(1);
    expect(recStates[recStates.length - 1]).toBe(false);
    expect(postMultipart).not.toHaveBeenCalled();
    expect(errors[0]).toMatch(/offline|conexão|ditado/i);
    ctrl.dispose();
  });

  it("3. Corrida de duplo clique e troca A->B->A durante start(): bloqueia 2º gravador e descarta o 1º obsoleto", async () => {
    let releaseStart!: () => void;
    const rec = makeFakeRecorder({
      startImpl: () =>
        new Promise<void>((resolve) => {
          releaseStart = resolve;
        }),
    });
    const recStates: boolean[] = [];

    const ctrl = createHospitalBedAiController({
      getActiveBed: () => BED_A,
      getSessionContext: () => ONLINE_CTX,
      onUpdateBed: vi.fn(),
      onRecordingStateChange: (s) => recStates.push(s.isRecording),
      runtimeDeps: {
        streamChat: vi.fn(),
        postMultipart: vi.fn(),
        createAudioRecorder: rec.createRecorder,
      },
    });

    // Duplo clique concorrente enquanto recorder.start() ainda não resolveu
    const p1 = ctrl.toggleDictation();
    const p2 = ctrl.toggleDictation();
    await vi.waitFor(() => expect(rec.createRecorder).toHaveBeenCalledTimes(1));

    // Troca A -> B -> A enquanto getUserMedia/start() está pendente (mesmo bedId final, mas requestSeq mudou!)
    ctrl.handleBedChanged(BED_B.id);
    ctrl.handleBedChanged(BED_A.id);

    releaseStart();
    await Promise.all([p1, p2]);

    expect(rec.createRecorder).toHaveBeenCalledTimes(1);
    expect(rec.cancelSpy).toHaveBeenCalled();
    expect(rec.disposeSpy).toHaveBeenCalled();
    expect(recStates[recStates.length - 1]).toBe(false);
    ctrl.dispose();
  });

  it("4. Corrida cross-bed de ditado: falha tardia de start() no Leito A jamais descarta o gravador ativo nem zera isStartingRecording do Leito B", async () => {
    let activeBed = BED_A;
    let rejectBedAStart!: (err: Error) => void;
    let resolveBedBStart!: () => void;

    const disposeA = vi.fn();
    const cancelA = vi.fn();
    const disposeB = vi.fn();
    const stopB = vi.fn(
      async (): Promise<RecordedClinicalAudio> => ({
        blob: new Blob(["bed-b-audio"], { type: "audio/webm" }),
        mimeType: "audio/webm",
        filename: "bed-b.webm",
        sizeBytes: 11,
        durationSec: 3.1,
      }),
    );

    let callIndex = 0;
    const createAudioRecorder = vi.fn(() => {
      callIndex += 1;
      if (callIndex === 1) {
        return {
          isRecording: () => false,
          start: () =>
            new Promise<void>((_res, rej) => {
              rejectBedAStart = rej;
            }),
          stop: vi.fn(),
          cancel: cancelA,
          dispose: disposeA,
        };
      }
      return {
        isRecording: () => true,
        start: () =>
          new Promise<void>((res) => {
            resolveBedBStart = res;
          }),
        stop: stopB,
        cancel: vi.fn(),
        dispose: disposeB,
      };
    });

    const postMultipart = vi.fn(async () => ({
      text: "Evolução ditada no Leito B",
      durationSec: 3.1,
      languageCode: "pt-BR",
    }));
    const errors: string[] = [];
    const transcripts: string[] = [];
    const recStates: boolean[] = [];

    const ctrl = createHospitalBedAiController({
      getActiveBed: () => activeBed,
      getSessionContext: () => ONLINE_CTX,
      onUpdateBed: vi.fn(),
      onRecordingStateChange: (s) => recStates.push(s.isRecording),
      onTranscriptReady: (text) => transcripts.push(text),
      onError: (msg) => {
        if (msg) errors.push(msg);
      },
      runtimeDeps: { streamChat: vi.fn(), postMultipart, createAudioRecorder },
    });

    // Inicia ditado no Leito A (start() pendente)
    const pStartA = ctrl.toggleDictation();
    await vi.waitFor(() => expect(createAudioRecorder).toHaveBeenCalledTimes(1));

    // Troca para Leito B e inicia ditado no Leito B (start() pendente)
    activeBed = BED_B;
    ctrl.handleBedChanged(BED_B.id);
    const pStartB = ctrl.toggleDictation();
    await vi.waitFor(() => expect(createAudioRecorder).toHaveBeenCalledTimes(2));

    // Enquanto Leito B ainda está em start(), Leito A rejeita tardiamente
    rejectBedAStart(new Error("Microfone falhou no Leito A"));
    await pStartA;

    // isStartingRecording do Leito B NÃO foi zerado: segundo clique em B ainda é ignorado
    await ctrl.toggleDictation();
    expect(createAudioRecorder).toHaveBeenCalledTimes(2);
    expect(disposeB).not.toHaveBeenCalled();
    expect(errors).toEqual([]);

    // Leito B conclui start(), grava e finaliza transcrição normalmente
    resolveBedBStart();
    await pStartB;
    expect(recStates[recStates.length - 1]).toBe(true);

    await ctrl.toggleDictation();
    expect(stopB).toHaveBeenCalledTimes(1);
    expect(disposeB).toHaveBeenCalledTimes(1);
    expect(postMultipart).toHaveBeenCalledTimes(1);
    expect(transcripts).toEqual(["Evolução ditada no Leito B"]);
    ctrl.dispose();
  });
});
