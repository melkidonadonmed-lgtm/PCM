import { storageService } from "../services/storageService";
import type {
  DoctorProfile,
  Patient,
  SusDocumentId,
  SusDocumentItem,
  SusFilledFormData,
  WorkContext,
} from "../types";
import { dataLocalISO } from "./documentoClinico";

export const EMPTY_SUS_PATIENT_EXTRAS: SusPatientExtras = {
  patientRaceColor: "",
  patientEthnicity: "",
  patientHeightCm: "",
  patientEmail: "",
};

export const SUS_SESSION_DRAFT_STORAGE_KEY = "prescmed_sus_draft";

export interface SusSessionDraftState {
  patientId: string;
  encounterId?: string | null;
  encounterRevision?: number;
  viewMode: "list" | "form";
  selectedDocIds: SusDocumentId[];
  activeFormDocId: SusDocumentId;
  docsSpecificData: Record<string, Partial<SusFilledFormData>>;
  susPatientExtras: SusPatientExtras;
  clinicOverride: SusClinicOverride;
}

export function loadSusSessionDraft(
  currentPatientId: string,
  _hasPatientData?: boolean,
  options?: { encounterId?: string | null; encounterRevision?: number },
): SusSessionDraftState | null {
  const draft = storageService.loadItem<SusSessionDraftState | null>(
    SUS_SESSION_DRAFT_STORAGE_KEY,
    null,
  );
  if (!draft || typeof draft !== "object") {
    return null;
  }
  const encounterMismatch =
    options?.encounterId !== undefined &&
    draft.encounterId !== undefined &&
    draft.encounterId !== options.encounterId;
  const revisionMismatch =
    options?.encounterRevision !== undefined &&
    ((draft.encounterRevision !== undefined &&
      draft.encounterRevision !== options.encounterRevision) ||
      (!currentPatientId &&
        !draft.patientId &&
        draft.encounterRevision !== options.encounterRevision));
  if (draft.patientId !== currentPatientId || encounterMismatch || revisionMismatch) {
    storageService.removeItem(SUS_SESSION_DRAFT_STORAGE_KEY);
    return null;
  }
  return {
    patientId: typeof draft.patientId === "string" ? draft.patientId : "",
    ...(draft.encounterId !== undefined ? { encounterId: draft.encounterId } : {}),
    ...(draft.encounterRevision !== undefined
      ? { encounterRevision: draft.encounterRevision }
      : {}),
    viewMode: draft.viewMode === "form" ? "form" : "list",
    selectedDocIds: Array.isArray(draft.selectedDocIds) ? draft.selectedDocIds : [],
    activeFormDocId: draft.activeFormDocId || "apac_principal",
    docsSpecificData:
      draft.docsSpecificData && typeof draft.docsSpecificData === "object"
        ? draft.docsSpecificData
        : {},
    susPatientExtras:
      draft.susPatientExtras && typeof draft.susPatientExtras === "object"
        ? {
            patientRaceColor: draft.susPatientExtras.patientRaceColor || "",
            patientEthnicity: draft.susPatientExtras.patientEthnicity || "",
            patientHeightCm: draft.susPatientExtras.patientHeightCm || "",
            patientEmail: draft.susPatientExtras.patientEmail || "",
          }
        : {
            patientRaceColor: "",
            patientEthnicity: "",
            patientHeightCm: "",
            patientEmail: "",
          },
    clinicOverride:
      draft.clinicOverride && typeof draft.clinicOverride === "object" ? draft.clinicOverride : {},
  };
}

export function saveSusSessionDraft(draft: SusSessionDraftState): void {
  storageService.saveItem(SUS_SESSION_DRAFT_STORAGE_KEY, draft);
}

export function clearSusSessionDraft(): void {
  storageService.removeItem(SUS_SESSION_DRAFT_STORAGE_KEY);
}

export interface SusPatientExtras {
  patientRaceColor: SusFilledFormData["patientRaceColor"];
  patientEthnicity: string;
  patientHeightCm: string;
  patientEmail: string;
}

export interface SusClinicOverride {
  clinicName?: string;
  cnes?: string;
}

