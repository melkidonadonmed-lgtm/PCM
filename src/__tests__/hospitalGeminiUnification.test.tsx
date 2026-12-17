import fs from "node:fs";
import path from "node:path";
import type React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type {
  AiChatStreamRequest,
  AiGroundingCitation,
  AiSseEvent,
  HospitalActionCardPayload,
} from "../../shared/contracts/ai";
import { AiCitationsBar } from "../components/ai/AiCitationsBar";
import { HospitalBedChatAndSciencePanel } from "../components/hospital/HospitalBedChatAndSciencePanel";
import { HospitalWardModuleView } from "../components/hospital/HospitalWardModuleView";
import { ClinicalSessionProvider } from "../contexts/ClinicalSessionContext";
import type {
  HospitalBedChatMessage,
  HospitalBedPatientRecord,
} from "../core/domain/clinicalEntities";
import {
  createDefaultCertificate,
  createDefaultReferral,
  DEFAULT_DOCTOR,
  DEFAULT_PATIENT,
} from "../hooks/usePrescriptionSession";
import type { DoctorUserProfile } from "../services/cloud/cloudAuthService";
import { DEFAULT_LGPD_CONSENT } from "../services/lgpdConsentService";
import type { LgpdConsentPreferences } from "../types";
import type { RecordedClinicalAudio } from "../utils/ai/audioRecorder";
import {
  createHospitalBedAiController,
  type HospitalBedSessionContext,
  resolveHospitalAiAvailability,
} from "../utils/hospital/hospitalBedAiController";
import { DEFAULT_HOSPITAL_BEDS_SEED } from "../utils/hospital/hospitalMultimodalIngestor";

const NOOP = () => {};
const MOCK_USER: DoctorUserProfile = {
  uid: "doc-hospital-1",
  email: "plantonista@prescmed.br",
  displayName: "Dr. Plantonista",
  photoURL: null,
};
const CONSENT_ON: LgpdConsentPreferences = { ...DEFAULT_LGPD_CONSENT, aiCloudProcessing: true };
const CONSENT_OFF: LgpdConsentPreferences = { ...DEFAULT_LGPD_CONSENT, aiCloudProcessing: false };

const BED_A: HospitalBedPatientRecord = {
  ...DEFAULT_HOSPITAL_BEDS_SEED[0],
  id: "bed-a-110",
  wardAndBed: "110-15",
  patientNameOrInitials: "Marcos Antonio Silva",
  medicalRecordNumber: "PRONT-48291",
  cns: "704801239481029",
  chatMessages: [],
};
const BED_B: HospitalBedPatientRecord = {
  ...DEFAULT_HOSPITAL_BEDS_SEED[1],
  id: "bed-b-204",
  wardAndBed: "204-02",
  patientNameOrInitials: "Joana Pereira Costa",
  medicalRecordNumber: "PRONT-99102",
  cns: "898001122334455",
  chatMessages: [],
};

const ONLINE_SESSION_CTX: HospitalBedSessionContext = {
  isOnline: true,
  cloudUser: MOCK_USER,
  lgpdConsent: CONSENT_ON,
  patient: DEFAULT_PATIENT,
  prescriptionItems: [],
  selectedExams: [],
};

const MOCK_ACTIONS = new Proxy(
  { getActiveEditorSnapshot: () => null, openLgpdModal: vi.fn() },
  { get: (target, prop) => (prop in target ? target[prop as keyof typeof target] : NOOP) },
) as unknown as React.ComponentProps<typeof ClinicalSessionProvider>["actions"];

