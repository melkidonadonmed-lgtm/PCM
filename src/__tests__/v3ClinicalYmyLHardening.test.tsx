import type React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { PrescriptionDraftCardPayload } from "../../shared/contracts/ai";
import { applyAgeOrBirthDateInput } from "../components/PatientModal";
import { PediatricCalculator } from "../components/PediatricCalculator";
import { PrintPreview } from "../components/PrintPreview";
import {
  computeHistoricalReprintGuards,
  resolvePrintPreviewSnapshot,
} from "../components/print/HistoricalReprintGuardBanner";
import { EparadaAndScreeningPanel } from "../components/scores/EparadaAndScreeningPanel";
import { ScoreBicInfusionCard } from "../components/scores/ScoreBicInfusionCard";
import {
  resolveScoreboardAgeYears,
  ScoreboardModuleView,
} from "../components/scores/ScoreboardModuleView";
import {
  ClinicalSessionProvider,
  type ClinicalSessionState,
} from "../contexts/ClinicalSessionContext";
import {
  type PatientsWorkspaceContextValue,
  PatientsWorkspaceProvider,
} from "../contexts/PatientsWorkspaceContext";
import type { ClinicalEncounterEntity } from "../core/domain/clinicalEntities";
import { UNIFIED_CLINICAL_PROTOCOLS } from "../data/protocols";
import {
  createDefaultCertificate,
  createDefaultReferral,
  DEFAULT_DOCTOR,
  DEFAULT_PATIENT,
} from "../hooks/usePrescriptionSession";
import { DEFAULT_LGPD_CONSENT } from "../services/lgpdConsentService";
import type { DoctorProfile, Patient, PrescriptionItem, WorkContext } from "../types";
import { validatePrescriptionDraftCard } from "../utils/ai/a2uiClinicalValidator";
import {
  computeAgeDaysFromBirthOrText,
  deriveIsPediatric,
} from "../utils/clinical/pediatricAndIdGuards";
import { formatarDocumentoPreviewTexto } from "../utils/compartilhamentoTexto";
import { dataLocalISO, resolverIdentidade } from "../utils/documentoClinico";
import { calculatePediatricDose } from "../utils/doseCalculator";
import {
  calculateHospitalStayDays,
  calculatePatientAgeYearsFromDate,
} from "../utils/hospital/hospitalEvolutionFormatter";
import { DEFAULT_HOSPITAL_BEDS_SEED } from "../utils/hospital/hospitalMultimodalIngestor";
import { clonePrescriptionModelItems } from "../utils/prescriptionItemCloner";
import {
  buildSelectedProtocolItems,
  getDefaultSelectedMedicationIds,
} from "../utils/protocolPrescriptionBuilder";
import { NOREPINEPHRINE_PROTOCOL } from "../utils/scores/infusionEngine";

const DOCTOR_A: DoctorProfile = {
  ...DEFAULT_DOCTOR,
  name: "Dra. Helena Costa",
  crm: "012345",
  crmState: "SP",
  specialty: "Clínica Médica",
  cityState: "São Paulo - SP",
};

const CLINIC_A: WorkContext = {
  id: "ctx-clinic-a",
  name: "Clínica A",
  sphere: "private",
  clinicName: "Clínica A",
  clinicAddress: "Rua A, 100",
  cityState: "São Paulo - SP",
  logoAlignment: "left",
  logoDataUrl: "data:image/png;base64,CLINICA_A_LOGO",
  createdAt: 1000,
  updatedAt: 1000,
};

const CLINIC_B: WorkContext = {
  id: "ctx-clinic-b",
  name: "Clínica B",
  sphere: "private",
  clinicName: "Clínica B",
  clinicAddress: "Rua B, 200",
  cityState: "Curitiba - PR",
  logoAlignment: "left",
  logoDataUrl: "data:image/png;base64,CLINICA_B_LOGO",
  secondaryLogoDataUrl: "data:image/png;base64,CLINICA_B_LOGO_2",
  createdAt: 2000,
  updatedAt: 2000,
};

const NOOP = () => {};
const MOCK_SESSION_ACTIONS = new Proxy(
  {
    getActiveEditorSnapshot: () => null,
    showToast: vi.fn(),
    openLgpdModal: vi.fn(),
  },
  { get: (target, prop) => (prop in target ? target[prop as keyof typeof target] : NOOP) },
) as unknown as React.ComponentProps<typeof ClinicalSessionProvider>["actions"];

