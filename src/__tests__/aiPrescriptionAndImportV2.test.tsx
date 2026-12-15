import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type {
  AiPrescriptionDraftItem,
  DocumentImportCardPayload,
  ExamOrderCardPayload,
  PrescriptionDraftCardPayload,
} from "../../shared/contracts/ai";
import { AiAssistantCardRenderer } from "../components/ai/AiAssistantCards";
import { AiDocumentImportCard } from "../components/ai/AiDocumentImportCard";
import { AiPrescriptionCard } from "../components/ai/AiPrescriptionCard";
import { AiPrescriptionInlineEditor } from "../components/ai/AiPrescriptionSafetyBanners";
import { CANONICAL_MATERIAL_SYMBOLS_SUBSET } from "../components/Icon";
import { ClinicalSessionProvider } from "../contexts/ClinicalSessionContext";
import { PEDIATRIC_MEDICATIONS } from "../data/pediatricMeds";
import {
  createDefaultCertificate,
  createDefaultReferral,
  DEFAULT_DOCTOR,
  DEFAULT_PATIENT,
} from "../hooks/usePrescriptionSession";
import { DEFAULT_LGPD_CONSENT } from "../services/lgpdConsentService";
import type { Patient, PrescriptionItem } from "../types";
import {
  buildEffectiveImportPatient,
  buildReportedResultsHtml,
  classifyImportedExams,
  mergeImportedPatient,
  resolveCardGroundingLabel,
  resolveDurationDays,
  validatePrescriptionDraftCard,
} from "../utils/ai/a2uiClinicalValidator";
import { dataLocalISO } from "../utils/documentoClinico";
import { calculatePediatricDose } from "../utils/doseCalculator";

const NOOP = () => {};

function makeDraftItem(overrides: Partial<AiPrescriptionDraftItem>): AiPrescriptionDraftItem {
  return {
    name: "Dipirona 500 mg",
    activeIngredient: "dipirona",
    presentation: "Comprimido",
    route: "Oral",
    quantity: "1 caixa",
    doseCalculatedText: "500 mg",
    frequencyText: "6/6h",
    scheduleInterval: "6/6h",
    instructions: "Tomar 1 comprimido VO.",
    isContinuous: false,
    ...overrides,
  };
}

function renderWithSession(
  opts: { patient?: Partial<Patient>; prescriptionItems?: PrescriptionItem[] },
  node: React.ReactElement,
): string {
  const patient: Patient = { ...DEFAULT_PATIENT, ...opts.patient };
  return renderToStaticMarkup(
    React.createElement(
      ClinicalSessionProvider,
      {
        state: {
          activeTab: "prescription",
          doctor: DEFAULT_DOCTOR,
          patient,
          activeContext: null,
          prescriptionItems: opts.prescriptionItems ?? [],
          selectedExams: [],
          examIndication: "",
          certificate: createDefaultCertificate(),
          referral: createDefaultReferral(),
          lgpdConsent: { ...DEFAULT_LGPD_CONSENT, aiCloudProcessing: true },
          cloudUser: {
            uid: "doc-1",
            email: "med@prescmed.br",
            displayName: "Dr. Teste",
            photoURL: null,
          },
          activeHospitalBed: null,
          pendingSusDraft: null,
          canUndoAiAction: false,
        },
        actions: {
          setPatient: NOOP,
          setPrescriptionItems: NOOP,
          addPrescriptionItems: NOOP,
          replacePrescriptionItems: NOOP,
          updatePrescriptionItems: NOOP,
          removePrescriptionItems: NOOP,
          setSelectedExams: NOOP,
          mergeExams: NOOP,
          setExamIndication: NOOP,
          setCertificate: NOOP,
          setReferral: NOOP,
          applySusFormDraft: NOOP,
          consumePendingSusDraft: NOOP,
          applyHospitalBedAction: NOOP,
          openScoreCalculator: NOOP,
          setActiveEditorSnapshot: NOOP,
          getActiveEditorSnapshot: () => null,
          undoLastAiAction: NOOP,
          selectTab: NOOP,
          navigateToPrint: NOOP,
          navigateToEditor: NOOP,
          navigateToEditorWithHtml: NOOP,
          openLgpdModal: NOOP,
          showToast: NOOP,
          startNewConsultation: NOOP,
        },
      },
      node,
    ),
  );
}

