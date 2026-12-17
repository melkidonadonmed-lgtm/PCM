import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppGlobalModalsAndOverlays } from "../components/layout/AppGlobalModalsAndOverlays";
import {
  type ActiveEditorSnapshot,
  type ClinicalSessionBridgeParams,
  ClinicalSessionProvider,
  createClinicalSessionBridgeActions,
  type HospitalBedActionPatch,
  type PendingSusDraft,
  resolveHospitalBedTarget,
  type ShowToastOptions,
} from "../contexts/ClinicalSessionContext";
import type { HospitalBedPatientRecord } from "../core/domain/clinicalEntities";
import {
  createDefaultCertificate,
  createDefaultReferral,
  DEFAULT_DOCTOR,
  DEFAULT_PATIENT,
} from "../hooks/usePrescriptionSession";
import { parseSseChunkBuffer } from "../services/api/apiClient";
import { DEFAULT_LGPD_CONSENT } from "../services/lgpdConsentService";
import type { ExamItem, Patient, PrescriptionItem } from "../types";
import {
  clearLocalAiSessions,
  deleteLocalAiSession,
  listLocalAiSessions,
  saveLocalAiSession,
} from "../utils/ai/aiSessionStorage";
import {
  buildAnonymousClinicalContext,
  buildAnonymousHospitalBedContext,
  redactTextWithClinicalContext,
} from "../utils/ai/clinicalContextBuilder";
import { createPiiRedactionSession } from "../utils/ai/piiRedactor";
import { DEFAULT_HOSPITAL_BEDS_SEED } from "../utils/hospital/hospitalMultimodalIngestor";

function makeRxItem(id: string, name: string, dose = "500 mg"): PrescriptionItem {
  return {
    id,
    name,
    presentation: "Comprimido",
    route: "Oral",
    quantity: "1 caixa",
    doseCalculatedText: dose,
    frequencyText: "8/8h",
    scheduleInterval: "8/8h",
    scheduleTimes: ["08:00", "16:00", "00:00"],
    durationDays: 7,
    instructions: `Tomar ${dose} via oral de 8/8h.`,
    isContinuous: false,
  };
}

function makeBaseBridgeParams(
  overrides: Partial<ClinicalSessionBridgeParams> = {},
): ClinicalSessionBridgeParams {
  const noop = vi.fn();
  return {
    activeTab: "prescription",
    doctor: DEFAULT_DOCTOR,
    patient: DEFAULT_PATIENT,
    activeContext: null,
    prescriptionItems: [],
    selectedExams: [],
    examIndication: "",
    certificate: createDefaultCertificate(),
    referral: createDefaultReferral(),
    lgpdConsent: DEFAULT_LGPD_CONSENT,
    cloudUser: null,
    setPatient: noop,
    setPrescriptionItems: noop,
    addPrescriptionItems: noop,
    setSelectedExams: noop,
    setExamIndication: noop,
    setCertificate: noop,
    setReferral: noop,
    selectTab: noop,
    navigateToPrint: noop,
    navigateToEditor: noop,
    navigateToEditorWithHtml: noop,
    openLgpdModal: noop,
    showToast: noop,
    startNewConsultation: noop,
    ...overrides,
  };
}

