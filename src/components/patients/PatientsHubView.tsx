import type React from "react";
import { useEffect, useMemo, useState } from "react";
import {
  type NavPatientsSubTab,
  usePatientsWorkspace,
} from "../../contexts/PatientsWorkspaceContext";
import type { ClinicalEncounterEntity } from "../../core/domain/clinicalEntities";
import type { CloneEncounterResult } from "../../core/domain/patientAdapters";
import type { PatientEntity } from "../../core/domain/patientDomain";
import type { DoctorProfile } from "../../types";
import { Icon } from "../Icon";
import { IconMedallion } from "../ui/IconMedallion";
import { DailyQueuePanel } from "./DailyQueuePanel";
import { PatientDirectoryPanel } from "./PatientDirectoryPanel";
import { PatientTimelinePanel } from "./PatientTimelinePanel";

export interface PatientsHubViewProps {
  doctor: DoctorProfile;
  initialSubTab?: NavPatientsSubTab;
  onSubTabChange?: (tab: NavPatientsSubTab) => void;
  hasActivePatientName?: boolean;
  onNavigateToPrescription: () => void;
  onNavigateToHistoricalPrint: () => void;
  onApplyClonedConsultation: (
    targetPatient: PatientEntity,
    cloneResult: CloneEncounterResult,
  ) => Promise<void>;
}

export const PatientsHubView: React.FC<PatientsHubViewProps> = ({
  doctor,
  initialSubTab = "queue",
  onSubTabChange,
  hasActivePatientName = false,
  onNavigateToPrescription,
  onNavigateToHistoricalPrint,
  onApplyClonedConsultation,
}) => {
  const {
    todayEncounters,
    clinicPatients,
    activeContext,
    startEncounterForPatient,
    setHistoricalPreviewEncounter,
  } = usePatientsWorkspace();

  const [subTab, setSubTab] = useState<NavPatientsSubTab>(initialSubTab);
  const [timelinePatient, setTimelinePatient] = useState<PatientEntity | null>(null);

  useEffect(() => {
    setSubTab(initialSubTab);
    if (initialSubTab === "queue") {
      setTimelinePatient(null);
    }
  }, [initialSubTab]);

  const selectSubTab = (next: NavPatientsSubTab) => {
    setTimelinePatient(null);
    setSubTab(next);
    onSubTabChange?.(next);
  };

  const scopedDirectoryCount = useMemo(() => {
    const activeCid = activeContext?.id;
    if (!activeCid) return clinicPatients.length;
    return clinicPatients.filter((p) => p.clinicIds.length === 0 || p.clinicIds.includes(activeCid))
      .length;
  }, [activeContext?.id, clinicPatients]);

  const handleOpenReprint = (enc: ClinicalEncounterEntity) => {
    setHistoricalPreviewEncounter(enc);
    onNavigateToHistoricalPrint();
  };

  const handleStartNewEncounter = async (pat: PatientEntity) => {
    const created = await startEncounterForPatient(pat);
    if (created) {
      onNavigateToPrescription();
    }
  };

  const handleApplyClone = async (pat: PatientEntity, cloneResult: CloneEncounterResult) => {
    await onApplyClonedConsultation(pat, cloneResult);
    onNavigateToPrescription();
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      selectSubTab(subTab === "queue" ? "directory" : "queue");
    }
  };

  return (
    <section
      id="patients-hub-root"
      aria-label="Gestão de Pacientes, Fila do Dia e Histórico"
      className="w-full min-w-0 max-w-6xl mx-auto space-y-3"
    >
      <div className="cq-card card-surface surface-card-minimal rounded-2xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <IconMedallion icon="groups" tone="clinical" />
          <div className="min-w-0">
            <h1 className="text-sm font-semibold text-[var(--ink-primary)] truncate">
              Pacientes &amp; Histórico Longitudinal
            </h1>
            <p className="text-xs text-[var(--ink-muted)] truncate">
              {activeContext?.clinicName || activeContext?.name || "Atendimento Local"} • Fila
              diária isolada por clínica e prontuário criptografável
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Subseções de Pacientes"
          onKeyDown={handleTabKeyDown}
          className="flex flex-wrap items-center gap-1 p-1 rounded-xl nav-segmented-tray max-w-full"
        >
          <button
            type="button"
            role="tab"
            id="patients-tab-queue"
            aria-controls="patients-panel-queue"
            aria-selected={subTab === "queue" && !timelinePatient}
            onClick={() => selectSubTab("queue")}
            className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer clinical-tabular-nums ${
              subTab === "queue" && !timelinePatient
                ? "btn-tactile-primary font-bold"
                : "text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)]"
            }`}
          >
            <Icon name="calendar_today" size={15} />
            <span>Fila do Dia ({todayEncounters.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            id="patients-tab-directory"
            aria-controls="patients-panel-directory"
            aria-selected={subTab === "directory" || Boolean(timelinePatient)}
            onClick={() => selectSubTab("directory")}
            className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer clinical-tabular-nums ${
              subTab === "directory" || timelinePatient
                ? "btn-tactile-primary font-bold"
                : "text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)]"
            }`}
          >
            <Icon name="history" size={15} />
            <span>Diretório &amp; Histórico ({scopedDirectoryCount})</span>
          </button>
        </div>
      </div>

      {timelinePatient ? (
        <div id="patients-panel-directory" role="tabpanel" aria-labelledby="patients-tab-directory">
          <PatientTimelinePanel
            patient={timelinePatient}
            doctor={doctor}
            onBackToDirectory={() => setTimelinePatient(null)}
            onReprintHistoricalEncounter={handleOpenReprint}
            onApplyCloneToNewConsultation={handleApplyClone}
          />
        </div>
      ) : subTab === "queue" ? (
        <div id="patients-panel-queue" role="tabpanel" aria-labelledby="patients-tab-queue">
          <DailyQueuePanel
            onNavigateToPrescription={onNavigateToPrescription}
            onReprintHistoricalEncounter={handleOpenReprint}
            hasActivePatientName={hasActivePatientName}
          />
        </div>
      ) : (
        <div id="patients-panel-directory" role="tabpanel" aria-labelledby="patients-tab-directory">
          <PatientDirectoryPanel
            onSelectPatientTimeline={(pat) => setTimelinePatient(pat)}
            onStartEncounter={(pat) => void handleStartNewEncounter(pat)}
          />
        </div>
      )}
    </section>
  );
};

export default PatientsHubView;
