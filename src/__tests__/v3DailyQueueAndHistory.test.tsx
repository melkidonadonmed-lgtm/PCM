import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PrintPreview } from "../components/PrintPreview";
import { PatientsHubView } from "../components/patients/PatientsHubView";
import {
  type PatientsWorkspaceContextValue,
  PatientsWorkspaceProvider,
} from "../contexts/PatientsWorkspaceContext";
import type { ClinicalEncounterEntity } from "../core/domain/clinicalEntities";
import {
  cloneEncounterForNewConsultation,
  toOutpatientPatient,
} from "../core/domain/patientAdapters";
import type { PatientEntity } from "../core/domain/patientDomain";
import { storageService } from "../services/storageService";
import type { DoctorProfile, Patient, WorkContext } from "../types";
import { dataLocalISO } from "../utils/documentoClinico";
import { loadSusSessionDraft, SUS_SESSION_DRAFT_STORAGE_KEY } from "../utils/susFormSync";

const sampleDoctor: DoctorProfile = {
  name: "Dr. Melki Donadon",
  crm: "12345",
  crmState: "RO",
  specialty: "Clínica Médica",
  clinicName: "Clínica Central",
  address: "Rua Brasil, 100",
  cityState: "Porto Velho - RO",
  phone: "(69) 99999-0000",
  email: "melki@prescmed.local",
  showSignature: true,
};

const sampleClinic: WorkContext = {
  id: "ctx-ubs",
  name: "Clínica Central",
  sphere: "private",
  clinicName: "Clínica Central",
  clinicAddress: "Rua Brasil, 100",
  cityState: "Porto Velho - RO",
  logoAlignment: "left",
  createdAt: 1000,
  updatedAt: 1000,
};

const samplePatientEntity: PatientEntity = {
  id: "pat-ped-1",
  name: "Lucas Pereira",
  normalizedName: "lucas pereira",
  birthDateIso: "2022-01-10",
  ageText: "4 anos",
  gender: "male",
  weightKg: 16,
  weightMeasuredAtIso: "2025-01-01",
  allergies: ["Dipirona"],
  primaryClinicId: "ctx-ubs",
  clinicIds: ["ctx-ubs"],
  schemaVersion: 1,
  createdAt: 1000,
  updatedAt: 1000,
};

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return dataLocalISO(d);
}

