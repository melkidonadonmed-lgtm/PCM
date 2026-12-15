import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { FolhaA4 } from "../components/documento/FolhaA4";
import { buildActiveCertificatePayload } from "../components/editor/editorDocumentPayloads";
import { PrintPreview } from "../components/PrintPreview";
import {
  resolveQueueSubmitWeightKg,
  resolveReusedPatientQueueWeightPrefill,
} from "../components/patients/DailyQueuePanel";
import type { ClinicalEncounterEntity } from "../core/domain/clinicalEntities";
import type { PatientEntity } from "../core/domain/patientDomain";
import {
  createInMemoryPatientEncounterBackend,
  PatientEncounterStore,
} from "../core/storage/patientEncounterStore";
import { UNIFIED_CLINICAL_PROTOCOLS } from "../data/protocols";
import { buildBlankCertificate, buildBlankReferral } from "../hooks/patientEncounterSessionHelpers";
import { DEFAULT_DOCTOR, DEFAULT_PATIENT } from "../hooks/usePrescriptionSession";
import type { PrescriptionItem } from "../types";
import { isCardOriginMismatched, resolveCurrentCardBedId } from "../utils/ai/a2uiCardOrigin";
import { validatePrescriptionDraftCard } from "../utils/ai/a2uiClinicalValidator";
import {
  createEmptyAiSession,
  resolveRefreshedActiveSession,
} from "../utils/ai/aiAssistantHookHelpers";
import { dataLocalISO } from "../utils/documentoClinico";
import { clonePrescriptionModelItems } from "../utils/prescriptionItemCloner";
import { getDefaultSelectedMedicationIds } from "../utils/protocolPrescriptionBuilder";
import { loadSusSessionDraft, saveSusSessionDraft } from "../utils/susFormSync";

