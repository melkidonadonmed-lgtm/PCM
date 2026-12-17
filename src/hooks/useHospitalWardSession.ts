import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DashboardMetricSource } from "../components/hospital/HospitalLabsAndAnalyticsPanel";
import type { HospitalSubViewId } from "../components/hospital/HospitalWardModuleView";
import type {
  HospitalBedPatientRecord,
  HospitalBedScoreEntry,
} from "../core/domain/clinicalEntities";
import { reconcileBedIntoPatientEntity } from "../core/domain/patientAdapters";
import { extractValidatedCns, extractValidatedCpf } from "../core/domain/patientDomain";
import { clinicalRepository } from "../core/storage/clinicalRepository";
import {
  CLINICAL_DATA_CLEARED_EVENT,
  LGPD_CANCEL_AUTOSAVE_EVENT,
} from "../services/lgpdConsentService";
import type { ActiveTab } from "../types";
import { sortScoreEntriesChronologically } from "../utils/hospital/hospitalEvolutionFormatter";
import { HOSPITAL_BEDS_SYNCED_EVENT } from "./patientEncounterEventBus";

interface UseHospitalWardSessionOptions {
  setActiveTab: (tab: ActiveTab) => void;
  setSelectedScoreboardId: (id: string | null) => void;
  onShowToast: (message: string) => void;
  initialSubView?: HospitalSubViewId;
  activeClinicId?: string | null;
}

const SAVE_BED_DEBOUNCE_MS = 300;

