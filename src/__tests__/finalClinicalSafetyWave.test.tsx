import fs from "node:fs";
import path from "node:path";
import type React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type {
  AiChatStreamRequest,
  AiSseEvent,
  ExamOrderCardPayload,
  PrescriptionDraftCardPayload,
} from "../../shared/contracts/ai";
import { AiAssistantCardRenderer } from "../components/ai/AiAssistantCards";
import { AiPrescriptionCard } from "../components/ai/AiPrescriptionCard";
import { ClinicalSessionProvider } from "../contexts/ClinicalSessionContext";
import {
  createClinicalSessionBridgeActions,
  type ShowToastOptions,
} from "../contexts/clinicalSessionBridgeHelpers";
import type { HospitalBedPatientRecord } from "../core/domain/clinicalEntities";
import { PEDIATRIC_MEDICATIONS } from "../data/pediatricMeds";
import {
  createDefaultCertificate,
  createDefaultReferral,
  DEFAULT_DOCTOR,
  DEFAULT_PATIENT,
} from "../hooks/usePrescriptionSession";
import { DEFAULT_LGPD_CONSENT } from "../services/lgpdConsentService";
import type { Patient, PrescriptionItem, SusFilledFormData } from "../types";
import {
  buildEffectiveImportPatient,
  mergeImportedPatient,
  resolveCardGroundingLabel,
  validatePrescriptionDraftCard,
} from "../utils/ai/a2uiClinicalValidator";
import {
  validateHospitalActionCard,
  validateSusFormDraftCard,
} from "../utils/ai/a2uiExtendedValidators";
import { buildAnonymousClinicalContext } from "../utils/ai/clinicalContextBuilder";
import { dataLocalISO } from "../utils/documentoClinico";
import { createHospitalBedAiController } from "../utils/hospital/hospitalBedAiController";
import { buildPatientFromHospitalBed } from "../utils/hospital/hospitalBedPatientAdapter";
import { DEFAULT_HOSPITAL_BEDS_SEED } from "../utils/hospital/hospitalMultimodalIngestor";
import { mergeSusDraftIntoSpecificData } from "../utils/susFormSync";

const NOOP = () => {};

const MOCK_ACTIONS = new Proxy(
  { getActiveEditorSnapshot: () => null },
  { get: (target, prop) => (prop in target ? target[prop as keyof typeof target] : NOOP) },
) as unknown as React.ComponentProps<typeof ClinicalSessionProvider>["actions"];

function renderWithSession(
  opts: { patient?: Partial<Patient>; prescriptionItems?: PrescriptionItem[] },
  node: React.ReactElement,
): string {
  return renderToStaticMarkup(
    <ClinicalSessionProvider
      state={{
        activeTab: "hospital",
        doctor: DEFAULT_DOCTOR,
        patient: { ...DEFAULT_PATIENT, ...opts.patient },
        activeContext: null,
        prescriptionItems: opts.prescriptionItems ?? [],
        selectedExams: [],
        examIndication: "",
        certificate: createDefaultCertificate(),
        referral: createDefaultReferral(),
        lgpdConsent: { ...DEFAULT_LGPD_CONSENT, aiCloudProcessing: true },
        cloudUser: {
          uid: "doc-final-wave",
          email: "med@prescmed.br",
          displayName: "Dr. Final",
          photoURL: null,
        },
        activeHospitalBed: null,
        pendingSusDraft: null,
        canUndoAiAction: false,
      }}
      actions={MOCK_ACTIONS}
    >
      {node}
    </ClinicalSessionProvider>,
  );
}