function makeHospitalBed(
  overrides: Partial<HospitalBedPatientRecord> = {},
): HospitalBedPatientRecord {
  const seed = structuredClone(DEFAULT_HOSPITAL_BEDS_SEED[0]);
  return {
    ...seed,
    id: "bed-110-15",
    wardAndBed: "110-15",
    patientNameOrInitials: "José Carlos Pereira",
    medicalRecordNumber: "PRONT-987654",
    cns: "700000000000005",
    dihDateBr: "10/12/2026",
    diagnosticHypotheses: [
      {
        id: "hd-1",
        codeNumber: "1",
        diseaseAndDate: "Pneumonia Comunitária Grave (10/12/2026)",
        cid10: "J18.9",
        subItems: [],
      },
    ],
    labPanels: [
      {
        id: "lab-1",
        dateBr: "13/12/2026",
        dateIso: "2026-12-13",
        markers: { HB: 11.4, LEU: 12800, CR: 1.4, PCR: 64 },
        rawSummaryLine: "HB 11,4 | LEU 12800 | CR 1,4 | PCR 64",
      },
    ],
    scoreEntries: [
      {
        id: "sc-1",
        dateBr: "13/12/2026",
        dateIso: "2026-12-13",
        recordedAtIso: "2026-12-13T10:00:00.000Z",
        calculatorId: "calc_curb65",
        acronym: "CURB-65",
        calculatorName: "CURB-65",
        scoreNumeric: 3,
        scoreFormatted: "3",
        minPossibleScore: 0,
        maxPossibleScore: 5,
        severityLevel: "high",
        riskLabel: "Alto risco",
      },
    ],
    evolution24h:
      "Paciente José Carlos Pereira (prontuário PRONT-987654, CNS 700000000000005) afebril nas últimas 24h.",
    pendingItemsList: [
      "Checar hemoculturas do paciente José Carlos Pereira",
      "Reavaliar descalonamento",
    ],
    conductList: ["Manter Ceftriaxona D4", "Solicitar PCR controle amanhã"],
    ...overrides,
  };
}

