import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type {
  ClinicalScoreCardPayload,
  FreeDocumentA4CardPayload,
  HospitalActionCardPayload,
  SusFormDraftCardPayload,
} from "../../shared/contracts/ai";
import { AiAssistantCardRenderer } from "../components/ai/AiAssistantCards";
import {
  ClinicalScoreCardView,
  HospitalActionCardView,
  SusFormDraftCardView,
} from "../components/ai/AiExtendedCards";
import { CANONICAL_MATERIAL_SYMBOLS_SUBSET } from "../components/Icon";
import { SusDocumentsFiller } from "../components/SusDocumentsFiller";
import { ClinicalSessionProvider } from "../contexts/ClinicalSessionContext";
import type { HospitalBedPatientRecord } from "../core/domain/clinicalEntities";
import {
  createDefaultCertificate,
  createDefaultReferral,
  DEFAULT_DOCTOR,
  DEFAULT_PATIENT,
} from "../hooks/usePrescriptionSession";
import { DEFAULT_LGPD_CONSENT } from "../services/lgpdConsentService";
import { storageService } from "../services/storageService";
import type { DoctorProfile, Patient, SusFilledFormData } from "../types";
import { validateFreeDocumentA4Card } from "../utils/ai/a2uiClinicalValidator";
import {
  validateClinicalScoreCard,
  validateHospitalActionCard,
  validateSusFormDraftCard,
} from "../utils/ai/a2uiExtendedValidators";
import {
  clearSusSessionDraft,
  mergeSusDraftIntoSpecificData,
  saveSusSessionDraft,
} from "../utils/susFormSync";

const NOOP = () => {};

const TEST_DOCTOR: DoctorProfile = {
  ...DEFAULT_DOCTOR,
  name: "Dra. Helena Vasconcelos",
  crm: "8842",
  crmState: "RO",
  specialty: "Clínica Médica",
  clinicName: "UBS Central",
};

const TEST_PATIENT: Patient = {
  ...DEFAULT_PATIENT,
  id: "pat-sus-t9",
  name: "Carlos Eduardo Lima",
  documentNumber: "111.222.333-44",
  weightKg: 74,
  gender: "male",
  allergies: [],
};

const TEST_BED = {
  id: "bed-110-15",
  wardAndBed: "110-15",
  wardName: "Enfermaria Clínica 110",
  specialtyTemplate: "enfermaria_clinica",
  patientNameOrInitials: "C.E.L.",
  evolution24h: "Paciente estável nas últimas 24h.",
  pendingItemsList: ["Checar hemocultura", "Solicitar parecer pneumologia"],
  conductList: ["Ceftriaxona 1 g EV 12/12h"],
  updatedAt: 1700000000000,
} as HospitalBedPatientRecord;

const MOCK_ACTIONS = new Proxy(
  { getActiveEditorSnapshot: () => null },
  { get: (target, prop) => (prop in target ? target[prop as keyof typeof target] : NOOP) },
) as unknown as React.ComponentProps<typeof ClinicalSessionProvider>["actions"];

function renderWithSession(
  opts: Partial<
    Pick<
      React.ComponentProps<typeof ClinicalSessionProvider>["state"],
      "activeHospitalBed" | "pendingSusDraft" | "canUndoAiAction"
    >
  >,
  node: React.ReactElement,
): string {
  return renderToStaticMarkup(
    <ClinicalSessionProvider
      state={{
        activeTab: "sus",
        doctor: TEST_DOCTOR,
        patient: TEST_PATIENT,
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
          displayName: "Dra. Helena",
          photoURL: null,
        },
        activeHospitalBed: opts.activeHospitalBed ?? null,
        pendingSusDraft: opts.pendingSusDraft ?? null,
        canUndoAiAction: opts.canUndoAiAction ?? false,
      }}
      actions={MOCK_ACTIONS}
    >
      {node}
    </ClinicalSessionProvider>,
  );
}

