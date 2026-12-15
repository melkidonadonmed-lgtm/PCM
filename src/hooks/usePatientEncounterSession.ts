import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  type ClinicSwitchPromptState,
  type PatientsWorkspaceContextValue,
  useVaultModalUiState,
} from "../contexts/PatientsWorkspaceContext";
import type { ClinicalEncounterEntity } from "../core/domain/clinicalEntities";
import {
  buildEmptyOutpatientPatient,
  type PatientEntity,
  type PediatricWeightGuardInfo,
} from "../core/domain/patientDomain";
import { clinicalRepository } from "../core/storage/clinicalRepository";
import {
  AI_ABORT_STREAMS_EVENT,
  CLINICAL_DATA_CLEARED_EVENT,
  LGPD_CANCEL_AUTOSAVE_EVENT,
} from "../services/lgpdConsentService";
import { dataLocalISO } from "../utils/documentoClinico";
import {
  ACTIVE_CONSULTATION_CLEARED_EVENT,
  dispatchPatientContextSwitchEvent,
  flushRegisteredEditorDraftNow,
} from "./patientEncounterEventBus";
import {
  buildConfirmedWeightGuard,
  createEncounterRecordForPatient,
  createQuickQueueEncounter,
  finalizeAndPersistActiveEncounter,
  hasActiveEncounterWork,
  isPersistedEncounterStillOpen,
  loadClinicQueueAndPatients,
  migrateOpenEncounterToClinic,
  persistConfirmedPediatricWeight,
  readPersistedActiveEncounterId,
  type UsePatientEncounterSessionParams,
  writePersistedActiveEncounterId,
} from "./patientEncounterQueueHelpers";
import {
  buildBlankCertificate,
  buildBlankReferral,
  persistOpenEncounterDraft,
  resolveActivatedEncounterState,
  restoreEncounterAuxDrafts,
} from "./patientEncounterSessionHelpers";

export type { UsePatientEncounterSessionParams };

const ENCOUNTER_AUTOSAVE_DEBOUNCE_MS = 1200;

