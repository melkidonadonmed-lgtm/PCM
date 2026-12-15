import { PEDIATRIC_MEDICATIONS } from "../../data/pediatricMeds";
import type {
  DoctorProfile,
  ExamItem,
  MedicalCertificate,
  MedicalReferral,
  Patient,
  PrescriptionItem,
  WorkContext,
} from "../../types";
import {
  type AllergyConflictAlert,
  detectAllergyConflicts,
  normalizeAllergyKey,
  reconcileAllergiesOrSet,
} from "../../utils/clinical/allergySafetyCore";
import {
  deriveIsPediatric,
  diffLocalCalendarDays,
  parseLocalIsoToDate,
} from "../../utils/clinical/pediatricAndIdGuards";
import { dataLocalISO } from "../../utils/documentoClinico";
import { buildDosePrescriptionText, calculatePediatricDose } from "../../utils/doseCalculator";
import { parseBedAllergiesList } from "../../utils/hospital/hospitalBedPatientAdapter";
import {
  calculatePatientAgeYearsFromDate,
  parseDateBrOrIsoToIso,
} from "../../utils/hospital/hospitalEvolutionFormatter";
import { classificarReceita } from "../../utils/isSpecialControlOrAntibiotic";
import { notificacaoExigida } from "../../utils/notificacaoDeReceita";
import { clonePrescriptionModelItems } from "../../utils/prescriptionItemCloner";
import type {
  ClinicalEncounterEntity,
  ClinicSnapshot,
  DoctorSnapshot,
  HospitalBedPatientRecord,
} from "./clinicalEntities";
import {
  createPatientEntityId,
  evaluatePediatricWeightStatus,
  extractValidatedCns,
  extractValidatedCpf,
  normalizePatientSearchName,
  type PatientEntity,
  type PediatricWeightGuardInfo,
} from "./patientDomain";

export interface PediatricRecalcDiff {
  itemId: string;
  medName: string;
  previousWeightKg?: number;
  currentWeightKg: number;
  previousDoseText: string;
  nextDoseText: string;
}

export interface CloneEncounterResult {
  prescriptionItems: PrescriptionItem[];
  selectedExams: ExamItem[];
  examIndication?: string;
  certificate: MedicalCertificate;
  referral?: MedicalReferral;
  allergyConflicts: AllergyConflictAlert[];
  blockedPediatricItemIds: string[];
  manualReviewPediatricItemIds: string[];
  recalculatedDiffs: PediatricRecalcDiff[];
  requiresWeightConfirmation: boolean;
  weightGuard: PediatricWeightGuardInfo;
}

export interface HistoricalValiditySummary {
  isExpired: boolean;
  requiresDuplicityHitl: boolean;
  daysElapsed: number | null;
  expiryReasons: string[];
}

export function buildClinicSnapshot(ctx?: WorkContext | null): ClinicSnapshot | undefined {
  if (!ctx) return undefined;
  return {
    id: ctx.id,
    name: ctx.name,
    sphere: ctx.sphere,
    clinicName: ctx.clinicName,
    clinicAddress: ctx.clinicAddress,
    cityState: ctx.cityState,
    clinicPhone: ctx.clinicPhone,
    cnes: ctx.cnes,
    showCnesOnHeader: ctx.showCnesOnHeader,
    examHeaderTitle: ctx.examHeaderTitle,
    logoAlignment: ctx.logoAlignment,
    watermarkType: ctx.watermarkType,
    watermarkOpacity: ctx.watermarkOpacity,
    sheetConfig: ctx.sheetConfig,
  };
}

export function buildDoctorSnapshot(doctor: DoctorProfile): DoctorSnapshot {
  return {
    name: doctor.name,
    crm: doctor.crm,
    crmState: doctor.crmState,
    specialty: doctor.specialty,
    rqe: doctor.rqe,
    cityState: doctor.cityState,
    phone: doctor.phone,
    email: doctor.email,
    cpf: doctor.cpf,
    cns: doctor.cns,
  };
}