describe("Task 9 — 9 Guias SUS (susSemDadosInventados), Editor A4 Revisão, Escores CDSS e Leito Hospitalar", () => {
  beforeEach(() => clearSusSessionDraft());
  afterEach(() => {
    clearSusSessionDraft();
    storageService.removeItem("prescmed_sus_draft");
  });

  const makeSusCard = (
    fields: Record<string, unknown>,
    verifiedExcerpts?: SusFormDraftCardPayload["verifiedExcerpts"],
    docId: SusFormDraftCardPayload["docId"] = "apac_complementar",
  ) =>
    ({
      cardType: "sus_form_draft",
      docId,
      fields,
      ...(verifiedExcerpts ? { verifiedExcerpts } : {}),
    }) as unknown as SusFormDraftCardPayload;

  it("1. validateSusFormDraftCard sem verifiedExcerpts descarta PII e renalCreatinine, preservando campos regulatórios", () => {
    const result = validateSusFormDraftCard(
      makeSusCard({
        patientName: "Falso",
        patientCns: "7000",
        renalCreatinine: "1,2",
        sigtapCode: "02.07.01.006-4",
        cid10Code: "M54.5",
        clinicalJustification: "Justificativa técnica para exame com contraste.",
      }),
    );

    expect(result.docId).toBe("apac_complementar");
    expect(result.canApply).toBe(true);
    expect(result.requiresNumericAck).toBe(false);
    expect(result.strippedFields).toEqual(
      expect.arrayContaining(["patientName", "patientCns", "renalCreatinine"]),
    );
    expect((result.safeFields as Record<string, unknown>).patientName).toBeUndefined();
    expect((result.safeFields as Record<string, unknown>).patientCns).toBeUndefined();
    expect(result.safeFields.renalCreatinine).toBeUndefined();
    expect(result.safeFields.sigtapCode).toBe("02.07.01.006-4");
    expect(result.safeFields.cid10Code).toBe("M54.5");
    expect(result.safeFields.clinicalJustification).toBe(
      "Justificativa técnica para exame com contraste.",
    );
  });

  it("2. validateSusFormDraftCard com verifiedExcerpts literal mantém renalCreatinine e exige requiresNumericAck, rejeitando auto-atesto e aliases de 1 caractere", () => {
    const verifiedCard = makeSusCard(
      {
        patientName: "Falso",
        patientCns: "7000",
        renalCreatinine: "1,2",
        sigtapCode: "02.07.01.006-4",
        cid10Code: "M54.5",
        clinicalJustification: "Justificativa técnica para exame com contraste.",
      },
      [
        {
          field: "renalCreatinine",
          value: "1,2",
          sourceQuote: "Cr 1,2 mg/dL",
          isCriticalNumeric: true,
        },
      ],
    );

    const okRes = validateSusFormDraftCard(verifiedCard);
    expect(okRes.canApply).toBe(true);
    expect(okRes.safeFields.renalCreatinine).toBe("1,2");
    expect(okRes.requiresNumericAck).toBe(true);
    expect(okRes.strippedFields).toEqual(expect.arrayContaining(["patientName", "patientCns"]));
    expect(okRes.strippedFields).not.toContain("renalCreatinine");

    // Adversarial A/B/C: quote sem número (sem auto-atesto), alias de 1 char e erro decimal 10x
    const numberless = validateSusFormDraftCard(
      makeSusCard({ renalCreatinine: "1,2", cid10Code: "M54.5" }, [
        {
          field: "renalCreatinine",
          value: "1,2",
          sourceQuote: "Creatinina normal no prontuário",
          isCriticalNumeric: true,
        },
      ]),
    );
    expect(numberless.safeFields.renalCreatinine).toBeUndefined();
    expect(numberless.strippedFields).toContain("renalCreatinine");
    expect(numberless.requiresNumericAck).toBe(false);

    const oneChar = validateSusFormDraftCard(
      makeSusCard({ renalCreatinine: "1,2", cid10Code: "M54.5" }, [
        { field: "c", value: "1,2", sourceQuote: "Cr 1,2 mg/dL", isCriticalNumeric: true },
      ]),
    );
    expect(oneChar.safeFields.renalCreatinine).toBeUndefined();
    expect(oneChar.strippedFields).toContain("renalCreatinine");

    const decimal10x = validateSusFormDraftCard(
      makeSusCard({ renalCreatinine: "12", cid10Code: "M54.5" }, [
        {
          field: "renalCreatinine",
          value: "12",
          sourceQuote: "Cr 1,2 mg/dL",
          isCriticalNumeric: true,
        },
      ]),
    );
    expect(decimal10x.safeFields.renalCreatinine).toBeUndefined();
    expect(decimal10x.strippedFields).toContain("renalCreatinine");

    const cardHtml = renderWithSession(
      {},
      React.createElement(AiAssistantCardRenderer, { card: verifiedCard }),
    );
    expect(cardHtml).toContain("APAC Laudo Complementar");
    expect(cardHtml).toContain("Sobrescrever campos já preenchidos");
    expect(cardHtml).toContain("Aplicar na Guia SUS");
    expect(cardHtml).toContain("Cr 1,2 mg/dL");
    expect(cardHtml).toContain("susSemDadosInventados");
  });

  it("3. Merge no SusDocumentsFiller respeita overwriteExisting: false (não sobrescreve cid10Code manual) e overwriteExisting: true (atualiza), mantendo compatibilidade standalone", () => {
    const manualData: Partial<SusFilledFormData> = {
      cid10Code: "J06.9",
      cid10Description: "Infecção aguda das vias aéreas superiores",
      sigtapCode: "",
      clinicalJustification: "",
    };

    const incoming: Partial<SusFilledFormData> = {
      cid10Code: "M54.5",
      sigtapCode: "02.07.01.006-4",
      clinicalJustification: "Justificativa regulatória sugerida.",
    };

    // Merge não-destrutivo (padrão)
    const preserved = mergeSusDraftIntoSpecificData(manualData, incoming, undefined, false);
    expect(preserved.cid10Code).toBe("J06.9");
    expect(preserved.sigtapCode).toBe("02.07.01.006-4");
    expect(preserved.clinicalJustification).toBe("Justificativa regulatória sugerida.");

    // Merge com sobrescrita explícita
    const overwritten = mergeSusDraftIntoSpecificData(manualData, incoming, undefined, true);
    expect(overwritten.cid10Code).toBe("M54.5");
    expect(overwritten.sigtapCode).toBe("02.07.01.006-4");

    // Integração em SusDocumentsFiller via pendingSusDraft (overwriteExisting: false vs true)
    saveSusSessionDraft({
      patientId: TEST_PATIENT.id,
      viewMode: "form",
      selectedDocIds: ["apac_complementar"],
      activeFormDocId: "apac_complementar",
      docsSpecificData: {
        apac_complementar: manualData,
      },
      susPatientExtras: {
        patientRaceColor: "",
        patientEthnicity: "",
        patientHeightCm: "",
        patientEmail: "",
      },
      clinicOverride: {},
    });

    const fillerEl = React.createElement(SusDocumentsFiller, {
      darkMode: false,
      doctor: TEST_DOCTOR,
      patient: TEST_PATIENT,
    });
    const htmlNoOverwrite = renderWithSession(
      {
        pendingSusDraft: {
          docId: "apac_complementar",
          fields: incoming,
          overwriteExisting: false,
          createdAt: 1001,
        },
      },
      fillerEl,
    );
    expect(htmlNoOverwrite).toContain("J06.9");
    expect(htmlNoOverwrite).toContain("02.07.01.006-4");

    const htmlOverwrite = renderWithSession(
      {
        pendingSusDraft: {
          docId: "apac_complementar",
          fields: incoming,
          overwriteExisting: true,
          createdAt: 1002,
        },
      },
      fillerEl,
    );
    expect(htmlOverwrite).toContain("M54.5");

    // Standalone sem ClinicalSessionProvider NÃO pode lançar erro
    expect(renderToStaticMarkup(fillerEl)).toContain("sus-documents-filler-hub");
  });

  it("4. validateClinicalScoreCard rejeita calculatorId inexistente e aceita calc_curb65 no catálogo de 114 escores", () => {
    const fakeCard: ClinicalScoreCardPayload = {
      cardType: "clinical_score",
      calculatorId: "calc_inventado",
      acronym: "FAKE",
      name: "Escore Inventado",
      rationale: "Teste adversarial",
    };
    const invalidRes = validateClinicalScoreCard(fakeCard);
    expect(invalidRes.valid).toBe(false);
    expect(invalidRes.canApply).toBe(false);
    expect(invalidRes.errorReason).toBeTruthy();

    const invalidHtml = renderWithSession(
      {},
      React.createElement(ClinicalScoreCardView, { card: fakeCard }),
    );
    expect(invalidHtml).toContain('role="alert"');
    expect(invalidHtml).not.toContain("Abrir Calculadora no Escores");

    const validCard: ClinicalScoreCardPayload = {
      cardType: "clinical_score",
      calculatorId: "calc_curb65",
      acronym: "CURB-65",
      name: "CURB-65 para Pneumonia Adquirida na Comunidade",
      rationale: "Estratificação de gravidade de PAC para decisão de internação.",
      suggestedInputs: { idade: 68, ureia_elevada: true },
    };
    const validRes = validateClinicalScoreCard(validCard);
    expect(validRes.valid).toBe(true);
    expect(validRes.canApply).toBe(true);
    expect(validRes.calculatorId).toBe("calc_curb65");

    const validHtml = renderWithSession(
      {},
      React.createElement(AiAssistantCardRenderer, { card: validCard }),
    );
    expect(validHtml).toContain("CURB-65");
    expect(validHtml).toContain("Abrir Calculadora no Escores");
    expect(validHtml).toContain("68");
  });

  it("5. propose_free_document_a4 com mode: revise_current continua bloqueando receituário médico e redigindo CID-10 em declarações", () => {
    const makeDoc = (
      title: string,
      documentKind: FreeDocumentA4CardPayload["documentKind"],
      sections: FreeDocumentA4CardPayload["sections"],
    ): FreeDocumentA4CardPayload => ({
      cardType: "free_document_a4",
      mode: "revise_current",
      title,
      documentKind,
      sections,
    });

    const rxRes = validateFreeDocumentA4Card(
      makeDoc("Revisão de Receituário Médico", "other", [
        { heading: "Prescrição Médica", paragraphs: ["Amoxicilina 500 mg VO 8/8h por 7 dias."] },
      ]),
    );
    expect(rxRes.blockedAsPrescription).toBe(true);
    expect(rxRes.safeHtml).toBe("");

    const declRes = validateFreeDocumentA4Card(
      makeDoc("Declaração de Comparecimento", "declaration", [
        {
          paragraphs: [
            "Compareceu à consulta médica por quadro compatível com CID-10 J06.9 (F41.1).",
          ],
        },
      ]),
    );
    expect(declRes.blockedAsPrescription).toBe(false);
    expect(declRes.safeHtml).not.toContain("J06.9");
    expect(declRes.safeHtml).not.toContain("F41.1");
    expect(declRes.safeHtml).toContain("[CID OMITIDO — CFM 2.381/2024]");

    const reviseHtml = renderWithSession(
      {},
      React.createElement(AiAssistantCardRenderer, {
        card: makeDoc("Relatório Clínico Revisado", "report", [
          { paragraphs: ["Paciente em acompanhamento ambulatorial regular."] },
        ]),
      }),
    );
    expect(reviseHtml).toContain("Aplicar Revisão no Editor A4");
  });

  it("6. validateHospitalActionCard e HospitalActionCardView validam alterações do leito, bloqueiam cross-patient e renderizam preview + CTA", () => {
    const validCard: HospitalActionCardPayload = {
      cardType: "hospital_action",
      bedId: "bed-110-15",
      wardAndBed: "110-15",
      evolutionAppendText: "Melhora do padrão respiratório com SpO2 96% em ar ambiente.",
      conductUpdateText: "- Manter Ceftriaxona 1.000 mg EV 12/12h",
      addPendingItems: ["Reavaliar PCR amanhã"],
      completePendingItems: ["Checar hemocultura"],
      clinicalRationale: "Atualização pós-visita matinal.",
    };

    const validRes = validateHospitalActionCard(validCard, TEST_BED);
    expect(validRes.canApply).toBe(true);
    expect(validRes.bedMismatch).toBe(false);
    expect(validRes.targetBedId).toBe("bed-110-15");
    expect(validRes.patch.conductUpdateText).toContain("1000 mg");

    const renderedHtml = renderWithSession(
      { activeHospitalBed: TEST_BED },
      React.createElement(AiAssistantCardRenderer, { card: validCard }),
    );
    expect(renderedHtml).toContain("110-15");
    expect(renderedHtml).toContain("Aplicar no Leito");
    expect(renderedHtml).toContain("Reavaliar PCR amanhã");
    expect(renderedHtml).toContain("Checar hemocultura");

    // Cross-patient guard & ação vazia
    const mismatchCard = { ...validCard, bedId: "bed-999-01" };
    expect(validateHospitalActionCard(mismatchCard, TEST_BED).bedMismatch).toBe(true);
    expect(validateHospitalActionCard(mismatchCard, TEST_BED).canApply).toBe(false);
    expect(
      renderWithSession(
        { activeHospitalBed: TEST_BED },
        React.createElement(HospitalActionCardView, { card: mismatchCard }),
      ),
    ).toContain('role="alert"');
    expect(
      validateHospitalActionCard({ cardType: "hospital_action", bedId: "bed-110-15" }, TEST_BED)
        .canApply,
    ).toBe(false);
  });

  it("7. Invariantes arquiteturais: isolamento de chunk ai-assistant, teto <= 600 linhas e glifos canônicos", () => {
    const filesToCheck = [
      "../utils/ai/a2uiExtendedValidators.ts",
      "../components/ai/AiExtendedCards.tsx",
      "../components/ai/AiAssistantCards.tsx",
      "../components/SusDocumentsFiller.tsx",
      "../components/DocumentEditorView.tsx",
    ];
    for (const rel of filesToCheck) {
      const fullPath = path.resolve(__dirname, rel);
      const src = fs.readFileSync(fullPath, "utf8");
      const lines = src.split("\n").length;
      expect(lines, `${rel} excedeu 600 linhas (${lines})`).toBeLessThanOrEqual(600);
      expect(src.toLowerCase(), `${rel} não deve conter 'copiloto'`).not.toContain("copiloto");
    }

    // Isolamento de chunk: SusDocumentsFiller e DocumentEditorView nunca importam src/utils/ai ou src/components/ai
    for (const rel of [
      "../components/SusDocumentsFiller.tsx",
      "../components/DocumentEditorView.tsx",
    ]) {
      const src = fs.readFileSync(path.resolve(__dirname, rel), "utf8");
      expect(src, `${rel} não pode importar utils/ai`).not.toMatch(/from\s+["'][^"']*utils\/ai/);
      expect(src, `${rel} não pode importar components/ai`).not.toMatch(
        /from\s+["'][^"']*components\/ai/,
      );
      expect(src, `${rel} deve usar hook opcional do contexto`).toMatch(
        /useOptionalClinicalSession(?:State|Actions)/,
      );
    }

    // Todos os <Icon name="..." /> em AiExtendedCards.tsx pertencem ao subset canônico
    const extendedCardsSrc = fs.readFileSync(
      path.resolve(__dirname, "../components/ai/AiExtendedCards.tsx"),
      "utf8",
    );
    const canonicalSet = new Set<string>(CANONICAL_MATERIAL_SYMBOLS_SUBSET);
    for (const match of extendedCardsSrc.matchAll(/<Icon\s+name="([^"]+)"/g)) {
      expect(canonicalSet.has(match[1]), `Ícone não canônico: ${match[1]}`).toBe(true);
    }

    // SusFormDraftCardView exportado diretamente funciona
    const directSusHtml = renderWithSession(
      {},
      React.createElement(SusFormDraftCardView, {
        card: makeSusCard(
          { cid10Code: "I10", procedureName: "Consulta Cardiologia" },
          undefined,
          "sisreg_guia",
        ),
      }),
    );
    expect(directSusHtml).toContain("Guia SISREG");
  });

  it("8. Regressões Fix Round 1: dígitos exatos (ano/SINAN), isContrastNeeded em guia virgem, LME vazio e leito ativo obrigatório", () => {
    // (1) Rejeita ano divergente em DUM/sintomas (2020 vs 2026) e SINAN alterado (7034999 vs 7000000)
    const wrongDates = validateSusFormDraftCard(
      makeSusCard(
        {
          gynecologyDum: "15/03/2020",
          symptomsStartDate: "10/01/2020",
          sinanNumber: "7034999",
          cid10Code: "A90",
        },
        [
          { field: "gynecologyDum", value: "15/03/2020", sourceQuote: "DUM 15/03/2026" },
          { field: "symptomsStartDate", value: "10/01/2020", sourceQuote: "Sintomas 10/01/2026" },
          { field: "sinanNumber", value: "7034999", sourceQuote: "SINAN 7000000" },
        ],
        "gal_lacen_geral",
      ),
    );
    expect(wrongDates.safeFields.gynecologyDum).toBeUndefined();
    expect(wrongDates.safeFields.symptomsStartDate).toBeUndefined();
    expect(wrongDates.safeFields.sinanNumber).toBeUndefined();
    expect(wrongDates.strippedFields).toEqual(
      expect.arrayContaining(["gynecologyDum", "symptomsStartDate", "sinanNumber"]),
    );

    const exactOk = validateSusFormDraftCard(
      makeSusCard(
        { gynecologyDum: "15/03/2026", sinanNumber: "7000000" },
        [
          { field: "gynecologyDum", value: "15/03/2026", sourceQuote: "DUM 15/03/2026" },
          { field: "sinanNumber", value: "7000000", sourceQuote: "SINAN 7000000" },
        ],
        "gal_lacen_geral",
      ),
    );
    expect(exactOk.safeFields.gynecologyDum).toBe("15/03/2026");
    expect(exactOk.safeFields.sinanNumber).toBe("7000000");
    expect(exactOk.requiresNumericAck).toBe(true);

    // (2) isContrastNeeded: false aplica em guia virgem (default true), mas respeita edição manual (touched / false)
    expect(
      mergeSusDraftIntoSpecificData(
        { isContrastNeeded: true },
        { isContrastNeeded: false },
        undefined,
        false,
      ).isContrastNeeded,
    ).toBe(false);
    expect(
      mergeSusDraftIntoSpecificData(
        { isContrastNeeded: true },
        { isContrastNeeded: false },
        undefined,
        false,
        new Set<keyof SusFilledFormData>(["isContrastNeeded"]),
      ).isContrastNeeded,
    ).toBe(true);
    expect(
      mergeSusDraftIntoSpecificData(
        { isContrastNeeded: false },
        { isContrastNeeded: true },
        undefined,
        false,
      ).isContrastNeeded,
    ).toBe(false);

    // (3) lmePreviousTreatment/lmeIncapable vazio ("") não entra em safeFields nem gera canApply: true
    const emptyLme = validateSusFormDraftCard(
      makeSusCard({ lmePreviousTreatment: "", lmeIncapable: "" }, undefined, "lme_medicamentos"),
    );
    expect(emptyLme.safeFields.lmePreviousTreatment).toBeUndefined();
    expect(emptyLme.safeFields.lmeIncapable).toBeUndefined();
    expect(emptyLme.canApply).toBe(false);

    // (4) validateHospitalActionCard exige activeBed selecionado mesmo quando card.bedId vem preenchido
    const noBedCard: HospitalActionCardPayload = {
      cardType: "hospital_action",
      bedId: "bed-110-15",
      evolutionAppendText: "Evolução teste.",
    };
    const noActiveBed = validateHospitalActionCard(noBedCard, null);
    expect(noActiveBed.canApply).toBe(false);
    expect(noActiveBed.blockReason).toBeTruthy();
    const noBedHtml = renderWithSession(
      { activeHospitalBed: null },
      React.createElement(HospitalActionCardView, { card: noBedCard }),
    );
    expect(noBedHtml).toContain('role="alert"');
    expect(noBedHtml).not.toContain("Aplicar no Leito");
  });
});
