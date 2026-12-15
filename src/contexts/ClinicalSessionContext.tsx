import type React from "react";
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { HospitalBedPatientRecord } from "../core/domain/clinicalEntities";
import { PATIENT_CONTEXT_SWITCH_EVENT } from "../hooks/patientEncounterEventBus";
import { AI_ABORT_STREAMS_EVENT } from "../services/lgpdConsentService";
import {
  type ActiveEditorSnapshot,
  AI_UNDO_TTL_MS,
  applyHospitalBedPatch,
  applyPrescriptionItemUpdates,
  type ClinicalBridgeControllerOptions,
  type ClinicalSessionActions,
  type ClinicalSessionBridgeParams,
  type ClinicalSessionState,
  countUniqueMatchedPrescriptionUpdates,
  createClinicalSessionBridgeActions,
  type HospitalBedActionPatch,
  mergeExamItemsDedup,
  type PendingSusDraft,
  type PrescriptionItemUpdate,
  removePrescriptionItemsById,
  resolveHospitalBedTarget,
  type ShowToastOptions,
} from "./clinicalSessionBridgeHelpers";

export type {
  ActiveEditorSnapshot,
  ClinicalBridgeControllerOptions,
  ClinicalSessionActions,
  ClinicalSessionBridgeParams,
  ClinicalSessionState,
  HospitalBedActionPatch,
  PendingSusDraft,
  PrescriptionItemUpdate,
  ShowToastOptions,
};
export {
  AI_UNDO_TTL_MS,
  applyHospitalBedPatch,
  applyPrescriptionItemUpdates,
  countUniqueMatchedPrescriptionUpdates,
  createClinicalSessionBridgeActions,
  mergeExamItemsDedup,
  removePrescriptionItemsById,
  resolveHospitalBedTarget,
};

const ClinicalSessionStateContext = createContext<ClinicalSessionState | null>(null);
const ClinicalSessionActionsContext = createContext<ClinicalSessionActions | null>(null);

export interface ClinicalSessionProviderProps {
  state: ClinicalSessionState;
  actions: ClinicalSessionActions;
  children?: React.ReactNode;
}

export const ClinicalSessionProvider: React.FC<ClinicalSessionProviderProps> = ({
  state,
  actions,
  children,
}) => {
  return (
    <ClinicalSessionActionsContext.Provider value={actions}>
      <ClinicalSessionStateContext.Provider value={state}>
        {children}
      </ClinicalSessionStateContext.Provider>
    </ClinicalSessionActionsContext.Provider>
  );
};

export function useClinicalSessionState(): ClinicalSessionState {
  const ctx = useContext(ClinicalSessionStateContext);
  if (!ctx) {
    throw new Error("useClinicalSessionState deve ser usado dentro de ClinicalSessionProvider.");
  }
  return ctx;
}

export function useClinicalSessionActions(): ClinicalSessionActions {
  const ctx = useContext(ClinicalSessionActionsContext);
  if (!ctx) {
    throw new Error("useClinicalSessionActions deve ser usado dentro de ClinicalSessionProvider.");
  }
  return ctx;
}

export function useOptionalClinicalSessionState(): ClinicalSessionState | null {
  return useContext(ClinicalSessionStateContext);
}

export function useOptionalClinicalSessionActions(): ClinicalSessionActions | null {
  return useContext(ClinicalSessionActionsContext);
}

/**
 * Conecta o estado e callbacks existentes de `App.tsx` aos dois contextos desacoplados,
 * mantendo identidade estável de `actions` e limpando snapshots transientes em eventos LGPD.
 */
export function useClinicalSessionBridge(params: ClinicalSessionBridgeParams): {
  state: ClinicalSessionState;
  actions: ClinicalSessionActions;
  clearTransientState: () => void;
} {
  const latestRef = useRef(params);
  useLayoutEffect(() => {
    latestRef.current = params;
  });

  const [pendingSusDraft, setPendingSusDraft] = useState<PendingSusDraft | null>(null);
  const [canUndoAiAction, setCanUndoAiAction] = useState(false);

  const activeHospitalBed = useMemo<HospitalBedPatientRecord | null>(() => {
    if (params.activeHospitalBed !== undefined) {
      return params.activeHospitalBed;
    }
    if (params.hospitalBeds && params.activeHospitalBedId) {
      return params.hospitalBeds.find((bed) => bed.id === params.activeHospitalBedId) ?? null;
    }
    return null;
  }, [params.activeHospitalBed, params.hospitalBeds, params.activeHospitalBedId]);

  const controller = useMemo(
    () =>
      createClinicalSessionBridgeActions({
        getParams: () => latestRef.current,
        onCanUndoChange: setCanUndoAiAction,
        onPendingSusDraftChange: setPendingSusDraft,
      }),
    [],
  );

  useEffect(() => {
    const onClearTransient = () => {
      controller.clearSessionTransientState();
    };
    if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
      window.addEventListener(AI_ABORT_STREAMS_EVENT, onClearTransient);
      window.addEventListener(PATIENT_CONTEXT_SWITCH_EVENT, onClearTransient);
    }
    return () => {
      if (typeof window !== "undefined" && typeof window.removeEventListener === "function") {
        window.removeEventListener(AI_ABORT_STREAMS_EVENT, onClearTransient);
        window.removeEventListener(PATIENT_CONTEXT_SWITCH_EVENT, onClearTransient);
      }
      controller.dispose();
    };
  }, [controller]);

  const state = useMemo<ClinicalSessionState>(
    () => ({
      activeTab: params.activeTab,
      documentsSubTab: params.documentsSubTab,
      doctor: params.doctor,
      patient: params.patient,
      activeContext: params.activeContext,
      prescriptionItems: params.prescriptionItems,
      selectedExams: params.selectedExams,
      examIndication: params.examIndication,
      certificate: params.certificate,
      referral: params.referral,
      lgpdConsent: params.lgpdConsent,
      cloudUser: params.cloudUser,
      activeHospitalBed,
      pendingSusDraft,
      canUndoAiAction,
    }),
    [
      params.activeTab,
      params.documentsSubTab,
      params.doctor,
      params.patient,
      params.activeContext,
      params.prescriptionItems,
      params.selectedExams,
      params.examIndication,
      params.certificate,
      params.referral,
      params.lgpdConsent,
      params.cloudUser,
      activeHospitalBed,
      pendingSusDraft,
      canUndoAiAction,
    ],
  );

  return {
    state,
    actions: controller.actions,
    clearTransientState: controller.clearSessionTransientState,
  };
}
