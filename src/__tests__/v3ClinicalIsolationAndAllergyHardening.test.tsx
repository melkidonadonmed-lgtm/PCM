import type React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type {
  CertificateReferralCardPayload,
  DocumentImportCardPayload,
  HospitalActionCardPayload,
  SusFormDraftCardPayload,
} from "../../shared/contracts/ai";
import { AiAssistantCardRenderer } from "../components/ai/AiAssistantCards";
import { ClinicalAiAssistantPanel } from "../components/ai/ClinicalAiAssistantPanel";
import {
  buildCertificateEditorHtml,
  computeCertificateEndDateIso,
} from "../components/CertificateAndReferral";
import { PrescriptionBuilder } from "../components/PrescriptionBuilder";
import { PrescriptionsAndProtocolsView } from "../components/PrescriptionsAndProtocolsView";
import { PatientQuickCard } from "../components/prescription/PatientQuickCard";
import { AiAssistantUiProvider } from "../contexts/AiAssistantUiContext";
import {
  ClinicalSessionProvider,
  type ClinicalSessionState,
} from "../contexts/ClinicalSessionContext";
import {
  type PatientsWorkspaceContextValue,
  PatientsWorkspaceProvider,
} from "../contexts/PatientsWorkspaceContext";
import type { HospitalBedPatientRecord } from "../core/domain/clinicalEntities";
import {
  createDefaultCertificate,
  createDefaultReferral,
  DEFAULT_DOCTOR,
  DEFAULT_PATIENT,
} from "../hooks/usePrescriptionSession";
import { DEFAULT_LGPD_CONSENT } from "../services/lgpdConsentService";
import { storageService } from "../services/storageService";
import type { DoctorProfile, MedicalCertificate, Patient, WorkContext } from "../types";
import { validateHospitalActionCard } from "../utils/ai/a2uiExtendedValidators";
import {
  detectAllergyConflicts,
  parseAllergiesInputText,
} from "../utils/clinical/allergySafetyCore";
import {
  formatarAtestadoWhatsAppTexto,
  formatarDocumentoPreviewTexto,
} from "../utils/compartilhamentoTexto";
import { resolverIdentidade } from "../utils/documentoClinico";
import {
  isDraftMismatchedForContext,
  resetEditorForPatientSwitch,
} from "../utils/editor/editorDraftSyncHelpers";
import { buildPatientFromHospitalBed } from "../utils/hospital/hospitalBedPatientAdapter";
import {
  createEmptyHospitalBedRecord,
  DEFAULT_HOSPITAL_BEDS_SEED,
  extractStructuredHospitalDataFromRawInput,
  mergeExtractedHospitalDataIntoBed,
} from "../utils/hospital/hospitalMultimodalIngestor";
import { loadSusSessionDraft, SUS_SESSION_DRAFT_STORAGE_KEY } from "../utils/susFormSync";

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
  createdAt: 1000,
  updatedAt: 1000,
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

