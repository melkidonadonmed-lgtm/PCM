import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { buildCommandPaletteV3Options } from "../components/layout/commandPaletteV3Options";
import { DailyQueuePanel } from "../components/patients/DailyQueuePanel";
import { PatientDirectoryPanel } from "../components/patients/PatientDirectoryPanel";
import { PatientsHubView } from "../components/patients/PatientsHubView";
import { SidebarDailyQueuePopover } from "../components/patients/SidebarDailyQueuePopover";
import { PatientQuickCard } from "../components/prescription/PatientQuickCard";
import { ScoreExportAndBedBridgeCard } from "../components/scores/ScoreExportAndBedBridgeCard";
import {
  type PatientsWorkspaceContextValue,
  PatientsWorkspaceProvider,
} from "../contexts/PatientsWorkspaceContext";
import type { ClinicalEncounterEntity } from "../core/domain/clinicalEntities";
import {
  evaluateHistoricalPrescriptionValidity,
  mergeOutpatientIntoPatientEntity,
  toOutpatientPatient,
} from "../core/domain/patientAdapters";
import { evaluatePediatricWeightStatus, type PatientEntity } from "../core/domain/patientDomain";
import {
  createInMemoryPatientEncounterBackend,
  PatientEncounterStore,
} from "../core/storage/patientEncounterStore";
import { DEFAULT_DOCTOR, DEFAULT_PATIENT } from "../hooks/usePrescriptionSession";
import type { WorkContext } from "../types";

const CLINIC_A: WorkContext = {
  id: "ctx-a",
  name: "Clínica A",
  sphere: "private",
  clinicName: "Clínica A",
  clinicAddress: "Rua A, 10",
  logoAlignment: "left",
  scopeMode: "isolated",
  createdAt: 1,
  updatedAt: 1,
};

const CLINIC_B: WorkContext = {
  id: "ctx-b",
  name: "Clínica B",
  sphere: "municipal",
  clinicName: "UBS B",
  clinicAddress: "Rua B, 20",
  logoAlignment: "left",
  scopeMode: "shared",
  createdAt: 2,
  updatedAt: 2,
};

function makeWorkspace(
  overrides: Partial<PatientsWorkspaceContextValue> = {},
): PatientsWorkspaceContextValue {
  return {
    activeEncounterId: null,
    encounterRevision: 0,
    activeWeightGuard: null,
    todayEncounters: [],
    carryoverEncounters: [],
    clinicPatients: [],
    historicalPreviewEncounter: null,
    setHistoricalPreviewEncounter: vi.fn(),
    clearHistoricalPreview: vi.fn(),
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
    startNewConsultationSafely: vi.fn(async () => {}),
    reloadPatientsAndQueue: vi.fn(async () => {}),
    isTransitioning: false,
    vaultModalOpen: false,
    setVaultModalOpen: vi.fn(),
    workContexts: [CLINIC_A, CLINIC_B],
    activeContext: CLINIC_A,
    ...overrides,
  };
}

