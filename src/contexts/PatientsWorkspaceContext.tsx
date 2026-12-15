import type React from "react";
import { createContext, useContext, useMemo, useState } from "react";
import type { ClinicalEncounterEntity } from "../core/domain/clinicalEntities";
import type { PatientEntity, PediatricWeightGuardInfo } from "../core/domain/patientDomain";
import type { WorkContext } from "../types";

export type NavPatientsSubTab = "queue" | "directory";

export interface ClinicSwitchPromptState {
  targetClinicId: string;
  targetClinicName: string;
}

export interface PatientsWorkspaceContextValue {
  activeEncounterId: string | null;
  encounterRevision: number;
  activeWeightGuard: PediatricWeightGuardInfo | null;
  todayEncounters: ClinicalEncounterEntity[];
  carryoverEncounters: ClinicalEncounterEntity[];
  clinicPatients: PatientEntity[];
  historicalPreviewEncounter: ClinicalEncounterEntity | null;
  setHistoricalPreviewEncounter: React.Dispatch<
    React.SetStateAction<ClinicalEncounterEntity | null>
  >;
  pendingClinicSwitchPrompt: ClinicSwitchPromptState | null;
  resolveClinicSwitchPrompt: (mode: "migrate_draft" | "clean_slot" | "cancel") => Promise<void>;
  switchToEncounter: (encounterId: string) => Promise<void>;
  startEncounterForPatient: (patient: PatientEntity) => Promise<ClinicalEncounterEntity | null>;
  addQuickPatientToQueue: (input: {
    name: string;
    weightKg?: number;
    ageText?: string;
    birthDateIso?: string;
    chiefComplaintShort?: string;
    existingPatientId?: string;
  }) => Promise<ClinicalEncounterEntity | null>;
  removeQueueEncounter: (encounterId: string) => Promise<void>;
  finalizeActiveEncounter: () => Promise<boolean>;
  voidHistoricalEncounter: (encounterId: string, reason: string) => Promise<boolean>;
  confirmActivePediatricWeight: (weightKg: number) => Promise<void>;
  switchClinicSafely: (targetClinicId: string) => Promise<void>;
  reloadPatientsAndQueue: () => Promise<void>;
  startNewConsultationSafely?: () => Promise<void>;
  clearHistoricalPreview?: () => void;
  isTransitioning?: boolean;
  vaultModalOpen: boolean;
  setVaultModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  workContexts: WorkContext[];
  activeContext: WorkContext | null;
}

const PatientsWorkspaceContext = createContext<PatientsWorkspaceContextValue | null>(null);

export const PatientsWorkspaceProvider: React.FC<{
  value: PatientsWorkspaceContextValue;
  children: React.ReactNode;
}> = ({ value, children }) => {
  return (
    <PatientsWorkspaceContext.Provider value={value}>{children}</PatientsWorkspaceContext.Provider>
  );
};

export function usePatientsWorkspace(): PatientsWorkspaceContextValue {
  const ctx = useContext(PatientsWorkspaceContext);
  if (!ctx) {
    throw new Error("usePatientsWorkspace deve ser usado dentro de PatientsWorkspaceProvider.");
  }
  return ctx;
}

export function useOptionalPatientsWorkspace(): PatientsWorkspaceContextValue | null {
  return useContext(PatientsWorkspaceContext);
}

/**
 * Estado mínimo local apenas para controlar a abertura da modal do Cofre E2EE sem acoplar App.tsx.
 */
export function useVaultModalUiState() {
  const [vaultModalOpen, setVaultModalOpen] = useState(false);
  return useMemo(() => ({ vaultModalOpen, setVaultModalOpen }), [vaultModalOpen]);
}