describe("Task 6 — ClinicalSessionContext AI Bridge, Zero-PII Context, SSE v2 & Toast Undo", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("1. updatePrescriptionItems preserva campos não-undefined, conta IDs únicos, registra Undo undoable e auto-expira em 10s", () => {
    const itemA = makeRxItem("rx-1", "Amoxicilina 500 mg", "500 mg");
    const itemB = makeRxItem("rx-2", "Dipirona 500 mg", "500 mg");
    let items: PrescriptionItem[] = [itemA, itemB];
    let canUndo = false;
    const toasts: Array<{ msg: string; opts?: ShowToastOptions }> = [];

    const controller = createClinicalSessionBridgeActions({
      getParams: () =>
        makeBaseBridgeParams({
          prescriptionItems: items,
          setPrescriptionItems: (updater) => {
            items = typeof updater === "function" ? updater(items) : updater;
          },
          showToast: (msg, opts) => toasts.push({ msg, opts }),
        }),
      onCanUndoChange: (next) => {
        canUndo = next;
      },
      onPendingSusDraftChange: vi.fn(),
    });

    // Duas entradas para o mesmo ID + chave undefined NÃO sobrescrevem `name` e contam 1 item único
    controller.actions.updatePrescriptionItems(
      [
        { id: "rx-1", name: undefined, doseCalculatedText: "875 mg" },
        { id: "rx-1", scheduleInterval: "12/12h" },
      ],
      "Nüwa",
    );

    expect(items).toHaveLength(2);
    expect(items[0].name).toBe("Amoxicilina 500 mg");
    expect(items[0].doseCalculatedText).toBe("875 mg");
    expect(items[0].scheduleInterval).toBe("12/12h");
    expect(items[1]).toEqual(itemB);
    expect(canUndo).toBe(true);
    expect(toasts.at(-1)?.msg).toContain("1 item atualizado");
    expect(toasts.at(-1)?.opts?.undoable).toBe(true);

    controller.actions.undoLastAiAction();
    expect(items).toEqual([itemA, itemB]);
    expect(canUndo).toBe(false);
    expect(toasts.at(-1)?.opts?.undoable).toBe(false);

    controller.actions.updatePrescriptionItems(
      [{ id: "rx-2", doseCalculatedText: "1000 mg" }],
      "Nüwa",
    );
    expect(canUndo).toBe(true);
    vi.advanceTimersByTime(10_000);
    expect(canUndo).toBe(false);
    controller.actions.undoLastAiAction();
    expect(items[1].doseCalculatedText).toBe("1000 mg");
    controller.dispose();
  });

  it("2. removePrescriptionItems remove apenas os IDs alvo e undoLastAiAction restaura na ordem exata", () => {
    const itemA = makeRxItem("rx-1", "Amoxicilina 500 mg");
    const itemB = makeRxItem("rx-2", "Ibuprofeno 400 mg");
    const itemC = makeRxItem("rx-3", "Omeprazol 20 mg");
    let items: PrescriptionItem[] = [itemA, itemB, itemC];
    let canUndo = false;

    const controller = createClinicalSessionBridgeActions({
      getParams: () =>
        makeBaseBridgeParams({
          prescriptionItems: items,
          setPrescriptionItems: (updater) => {
            items = typeof updater === "function" ? updater(items) : updater;
          },
        }),
      onCanUndoChange: (next) => {
        canUndo = next;
      },
      onPendingSusDraftChange: vi.fn(),
    });

    controller.actions.removePrescriptionItems(["rx-2"], "Nüwa");
    expect(items.map((i) => i.id)).toEqual(["rx-1", "rx-3"]);
    expect(canUndo).toBe(true);

    controller.actions.undoLastAiAction();
    expect(items).toEqual([itemA, itemB, itemC]);
    expect(canUndo).toBe(false);
    controller.dispose();
  });

  it("2b. Adversarial: bedId inexistente bloqueia mutação cross-patient; troca/higienização de paciente limpa Undo, Editor e SUS draft", () => {
    let bed = makeHospitalBed();
    const pendingDraftHolder: { current: PendingSusDraft | null } = { current: null };
    let canUndo = false;
    const selectSusDoc = vi.fn();
    const openScoreCalculator = vi.fn();
    const startNewConsultation = vi.fn();
    const updateHospitalBed = vi.fn((updated: HospitalBedPatientRecord) => {
      bed = updated;
    });

    const getParams = () =>
      makeBaseBridgeParams({
        activeTab: "hospital",
        hospitalBeds: [bed],
        activeHospitalBedId: bed.id,
        updateHospitalBed,
        selectSusDoc,
        openScoreCalculator,
        startNewConsultation,
      });

    const controller = createClinicalSessionBridgeActions({
      getParams,
      onCanUndoChange: (next) => {
        canUndo = next;
      },
      onPendingSusDraftChange: (draft) => {
        pendingDraftHolder.current = draft;
      },
    });

    // Adversarial cross-patient guard: explicit unmatched bedId MUST return null and NOT mutate active bed
    expect(resolveHospitalBedTarget(getParams(), "bed-deleted-999")).toBeNull();
    expect(resolveHospitalBedTarget(getParams(), "")?.id).toBe(bed.id);
    controller.actions.applyHospitalBedAction(
      "bed-deleted-999",
      { evolutionAppendText: "Texto de outro paciente" },
      "Nüwa",
    );
    expect(updateHospitalBed).not.toHaveBeenCalled();
    expect(bed.evolution24h).not.toContain("outro paciente");
    expect(canUndo).toBe(false);

    // Mutação válida no leito alvo + Undo
    const beforeBed = structuredClone(bed);
    const patch: HospitalBedActionPatch = {
      evolutionAppendText: "SatO2 96% em ar ambiente.",
      conductUpdateText: "Desmamar O2",
      addPendingItems: ["Solicitar RX controle"],
      completePendingItems: ["Reavaliar descalonamento"],
    };
    controller.actions.applyHospitalBedAction(bed.id, patch, "Nüwa");
    expect(bed.evolution24h).toContain("SatO2 96%");
    expect(bed.conductList).toContain("Desmamar O2");
    expect(bed.pendingItemsList).toContain("Solicitar RX controle");
    expect(bed.pendingItemsList).not.toContain("Reavaliar descalonamento");
    expect(canUndo).toBe(true);
    controller.actions.undoLastAiAction();
    expect(bed).toEqual(beforeBed);
    expect(canUndo).toBe(false);

    // Editor snapshot, SUS draft & score bridge + limpeza completa em troca de paciente/plantão
    const snap: ActiveEditorSnapshot = { title: "Relatório", plainText: "Resumo clínico." };
    controller.actions.setActiveEditorSnapshot(snap);
    controller.actions.applySusFormDraft(
      { docId: "apac_principal", fields: { sigtapCode: "02.07.01.006-4" } },
      { overwriteExisting: false },
    );
    controller.actions.applyHospitalBedAction(bed.id, { conductUpdateText: "Manter ATB" }, "Nüwa");
    controller.actions.openScoreCalculator("calc_curb65");
    expect(selectSusDoc).toHaveBeenCalledWith("apac_principal");
    expect(openScoreCalculator).toHaveBeenCalledWith("calc_curb65");
    expect(pendingDraftHolder.current?.docId).toBe("apac_principal");
    expect(canUndo).toBe(true);

    // Simula troca de paciente / higienização LGPD -> zera Undo, snapshot do editor e rascunho SUS
    controller.actions.startNewConsultation();
    expect(startNewConsultation).toHaveBeenCalledTimes(1);
    expect(canUndo).toBe(false);
    expect(controller.actions.getActiveEditorSnapshot()).toBeNull();
    expect(pendingDraftHolder.current).toBeNull();
    const bedAfterReset = structuredClone(bed);
    controller.actions.undoLastAiAction();
    expect(bed).toEqual(bedAfterReset);

    // Confirma assinatura LGPD no hook e roteamento de limpeza em App.tsx
    const ctxSrc = fs.readFileSync(
      path.resolve(__dirname, "../contexts/ClinicalSessionContext.tsx"),
      "utf8",
    );
    const appSrc = fs.readFileSync(path.resolve(__dirname, "../App.tsx"), "utf8");
    expect(ctxSrc).toContain("AI_ABORT_STREAMS_EVENT");
    expect(appSrc).toContain("startNewConsultation: handleStartNewConsultation");
    expect(appSrc).toContain("clearBridgeStateRef.current = clinicalBridge.clearTransientState");
    controller.dispose();
  });

  it("3. parseSseChunkBuffer reconhece 'status' e 'grounding_warning' e ignora eventos desconhecidos", () => {
    const chunk = [
      'event: status\ndata: {"phase":"web_search","label":"Pesquisando diretrizes oficiais..."}\n\n',
      'event: grounding_warning\ndata: {"message":"2 links filtrados.","filteredOutCount":2}\n\n',
      'event: unknown_future_event\ndata: {"foo":"bar"}\n\n',
      'event: text_delta\ndata: {"text":"Conduta atualizada."}\n\n',
    ].join("");

    const parsed = parseSseChunkBuffer(chunk);
    expect(parsed.remainder).toBe("");
    expect(parsed.events).toEqual([
      {
        event: "status",
        data: { phase: "web_search", label: "Pesquisando diretrizes oficiais..." },
      },
      {
        event: "grounding_warning",
        data: { message: "2 links filtrados.", filteredOutCount: 2 },
      },
      { event: "text_delta", data: { text: "Conduta atualizada." } },
    ]);
  });

  it("4. buildAnonymousClinicalContext e redactTextWithClinicalContext garantem Zero-PII, documentsSubTab e validade Zod min(1)", () => {
    const patient: Patient = {
      id: "pat-99",
      name: "Mariana Fernandes Souza",
      weightKg: 68,
      ageText: "42 anos",
      gender: "female",
      sex: "F",
      documentNumber: "529.982.247-25",
      cns: "700000000000005",
      phone: "(11) 98765-4321",
      address: "Rua das Palmeiras, 450",
      motherName: "Lúcia Helena Fernandes",
      allergies: ["Penicilina"],
    };
    const rxItems: PrescriptionItem[] = [
      {
        ...makeRxItem("rx-10", "Azitromicina 500 mg", "500 mg"),
        instructions: "Paciente Mariana Fernandes Souza (tel (11) 98765-4321): 500 mg 1x/dia.",
      },
      makeRxItem("   ", "Item sem id"),
      makeRxItem("rx-empty", "   "),
    ];
    const exams: ExamItem[] = [
      {
        id: "ex-1",
        category: "Lab",
        name: "Hemograma Completo",
        selected: true,
        urgency: "routine",
      },
      { id: "ex-2", category: "Lab", name: "   ", selected: true, urgency: "urgent" },
    ];
    const editorSnapshot: ActiveEditorSnapshot = {
      title: "Laudo - Mariana Fernandes Souza",
      plainText:
        "Mariana Fernandes Souza, CPF 529.982.247-25, CNS 700000000000005, mãe Lúcia Helena Fernandes, Rua das Palmeiras, 450, fone (11) 98765-4321. CID J01.9, Azitromicina 500 mg.",
    };
    const bed = makeHospitalBed({ wardAndBed: "Enf 110-15 José Carlos Pereira" });
    const piiSession = createPiiRedactionSession();

    const summary = buildAnonymousClinicalContext({
      activeTab: "editor",
      patient,
      prescriptionItems: rxItems,
      selectedExams: exams,
      activeHospitalBed: bed,
      editorSnapshot,
      piiSession,
    });

    // Filtra entradas vazias para nunca falhar Zod min(1)
    expect(summary.activePrescriptionItems).toHaveLength(1);
    expect(summary.selectedExams).toHaveLength(1);
    expect(summary.activeDocumentSummary?.kind).toBe("editor_a4");
    expect(summary.activeDocumentSummary?.excerpt).toContain("J01.9");
    expect(summary.activeHospitalBedContext?.wardAndBed).toContain("110-15");

    const serialized = JSON.stringify(summary);
    for (const token of [
      "Mariana",
      "Fernandes",
      "Souza",
      "529.982.247-25",
      "700000000000005",
      "98765-4321",
      "Rua das Palmeiras",
      "Lúcia",
      "Helena",
      "José Carlos",
      "Pereira",
      "PRONT-987654",
    ]) {
      expect(serialized, `PII vazado: ${token}`).not.toContain(token);
    }

    // documentsSubTab resolve certificate / referral / sus em runtime (activeTab === "documents")
    const certSummary = buildAnonymousClinicalContext({
      activeTab: "documents",
      documentsSubTab: "certificate",
      patient,
      prescriptionItems: [],
      selectedExams: [],
      certificate: {
        ...createDefaultCertificate(),
        daysOff: 3,
        includeCID: false,
        cid10Code: "J01.9",
      },
      piiSession,
    });
    expect(certSummary.activeTab).toBe("certificate");
    expect(certSummary.activeDocumentSummary?.kind).toBe("certificate");
    expect(certSummary.activeDocumentSummary?.excerpt).not.toContain("J01.9");

    const refSummary = buildAnonymousClinicalContext({
      activeTab: "documents",
      documentsSubTab: "referral",
      patient,
      prescriptionItems: [],
      selectedExams: [],
      referral: {
        ...createDefaultReferral(),
        destinationSpecialty: "Cardiologia - Mariana Fernandes Souza",
      },
      piiSession,
    });
    expect(refSummary.activeDocumentSummary?.kind).toBe("referral");
    expect(refSummary.activeDocumentSummary?.title).not.toContain("Mariana");

    const susSummary = buildAnonymousClinicalContext({
      activeTab: "documents",
      documentsSubTab: "sus",
      patient,
      prescriptionItems: [],
      selectedExams: [],
      piiSession,
    });
    expect(susSummary.activeDocumentSummary?.kind).toBe("sus");

    // wardAndBed só espaços faz fallback seguro para "Leito"
    const blankWardBed = buildAnonymousHospitalBedContext(
      makeHospitalBed({ wardAndBed: "   " }),
      piiSession,
      patient,
    );
    expect(blankWardBed.wardAndBed).toBe("Leito");

    // Prompt/histórico hospitalar redige patientNameOrInitials, medicalRecordNumber e cns
    const hospitalPrompt = redactTextWithClinicalContext(
      "Avaliar José Carlos Pereira (prontuário PRONT-987654, CNS 700000000000005), CURB-65 = 3.",
      piiSession,
      { enabled: true, patient: DEFAULT_PATIENT, bed },
    );
    expect(hospitalPrompt).not.toContain("José Carlos");
    expect(hospitalPrompt).not.toContain("PRONT-987654");
    expect(hospitalPrompt).not.toContain("700000000000005");
    expect(hospitalPrompt).toContain("CURB-65 = 3");
    piiSession.dispose();
  });

  it("5. deleteLocalAiSession remove sessão individual mantendo as demais", async () => {
    await clearLocalAiSessions();
    await saveLocalAiSession({
      id: "sess-a",
      title: "A",
      turns: [],
      createdAt: 100,
      updatedAt: 200,
    });
    await saveLocalAiSession({
      id: "sess-b",
      title: "B",
      turns: [],
      createdAt: 100,
      updatedAt: 300,
    });
    await deleteLocalAiSession("sess-a");
    expect((await listLocalAiSessions()).map((s) => s.id)).toEqual(["sess-b"]);
    await clearLocalAiSessions();
  });

  it("6. AppGlobalModalsAndOverlays exibe 'Desfazer' (min-h-[44px]) apenas quando canUndoAiAction && isKitToastUndoable", () => {
    const base = makeBaseBridgeParams({
      lgpdConsent: { ...DEFAULT_LGPD_CONSENT, consentedAt: Date.now() },
    });
    const controller = createClinicalSessionBridgeActions({
      getParams: () => base,
      onCanUndoChange: vi.fn(),
      onPendingSusDraftChange: vi.fn(),
    });
    const noop = vi.fn();
    const asyncNoop = vi.fn(async () => {});
    const noopHandlers = Object.fromEntries(
      "setDoctor setPatient setActiveHospitalBedId setHospitalSubView onSelectProtocolFromPalette setActiveTab handleCloseCommandPalette handleSelectTab handleSelectSusDocFromPalette handleSelectScoreFromPalette handleUsarMedicamento handleOpenPatientModal handleClosePatientModal handleClearPatient handleOpenDoctorModal handleCloseDoctorModal handleOpenBackupModal handleCloseBackupModal handleOpenLgpdModal handleCloseLgpdModal handleSaveLgpdPreferences handleAcceptEssentialCookies handleAcceptAllCookies handleSanitizeShiftData closeInstallHelp"
        .split(" ")
        .map((k) => [k, noop]),
    );
    const baseOverlayProps = {
      ...noopHandlers,
      darkMode: false,
      doctor: DEFAULT_DOCTOR,
      patient: DEFAULT_PATIENT,
      activeContext: null,
      saveContext: asyncNoop,
      hospitalBeds: [],
      isCommandPaletteOpen: false,
      isPatientModalOpen: false,
      isDoctorModalOpen: false,
      isBackupModalOpen: false,
      handleBackupRestored: asyncNoop,
      isLgpdModalOpen: false,
      lgpdConsent: base.lgpdConsent,
      cloudUser: null,
      handleEraseAllLocalData: asyncNoop,
      showInstallHelp: false,
      installHelpModalRef: { current: null },
      kitToast: "1 item atualizado na receita (Nüwa).",
    } as unknown as React.ComponentProps<typeof AppGlobalModalsAndOverlays>;

    const renderToast = (canUndoAiAction: boolean, isKitToastUndoable: boolean) =>
      renderToStaticMarkup(
        React.createElement(
          ClinicalSessionProvider,
          {
            state: { ...base, activeHospitalBed: null, pendingSusDraft: null, canUndoAiAction },
            actions: controller.actions,
          },
          React.createElement(AppGlobalModalsAndOverlays, {
            ...baseOverlayProps,
            isKitToastUndoable,
          }),
        ),
      );

    expect(renderToast(true, true)).toContain("Desfazer");
    expect(renderToast(true, true)).toContain("min-h-[44px]");
    expect(renderToast(true, false)).not.toContain("Desfazer");
    expect(renderToast(false, true)).not.toContain("Desfazer");
    controller.dispose();
  });
});
