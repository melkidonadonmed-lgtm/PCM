import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { HospitalWardCensusGrid } from "../components/hospital/HospitalWardCensusGrid";
import { HospitalWardModuleView } from "../components/hospital/HospitalWardModuleView";
import { DailyQueuePanel } from "../components/patients/DailyQueuePanel";
import { PatientDirectoryPanel } from "../components/patients/PatientDirectoryPanel";
import { PatientsHubView } from "../components/patients/PatientsHubView";
import { ScoreboardModuleView } from "../components/scores/ScoreboardModuleView";
import { ScoreCatalogTabSection } from "../components/scores/ScoreCatalogTabSection";
import {
  type PatientsWorkspaceContextValue,
  PatientsWorkspaceProvider,
} from "../contexts/PatientsWorkspaceContext";
import type {
  ClinicalEncounterEntity,
  HospitalBedPatientRecord,
} from "../core/domain/clinicalEntities";
import type { PatientEntity } from "../core/domain/patientDomain";
import { SCOREBOARD_MANIFEST } from "../data/scores/scoreboardManifest";
import type { DoctorProfile, Patient, WorkContext } from "../types";
import { DEFAULT_HOSPITAL_BEDS_SEED } from "../utils/hospital/hospitalMultimodalIngestor";

function assertZeroNestedButtons(html: string): void {
  const tokenRe = /<\/?button\b[^>]*>/gi;
  let depth = 0;
  for (const match of html.matchAll(tokenRe)) {
    const tag = match[0];
    if (tag.startsWith("</")) {
      depth -= 1;
      expect(depth).toBeGreaterThanOrEqual(0);
    } else {
      depth += 1;
      expect(depth, `Found nested <button> at index ${match.index}`).toBe(1);
    }
  }
  expect(depth).toBe(0);
}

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

const samplePatient: Patient = {
  id: "pat-1",
  name: "Paciente Teste",
  weightKg: 0,
  gender: "female",
  allergies: [],
};

const sampleClinic: WorkContext = {
  id: "ctx-central",
  name: "Clínica Central",
  sphere: "private",
  clinicName: "Clínica Central",
  clinicAddress: "Rua Brasil, 100",
  cityState: "Porto Velho - RO",
  logoAlignment: "left",
  createdAt: 1000,
  updatedAt: 1000,
};

function makeBed(overrides: Partial<HospitalBedPatientRecord>): HospitalBedPatientRecord {
  const base = DEFAULT_HOSPITAL_BEDS_SEED[0];
  return {
    ...base,
    ...overrides,
  };
}