describe("Fix Wave A (Parte 2) — CFM 2.381/2024, Alergias & Isolamento Inter-Pacientes", () => {
  describe("2. Paridade CFM 2.381/2024 e endDate de Atestado", () => {
    it("P1-12: inclui cláusula expressa CFM 2.381/2024 no WhatsApp/Cópia quando CID autorizado e bloqueia se authorizedByPatient=false", () => {
      const certWithCid: MedicalCertificate = {
        ...createDefaultCertificate(),
        patientName: "João Paciente",
        includeCID: true,
        cid10Code: "J06.9",
        cid10Description: "IVAS",
      };
      const waText = formatarAtestadoWhatsAppTexto(DOCTOR_A, DEFAULT_PATIENT, certWithCid);
      expect(waText).toContain("J06.9");
      expect(waText).toContain(
        "(mediante autorização expressa do(a) paciente — Resolução CFM nº 2.381/2024)",
      );

      const previewText = formatarDocumentoPreviewTexto({
        isConfigured: true,
        docType: "certificate",
        emissao: new Date("2026-12-15T12:00:00"),
        identidade: resolverIdentidade(DOCTOR_A, CLINIC_A),
        patientName: "João Paciente",
        patientWeight: null,
        ehReceita: false,
        itensDaFolha: [],
        certificate: certWithCid,
        referral: createDefaultReferral(),
        exams: [],
        examIndication: "",
      });
      expect(previewText).toContain(
        "(mediante autorização expressa do(a) paciente — Resolução CFM nº 2.381/2024)",
      );

      const deniedCert = { ...certWithCid, authorizedByPatient: false };
      expect(formatarAtestadoWhatsAppTexto(DOCTOR_A, DEFAULT_PATIENT, deniedCert)).not.toContain(
        "J06.9",
      );
      expect(
        formatarDocumentoPreviewTexto({
          isConfigured: true,
          docType: "certificate",
          emissao: new Date("2026-12-15T12:00:00"),
          identidade: resolverIdentidade(DOCTOR_A, CLINIC_A),
          patientName: "João Paciente",
          patientWeight: null,
          ehReceita: false,
          itensDaFolha: [],
          certificate: deniedCert,
          referral: createDefaultReferral(),
          exams: [],
          examIndication: "",
        }),
      ).not.toContain("J06.9");
    });

    it("P2-07: computeCertificateEndDateIso soma validDays inteiros (1 dia hoje -> retorno amanhã) e buildCertificateEditorHtml cita CFM 2.381/2024", () => {
      expect(computeCertificateEndDateIso("2026-12-15", 1)).toBe("2026-12-16");
      expect(computeCertificateEndDateIso("2026-12-15", 3)).toBe("2026-12-18");
      expect(computeCertificateEndDateIso("2026-12-15", 0)).toBe("2026-12-15");

      const htmlWithCid = buildCertificateEditorHtml(DEFAULT_PATIENT, {
        ...createDefaultCertificate(),
        includeCID: true,
        cid10Code: "J06.9",
        cid10Description: "IVAS",
      });
      expect(htmlWithCid).toContain("Resolução CFM nº 2.381/2024");
    });
  });

  describe("4. Segurança de Alergias (Falsos Positivos, Combos BR, Parser Canônico & Append-Only)", () => {
    it("P1-08/P2-06: elimina falso positivo de 'sulfa' em sulfatos, trimetoprima isolada, e cobre combos dipirona + carbapenêmicos", () => {
      expect(
        detectAllergyConflicts(
          [
            { name: "Sulfato Ferroso 40 mg" },
            { name: "Sulfato de Magnésio 50%" },
            { name: "Sulfato de Morfina 10 mg" },
            { name: "Trimetoprima 100 mg" },
          ],
          ["Sulfa"],
        ),
      ).toEqual([]);

      expect(
        detectAllergyConflicts([{ name: "Sulfametoxazol + Trimetoprima (Bactrim)" }], ["Sulfa"]),
      ).toHaveLength(1);

      expect(
        detectAllergyConflicts(
          [{ name: "Dorflex" }, { name: "Neosaldina" }, { name: "Lisador" }, { name: "Benegrip" }],
          ["Dipirona"],
        ),
      ).toHaveLength(4);

      const carbapenemAlert = detectAllergyConflicts(
        [{ name: "Meropenem 1 g EV" }],
        ["Penicilina"],
      );
      expect(carbapenemAlert).toHaveLength(1);
      expect(carbapenemAlert[0]?.severity).toBe("cross_reactivity");

      const cephCross = detectAllergyConflicts(
        [{ name: "Piperacilina + Tazobactam" }, { name: "Oxacilina 500 mg" }],
        ["Cefalexina"],
      );
      expect(cephCross).toHaveLength(2);
    });

    it("P1-08: parseAllergiesInputText filtra NKDA/NDA e preserva exceções após 'exceto'/'salvo'", () => {
      expect(parseAllergiesInputText("Nega alergias exceto Dipirona")).toEqual(["Dipirona"]);
      expect(parseAllergiesInputText("Sem alergias salvo Penicilina / AINEs")).toEqual([
        "Penicilina",
        "AINEs",
      ]);
      expect(parseAllergiesInputText("NKDA; NDA; Nega alergias; Sem alergias")).toEqual([]);
      expect(parseAllergiesInputText("Dipirona / Penicilina\nAINEs")).toEqual([
        "Dipirona",
        "Penicilina",
        "AINEs",
      ]);
    });

    it("P1-08: buildPatientFromHospitalBed valida staleness de peso pediátrico e ingestor preserva alergias append-only", () => {
      const stalePedBed: HospitalBedPatientRecord = {
        ...createEmptyHospitalBedRecord("PED-01", "pediatria"),
        ageYearsText: "4 A",
        vitalSignsLatest: {
          measuredAtIso: "2025-01-01T08:00:00",
          weightKg: 16,
        },
      };
      const adapted = buildPatientFromHospitalBed(stalePedBed);
      expect(adapted.weightKg).toBe(0);

      const bedWithAllergy: HospitalBedPatientRecord = {
        ...createEmptyHospitalBedRecord("110-15"),
        allergiesText: "Dipirona",
      };
      const extraction = extractStructuredHospitalDataFromRawInput("ALERGIAS: Nega alergias");
      const merged = mergeExtractedHospitalDataIntoBed(bedWithAllergy, extraction);
      expect(merged.allergiesText).toContain("Dipirona");
      expect(merged.allergiesText.toLowerCase()).not.toBe("nega alergias");
    });

    it("P1-08: banners ao vivo de conflito de alergia renderizam em PrescriptionBuilder e PrescriptionsAndProtocolsView", () => {
      const allergicPatient: Patient = {
        ...DEFAULT_PATIENT,
        id: "pat-alg",
        name: "Ana Alérgica",
        weightKg: 60,
        allergies: ["Dipirona", "Penicilina"],
      };
      const rxHtml = renderWithClinicalContexts(
        <PrescriptionBuilder
          darkMode={false}
          doctor={DOCTOR_A}
          patient={allergicPatient}
          onUpdatePatient={vi.fn()}
          items={[
            {
              id: "rx-dip",
              name: "Dorflex",
              presentation: "Comprimido",
              route: "Uso Oral",
              quantity: "1 caixa",
              doseCalculatedText: "1 comp",
              frequencyText: "6/6h",
              scheduleInterval: "6/6h",
              scheduleTimes: [],
              instructions: "Tomar 1 comp 6/6h.",
              isContinuous: false,
            },
          ]}
          onUpdateItems={vi.fn()}
          onNavigateToPrint={vi.fn()}
          onOpenPatientModal={vi.fn()}
        />,
      );
      expect(rxHtml).toContain("Dipirona");
      expect(rxHtml).toContain("no-print");

      const protHtml = renderWithClinicalContexts(
        <PrescriptionsAndProtocolsView
          patient={allergicPatient}
          onAddPrescriptionItems={vi.fn()}
          onNavigateToPrescription={vi.fn()}
        />,
      );
      expect(protHtml).toContain("Alerta de alergia");
    });
  });

  describe("5. Isolamento Inter-Pacientes (SUS, Editor A4, Nüwa IA, PatientQuickCard & Hospital)", () => {
    it("P0-06: loadSusSessionDraft rejeita draft vazio ('') quando encounterRevision mudou", () => {
      const spyLoad = vi.spyOn(storageService, "loadItem").mockReturnValue({
        patientId: "",
        encounterRevision: 1,
        viewMode: "form",
        selectedDocIds: ["apac_principal"],
        activeFormDocId: "apac_principal",
        docsSpecificData: { apac_principal: { cid10Code: "J06.9" } },
        susPatientExtras: {
          patientRaceColor: "",
          patientEthnicity: "",
          patientHeightCm: "",
          patientEmail: "",
        },
        clinicOverride: {},
      });
      const spyRemove = vi.spyOn(storageService, "removeItem").mockImplementation(() => {});

      const res = loadSusSessionDraft("", false, { encounterRevision: 2 });
      expect(res).toBeNull();
      expect(spyRemove).toHaveBeenCalledWith(SUS_SESSION_DRAFT_STORAGE_KEY);

      spyLoad.mockRestore();
      spyRemove.mockRestore();
    });

    it("P0-06: isDraftMismatchedForContext detecta encounterId null vs set e patientId divergente; resetEditorForPatientSwitch não dispara auto-save", () => {
      expect(
        isDraftMismatchedForContext({ encounterId: "enc-A", patientId: "pat-A" }, null, "pat-B"),
      ).toBe(true);
      expect(
        isDraftMismatchedForContext(
          { encounterId: undefined, patientId: "pat-A" },
          "enc-B",
          "pat-B",
        ),
      ).toBe(true);
      expect(
        isDraftMismatchedForContext({ encounterId: undefined, patientId: "pat-A" }, null, "pat-B"),
      ).toBe(true);
      expect(
        isDraftMismatchedForContext({ encounterId: "enc-A", patientId: "pat-A" }, "enc-A", "pat-A"),
      ).toBe(false);

      const isDraftRestoredRef = { current: true };
      const saveTimerRef = { current: null as ReturnType<typeof setTimeout> | null };
      let restoredDuringSetContent = true;
      const fakeEditor = {
        isDestroyed: false,
        commands: {
          setContent: () => {
            restoredDuringSetContent = isDraftRestoredRef.current;
          },
        },
      } as unknown as Parameters<typeof resetEditorForPatientSwitch>[0]["editor"];

      resetEditorForPatientSwitch({
        editor: fakeEditor,
        initialContent: "<p></p>",
        buildDefaultHeader: () => ({}),
        setEditorHtml: vi.fn(),
        setHeaderConfig: vi.fn(),
        setSheetOverrides: vi.fn(),
        setCurrentModel: vi.fn(),
        setSaveStatus: vi.fn(),
        setLastSavedTime: vi.fn(),
        isDraftRestoredRef,
        saveTimerRef,
      });
      expect(restoredDuringSetContent).toBe(false);
      expect(isDraftRestoredRef.current).toBe(true);
    });

    it("P0-08/P2-10: cards Nüwa bloqueiam Apply quando originToken diverge, sanitizam CID no preview de atestado, isolam hospital import e atualizam Dexie v5", () => {
      const certCard: CertificateReferralCardPayload = {
        cardType: "certificate_or_referral",
        kind: "certificate",
        includeCID: false,
        daysOff: 2,
        periodText: "por motivo de doença e necessidade de repouso",
        observations: "Paciente com CID-10 J06.9 e quadro gripal F41.1.",
      };
      const certHtml = renderWithClinicalContexts(<AiAssistantCardRenderer card={certCard} />);
      expect(certHtml).not.toContain("J06.9");
      expect(certHtml).not.toContain("F41.1");
      expect(certHtml).toContain("[CID OMITIDO — CFM 2.381/2024]");

      const susCard: SusFormDraftCardPayload = {
        cardType: "sus_form_draft",
        docId: "apac_principal",
        fields: { cid10Code: "M54.5", clinicalJustification: "Lombalgia crônica" },
      };
      const susMismatchHtml = renderWithClinicalContexts(
        <AiAssistantCardRenderer
          card={susCard}
          originToken={{ encounterId: "enc-OLD", revision: 0, patientId: "pat-old" }}
        />,
        { workspace: { activeEncounterId: "enc-NEW", encounterRevision: 2 } },
      );
      expect(susMismatchHtml).toMatch(/<button[^>]*disabled=""[^>]*>[\s\S]*?Aplicar na Guia SUS/);

      const importCard: DocumentImportCardPayload = {
        cardType: "document_import",
        sourceLabel: "Laudo.pdf",
        extractedPatient: { name: "Paciente Leito" },
        verifiedExcerpts: [
          { field: "Nome", value: "Paciente Leito", sourceQuote: "Paciente Leito" },
        ],
      };
      const hospitalImportHtml = renderWithClinicalContexts(
        <AiAssistantCardRenderer
          card={importCard}
          patientOverride={{ ...DEFAULT_PATIENT, id: "bed-110-15", name: "Paciente Leito" }}
        />,
      );
      expect(hospitalImportHtml).toMatch(
        /<button[^>]*disabled=""[^>]*>[\s\S]*?Aplicar Selecionados/,
      );

      const missingRef = validateHospitalActionCard(
        {
          cardType: "hospital_action",
          evolutionAppendText: "Evolução sem identificação de leito.",
        } as HospitalActionCardPayload,
        DEFAULT_HOSPITAL_BEDS_SEED[0],
      );
      expect(missingRef.missingBedReference).toBe(true);
      expect(missingRef.targetBindingWarning).toContain("110-15");

      const panelHtml = renderWithClinicalContexts(
        <AiAssistantUiProvider>
          <ClinicalAiAssistantPanel isOpen={true} onClose={vi.fn()} />
        </AiAssistantUiProvider>,
      );
      expect(panelHtml).toContain("Dexie v5");
      expect(panelHtml).not.toContain("Dexie v4");
    });

    it("P2-10: PatientQuickCard mantém alvo de toque >= 44px no botão 'Confirmar X kg hoje'", () => {
      const html = renderWithClinicalContexts(
        <PatientQuickCard
          patient={{ ...DEFAULT_PATIENT, id: "pat-ped", name: "Lucas", weightKg: 0 }}
          onUpdatePatient={vi.fn()}
          onOpenPatientModal={vi.fn()}
        />,
        {
          workspace: {
            activeWeightGuard: {
              isPediatric: true,
              isStale: true,
              maxAgeDays: 30,
              weightAgeDays: 45,
              requiresConfirmation: true,
              failClosedWeightKg: 0,
              lastRecordedWeightKg: 15,
              reason: "Peso vencido há 45 dias.",
            },
          },
        },
      );
      expect(html).toContain("Confirmar 15 kg hoje");
      expect(html).not.toContain("min-h-[36px]");
    });
  });
});