export function usePatientEncounterSession({
  doctor,
  patient,
  setPatient,
  activeContext,
  workContexts,
  onSwitchContext,
  prescriptionItems,
  selectedExams,
  examIndication,
  certificate,
  referral,
  hydrateConsultationState,
  onShowToast,
}: UsePatientEncounterSessionParams): PatientsWorkspaceContextValue {
  const [activeEncounterId, setActiveEncounterIdState] = useState<string | null>(
    readPersistedActiveEncounterId,
  );
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [encounterRevision, setEncounterRevision] = useState(0);
  const [activeWeightGuard, setActiveWeightGuard] = useState<PediatricWeightGuardInfo | null>(null);
  const [todayEncounters, setTodayEncounters] = useState<ClinicalEncounterEntity[]>([]);
  const [carryoverEncounters, setCarryoverEncounters] = useState<ClinicalEncounterEntity[]>([]);
  const [clinicPatients, setClinicPatients] = useState<PatientEntity[]>([]);
  const [historicalPreviewEncounter, setHistoricalPreviewEncounter] =
    useState<ClinicalEncounterEntity | null>(null);
  const [pendingClinicSwitchPrompt, setPendingClinicSwitchPrompt] =
    useState<ClinicSwitchPromptState | null>(null);

  const { vaultModalOpen, setVaultModalOpen } = useVaultModalUiState();
  const transitionLockRef = useRef(false);
  const reloadSeqRef = useRef(0);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setActiveEncounterId = useCallback((id: string | null) => {
    setActiveEncounterIdState(id);
    writePersistedActiveEncounterId(id);
  }, []);

  const stateRef = useRef({
    doctor,
    patient,
    activeContext,
    prescriptionItems,
    selectedExams,
    examIndication,
    certificate,
    referral,
    activeEncounterId,
    encounterRevision,
  });
  stateRef.current = {
    doctor,
    patient,
    activeContext,
    prescriptionItems,
    selectedExams,
    examIndication,
    certificate,
    referral,
    activeEncounterId,
    encounterRevision,
  };

  const activeClinicId = activeContext?.id || "";

  const runSerialized = useCallback(async <T>(fn: () => Promise<T>): Promise<T | undefined> => {
    if (transitionLockRef.current) return undefined;
    transitionLockRef.current = true;
    setIsTransitioning(true);
    try {
      return await fn();
    } finally {
      transitionLockRef.current = false;
      setIsTransitioning(false);
    }
  }, []);

  const cancelPendingEncounterAutosave = useCallback(() => {
    if (autosaveTimerRef.current !== null) {
      clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
  }, []);

  const reloadPatientsAndQueue = useCallback(async () => {
    const seq = ++reloadSeqRef.current;
    const { queue, carryover, patients } = await loadClinicQueueAndPatients(
      activeClinicId || "ctx-ubs",
    );
    if (seq !== reloadSeqRef.current) return;
    setTodayEncounters(queue);
    setCarryoverEncounters(carryover);
    setClinicPatients(patients);
  }, [activeClinicId]);

  useEffect(() => {
    if (!activeClinicId) return;
    void reloadPatientsAndQueue();
  }, [activeClinicId, reloadPatientsAndQueue]);

  useEffect(() => {
    const persistedId = stateRef.current.activeEncounterId;
    if (!persistedId) return;
    let active = true;
    void isPersistedEncounterStillOpen(persistedId).then((open) => {
      if (active && !open) setActiveEncounterId(null);
    });
    return () => {
      active = false;
    };
  }, [setActiveEncounterId]);

  useEffect(() => {
    if (!activeEncounterId) return undefined;
    cancelPendingEncounterAutosave();
    const draftState = {
      ...stateRef.current,
      activeEncounterId,
      patient,
      prescriptionItems,
      selectedExams,
      examIndication,
      certificate,
      referral,
    };
    autosaveTimerRef.current = setTimeout(() => {
      autosaveTimerRef.current = null;
      void persistOpenEncounterDraft(draftState);
    }, ENCOUNTER_AUTOSAVE_DEBOUNCE_MS);
    return cancelPendingEncounterAutosave;
  }, [
    activeEncounterId,
    patient,
    prescriptionItems,
    selectedExams,
    examIndication,
    certificate,
    referral,
    cancelPendingEncounterAutosave,
  ]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const clearActiveSlotUi = (fullWipe: boolean) => {
      cancelPendingEncounterAutosave();
      setActiveEncounterId(null);
      setActiveWeightGuard(null);
      setHistoricalPreviewEncounter(null);
      if (fullWipe) {
        setTodayEncounters([]);
        setCarryoverEncounters([]);
        setClinicPatients([]);
        setPendingClinicSwitchPrompt(null);
      }
      setEncounterRevision((r) => {
        const next = r + 1;
        dispatchPatientContextSwitchEvent({ encounterId: null, patientId: "", revision: next });
        return next;
      });
    };
    const handleFullCleared = () => clearActiveSlotUi(true);
    const handleActiveOnlyCleared = () => clearActiveSlotUi(false);
    const handlePageHide = () => {
      if (document.visibilityState === "hidden" && stateRef.current.activeEncounterId) {
        cancelPendingEncounterAutosave();
        void persistOpenEncounterDraft(stateRef.current);
      }
    };
    window.addEventListener(LGPD_CANCEL_AUTOSAVE_EVENT, cancelPendingEncounterAutosave);
    window.addEventListener(CLINICAL_DATA_CLEARED_EVENT, handleFullCleared);
    window.addEventListener(ACTIVE_CONSULTATION_CLEARED_EVENT, handleActiveOnlyCleared);
    document.addEventListener("visibilitychange", handlePageHide);
    return () => {
      window.removeEventListener(LGPD_CANCEL_AUTOSAVE_EVENT, cancelPendingEncounterAutosave);
      window.removeEventListener(CLINICAL_DATA_CLEARED_EVENT, handleFullCleared);
      window.removeEventListener(ACTIVE_CONSULTATION_CLEARED_EVENT, handleActiveOnlyCleared);
      document.removeEventListener("visibilitychange", handlePageHide);
    };
  }, [cancelPendingEncounterAutosave, setActiveEncounterId]);

  const activateEncounterRecord = useCallback(
    async (enc: ClinicalEncounterEntity) => {
      cancelPendingEncounterAutosave();
      const resolved = await resolveActivatedEncounterState(enc, activeClinicId || "ctx-ubs");
      const nextRev = stateRef.current.encounterRevision + 1;
      setHistoricalPreviewEncounter(null);
      hydrateConsultationState({
        patient: resolved.nextPatient,
        prescriptionItems: enc.prescriptionItems || [],
        selectedExams: enc.selectedExams || [],
        examIndication: enc.examIndication || "",
        certificate: resolved.certificate,
        referral: resolved.referral,
        clearDraftStorage: true,
      });
      await restoreEncounterAuxDrafts(enc, resolved.nextPatient.id, nextRev);
      setActiveEncounterId(enc.id);
      setActiveWeightGuard(resolved.weightGuard);
      setEncounterRevision(nextRev);
      dispatchPatientContextSwitchEvent({
        encounterId: enc.id,
        patientId: resolved.nextPatient.id,
        revision: nextRev,
      });
    },
    [
      activeClinicId,
      cancelPendingEncounterAutosave,
      hydrateConsultationState,
      setActiveEncounterId,
    ],
  );

  const resetActiveSlotState = useCallback(
    (patientId: string | null = null) => {
      const nextRev = stateRef.current.encounterRevision + 1;
      setHistoricalPreviewEncounter(null);
      setActiveEncounterId(null);
      setActiveWeightGuard(null);
      hydrateConsultationState({
        patient: buildEmptyOutpatientPatient(patientId),
        prescriptionItems: [],
        selectedExams: [],
        examIndication: "",
        certificate: buildBlankCertificate(),
        referral: buildBlankReferral(),
        clearDraftStorage: true,
      });
      setEncounterRevision(nextRev);
      dispatchPatientContextSwitchEvent({ encounterId: null, patientId: "", revision: nextRev });
    },
    [hydrateConsultationState, setActiveEncounterId],
  );

  const startNewConsultationSafely = useCallback(async () => {
    await runSerialized(async () => {
      cancelPendingEncounterAutosave();
      await flushRegisteredEditorDraftNow();
      await persistOpenEncounterDraft(stateRef.current);
      resetActiveSlotState(`pat-${Date.now()}`);
      if (typeof window !== "undefined" && typeof Event === "function") {
        window.dispatchEvent(new Event(AI_ABORT_STREAMS_EVENT));
      }
      await reloadPatientsAndQueue();
    });
  }, [cancelPendingEncounterAutosave, reloadPatientsAndQueue, resetActiveSlotState, runSerialized]);

  const switchToEncounter = useCallback(
    async (encounterId: string) => {
      await runSerialized(async () => {
        cancelPendingEncounterAutosave();
        await flushRegisteredEditorDraftNow();
        await persistOpenEncounterDraft(stateRef.current);

        const target = await clinicalRepository.getEncounterById?.(encounterId);
        if (!target) {
          onShowToast("Atendimento não encontrado na fila local.");
          return;
        }
        if (
          target.status === "finalized" ||
          target.status === "signed" ||
          target.status === "voided"
        ) {
          onShowToast(
            "Atendimentos finalizados ou anulados são somente leitura (use 2ª Via ou Clonar).",
          );
          return;
        }

        await activateEncounterRecord(target);
        await reloadPatientsAndQueue();
        if (target.patient?.name?.trim()) {
          onShowToast(`Atendimento ativo: ${target.patient.name}`);
        }
      });
    },
    [
      activateEncounterRecord,
      cancelPendingEncounterAutosave,
      onShowToast,
      reloadPatientsAndQueue,
      runSerialized,
    ],
  );

  const startEncounterForPatient = useCallback(
    async (patientEntity: PatientEntity): Promise<ClinicalEncounterEntity | null> => {
      const result = await runSerialized(async () => {
        cancelPendingEncounterAutosave();
        await flushRegisteredEditorDraftNow();
        await persistOpenEncounterDraft(stateRef.current);
        const newEncounter = await createEncounterRecordForPatient({
          patientEntity,
          clinicKey: activeClinicId || "ctx-ubs",
          doctor: stateRef.current.doctor,
        });
        await activateEncounterRecord(newEncounter);
        await reloadPatientsAndQueue();
        onShowToast(`Novo atendimento iniciado para ${patientEntity.name}.`);
        return newEncounter;
      });
      return result ?? null;
    },
    [
      activeClinicId,
      activateEncounterRecord,
      cancelPendingEncounterAutosave,
      onShowToast,
      reloadPatientsAndQueue,
      runSerialized,
    ],
  );

  const addQuickPatientToQueue = useCallback<
    PatientsWorkspaceContextValue["addQuickPatientToQueue"]
  >(
    async (input) => {
      const cur = stateRef.current;
      const hasOngoingWork =
        Boolean(cur.activeEncounterId) ||
        Boolean(cur.patient.name.trim()) ||
        cur.prescriptionItems.length > 0 ||
        cur.selectedExams.length > 0;
      const created = await createQuickQueueEncounter({
        input,
        clinicKey: activeClinicId || "ctx-ubs",
        doctor: cur.doctor,
        hasOngoingWork,
      });
      if (!created) return null;
      if (!hasOngoingWork) await activateEncounterRecord(created.encounter);
      await reloadPatientsAndQueue();
      onShowToast(`${created.cleanName} adicionado(a) à fila de hoje.`);
      return created.encounter;
    },
    [activeClinicId, activateEncounterRecord, onShowToast, reloadPatientsAndQueue],
  );

  const removeQueueEncounter = useCallback(
    async (encounterId: string) => {
      await runSerialized(async () => {
        const target = await clinicalRepository.getEncounterById?.(encounterId);
        if (!target || target.status === "finalized" || target.status === "signed") return;
        await clinicalRepository.deleteEncounter?.(encounterId);
        if (stateRef.current.activeEncounterId === encounterId) {
          cancelPendingEncounterAutosave();
          resetActiveSlotState(null);
        }
        await reloadPatientsAndQueue();
      });
    },
    [cancelPendingEncounterAutosave, reloadPatientsAndQueue, resetActiveSlotState, runSerialized],
  );

  const finalizeActiveEncounter = useCallback(async (): Promise<boolean> => {
    const result = await runSerialized(async () => {
      const cur = stateRef.current;
      if (!cur.patient.name.trim()) {
        onShowToast("Informe o nome do paciente antes de finalizar e salvar no histórico.");
        return false;
      }

      cancelPendingEncounterAutosave();
      await flushRegisteredEditorDraftNow();
      const updatedEntity = await finalizeAndPersistActiveEncounter(
        cur,
        activeClinicId || "ctx-ubs",
      );

      resetActiveSlotState(null);
      await reloadPatientsAndQueue();
      onShowToast(`Atendimento de ${updatedEntity.name} finalizado e salvo no histórico.`);
      return true;
    });
    return result ?? false;
  }, [
    activeClinicId,
    cancelPendingEncounterAutosave,
    onShowToast,
    reloadPatientsAndQueue,
    resetActiveSlotState,
    runSerialized,
  ]);

  const voidHistoricalEncounter = useCallback(
    async (encounterId: string, reason: string): Promise<boolean> => {
      if (!reason.trim()) return false;
      const updated = await clinicalRepository.voidEncounter?.(encounterId, reason.trim());
      if (!updated) return false;
      await reloadPatientsAndQueue();
      onShowToast("Atendimento marcado como anulado no histórico.");
      return true;
    },
    [onShowToast, reloadPatientsAndQueue],
  );

  const confirmActivePediatricWeight = useCallback(
    async (weightKg: number) => {
      if (!(weightKg > 0)) return;
      const todayIso = dataLocalISO();
      setPatient((prev) => ({ ...prev, weightKg, weightMeasuredAtIso: todayIso }));
      setActiveWeightGuard((prev) => buildConfirmedWeightGuard(prev, weightKg, todayIso));
      await persistConfirmedPediatricWeight(stateRef.current.patient.id, weightKg, todayIso);
      onShowToast(`Peso atualizado para ${weightKg.toLocaleString("pt-BR")} kg (${todayIso}).`);
    },
    [onShowToast, setPatient],
  );

  const switchClinicSafely = useCallback(
    async (targetClinicId: string) => {
      if (targetClinicId === activeContext?.id) return;
      setHistoricalPreviewEncounter(null);
      if (hasActiveEncounterWork(stateRef.current)) {
        const targetCtx = workContexts.find((c) => c.id === targetClinicId);
        setPendingClinicSwitchPrompt({
          targetClinicId,
          targetClinicName: targetCtx?.clinicName || targetCtx?.name || "Nova Clínica",
        });
        return;
      }

      await onSwitchContext(targetClinicId);
    },
    [activeContext?.id, onSwitchContext, workContexts],
  );

  const resolveClinicSwitchPrompt = useCallback(
    async (mode: "migrate_draft" | "clean_slot" | "cancel") => {
      const prompt = pendingClinicSwitchPrompt;
      setPendingClinicSwitchPrompt(null);
      if (!prompt || mode === "cancel") return;

      await runSerialized(async () => {
        cancelPendingEncounterAutosave();
        setHistoricalPreviewEncounter(null);
        await flushRegisteredEditorDraftNow();
        await persistOpenEncounterDraft(stateRef.current);

        if (mode === "clean_slot") {
          resetActiveSlotState(null);
        } else if (mode === "migrate_draft" && stateRef.current.activeEncounterId) {
          await migrateOpenEncounterToClinic(
            stateRef.current.activeEncounterId,
            prompt.targetClinicId,
          );
        }

        await onSwitchContext(prompt.targetClinicId);
      });
    },
    [
      cancelPendingEncounterAutosave,
      onSwitchContext,
      pendingClinicSwitchPrompt,
      resetActiveSlotState,
      runSerialized,
    ],
  );

  const clearHistoricalPreview = useCallback(() => {
    setHistoricalPreviewEncounter(null);
  }, []);

  return useMemo<PatientsWorkspaceContextValue>(
    () => ({
      activeEncounterId,
      encounterRevision,
      activeWeightGuard,
      todayEncounters,
      carryoverEncounters,
      clinicPatients,
      historicalPreviewEncounter,
      setHistoricalPreviewEncounter,
      clearHistoricalPreview,
      pendingClinicSwitchPrompt,
      resolveClinicSwitchPrompt,
      switchToEncounter,
      startEncounterForPatient,
      addQuickPatientToQueue,
      removeQueueEncounter,
      finalizeActiveEncounter,
      voidHistoricalEncounter,
      confirmActivePediatricWeight,
      switchClinicSafely,
      startNewConsultationSafely,
      reloadPatientsAndQueue,
      isTransitioning,
      vaultModalOpen,
      setVaultModalOpen,
      workContexts,
      activeContext,
    }),
    [
      activeEncounterId,
      encounterRevision,
      activeWeightGuard,
      todayEncounters,
      carryoverEncounters,
      clinicPatients,
      historicalPreviewEncounter,
      clearHistoricalPreview,
      pendingClinicSwitchPrompt,
      resolveClinicSwitchPrompt,
      switchToEncounter,
      startEncounterForPatient,
      addQuickPatientToQueue,
      removeQueueEncounter,
      finalizeActiveEncounter,
      voidHistoricalEncounter,
      confirmActivePediatricWeight,
      switchClinicSafely,
      startNewConsultationSafely,
      reloadPatientsAndQueue,
      isTransitioning,
      vaultModalOpen,
      setVaultModalOpen,
      workContexts,
      activeContext,
    ],
  );
}