export function useHospitalWardSession({
  setActiveTab,
  setSelectedScoreboardId,
  onShowToast,
  initialSubView = "ward_map",
  activeClinicId = null,
}: UseHospitalWardSessionOptions) {
  const [allHospitalBeds, setHospitalBeds] = useState<HospitalBedPatientRecord[]>([]);
  const [showAllClinicsBeds, setShowAllClinicsBeds] = useState(false);
  const [activeHospitalBedId, setActiveHospitalBedId] = useState<string>("");
  const [hospitalSubView, setHospitalSubView] = useState<HospitalSubViewId>(initialSubView);
  const [hospitalDashboardMetricSource, setHospitalDashboardMetricSource] =
    useState<DashboardMetricSource>("labs");
  const [hospitalDashboardScoreAcronym, setHospitalDashboardScoreAcronym] = useState<string | null>(
    null,
  );

  const pendingSavesRef = useRef<Map<string, HospitalBedPatientRecord>>(new Map());
  const debounceTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const reconcilingBedIdsRef = useRef<Set<string>>(new Set());
  const queuedReconcileBedRef = useRef<Map<string, HospitalBedPatientRecord>>(new Map());
  const resolvedBedPatientIdRef = useRef<Map<string, string>>(new Map());
  const deletedBedIdsRef = useRef<Set<string>>(new Set());
  const wipeGenerationRef = useRef(0);
  const activeClinicIdRef = useRef(activeClinicId);
  activeClinicIdRef.current = activeClinicId;
  const hospitalBedsRef = useRef(allHospitalBeds);
  hospitalBedsRef.current = allHospitalBeds;

  const reconcileBedPatientLink = useCallback(async (bed: HospitalBedPatientRecord) => {
    if (bed.isDemoSeed || !bed.patientNameOrInitials?.trim() || !clinicalRepository.upsertPatient) {
      return;
    }
    if (reconcilingBedIdsRef.current.has(bed.id)) {
      queuedReconcileBedRef.current.set(bed.id, bed);
      return;
    }
    reconcilingBedIdsRef.current.add(bed.id);
    const startGeneration = wipeGenerationRef.current;
    let currentBed: HospitalBedPatientRecord | undefined = bed;
    try {
      while (currentBed) {
        if (wipeGenerationRef.current !== startGeneration) break;
        const effectivePatientId =
          currentBed.patientId || resolvedBedPatientIdRef.current.get(currentBed.id);
        let existing = effectivePatientId
          ? await clinicalRepository.getPatientById?.(effectivePatientId)
          : null;
        if (!existing && clinicalRepository.findPatientByNormalizedIdentifier) {
          const cpfNormalized = extractValidatedCpf(currentBed.medicalRecordNumber);
          const cnsNormalized = extractValidatedCns(currentBed.cns);
          if (cpfNormalized || cnsNormalized) {
            existing = await clinicalRepository.findPatientByNormalizedIdentifier({
              cpfNormalized,
              cnsNormalized,
            });
          }
        }
        if (wipeGenerationRef.current !== startGeneration) break;
        const { entity } = reconcileBedIntoPatientEntity(
          existing ?? null,
          currentBed,
          currentBed.clinicId || activeClinicIdRef.current || "unassigned",
        );
        await clinicalRepository.upsertPatient(entity);
        if (wipeGenerationRef.current !== startGeneration) break;
        if (entity.id) {
          resolvedBedPatientIdRef.current.set(currentBed.id, entity.id);
        }
        if (
          !currentBed.patientId &&
          entity.id &&
          clinicalRepository.saveHospitalBed &&
          !deletedBedIdsRef.current.has(currentBed.id) &&
          wipeGenerationRef.current === startGeneration
        ) {
          const targetBedId = currentBed.id;
          const liveBed = hospitalBedsRef.current.find((b) => b.id === targetBedId);
          if (liveBed) {
            const linked = { ...liveBed, patientId: entity.id };
            const pending = pendingSavesRef.current.get(targetBedId);
            if (pending && !pending.patientId) {
              pendingSavesRef.current.set(targetBedId, { ...pending, patientId: entity.id });
            }
            hospitalBedsRef.current = hospitalBedsRef.current.map((b) =>
              b.id === targetBedId ? linked : b,
            );
            setHospitalBeds((prev) =>
              prev.map((b) => (b.id === targetBedId ? { ...b, patientId: entity.id } : b)),
            );
            await clinicalRepository.saveHospitalBed(linked, { skipOutbox: true });
          }
        }
        const nextQueued = queuedReconcileBedRef.current.get(currentBed.id);
        queuedReconcileBedRef.current.delete(currentBed.id);
        currentBed = nextQueued;
      }
    } catch {
      // Melhor esforço sem bloquear fluxo de evolução hospitalar
    } finally {
      reconcilingBedIdsRef.current.delete(bed.id);
    }
  }, []);

  const flushPendingBedSaves = useCallback(() => {
    debounceTimersRef.current.forEach((timer) => {
      clearTimeout(timer);
    });
    debounceTimersRef.current.clear();

    if (clinicalRepository.saveHospitalBed) {
      pendingSavesRef.current.forEach((bed) => {
        const knownPatientId = bed.patientId || resolvedBedPatientIdRef.current.get(bed.id);
        const toSave = knownPatientId ? { ...bed, patientId: knownPatientId } : bed;
        clinicalRepository.saveHospitalBed?.(toSave);
        void reconcileBedPatientLink(toSave);
      });
    }
    pendingSavesRef.current.clear();
  }, [reconcileBedPatientLink]);

  const scheduleBedPersistence = useCallback(
    (updated: HospitalBedPatientRecord) => {
      if (!clinicalRepository.saveHospitalBed) return;
      pendingSavesRef.current.set(updated.id, updated);

      const existingTimer = debounceTimersRef.current.get(updated.id);
      if (existingTimer) {
        clearTimeout(existingTimer);
      }

      const timer = setTimeout(() => {
        debounceTimersRef.current.delete(updated.id);
        const latest = pendingSavesRef.current.get(updated.id);
        if (latest) {
          pendingSavesRef.current.delete(updated.id);
          const knownPatientId = latest.patientId || resolvedBedPatientIdRef.current.get(latest.id);
          const toSave = knownPatientId ? { ...latest, patientId: knownPatientId } : latest;
          clinicalRepository.saveHospitalBed?.(toSave);
          void reconcileBedPatientLink(toSave);
        }
      }, SAVE_BED_DEBOUNCE_MS);

      debounceTimersRef.current.set(updated.id, timer);
    },
    [reconcileBedPatientLink],
  );

  const cancelPendingBedSaves = useCallback(() => {
    debounceTimersRef.current.forEach((timer) => {
      clearTimeout(timer);
    });
    debounceTimersRef.current.clear();
    pendingSavesRef.current.clear();
    queuedReconcileBedRef.current.clear();
  }, []);

  const reloadHospitalBedsFromStorage = useCallback(async () => {
    cancelPendingBedSaves();
    if (!clinicalRepository.listHospitalBeds) return;
    const storedBeds = await clinicalRepository.listHospitalBeds();
    if (storedBeds && storedBeds.length > 0) {
      setHospitalBeds(storedBeds);
      setActiveHospitalBedId((prev) =>
        storedBeds.some((b) => b.id === prev) ? prev : storedBeds[0].id,
      );
    } else {
      setHospitalBeds([]);
      setActiveHospitalBedId("");
    }
  }, [cancelPendingBedSaves]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const handleVisibilityOrUnload = () => {
      if (document.visibilityState === "hidden") {
        flushPendingBedSaves();
      }
    };
    const handleCleared = () => {
      wipeGenerationRef.current += 1;
      cancelPendingBedSaves();
      queuedReconcileBedRef.current.clear();
      resolvedBedPatientIdRef.current.clear();
      hospitalBedsRef.current = [];
      setHospitalBeds([]);
      setActiveHospitalBedId("");
    };
    const handleSynced = () => {
      void reloadHospitalBedsFromStorage();
    };
    window.addEventListener("beforeunload", flushPendingBedSaves);
    window.addEventListener(LGPD_CANCEL_AUTOSAVE_EVENT, cancelPendingBedSaves);
    window.addEventListener(CLINICAL_DATA_CLEARED_EVENT, handleCleared);
    window.addEventListener(HOSPITAL_BEDS_SYNCED_EVENT, handleSynced);
    document.addEventListener("visibilitychange", handleVisibilityOrUnload);
    return () => {
      window.removeEventListener("beforeunload", flushPendingBedSaves);
      window.removeEventListener(LGPD_CANCEL_AUTOSAVE_EVENT, cancelPendingBedSaves);
      window.removeEventListener(CLINICAL_DATA_CLEARED_EVENT, handleCleared);
      window.removeEventListener(HOSPITAL_BEDS_SYNCED_EVENT, handleSynced);
      document.removeEventListener("visibilitychange", handleVisibilityOrUnload);
      flushPendingBedSaves();
    };
  }, [flushPendingBedSaves, cancelPendingBedSaves, reloadHospitalBedsFromStorage]);

  useEffect(() => {
    let mounted = true;
    if (clinicalRepository.listHospitalBeds) {
      clinicalRepository
        .listHospitalBeds()
        .then((stored) => {
          if (!mounted) return;
          if (stored && stored.length > 0) {
            setHospitalBeds(stored);
            setActiveHospitalBedId(stored[0].id);
          } else {
            setHospitalBeds([]);
            setActiveHospitalBedId("");
          }
        })
        .catch(() => {});
    }
    return () => {
      mounted = false;
    };
  }, []);

  const handleUpdateHospitalBed = useCallback(
    (updated: HospitalBedPatientRecord) => {
      const knownPatientId = updated.patientId || resolvedBedPatientIdRef.current.get(updated.id);
      const nextBed = knownPatientId ? { ...updated, patientId: knownPatientId } : updated;
      setHospitalBeds((prev) => prev.map((b) => (b.id === nextBed.id ? nextBed : b)));
      scheduleBedPersistence(nextBed);
    },
    [scheduleBedPersistence],
  );

  const handleCreateHospitalBed = useCallback(
    (created: HospitalBedPatientRecord) => {
      const normalizedCreated: HospitalBedPatientRecord = {
        ...created,
        id: created.id?.trim() || `bed-${crypto.randomUUID()}`,
        clinicId: created.clinicId || activeClinicId || undefined,
        isDemoSeed: false,
      };
      deletedBedIdsRef.current.delete(normalizedCreated.id);
      hospitalBedsRef.current = [...hospitalBedsRef.current, normalizedCreated];
      setHospitalBeds((prev) => [...prev, normalizedCreated]);
      setActiveHospitalBedId(normalizedCreated.id);
      clinicalRepository.saveHospitalBed?.(normalizedCreated);
      void reconcileBedPatientLink(normalizedCreated);
    },
    [activeClinicId, reconcileBedPatientLink],
  );

  const handleDeleteHospitalBed = useCallback((bedId: string) => {
    deletedBedIdsRef.current.add(bedId);
    const existingTimer = debounceTimersRef.current.get(bedId);
    if (existingTimer) {
      clearTimeout(existingTimer);
      debounceTimersRef.current.delete(bedId);
    }
    pendingSavesRef.current.delete(bedId);
    queuedReconcileBedRef.current.delete(bedId);
    resolvedBedPatientIdRef.current.delete(bedId);

    const remaining = hospitalBedsRef.current.filter((b) => b.id !== bedId);
    hospitalBedsRef.current = remaining;
    setHospitalBeds(remaining);
    setActiveHospitalBedId((currId) => (currId === bedId ? remaining[0]?.id || "" : currId));
    clinicalRepository.deleteHospitalBed?.(bedId);
  }, []);

  const handleRecordScoreToHospitalBed = useCallback(
    (bedId: string, entry: HospitalBedScoreEntry, options?: { appendConductToBed?: boolean }) => {
      const existingTimer = debounceTimersRef.current.get(bedId);
      if (existingTimer) {
        clearTimeout(existingTimer);
        debounceTimersRef.current.delete(bedId);
      }
      const pendingBed = pendingSavesRef.current.get(bedId);
      pendingSavesRef.current.delete(bedId);

      const targetBed = pendingBed ?? hospitalBedsRef.current.find((b) => b.id === bedId);
      if (!targetBed) return;

      const nextScoreEntries = sortScoreEntriesChronologically([
        ...(targetBed.scoreEntries || []),
        entry,
      ]);
      const nextConductList =
        options?.appendConductToBed &&
        entry.recommendedConducts &&
        entry.recommendedConducts.length > 0
          ? [
              ...targetBed.conductList,
              ...entry.recommendedConducts.filter((c) => !targetBed.conductList.includes(c)),
            ]
          : targetBed.conductList;

      const updatedBed: HospitalBedPatientRecord = {
        ...targetBed,
        scoreEntries: nextScoreEntries,
        conductList: nextConductList,
        updatedAt: Date.now(),
      };

      hospitalBedsRef.current = hospitalBedsRef.current.map((bed) =>
        bed.id === bedId ? updatedBed : bed,
      );
      setHospitalBeds((prev) => prev.map((bed) => (bed.id === bedId ? updatedBed : bed)));
      clinicalRepository.saveHospitalBed?.(updatedBed);
      onShowToast(
        `Escore ${entry.acronym} (${entry.scoreFormatted} pts) registrado no Leito ${updatedBed.wardAndBed || bedId}.`,
      );
    },
    [onShowToast],
  );

  const handleNavigateToHospitalDashboardFromScore = useCallback(
    (bedId: string, scoreAcronym: string) => {
      setActiveHospitalBedId(bedId);
      setHospitalSubView("analytics_dashboard");
      setHospitalDashboardMetricSource("scores");
      setHospitalDashboardScoreAcronym(scoreAcronym);
      setActiveTab("hospital");
    },
    [setActiveTab],
  );

  const handleOpenScoreboardForBed = useCallback(
    (bed: HospitalBedPatientRecord, calculatorId?: string) => {
      setActiveHospitalBedId(bed.id);
      if (calculatorId) {
        setSelectedScoreboardId(calculatorId);
      }
      setActiveTab("scores");
    },
    [setActiveTab, setSelectedScoreboardId],
  );

  const hospitalBeds = useMemo(() => {
    if (showAllClinicsBeds || !activeClinicId) {
      return allHospitalBeds;
    }
    return allHospitalBeds.filter((bed) => bed.clinicId === activeClinicId);
  }, [allHospitalBeds, showAllClinicsBeds, activeClinicId]);

  const effectiveActiveHospitalBedId = useMemo(
    () =>
      hospitalBeds.some((b) => b.id === activeHospitalBedId)
        ? activeHospitalBedId
        : hospitalBeds[0]?.id || "",
    [hospitalBeds, activeHospitalBedId],
  );

  const hospitalClinicScopeProps = useMemo(
    () => ({
      showAllClinicsBeds,
      onToggleShowAllClinicsBeds: () => setShowAllClinicsBeds((prev) => !prev),
      totalAllClinicsBedsCount: allHospitalBeds.length,
    }),
    [showAllClinicsBeds, allHospitalBeds.length],
  );

  return {
    hospitalBeds,
    allHospitalBeds,
    activeHospitalBedId: effectiveActiveHospitalBedId,
    setActiveHospitalBedId,
    hospitalSubView,
    setHospitalSubView,
    hospitalDashboardMetricSource,
    hospitalDashboardScoreAcronym,
    hospitalClinicScopeProps,
    reloadHospitalBedsFromStorage,
    handleUpdateHospitalBed,
    handleCreateHospitalBed,
    handleDeleteHospitalBed,
    handleRecordScoreToHospitalBed,
    handleNavigateToHospitalDashboardFromScore,
    handleOpenScoreboardForBed,
  };
}