export type SusRoutedFieldUpdate =
  | {
      kind: "doctor";
      patch: Partial<DoctorProfile>;
      clinicOverride?: SusClinicOverride;
    }
  | {
      kind: "patient";
      patch: Partial<Patient>;
      weightDraft?: string;
    }
  | {
      kind: "susExtra";
      key: keyof SusPatientExtras;
      value: string;
    }
  | {
      kind: "specific";
    };

const DOCTOR_STRING_FIELD_MAP: Partial<Record<keyof SusFilledFormData, keyof DoctorProfile>> = {
  doctorName: "name",
  doctorCrm: "crm",
  doctorCrmState: "crmState",
  doctorSpecialty: "specialty",
  doctorCpf: "cpf",
  doctorCns: "cns",
};

const PATIENT_STRING_FIELD_MAP: Partial<Record<keyof SusFilledFormData, keyof Patient>> = {
  patientName: "name",
  patientCpf: "documentNumber",
  patientCns: "cns",
  patientMotherName: "motherName",
  patientPhone: "phone",
  patientAddress: "address",
  patientNeighborhood: "neighborhood",
  patientCity: "city",
  patientState: "state",
  patientCep: "cep",
  patientBirthDate: "birthDate",
  patientAge: "ageText",
};

export function resolveSusWeightString(
  propWeightKg: number | undefined,
  weightDraft: string | null,
): string {
  const propWeight = propWeightKg || 0;
  if (weightDraft !== null) {
    const parsedDraft = parseFloat(weightDraft.replace(",", ".")) || 0;
    if (parsedDraft === propWeight) {
      return weightDraft;
    }
  }
  return propWeight > 0 ? String(propWeight) : "";
}

export function resolveSusCommonData(
  doctor: DoctorProfile | null | undefined,
  patient: Patient | null | undefined,
  activeContext: WorkContext | null | undefined,
  clinicOverride: SusClinicOverride,
  susPatientExtras: SusPatientExtras,
  weightDraft: string | null,
) {
  const resolvedClinicName =
    clinicOverride.clinicName ??
    (activeContext?.clinicName || doctor?.clinicName || "Unidade Básica de Saúde");
  const resolvedCnes =
    clinicOverride.cnes ??
    (activeContext
      ? activeContext.sphere === "private"
        ? activeContext.cnes || ""
        : activeContext.cnes || doctor?.cnes || ""
      : doctor?.cnes || "");

  return {
    doctorName: doctor?.name ?? "",
    doctorCrm: doctor?.crm ?? "",
    doctorCrmState: doctor?.crmState || "SP",
    doctorSpecialty: doctor?.specialty || "Clínica Médica",
    doctorCnes: resolvedCnes,
    doctorClinicName: resolvedClinicName,
    doctorCpf: doctor?.cpf ?? "",
    doctorCns: doctor?.cns ?? "",

    patientSex: (patient?.sex || "") as SusFilledFormData["patientSex"],
    patientRaceColor: susPatientExtras.patientRaceColor,
    patientEthnicity: susPatientExtras.patientEthnicity,
    patientWeightKg: resolveSusWeightString(patient?.weightKg, weightDraft),
    patientHeightCm: susPatientExtras.patientHeightCm,
    patientEmail: susPatientExtras.patientEmail,

    patientName: patient?.name ?? "",
    patientCns: patient?.cns ?? "",
    patientCpf: patient?.documentNumber ?? "",
    patientBirthDate: patient?.birthDate ?? "",
    patientAge: patient?.ageText ?? "",
    patientGender: patient?.gender || "female",
    patientMotherName: patient?.motherName ?? "",
    patientPhone: patient?.phone ?? "",
    patientAddress: patient?.address ?? "",
    patientNeighborhood: patient?.neighborhood ?? "",
    patientCity: patient?.city ?? "",
    patientState: patient?.state ?? "",
    patientCep: patient?.cep ?? "",
  };
}