describe("Reauditoria Clínica YMYL — Hardening Residual (P0-R1, P1-R1..R3, P2-N1, P3-N1..N2)", () => {
  it("P0-R1: FolhaA4 e PrintPreview removem #printable-a4-sheet e aplicam no-print em folha bloqueada/anulada (Ctrl+P)", () => {
    const blockedSheet = renderToStaticMarkup(
      <FolhaA4 id="printable-a4-sheet" imprimivel={false}>
        <p>Conteúdo bloqueado</p>
      </FolhaA4>,
    );
    expect(blockedSheet).not.toContain('id="printable-a4-sheet"');
    expect(blockedSheet).toContain("no-print");

    const printableSheet = renderToStaticMarkup(
      <FolhaA4 id="printable-a4-sheet" imprimivel>
        <p>Conteúdo imprimível</p>
      </FolhaA4>,
    );
    expect(printableSheet).toContain('id="printable-a4-sheet"');

    const voidedEnc: ClinicalEncounterEntity = {
      id: "enc-void-ctrlp",
      module: "prescription",
      patient: { ...DEFAULT_PATIENT, id: "pat-1", name: "Paciente Anulado", weightKg: 70 },
      patientId: "pat-1",
      doctor: DEFAULT_DOCTOR,
      clinicId: "ctx-a",
      dateIso: "2026-12-15",
      prescriptionItems: [
        {
          id: "rx-1",
          name: "Amoxicilina 500 mg",
          presentation: "Cápsula",
          route: "Oral",
          doseCalculatedText: "1 cápsula",
          instructions: "1 cápsula 8/8h por 7 dias",
          quantity: "21 cápsulas",
          frequencyText: "8/8h",
          scheduleInterval: "8/8h",
          scheduleTimes: [],
          isContinuous: false,
          regimeReceita: "antimicrobiano",
        },
      ],
      selectedExams: [],
      status: "voided",
      voidReason: "Prescrição retificada",
      startedAt: Date.now(),
      updatedAt: Date.now(),
    };
    const previewHtml = renderToStaticMarkup(
      <PrintPreview
        doctor={DEFAULT_DOCTOR}
        patient={DEFAULT_PATIENT}
        prescriptionItems={[]}
        exams={[]}
        examIndication=""
        certificate={buildBlankCertificate()}
        referral={buildBlankReferral()}
        onBack={vi.fn()}
        historicalEncounter={voidedEnc}
      />,
    );
    expect(previewHtml).not.toContain('id="printable-a4-sheet"');
    expect(previewHtml).toContain("ATENDIMENTO ANULADO");
  });

  it("P1-R1, P1-R2 e P1-R3: modelos pediátricos limpam dose divergente, fila não carimba peso vencido e Nüwa não recarrega Paciente A", () => {
    const modelItems: PrescriptionItem[] = [
      {
        id: "rx-ped-model",
        name: "Amoxicilina 250 mg/5 mL",
        presentation: "Suspensão oral",
        route: "Oral",
        instructions: "Dar 8 mL de 8/8h",
        quantity: "2 frascos",
        frequencyText: "8/8h",
        scheduleInterval: "8/8h",
        scheduleTimes: [],
        isContinuous: false,
        pediatricMedId: "amoxicilina-250",
        doseCalculatedText: "8 mL",
        calculatedFromWeight: 20,
      },
    ];
    const clonedFor10kg = clonePrescriptionModelItems(modelItems, {
      ...DEFAULT_PATIENT,
      id: "pat-child-10",
      ageText: "2 anos",
      weightKg: 10,
      weightMeasuredAtIso: "2026-12-15",
    });
    expect(clonedFor10kg[0]?.doseCalculatedText).toBe("");
    expect(clonedFor10kg[0]?.calculatedFromWeight).toBeUndefined();

    const staleChild: PatientEntity = {
      id: "pat-stale-queue",
      name: "Bebê Fila",
      normalizedName: "bebe fila",
      birthDateIso: "2025-06-01",
      gender: "female",
      weightKg: 9.2,
      weightMeasuredAtIso: "2026-11-01",
      allergies: [],
      primaryClinicId: "ctx-a",
      clinicIds: ["ctx-a"],
      schemaVersion: 1,
      createdAt: 1,
      updatedAt: 1,
    };
    expect(resolveReusedPatientQueueWeightPrefill(staleChild, "2026-12-15")).toBe("");
    expect(
      resolveQueueSubmitWeightKg({
        selectedExistingPatient: staleChild,
        quickWeightEdited: false,
        quickWeightText: "9.2",
      }),
    ).toBeUndefined();
    expect(
      resolveQueueSubmitWeightKg({
        selectedExistingPatient: staleChild,
        quickWeightEdited: true,
        quickWeightText: "9,8",
      }),
    ).toBe(9.8);

    const sessionPatientA = {
      id: "sess-patient-a",
      title: "Paciente A",
      turns: [
        {
          role: "user" as const,
          text: "Dados Paciente A",
          createdAtIso: "2026-12-15T10:00:00Z",
        },
      ],
      createdAt: 10,
      updatedAt: 20,
    };
    const cleanAfterSwitch = createEmptyAiSession();
    expect(resolveRefreshedActiveSession([sessionPatientA], cleanAfterSwitch).id).toBe(
      cleanAfterSwitch.id,
    );
    expect(
      isCardOriginMismatched(
        { encounterId: null, revision: 0, patientId: "p1", bedId: "bed-1" },
        { encounterId: null, revision: 0, patientId: "p1", bedId: "bed-2" },
      ),
    ).toBe(true);
  });

  it("P2-N1, P3-N1 e P3-N2: idoso <=40kg seleciona adulto em protocolo, store bloqueia delete de finalizado/anulado e Editor A4 cita CFM 2.381/2024", async () => {
    const amigdalite = UNIFIED_CLINICAL_PROTOCOLS.find((p) => p.id === "amigdalite-bacteriana");
    expect(amigdalite).toBeDefined();
    if (amigdalite) {
      const ids = getDefaultSelectedMedicationIds(amigdalite, 38, {
        ageText: "82 anos",
        weightCalcEnabled: false,
      });
      expect(ids.length).toBeGreaterThan(0);
      expect(
        amigdalite.medications
          .filter((m) => ids.includes(m.id))
          .every((m) => m.audience !== "pediatric"),
      ).toBe(true);
    }

    const store = new PatientEncounterStore(createInMemoryPatientEncounterBackend());
    const finEnc: ClinicalEncounterEntity = {
      id: "enc-fin-nodelete",
      module: "prescription",
      patient: { ...DEFAULT_PATIENT, id: "pat-fin", name: "Paciente Finalizado" },
      patientId: "pat-fin",
      doctor: DEFAULT_DOCTOR,
      clinicId: "ctx-a",
      dateIso: "2026-12-15",
      prescriptionItems: [],
      selectedExams: [],
      status: "finalized",
      startedAt: 1,
      updatedAt: 1,
    };
    await store.finalizeEncounterAtomic(finEnc);
    await expect(store.deleteEncounter("enc-fin-nodelete")).rejects.toThrow(
      /finalizado ou anulado/i,
    );
    await store.voidEncounter("enc-fin-nodelete", "Retificação");
    await expect(store.deleteEncounter("enc-fin-nodelete")).rejects.toThrow(
      /finalizado ou anulado/i,
    );

    const header = {
      showHeader: true,
      showFooter: true,
      clinicName: "UBS",
      clinicAddress: "",
      doctorName: "Dr",
      doctorCrm: "123",
      doctorSpecialty: "",
      badgeText: "",
      dateText: "",
    };
    const certDenied = buildActiveCertificatePayload(
      { ...DEFAULT_PATIENT, name: "João" },
      {
        ...buildBlankCertificate(),
        patientName: "João",
        documentNumber: "123",
        daysOff: 2,
        includeCID: false,
        cid10Code: "J06.9",
      },
      header,
    );
    expect(certDenied.certHtml).not.toContain("J06.9");

    const certAllowed = buildActiveCertificatePayload(
      { ...DEFAULT_PATIENT, name: "João" },
      {
        ...buildBlankCertificate(),
        patientName: "João",
        documentNumber: "123",
        daysOff: 2,
        includeCID: true,
        cid10Code: "J06.9",
      },
      header,
    );
    expect(certAllowed.certHtml).toContain("J06.9");
    expect(certAllowed.certHtml).toContain("Expressamente autorizado pelo paciente");
    expect(certAllowed.certHtml).toContain("Resolução CFM nº 2.381/2024");
  });

  it("P2/P3 Notas: peso pediátrico sem weightMeasuredAtIso falha fechado, Editor A4 bloqueia authorizedByPatient=false, Nüwa propaga bedId em #hospital e SUS recarrega draft do novo paciente", () => {
    // 1. Fail-closed incondicional sem weightMeasuredAtIso (A2UI + cloner)
    const childWithoutMeasureDate = {
      ...DEFAULT_PATIENT,
      id: "pat-child-no-iso",
      ageText: "4 anos",
      weightKg: 14,
      weightMeasuredAtIso: undefined,
    };
    const a2uiNoDate = validatePrescriptionDraftCard(
      {
        cardType: "prescription_draft",
        items: [
          {
            name: "Amoxicilina Susp 250 mg/5 mL",
            activeIngredient: "amoxicilina",
            presentation: "50 mg/mL",
            route: "Oral",
            quantity: "1 frasco",
            doseCalculatedText: "7 mL",
            frequencyText: "8/8h",
            scheduleInterval: "8/8h",
            instructions: "Dar 7 mL 8/8h",
            isContinuous: false,
            pediatricMedId: "amoxicilina-250-habitual",
          },
        ],
      },
      childWithoutMeasureDate,
    );
    expect(a2uiNoDate.missingWeightBlock).toBe(true);
    expect(a2uiNoDate.canApply).toBe(false);
    expect(a2uiNoDate.items[0]?.doseCalculatedText).toBe("");

    const clonedNoDate = clonePrescriptionModelItems(
      [
        {
          id: "rx-model-14",
          name: "Amoxicilina 250 mg/5 mL",
          presentation: "Suspensão oral",
          route: "Oral",
          instructions: "Dar 7 mL",
          quantity: "1 frasco",
          frequencyText: "8/8h",
          scheduleInterval: "8/8h",
          scheduleTimes: [],
          isContinuous: false,
          pediatricMedId: "amoxicilina-250-habitual",
          doseCalculatedText: "7 mL",
          calculatedFromWeight: 14,
        },
      ],
      childWithoutMeasureDate,
    );
    expect(clonedNoDate[0]?.doseCalculatedText).toBe("");
    expect(clonedNoDate[0]?.calculatedFromWeight).toBeUndefined();

    // Com weightMeasuredAtIso de hoje libera normalmente
    const clonedFresh = clonePrescriptionModelItems(
      [
        {
          id: "rx-model-14b",
          name: "Amoxicilina 250 mg/5 mL",
          presentation: "Suspensão oral",
          route: "Oral",
          instructions: "Dar 7 mL",
          quantity: "1 frasco",
          frequencyText: "8/8h",
          scheduleInterval: "8/8h",
          scheduleTimes: [],
          isContinuous: false,
          pediatricMedId: "amoxicilina-250-habitual",
          doseCalculatedText: "7 mL",
          calculatedFromWeight: 14,
        },
      ],
      { ...childWithoutMeasureDate, weightMeasuredAtIso: dataLocalISO() },
    );
    expect(clonedFresh[0]?.doseCalculatedText).toBe("7 mL");

    // 2. Editor A4 bloqueia CID-10 quando authorizedByPatient === false mesmo com includeCID === true
    const certExplicitlyBlocked = buildActiveCertificatePayload(
      { ...DEFAULT_PATIENT, name: "Maria" },
      {
        ...buildBlankCertificate(),
        includeCID: true,
        cid10Code: "F32.1",
        authorizedByPatient: false,
      } as ReturnType<typeof buildBlankCertificate>,
      {
        showHeader: true,
        showFooter: true,
        clinicName: "UBS",
        clinicAddress: "",
        doctorName: "Dr",
        doctorCrm: "123",
        doctorSpecialty: "",
        badgeText: "",
        dateText: "",
      },
    );
    expect(certExplicitlyBlocked.certHtml).not.toContain("F32.1");

    // 3. Nüwa global em #hospital propaga bedId e bloqueia card em outro leito / fora do hospital
    expect(resolveCurrentCardBedId("hospital", "bed-101")).toBe("bed-101");
    expect(resolveCurrentCardBedId("prescription", "bed-101")).toBeNull();
    expect(
      isCardOriginMismatched(
        { encounterId: null, revision: 0, patientId: "p1", bedId: "bed-101" },
        {
          encounterId: null,
          revision: 0,
          patientId: "p1",
          bedId: resolveCurrentCardBedId("hospital", "bed-202"),
        },
      ),
    ).toBe(true);
    expect(
      isCardOriginMismatched(
        { encounterId: null, revision: 0, patientId: "p1", bedId: "bed-101" },
        {
          encounterId: null,
          revision: 0,
          patientId: "p1",
          bedId: resolveCurrentCardBedId("prescription", "bed-101"),
        },
      ),
    ).toBe(true);

    // 4. SUS recarrega draft do Paciente B (sem descartar) quando patientId/encounterId/revision coincidem
    const storeMap = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => storeMap.get(k) ?? null,
      setItem: (k: string, v: string) => {
        storeMap.set(k, String(v));
      },
      removeItem: (k: string) => {
        storeMap.delete(k);
      },
      clear: () => storeMap.clear(),
    };
    const origLs = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    const origWin = Object.getOwnPropertyDescriptor(globalThis, "window");
    Object.defineProperty(globalThis, "localStorage", {
      value: mockStorage,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: mockStorage },
      configurable: true,
      writable: true,
    });
    try {
      saveSusSessionDraft({
        patientId: "pat-b",
        encounterId: "enc-b",
        encounterRevision: 4,
        viewMode: "form",
        selectedDocIds: ["apac_principal"],
        activeFormDocId: "apac_principal",
        docsSpecificData: { apac_principal: { clinicalJustification: "Justificativa Paciente B" } },
        susPatientExtras: {
          patientRaceColor: "",
          patientEthnicity: "",
          patientHeightCm: "",
          patientEmail: "",
        },
        clinicOverride: {},
      });
      const reloadedB = loadSusSessionDraft("pat-b", true, {
        encounterId: "enc-b",
        encounterRevision: 4,
      });
      expect(reloadedB?.docsSpecificData.apac_principal?.clinicalJustification).toBe(
        "Justificativa Paciente B",
      );
      expect(
        loadSusSessionDraft("pat-a", true, { encounterId: "enc-a", encounterRevision: 3 }),
      ).toBeNull();
    } finally {
      if (origLs) Object.defineProperty(globalThis, "localStorage", origLs);
      if (origWin) Object.defineProperty(globalThis, "window", origWin);
      else Reflect.deleteProperty(globalThis, "window");
    }
  });
});