describe("Fix Wave C — Multi-Clínica, Fila do Dia, Imutabilidade, Tokens & UX", () => {
  it("P3-04: idoso/adulto de 38 kg com idade conhecida (>= 12a) NÃO é classificado como pediátrico", () => {
    const elderly = evaluatePediatricWeightStatus(
      {
        birthDateIso: "1955-04-10",
        weightKg: 38,
        weightMeasuredAtIso: "2025-01-01",
      },
      "2026-12-15",
    );
    expect(elderly.isPediatric).toBe(false);
    expect(elderly.failClosedWeightKg).toBe(38);
  });

  it("P0-07 / P1-02: mergeOutpatientIntoPatientEntity sem existing não carimba data falsa e validade histórica sem data falha fechado para controlados", () => {
    const merged = mergeOutpatientIntoPatientEntity(
      null,
      { ...DEFAULT_PATIENT, id: "", name: "Lucas", birthDate: "2023-01-01", weightKg: 14 },
      "ctx-a",
      { todayIso: "2026-12-15", stampWeightDate: false },
    );
    expect(merged.weightMeasuredAtIso).toBeUndefined();
    expect(evaluatePediatricWeightStatus(merged, "2026-12-15").requiresConfirmation).toBe(true);

    const adapted = toOutpatientPatient(
      { ...merged, weightMeasuredAtIso: "2026-12-15" },
      { todayIso: "2026-12-15" },
    );
    expect(adapted.patient.weightMeasuredAtIso).toBe("2026-12-15");

    const missingDateValidity = evaluateHistoricalPrescriptionValidity(
      [
        {
          id: "rx-ctrl",
          name: "Clonazepam 2 mg",
          presentation: "Comprimido",
          route: "Uso Oral",
          quantity: "30 comp",
          doseCalculatedText: "1 comp",
          frequencyText: "noite",
          scheduleInterval: "24/24h",
          scheduleTimes: [],
          instructions: "1 comp à noite",
          isContinuous: false,
          regimeReceita: "controle_especial",
        },
      ],
      undefined,
      "2026-12-15",
    );
    expect(missingDateValidity.isExpired).toBe(true);
    expect(missingDateValidity.expiryReasons[0]).toContain("ausente ou inválida");
  });

  it("P1-12: PatientEncounterStore protege encontro finalizado contra mutação e grava encounter+patient atomicamente", async () => {
    const backend = createInMemoryPatientEncounterBackend();
    const store = new PatientEncounterStore(backend);

    const patient: PatientEntity = {
      id: "pat-atomic",
      name: "Carlos Mendes",
      normalizedName: "carlos mendes",
      gender: "male",
      weightKg: 75,
      allergies: ["Dipirona"],
      primaryClinicId: "ctx-a",
      clinicIds: ["ctx-a"],
      schemaVersion: 1,
      createdAt: 100,
      updatedAt: 100,
    };
    const enc: ClinicalEncounterEntity = {
      id: "enc-atomic",
      module: "prescription",
      patientId: patient.id,
      clinicId: "ctx-a",
      dateIso: "2026-12-15",
      patient: { ...DEFAULT_PATIENT, id: patient.id, name: patient.name, weightKg: 75 },
      doctor: DEFAULT_DOCTOR,
      startedAt: 100,
      updatedAt: 100,
      status: "in_progress",
      prescriptionItems: [],
      selectedExams: [],
    };
    await store.saveEncounter(enc);
    await store.finalizeEncounterAtomic(enc, { updatedPatient: patient });

    const savedPatient = await store.getPatientById("pat-atomic");
    expect(savedPatient?.name).toBe("Carlos Mendes");
    expect(savedPatient?.lastEncounterAt).toBeDefined();

    // Tentar mutar encontro já finalizado localmente é ignorado (imutabilidade)
    const attemptedOverwrite = await store.saveEncounter({
      ...enc,
      status: "in_progress",
      examIndication: "ADULTERADO",
    });
    expect(attemptedOverwrite.status).toBe("finalized");
    expect((await store.getEncounterById("enc-atomic"))?.status).toBe("finalized");
  });

  it("P1-02 / P1-13 / P2-08: SidebarDailyQueuePopover usa tokens canônicos --sidebar-* e botão Finalizar avulso aparece em PatientQuickCard", () => {
    const ws = makeWorkspace({
      todayEncounters: [
        {
          id: "enc-q1",
          module: "prescription",
          clinicId: "ctx-a",
          dateIso: "2026-12-15",
          patient: { ...DEFAULT_PATIENT, id: "p1", name: "Maria Fila", weightKg: 12.5 },
          doctor: DEFAULT_DOCTOR,
          startedAt: 1,
          updatedAt: 1,
          status: "finalized",
          prescriptionItems: [],
          selectedExams: [],
        },
      ],
    });

    const popHtml = renderToStaticMarkup(
      <PatientsWorkspaceProvider value={ws}>
        <SidebarDailyQueuePopover
          onNavigateToPatientsHub={vi.fn()}
          onNavigateToPrescription={vi.fn()}
          hasActivePatientName={true}
        />
      </PatientsWorkspaceProvider>,
    );
    expect(popHtml).not.toContain("--sb-");
    expect(popHtml).toContain("--sidebar-chip-bg");
    expect(popHtml).toContain("min-h-[44px]");

    const queueHtml = renderToStaticMarkup(
      <PatientsWorkspaceProvider value={ws}>
        <DailyQueuePanel
          onNavigateToPrescription={vi.fn()}
          onReprintHistoricalEncounter={vi.fn()}
          hasActivePatientName={true}
        />
      </PatientsWorkspaceProvider>,
    );
    expect(queueHtml).toContain("12,5 kg");
    expect(queueHtml).toContain("2ª Via");
    expect(queueHtml).toContain("Finalizar Ativo");

    const quickCardHtml = renderToStaticMarkup(
      <PatientsWorkspaceProvider value={ws}>
        <PatientQuickCard
          patient={{ ...DEFAULT_PATIENT, id: "p-adhoc", name: "Paciente Avulso", weightKg: 65 }}
          onUpdatePatient={vi.fn()}
          onOpenPatientModal={vi.fn()}
        />
      </PatientsWorkspaceProvider>,
    );
    expect(quickCardHtml).toContain("Finalizar e salvar");
  });

  it("P1-13 / P2-02: PatientsHubView respeita initialSubTab='directory' e contagem isolada; CommandPalette indexa v3; ScoreExport não inventa 70 kg", () => {
    const patA: PatientEntity = {
      id: "p-a",
      name: "Paciente Clínica A",
      normalizedName: "paciente clinica a",
      cpfNormalized: "52998224725",
      gender: "female",
      weightKg: 60,
      allergies: [],
      primaryClinicId: "ctx-a",
      clinicIds: ["ctx-a"],
      schemaVersion: 1,
      createdAt: 1,
      updatedAt: 1,
    };
    const patB: PatientEntity = {
      id: "p-b",
      name: "Paciente Clínica B",
      normalizedName: "paciente clinica b",
      gender: "male",
      weightKg: 80,
      allergies: [],
      primaryClinicId: "ctx-b",
      clinicIds: ["ctx-b"],
      schemaVersion: 1,
      createdAt: 2,
      updatedAt: 2,
    };
    const ws = makeWorkspace({ clinicPatients: [patA, patB] });

    const hubHtml = renderToStaticMarkup(
      <PatientsWorkspaceProvider value={ws}>
        <PatientsHubView
          doctor={DEFAULT_DOCTOR}
          initialSubTab="directory"
          onNavigateToPrescription={vi.fn()}
          onNavigateToHistoricalPrint={vi.fn()}
          onApplyClonedConsultation={vi.fn(async () => {})}
        />
      </PatientsWorkspaceProvider>,
    );
    expect(hubHtml).toContain("Diretório &amp; Histórico (1)");
    expect(hubHtml).toContain("Paciente Clínica A");
    expect(hubHtml).not.toContain("Paciente Clínica B");

    const dirHtml = renderToStaticMarkup(
      <PatientsWorkspaceProvider value={ws}>
        <PatientDirectoryPanel onSelectPatientTimeline={vi.fn()} onStartEncounter={vi.fn()} />
      </PatientsWorkspaceProvider>,
    );
    expect(dirHtml).toContain("Isolado nesta clínica");

    const paletteOpts = buildCommandPaletteV3Options({
      patientsWs: ws,
      onSelectTab: vi.fn(),
      onSelectPatientsSubTab: vi.fn(),
      onClose: vi.fn(),
    });
    expect(paletteOpts.some((o) => o.id === "v3-vault-open")).toBe(true);
    expect(paletteOpts.some((o) => o.id === "v3-finalize-active")).toBe(true);
    expect(paletteOpts.some((o) => o.id === "clinic-switch-ctx-b")).toBe(true);

    const scoreExportHtml = renderToStaticMarkup(
      <ScoreExportAndBedBridgeCard
        calculator={
          {
            id: "curb65",
            slug: "curb65",
            acronym: "CURB-65",
            name: "CURB-65",
            blockId: "respiratory",
            summary: "Pneumonia",
            parameterGroups: [],
            riskTiers: [],
          } as unknown as React.ComponentProps<typeof ScoreExportAndBedBridgeCard>["calculator"]
        }
        activeTier={
          {
            id: "low",
            label: "Baixo",
            severityLevel: "low",
            clinicalSummary: "",
            recommendedConducts: [],
            pharmacologicalActions: [],
          } as unknown as React.ComponentProps<typeof ScoreExportAndBedBridgeCard>["activeTier"]
        }
        severityBadgeClasses={{ low: "", intermediate: "", high: "", critical: "" }}
        bedIdentifier=""
        onBedIdentifierChange={vi.fn()}
        patientWeightKg={0}
        onWeightChange={vi.fn()}
        copyFeedback={null}
        onCopyText={vi.fn()}
        onSendScoreToA4={vi.fn()}
        hospitalBeds={[]}
        appendConductToBed={false}
        onToggleAppendConductToBed={vi.fn()}
        onRecordScoreInHospitalBed={vi.fn()}
      />,
    );
    expect(scoreExportHtml).not.toContain('value="70"');
  });
});
