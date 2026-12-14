import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type {
  DocumentImportCardPayload,
  ExamOrderCardPayload,
  PrescriptionDraftCardPayload,
} from "../../shared/contracts/ai";
import { AiAssistantCardRenderer } from "../components/ai/AiAssistantCards";
import { AiDocumentImportCard } from "../components/ai/AiDocumentImportCard";
import { AiPrescriptionCard } from "../components/ai/AiPrescriptionCard";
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
  buildReportedResultsHtml,
  classifyImportedExams,
  resolveCardGroundingLabel,
  validatePrescriptionDraftCard,
} from "../utils/ai/a2uiClinicalValidator";
import { calculatePediatricDose } from "../utils/doseCalculator";

function renderWithSession(
  opts: {
    patient?: Partial<Patient>;
    prescriptionItems?: PrescriptionItem[];
  },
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
          setPatient: () => {},
          setPrescriptionItems: () => {},
          addPrescriptionItems: () => {},
          replacePrescriptionItems: () => {},
          updatePrescriptionItems: () => {},
          removePrescriptionItems: () => {},
          setSelectedExams: () => {},
          mergeExams: () => {},
          setExamIndication: () => {},
          setCertificate: () => {},
          setReferral: () => {},
          applySusFormDraft: () => {},
          consumePendingSusDraft: () => {},
          applyHospitalBedAction: () => {},
          openScoreCalculator: () => {},
          setActiveEditorSnapshot: () => {},
          getActiveEditorSnapshot: () => null,
          undoLastAiAction: () => {},
          selectTab: () => {},
          navigateToPrint: () => {},
          navigateToEditor: () => {},
          navigateToEditorWithHtml: () => {},
          openLgpdModal: () => {},
          showToast: () => {},
          startNewConsultation: () => {},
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

describe("Task 7 — Prescrições Editáveis Inline, Importação Completa Segura & Validador YMYL v2", () => {
  it("1. Pediatria mapeada (curatedPed): inlineEdits NÃO sobrescreve doseCalculatedText/instructions, mas permite quantity e durationDays", () => {
    const curatedAmox = PEDIATRIC_MEDICATIONS.find((m) => m.id === "amoxicilina-250-habitual");
    expect(curatedAmox).toBeDefined();
    if (!curatedAmox) return;

    const expectedCalc = calculatePediatricDose(curatedAmox, 14);
    const card: PrescriptionDraftCardPayload = {
      cardType: "prescription_draft",
      items: [
        {
          name: "Amoxicilina Susp 250 mg/5 mL (Dose Habitual)",
          activeIngredient: "amoxicilina",
          presentation: "50 mg/mL (250 mg/5 mL)",
          route: "Oral",
          quantity: "1 frasco",
          doseCalculatedText: "99 mL (alucinação LLM)",
          frequencyText: "8/8h",
          scheduleInterval: "8/8h",
          durationDays: 10,
          instructions: "Dar 99 mL.",
          isContinuous: false,
          pediatricMedId: "amoxicilina-250-habitual",
        },
      ],
    };

    const patient14kg: Patient = { ...DEFAULT_PATIENT, ageText: "4 anos", weightKg: 14 };
    const validated = validatePrescriptionDraftCard(
      card,
      patient14kg,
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

    // Adulto permite edição inline de dose/instruções mantendo sanitização YMYL
    const adultRes = validatePrescriptionDraftCard(
      {
        cardType: "prescription_draft",
        items: [
          {
            name: "Losartana 50 mg",
            activeIngredient: "losartana",
            presentation: "Comprimido",
            route: "Oral",
            quantity: "1 caixa",
            doseCalculatedText: "50 mg",
            frequencyText: "24/24h",
            scheduleInterval: "24/24h",
            instructions: "Tomar 1 comp pela manhã.",
            isContinuous: true,
          },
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

    const removeCard: PrescriptionDraftCardPayload = {
      cardType: "prescription_draft",
      mode: "remove_items",
      removeItemIds: ["rx-1"],
      items: [],
    };
    const removeRes = validatePrescriptionDraftCard(removeCard, pedNoWeight);
    expect(removeRes.mode).toBe("remove_items");
    expect(removeRes.removeItemIds).toEqual(["rx-1"]);
    expect(removeRes.missingWeightBlock).toBe(false);
    expect(removeRes.canApply).toBe(true);

    const emptyRemoveRes = validatePrescriptionDraftCard(
      {
        cardType: "prescription_draft",
        mode: "remove_items",
        removeItemIds: [],
        items: [],
      },
      pedNoWeight,
    );
    expect(emptyRemoveRes.canApply).toBe(false);

    const samplePedItem = {
      targetItemId: "rx-1",
      name: "Paracetamol Gotas",
      activeIngredient: "paracetamol",
      presentation: "200 mg/mL",
      route: "Oral",
      quantity: "1 frasco",
      doseCalculatedText: "14 gotas",
      frequencyText: "6/6h",
      scheduleInterval: "6/6h",
      instructions: "Dar 14 gotas.",
      isContinuous: false,
      pediatricMedId: "paracetamol-gotas",
    };

    for (const mode of ["append", "replace", "update_items"] as const) {
      const blocked = validatePrescriptionDraftCard(
        {
          cardType: "prescription_draft",
          mode,
          items: [samplePedItem],
        },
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
      items: [
        {
          name: "Omeprazol 20 mg",
          activeIngredient: "omeprazol",
          presentation: "Cápsula",
          route: "Oral",
          quantity: "1 caixa",
          doseCalculatedText: "20 mg",
          frequencyText: "24/24h",
          scheduleInterval: "24/24h",
          instructions: "1 cápsula em jejum.",
          isContinuous: false,
        },
      ],
      groundingSource: {
        kind: "web_evidence",
        label: "Diretriz externa",
        reference: "https://www.gov.br/saude",
      },
    };
    const rxGrounding = resolveCardGroundingLabel(rxWebCard);
    expect(rxGrounding).toEqual({
      kind: "web_evidence",
      label: "Baseado em busca web — conferir bula/protocolo",
    });

    const examWebCard: ExamOrderCardPayload = {
      cardType: "exam_order",
      exams: [{ name: "TSH", category: "Hormonal", urgency: "routine" }],
      clinicalIndication: "Rastreio tireoidiano",
      groundingSource: { kind: "web_evidence", label: "Busca web" },
    };
    const examGrounding = resolveCardGroundingLabel(examWebCard);
    expect(examGrounding).toEqual({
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

    expect(classified.orderableExams).toHaveLength(2);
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
      extractedPatient: {
        name: "Lucas Silva",
        allergies: [],
        allergyStatement: "none_reported",
      },
      extractedMedications: [
        {
          name: "Amoxicilina Susp 250 mg/5 mL (Dose Habitual)",
          activeIngredient: "amoxicilina",
          presentation: "50 mg/mL (250 mg/5 mL)",
          route: "Oral",
          quantity: "1 frasco",
          doseCalculatedText: "5 mL",
          frequencyText: "8/8h",
          scheduleInterval: "8/8h",
          instructions: "Dar 5 mL 8/8h.",
          isContinuous: false,
          pediatricMedId: "amoxicilina-250-habitual",
        },
        {
          name: "Clonazepam 2 mg",
          activeIngredient: "clonazepam",
          presentation: "Comprimido",
          route: "Oral",
          quantity: "1 caixa",
          doseCalculatedText: "2 mg",
          frequencyText: "à noite",
          scheduleInterval: "24/24h",
          instructions: "Tomar 1 comp à noite.",
          isContinuous: true,
        },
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
      { patient: { ageText: "4 anos", weightKg: 14, allergies: ["Penicilina"] } },
      React.createElement(AiAssistantCardRenderer, { card: importCard }),
    );
    expect(htmlWithWeightUnmapped).not.toContain("Sem peso, sem dose");
    expect(htmlWithWeightUnmapped).toContain("Alerta Crítico de Alergia");
    expect(htmlWithWeightUnmapped).toContain("Fármaco fora do catálogo pediátrico curado");
    expect(htmlWithWeightUnmapped).toContain('disabled=""');
  });

  it("6. AiPrescriptionCard renderiza cadeado pediátrico, alternador Adicionar/Substituir, banners update/remove, CTAs A4 e respeita tetos de linhas/ícones", () => {
    const pedMatchedCard: PrescriptionDraftCardPayload = {
      cardType: "prescription_draft",
      mode: "append",
      items: [
        {
          name: "Amoxicilina Susp 250 mg/5 mL (Dose Habitual)",
          activeIngredient: "amoxicilina",
          presentation: "50 mg/mL",
          route: "Oral",
          quantity: "1 frasco",
          doseCalculatedText: "5 mL",
          frequencyText: "8/8h",
          scheduleInterval: "8/8h",
          instructions: "Dar 5 mL.",
          isContinuous: false,
          pediatricMedId: "amoxicilina-250-habitual",
        },
      ],
    };

    const appendHtml = renderWithSession(
      { patient: { ageText: "4 anos", weightKg: 14 }, prescriptionItems: [EXISTING_RX_ITEM] },
      React.createElement(AiPrescriptionCard, { card: pedMatchedCard }),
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
            {
              targetItemId: "rx-1",
              name: "Dipirona 1000 mg",
              activeIngredient: "dipirona",
              presentation: "Comprimido",
              route: "Oral",
              quantity: "1 caixa",
              doseCalculatedText: "1000 mg",
              frequencyText: "6/6h",
              scheduleInterval: "6/6h",
              instructions: "Tomar 1 comp VO se dor.",
              isContinuous: false,
            },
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
});