export function toOutpatientPatient(
  entity: PatientEntity,
  options?: { enforceFailClosedPediatricWeight?: boolean; todayIso?: string },
): { patient: Patient; weightGuard: PediatricWeightGuardInfo } {
  const todayIso = options?.todayIso ?? dataLocalISO();
  const weightGuard = evaluatePediatricWeightStatus(entity, todayIso);
  const effectiveWeight =
    options?.enforceFailClosedPediatricWeight === true
      ? weightGuard.failClosedWeightKg
      : entity.weightKg;

  let resolvedAgeText = entity.ageText?.trim() || "";
  if (!resolvedAgeText && entity.birthDateIso) {
    const computed = calculatePatientAgeYearsFromDate(entity.birthDateIso, todayIso);
    if (computed) {
      resolvedAgeText = computed.replace(/\s*A$/, " anos");
    }
  }

  return {
    patient: {
      id: entity.id,
      name: entity.name,
      weightKg: effectiveWeight,
      weightMeasuredAtIso: entity.weightMeasuredAtIso,
      weightCalcEnabled: entity.weightCalcEnabled,
      birthDate: entity.birthDateIso || "",
      ageText: resolvedAgeText,
      gender: entity.gender,
      sex: entity.sex ?? "",
      documentNumber: entity.documentNumber || "",
      allergies: [...entity.allergies],
      motherName: entity.motherName,
      notes: entity.notes,
      phone: entity.phone,
      cns: entity.cnsNormalized || "",
      address: entity.address,
      neighborhood: entity.neighborhood,
      city: entity.city,
      state: entity.state,
      cep: entity.cep,
    },
    weightGuard,
  };
}