describe("Final Fix Wave — Auditoria YMYL, Isolamento Hospitalar, SUS Exato e Ergonomia Desktop", () => {
  it("C1 — Importação pediátrica (4 anos) com applyPatient=false ou peso adulto obsoleto (75 kg) zera peso e aciona 'Sem peso, sem dose'", () => {
    const adultChart: Patient = {
      ...DEFAULT_PATIENT,
      name: "Roberto Adulto",
      ageText: "48 anos",
      weightKg: 75,
    };

    // Caso (a): 4 anos importado com applyPatient=false ainda carrega idade pediátrica e zera peso 75 kg
    const effUnchecked = buildEffectiveImportPatient(
      adultChart,
      { name: "Lucas Filho", ageText: "4 anos" },
      [],
      { applyPatient: false, numericConfirmed: false },
    );
    expect(effUnchecked.ageText).toBe("4 anos");
    expect(effUnchecked.weightKg).toBe(0);

    // Caso (b): 4 anos sem weightKg com prontuário 75 kg -> JAMAIS calcula dose de 75 kg!
    const effChecked = buildEffectiveImportPatient(
      adultChart,
      { name: "Lucas Filho", ageText: "4 anos" },
      [],
      { applyPatient: true, numericConfirmed: true },
    );
    expect(effChecked.weightKg).toBe(0);

    const validated = validatePrescriptionDraftCard(
      {
        cardType: "prescription_draft",
        mode: "append",
        items: [
          {
            name: "Amoxicilina Susp 250 mg/5 mL (Dose Habitual)",
            activeIngredient: "amoxicilina",
            presentation: "50 mg/mL",
            route: "Oral",
            quantity: "1 frasco",
            doseCalculatedText: "25 mL",
            frequencyText: "8/8h",
            scheduleInterval: "8/8h",
            instructions: "Dar 25 mL 8/8h.",
            isContinuous: false,
            pediatricMedId: "amoxicilina-250-habitual",
          },
        ],
      },
      effChecked,
    );
    expect(validated.isPediatric).toBe(true);
    expect(validated.missingWeightBlock).toBe(true);
    expect(validated.canApply).toBe(false);
    expect(validated.items[0]?.doseCalculatedText).toBe("");

    // mergeImportedPatient também zera peso obsoleto (75 kg) para novo paciente ou pediátrico sem weightKg
    const mergedPed = mergeImportedPatient(
      adultChart,
      { name: "Lucas Filho", ageText: "4 anos" },
      [],
    );
    expect(mergedPed.weightKg).toBe(0);
    const mergedNewAdult = mergeImportedPatient(
      adultChart,
      { name: "Maria Nova", ageText: "32 anos" },
      [],
    );
    expect(mergedNewAdult.weightKg).toBe(0);
  });

  it("C2 — #hospital/ia isola contexto do leito (zero contaminação ambulatorial) e valida alergia/peso do leito em AiPrescriptionCard", async () => {
    const outpatientPatient: Patient = {
      ...DEFAULT_PATIENT,
      name: "Paciente Ambulatorio Externo",
      ageText: "82 anos",
      weightKg: 92,
      allergies: ["Sulfa"],
    };
    const outpatientRx: PrescriptionItem = {
      id: "rx-amb-1",
      name: "Metformina 850 mg",
      presentation: "Comprimido",
      route: "Oral",
      quantity: "1 caixa",
      doseCalculatedText: "850 mg",
      frequencyText: "12/12h",
      scheduleInterval: "12/12h",
      scheduleTimes: [],
      instructions: "Tomar 1 comp 12/12h.",
      isContinuous: true,
    };
    const bed: HospitalBedPatientRecord = {
      ...DEFAULT_HOSPITAL_BEDS_SEED[0],
      id: "bed-iso-1",
      wardAndBed: "202-04",
      ageYearsText: "54 A",
      allergiesText: "Dipirona (urticária documentada em 2019)",
      vitalSignsLatest: { measuredAtIso: "2026-12-14T10:00:00Z", weightKg: 68 },
      chatMessages: [],
    };

    const captured: AiChatStreamRequest[] = [];
    const controller = createHospitalBedAiController({
      getActiveBed: () => bed,
      getSessionContext: () => ({
        isOnline: true,
        cloudUser: { uid: "d1", email: "d@p.br", displayName: "Dr", photoURL: null },
        lgpdConsent: { ...DEFAULT_LGPD_CONSENT, aiCloudProcessing: true },
        patient: outpatientPatient,
        prescriptionItems: [outpatientRx],
        selectedExams: [
          {
            id: "ex-amb-1",
            category: "Lab",
            name: "Hemoglobina Glicada Ambulatorial",
            selected: true,
            urgency: "routine",
          },
        ],
      }),
      onUpdateBed: NOOP,
      runtimeDeps: {
        streamChat: async (payload, onEv: (ev: AiSseEvent) => void) => {
          captured.push(payload);
          onEv({ event: "text_delta", data: { text: "Conduta hospitalar ok." } });
          onEv({ event: "done", data: { finishReason: "stop" } });
        },
        postMultipart: vi.fn(),
      },
    });

    await controller.sendMessage({
      prompt: "Sugerir receita de alta para o leito",
      channel: "bed_copilot",
      reasoningMode: "fast",
    });

    const ctx = captured[0]?.clinicalContext;
    expect(ctx?.patientAgeText).toBe("54 A");
    expect(ctx?.patientWeightKg).toBe(68);
    expect(ctx?.patientAllergies).toEqual(["Dipirona (urticária documentada em 2019)"]);
    expect(ctx?.activePrescriptionItems).toBeUndefined();
    expect(ctx?.selectedExams).toBeUndefined();
    expect(ctx?.activePrescriptionCount).toBe(0);
    const serialized = JSON.stringify(captured[0]);
    expect(serialized).not.toContain("Metformina");
    expect(serialized).not.toContain("Hemoglobina Glicada");
    expect(serialized).not.toContain("Sulfa");
    expect(serialized).not.toContain("82 anos");

    // Também valida buildAnonymousClinicalContext direto quando activeTab === "hospital" com activeHospitalBed
    const directHospitalCtx = buildAnonymousClinicalContext({
      activeTab: "hospital",
      patient: outpatientPatient,
      prescriptionItems: [outpatientRx],
      selectedExams: [
        { id: "e1", category: "Lab", name: "TSH Amb", selected: true, urgency: "routine" },
      ],
      activeHospitalBed: bed,
    });
    expect(directHospitalCtx.patientWeightKg).toBe(68);
    expect(directHospitalCtx.activePrescriptionItems).toBeUndefined();
    expect(directHospitalCtx.selectedExams).toBeUndefined();

    // AiPrescriptionCard com patientOverride do leito detecta alergia de bed.allergiesText mesmo quando paciente ambulatorial não tem alergias
    const dischargeCard: PrescriptionDraftCardPayload = {
      cardType: "prescription_draft",
      items: [
        {
          name: "Dipirona 500 mg",
          activeIngredient: "dipirona",
          presentation: "Comprimido",
          route: "Oral",
          quantity: "1 caixa",
          doseCalculatedText: "500 mg",
          frequencyText: "6/6h",
          scheduleInterval: "6/6h",
          instructions: "Tomar 1 comprimido 6/6h.",
          isContinuous: false,
        },
      ],
    };
    const bedPatient = buildPatientFromHospitalBed(bed);
    const html = renderWithSession(
      { patient: { allergies: [], weightKg: 80, ageText: "40 anos" } },
      <AiAssistantCardRenderer card={dischargeCard} patientOverride={bedPatient} />,
    );
    expect(html).toContain("Alerta Crítico de Alergia");
    expect(html).toContain("Dipirona");

    // Leito pediátrico sem peso bloqueia "Sem peso, sem dose" mesmo se paciente ambulatorial tiver 80 kg
    const pedBed: HospitalBedPatientRecord = {
      ...bed,
      ageYearsText: "4 A",
      birthDateBr: "",
      allergiesText: "Nega alergias",
      vitalSignsLatest: undefined,
    };
    const pedHtml = renderWithSession(
      { patient: { allergies: [], weightKg: 80, ageText: "40 anos" } },
      <AiAssistantCardRenderer
        card={dischargeCard}
        patientOverride={buildPatientFromHospitalBed(pedBed)}
      />,
    );
    expect(pedHtml).toContain("Sem peso, sem dose");
  });

  it("C3 — Validador SUS cliente rejeita transposição DD/MM, repetição de dígito, ano +1 e SINAN adulterado, mas aceita ISO/BR equivalente e SINAN exato", () => {
    const transposed = validateSusFormDraftCard({
      cardType: "sus_form_draft",
      docId: "siscan_citopatologico",
      fields: {
        cid10Code: "N87.0",
        gynecologyDum: "10/03/2025",
        symptomsStartDate: "05/05/2025",
        sinanNumber: "1239999",
      },
      verifiedExcerpts: [
        { field: "gynecologyDum", value: "10/03/2025", sourceQuote: "DUM 03/10/2025" },
        { field: "symptomsStartDate", value: "05/05/2025", sourceQuote: "Início 05/03/2025" },
        { field: "sinanNumber", value: "1239999", sourceQuote: "SINAN 1234567" },
      ],
    });
    expect(transposed.safeFields.gynecologyDum).toBeUndefined();
    expect(transposed.safeFields.symptomsStartDate).toBeUndefined();
    expect(transposed.safeFields.sinanNumber).toBeUndefined();

    const offByOne = validateSusFormDraftCard({
      cardType: "sus_form_draft",
      docId: "gal_lacen_geral",
      fields: { cid10Code: "A90", symptomsStartDate: "10/03/2026", sinanNumber: "1234568" },
      verifiedExcerpts: [
        { field: "symptomsStartDate", value: "10/03/2026", sourceQuote: "Início 10/03/2025" },
        { field: "sinanNumber", value: "1234568", sourceQuote: "SINAN 1234567" },
      ],
    });
    expect(offByOne.safeFields.symptomsStartDate).toBeUndefined();
    expect(offByOne.safeFields.sinanNumber).toBeUndefined();

    const validEquiv = validateSusFormDraftCard({
      cardType: "sus_form_draft",
      docId: "gal_lacen_geral",
      fields: { cid10Code: "A90", symptomsStartDate: "2025-03-10", sinanNumber: "1234567" },
      verifiedExcerpts: [
        { field: "symptomsStartDate", value: "2025-03-10", sourceQuote: "Início 10/03/2025" },
        { field: "sinanNumber", value: "1234567", sourceQuote: "SINAN nº 1234567" },
      ],
    });
    expect(validEquiv.safeFields.symptomsStartDate).toBe("2025-03-10");
    expect(validEquiv.safeFields.sinanNumber).toBe("1234567");
    expect(validEquiv.requiresNumericAck).toBe(true);
  });

  it("I1, I2, I3 e I4 — exam_order sem selo curado falso, bloqueio wardAndBed sem bedId, allowlist PII SUS e durationDays pediátrico refletido em instructions", () => {
    // I1: exam_order com nome de patologia em clinicalIndication NÃO vira Protocolo Curado sem groundingSource explícito
    const examCard: ExamOrderCardPayload = {
      cardType: "exam_order",
      exams: [{ name: "Hemograma Completo", category: "Hematologia", urgency: "routine" }],
      clinicalIndication: "Investigação inicial de Dengue / Pneumonia Adquirida na Comunidade",
    };
    const examGrounding = resolveCardGroundingLabel(examCard);
    expect(examGrounding.kind).toBe("ai_suggestion");
    expect(examGrounding.label).not.toContain("Protocolo Curado");

    // I2: propose_hospital_action omitindo bedId mas com wardAndBed divergente é bloqueado
    const activeBed: HospitalBedPatientRecord = {
      ...DEFAULT_HOSPITAL_BEDS_SEED[0],
      id: "bed-202-04",
      wardAndBed: "202-04",
    };
    const crossWardBlocked = validateHospitalActionCard(
      {
        cardType: "hospital_action",
        wardAndBed: "110-15",
        evolutionAppendText: "Evolução de outro paciente.",
      },
      activeBed,
    );
    expect(crossWardBlocked.canApply).toBe(false);
    expect(crossWardBlocked.bedMismatch).toBe(true);
    expect(crossWardBlocked.blockReason).toContain("110-15");

    const sameWardOk = validateHospitalActionCard(
      {
        cardType: "hospital_action",
        wardAndBed: "202-04",
        evolutionAppendText: "Evolução correta do leito ativo.",
      },
      activeBed,
    );
    expect(sameWardOk.canApply).toBe(true);
    expect(sameWardOk.bedMismatch).toBe(false);

    // I3: mergeSusDraftIntoSpecificData bloqueia chaves PII por allowlist explícita mesmo se chamado diretamente
    const mergedSus = mergeSusDraftIntoSpecificData(
      {},
      {
        sigtapCode: "02.07.01.006-4",
        cid10Code: "M54.5",
        patientChartNumber: "PRONT-PII-999",
        apacResponsibleName: "Nome Responsável PII",
        apacResponsiblePhone: "(69) 99999-0000",
        patientCityIbgeCode: "1100205",
        lmeResponsibleName: "Responsável LME PII",
        patientName: "Paciente PII",
        patientCpf: "123.456.789-00",
      } as Partial<SusFilledFormData>,
      undefined,
      true,
    );
    expect(mergedSus.sigtapCode).toBe("02.07.01.006-4");
    expect(mergedSus.cid10Code).toBe("M54.5");
    expect(mergedSus.patientChartNumber).toBeUndefined();
    expect(mergedSus.apacResponsibleName).toBeUndefined();
    expect(mergedSus.apacResponsiblePhone).toBeUndefined();
    expect(mergedSus.patientCityIbgeCode).toBeUndefined();
    expect(mergedSus.lmeResponsibleName).toBeUndefined();
    expect((mergedSus as Record<string, unknown>).patientName).toBeUndefined();
    expect((mergedSus as Record<string, unknown>).patientCpf).toBeUndefined();

    // I4: pediatria mapeada mantém dose travada e atualiza instructions ao editar ou limpar durationDays
    const azitro = PEDIATRIC_MEDICATIONS.find((m) => m.id === "azitromicina-200");
    expect(azitro).toBeDefined();
    const pedEdited = validatePrescriptionDraftCard(
      {
        cardType: "prescription_draft",
        items: [
          {
            name: azitro?.name ?? "Azitromicina Susp 200 mg/5 mL",
            activeIngredient: "azitromicina",
            presentation: "40 mg/mL",
            route: "Oral",
            quantity: "1 frasco",
            doseCalculatedText: "99 mL (alucinação)",
            frequencyText: "24/24h",
            scheduleInterval: "24/24h",
            durationDays: 5,
            instructions: "Dar 99 mL.",
            isContinuous: false,
            pediatricMedId: "azitromicina-200",
          },
        ],
      },
      { ...DEFAULT_PATIENT, ageText: "5 anos", weightKg: 20, weightMeasuredAtIso: dataLocalISO() },
      {},
      { 0: { durationDays: 3, doseCalculatedText: "88 mL (tentativa override)" } },
    );
    expect(pedEdited.items[0]?.durationDays).toBe(3);
    expect(pedEdited.items[0]?.doseCalculatedText).not.toContain("88 mL");
    expect(pedEdited.items[0]?.doseCalculatedText).not.toContain("99 mL");
    expect(pedEdited.items[0]?.instructions).toContain("por 3 dias.");
    expect(pedEdited.items[0]?.instructions).not.toContain("por 5 dias");

    const pedCleared = validatePrescriptionDraftCard(
      {
        cardType: "prescription_draft",
        items: [
          {
            name: azitro?.name ?? "Azitromicina Susp 200 mg/5 mL",
            activeIngredient: "azitromicina",
            presentation: "40 mg/mL",
            route: "Oral",
            quantity: "1 frasco",
            doseCalculatedText: "",
            frequencyText: "24/24h",
            scheduleInterval: "24/24h",
            durationDays: 5,
            instructions: "",
            isContinuous: false,
            pediatricMedId: "azitromicina-200",
          },
        ],
      },
      { ...DEFAULT_PATIENT, ageText: "5 anos", weightKg: 20, weightMeasuredAtIso: dataLocalISO() },
      {},
      { 0: { durationDays: "" } },
    );
    expect(pedCleared.items[0]?.durationDays).toBeUndefined();
    expect(pedCleared.items[0]?.instructions).not.toContain("por 5 dias");
  });

  it("Items 8, 12 e 13 — Container queries workspace/card sem overflow, toast único undoable e remove_items não-correspondente bloqueado", () => {
    // Item 8: contratos de container query
    const read = (rel: string) => fs.readFileSync(path.resolve(__dirname, "../..", rel), "utf8");
    expect(read("src/components/layout/AppWorkspaceAndModals.tsx")).toContain(
      "@container/workspace",
    );
    expect(read("src/components/PrescriptionBuilder.tsx")).toContain(
      "@[960px]/workspace:grid-cols-12",
    );
    expect(read("src/components/prescription/PrescriptionPreviewColumn.tsx")).toContain(
      "hidden @[960px]/workspace:block",
    );
    expect(read("src/components/prescription/PrescribedItemsList.tsx")).toContain(
      "block @[960px]/workspace:hidden",
    );
    const composerSrc = read("src/components/prescription/MedicationComposerCard.tsx");
    expect(composerSrc).toContain("@[34rem]:grid-cols-[");
    expect(composerSrc).toContain("@[34rem]:col-span-1");
    expect(composerSrc).not.toContain("sm:grid-cols-[");
    expect(composerSrc).not.toContain("sm:col-span-1");

    // Item 12: actions.addPrescriptionItems dispara 1 único toast undoable e não chama params.addPrescriptionItems
    const legacyAddSpy = vi.fn();
    const toasts: Array<{ msg: string; opts?: ShowToastOptions }> = [];
    let items: PrescriptionItem[] = [];
    const bridge = createClinicalSessionBridgeActions({
      getParams: () => ({
        activeTab: "prescription",
        doctor: DEFAULT_DOCTOR,
        patient: DEFAULT_PATIENT,
        activeContext: null,
        prescriptionItems: items,
        selectedExams: [],
        examIndication: "",
        certificate: createDefaultCertificate(),
        referral: createDefaultReferral(),
        lgpdConsent: { ...DEFAULT_LGPD_CONSENT, aiCloudProcessing: true },
        cloudUser: null,
        activeHospitalBed: null,
        setPatient: NOOP,
        setPrescriptionItems: (updater) => {
          items = typeof updater === "function" ? updater(items) : updater;
        },
        addPrescriptionItems: legacyAddSpy,
        setSelectedExams: NOOP,
        setExamIndication: NOOP,
        setCertificate: NOOP,
        setReferral: NOOP,
        updateHospitalBed: NOOP,
        selectTab: NOOP,
        navigateToPrint: NOOP,
        navigateToEditor: NOOP,
        navigateToEditorWithHtml: NOOP,
        openLgpdModal: NOOP,
        showToast: (msg, opts) => toasts.push({ msg, opts }),
        startNewConsultation: NOOP,
      }),
      onCanUndoChange: NOOP,
      onPendingSusDraftChange: NOOP,
    });
    bridge.actions.addPrescriptionItems(
      [
        {
          id: "rx-new",
          name: "Dipirona 500 mg",
          presentation: "Comprimido",
          route: "Oral",
          quantity: "1 caixa",
          doseCalculatedText: "500 mg",
          frequencyText: "6/6h",
          scheduleInterval: "6/6h",
          scheduleTimes: [],
          instructions: "Tomar 1 comp.",
          isContinuous: false,
        },
      ],
      "Nüwa",
    );
    expect(legacyAddSpy).not.toHaveBeenCalled();
    expect(items).toHaveLength(1);
    expect(toasts).toHaveLength(1);
    expect(toasts[0]?.opts?.undoable).toBe(true);
    expect(read("src/components/ai/AiDocumentImportCard.tsx")).toContain(
      "undoable: Boolean(medsValidation && applyMeds)",
    );

    // Item 13: remove_items sem correspondência na receita bloqueia Apply com alerta explícito
    const unmatchedHtml = renderWithSession(
      { prescriptionItems: [] },
      <AiPrescriptionCard
        card={{
          cardType: "prescription_draft",
          mode: "remove_items",
          removeItemIds: ["rx-inexistente"],
          items: [],
        }}
      />,
    );
    expect(unmatchedHtml).toContain(
      "Nenhum item selecionado corresponde a um medicamento ativo na receita atual.",
    );
    expect(unmatchedHtml).toContain('disabled=""');
  });
});