const EXISTING_RX_ITEM: PrescriptionItem = {
  id: "rx-1",
  name: "Dipirona 500 mg",
  presentation: "Comprimido",
  route: "Oral",
  quantity: "1 caixa",
  doseCalculatedText: "500 mg",
  frequencyText: "6/6h",
  scheduleInterval: "6/6h",
  scheduleTimes: [],
  instructions: "Tomar 1 comprimido VO se dor ou febre.",
  isContinuous: false,
};

const AMOX_CURATED_DRAFT = makeDraftItem({
  name: "Amoxicilina Susp 250 mg/5 mL (Dose Habitual)",
  activeIngredient: "amoxicilina",
  presentation: "50 mg/mL (250 mg/5 mL)",
  quantity: "1 frasco",
  doseCalculatedText: "99 mL (alucinação LLM)",
  frequencyText: "8/8h",
  scheduleInterval: "8/8h",
  durationDays: 10,
  instructions: "Dar 99 mL.",
  pediatricMedId: "amoxicilina-250-habitual",
});

describe("Task 7 — Prescrições Editáveis Inline, Importação Completa Segura & Validador YMYL v2", () => {
  it("1. Pediatria mapeada (curatedPed): inlineEdits NÃO sobrescreve doseCalculatedText/instructions, mas permite quantity e durationDays", () => {
    const curatedAmox = PEDIATRIC_MEDICATIONS.find((m) => m.id === "amoxicilina-250-habitual");
    expect(curatedAmox).toBeDefined();
    if (!curatedAmox) return;

    const expectedCalc = calculatePediatricDose(curatedAmox, 14);
    const validated = validatePrescriptionDraftCard(
      { cardType: "prescription_draft", items: [AMOX_CURATED_DRAFT] },
      { ...DEFAULT_PATIENT, ageText: "4 anos", weightKg: 14, weightMeasuredAtIso: dataLocalISO() },
      {},
      {
        0: {
          doseCalculatedText: "50 mL (tentativa override)",
          instructions: "Dar 50 mL 4/4h (override proibido)",
          quantity: "2 frascos",
          durationDays: 7,
        },
      },
    );

    expect(validated.isPediatric).toBe(true);
    expect(validated.canApply).toBe(true);
    expect(validated.entries[0]?.isPediatricMatched).toBe(true);
    expect(validated.items[0]?.doseCalculatedText).toContain(expectedCalc.volumeText);
    expect(validated.items[0]?.doseCalculatedText).not.toContain("50 mL");
    expect(validated.items[0]?.doseCalculatedText).not.toContain("99 mL");
    expect(validated.items[0]?.instructions).toBe(expectedCalc.formattedPrescriptionText);
    expect(validated.items[0]?.instructions).not.toContain("override proibido");
    expect(validated.items[0]?.quantity).toBe("2 frascos");
    expect(validated.items[0]?.durationDays).toBe(7);
    expect(validated.items[0]?.regimeReceita).toBe("antimicrobiano");

    const adultRes = validatePrescriptionDraftCard(
      {
        cardType: "prescription_draft",
        items: [
          makeDraftItem({
            name: "Losartana 50 mg",
            activeIngredient: "losartana",
            doseCalculatedText: "50 mg",
            frequencyText: "24/24h",
            scheduleInterval: "24/24h",
            isContinuous: true,
          }),
        ],
      },
      { ...DEFAULT_PATIENT, ageText: "58 anos", weightKg: 76 },
      {},
      {
        0: {
          doseCalculatedText: "1.000 mg",
          instructions: "Tomar 7.5 mg VO. Notificação de Receita azul.",
          quantity: "2 caixas",
          durationDays: 30,
        },
      },
    );
    expect(adultRes.items[0]?.doseCalculatedText).toBe("1000 mg");
    expect(adultRes.items[0]?.instructions).toContain("7,5 mg");
    expect(adultRes.items[0]?.instructions).not.toContain("Notificação de Receita");
    expect(adultRes.items[0]?.quantity).toBe("2 caixas");
    expect(adultRes.items[0]?.durationDays).toBe(30);
  });

  it("2. mode 'remove_items' sem peso em pediatria permite canApply=true; 'append'/'replace'/'update_items' seguem bloqueados", () => {
    const pedNoWeight: Patient = { ...DEFAULT_PATIENT, ageText: "4 anos", weightKg: 0 };

    const removeRes = validatePrescriptionDraftCard(
      { cardType: "prescription_draft", mode: "remove_items", removeItemIds: ["rx-1"], items: [] },
      pedNoWeight,
    );
    expect(removeRes.mode).toBe("remove_items");
    expect(removeRes.removeItemIds).toEqual(["rx-1"]);
    expect(removeRes.missingWeightBlock).toBe(false);
    expect(removeRes.canApply).toBe(true);

    expect(
      validatePrescriptionDraftCard(
        { cardType: "prescription_draft", mode: "remove_items", removeItemIds: [], items: [] },
        pedNoWeight,
      ).canApply,
    ).toBe(false);

    const samplePedItem = makeDraftItem({
      targetItemId: "rx-1",
      name: "Paracetamol Gotas",
      activeIngredient: "paracetamol",
      presentation: "200 mg/mL",
      quantity: "1 frasco",
      doseCalculatedText: "14 gotas",
      instructions: "Dar 14 gotas.",
      pediatricMedId: "paracetamol-gotas",
    });

    for (const mode of ["append", "replace", "update_items"] as const) {
      const blocked = validatePrescriptionDraftCard(
        { cardType: "prescription_draft", mode, items: [samplePedItem] },
        pedNoWeight,
        {},
        { 0: { doseCalculatedText: "10 gotas", instructions: "Tentar burlar sem peso" } },
      );
      expect(blocked.missingWeightBlock, mode).toBe(true);
      expect(blocked.canApply, mode).toBe(false);
      expect(blocked.items[0]?.doseCalculatedText, mode).toBe("");
      expect(blocked.items[0]?.instructions, mode).toContain("Peso ausente");
    }
  });

  it("3. groundingSource.kind === 'web_evidence' gera o selo exato 'Baseado em busca web — conferir bula/protocolo'", () => {
    const rxWebCard: PrescriptionDraftCardPayload = {
      cardType: "prescription_draft",
      items: [makeDraftItem({ name: "Omeprazol 20 mg", activeIngredient: "omeprazol" })],
      groundingSource: {
        kind: "web_evidence",
        label: "Diretriz externa",
        reference: "https://www.gov.br/saude",
      },
    };
    expect(resolveCardGroundingLabel(rxWebCard)).toEqual({
      kind: "web_evidence",
      label: "Baseado em busca web — conferir bula/protocolo",
    });

    const examWebCard: ExamOrderCardPayload = {
      cardType: "exam_order",
      exams: [{ name: "TSH", category: "Hormonal", urgency: "routine" }],
      clinicalIndication: "Rastreio tireoidiano",
      groundingSource: { kind: "web_evidence", label: "Busca web" },
    };
    expect(resolveCardGroundingLabel(examWebCard)).toEqual({
      kind: "web_evidence",
      label: "Baseado em busca web — conferir bula/protocolo",
    });

    const rendered = renderWithSession(
      { patient: { ageText: "40 anos", weightKg: 70 } },
      React.createElement(AiPrescriptionCard, { card: rxWebCard }),
    );
    expect(rendered).toContain("Baseado em busca web — conferir bula/protocolo");
  });

  it("4. classifyImportedExams separa estritamente exames com resultSummary em reportedResults (nunca orderableExams)", () => {
    const classified = classifyImportedExams([
      {
        name: "Hemograma Completo",
        category: "Hematologia",
        resultSummary: "Hb 11,4 g/dL",
        dateBr: "10/12/2026",
      },
      { name: "PCR Quantitativa", category: "Bioquímica" },
      { name: "Radiografia de Tórax", category: "Imagem", resultSummary: "   " },
      { name: "   ", resultSummary: "Ignorar vazio" },
    ]);

    expect(classified.reportedResults).toHaveLength(1);
    expect(classified.reportedResults[0]?.name).toBe("Hemograma Completo");
    expect(classified.reportedResults[0]?.resultSummary).toBe("Hb 11,4 g/dL");
    expect(classified.orderableExams.map((e) => e.name)).toEqual([
      "PCR Quantitativa",
      "Radiografia de Tórax",
    ]);
    expect(classified.orderableExams.some((e) => e.name === "Hemograma Completo")).toBe(false);

    const safeHtml = buildReportedResultsHtml(
      "Laudo <script>alert(1)</script>",
      classified.reportedResults,
      "Resumo <b>clínico</b>",
    );
    expect(safeHtml).not.toContain("<script>");
    expect(safeHtml).toContain("&lt;script&gt;");
    expect(safeHtml).toContain("Hb 11,4 g/dL");
  });

  it("5. AiDocumentImportCard aciona HITL #2 alergia, HITL #1 pediatria e 'Sem peso, sem dose' ao importar medicamentos, além de separar resultados laudados", () => {
    const importCard: DocumentImportCardPayload = {
      cardType: "document_import",
      sourceLabel: "Receita Externa + Exames PDF",
      extractedPatient: { name: "Lucas Silva", allergies: [], allergyStatement: "none_reported" },
      extractedMedications: [
        AMOX_CURATED_DRAFT,
        makeDraftItem({
          name: "Clonazepam 2 mg",
          activeIngredient: "clonazepam",
          doseCalculatedText: "2 mg",
          frequencyText: "à noite",
          scheduleInterval: "24/24h",
          instructions: "Tomar 1 comp à noite.",
          isContinuous: true,
        }),
      ],
      extractedExams: [
        { name: "Hemograma Completo", resultSummary: "Hb 11,4 g/dL", dateBr: "12/12/2026" },
        { name: "Urina Tipo I", category: "Laboratorial" },
      ],
      verifiedExcerpts: [
        {
          field: "medication",
          value: "Amoxicilina 250 mg/5 mL",
          sourceQuote: "Amoxicilina 250 mg/5 mL 8/8h",
          isCriticalNumeric: true,
        },
      ],
    };

    const htmlNoWeight = renderWithSession(
      { patient: { ageText: "4 anos", weightKg: 0, allergies: ["Penicilina"] } },
      React.createElement(AiDocumentImportCard, { card: importCard }),
    );
    expect(htmlNoWeight).toContain("Sem peso, sem dose");
    expect(htmlNoWeight).toContain("Alerta Crítico de Alergia");
    expect(htmlNoWeight).toContain("Controle Especial");
    expect(htmlNoWeight).toContain("Antimicrobiano");
    expect(htmlNoWeight).toContain("Conflito de Alergias");
    expect(htmlNoWeight).toContain("Pedidos de Exames");
    expect(htmlNoWeight).toContain("Urina Tipo I");
    expect(htmlNoWeight).toContain("Resultados Laudados");
    expect(htmlNoWeight).toContain("Hb 11,4 g/dL");
    expect(htmlNoWeight).toContain("Editor A4");
    expect(htmlNoWeight).toContain("Encaminhamento");
    expect(htmlNoWeight).toContain('disabled=""');
    expect(htmlNoWeight).not.toContain("focus-visible:outline-none");

    const htmlWithWeightUnmapped = renderWithSession(
      {
        patient: {
          ageText: "4 anos",
          weightKg: 14,
          weightMeasuredAtIso: dataLocalISO(),
          allergies: ["Penicilina"],
        },
      },
      React.createElement(AiAssistantCardRenderer, { card: importCard }),
    );
    expect(htmlWithWeightUnmapped).not.toContain("Sem peso, sem dose");
    expect(htmlWithWeightUnmapped).toContain("Alerta Crítico de Alergia");
    expect(htmlWithWeightUnmapped).toContain("Fármaco fora do catálogo pediátrico curado");
    expect(htmlWithWeightUnmapped).toContain('disabled=""');
  });

  it("6. AiPrescriptionCard renderiza cadeado pediátrico, alternador Adicionar/Substituir, banners update/remove, CTAs A4 e respeita tetos de linhas/ícones", () => {
    const appendHtml = renderWithSession(
      {
        patient: { ageText: "4 anos", weightKg: 14, weightMeasuredAtIso: dataLocalISO() },
        prescriptionItems: [EXISTING_RX_ITEM],
      },
      React.createElement(AiPrescriptionCard, {
        card: { cardType: "prescription_draft", mode: "append", items: [AMOX_CURATED_DRAFT] },
      }),
    );
    expect(appendHtml).toContain("Adicionar");
    expect(appendHtml).toContain("Substituir");
    expect(appendHtml).toContain("Aplicar na Receita");
    expect(appendHtml).toContain("Aplicar e abrir A4");
    expect(appendHtml).toContain("Dose pediátrica travada pelo motor PresCMed");
    expect(appendHtml).toContain('type="checkbox"');

    const updateHtml = renderWithSession(
      { patient: { ageText: "40 anos", weightKg: 70 }, prescriptionItems: [EXISTING_RX_ITEM] },
      React.createElement(AiPrescriptionCard, {
        card: {
          cardType: "prescription_draft",
          mode: "update_items",
          items: [
            makeDraftItem({
              targetItemId: "rx-1",
              name: "Dipirona 1000 mg",
              doseCalculatedText: "1000 mg",
            }),
          ],
        },
      }),
    );
    expect(updateHtml).toContain("Atualização de itens existentes");

    const removeHtml = renderWithSession(
      { patient: { ageText: "4 anos", weightKg: 0 }, prescriptionItems: [EXISTING_RX_ITEM] },
      React.createElement(AiPrescriptionCard, {
        card: {
          cardType: "prescription_draft",
          mode: "remove_items",
          removeItemIds: ["rx-1"],
          items: [],
        },
      }),
    );
    expect(removeHtml).toContain("Remoção de itens da receita");
    expect(removeHtml).toContain("Dipirona 500 mg");
    expect(removeHtml).not.toContain("Sem peso, sem dose");
    expect(removeHtml).not.toContain('disabled=""');

    const allowedIcons = new Set<string>(CANONICAL_MATERIAL_SYMBOLS_SUBSET);
    const lineLimits: Array<[string, number]> = [
      ["src/components/ai/AiPrescriptionCard.tsx", 300],
      ["src/components/ai/AiDocumentImportCard.tsx", 300],
      ["src/components/ai/AiDocumentImportMedsSection.tsx", 300],
      ["src/components/ai/AiPrescriptionSafetyBanners.tsx", 300],
      ["src/components/ai/AiAssistantCards.tsx", 600],
      ["src/utils/ai/a2uiClinicalValidator.ts", 600],
      ["src/utils/ai/a2uiDocumentHelpers.ts", 600],
    ];
    for (const [rel, maxLines] of lineLimits) {
      const content = fs.readFileSync(path.resolve(__dirname, "../..", rel), "utf8");
      expect(content.split(/\r?\n/).length, rel).toBeLessThanOrEqual(maxLines);
      expect(content, rel).not.toContain("focus-visible:outline-none");
      for (const m of content.matchAll(/<Icon\b[^>]*\bname="([a-z0-9_]+)"/g)) {
        expect(allowedIcons.has(m[1]), `${rel} icon ${m[1]}`).toBe(true);
      }
    }
  });

  it("7. Round 1 Audit Fixes: bypass pediátrico em importação, revisão de meds, limpar durationDays e remove_items malformado", () => {
    // Finding 1: DEFAULT_PATIENT (sem idade/peso) + extractedPatient pediátrico (4 anos, sem peso) + med adulto
    const bypassHtml = renderWithSession(
      { patient: { ageText: "", weightKg: 0 } },
      React.createElement(AiDocumentImportCard, {
        card: {
          cardType: "document_import",
          sourceLabel: "Prontuário Externo",
          extractedPatient: { name: "Lucas", ageText: "4 anos" },
          extractedMedications: [
            makeDraftItem({
              name: "Losartana 50 mg",
              activeIngredient: "losartana",
              doseCalculatedText: "50 mg",
            }),
          ],
          verifiedExcerpts: [
            { field: "age", value: "4 anos", sourceQuote: "Paciente Lucas, 4 anos" },
          ],
        },
      }),
    );
    expect(bypassHtml).toContain("Sem peso, sem dose");
    expect(bypassHtml).toContain('disabled=""');
    expect(bypassHtml).toContain("Losartana 50 mg");
    expect(
      buildEffectiveImportPatient(
        { ...DEFAULT_PATIENT, weightKg: 75 },
        { ageText: "4 anos", weightKg: 0 },
        [],
        { applyPatient: true, numericConfirmed: true },
      ).weightKg,
    ).toBe(0);
    expect(
      buildEffectiveImportPatient(
        { ...DEFAULT_PATIENT, weightKg: 75 },
        { ageText: "30 anos", weightKg: 0 },
        [],
        { applyPatient: true, numericConfirmed: true },
      ).weightKg,
    ).toBe(75);
    expect(
      mergeImportedPatient({ ...DEFAULT_PATIENT, weightKg: 18 }, { weightKg: -5 }, []).weightKg,
    ).toBe(18);

    // Finding 2: AiDocumentImportCard exibe nome, dose calculada, instruções e cadeado pediátrico antes de aplicar
    const reviewHtml = renderWithSession(
      { patient: { ageText: "4 anos", weightKg: 14 } },
      React.createElement(AiDocumentImportCard, {
        card: {
          cardType: "document_import",
          sourceLabel: "Receita Pediátrica",
          extractedMedications: [AMOX_CURATED_DRAFT],
          verifiedExcerpts: [{ field: "med", value: "Amoxicilina", sourceQuote: "Amoxicilina" }],
        },
      }),
    );
    expect(reviewHtml).toContain("Amoxicilina Susp 250 mg/5 mL (Dose Habitual)");
    expect(reviewHtml).toContain("Dose pediátrica travada pelo motor PresCMed");
    expect(reviewHtml).not.toContain("99 mL");

    // Finding 3: limpar e redigitar durationDays funciona sem voltar ao valor padrão
    expect(resolveDurationDays("", 10)).toBeUndefined();
    expect(resolveDurationDays(null, 10)).toBeUndefined();
    expect(resolveDurationDays(999, 10)).toBe(365);
    expect(resolveDurationDays(7, 10)).toBe(7);
    const sampleEntry = validatePrescriptionDraftCard(
      { cardType: "prescription_draft", items: [makeDraftItem({ durationDays: 10 })] },
      { ...DEFAULT_PATIENT, ageText: "30 anos", weightKg: 70 },
    ).entries[0];
    expect(sampleEntry).toBeDefined();
    if (sampleEntry) {
      const defaultEditorHtml = renderToStaticMarkup(
        React.createElement(AiPrescriptionInlineEditor, {
          entry: sampleEntry,
          edit: {},
          onUpdate: NOOP,
        }),
      );
      expect(defaultEditorHtml).toMatch(/<input type="number"[^>]*value="10"/);
      const clearedEditorHtml = renderToStaticMarkup(
        React.createElement(AiPrescriptionInlineEditor, {
          entry: sampleEntry,
          edit: { durationDays: "" },
          onUpdate: NOOP,
        }),
      );
      expect(clearedEditorHtml).toMatch(/<input type="number"[^>]*value=""/);
      expect(clearedEditorHtml).not.toContain('value="10"');
    }

    // Finding 4: mode remove_items malformado com items pediátricos e weightKg=0 ignora items totalmente
    const malformedRemove = validatePrescriptionDraftCard(
      {
        cardType: "prescription_draft",
        mode: "remove_items",
        removeItemIds: ["rx-1"],
        items: [makeDraftItem({ name: "Clonazepam 2 mg", activeIngredient: "clonazepam" })],
      },
      { ...DEFAULT_PATIENT, ageText: "4 anos", weightKg: 0, allergies: ["Clonazepam"] },
    );
    expect(malformedRemove.canApply).toBe(true);
    expect(malformedRemove.missingWeightBlock).toBe(false);
    expect(malformedRemove.entries).toEqual([]);
    expect(malformedRemove.items).toEqual([]);
    expect(malformedRemove.allergyConflicts).toEqual([]);
    expect(malformedRemove.hasControleEspecial).toBe(false);
    expect(malformedRemove.hasAntimicrobiano).toBe(false);
  });
});