export function mergeOutpatientIntoPatientEntity(
  existing: PatientEntity | null,
  patient: Patient,
  clinicId: string,
  options?: {
    allowManualAllergyRemoval?: boolean;
    now?: number;
    todayIso?: string;
    stampWeightDate?: boolean;
  },
): PatientEntity {
  const now = options?.now ?? Date.now();
  const todayIso = options?.todayIso ?? dataLocalISO();
  const incomingAllergies = (patient.allergies ?? []).map((a) => a.trim()).filter(Boolean);

  let nextAllergies: string[];
  let nextTombstones: Record<string, number> = { ...(existing?.allergyTombstones ?? {}) };

  if (options?.allowManualAllergyRemoval && existing) {
    const nextNorms = new Set(incomingAllergies.map(normalizeAllergyKey));
    for (const prev of existing.allergies) {
      const prevNorm = normalizeAllergyKey(prev);
      if (prevNorm && !nextNorms.has(prevNorm)) {
        nextTombstones[prevNorm] = now;
      }
    }
    nextAllergies = incomingAllergies;
  } else {
    const reconciled = reconcileAllergiesOrSet(
      existing?.allergies ?? [],
      existing?.allergyTombstones,
      incomingAllergies,
      undefined,
      existing?.updatedAt ?? now,
      now,
    );
    nextAllergies = reconciled.allergies;
    nextTombstones = reconciled.allergyTombstones;
  }

  const normalizedBirthIso =
    parseDateBrOrIsoToIso(patient.birthDate || "") || existing?.birthDateIso || undefined;
  const incomingWeight =
    Number.isFinite(patient.weightKg) && patient.weightKg > 0 ? patient.weightKg : 0;
  const explicitWeightDate = parseDateBrOrIsoToIso(patient.weightMeasuredAtIso || "") || undefined;
  const weightChanged =
    existing !== null && incomingWeight > 0 && incomingWeight !== (existing.weightKg ?? 0);
  const weightKg = incomingWeight > 0 ? incomingWeight : (existing?.weightKg ?? 0);
  const weightMeasuredAtIso =
    incomingWeight > 0
      ? options?.stampWeightDate === true
        ? todayIso
        : explicitWeightDate || (weightChanged ? todayIso : existing?.weightMeasuredAtIso)
      : existing?.weightMeasuredAtIso;

  const clinicIds = Array.from(new Set([...(existing?.clinicIds ?? []), clinicId].filter(Boolean)));
  const cpfNormalized =
    extractValidatedCpf(patient.documentNumber) ?? existing?.cpfNormalized ?? undefined;
  const cnsNormalized =
    extractValidatedCns(patient.cns || patient.documentNumber) ??
    existing?.cnsNormalized ??
    undefined;

  const name = (patient.name || existing?.name || "").trim();

  return {
    id:
      existing?.id ||
      (patient.id && !patient.id.startsWith("pat-") ? patient.id : createPatientEntityId()),
    name,
    normalizedName: normalizePatientSearchName(name),
    documentNumber: patient.documentNumber?.trim() || existing?.documentNumber,
    cpfNormalized,
    cnsNormalized,
    birthDateIso: normalizedBirthIso,
    ageText: patient.ageText?.trim() || existing?.ageText,
    sex: patient.sex ?? existing?.sex ?? "",
    gender: patient.gender || existing?.gender || "male",
    motherName: patient.motherName?.trim() || existing?.motherName,
    phone: patient.phone?.trim() || existing?.phone,
    address: patient.address?.trim() || existing?.address,
    neighborhood: patient.neighborhood?.trim() || existing?.neighborhood,
    city: patient.city?.trim() || existing?.city,
    state: patient.state?.trim() || existing?.state,
    cep: patient.cep?.trim() || existing?.cep,
    weightKg,
    weightMeasuredAtIso,
    weightCalcEnabled: patient.weightCalcEnabled ?? existing?.weightCalcEnabled,
    allergies: nextAllergies,
    ...(Object.keys(nextTombstones).length > 0 ? { allergyTombstones: nextTombstones } : {}),
    notes: patient.notes ?? existing?.notes,
    primaryClinicId: existing?.primaryClinicId || clinicId,
    clinicIds,
    lastEncounterAt: existing?.lastEncounterAt,
    archived: existing?.archived,
    schemaVersion: 1,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
}

export function reconcileBedIntoPatientEntity(
  existing: PatientEntity | null,
  bed: HospitalBedPatientRecord,
  clinicId: string,
  todayIso: string = dataLocalISO(),
): {
  entity: PatientEntity;
  pediatricWeightDivergencePercent?: number;
  requiresWeightReconciliation: boolean;
} {
  const now = Date.now();
  const bedAllergies = parseBedAllergiesList(bed.allergiesText);
  const reconciledAllergies = reconcileAllergiesOrSet(
    existing?.allergies ?? [],
    existing?.allergyTombstones,
    bedAllergies,
    undefined,
    existing?.updatedAt ?? now,
    bed.updatedAt || now,
  );

  const bedWeight =
    typeof bed.vitalSignsLatest?.weightKg === "number" &&
    Number.isFinite(bed.vitalSignsLatest.weightKg) &&
    bed.vitalSignsLatest.weightKg > 0
      ? bed.vitalSignsLatest.weightKg
      : 0;
  const existingWeight = existing?.weightKg ?? 0;

  let pediatricWeightDivergencePercent: number | undefined;
  let requiresWeightReconciliation = false;
  let finalWeight = existingWeight > 0 ? existingWeight : bedWeight;
  let finalWeightDate = existing?.weightMeasuredAtIso;

  const bedMeasuredIso =
    parseDateBrOrIsoToIso(bed.vitalSignsLatest?.measuredAtIso || "") ||
    (bedWeight > 0 ? todayIso : undefined);

  if (existingWeight > 0 && bedWeight > 0) {
    const pct = (Math.abs(bedWeight - existingWeight) / existingWeight) * 100;
    const isPed =
      deriveIsPediatric({
        birthDate: existing?.birthDateIso || bed.birthDateBr,
        ageText: existing?.ageText || bed.ageYearsText,
        weightCalcEnabled: existing?.weightCalcEnabled,
      }) ||
      existingWeight <= 40 ||
      bedWeight <= 40;

    if (isPed && pct > 10) {
      pediatricWeightDivergencePercent = Math.round(pct * 10) / 10;
      requiresWeightReconciliation = true;
    } else if (
      bedMeasuredIso &&
      (!existing?.weightMeasuredAtIso || bedMeasuredIso >= existing.weightMeasuredAtIso)
    ) {
      finalWeight = bedWeight;
      finalWeightDate = bedMeasuredIso;
    }
  } else if (bedWeight > 0 && existingWeight <= 0) {
    finalWeight = bedWeight;
    finalWeightDate = bedMeasuredIso;
  }

  const birthDateIso = parseDateBrOrIsoToIso(bed.birthDateBr || "") || existing?.birthDateIso;
  const name = (existing?.name || bed.patientNameOrInitials || "").trim();
  const clinicIds = Array.from(new Set([...(existing?.clinicIds ?? []), clinicId].filter(Boolean)));

  return {
    entity: {
      id: existing?.id || bed.patientId || createPatientEntityId(),
      name,
      normalizedName: normalizePatientSearchName(name),
      documentNumber: existing?.documentNumber || bed.medicalRecordNumber,
      cpfNormalized: existing?.cpfNormalized ?? extractValidatedCpf(bed.medicalRecordNumber),
      cnsNormalized: existing?.cnsNormalized ?? extractValidatedCns(bed.cns),
      birthDateIso,
      ageText: existing?.ageText || bed.ageYearsText,
      sex: existing?.sex ?? "",
      gender: existing?.gender ?? "other",
      motherName: existing?.motherName,
      phone: existing?.phone,
      address: existing?.address,
      neighborhood: existing?.neighborhood,
      city: existing?.city,
      state: existing?.state,
      cep: existing?.cep,
      weightKg: finalWeight,
      weightMeasuredAtIso: finalWeightDate,
      weightCalcEnabled: existing?.weightCalcEnabled,
      allergies: reconciledAllergies.allergies,
      ...(Object.keys(reconciledAllergies.allergyTombstones).length > 0
        ? { allergyTombstones: reconciledAllergies.allergyTombstones }
        : {}),
      notes: existing?.notes,
      primaryClinicId: existing?.primaryClinicId || clinicId,
      clinicIds,
      lastEncounterAt: existing?.lastEncounterAt,
      archived: existing?.archived,
      schemaVersion: 1,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    },
    pediatricWeightDivergencePercent,
    requiresWeightReconciliation,
  };
}

export function getDefaultSelectedCloneItemIds(items: readonly PrescriptionItem[]): string[] {
  return items
    .filter((item) => {
      const regime = classificarReceita(item);
      return regime === "simples" && item.isContinuous === true;
    })
    .map((item) => item.id);
}

/**
 * Clona um atendimento arquivado para nova consulta cumprindo todas as travas YMYL/CFM/ANVISA:
 * 1) Jamais clona atestados médicos (prevenção de atestado retroativo e sigilo CID-10 CFM 2.381/2024);
 * 2) Reclassifica todo medicamento via `classificarReceita` + novos IDs;
 * 3) Checa alergias atuais do paciente (HITL #2);
 * 4) Recalcula itens pediátricos mapeados ao peso confirmado atual e quarentena itens manuais (HITL #1).
 */
export function cloneEncounterForNewConsultation(
  source: ClinicalEncounterEntity,
  currentPatient: PatientEntity,
  targetClinic: WorkContext,
  doctor: DoctorProfile,
  options?: {
    todayIso?: string;
    selectedItemIds?: string[];
    includeExams?: boolean;
    includeReferral?: boolean;
  },
): CloneEncounterResult {
  const todayIso = options?.todayIso ?? dataLocalISO();
  const todayDt = parseLocalIsoToDate(todayIso) ?? new Date();
  const cityState = (targetClinic.cityState || doctor.cityState || "").trim();

  const returnDt = new Date(todayDt);
  returnDt.setDate(returnDt.getDate() + 2);
  const cleanCertificate: MedicalCertificate = {
    id: `cert-${Date.now()}`,
    patientName: currentPatient.name,
    documentType: "CPF",
    documentNumber: currentPatient.documentNumber || "",
    daysOff: 2,
    startDate: todayIso,
    endDate: dataLocalISO(returnDt),
    periodText: "por motivo de doença e necessidade de repouso",
    includeCID: false,
    cid10Code: "",
    cid10Description: "",
    observations:
      "Paciente necessita de repouso e hidratação domiciliar durante o período estipulado.",
    cityDateText: `${cityState || "Brasil"}, ${todayDt.toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" })}`,
  };

  const selectedSet = options?.selectedItemIds ? new Set(options.selectedItemIds) : null;
  const sourceItems = selectedSet
    ? source.prescriptionItems.filter((item) => selectedSet.has(item.id))
    : source.prescriptionItems;

  const weightGuard = evaluatePediatricWeightStatus(currentPatient, todayIso, sourceItems);
  const clonedRaw = clonePrescriptionModelItems(sourceItems);
  const allergyConflicts = detectAllergyConflicts(clonedRaw, currentPatient.allergies);
  const blockedPediatricItemIds: string[] = [];
  const manualReviewPediatricItemIds: string[] = [];
  const recalculatedDiffs: PediatricRecalcDiff[] = [];

  const finalItems: PrescriptionItem[] = [];
  for (const item of clonedRaw) {
    const isPedItem =
      item.calculatedFromWeight != null ||
      item.pediatricMedId != null ||
      deriveIsPediatric(
        {
          weightCalcEnabled: currentPatient.weightCalcEnabled,
          birthDate: currentPatient.birthDateIso,
          ageText: currentPatient.ageText,
        },
        [item],
      );

    if (!isPedItem) {
      finalItems.push(item);
      continue;
    }

    if (weightGuard.failClosedWeightKg <= 0) {
      blockedPediatricItemIds.push(item.id);
      continue;
    }

    const pedMed = item.pediatricMedId
      ? PEDIATRIC_MEDICATIONS.find((m) => m.id === item.pediatricMedId)
      : undefined;

    if (!pedMed) {
      manualReviewPediatricItemIds.push(item.id);
      finalItems.push(item);
      continue;
    }

    const calc = calculatePediatricDose(pedMed, weightGuard.failClosedWeightKg);
    const nextDoseText =
      pedMed.unitType === "drops" && calc.calculatedDrops !== undefined
        ? `${calc.dropsText} (${calc.volumeText})`
        : pedMed.unitType === "fixed"
          ? pedMed.doseCustomLabel || "Conforme orientação"
          : `${calc.volumeText} (${calc.rawDoseText})`;

    if (item.calculatedFromWeight !== weightGuard.failClosedWeightKg) {
      recalculatedDiffs.push({
        itemId: item.id,
        medName: item.name,
        previousWeightKg: item.calculatedFromWeight,
        currentWeightKg: weightGuard.failClosedWeightKg,
        previousDoseText: item.doseCalculatedText,
        nextDoseText,
      });
    }

    finalItems.push({
      ...item,
      doseCalculatedText: nextDoseText,
      instructions: buildDosePrescriptionText({
        dosePhrase: calc.dosePhrase,
        route: item.route || pedMed.route,
        frequencyText: item.frequencyText || pedMed.frequency,
        durationDays: item.durationDays,
      }),
      calculatedFromWeight: weightGuard.failClosedWeightKg,
    });
  }

  return {
    prescriptionItems: finalItems,
    selectedExams:
      options?.includeExams === false
        ? []
        : source.selectedExams.map((ex) => ({ ...ex, selected: true })),
    examIndication: options?.includeExams === false ? "" : source.examIndication,
    certificate: cleanCertificate,
    referral:
      options?.includeReferral && source.referral
        ? {
            ...source.referral,
            patientName: currentPatient.name,
            documentNumber: currentPatient.documentNumber || "",
            date: todayIso,
          }
        : undefined,
    allergyConflicts,
    blockedPediatricItemIds,
    manualReviewPediatricItemIds,
    recalculatedDiffs,
    requiresWeightConfirmation:
      blockedPediatricItemIds.length > 0 || weightGuard.requiresConfirmation,
    weightGuard,
  };
}

export function evaluateHistoricalPrescriptionValidity(
  items: readonly PrescriptionItem[],
  issuedDateIso?: string,
  todayIso: string = dataLocalISO(),
): HistoricalValiditySummary {
  const daysElapsed = diffLocalCalendarDays(issuedDateIso, todayIso);
  if (daysElapsed === null) {
    const hasRestricted = items.some((i) => classificarReceita(i) !== "simples");
    return {
      isExpired: hasRestricted,
      requiresDuplicityHitl: hasRestricted,
      daysElapsed: null,
      expiryReasons: hasRestricted
        ? [
            "Data de emissão histórica ausente ou inválida — receita restrita tratada como vencida por segurança.",
          ]
        : [],
    };
  }

  const expiryReasons: string[] = [];
  let hasControlledOrAbx = false;

  for (const item of items) {
    const regime = classificarReceita(item);
    if (regime === "antimicrobiano") {
      hasControlledOrAbx = true;
      const limit = item.isContinuous ? 90 : 10;
      if (daysElapsed > limit) {
        expiryReasons.push(
          `${item.name}: validade RDC 471/2021 expirada (${daysElapsed} dias; máx. ${limit} dias).`,
        );
      }
    } else if (regime === "controle_especial") {
      hasControlledOrAbx = true;
      const notif = notificacaoExigida(item.name);
      const limit = notif?.lista === "C3" ? 20 : 30;
      if (daysElapsed > limit) {
        expiryReasons.push(
          `${item.name}: validade Portaria 344/98 expirada (${daysElapsed} dias; máx. ${limit} dias).`,
        );
      }
    }
  }

  return {
    isExpired: expiryReasons.length > 0,
    requiresDuplicityHitl: hasControlledOrAbx,
    daysElapsed,
    expiryReasons,
  };
}