function renderWithSession(
  opts: {
    cloudUser?: DoctorUserProfile | null;
    lgpdConsent?: LgpdConsentPreferences;
    activeHospitalBed?: HospitalBedPatientRecord | null;
  },
  node: React.ReactElement,
): string {
  return renderToStaticMarkup(
    <ClinicalSessionProvider
      state={{
        activeTab: "hospital",
        doctor: DEFAULT_DOCTOR,
        patient: {
          ...DEFAULT_PATIENT,
          name: "Marcos Antonio Silva",
          documentNumber: "123.456.789-01",
          cns: "704801239481029",
        },
        activeContext: null,
        prescriptionItems: [],
        selectedExams: [],
        examIndication: "",
        certificate: createDefaultCertificate(),
        referral: createDefaultReferral(),
        lgpdConsent: opts.lgpdConsent ?? CONSENT_ON,
        cloudUser: opts.cloudUser === undefined ? MOCK_USER : opts.cloudUser,
        activeHospitalBed: opts.activeHospitalBed ?? BED_A,
        pendingSusDraft: null,
        canUndoAiAction: false,
      }}
      actions={MOCK_ACTIONS}
    >
      {node}
    </ClinicalSessionProvider>,
  );
}

const renderPanel = (
  opts: {
    cloudUser?: DoctorUserProfile | null;
    lgpdConsent?: LgpdConsentPreferences;
    activeHospitalBed?: HospitalBedPatientRecord | null;
  },
  bed = BED_A,
) =>
  renderWithSession(
    opts,
    <HospitalBedChatAndSciencePanel
      allBeds={[BED_A, BED_B]}
      activeBed={bed}
      onSelectBed={vi.fn()}
      onUpdateBed={vi.fn()}
    />,
  );