describe("PresCMed v3 Wave 3 — Fila do Dia, Isolamento Inter-Pacientes e 2ª Via", () => {
  it("descarta rascunho SUS de outro patientId mesmo quando novo paciente já tem dados preenchidos", () => {
    const spyLoad = vi.spyOn(storageService, "loadItem").mockReturnValue({
      patientId: "pat-anterior",
      viewMode: "form",
      selectedDocIds: ["apac_principal"],
      activeFormDocId: "apac_principal",
      docsSpecificData: { apac_principal: { cid10Code: "J06.9" } },
      susPatientExtras: {
        patientRaceColor: "parda",
        patientEthnicity: "",
        patientHeightCm: "170",
        patientEmail: "a@b.com",
      },
      clinicOverride: {},
    });
    const spyRemove = vi.spyOn(storageService, "removeItem").mockImplementation(() => {});

    const loaded = loadSusSessionDraft("pat-novo", true);
    expect(loaded).toBeNull();
    expect(spyRemove).toHaveBeenCalledWith(SUS_SESSION_DRAFT_STORAGE_KEY);

    spyLoad.mockRestore();
    spyRemove.mockRestore();
  });

  it("aplica fail-closed em peso pediátrico desatualizado (weightKg=0 até confirmação)", () => {
    const { patient, weightGuard } = toOutpatientPatient(samplePatientEntity, {
      enforceFailClosedPediatricWeight: true,
      todayIso: dataLocalISO(),
    });
    expect(weightGuard.isPediatric).toBe(true);
    expect(weightGuard.isStale).toBe(true);
    expect(weightGuard.requiresConfirmation).toBe(true);
    expect(patient.weightKg).toBe(0);
  });

  it("exibe carimbo de receita vencida na FolhaA4, trava HITL de duplicidade e bloqueia CRM divergente na 2ª via", () => {
    const patient: Patient = {
      id: "pat-1",
      name: "Maria Silva",
      weightKg: 65,
      gender: "female",
      allergies: [],
    };
    const expiredAbxEncounter: ClinicalEncounterEntity = {
      id: "enc-exp",
      module: "prescription",
      patient,
      patientSnapshot: patient,
      doctor: sampleDoctor,
      doctorSnapshot: sampleDoctor,
      clinicId: "ctx-ubs",
      dateIso: isoDaysAgo(11),
      startedAt: Date.now() - 11 * 86400000,
      updatedAt: Date.now(),
      status: "finalized",
      prescriptionItems: [
        {
          id: "rx-1",
          name: "Amoxicilina 500 mg",
          presentation: "Cápsula",
          route: "Uso Oral",
          quantity: "21 cápsulas",
          doseCalculatedText: "500 mg",
          frequencyText: "8/8h",
          scheduleInterval: "8/8h",
          scheduleTimes: [],
          instructions: "Tomar 1 capsula VO 8/8h por 7 dias",
          isContinuous: false,
          regimeReceita: "antimicrobiano",
        },
      ],
      selectedExams: [],
    };

    const htmlExpired = renderToStaticMarkup(
      React.createElement(PrintPreview, {
        doctor: sampleDoctor,
        patient,
        prescriptionItems: expiredAbxEncounter.prescriptionItems,
        exams: [],
        examIndication: "",
        certificate: {
          patientName: "Maria Silva",
          documentNumber: "",
          daysOff: 1,
          startDate: dataLocalISO(),
          endDate: dataLocalISO(),
          periodText: "a partir desta data",
          includeCID: false,
          cid10Code: "",
          cid10Description: "",
          observations: "",
        },
        referral: {
          patientName: "Maria Silva",
          documentNumber: "",
          destinationSpecialty: "",
          reason: "",
          clinicalSummary: "",
          relevantExams: "",
          hypothesisCID: "",
          priority: "eletivo",
        },
        initialDocType: "antimicrobial_prescription",
        onBack: vi.fn(),
        historicalEncounter: expiredAbxEncounter,
      }),
    );
    expect(htmlExpired).toContain(
      "CÓPIA DE PRONTUÁRIO — RECEITA VENCIDA / SEM VALOR PARA DISPENSAÇÃO",
    );

    const validCtrlEncounter: ClinicalEncounterEntity = {
      ...expiredAbxEncounter,
      id: "enc-ctrl-ok",
      dateIso: isoDaysAgo(2),
      doctorSnapshot: { ...sampleDoctor, crm: "99999" },
      prescriptionItems: [
        {
          ...expiredAbxEncounter.prescriptionItems[0],
          name: "Clonazepam 2 mg",
          regimeReceita: "controle_especial",
          isSpecialControl: true,
        },
      ],
    };

    const htmlMismatch = renderToStaticMarkup(
      React.createElement(PrintPreview, {
        doctor: sampleDoctor,
        patient,
        prescriptionItems: validCtrlEncounter.prescriptionItems,
        exams: [],
        examIndication: "",
        certificate: {
          patientName: "Maria Silva",
          documentNumber: "",
          daysOff: 1,
          startDate: dataLocalISO(),
          endDate: dataLocalISO(),
          periodText: "a partir desta data",
          includeCID: false,
          cid10Code: "",
          cid10Description: "",
          observations: "",
        },
        referral: {
          patientName: "Maria Silva",
          documentNumber: "",
          destinationSpecialty: "",
          reason: "",
          clinicalSummary: "",
          relevantExams: "",
          hypothesisCID: "",
          priority: "eletivo",
        },
        initialDocType: "special_prescription",
        onBack: vi.fn(),
        historicalEncounter: validCtrlEncounter,
      }),
    );
    expect(htmlMismatch).toContain("Emissão bloqueada");
    expect(htmlMismatch).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Imprimir a folha"/);
    const validCtrlNoMismatch: ClinicalEncounterEntity = {
      ...validCtrlEncounter,
      id: "enc-ctrl-duplicity",
      doctorSnapshot: sampleDoctor,
    };
    const htmlDuplicity = renderToStaticMarkup(
      <PrintPreview
        doctor={sampleDoctor}
        patient={patient}
        prescriptionItems={validCtrlNoMismatch.prescriptionItems}
        exams={[]}
        examIndication=""
        certificate={
          validCtrlNoMismatch.certificate ?? {
            patientName: "Maria Silva",
            documentNumber: "",
            daysOff: 1,
            startDate: dataLocalISO(),
            endDate: dataLocalISO(),
            periodText: "a partir desta data",
            includeCID: false,
            cid10Code: "",
            cid10Description: "",
            observations: "",
          }
        }
        referral={{
          patientName: "Maria Silva",
          documentNumber: "",
          destinationSpecialty: "",
          reason: "",
          clinicalSummary: "",
          relevantExams: "",
          hypothesisCID: "",
          priority: "eletivo",
        }}
        initialDocType="special_prescription"
        onBack={vi.fn()}
        historicalEncounter={validCtrlNoMismatch}
      />,
    );
    expect(htmlDuplicity).toContain("Confirmação HITL de 2ª via");
    expect(htmlDuplicity).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Imprimir a folha"/);
  });

  it("clona atendimento com detecção de alergias e bloqueio pediátrico sem peso confirmado", () => {
    const source: ClinicalEncounterEntity = {
      id: "enc-src",
      module: "prescription",
      patient: {
        id: "pat-ped-1",
        name: "Lucas Pereira",
        weightKg: 15,
        gender: "male",
        allergies: [],
      },
      doctor: sampleDoctor,
      startedAt: 1000,
      updatedAt: 1000,
      status: "finalized",
      prescriptionItems: [
        {
          id: "item-dip",
          name: "Dipirona Gotas 500 mg/mL",
          presentation: "Gotas",
          route: "Uso Oral",
          quantity: "1 frasco",
          doseCalculatedText: "15 gotas",
          frequencyText: "6/6h",
          scheduleInterval: "6/6h",
          scheduleTimes: [],
          instructions: "Dar 15 gotas se febre",
          isContinuous: false,
          calculatedFromWeight: 15,
          pediatricMedId: "dipirona_gotas",
        },
      ],
      selectedExams: [],
    };

    const cloned = cloneEncounterForNewConsultation(
      source,
      samplePatientEntity,
      sampleClinic,
      sampleDoctor,
      { todayIso: dataLocalISO(), selectedItemIds: ["item-dip"] },
    );
    expect(cloned.allergyConflicts.length).toBeGreaterThan(0);
    expect(cloned.blockedPediatricItemIds.length).toBe(1);
    expect(cloned.requiresWeightConfirmation).toBe(true);
  });

  it("renderiza PatientsHubView com role=tablist sem criar landmarks <nav> extras", () => {
    const wsMock: PatientsWorkspaceContextValue = {
      activeEncounterId: null,
      encounterRevision: 0,
      activeWeightGuard: null,
      todayEncounters: [],
      carryoverEncounters: [],
      clinicPatients: [samplePatientEntity],
      historicalPreviewEncounter: null,
      setHistoricalPreviewEncounter: vi.fn(),
      pendingClinicSwitchPrompt: null,
      resolveClinicSwitchPrompt: vi.fn(),
      switchToEncounter: vi.fn(),
      startEncounterForPatient: vi.fn(),
      addQuickPatientToQueue: vi.fn(),
      removeQueueEncounter: vi.fn(),
      finalizeActiveEncounter: vi.fn(),
      voidHistoricalEncounter: vi.fn(),
      confirmActivePediatricWeight: vi.fn(),
      switchClinicSafely: vi.fn(),
      reloadPatientsAndQueue: vi.fn(),
      vaultModalOpen: false,
      setVaultModalOpen: vi.fn(),
      workContexts: [sampleClinic],
      activeContext: sampleClinic,
    };

    const html = renderToStaticMarkup(
      <PatientsWorkspaceProvider value={wsMock}>
        <PatientsHubView
          doctor={sampleDoctor}
          onNavigateToPrescription={vi.fn()}
          onNavigateToHistoricalPrint={vi.fn()}
          onApplyClonedConsultation={vi.fn()}
        />
      </PatientsWorkspaceProvider>,
    );
    expect(html).toContain('role="tablist"');
    expect(html).not.toContain("<nav");
  });
});