export function routeSusFieldUpdate<K extends keyof SusFilledFormData>(
  field: K,
  value: SusFilledFormData[K] | string,
): SusRoutedFieldUpdate {
  const strVal = typeof value === "string" ? value : "";

  const mappedDoctorKey = DOCTOR_STRING_FIELD_MAP[field];
  if (mappedDoctorKey) {
    return { kind: "doctor", patch: { [mappedDoctorKey]: strVal } };
  }
  if (field === "doctorClinicName") {
    return {
      kind: "doctor",
      patch: { clinicName: strVal },
      clinicOverride: { clinicName: strVal },
    };
  }
  if (field === "doctorCnes") {
    return {
      kind: "doctor",
      patch: { cnes: strVal },
      clinicOverride: { cnes: strVal },
    };
  }

  if (
    field === "patientRaceColor" ||
    field === "patientEthnicity" ||
    field === "patientHeightCm" ||
    field === "patientEmail"
  ) {
    return { kind: "susExtra", key: field, value: strVal };
  }

  const mappedPatientKey = PATIENT_STRING_FIELD_MAP[field];
  if (mappedPatientKey) {
    return { kind: "patient", patch: { [mappedPatientKey]: strVal } };
  }
  if (field === "patientGender") {
    return {
      kind: "patient",
      patch: {
        gender: strVal === "male" || strVal === "female" || strVal === "other" ? strVal : "female",
      },
    };
  }
  if (field === "patientSex") {
    return {
      kind: "patient",
      patch: { sex: strVal === "M" || strVal === "F" ? strVal : "" },
    };
  }
  if (field === "patientWeightKg") {
    const parsed = parseFloat(strVal.replace(",", "."));
    const validWeight = Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    return {
      kind: "patient",
      patch: {
        weightKg: validWeight,
        weightMeasuredAtIso: validWeight > 0 ? dataLocalISO() : "",
      },
      weightDraft: strVal,
    };
  }

  return { kind: "specific" };
}

function isNonEmptyLmeList(rows: SusFilledFormData["lmeMedications"]): boolean {
  if (!Array.isArray(rows) || rows.length === 0) return false;
  return rows.some(
    (row) =>
      row.name.trim().length > 0 ||
      (Array.isArray(row.quantities) && row.quantities.some((q) => q.trim().length > 0)),
  );
}

function isNonEmptySecondaryList(rows: SusFilledFormData["apacSecondaryProcedures"]): boolean {
  if (!Array.isArray(rows) || rows.length === 0) return false;
  return rows.some(
    (row) => row.sigtapCode.trim().length > 0 || row.procedureName.trim().length > 0,
  );
}

function isExistingSpecificValuePopulated(
  key: keyof SusFilledFormData,
  value: unknown,
  touchedFields?: ReadonlySet<keyof SusFilledFormData>,
): boolean {
  if (value === undefined || value === null) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (typeof value === "boolean") {
    if (key === "isContrastNeeded") {
      return value === false || Boolean(touchedFields?.has(key));
    }
    return Boolean(touchedFields?.has(key));
  }
  if (key === "lmeMedications") {
    return isNonEmptyLmeList(value as SusFilledFormData["lmeMedications"]);
  }
  if (key === "apacSecondaryProcedures") {
    return isNonEmptySecondaryList(value as SusFilledFormData["apacSecondaryProcedures"]);
  }
  if (Array.isArray(value)) return value.length > 0;
  return false;
}

const SUS_MERGEABLE_CLINICAL_KEYS = new Set<keyof SusFilledFormData>([
  "sigtapCode",
  "procedureName",
  "procedureQuantity",
  "cid10Code",
  "cid10Description",
  "cid10Secondary",
  "cid10AssociatedCauses",
  "clinicalJustification",
  "sinanNumber",
  "symptomsStartDate",
  "renalCreatinine",
  "renalEtfg",
  "isContrastNeeded",
  "gynecologyDum",
  "gynecologyPreviousExam",
  "specimenType",
  "tuberculosisSymptomsDuration",
  "lmeMedicationName",
  "lmeMedicationPosology",
  "lmeMedicationQuantityMonthly",
  "lmeMedications",
  "lmePreviousTreatment",
  "lmePreviousTreatmentReport",
  "lmeIncapable",
  "apacSecondaryProcedures",
]);

/**
 * Mescla campos regulatórios/clínicos de um rascunho SUS no estado específico da guia.
 * Por padrão (`overwriteExisting = false`), preserva qualquer campo já digitado manualmente pelo médico
 * (e permite atualizar `isContrastNeeded` quando ainda está no default não-editado `true`).
 * Por defesa em profundidade, aplica allowlist explícita de chaves clínicas/regulatórias (zero PII).
 */
