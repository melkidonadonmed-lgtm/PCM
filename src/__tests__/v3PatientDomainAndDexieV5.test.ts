import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClinicalEncounterEntity } from "../core/domain/clinicalEntities";
import {
  cloneEncounterForNewConsultation,
  evaluateHistoricalPrescriptionValidity,
  getDefaultSelectedCloneItemIds,
  mergeOutpatientIntoPatientEntity,
  reconcileBedIntoPatientEntity,
  toOutpatientPatient,
} from "../core/domain/patientAdapters";
import {
  evaluatePediatricWeightStatus,
  type PatientEntity,
  resolveAutomaticPatientMatch,
} from "../core/domain/patientDomain";
import {
  createInMemoryPatientEncounterBackend,
  PatientEncounterStore,
} from "../core/storage/patientEncounterStore";
import { PEDIATRIC_MEDICATIONS } from "../data/pediatricMeds";
import { cloudAuthService } from "../services/cloud/cloudAuthService";
import {
  DEFAULT_LGPD_CONSENT,
  lgpdConsentService,
  registerVaultLockCallback,
} from "../services/lgpdConsentService";
import type { DoctorProfile, Patient, PrescriptionItem, WorkContext } from "../types";
import { reconcileAllergiesOrSet } from "../utils/clinical/allergySafetyCore";
import { parseBedAllergiesList } from "../utils/hospital/hospitalBedPatientAdapter";
import { createEmptyHospitalBedRecord } from "../utils/hospital/hospitalMultimodalIngestor";

const DOCTOR_SAMPLE: DoctorProfile = {
  name: "Dra. Helena Costa",
  crm: "123456",
  crmState: "SP",
  specialty: "Pediatria",
  cityState: "São Paulo - SP",
  phone: "(11) 99999-0000",
  email: "helena@exemplo.med.br",
};

const CLINIC_SAMPLE: WorkContext = {
  id: "ctx-ubs",
  name: "UBS Centro",
  sphere: "municipal",
  clinicName: "UBS Centro",
  clinicAddress: "Rua A, 10",
  cityState: "São Paulo - SP",
  logoAlignment: "left",
  createdAt: 1000,
  updatedAt: 1000,
};