describe("Task 5 — Enxugamento Editorial: Escores, Hospitalar (YMYL Alergias) e Pacientes", () => {
  describe("ScoreboardModuleView & ScoreCatalogTabSection", () => {
    it("remove badge redundante '114 Escores Monográficos' e breadcrumbs no cabeçalho preservando ponte de leito e abas", () => {
      const bed = makeBed({ id: "bed-uti-1", wardAndBed: "UTI-01" });
      const html = renderToStaticMarkup(
        <ScoreboardModuleView
          patient={samplePatient}
          hospitalBeds={[bed]}
          activeHospitalBedId={bed.id}
          onReturnToHospitalBed={vi.fn()}
        />,
      );

      expect(html).toContain("Scoreboard CDSS");
      expect(html).toContain("Voltar ao Leito UTI-01");
      expect(html).toContain("Catálogo (114)");
      expect(html).toContain("Drogas Vasoativas (BIC)");
      expect(html).toContain("EPARADA &amp; INCA");
      expect(html).toContain("clinical-tabular-nums");
      expect(html).not.toContain("114 Escores Monográficos");
      expect(html).not.toContain("breadcrumbsList");
    });

    it("usa filtros leves pill-tactile-active/chip-neutral e cards interativos sem 114 botões primários nem botões aninhados", () => {
      const sampleItems = SCOREBOARD_MANIFEST.slice(0, 6);
      const html = renderToStaticMarkup(
        <ScoreCatalogTabSection
          searchQuery=""
          selectedBlockId="ALL"
          onlyFavoritesFilter={false}
          favoriteIdsCount={2}
          favoriteSet={new Set([sampleItems[0].id])}
          filteredManifest={sampleItems}
          onSearchQueryChange={vi.fn()}
          onSelectBlockId={vi.fn()}
          onToggleOnlyFavorites={vi.fn()}
          onClearFilters={vi.fn()}
          onToggleFavorite={vi.fn()}
          onSelectScore={vi.fn()}
        />,
      );

      // Zero solid primary buttons repeated across catalog cards & filters
      expect(html).not.toContain("btn-tactile-primary");
      expect(html).not.toContain("btn-tactile-secondary");
      expect(html).not.toContain("Abrir Escore");

      // Lighter filter pills
      expect(html).toContain("pill-tactile-active");
      expect(html).toContain("chip-neutral");

      // Clean interactive cards with stretched trigger & sibling favorite star
      expect(html).toContain("<article");
      expect(html).toContain("tactile-card-interactive");
      expect(html).toContain("before:absolute");
      expect(html).toContain("before:inset-0");
      expect(html).toContain(`aria-label="Abrir escore ${sampleItems[0].name}"`);
      expect(html).toContain(`aria-label="Remover ${sampleItems[0].acronym} dos favoritos"`);
      expect(html).toContain(`aria-label="Fixar ${sampleItems[1].acronym} nos favoritos"`);
      expect(html).toContain("min-h-[44px]");

      // Review Focus #4: strictly zero nested <button> inside <button>
      assertZeroNestedButtons(html);
    });
  });

  describe("HospitalWardModuleView & HospitalWardCensusGrid (YMYL Allergy Hardening)", () => {
    it("remove badge 'MOD-03 Ativo' e contador duplicado 'leito(s) no censo' no cabeçalho hospitalar", () => {
      const html = renderToStaticMarkup(
        <HospitalWardModuleView
          darkMode={false}
          doctor={sampleDoctor}
          patient={samplePatient}
          onSendToA4Editor={vi.fn()}
          beds={[makeBed({ id: "bed-1", wardAndBed: "110-15" })]}
          activeBedId="bed-1"
        />,
      );

      expect(html).toContain("Módulo Hospitalar e Gestão de Pacientes");
      expect(html).toContain("Leitos (1)");
      expect(html).not.toContain("MOD-03 Ativo");
      expect(html).not.toContain("leito(s) no censo");
    });

    it("omite o chip ruidoso 'Alergias não registradas' quando allergiesText está vazio", () => {
      const emptyBed = makeBed({
        id: "bed-empty-allergy",
        wardAndBed: "110-01",
        allergiesText: "",
      });
      const html = renderToStaticMarkup(
        <HospitalWardCensusGrid
          beds={[emptyBed]}
          activeBedId={emptyBed.id}
          onOpenBedSubView={vi.fn()}
          onOpenQuickAdmissionModal={vi.fn()}
        />,
      );

      expect(html).not.toContain("Alergias não registradas");
      expect(html).not.toContain("Alergia:");
      expect(html).toContain("HD 1");
      expect(html).not.toContain("Hipótese Diagnóstica Principal (HD 1)");
      expect(html).toContain("+ Admitir Novo Paciente");
      expect(html).not.toContain("Adicione um novo leito ou extraia dados de prontuário");
    });

    it("mantém NKDA explícito como metadado textual discreto sem caixa pesada nem alerta vermelho", () => {
      const nkdaBed = makeBed({
        id: "bed-nkda",
        wardAndBed: "110-02",
        allergiesText: "Nega alergias medicamentosas conhecidas",
      });
      const html = renderToStaticMarkup(
        <HospitalWardCensusGrid
          beds={[nkdaBed]}
          activeBedId={nkdaBed.id}
          onOpenBedSubView={vi.fn()}
          onOpenQuickAdmissionModal={vi.fn()}
        />,
      );

      expect(html).toContain("Nega alergias medicamentosas conhecidas");
      expect(html).not.toContain("Alergia:");
      expect(html).not.toContain("status-danger");
      // Ensure the NKDA text is NOT wrapped inside a chip box (bg-[var(--surface-chip-muted)])
      expect(html).not.toMatch(
        /bg-\[var\(--surface-chip-muted\)\][^>]*>Nega alergias medicamentosas conhecidas/,
      );
    });

    it("ADVERSARIAL (Review Focus #1): dispara alerta vermelho em entrada mista com prefixo 'Nega' via parseBedAllergiesList", () => {
      const mixedBed = makeBed({
        id: "bed-mixed-allergy",
        wardAndBed: "110-03",
        allergiesText: "Nega alergias alimentares, Ibuprofeno",
      });
      const htmlMixed = renderToStaticMarkup(
        <HospitalWardCensusGrid
          beds={[mixedBed]}
          activeBedId={mixedBed.id}
          onOpenBedSubView={vi.fn()}
          onOpenQuickAdmissionModal={vi.fn()}
        />,
      );

      expect(htmlMixed).toContain("Alergia:");
      expect(htmlMixed).toContain("status-danger");
      expect(htmlMixed).toContain("Nega alergias alimentares, Ibuprofeno");

      const exceptionBed = makeBed({
        id: "bed-exc-allergy",
        wardAndBed: "110-04",
        allergiesText: "Nega alergias exceto Dipirona",
      });
      const htmlException = renderToStaticMarkup(
        <HospitalWardCensusGrid
          beds={[exceptionBed]}
          activeBedId={exceptionBed.id}
          onOpenBedSubView={vi.fn()}
          onOpenQuickAdmissionModal={vi.fn()}
        />,
      );

      expect(htmlException).toContain("Alergia:");
      expect(htmlException).toContain("status-danger");
      expect(htmlException).toContain("Nega alergias exceto Dipirona");
    });
  });

  describe("PatientsHubView, DailyQueuePanel & PatientDirectoryPanel", () => {
    const pedPatientWithIds: PatientEntity = {
      id: "pat-ped-ids",
      name: "Lucas Pereira",
      normalizedName: "lucas pereira",
      cpfNormalized: "12345678901",
      cnsNormalized: "700000000000001",
      birthDateIso: "2022-01-10",
      ageText: "4 anos",
      gender: "male",
      weightKg: 16,
      weightMeasuredAtIso: "2024-01-01",
      allergies: ["Dipirona"],
      primaryClinicId: "ctx-central",
      clinicIds: ["ctx-central"],
      schemaVersion: 1,
      createdAt: 1000,
      updatedAt: 1000,
    };

    const todayEncounter: ClinicalEncounterEntity = {
      id: "enc-today-1",
      module: "prescription",
      patient: {
        id: pedPatientWithIds.id,
        name: pedPatientWithIds.name,
        weightKg: 16,
        ageText: "4 anos",
        birthDate: "2022-01-10",
        weightMeasuredAtIso: "2024-01-01",
        gender: "male",
        allergies: ["Dipirona"],
      },
      doctor: sampleDoctor,
      clinicId: "ctx-central",
      startedAt: 1000,
      updatedAt: 1000,
      status: "in_progress",
      prescriptionItems: [],
      selectedExams: [],
    };

    const wsMock: PatientsWorkspaceContextValue = {
      activeEncounterId: todayEncounter.id,
      encounterRevision: 0,
      activeWeightGuard: null,
      todayEncounters: [todayEncounter],
      carryoverEncounters: [],
      clinicPatients: [pedPatientWithIds],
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

    it("remove sub-legenda longa em PatientsHubView preservando o nome curto da clínica", () => {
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

      expect(html).toContain("Pacientes &amp; Histórico Longitudinal");
      expect(html).toContain("Clínica Central");
      expect(html).not.toContain("Fila diária isolada por clínica e prontuário criptografável");
    });

    it("usa tactile-dropdown no autocomplete de DailyQueuePanel sem typo --elevation-med nem border-[var(--clinical)] em botões secundários", () => {
      const source = fs.readFileSync(
        path.resolve(__dirname, "../components/patients/DailyQueuePanel.tsx"),
        "utf8",
      );
      expect(source).toContain("tactile-dropdown");
      expect(source).not.toContain("--elevation-med");
      expect(source).not.toMatch(/btn-tactile-secondary[^"]*border-\[var\(--clinical\)\]/);

      const html = renderToStaticMarkup(
        <PatientsWorkspaceProvider value={wsMock}>
          <DailyQueuePanel onNavigateToPrescription={vi.fn()} />
        </PatientsWorkspaceProvider>,
      );
      expect(html).toContain("Lucas Pereira");
      expect(html).toContain("Em atendimento");
      expect(html).toContain("Confirmar peso");
    });

    it("move CPF/CNS para metadado discreto na linha 2 em PatientDirectoryPanel preservando badges clínicos e sem border-[var(--clinical)] em botões", () => {
      const html = renderToStaticMarkup(
        <PatientsWorkspaceProvider value={wsMock}>
          <PatientDirectoryPanel onSelectPatientTimeline={vi.fn()} onStartEncounter={vi.fn()} />
        </PatientsWorkspaceProvider>,
      );

      expect(html).not.toContain("CPF validado");
      expect(html).not.toContain("CNS validado");
      expect(html).not.toContain("border-[var(--clinical)]");

      // Discreet CPF/CNS metadata in line 2
      expect(html).toContain("• CPF");
      expect(html).toContain("• CNS");

      // Clinical alert badges preserved intact
      expect(html).toContain("1 alergia(s)");
      expect(html).toContain("Peso pediátrico desatualizado");
    });
  });

  describe("Modularity ceiling (<= 600 lines)", () => {
    it("mantém todos os 7 componentes de Task 5 dentro do teto de 600 linhas", () => {
      const ownedFiles = [
        "../components/scores/ScoreboardModuleView.tsx",
        "../components/scores/ScoreCatalogTabSection.tsx",
        "../components/hospital/HospitalWardModuleView.tsx",
        "../components/hospital/HospitalWardCensusGrid.tsx",
        "../components/patients/PatientsHubView.tsx",
        "../components/patients/DailyQueuePanel.tsx",
        "../components/patients/PatientDirectoryPanel.tsx",
      ];
      for (const rel of ownedFiles) {
        const lines = fs.readFileSync(path.resolve(__dirname, rel), "utf8").split("\n").length;
        expect(lines, `${rel} exceeded 600 lines (${lines})`).toBeLessThanOrEqual(600);
      }
    });
  });
});