describe("Task 10 — Unificação do Módulo Hospitalar (#hospital/ia no Motor Gemini + Ditado Real + Fallback Offline)", () => {
  it("1. Online + autenticado + LGPD IA: Assistente do Leito chama apiClient.streamChat com surface='hospital_bed', Zero-PII e persiste cards + citations", async () => {
    const capturedPayloads: AiChatStreamRequest[] = [];
    const sampleCard: HospitalActionCardPayload = {
      cardType: "hospital_action",
      bedId: BED_A.id,
      wardAndBed: BED_A.wardAndBed,
      evolutionAppendText: "Paciente afebril 48h, queda de PCR e leucócitos; elegível a switch VO.",
      conductUpdateText: "Avaliar transição Ceftriaxona EV para Amoxicilina-Clavulanato VO.",
      addPendingItems: ["Reavaliar saturação em ar ambiente antes da alta"],
      clinicalRationale: "Critérios clínicos de estabilidade atendidos no D4.",
    };
    const sampleCitations: AiGroundingCitation[] = [
      {
        title: "Diretrizes Brasileiras de PAC",
        url: "https://sbpt.org.br/portal/diretrizes-pac",
        tier: "tier1_guideline",
        sourceLabel: "SBPT",
      },
    ];
    const streamChat = vi.fn(
      async (payload: AiChatStreamRequest, onEvent: (ev: AiSseEvent) => void) => {
        capturedPayloads.push(payload);
        onEvent({ event: "status", data: { phase: "reasoning", label: "Analisando leito…" } });
        onEvent({
          event: "text_delta",
          data: { text: "### Avaliação do Leito\nPaciente [PACIENTE_NOME] com boa resposta." },
        });
        onEvent({ event: "tool_card", data: { card: sampleCard } });
        onEvent({ event: "citations", data: { citations: sampleCitations } });
        onEvent({ event: "done", data: { finishReason: "stop" } });
      },
    );

    const updatedBeds: HospitalBedPatientRecord[] = [];
    let currentBed = BED_A;
    const controller = createHospitalBedAiController({
      getActiveBed: () => currentBed,
      getSessionContext: () => ONLINE_SESSION_CTX,
      onUpdateBed: (updated) => {
        currentBed = updated;
        updatedBeds.push(updated);
      },
      runtimeDeps: { streamChat, postMultipart: vi.fn() },
    });

    await controller.sendMessage({
      prompt: `Avaliar switch VO para Marcos Antonio Silva (CNS ${BED_A.cns}, prontuário ${BED_A.medicalRecordNumber})`,
      channel: "bed_copilot",
      reasoningMode: "deep",
    });

    expect(streamChat).toHaveBeenCalledTimes(1);
    const payload = capturedPayloads[0];
    expect(payload.surface).toBe("hospital_bed");
    expect(payload.enableGrounding).toBe(false);
    expect(payload.reasoningMode).toBe("deep");
    expect(payload.clinicalContext?.activeHospitalBedContext?.wardAndBed).toBe("110-15");

    const serialized = JSON.stringify(payload);
    expect(serialized).not.toContain("Marcos Antonio Silva");
    expect(serialized).not.toContain(BED_A.cns);
    expect(serialized).not.toContain("PRONT-48291");

    const finalBed = updatedBeds[updatedBeds.length - 1];
    expect(finalBed.id).toBe(BED_A.id);
    const assistantMsg = finalBed.chatMessages.find((m) => m.role === "assistant");
    expect(assistantMsg?.content).toContain("Marcos Antonio Silva");
    expect(assistantMsg?.cards).toHaveLength(1);
    expect(assistantMsg?.cards?.[0].cardType).toBe("hospital_action");
    expect(assistantMsg?.citations).toEqual(sampleCitations);
    expect(assistantMsg?.isOfflineFallback).toBe(false);
    controller.dispose();
  });

  it("2. Modo Agente Science envia enableGrounding=true automaticamente, persiste citações Tier 1/2 e exibe selos científicos", async () => {
    const capturedPayloads: AiChatStreamRequest[] = [];
    const tierCitations: AiGroundingCitation[] = [
      {
        title: "KDIGO AKI Guideline",
        url: "https://kdigo.org/guidelines/acute-kidney-injury/",
        tier: "tier1_guideline",
        sourceLabel: "KDIGO",
      },
      {
        title: "NEJM Sepsis Review",
        url: "https://www.nejm.org/doi/full/10.1056/NEJMra2026",
        tier: "tier2_peer_reviewed",
        sourceLabel: "NEJM",
      },
    ];
    const warnings: Array<{ message: string; filteredOutCount: number }> = [];
    const streamChat = vi.fn(
      async (payload: AiChatStreamRequest, onEvent: (ev: AiSseEvent) => void) => {
        capturedPayloads.push(payload);
        onEvent({
          event: "status",
          data: { phase: "web_search", label: "Pesquisando diretrizes e literatura médica…" },
        });
        onEvent({
          event: "text_delta",
          data: { text: "**Conduta KDIGO:** manter euvolemia e evitar nefrotóxicos." },
        });
        onEvent({ event: "citations", data: { citations: tierCitations } });
        onEvent({
          event: "grounding_warning",
          data: { message: "2 links leigos removidos.", filteredOutCount: 2 },
        });
        onEvent({ event: "done", data: { finishReason: "stop" } });
      },
    );

    let currentBed = BED_A;
    const controller = createHospitalBedAiController({
      getActiveBed: () => currentBed,
      getSessionContext: () => ONLINE_SESSION_CTX,
      onUpdateBed: (updated) => {
        currentBed = updated;
      },
      onGroundingWarning: (w) => {
        if (w) warnings.push(w);
      },
      runtimeDeps: { streamChat, postMultipart: vi.fn() },
    });

    await controller.sendMessage({
      prompt: "Consultar diretriz KDIGO para IRA pré-renal",
      channel: "science_protocol",
      reasoningMode: "fast",
    });

    expect(streamChat).toHaveBeenCalledTimes(1);
    expect(capturedPayloads[0].surface).toBe("hospital_bed");
    expect(capturedPayloads[0].enableGrounding).toBe(true);
    const scienceMsg = currentBed.chatMessages.find((m) => m.role === "science");
    expect(scienceMsg?.channel).toBe("science_protocol");
    expect(scienceMsg?.citations).toEqual(tierCitations);
    expect(warnings).toEqual([{ message: "2 links leigos removidos.", filteredOutCount: 2 }]);

    const citationsHtml = renderToStaticMarkup(<AiCitationsBar citations={tierCitations} />);
    expect(citationsHtml).toContain("Diretriz Oficial");
    expect(citationsHtml).toContain("Periódico Revisado");
    expect(citationsHtml).toContain("KDIGO");
    expect(citationsHtml).toContain("NEJM");
    controller.dispose();
  });

  it("3. Troca de leito mid-stream: aborta AbortController do Leito A imediatamente e NÃO grava mensagem no Leito B", async () => {
    let capturedSignal: AbortSignal | undefined;
    let releaseStream!: () => void;
    let capturedOnEvent!: (ev: AiSseEvent) => void;
    const streamChat = vi.fn(
      async (
        _payload: AiChatStreamRequest,
        onEvent: (ev: AiSseEvent) => void,
        signal?: AbortSignal,
      ) => {
        capturedSignal = signal;
        capturedOnEvent = onEvent;
        onEvent({ event: "text_delta", data: { text: "Início parcial Leito A..." } });
        await new Promise<void>((resolve) => {
          releaseStream = resolve;
        });
        onEvent({ event: "text_delta", data: { text: " continuação tardia do Leito A" } });
        onEvent({ event: "done", data: { finishReason: "stop" } });
      },
    );

    let activeBed: HospitalBedPatientRecord = BED_A;
    const bedUpdatesById: Record<string, HospitalBedPatientRecord[]> = {
      [BED_A.id]: [],
      [BED_B.id]: [],
    };
    const controller = createHospitalBedAiController({
      getActiveBed: () => activeBed,
      getSessionContext: () => ONLINE_SESSION_CTX,
      onUpdateBed: (updated) => {
        bedUpdatesById[updated.id] = [...(bedUpdatesById[updated.id] ?? []), updated];
        if (updated.id === activeBed.id) activeBed = updated;
      },
      runtimeDeps: { streamChat, postMultipart: vi.fn() },
    });

    const pendingPromise = controller.sendMessage({
      prompt: "Analisar evolução infecciosa do Leito A",
      channel: "bed_copilot",
      reasoningMode: "fast",
    });

    await vi.waitFor(() => expect(capturedSignal).toBeDefined());
    expect(capturedSignal?.aborted).toBe(false);

    activeBed = BED_B;
    controller.handleBedChanged(BED_B.id);
    expect(capturedSignal?.aborted).toBe(true);

    capturedOnEvent({ event: "text_delta", data: { text: " vazamento bloqueado" } });
    releaseStream();
    await pendingPromise;

    expect(bedUpdatesById[BED_B.id]).toHaveLength(0);
    const bedAAssistantReplies = bedUpdatesById[BED_A.id].flatMap((b) =>
      b.chatMessages.filter((m) => m.role !== "user"),
    );
    expect(bedAAssistantReplies).toHaveLength(0);
    controller.dispose();
  });

  it("4. Fallback offline / sem login / sem consentimento LGPD IA: exibe banner honesto e usa generateBedCopilotResponse sem chamar streamChat", async () => {
    const scenarios = [
      {
        label: "offline",
        isOnline: false,
        cloudUser: MOCK_USER,
        lgpdConsent: CONSENT_ON,
        expectedReason: "offline" as const,
      },
      {
        label: "sem login",
        isOnline: true,
        cloudUser: null,
        lgpdConsent: CONSENT_ON,
        expectedReason: "unauthenticated" as const,
      },
      {
        label: "sem consentimento LGPD",
        isOnline: true,
        cloudUser: MOCK_USER,
        lgpdConsent: CONSENT_OFF,
        expectedReason: "lgpd_consent_required" as const,
      },
    ];

    for (const s of scenarios) {
      const avail = resolveHospitalAiAvailability(s);
      expect(avail.canUseCloudAi, s.label).toBe(false);
      expect(avail.offlineReason, s.label).toBe(s.expectedReason);

      const streamChat = vi.fn();
      let currentBed = BED_A;
      const controller = createHospitalBedAiController({
        getActiveBed: () => currentBed,
        getSessionContext: () => ({ ...ONLINE_SESSION_CTX, ...s }),
        onUpdateBed: (updated) => {
          currentBed = updated;
        },
        runtimeDeps: { streamChat, postMultipart: vi.fn() },
      });

      await controller.sendMessage({
        prompt: "Resumo estruturado do leito",
        channel: "bed_copilot",
        reasoningMode: "fast",
      });
      expect(streamChat, s.label).not.toHaveBeenCalled();
      expect(currentBed.chatMessages, s.label).toHaveLength(2);
      expect(currentBed.chatMessages[1].isOfflineFallback).toBe(true);
      expect(currentBed.chatMessages[1].content).toContain("Resumo Auditado do Leito 110-15");
      controller.dispose();
    }

    const noLoginHtml = renderPanel({ cloudUser: null, lgpdConsent: CONSENT_ON });
    expect(noLoginHtml).toContain("Modo Offline / Local");
    expect(noLoginHtml).toContain("resumo estruturado do prontuário");

    const noConsentHtml = renderPanel({ cloudUser: MOCK_USER, lgpdConsent: CONSENT_OFF });
    expect(noConsentHtml).toContain("Modo Offline / Local");
    expect(noConsentHtml).toContain("Configurar Consentimento LGPD");
  });

  const makeFakeRecorder = (opts?: { startImpl?: () => Promise<void> }) => {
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
  };

  it("5. Ditado por voz real: usa createClinicalAudioRecorder + /api/v1/ai/transcribe quando online/autenticado e bloqueia honestamente offline", async () => {
    const { createRecorder, startSpy, stopSpy } = makeFakeRecorder();
    const postMultipart = vi.fn(async () => ({
      text: "Paciente eupneico em ar ambiente, manter conduta e programar alta.",
      durationSec: 4.2,
      languageCode: "pt-BR",
    }));

    const transcripts: string[] = [];
    const onlineCtrl = createHospitalBedAiController({
      getActiveBed: () => BED_A,
      getSessionContext: () => ONLINE_SESSION_CTX,
      onUpdateBed: vi.fn(),
      onTranscriptReady: (text) => transcripts.push(text),
      runtimeDeps: { streamChat: vi.fn(), postMultipart, createAudioRecorder: createRecorder },
    });

    await onlineCtrl.toggleDictation();
    expect(createRecorder).toHaveBeenCalledTimes(1);
    expect(startSpy).toHaveBeenCalledTimes(1);

    await onlineCtrl.toggleDictation();
    expect(stopSpy).toHaveBeenCalledTimes(1);
    expect(postMultipart).toHaveBeenCalledTimes(1);
    const [endpoint, formData] = postMultipart.mock.calls[0] as unknown as [string, FormData];
    expect(endpoint).toBe("/api/v1/ai/transcribe");
    expect(formData.get("durationSec")).toBe("4.2");
    expect(formData.get("file")).toBeTruthy();
    expect(transcripts).toEqual([
      "Paciente eupneico em ar ambiente, manter conduta e programar alta.",
    ]);
    onlineCtrl.dispose();

    const offlineErrors: string[] = [];
    const offlinePost = vi.fn();
    const offlineRec = vi.fn();
    const offlineCtrl = createHospitalBedAiController({
      getActiveBed: () => BED_A,
      getSessionContext: () => ({ ...ONLINE_SESSION_CTX, isOnline: false }),
      onUpdateBed: vi.fn(),
      onError: (msg) => {
        if (msg) offlineErrors.push(msg);
      },
      runtimeDeps: {
        streamChat: vi.fn(),
        postMultipart: offlinePost,
        createAudioRecorder: offlineRec,
      },
    });
    await offlineCtrl.toggleDictation();
    expect(offlineRec).not.toHaveBeenCalled();
    expect(offlinePost).not.toHaveBeenCalled();
    expect(offlineErrors[0]).toMatch(/offline|conexão|ditado/i);
    offlineCtrl.dispose();
  });

  it("6. UI, isolamento de chunk PWA (ai-assistant fora de dist/sw.js) e invariantes de arquivo <= 600 linhas", () => {
    const readFile = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), "utf-8");
    const panelSource = readFile("src/components/hospital/HospitalBedChatAndSciencePanel.tsx");
    const feedSource = readFile("src/components/hospital/HospitalBedChatFeed.tsx");
    const controllerSource = readFile("src/utils/hospital/hospitalBedAiController.ts");
    const wardSource = readFile("src/components/hospital/HospitalWardModuleView.tsx");

    expect(panelSource.split("\n").length).toBeLessThanOrEqual(600);
    expect(feedSource.split("\n").length).toBeLessThanOrEqual(600);
    expect(controllerSource.split("\n").length).toBeLessThanOrEqual(600);
    expect(wardSource.split("\n").length).toBeLessThanOrEqual(600);
    expect(panelSource).not.toContain("SpeechRecognition");
    expect(panelSource).not.toContain("webkitSpeechRecognition");
    expect(panelSource).not.toContain("Live API (Voz)");
    expect(panelSource).toContain("controller.mount()");

    const staticAiImportRe =
      /^\s*import\s+(?!type\b)[^;]*?\sfrom\s+["'](?:\.\.\/ai\/|\.\.\/\.\.\/services\/api\/|\.\.\/\.\.\/utils\/ai\/)/m;
    expect(panelSource).not.toMatch(staticAiImportRe);
    expect(feedSource).not.toMatch(staticAiImportRe);
    expect(controllerSource).not.toMatch(staticAiImportRe);

    const onlineHtml = renderWithSession(
      { cloudUser: MOCK_USER, lgpdConsent: CONSENT_ON },
      <HospitalBedChatAndSciencePanel
        allBeds={[BED_A, BED_B]}
        activeBed={BED_A}
        onSelectBed={vi.fn()}
        onUpdateBed={vi.fn()}
      />,
    );
    expect(onlineHtml).toContain("Assistente do Leito");
    expect(onlineHtml).toContain('data-testid="hospital-composer-tools-btn"');
    expect(onlineHtml).toContain('aria-haspopup="dialog"');
    expect(onlineHtml).toContain("Ditar");
    expect(onlineHtml).toContain("Enviar");
    expect(panelSource).toContain("Agente Science (Evidências Web)");
    expect(panelSource).toContain("Análise Profunda");

    const bedWithOfflineMsg: HospitalBedPatientRecord = {
      ...BED_A,
      chatMessages: [
        {
          id: "m-offline",
          role: "assistant",
          channel: "bed_copilot",
          content: "Resumo local auditado.",
          createdAtIso: "2026-12-14T12:00:00.000Z",
          isOfflineFallback: true,
        } satisfies HospitalBedChatMessage,
      ],
    };
    const wardHtml = renderWithSession(
      { cloudUser: null, activeHospitalBed: bedWithOfflineMsg },
      <HospitalWardModuleView
        darkMode={false}
        doctor={DEFAULT_DOCTOR}
        patient={DEFAULT_PATIENT}
        onSendToA4Editor={vi.fn()}
        beds={[bedWithOfflineMsg, BED_B]}
        activeBedId={bedWithOfflineMsg.id}
        onSelectBedId={vi.fn()}
        onUpdateBed={vi.fn()}
        initialSubView="science_and_chat"
      />,
    );
    expect(wardHtml).toContain("Resumo local auditado.");
    expect(wardHtml).toContain("Modo Offline / Local");
  });
});
