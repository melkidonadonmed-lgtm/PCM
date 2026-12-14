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
} from "../utils/ai/clinicalContextBuilder";
import { createPiiRedactionSession } from "../utils/ai/piiRedactor";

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
    setPatient: vi.fn(),
    setPrescriptionItems: vi.fn(),
    addPrescriptionItems: vi.fn(),
    setSelectedExams: vi.fn(),
    setExamIndication: vi.fn(),
    setCertificate: vi.fn(),
    setReferral: vi.fn(),
    selectTab: vi.fn(),
    navigateToPrint: vi.fn(),
    navigateToEditor: vi.fn(),
    navigateToEditorWithHtml: vi.fn(),
    openLgpdModal: vi.fn(),
    showToast: vi.fn(),
    startNewConsultation: vi.fn(),
    ...overrides,
  };
}

function makeHospitalBed(
  overrides: Partial<HospitalBedPatientRecord> = {},
): HospitalBedPatientRecord {
  return {
    id: "bed-110-15",
    wardAndBed: "110-15",
    wardName: "Enfermaria Clínica 110",
    specialtyTemplate: "enfermaria_clinica",
    patientNameOrInitials: "José Carlos Pereira",
    medicalRecordNumber: "PRONT-987654",
    birthDateBr: "14/05/1962",
    ageYearsText: "64 A",
    cns: "700000000000005",
    dihDateBr: "10/12/2026",
    chiefComplaintQp: "Dispneia progressiva há 3 dias",
    diagnosticHypotheses: [
      {
        id: "hd-1",
        codeNumber: "1",
        diseaseAndDate: "Pneumonia Comunitária Grave (10/12/2026)",
        cid10: "J18.9",
        subItems: [
          {
            id: "hd-1-1",
            codeNumber: "1.1",
            diseaseAndDate: "Insuficiência Respiratória (11/12/2026)",
          },
        ],
      },
    ],
    historyPresentIllnessHda: "Paciente José Carlos Pereira admitido via PS.",
    allergiesText: "Dipirona (urticária)",
    serologiesText: "HIV/VDRL não reagentes",
    pastMedicalHistoryHpp: "HAS e DM2",
    familyAndSocialHistory: ["Ex-tabagista"],
    obstetricHistoryApplicable: false,
    obstetricHistoryText: "",
    previousMedicationsAndDevices: [],
    currentMedicationsAndDevices: [
      {
        id: "med-1",
        nameAndDetails: "Ceftriaxona 1g EV 12/12h",
        kind: "medication",
        durationAndDates: "D4",
        status: "em_uso",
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
    imagingExams: [],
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
    physicalExam: {
      geral: "REG, eupneico",
      ssvv: "PA 128/78, FC 88",
      ar: "MV reduzido",
      ac: "RCR 2T BNF",
      membrosEAnexos: "Sem edema",
      customSections: [],
    },
    evolution24h:
      "Paciente José Carlos Pereira (prontuário PRONT-987654, CNS 700000000000005) afebril nas últimas 24h, melhora da dispneia.",
    dietApplicable: true,
    dietDescription: "Dieta branda hipossódica",
    hydrationApplicable: false,
    hydrationDescription: "",
    consultationsList: [],
    pendingItemsList: [
      "Checar hemoculturas do paciente José Carlos Pereira",
      "Reavaliar descalonamento",
    ],
    conductList: ["Manter Ceftriaxona D4", "Solicitar PCR controle amanhã"],
    evolutionHistoryTimeline: [],
    chatMessages: [],
    updatedAt: 1_700_000_000_000,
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

  it("1. updatePrescriptionItems altera apenas itens alvo, registra Undo e undoLastAiAction restaura o array exato (com auto-expiração em 10s)", () => {
    const itemA = makeRxItem("rx-1", "Amoxicilina 500 mg", "500 mg");
    const itemB = makeRxItem("rx-2", "Dipirona 500 mg", "500 mg");
    let items: PrescriptionItem[] = [itemA, itemB];
    let canUndo = false;
    const toasts: string[] = [];

    const controller = createClinicalSessionBridgeActions({
      getParams: () =>
        makeBaseBridgeParams({
          prescriptionItems: items,
          setPrescriptionItems: (updater) => {
            items = typeof updater === "function" ? updater(items) : updater;
          },
          showToast: (m) => toasts.push(m),
        }),
      onCanUndoChange: (next) => {
        canUndo = next;
      },
      onPendingSusDraftChange: vi.fn(),
    });

    controller.actions.updatePrescriptionItems(
      [
        {
          id: "rx-1",
          doseCalculatedText: "875 mg",
          scheduleInterval: "12/12h",
          instructions: "Tomar 875 mg via oral de 12/12h.",
        },
      ],
      "Nüwa",
    );

    expect(items).toHaveLength(2);
    expect(items[0].id).toBe("rx-1");
    expect(items[0].doseCalculatedText).toBe("875 mg");
    expect(items[0].scheduleInterval).toBe("12/12h");
    expect(items[1]).toEqual(itemB);
    expect(canUndo).toBe(true);
    expect(toasts.at(-1)).toContain("Nüwa");

    controller.actions.undoLastAiAction();
    expect(items).toEqual([itemA, itemB]);
    expect(canUndo).toBe(false);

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

  it("2. removePrescriptionItems remove apenas os IDs alvo e undoLastAiAction restaura a receita original na ordem exata", () => {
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

  it("2b. Pontes SUS, Hospital (com Undo), Escores CDSS e Editor Snapshot via ref operam corretamente", () => {
    let bed = makeHospitalBed();
    const pendingDraftHolder: { current: PendingSusDraft | null } = { current: null };
    let canUndo = false;
    const selectSusDoc = vi.fn();
    const openScoreCalculator = vi.fn();
    const updateHospitalBed = vi.fn((updated: HospitalBedPatientRecord) => {
      bed = updated;
    });

    const controller = createClinicalSessionBridgeActions({
      getParams: () =>
        makeBaseBridgeParams({
          activeTab: "hospital",
          hospitalBeds: [bed],
          activeHospitalBedId: bed.id,
          updateHospitalBed,
          selectSusDoc,
          openScoreCalculator,
        }),
      onCanUndoChange: (next) => {
        canUndo = next;
      },
      onPendingSusDraftChange: (draft) => {
        pendingDraftHolder.current = draft;
      },
    });

    const snap: ActiveEditorSnapshot = {
      title: "Relatório Clínico",
      plainText: "Resumo do quadro respiratório sem febre.",
    };
    controller.actions.setActiveEditorSnapshot(snap);
    expect(controller.actions.getActiveEditorSnapshot()).toEqual(snap);

    controller.actions.applySusFormDraft(
      {
        docId: "apac_principal",
        fields: { sigtapCode: "02.07.01.006-4", cid10Code: "M54.5" },
      },
      { overwriteExisting: false },
    );
    expect(selectSusDoc).toHaveBeenCalledWith("apac_principal");
    expect(pendingDraftHolder.current?.docId).toBe("apac_principal");
    expect(pendingDraftHolder.current?.overwriteExisting).toBe(false);
    controller.actions.consumePendingSusDraft();
    expect(pendingDraftHolder.current).toBeNull();

    controller.actions.openScoreCalculator("calc_curb65");
    expect(openScoreCalculator).toHaveBeenCalledWith("calc_curb65");

    const beforeBed = structuredClone(bed);
    const patch: HospitalBedActionPatch = {
      evolutionAppendText: "Saturação 96% em ar ambiente após desmame de O2.",
      conductUpdateText: "Desmamar O2 suplementar",
      addPendingItems: ["Solicitar RX de tórax controle"],
      completePendingItems: ["Reavaliar descalonamento"],
    };
    controller.actions.applyHospitalBedAction(bed.id, patch, "Nüwa");
    expect(bed.evolution24h).toContain("Saturação 96% em ar ambiente");
    expect(bed.conductList).toContain("Desmamar O2 suplementar");
    expect(bed.pendingItemsList).toContain("Solicitar RX de tórax controle");
    expect(bed.pendingItemsList).not.toContain("Reavaliar descalonamento");
    expect(canUndo).toBe(true);

    controller.actions.undoLastAiAction();
    expect(bed).toEqual(beforeBed);
    expect(canUndo).toBe(false);

    controller.dispose();
  });

  it("3. parseSseChunkBuffer reconhece os novos eventos SSE 'status' e 'grounding_warning' e ignora eventos desconhecidos", () => {
    const chunk = [
      'event: status\ndata: {"phase":"web_search","label":"Pesquisando diretrizes oficiais..."}\n\n',
      'event: grounding_warning\ndata: {"message":"2 links não oficiais foram filtrados.","filteredOutCount":2}\n\n',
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
        data: { message: "2 links não oficiais foram filtrados.", filteredOutCount: 2 },
      },
      {
        event: "text_delta",
        data: { text: "Conduta atualizada." },
      },
    ]);
  });

  it("4. buildAnonymousClinicalContext serializa receita, exames, editor e leito com ZERO vazamento de PII/PHI", () => {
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
        regimeReceita: "antimicrobiano",
        instructions:
          "Paciente Mariana Fernandes Souza (tel (11) 98765-4321): tomar 500 mg 1x ao dia por 5 dias.",
      },
    ];

    const exams: ExamItem[] = [
      {
        id: "ex-1",
        category: "Laboratório",
        name: "Hemograma Completo",
        selected: true,
        urgency: "routine",
      },
      {
        id: "ex-2",
        category: "Imagem",
        name: "Radiografia de Tórax PA e Perfil",
        selected: true,
        urgency: "urgent",
      },
    ];

    const editorSnapshot: ActiveEditorSnapshot = {
      title: "Laudo Clínico - Mariana Fernandes Souza",
      plainText:
        "Paciente Mariana Fernandes Souza, CPF 529.982.247-25, CNS 700000000000005, " +
        "mãe Lúcia Helena Fernandes, residente na Rua das Palmeiras, 450, fone (11) 98765-4321. " +
        "Apresenta quadro de sinusite aguda bacteriana (CID J01.9), prescrita Azitromicina 500 mg.",
    };

    const bed = makeHospitalBed();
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

    expect(summary.patientAgeText).toBe("42 anos");
    expect(summary.patientWeightKg).toBe(68);
    expect(summary.patientSex).toBe("F");
    expect(summary.patientAllergies).toEqual(["Penicilina"]);
    expect(summary.activePrescriptionCount).toBe(1);
    expect(summary.activePrescriptionItems?.[0]?.id).toBe("rx-10");
    expect(summary.selectedExams).toHaveLength(2);
    expect(summary.activeDocumentSummary?.kind).toBe("editor_a4");
    expect(summary.activeDocumentSummary?.excerpt).toContain("J01.9");
    expect(summary.activeDocumentSummary?.excerpt).toContain("500 mg");
    expect(summary.activeHospitalBedContext?.wardAndBed).toBe("110-15");
    expect(summary.activeHospitalBedContext?.diagnosticHypotheses?.[0]).toContain("J18.9");
    expect(summary.activeHospitalBedContext?.latestLabDeltas?.[0]).toContain("CR 1,4");
    expect(summary.activeHospitalBedContext?.latestScores?.[0]).toContain("CURB-65");

    const serialized = JSON.stringify(summary);
    const forbiddenTokens = [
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
    ];
    for (const token of forbiddenTokens) {
      expect(serialized, `PII vazado: ${token}`).not.toContain(token);
    }

    const bedOnly = buildAnonymousHospitalBedContext(bed, piiSession, patient);
    const bedSerialized = JSON.stringify(bedOnly);
    expect(bedSerialized).not.toContain("José Carlos");
    expect(bedSerialized).not.toContain("PRONT-987654");
    expect(bedSerialized).not.toContain("700000000000005");
    expect(bedOnly.wardAndBed).toBe("110-15");

    piiSession.dispose();
  });

  it("5. deleteLocalAiSession remove sessão individual mantendo as demais", async () => {
    await clearLocalAiSessions();
    await saveLocalAiSession({
      id: "sess-a",
      title: "Sessão A",
      turns: [],
      createdAt: 100,
      updatedAt: 200,
    });
    await saveLocalAiSession({
      id: "sess-b",
      title: "Sessão B",
      turns: [],
      createdAt: 100,
      updatedAt: 300,
    });

    await deleteLocalAiSession("sess-a");
    const remaining = await listLocalAiSessions();
    expect(remaining.map((s) => s.id)).toEqual(["sess-b"]);
    await clearLocalAiSessions();
  });

  it("6. AppGlobalModalsAndOverlays renderiza botão inline 'Desfazer' (min-h-[36px]) no kitToast apenas quando canUndoAiAction é true", () => {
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
    const overlayProps = {
      darkMode: false,
      doctor: DEFAULT_DOCTOR,
      setDoctor: noop,
      patient: DEFAULT_PATIENT,
      setPatient: noop,
      activeContext: null,
      saveContext: asyncNoop,
      hospitalBeds: [],
      setActiveHospitalBedId: noop,
      setHospitalSubView: noop,
      onSelectProtocolFromPalette: noop,
      setActiveTab: noop,
      isCommandPaletteOpen: false,
      handleCloseCommandPalette: noop,
      handleSelectTab: noop,
      handleSelectSusDocFromPalette: noop,
      handleSelectScoreFromPalette: noop,
      handleUsarMedicamento: noop,
      isPatientModalOpen: false,
      handleOpenPatientModal: noop,
      handleClosePatientModal: noop,
      handleClearPatient: noop,
      isDoctorModalOpen: false,
      handleOpenDoctorModal: noop,
      handleCloseDoctorModal: noop,
      isBackupModalOpen: false,
      handleOpenBackupModal: noop,
      handleCloseBackupModal: noop,
      handleBackupRestored: asyncNoop,
      isLgpdModalOpen: false,
      handleOpenLgpdModal: noop,
      handleCloseLgpdModal: noop,
      lgpdConsent: base.lgpdConsent,
      cloudUser: null,
      handleSaveLgpdPreferences: noop,
      handleAcceptEssentialCookies: noop,
      handleAcceptAllCookies: noop,
      handleSanitizeShiftData: noop,
      handleEraseAllLocalData: asyncNoop,
      showInstallHelp: false,
      closeInstallHelp: noop,
      installHelpModalRef: { current: null },
      kitToast: "1 item atualizado na receita (Nüwa).",
    };

    const renderWithUndo = (canUndoAiAction: boolean) =>
      renderToStaticMarkup(
        React.createElement(
          ClinicalSessionProvider,
          {
            state: {
              ...base,
              activeHospitalBed: null,
              pendingSusDraft: null,
              canUndoAiAction,
            },
            actions: controller.actions,
          },
          React.createElement(AppGlobalModalsAndOverlays, overlayProps),
        ),
      );

    expect(renderWithUndo(true)).toContain("Desfazer");
    expect(renderWithUndo(true)).toContain("min-h-[36px]");
    expect(renderWithUndo(false)).not.toContain("Desfazer");
    controller.dispose();
  });
});