function makePatientsWorkspaceMock(
  overrides: Partial<PatientsWorkspaceContextValue> = {},
): PatientsWorkspaceContextValue {
  return {
    activeEncounterId: "enc-1",
    encounterRevision: 1,
    activeWeightGuard: null,
    todayEncounters: [],
    carryoverEncounters: [],
    clinicPatients: [],
    historicalPreviewEncounter: null,
    setHistoricalPreviewEncounter: vi.fn(),
    pendingClinicSwitchPrompt: null,
    resolveClinicSwitchPrompt: vi.fn(async () => {}),
    switchToEncounter: vi.fn(async () => {}),
    startEncounterForPatient: vi.fn(async () => null),
    addQuickPatientToQueue: vi.fn(async () => null),
    removeQueueEncounter: vi.fn(async () => {}),
    finalizeActiveEncounter: vi.fn(async () => true),
    voidHistoricalEncounter: vi.fn(async () => true),
    confirmActivePediatricWeight: vi.fn(async () => {}),
    switchClinicSafely: vi.fn(async () => {}),
    reloadPatientsAndQueue: vi.fn(async () => {}),
    vaultModalOpen: false,
    setVaultModalOpen: vi.fn(),
    workContexts: [CLINIC_A],
    activeContext: CLINIC_A,
    ...overrides,
  };
}

function renderWithClinicalContexts(
  node: React.ReactElement,
  opts: {
    session?: Partial<ClinicalSessionState>;
    workspace?: Partial<PatientsWorkspaceContextValue>;
  } = {},
): string {
  const state: ClinicalSessionState = {
    activeTab: "prescription",
    doctor: DOCTOR_A,
    patient: { ...DEFAULT_PATIENT, id: "pat-a", name: "Paciente A", weightKg: 70 },
    activeContext: CLINIC_A,
    prescriptionItems: [],
    selectedExams: [],
    examIndication: "",
    certificate: createDefaultCertificate(),
    referral: createDefaultReferral(),
    lgpdConsent: { ...DEFAULT_LGPD_CONSENT, aiCloudProcessing: true },
    cloudUser: null,
    activeHospitalBed: DEFAULT_HOSPITAL_BEDS_SEED[0],
    pendingSusDraft: null,
    canUndoAiAction: false,
    ...opts.session,
  };
  return renderToStaticMarkup(
    <PatientsWorkspaceProvider value={makePatientsWorkspaceMock(opts.workspace)}>
      <ClinicalSessionProvider state={state} actions={MOCK_SESSION_ACTIONS}>
        {node}
      </ClinicalSessionProvider>
    </PatientsWorkspaceProvider>,
  );
}

function isoDaysAgo(days: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() - days);
  return dataLocalISO(dt);
}