export function mergeSusDraftIntoSpecificData(
  current: Partial<SusFilledFormData>,
  incomingFields: Partial<SusFilledFormData>,
  incomingLmeMedications: SusFilledFormData["lmeMedications"] | undefined,
  overwriteExisting: boolean,
  touchedFields?: ReadonlySet<keyof SusFilledFormData>,
): Partial<SusFilledFormData> {
  const next: Record<string, unknown> = { ...current };

  for (const [rawKey, rawValue] of Object.entries(incomingFields)) {
    if (rawValue === undefined || rawValue === null) continue;
    const key = rawKey as keyof SusFilledFormData;
    if (!SUS_MERGEABLE_CLINICAL_KEYS.has(key)) continue;
    if (routeSusFieldUpdate(key, rawValue as SusFilledFormData[typeof key]).kind !== "specific") {
      continue;
    }

    if (typeof rawValue === "string" && rawValue.trim().length === 0) continue;
    if (
      key === "lmeMedications" &&
      !isNonEmptyLmeList(rawValue as SusFilledFormData["lmeMedications"])
    ) {
      continue;
    }
    if (
      key === "apacSecondaryProcedures" &&
      !isNonEmptySecondaryList(rawValue as SusFilledFormData["apacSecondaryProcedures"])
    ) {
      continue;
    }

    if (!overwriteExisting && isExistingSpecificValuePopulated(key, next[key], touchedFields)) {
      continue;
    }
    next[key] = rawValue;
  }

  if (isNonEmptyLmeList(incomingLmeMedications)) {
    const existingLme = next.lmeMedications as SusFilledFormData["lmeMedications"];
    if (overwriteExisting || !isNonEmptyLmeList(existingLme)) {
      next.lmeMedications = incomingLmeMedications;
    }
  }

  return next as Partial<SusFilledFormData>;
}

/** Campos próprios de cada documento SUS. Dado clínico abre em branco: quem informa é o médico. */
export function camposIniciaisDoDocumento(_doc?: unknown): Partial<SusFilledFormData> {
  return {
    sigtapCode: "",
    procedureName: "",
    procedureQuantity: "",
    patientChartNumber: "",
    apacResponsibleName: "",
    apacResponsiblePhone: "",
    patientCityIbgeCode: "",
    apacSecondaryProcedures: [],
    cid10Code: "",
    cid10Description: "",
    cid10Secondary: "",
    cid10AssociatedCauses: "",
    clinicalJustification: "",
    sinanNumber: "",
    symptomsStartDate: "",
    renalCreatinine: "",
    renalEtfg: "",
    isContrastNeeded: true,
    gynecologyDum: "",
    gynecologyPreviousExam: "",
    specimenType: "",
    tuberculosisSymptomsDuration: "",
    lmeMedicationName: "",
    lmeMedicationPosology: "",
    lmeMedicationQuantityMonthly: "",
    lmeMedications: [{ name: "", quantities: ["", "", "", "", "", ""] }],
    lmePreviousTreatment: "",
    lmePreviousTreatmentReport: "",
    lmeIncapable: "",
    lmeResponsibleName: "",
  };
}

export function buildSusDocsSpecificMap(
  catalog: readonly SusDocumentItem[],
  savedMap?: Record<string, Partial<SusFilledFormData>>,
): Record<string, Partial<SusFilledFormData>> {
  const map: Record<string, Partial<SusFilledFormData>> = {};
  for (const doc of catalog) {
    map[doc.id] = {
      ...camposIniciaisDoDocumento(doc),
      ...(savedMap?.[doc.id] || {}),
    };
  }
  return map;
}

export function isSusDraftPristine(params: {
  viewMode: "list" | "form";
  selectedDocIds: readonly SusDocumentId[];
  susPatientExtras: SusPatientExtras;
  clinicOverride: SusClinicOverride;
}): boolean {
  return (
    params.viewMode === "list" &&
    params.selectedDocIds.length === 0 &&
    Object.values(params.susPatientExtras).every((v) => !v) &&
    Object.keys(params.clinicOverride).length === 0
  );
}

export function joinSusDocumentsHtml(htmlBlocks: readonly string[]): string {
  const valid = htmlBlocks.filter(Boolean);
  return valid.join(
    '<div class="page-break" style="page-break-after: always; break-after: page; margin-bottom: 24px;"></div>',
  );
}
