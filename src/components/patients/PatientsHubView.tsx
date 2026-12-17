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
import { PageHeader } from "../ui/PageHeader";
import { SegmentedControl } from "../ui/SegmentedControl";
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

  return (
    <section
      id="patients-hub-root"
      aria-label="Gestão de Pacientes, Fila do Dia e Histórico"
      className="w-full min-w-0 max-w-7xl mx-auto space-y-3"
    >
      <PageHeader
        title="Pacientes & Histórico Longitudinal"
        subtitle={activeContext?.clinicName || activeContext?.name || "Atendimento Local"}
        icon="groups"
        iconTone="clinical"
        actions={
          <SegmentedControl
            mode="tablist"
            ariaLabel="Subseções de Pacientes"
            value={timelinePatient ? "directory" : subTab}
            onChange={(next) => selectSubTab(next)}
            options={[
              {
                id: "queue",
                label: `Fila do Dia (${todayEncounters.length})`,
                icon: "calendar_today",
                buttonId: "patients-tab-queue",
                ariaControls: "patients-panel-queue",
              },
              {
                id: "directory",
                label: `Diretório & Histórico (${scopedDirectoryCount})`,
                icon: "history",
                buttonId: "patients-tab-directory",
                ariaControls: "patients-panel-directory",
              },
            ]}
          />
        }
      />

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