describe("Fix Wave A — Clinical YMYL Safety & Inter-Patient Isolation", () => {
  describe("1. Historical 2ª Via, Voided Encounters, CRM/UF, Clinic Logos & Copy/WhatsApp", () => {
    const abxItem: PrescriptionItem = {
      id: "rx-abx-1",
      name: "Amoxicilina 500 mg",
      presentation: "Cápsula",
      route: "Uso Oral",
      quantity: "21 cápsulas",
      doseCalculatedText: "500 mg",
      frequencyText: "8/8h",
      scheduleInterval: "8/8h",
      scheduleTimes: [],
      instructions: "Tomar 1 cápsula VO 8/8h por 7 dias.",
      isContinuous: false,
      regimeReceita: "antimicrobiano",
    };

    const baseHistorical: ClinicalEncounterEntity = {
      id: "enc-hist-1",
      module: "prescription",
      patient: { ...DEFAULT_PATIENT, id: "pat-hist", name: "Maria Histórica", weightKg: 62 },
      patientSnapshot: {
        ...DEFAULT_PATIENT,
        id: "pat-hist",
        name: "Maria Histórica",
        weightKg: 62,
      },
      doctor: DOCTOR_A,
      doctorSnapshot: {
        name: DOCTOR_A.name,
        crm: "12345",
        crmState: "SP",
        specialty: DOCTOR_A.specialty,
        cityState: DOCTOR_A.cityState,
        phone: DOCTOR_A.phone,
        email: DOCTOR_A.email,
      },
      clinicId: CLINIC_A.id,
      clinicSnapshot: {
        id: CLINIC_A.id,
        name: CLINIC_A.name,
        sphere: CLINIC_A.sphere,
        clinicName: CLINIC_A.clinicName,
        clinicAddress: CLINIC_A.clinicAddress,
        cityState: CLINIC_A.cityState,
        logoAlignment: "left",
      },
      dateIso: isoDaysAgo(15),
      startedAt: Date.now() - 15 * 86_400_000,
      updatedAt: Date.now(),
      status: "finalized",
      prescriptionItems: [abxItem],
      selectedExams: [
        { id: "ex-1", category: "Lab", name: "Hemograma", selected: true, urgency: "routine" },
      ],
    };

    it("P0-02/P1-06: bloqueia encontro anulado (voided), normaliza CRM + UF e falha fechado com CRM vazio", () => {
      const voidedEncounter: ClinicalEncounterEntity = {
        ...baseHistorical,
        dateIso: isoDaysAgo(1),
        status: "voided",
        voidReason: "Prescrição emitida em prontuário incorreto",
      };
      const voidGuards = computeHistoricalReprintGuards({
        historical: voidedEncounter,
        items: [abxItem],
        activeDoctorCrm: "012345",
        activeDoctorCrmState: "sp",
        duplicityConfirmed: true,
      });
      expect(voidGuards.isVoided).toBe(true);
      expect(voidGuards.issuerCrmMismatch).toBe(false);
      expect(voidGuards.blockDispensingPrint).toBe(true);

      // UF diferente com mesmo número de CRM deve bloquear
      const ufMismatch = computeHistoricalReprintGuards({
        historical: { ...baseHistorical, dateIso: isoDaysAgo(1) },
        items: [abxItem],
        activeDoctorCrm: "12345",
        activeDoctorCrmState: "RJ",
        duplicityConfirmed: true,
      });
      expect(ufMismatch.issuerCrmMismatch).toBe(true);
      expect(ufMismatch.blockDispensingPrint).toBe(true);

      // Médico ativo sem CRM falha fechado
      const emptyCrm = computeHistoricalReprintGuards({
        historical: { ...baseHistorical, dateIso: isoDaysAgo(1) },
        items: [abxItem],
        activeDoctorCrm: "",
        activeDoctorCrmState: "SP",
        duplicityConfirmed: true,
      });
      expect(emptyCrm.issuerCrmMismatch).toBe(true);
      expect(emptyCrm.blockDispensingPrint).toBe(true);
    });

    it("P1-06: resolvePrintPreviewSnapshot nunca vaza logos da Clínica B sobre 2ª via da Clínica A", () => {
      const snap = resolvePrintPreviewSnapshot({
        historical: baseHistorical,
        doctor: DOCTOR_A,
        patient: DEFAULT_PATIENT,
        prescriptionItems: [],
        exams: [],
        examIndication: "",
        certificate: createDefaultCertificate(),
        referral: createDefaultReferral(),
        activeContext: CLINIC_B,
      });
      expect(snap.effectiveContext?.id).toBe(CLINIC_A.id);
      expect(snap.effectiveContext?.logoDataUrl).toBeUndefined();
      expect(snap.effectiveContext?.secondaryLogoDataUrl).toBeUndefined();
    });

    it("P0-02/P0-03/P1-06: PrintPreview estampa 2 vias na receita vencida, bloqueia anulado e não carimba aba Exames", () => {
      const htmlExpired2Vias = renderToStaticMarkup(
        <PrintPreview
          doctor={DOCTOR_A}
          patient={baseHistorical.patient}
          prescriptionItems={baseHistorical.prescriptionItems}
          exams={baseHistorical.selectedExams}
          examIndication=""
          certificate={createDefaultCertificate()}
          referral={createDefaultReferral()}
          initialDocType="antimicrobial_prescription"
          onBack={vi.fn()}
          historicalEncounter={baseHistorical}
        />,
      );
      const stampCount = (
        htmlExpired2Vias.match(
          /CÓPIA DE PRONTUÁRIO — RECEITA VENCIDA \/ SEM VALOR PARA DISPENSAÇÃO/g,
        ) ?? []
      ).length;
      // 1 no banner + 2 vias na FolhaA4 = pelo menos 3 ocorrências (2 dentro da folha)
      expect(stampCount).toBeGreaterThanOrEqual(3);
      // WhatsApp deve estar desabilitado para receita vencida
      expect(htmlExpired2Vias).toMatch(/<button[^>]*disabled=""[^>]*title="Enviar o texto/);

      // Aba Exames de encontro histórico com antibiótico vencido NÃO deve exibir carimbo RECEITA VENCIDA
      const htmlExamsTab = renderToStaticMarkup(
        <PrintPreview
          doctor={DOCTOR_A}
          patient={baseHistorical.patient}
          prescriptionItems={baseHistorical.prescriptionItems}
          exams={baseHistorical.selectedExams}
          examIndication="Rotina"
          certificate={createDefaultCertificate()}
          referral={createDefaultReferral()}
          initialDocType="exams"
          onBack={vi.fn()}
          historicalEncounter={baseHistorical}
        />,
      );
      expect(htmlExamsTab).not.toContain("RECEITA VENCIDA");

      // Encontro anulado (voided) exibe alerta de anulado + motivo e desabilita Copiar/WhatsApp/PDF/Imprimir
      const voidedEncounter: ClinicalEncounterEntity = {
        ...baseHistorical,
        status: "voided",
        voidReason: "Anulado por troca de homônimo",
        editorDocumentSnapshot: { title: "Doc", contentHtml: "<p>Teste</p>", contentJson: null },
      };
      const htmlVoided = renderToStaticMarkup(
        <PrintPreview
          doctor={DOCTOR_A}
          patient={voidedEncounter.patient}
          prescriptionItems={voidedEncounter.prescriptionItems}
          exams={[]}
          examIndication=""
          certificate={createDefaultCertificate()}
          referral={createDefaultReferral()}
          initialDocType="antimicrobial_prescription"
          onBack={vi.fn()}
          historicalEncounter={voidedEncounter}
        />,
      );
      expect(htmlVoided).toContain(
        "CÓPIA DE PRONTUÁRIO — ATENDIMENTO ANULADO / SEM VALOR CLÍNICO OU PARA DISPENSAÇÃO",
      );
      expect(htmlVoided).toContain("Anulado por troca de homônimo");
      expect(htmlVoided).toMatch(/<button[^>]*disabled=""[^>]*title="Copiar o texto/);
      expect(htmlVoided).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Imprimir a folha"/);
      // Touch target do botão de alternância de documento A4 salvo >= 44px
      expect(htmlVoided).toContain("min-h-[44px]");
    });

    it("P0-03: formatarDocumentoPreviewTexto com historicalNotice omite alegação de validade de 10 dias", () => {
      const identidade = resolverIdentidade(DOCTOR_A, CLINIC_A);
      const txt = formatarDocumentoPreviewTexto({
        isConfigured: true,
        docType: "antimicrobial_prescription",
        emissao: new Date("2026-10-01T12:00:00"),
        identidade,
        patientName: "Maria Histórica",
        patientWeight: 62,
        ehReceita: true,
        itensDaFolha: [abxItem],
        certificate: createDefaultCertificate(),
        referral: createDefaultReferral(),
        exams: [],
        examIndication: "",
        historicalNotice: "[CÓPIA DE PRONTUÁRIO — RECEITA VENCIDA / SEM VALOR PARA DISPENSAÇÃO]",
      });
      expect(txt.startsWith("[CÓPIA DE PRONTUÁRIO — RECEITA VENCIDA")).toBe(true);
      expect(txt).not.toContain("VÁLIDA POR 10 DIAS");
    });
  });

  describe("3. Trava 'Sem peso, sem dose', Idades Compostas, Cloner, Protocolos e Scoreboard", () => {
    it("P1-09: computeAgeDaysFromBirthOrText soma anos+meses+dias com abreviações e deriveIsPediatric não false-positiva adolescente", () => {
      const days14y10d = computeAgeDaysFromBirthOrText(undefined, "14 anos e 10 dias");
      expect(days14y10d).toBeGreaterThanOrEqual(5120);
      expect(days14y10d).toBeLessThanOrEqual(5126);

      const days3y6m = computeAgeDaysFromBirthOrText(undefined, "3 anos e 6 meses");
      expect(days3y6m).toBeGreaterThanOrEqual(1276);
      expect(days3y6m).toBeLessThanOrEqual(1280);

      expect(computeAgeDaysFromBirthOrText(undefined, "4 A")).toBe(1461);
      expect(computeAgeDaysFromBirthOrText(undefined, "4a")).toBe(1461);
      expect(computeAgeDaysFromBirthOrText(undefined, "8m")).toBeGreaterThanOrEqual(240);
      expect(computeAgeDaysFromBirthOrText(undefined, "12d")).toBe(12);

      expect(deriveIsPediatric({ ageText: "14 anos e 2 meses" })).toBe(false);
      expect(deriveIsPediatric({ ageText: "8 meses" })).toBe(true);
      expect(deriveIsPediatric({ ageText: "4 A" })).toBe(true);
    });

    it("P1-09: hospitalEvolutionFormatter usa dataLocalISO() por padrão e formata lactente < 1 ano sem '0 A'", () => {
      const sixMonthsAgo = isoDaysAgo(185);
      const infantLabel = calculatePatientAgeYearsFromDate(sixMonthsAgo);
      expect(infantLabel).not.toBe("0 A");
      expect(infantLabel).toMatch(/m[eê]s|meses|dias?/i);

      const yesterdayIso = isoDaysAgo(1);
      expect(calculateHospitalStayDays(yesterdayIso)).toBe(2);
    });

    it("P3-04: doseCalculator formata mlText sem separador de milhar (useGrouping: false)", () => {
      const res = calculatePediatricDose(
        {
          id: "test-large-ml",
          category: "Teste",
          name: "Solução Teste",
          presentation: "0,1 mg/mL",
          concentrationMgPerMl: 0.1,
          standardDoseMgKg: 10,
          maxDoseMg: 2000,
          unitType: "ml",
          frequency: "24/24h",
          route: "Oral",
          observations: "",
        },
        20,
      );
      expect(res.volumeText).toBe("2000 mL");
      expect(res.volumeText).not.toContain(".");
    });

    it("P1-07: clonePrescriptionModelItems limpa dose pediátrica obsoleta ao clonar para paciente com peso diferente/ausente", () => {
      const pedItem: PrescriptionItem = {
        id: "old-1",
        name: "Amoxicilina 250 mg/5 mL",
        presentation: "Suspensão",
        route: "Oral",
        quantity: "1 frasco",
        doseCalculatedText: "5 mL (250 mg)",
        frequencyText: "8/8h",
        scheduleInterval: "8/8h",
        scheduleTimes: [],
        instructions: "Administrar 5 mL por via oral.",
        isContinuous: false,
        calculatedFromWeight: 15,
        pediatricMedId: "amoxicilina-250-habitual",
      };
      const clonedForNoWeight = clonePrescriptionModelItems([pedItem], {
        ...DEFAULT_PATIENT,
        weightKg: 0,
      });
      expect(clonedForNoWeight[0]?.doseCalculatedText).toBe("");
      expect(clonedForNoWeight[0]?.calculatedFromWeight).toBeUndefined();

      const clonedForDiffWeight = clonePrescriptionModelItems([pedItem], {
        ...DEFAULT_PATIENT,
        weightKg: 22,
      });
      expect(clonedForDiffWeight[0]?.doseCalculatedText).toBe("");
      expect(clonedForDiffWeight[0]?.calculatedFromWeight).toBeUndefined();
    });

    it("P0-07: protocolPrescriptionBuilder nunca seleciona adulto para criança sem peso nem adiciona 'Calcular por peso'", () => {
      const amigdalite = UNIFIED_CLINICAL_PROTOCOLS.find((p) => p.id === "amigdalite-bacteriana")!;
      const pedChildNoWeight: Patient = {
        ...DEFAULT_PATIENT,
        ageText: "4 anos",
        weightKg: 0,
      };
      expect(getDefaultSelectedMedicationIds(amigdalite, 0, pedChildNoWeight)).toEqual([]);
      expect(buildSelectedProtocolItems(amigdalite, ["amox-ped"], 0)).toEqual([]);
    });

    it("P0-07: validatePrescriptionDraftCard bloqueia fail-closed peso pediátrico desatualizado (weightMeasuredAtIso)", () => {
      const card: PrescriptionDraftCardPayload = {
        cardType: "prescription_draft",
        items: [
          {
            name: "Paracetamol Gotas 200 mg/mL",
            activeIngredient: "paracetamol",
            presentation: "Gotas 200 mg/mL",
            route: "Oral",
            quantity: "1 frasco",
            doseCalculatedText: "14 gotas",
            frequencyText: "6/6h",
            scheduleInterval: "6/6h",
            instructions: "Dar 14 gotas.",
            isContinuous: false,
            pediatricMedId: "paracetamol-gotas",
          },
        ],
      };
      const staleChild: Patient = {
        ...DEFAULT_PATIENT,
        ageText: "4 anos",
        weightKg: 16,
        weightMeasuredAtIso: "2025-01-01",
      };
      const res = validatePrescriptionDraftCard(card, staleChild);
      expect(res.missingWeightBlock).toBe(true);
      expect(res.canApply).toBe(false);
    });

    it("P0-07: ScoreBicInfusionCard, EparadaAndScreeningPanel e ScoreboardModuleView não inventam 70 kg/54 anos e bloqueiam sem peso", () => {
      const bicHtml = renderToStaticMarkup(
        <ScoreBicInfusionCard
          protocol={NOREPINEPHRINE_PROTOCOL}
          patientWeightKg={0}
          onAddPrescriptionItem={vi.fn()}
          onSendToA4Editor={vi.fn()}
        />,
      );
      expect(bicHtml).toContain("Sem peso, sem dose");
      expect(bicHtml).not.toContain('value="70"');
      expect(bicHtml).toMatch(/disabled=""[^>]*>[\s\S]*?Prescrever na Receita/);

      expect(resolveScoreboardAgeYears({ ageText: "8 meses" })).toBe(0);
      expect(resolveScoreboardAgeYears({ ageText: "" })).toBeNull();

      const eparadaHtml = renderToStaticMarkup(
        <EparadaAndScreeningPanel
          patientWeightKg={0}
          patientAgeYears={0}
          onWeightChange={vi.fn()}
        />,
      );
      expect(eparadaHtml).toContain("Sem peso, sem dose");
      expect(eparadaHtml).not.toContain('value="70"');
      expect(eparadaHtml).toContain('aria-pressed="true"');

      const sbHtml = renderWithClinicalContexts(
        <ScoreboardModuleView
          patient={{ ...DEFAULT_PATIENT, id: "pat-infant", ageText: "8 meses", weightKg: 0 }}
        />,
      );
      expect(sbHtml).toContain("Scoreboard CDSS");
    });

    it("P0-07: PediatricCalculator exibe alerta e trava Prescrever quando activeWeightGuard está vencido", () => {
      const html = renderWithClinicalContexts(
        <PediatricCalculator
          darkMode={false}
          patient={{
            ...DEFAULT_PATIENT,
            id: "pat-ped",
            name: "Lucas",
            weightKg: 14,
            allergies: ["Dipirona"],
          }}
          onUpdatePatientWeight={vi.fn()}
          onAddPrescriptionItem={vi.fn()}
          onNavigateToPrescription={vi.fn()}
        />,
        {
          workspace: {
            activeWeightGuard: {
              isPediatric: true,
              isStale: true,
              maxAgeDays: 30,
              weightAgeDays: 60,
              requiresConfirmation: true,
              failClosedWeightKg: 0,
              lastRecordedWeightKg: 14,
              reason:
                "Peso registrado há 60 dias (limite pediátrico: 30 dias). Confirme o peso atual.",
            },
          },
        },
      );
      expect(html).toContain("Peso registrado há 60 dias");
      expect(html).toContain("Alergia");
    });

    it("P1-09: applyAgeOrBirthDateInput sincroniza ageText ao editar birthDate e limpa birthDate conflitante", () => {
      const adultPat: Patient = {
        ...DEFAULT_PATIENT,
        birthDate: "10/01/1990",
        ageText: "36 anos",
      };
      const editedToChild = applyAgeOrBirthDateInput(adultPat, "4 anos");
      expect(editedToChild.ageText).toBe("4 anos");
      expect(editedToChild.birthDate).toBe("");

      const withNewBirth = applyAgeOrBirthDateInput(editedToChild, "10/01/2022");
      expect(withNewBirth.birthDate).toBe("10/01/2022");
      expect(withNewBirth.ageText).toContain("4 anos");
    });
  });
});
