import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { PrescriptionDraftCardPayload } from "../../shared/contracts/ai";
import { AiAssistantCardRenderer } from "../components/ai/AiAssistantCards";
import { ClinicalAiAssistantPanel } from "../components/ai/ClinicalAiAssistantPanel";
import { CANONICAL_MATERIAL_SYMBOLS_SUBSET } from "../components/Icon";
import { AI_BRAND } from "../config/aiBrand";
import { ClinicalSessionProvider } from "../contexts/ClinicalSessionContext";
import {
  createDefaultCertificate,
  createDefaultReferral,
  DEFAULT_DOCTOR,
  DEFAULT_PATIENT,
} from "../hooks/usePrescriptionSession";
import { DEFAULT_LGPD_CONSENT } from "../services/lgpdConsentService";
import type { Patient } from "../types";
import {
  mergePatientAllergiesAppendOnly,
  resolveCardGroundingLabel,
  validateCertificateOrReferralCard,
  validateFreeDocumentA4Card,
  validatePrescriptionDraftCard,
} from "../utils/ai/a2uiClinicalValidator";
import { dataLocalISO } from "../utils/documentoClinico";

function wrapWithProvider(patientOverride: Partial<Patient>, node: React.ReactElement): string {
  const patient: Patient = { ...DEFAULT_PATIENT, ...patientOverride };
  return renderToStaticMarkup(
    React.createElement(
      ClinicalSessionProvider,
      {
        state: {
          activeTab: "presc_comum",
          doctor: DEFAULT_DOCTOR,
          patient,
          activeContext: null,
          prescriptionItems: [],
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

describe("Etapa 4 — Validador Clínico A2UI YMYL, Decisões HITL & UI Mineral Matte", () => {
  it("Pediatria: bloqueia 'Sem peso, sem dose', recalcula catálogo curado e aplica HITL #1 em fármaco fora do catálogo", () => {
    const curatedCard: PrescriptionDraftCardPayload = {
      cardType: "prescription_draft",
      items: [
        {
          name: "Paracetamol Gotas",
          activeIngredient: "paracetamol",
          presentation: "200 mg/mL",
          route: "Oral",
          quantity: "1 frasco",
          doseCalculatedText: "99 gotas (inventada)",
          frequencyText: "6/6h",
          scheduleInterval: "6/6h",
          instructions: "Dar 99 gotas.",
          isContinuous: false,
          pediatricMedId: "paracetamol-gotas",
        },
      ],
    };

    // 1. Sem peso (weightKg = 0) -> bloqueio estrito, nunca cai no clamp de 0,5 kg e não vaza posologia!
    const noWeight = validatePrescriptionDraftCard(curatedCard, {
      ...DEFAULT_PATIENT,
      ageText: "4 anos",
      weightKg: 0,
    });
    expect(noWeight.isPediatric).toBe(true);
    expect(noWeight.missingWeightBlock).toBe(true);
    expect(noWeight.canApply).toBe(false);
    expect(noWeight.items[0]?.doseCalculatedText).toBe("");
    expect(noWeight.items[0]?.instructions).not.toContain("99 gotas");
    expect(noWeight.items[0]?.instructions).toContain("Peso ausente");

    // 1b. Idoso centenário ("100 anos") não é classificado como pediátrico
    const centenarian = validatePrescriptionDraftCard(
      {
        cardType: "prescription_draft",
        items: [
          {
            name: "Losartana 50 mg",
            activeIngredient: "losartana",
            presentation: "Comprimido 50 mg",
            route: "Oral",
            quantity: "1 caixa",
            doseCalculatedText: "50 mg",
            frequencyText: "1x/dia",
            scheduleInterval: "24/24h",
            instructions: "Tomar 1 comprimido ao dia.",
            isContinuous: true,
          },
        ],
      },
      { ...DEFAULT_PATIENT, ageText: "100 anos", weightKg: 0 },
    );
    expect(centenarian.isPediatric).toBe(false);
    expect(centenarian.missingWeightBlock).toBe(false);
    expect(centenarian.canApply).toBe(true);

    // 1c. Troca de concentração pediátrica (Prednisolona 3 mg/mL NÃO pode casar com 1 mg/mL!)
    const pred3MgBlocked = validatePrescriptionDraftCard(
      {
        cardType: "prescription_draft",
        items: [
          {
            name: "Prednisolona Solução Oral 3 mg/mL",
            activeIngredient: "prednisolona",
            presentation: "3 mg/mL",
            route: "Oral",
            quantity: "1 frasco",
            doseCalculatedText: "3,3 mL",
            frequencyText: "1x/dia",
            scheduleInterval: "24/24h",
            instructions: "Dar 3,3 mL.",
            isContinuous: false,
            pediatricMedId: "prednisolona-1mg",
          },
        ],
      },
      { ...DEFAULT_PATIENT, ageText: "2 anos", weightKg: 10, weightMeasuredAtIso: dataLocalISO() },
    );
    expect(pred3MgBlocked.items[0]?.name).toContain("3 mg/mL");
    expect(pred3MgBlocked.items[0]?.calculatedFromWeight).toBe(10);

    const paracetamol100Blocked = validatePrescriptionDraftCard(
      {
        cardType: "prescription_draft",
        items: [
          {
            name: "Paracetamol Gotas 100 mg/mL",
            activeIngredient: "paracetamol",
            presentation: "100 mg/mL",
            route: "Oral",
            quantity: "1 frasco",
            doseCalculatedText: "15 gotas",
            frequencyText: "6/6h",
            scheduleInterval: "6/6h",
            instructions: "Dar 15 gotas.",
            isContinuous: false,
          },
        ],
      },
      { ...DEFAULT_PATIENT, ageText: "2 anos", weightKg: 10, weightMeasuredAtIso: dataLocalISO() },
    );
    expect(paracetamol100Blocked.hasUnmappedPediatricItems).toBe(true);
    expect(paracetamol100Blocked.items[0]?.doseCalculatedText).toBe("");
    expect(paracetamol100Blocked.canApply).toBe(false);

    // 2. Com peso (12 kg) -> recalcula deterministicamente (12 gotas) descartando "99 gotas"
    const withWeight = validatePrescriptionDraftCard(curatedCard, {
      ...DEFAULT_PATIENT,
      ageText: "2 anos",
      weightKg: 12,
      weightMeasuredAtIso: dataLocalISO(),
    });
    expect(withWeight.missingWeightBlock).toBe(false);
    expect(withWeight.canApply).toBe(true);
    expect(withWeight.items[0]?.doseCalculatedText).toContain("12 gotas");

    // 3. HITL #1: fármaco pediátrico fora de PEDIATRIC_MEDICATIONS limpa cálculo LLM e exige dose manual
    const unmappedCard: PrescriptionDraftCardPayload = {
      cardType: "prescription_draft",
      items: [
        {
          name: "Cefaclor Suspensão Oral 250 mg/5 mL",
          activeIngredient: "cefaclor",
          presentation: "Suspensão 250 mg/5 mL",
          route: "Oral",
          quantity: "1 frasco",
          doseCalculatedText: "8 mL VO 12/12h",
          frequencyText: "12/12h",
          scheduleInterval: "12/12h",
          instructions: "Dar 8 mL de 12/12h.",
          isContinuous: false,
          requiresWeightVerification: true,
        },
      ],
    };
    const unmappedBlocked = validatePrescriptionDraftCard(unmappedCard, {
      ...DEFAULT_PATIENT,
      ageText: "5 anos",
      weightKg: 18,
      weightMeasuredAtIso: dataLocalISO(),
    });
    expect(unmappedBlocked.hasUnmappedPediatricItems).toBe(true);
    expect(unmappedBlocked.items[0]?.doseCalculatedText).toBe("");
    expect(unmappedBlocked.items[0]?.instructions).not.toContain("8 mL");
    expect(unmappedBlocked.canApply).toBe(false);

    const unmappedFilled = validatePrescriptionDraftCard(
      unmappedCard,
      { ...DEFAULT_PATIENT, ageText: "5 anos", weightKg: 18, weightMeasuredAtIso: dataLocalISO() },
      { 0: "4 mL VO 12/12h" },
    );
    expect(unmappedFilled.canApply).toBe(true);
    expect(unmappedFilled.items[0]?.doseCalculatedText).toBe("4 mL VO 12/12h");
    expect(unmappedFilled.items[0]?.instructions).toContain("4 mL VO 12/12h");
  });

  it("HITL #2 Alergias (direta e cruzada), Append-Only e escalação sanitária RDC 471 / Portaria 344", () => {
    const rxCard: PrescriptionDraftCardPayload = {
      cardType: "prescription_draft",
      items: [
        {
          name: "Amoxicilina 1.000 mg",
          activeIngredient: "amoxicilina",
          presentation: "Comprimido",
          route: "Oral",
          quantity: "1 caixa",
          doseCalculatedText: "7.5 mg",
          frequencyText: "12/12h",
          scheduleInterval: "12/12h",
          instructions: "Tomar 1 comp VO. Notificação de Receita amarela necessária.",
          isContinuous: false,
        },
        {
          name: "Cefalexina 500 mg",
          activeIngredient: "cefalexina",
          presentation: "Cápsula",
          route: "Oral",
          quantity: "1 caixa",
          doseCalculatedText: "500 mg",
          frequencyText: "6/6h",
          scheduleInterval: "6/6h",
          instructions: "Tomar 1 caps VO.",
          isContinuous: false,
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
          instructions: "1 cp à noite.",
          isContinuous: true,
        },
      ],
    };

    const res = validatePrescriptionDraftCard(rxCard, {
      ...DEFAULT_PATIENT,
      weightKg: 70,
      allergies: ["Penicilina"],
    });

    expect(res.requiresHitlAllergyAck).toBe(true);
    expect(res.allergyConflicts.some((c) => c.severity === "direct")).toBe(true);
    expect(res.allergyConflicts.some((c) => c.severity === "cross_reactivity")).toBe(true);
    expect(res.hasAntimicrobiano).toBe(true);
    expect(res.hasControleEspecial).toBe(true);
    expect(res.items[0]?.regimeReceita).toBe("antimicrobiano");
    expect(res.items[2]?.regimeReceita).toBe("controle_especial");
    expect(res.items[0]?.instructions).not.toContain("Notificação de Receita");
    expect(res.items[0]?.doseCalculatedText).toBe("7,5 mg");

    // Dois cards aplicados em sequência geram IDs distintos e preservam DCB no nome
    const brandOnly = validatePrescriptionDraftCard(
      {
        cardType: "prescription_draft",
        items: [
          {
            name: "Rivotril 2 mg",
            activeIngredient: "clonazepam",
            presentation: "Comprimido",
            route: "Oral",
            quantity: "1 caixa",
            doseCalculatedText: "2 mg",
            frequencyText: "à noite",
            scheduleInterval: "24/24h",
            instructions: "Emitir receita azul.",
            isContinuous: true,
          },
        ],
      },
      { ...DEFAULT_PATIENT, weightKg: 70 },
    );
    expect(brandOnly.items[0]?.id).not.toBe(res.items[0]?.id);
    expect(brandOnly.items[0]?.name.toLowerCase()).toContain("clonazepam");
    expect(brandOnly.items[0]?.instructions).not.toContain("receita azul");

    // Append-Only em importação de alergias
    const merged = mergePatientAllergiesAppendOnly(["Dipirona"], {
      allergyStatement: "none_reported",
      allergies: [],
    });
    expect(merged.mergedAllergies).toEqual(["Dipirona"]);
    expect(merged.allergyConflictWithExisting).toBe(true);
  });

  it("CFM 1.658/2002 (includeCID false + dataLocalISO) e FreeDocumentA4Card (zero HTML bruto & bloqueio de receita)", () => {
    const certRes = validateCertificateOrReferralCard(
      {
        cardType: "certificate_or_referral",
        kind: "certificate",
        daysOff: 2,
        periodText: "por motivo de doença e necessidade de repouso",
        includeCID: false,
        observations: "Paciente em repouso. CID F41.1 / J06.9.",
      },
      { ...DEFAULT_PATIENT, name: "Ana Souza" },
    );
    expect(certRes.kind).toBe("certificate");
    if (certRes.kind === "certificate") {
      expect(certRes.certificate.includeCID).toBe(false);
      expect(certRes.certificate.startDate).toBe(dataLocalISO());
      expect(certRes.certificate.observations).not.toContain("F41.1");
      expect(certRes.certificate.observations).not.toContain("J06.9");
    }

    const blocked = validateFreeDocumentA4Card({
      cardType: "free_document_a4",
      title: "Prescrição Médica Domiciliar",
      documentKind: "other",
      sections: [{ paragraphs: ["Uso oral"] }],
    });
    expect(blocked.blockedAsPrescription).toBe(true);
    expect(
      validateFreeDocumentA4Card({
        cardType: "free_document_a4",
        title: "Receita Médica",
        documentKind: "other",
        sections: [{ paragraphs: ["Uso contínuo"] }],
      }).blockedAsPrescription,
    ).toBe(true);

    const safeDoc = validateFreeDocumentA4Card({
      cardType: "free_document_a4",
      title: "Relatório Médico",
      documentKind: "report",
      sections: [{ paragraphs: ["Paciente <script>alert(1)</script> estável."] }],
    });
    expect(safeDoc.blockedAsPrescription).toBe(false);
    expect(safeDoc.safeHtml).not.toContain("<script>");
    expect(safeDoc.safeHtml).toContain("&lt;script&gt;");

    const grounding = resolveCardGroundingLabel({
      cardType: "exam_order",
      exams: [{ name: "Hemograma", category: "Lab", urgency: "routine" }],
      clinicalIndication: "Pneumonia Comunitária",
    });
    expect(grounding.kind).toBe("ai_suggestion");
  });

  it("UI Mineral Matte respeita .no-print, zero <nav>, ícones canônicos e limite <= 600 linhas", () => {
    const panelHtml = wrapWithProvider(
      { weightKg: 0, ageText: "3 anos", allergies: ["Penicilina"] },
      React.createElement(ClinicalAiAssistantPanel, { isOpen: true, onClose: () => {} }),
    );
    expect(panelHtml).toContain("no-print");
    expect(panelHtml).toContain("z-[60]");
    expect(panelHtml).toContain('data-testid="nuwa-composer-tools-btn"');
    expect(panelHtml).toContain('aria-haspopup="dialog"');
    expect(panelHtml).toContain("disabled:opacity-50");
    expect(panelHtml).not.toContain("focus-visible:outline-none");
    expect(panelHtml).toContain(AI_BRAND.fullTitle);
    expect(panelHtml).toContain('role="dialog"');
    expect(panelHtml).toContain('aria-modal="false"');
    expect(panelHtml).toContain('aria-labelledby="nuwa-assistant-title"');
    expect(panelHtml).toContain("surface-ai-acrylic");
    expect(panelHtml).toContain("min-h-0");
    expect(panelHtml).toContain("text-base");
    expect(panelHtml).toContain("hidden sm:inline-flex");
    expect(panelHtml).not.toContain("<nav");

    const modalsSrc = fs.readFileSync(
      path.resolve(__dirname, "../components/layout/AppGlobalModalsAndOverlays.tsx"),
      "utf8",
    );
    expect(modalsSrc).not.toContain("Copiloto IA");
    expect(modalsSrc).not.toContain("Abrir Copiloto Clínico IA");

    const cardHtml = wrapWithProvider(
      { weightKg: 14, ageText: "4 anos", allergies: ["Penicilina"] },
      React.createElement(AiAssistantCardRenderer, {
        card: {
          cardType: "prescription_draft",
          items: [
            {
              name: "Amoxicilina Suspensão 250 mg/5 mL",
              activeIngredient: "amoxicilina",
              presentation: "Suspensão oral",
              route: "Oral",
              quantity: "1 frasco",
              doseCalculatedText: "5 mL",
              frequencyText: "8/8h",
              scheduleInterval: "8/8h",
              instructions: "Dar 5 mL.",
              isContinuous: false,
            },
          ],
        },
      }),
    );
    expect(cardHtml).toContain("Alerta Crítico de Alergia");
    expect(cardHtml).toContain("Fármaco fora do catálogo pediátrico curado");
    expect(cardHtml).toContain("min-h-[44px]");
    expect(cardHtml).not.toContain("focus-visible:outline-none");

    const cardsSrc = fs.readFileSync(
      path.resolve(__dirname, "../components/ai/AiAssistantCards.tsx"),
      "utf8",
    );
    expect(cardsSrc).toContain('selectTab("referral")');
    expect(cardsSrc).toContain("--ink-warning");
    expect(cardsSrc).not.toContain("focus-visible:outline-none");

    const uiFiles = [
      "src/utils/ai/a2uiAllergySafety.ts",
      "src/utils/ai/a2uiClinicalValidator.ts",
      "src/hooks/useClinicalAiAssistant.ts",
      "src/components/ai/AiAssistantCards.tsx",
      "src/components/ai/ClinicalAiAssistantPanel.tsx",
      "src/components/layout/AppGlobalModalsAndOverlays.tsx",
    ];
    const allowedIcons = new Set<string>(CANONICAL_MATERIAL_SYMBOLS_SUBSET);
    for (const rel of uiFiles) {
      const content = fs.readFileSync(path.resolve(__dirname, "../..", rel), "utf8");
      expect(content.split(/\r?\n/).length, rel).toBeLessThanOrEqual(600);
      for (const m of content.matchAll(/<Icon\b[^>]*\bname="([a-z0-9_]+)"/g)) {
        expect(allowedIcons.has(m[1]), `${rel} icon ${m[1]}`).toBe(true);
      }
    }
  });
});