describe("v3 Onda 1 — Domínio Canônico, Trava Pediátrica, Repositório & LGPD", () => {
  const originalLocalStorage = globalThis.localStorage;
  const originalWindow = globalThis.window;

  beforeEach(() => {
    const store = new Map<string, string>();
    const mockStorage: Storage = {
      get length() {
        return store.size;
      },
      clear: () => store.clear(),
      getItem: (k: string) => store.get(k) ?? null,
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      removeItem: (k: string) => {
        store.delete(k);
      },
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
    };
    Object.defineProperty(globalThis, "localStorage", {
      value: mockStorage,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: mockStorage, dispatchEvent: vi.fn() },
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    registerVaultLockCallback(null);
    Object.defineProperty(globalThis, "localStorage", {
      value: originalLocalStorage,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "window", {
      value: originalWindow,
      configurable: true,
      writable: true,
    });
  });

  it("corrige parseBedAllergiesList para preservar alergias reais em frases mistas", () => {
    expect(parseBedAllergiesList("Nega alergias alimentares, Dipirona; Penicilina")).toEqual([
      "Dipirona",
      "Penicilina",
    ]);
    expect(parseBedAllergiesList("Nega alergias")).toEqual([]);
    expect(parseBedAllergiesList("NKDA")).toEqual([]);
  });

  it("aplica trava fail-closed para RN (< 28d), lactente (> 14d) e criança (> 30d)", () => {
    const rnYesterday: PatientEntity = {
      id: "p-rn",
      name: "RN Lucas",
      normalizedName: "rn lucas",
      birthDateIso: "2026-12-05",
      gender: "male",
      weightKg: 3.4,
      weightMeasuredAtIso: "2026-12-14",
      allergies: [],
      primaryClinicId: "ctx-ubs",
      clinicIds: ["ctx-ubs"],
      schemaVersion: 1,
      createdAt: 1,
      updatedAt: 1,
    };
    const rnGuard = evaluatePediatricWeightStatus(rnYesterday, "2026-12-15");
    expect(rnGuard.isPediatric).toBe(true);
    expect(rnGuard.isStale).toBe(true);
    expect(rnGuard.maxAgeDays).toBe(0);
    expect(rnGuard.failClosedWeightKg).toBe(0);

    const hydratedRn = toOutpatientPatient(rnYesterday, {
      enforceFailClosedPediatricWeight: true,
      todayIso: "2026-12-15",
    });
    expect(hydratedRn.patient.weightKg).toBe(0);

    const infantOk = evaluatePediatricWeightStatus(
      {
        ...rnYesterday,
        birthDateIso: "2026-04-01",
        weightKg: 8.2,
        weightMeasuredAtIso: "2026-12-05",
      },
      "2026-12-15",
    );
    expect(infantOk.isStale).toBe(false);
    expect(infantOk.failClosedWeightKg).toBe(8.2);
  });

  it("rejeita fusão automática por homônimo e só vincula por CPF ou CNS validado", () => {
    const cand1: PatientEntity = {
      id: "p1",
      name: "Maria da Silva",
      normalizedName: "maria da silva",
      cpfNormalized: "52998224725",
      gender: "female",
      weightKg: 60,
      allergies: ["Dipirona"],
      primaryClinicId: "ctx-ubs",
      clinicIds: ["ctx-ubs"],
      schemaVersion: 1,
      createdAt: 1,
      updatedAt: 1,
    };
    expect(resolveAutomaticPatientMatch([cand1], {})).toBeNull();
    expect(resolveAutomaticPatientMatch([cand1], { cpfNormalized: "52998224725" })?.id).toBe("p1");
  });

  it("reconcilia alergias OR-Set e detecta divergência > 10% em peso pediátrico no leito MOD-03", () => {
    const base: PatientEntity = {
      id: "p-ped",
      name: "Pedro",
      normalizedName: "pedro",
      birthDateIso: "2022-01-01",
      gender: "male",
      weightKg: 15,
      weightMeasuredAtIso: "2026-12-10",
      allergies: ["Penicilina"],
      primaryClinicId: "ctx-hospital",
      clinicIds: ["ctx-hospital"],
      schemaVersion: 1,
      createdAt: 1,
      updatedAt: 1,
    };
    const bed = createEmptyHospitalBedRecord("110-02");
    bed.allergiesText = "Nega alergias alimentares, Ibuprofeno";
    bed.vitalSignsLatest = { measuredAtIso: "2026-12-15", weightKg: 20 };

    const res = reconcileBedIntoPatientEntity(base, bed, "ctx-hospital", "2026-12-15");
    expect(res.requiresWeightReconciliation).toBe(true);
    expect(res.entity.weightKg).toBe(15);
    expect(res.entity.allergies).toEqual(["Penicilina", "Ibuprofeno"]);

    const orSetRemoved = reconcileAllergiesOrSet(
      ["Penicilina", "Dipirona"],
      { dipirona: 200 },
      ["Penicilina", "Dipirona"],
      undefined,
      100,
      150,
    );
    expect(orSetRemoved.allergies).toEqual(["Penicilina"]);
  });

  it("clona consulta bloqueando atestado/CID-10, checando alergias, reclassificando controlado e recalculando pediatria", () => {
    const pedMed = PEDIATRIC_MEDICATIONS[0];
    const sourceItems: PrescriptionItem[] = [
      {
        id: "old-1",
        name: pedMed.name,
        presentation: pedMed.presentation,
        route: pedMed.route,
        quantity: "1 frasco",
        doseCalculatedText: "dose antiga",
        frequencyText: pedMed.frequency,
        scheduleInterval: "8/8h",
        scheduleTimes: [],
        durationDays: 7,
        instructions: "dose antiga 10 kg",
        isContinuous: false,
        calculatedFromWeight: 10,
        pediatricMedId: pedMed.id,
      },
      {
        id: "old-2",
        name: "Clonazepam 2 mg",
        presentation: "Comprimido",
        route: "Uso Oral",
        quantity: "30 comprimidos",
        doseCalculatedText: "1 comp",
        frequencyText: "à noite",
        scheduleInterval: "24/24h",
        scheduleTimes: [],
        instructions: "1 comp à noite",
        isContinuous: true,
        isSpecialControl: false,
        regimeReceita: "simples",
      },
      {
        id: "old-3",
        name: "Amoxicilina 500 mg",
        presentation: "Cápsula",
        route: "Uso Oral",
        quantity: "21 caps",
        doseCalculatedText: "1 cap",
        frequencyText: "8/8h",
        scheduleInterval: "8/8h",
        scheduleTimes: [],
        instructions: "1 cap 8/8h",
        isContinuous: false,
      },
      {
        id: "old-4",
        name: "Losartana Potássica 50 mg",
        presentation: "Comprimido",
        route: "Uso Oral",
        quantity: "30 comprimidos",
        doseCalculatedText: "1 comp",
        frequencyText: "1x/dia",
        scheduleInterval: "24/24h",
        scheduleTimes: [],
        instructions: "1 comp pela manhã",
        isContinuous: true,
      },
    ];

    expect(getDefaultSelectedCloneItemIds(sourceItems)).toEqual(["old-4"]);

    const sourceEncounter: ClinicalEncounterEntity = {
      id: "enc-old",
      module: "prescription",
      patientId: "p-ped",
      clinicId: "ctx-ubs",
      dateIso: "2026-10-01",
      patient: {
        id: "p-ped",
        name: "João",
        weightKg: 10,
        gender: "male",
        allergies: [],
      },
      doctor: DOCTOR_SAMPLE,
      startedAt: 1000,
      updatedAt: 1000,
      status: "finalized",
      prescriptionItems: sourceItems,
      selectedExams: [],
      certificate: {
        patientName: "João",
        documentNumber: "123",
        daysOff: 5,
        startDate: "2026-10-01",
        endDate: "2026-10-05",
        periodText: "repouso",
        includeCID: true,
        cid10Code: "J03.9",
        cid10Description: "Amigdalite",
        observations: "Diagnóstico secreto J03.9",
      },
    };

    const currentPatient: PatientEntity = {
      id: "p-ped",
      name: "João",
      normalizedName: "joao",
      birthDateIso: "2022-01-01",
      gender: "male",
      weightKg: 16,
      weightMeasuredAtIso: "2026-12-15",
      allergies: ["Penicilina"],
      primaryClinicId: "ctx-ubs",
      clinicIds: ["ctx-ubs"],
      schemaVersion: 1,
      createdAt: 1,
      updatedAt: 1,
    };

    const cloned = cloneEncounterForNewConsultation(
      sourceEncounter,
      currentPatient,
      CLINIC_SAMPLE,
      DOCTOR_SAMPLE,
      { todayIso: "2026-12-15" },
    );

    expect(cloned.certificate.includeCID).toBe(false);
    expect(cloned.certificate.cid10Code).toBe("");
    expect(cloned.certificate.observations).not.toContain("J03.9");
    expect(cloned.certificate.startDate).toBe("2026-12-15");

    const clonedCtrl = cloned.prescriptionItems.find((i) => i.name.includes("Clonazepam"));
    expect(clonedCtrl?.regimeReceita).toBe("controle_especial");
    expect(clonedCtrl?.id).not.toBe("old-2");
    expect(cloned.recalculatedDiffs).toHaveLength(1);
    expect(cloned.recalculatedDiffs[0].currentWeightKg).toBe(16);
    expect(cloned.allergyConflicts.length).toBeGreaterThan(0);

    const validity = evaluateHistoricalPrescriptionValidity(
      sourceItems,
      "2026-10-01",
      "2026-12-15",
    );
    expect(validity.isExpired).toBe(true);
    expect(validity.requiresDuplicityHitl).toBe(true);
  });

  it("persiste pacientes/encontros no backend injetável, finaliza atomicamente e mantém vaultE2eeSync false por padrão", async () => {
    expect(DEFAULT_LGPD_CONSENT.vaultE2eeSync).toBe(false);
    expect(lgpdConsentService.acceptAllCookies().vaultE2eeSync).toBe(false);

    const backend = createInMemoryPatientEncounterBackend();
    const store = new PatientEncounterStore(backend);

    const patDraft: Patient = {
      id: "",
      name: "Ana Paula",
      weightKg: 62,
      gender: "female",
      allergies: ["Sulfa"],
    };
    const entity = mergeOutpatientIntoPatientEntity(null, patDraft, "ctx-ubs", {
      todayIso: "2026-12-15",
    });
    await store.upsertPatient(entity);

    const enc = await store.saveEncounter({
      id: "enc-1",
      module: "prescription",
      patientId: entity.id,
      clinicId: "ctx-ubs",
      dateIso: "2026-12-15",
      patient: patDraft,
      doctor: DOCTOR_SAMPLE,
      startedAt: 1000,
      updatedAt: 1000,
      status: "in_progress",
      prescriptionItems: [],
      selectedExams: [],
    });
    await store.finalizeEncounterAtomic(enc);
    const reloaded = await store.getEncounterById("enc-1");
    expect(reloaded?.status).toBe("finalized");

    const outbox = await store.listOutboxEntries();
    expect(outbox.map((o) => o.entityType)).toContain("encounter");

    const lockSpy = vi.fn();
    registerVaultLockCallback(lockSpy);
    await cloudAuthService.logout({ clearLocalSession: true });
    expect(lockSpy).toHaveBeenCalled();
  });
});
