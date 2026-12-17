import type React from "react";
import { useEffect, useRef, useState } from "react";
import type { HospitalBedPatientRecord } from "../../core/domain/clinicalEntities";
import { clinicalRepository } from "../../core/storage/clinicalRepository";
import type { DoctorProfile, Patient } from "../../types";
import { calculateHospitalStayDays } from "../../utils/hospital/hospitalEvolutionFormatter";
import {
  DEFAULT_HOSPITAL_BEDS_SEED,
  type MultimodalExtractionResult,
  mergeExtractedHospitalDataIntoBed,
} from "../../utils/hospital/hospitalMultimodalIngestor";
import { ConfirmationModal } from "../ConfirmationModal";
import { Icon } from "../Icon";
import { IconMedallion } from "../ui/IconMedallion";
import { SegmentedControl } from "../ui/SegmentedControl";
import { HospitalBedChatAndSciencePanel } from "./HospitalBedChatAndSciencePanel";
import { HospitalEvolutionFormPanel } from "./HospitalEvolutionFormPanel";
import {
  type DashboardMetricSource,
  HospitalLabsAndAnalyticsPanel,
} from "./HospitalLabsAndAnalyticsPanel";
import { HospitalMultimodalImportModal } from "./HospitalMultimodalImportModal";
import {
  HospitalQuickAdmissionModal,
  type QuickAdmissionMode,
} from "./HospitalQuickAdmissionModal";
import { HospitalWardCensusGrid } from "./HospitalWardCensusGrid";

export type HospitalSubViewId =
  | "ward_map"
  | "evolution_form"
  | "longitudinal_labs"
  | "analytics_dashboard"
  | "science_and_chat";

export interface HospitalWardModuleViewProps {
  darkMode: boolean;
  doctor: DoctorProfile;
  patient: Patient;
  onSendToA4Editor: (html: string, title: string) => void;
  beds?: HospitalBedPatientRecord[];
  activeBedId?: string;
  onSelectBedId?: (bedId: string) => void;
  onUpdateBed?: (updated: HospitalBedPatientRecord) => void;
  onCreateBed?: (created: HospitalBedPatientRecord) => void;
  onDeleteBed?: (bedId: string) => void;
  initialSubView?: HospitalSubViewId;
  onSubViewChange?: (subView: HospitalSubViewId) => void;
  initialDashboardMetricSource?: DashboardMetricSource;
  initialDashboardScoreAcronym?: string | null;
  onOpenScoreboardForBed?: (bed: HospitalBedPatientRecord, calculatorId?: string) => void;
  activeClinicName?: string | null;
  showAllClinicsBeds?: boolean;
  onToggleShowAllClinicsBeds?: () => void;
  totalAllClinicsBedsCount?: number;
}

export const HospitalWardModuleView: React.FC<HospitalWardModuleViewProps> = ({
  darkMode,
  doctor,
  onSendToA4Editor,
  beds: externalBeds,
  activeBedId: externalActiveBedId,
  onSelectBedId,
  onUpdateBed,
  onCreateBed,
  onDeleteBed,
  initialSubView = "ward_map",
  onSubViewChange,
  initialDashboardMetricSource = "labs",
  initialDashboardScoreAcronym = null,
  onOpenScoreboardForBed,
  activeClinicName = null,
  showAllClinicsBeds = false,
  onToggleShowAllClinicsBeds,
  totalAllClinicsBedsCount,
}) => {
  const [internalBeds, setInternalBeds] = useState<HospitalBedPatientRecord[]>(() =>
    externalBeds !== undefined
      ? []
      : DEFAULT_HOSPITAL_BEDS_SEED.map((b) => ({ ...b, isDemoSeed: true })),
  );
  const [internalActiveBedId, setInternalActiveBedId] = useState<string>(() =>
    externalBeds !== undefined ? "" : DEFAULT_HOSPITAL_BEDS_SEED[0].id,
  );
  const [activeSubView, setActiveSubView] = useState<HospitalSubViewId>(initialSubView);
  const [isMultimodalModalOpen, setIsMultimodalModalOpen] = useState(false);
  const [isQuickAdmissionOpen, setIsQuickAdmissionOpen] = useState(false);
  const [quickAdmissionMode, setQuickAdmissionMode] = useState<QuickAdmissionMode>("manual");
  const bedTabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const beds = externalBeds !== undefined ? externalBeds : internalBeds;
  const activeBedId = externalActiveBedId || internalActiveBedId;

  useEffect(() => {
    if (initialSubView) {
      setActiveSubView(initialSubView);
    }
  }, [initialSubView]);

  useEffect(() => {
    if (externalBeds !== undefined) return;
    let mounted = true;
    if (clinicalRepository.listHospitalBeds) {
      clinicalRepository
        .listHospitalBeds()
        .then((stored) => {
          if (!mounted) return;
          if (stored && stored.length > 0) {
            setInternalBeds(stored);
            setInternalActiveBedId(stored[0].id);
          } else {
            setInternalBeds([]);
            setInternalActiveBedId("");
          }
        })
        .catch(() => {});
    }
    return () => {
      mounted = false;
    };
  }, [externalBeds]);

  const activeBed = beds.find((b) => b.id === activeBedId) || beds[0];

  // Garante sincronização limpa de `activeBed` com `ClinicalSessionContext` (App.tsx)
  // em qualquer sub-aba hospitalar para que a Nüwa global (Alt+N) atue sobre o mesmo leito.
  useEffect(() => {
    if (onSelectBedId && activeBed && externalActiveBedId !== activeBed.id) {
      onSelectBedId(activeBed.id);
    }
  }, [onSelectBedId, activeBed, externalActiveBedId]);

  const handleSelectBed = (id: string) => {
    if (onSelectBedId) {
      onSelectBedId(id);
    } else {
      setInternalActiveBedId(id);
    }
  };

  const selectSubView = (nextView: HospitalSubViewId) => {
    setActiveSubView(nextView);
    onSubViewChange?.(nextView);
  };

  const handleOpenBedSubView = (
    bedId: string,
    targetView: "evolution_form" | "longitudinal_labs" | "analytics_dashboard" | "science_and_chat",
  ) => {
    handleSelectBed(bedId);
    selectSubView(targetView);
  };

  const handleUpdateBedRecord = (updated: HospitalBedPatientRecord) => {
    if (onUpdateBed) {
      onUpdateBed(updated);
    } else {
      setInternalBeds((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      clinicalRepository.saveHospitalBed?.(updated);
    }
  };

  const handleConfirmQuickAdmission = (created: HospitalBedPatientRecord) => {
    if (onCreateBed) {
      onCreateBed(created);
    } else {
      setInternalBeds((prev) => [...prev, created]);
      setInternalActiveBedId(created.id);
      clinicalRepository.saveHospitalBed?.(created);
    }
    handleSelectBed(created.id);
    selectSubView("evolution_form");
  };

  const [bedPendingDeleteId, setBedPendingDeleteId] = useState<string | null>(null);
  const bedPendingDelete = bedPendingDeleteId
    ? beds.find((b) => b.id === bedPendingDeleteId) || null
    : null;

  const handleRequestDeleteBedRecord = (bedId: string) => {
    setBedPendingDeleteId(bedId);
  };

  const handleConfirmDeleteBedRecord = () => {
    if (!bedPendingDeleteId) return;
    const targetId = bedPendingDeleteId;
    setBedPendingDeleteId(null);
    if (onDeleteBed) {
      onDeleteBed(targetId);
    } else {
      setInternalBeds((prev) => prev.filter((b) => b.id !== targetId));
      clinicalRepository.deleteHospitalBed?.(targetId);
    }
  };

  const handleOpenQuickAdmissionModal = (mode: QuickAdmissionMode = "manual") => {
    setQuickAdmissionMode(mode);
    setIsQuickAdmissionOpen(true);
  };

  const handleApplyMultimodalExtraction = (extraction: MultimodalExtractionResult) => {
    if (!activeBed) return;
    const merged = mergeExtractedHospitalDataIntoBed(activeBed, extraction);
    handleUpdateBedRecord(merged);
  };

  const subNavItems: ReadonlyArray<{ id: HospitalSubViewId; label: string; icon: string }> = [
    { id: "ward_map", label: `Leitos (${beds.length})`, icon: "local_hospital" },
    { id: "evolution_form", label: "Evolução (EF/LT)", icon: "clinical_notes" },
    { id: "longitudinal_labs", label: "Exames", icon: "biotech" },
    { id: "analytics_dashboard", label: "Conduta × Evolução", icon: "monitor_heart" },
    { id: "science_and_chat", label: "Assistente IA", icon: "science" },
  ];

  const suggestedNextBedCode = `110-${beds.length + 15}`;

  return (
    <div
      id="hospital-ward-module-root"
      data-state="idle"
      aria-busy={false}
      className="w-full min-w-0 max-w-7xl mx-auto flex flex-col gap-3"
    >
      {/* Cabeçalho Principal Enxuto do Módulo Hospitalar */}
      <section className="cq-card card-surface surface-card-minimal min-w-0 max-w-full rounded-2xl p-3.5 sm:p-4 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <IconMedallion icon="local_hospital" tone="primary" />
            <h1 className="text-sm font-semibold tracking-tight text-[var(--text-main)] truncate">
              Módulo Hospitalar e Gestão de Pacientes
            </h1>
          </div>

          {/* Ações Globais de Admissão e Escores */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0 max-w-full">
            <button
              type="button"
              onClick={() => handleOpenQuickAdmissionModal("manual")}
              className="btn-tactile-primary touch-target min-h-[44px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Icon name="person_add" size={14} />
              <span>+ Admitir Paciente</span>
            </button>

            {activeBed && (
              <button
                type="button"
                onClick={() => setIsMultimodalModalOpen(true)}
                className="btn-tactile-secondary touch-target min-h-[44px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Icon name="upload" size={14} className="text-[var(--text-muted)]" />
                <span>Importação Multimodal IA</span>
              </button>
            )}

            {onOpenScoreboardForBed && activeBed && (
              <button
                type="button"
                onClick={() => onOpenScoreboardForBed(activeBed)}
                className="btn-tactile-secondary touch-target min-h-[44px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer clinical-tabular-nums"
              >
                <Icon name="monitor_heart" size={14} className="text-[var(--ink-clinical)]" />
                <span>Escores do Leito ({activeBed.scoreEntries?.length || 0})</span>
              </button>
            )}

            {onToggleShowAllClinicsBeds &&
              (showAllClinicsBeds || (totalAllClinicsBedsCount ?? beds.length) > beds.length) && (
                <button
                  type="button"
                  aria-pressed={showAllClinicsBeds}
                  onClick={onToggleShowAllClinicsBeds}
                  className={`touch-target min-h-[44px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                    showAllClinicsBeds ? "nav-segmented-pill-active" : "btn-tactile-secondary"
                  }`}
                >
                  <Icon name="domain" size={14} />
                  <span className="clinical-tabular-nums">
                    {showAllClinicsBeds
                      ? `Todos os locais (${totalAllClinicsBedsCount ?? beds.length})`
                      : `Mostrar outros locais (${totalAllClinicsBedsCount ?? beds.length})`}
                  </span>
                </button>
              )}
          </div>
        </div>

        {/* Navegação limpa das 5 Visões Hospitalares com roving focus WAI-ARIA */}
        <div className="pt-2 border-t border-[var(--hairline)] min-w-0 max-w-full">
          <SegmentedControl
            mode="tablist"
            ariaLabel="Visões do Módulo Hospitalar"
            value={activeSubView}
            onChange={selectSubView}
            stretch
            options={subNavItems.map((tab) => ({
              id: tab.id,
              label: tab.label,
              icon: tab.icon,
            }))}
          />
        </div>

        {/* Barra Única de Contexto do Paciente Ativo + Troca Rápida */}
        {activeSubView !== "ward_map" && activeBed && (
          <div className="pt-2 border-t border-[var(--hairline)] flex flex-col lg:flex-row lg:items-center justify-between gap-2 min-w-0 max-w-full">
            <nav aria-label="Caminho de navegação" className="min-w-0 shrink-0">
              <ol className="breadcrumbsList">
                <li>
                  <button
                    type="button"
                    onClick={() => selectSubView("ward_map")}
                    className="bg-transparent border-0 p-0 text-[var(--ink-secondary)] hover:text-[var(--ink-accent)] hover:font-bold focus-visible:text-[var(--ink-accent)] focus-visible:font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] rounded whitespace-nowrap cursor-pointer"
                  >
                    Mapa de Leitos
                  </button>
                </li>
                <li>
                  <span aria-current="page" className="font-semibold text-[var(--ink-primary)]">
                    EF/LT {activeBed.wardAndBed} ({activeBed.patientNameOrInitials || "Sem ID"})
                  </span>
                </li>
              </ol>
            </nav>

            <div
              role="tablist"
              aria-label="Seletor instantâneo de leitos da unidade"
              className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none min-w-0"
            >
              {beds.map((bed, idx) => {
                const isSelected = bed.id === activeBed.id;
                const stayDays = calculateHospitalStayDays(bed.dihDateBr);
                return (
                  <button
                    key={bed.id}
                    ref={(el) => {
                      bedTabRefs.current[idx] = el;
                    }}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    tabIndex={isSelected ? 0 : -1}
                    onClick={() => handleSelectBed(bed.id)}
                    onKeyDown={(e) => {
                      if (beds.length <= 1) return;
                      let nextIdx = -1;
                      if (e.key === "ArrowRight") nextIdx = (idx + 1) % beds.length;
                      else if (e.key === "ArrowLeft")
                        nextIdx = (idx - 1 + beds.length) % beds.length;
                      else if (e.key === "Home") nextIdx = 0;
                      else if (e.key === "End") nextIdx = beds.length - 1;
                      if (nextIdx >= 0) {
                        e.preventDefault();
                        handleSelectBed(beds[nextIdx].id);
                        bedTabRefs.current[nextIdx]?.focus();
                      }
                    }}
                    className={`touch-target min-h-[44px] px-3 py-1.5 rounded-xl text-left cursor-pointer shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none ${
                      isSelected
                        ? "nav-segmented-pill-active font-bold"
                        : "btn-tactile-secondary font-medium"
                    }`}
                  >
                    <span className="text-xs font-extrabold clinical-tabular-nums text-[var(--ink-clinical)]">
                      EF/LT {bed.wardAndBed}
                    </span>
                    <span className="text-xs ml-1.5 truncate max-w-36 inline-block align-bottom">
                      {bed.patientNameOrInitials || "Sem ID"}
                    </span>
                    {stayDays > 0 && (
                      <span className="ml-1.5 text-[11px] font-bold px-1.5 py-0.5 rounded-[6px] border border-[var(--hairline)] bg-[var(--surface-chip-muted)] text-[var(--ink-primary)] clinical-tabular-nums">
                        D{stayDays}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Aviso contextual quando a clínica ativa ainda não possui leitos próprios */}
      {beds.length === 0 && (
        <div className="cq-card card-surface surface-card-minimal rounded-2xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5 border border-[var(--hairline)]">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[var(--ink-primary)]">
              Nenhum leito cadastrado{activeClinicName ? ` em ${activeClinicName}` : " neste local"}
              .
            </p>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              Admita o primeiro paciente neste local ou visualize temporariamente leitos de outros
              serviços.
            </p>
          </div>
          {onToggleShowAllClinicsBeds &&
            (totalAllClinicsBedsCount ?? 0) > 0 &&
            !showAllClinicsBeds && (
              <button
                type="button"
                onClick={onToggleShowAllClinicsBeds}
                className="btn-tactile-secondary touch-target min-h-[44px] px-3 rounded-lg text-xs font-semibold cursor-pointer clinical-tabular-nums"
              >
                Mostrar leitos de todos os locais ({totalAllClinicsBedsCount})
              </button>
            )}
        </div>
      )}

      {/* Visão 1 (Padrão): Mapa de Leitos / Censo da Enfermaria */}
      {(activeSubView === "ward_map" || !activeBed) && (
        <HospitalWardCensusGrid
          beds={beds}
          activeBedId={activeBed?.id ?? ""}
          onOpenBedSubView={handleOpenBedSubView}
          onOpenQuickAdmissionModal={handleOpenQuickAdmissionModal}
          onDeleteBed={handleRequestDeleteBedRecord}
        />
      )}

      {/* Visão 2: Prontuário de Evolução e Admissão do Leito */}
      {activeSubView === "evolution_form" && activeBed && (
        <HospitalEvolutionFormPanel
          bedRecord={activeBed}
          doctor={doctor}
          onUpdateBedRecord={handleUpdateBedRecord}
          onOpenMultimodalModal={() => setIsMultimodalModalOpen(true)}
          onSendToA4Editor={onSendToA4Editor}
        />
      )}

      {/* Visão 3 e 4: Monitoramento Longitudinal de Exames e Dashboard Conduta x Evolução */}
      {(activeSubView === "longitudinal_labs" || activeSubView === "analytics_dashboard") &&
        activeBed && (
          <HospitalLabsAndAnalyticsPanel
            mode={activeSubView}
            bedRecord={activeBed}
            onUpdateBedRecord={handleUpdateBedRecord}
            initialMetricSource={initialDashboardMetricSource}
            initialScoreAcronym={initialDashboardScoreAcronym}
            onOpenScoreboardForBed={
              onOpenScoreboardForBed
                ? (calcId) => onOpenScoreboardForBed(activeBed, calcId)
                : undefined
            }
          />
        )}

      {/* Visão 5: Assistente IA do Leito e Agente Science (Motor Gemini + Fallback Offline) */}
      {activeSubView === "science_and_chat" && activeBed && (
        <HospitalBedChatAndSciencePanel
          allBeds={beds}
          activeBed={activeBed}
          onSelectBed={(id) => handleSelectBed(id)}
          onUpdateBed={handleUpdateBedRecord}
        />
      )}

      {/* Modal de Nova Admissão Rápida (Manual ou Prontuário Colado em Novo Leito) */}
      <HospitalQuickAdmissionModal
        isOpen={isQuickAdmissionOpen}
        initialMode={quickAdmissionMode}
        suggestedBedCode={suggestedNextBedCode}
        onClose={() => setIsQuickAdmissionOpen(false)}
        onConfirmNewBed={handleConfirmQuickAdmission}
      />

      {/* Modal de Importação Multimodal para Atualizar o Leito Ativo */}
      {activeBed && (
        <HospitalMultimodalImportModal
          isOpen={isMultimodalModalOpen}
          activeBedCode={activeBed.wardAndBed}
          onClose={() => setIsMultimodalModalOpen(false)}
          onApplyExtraction={handleApplyMultimodalExtraction}
        />
      )}

      {/* Confirmação explícita antes de dar alta ou excluir leito */}
      <ConfirmationModal
        isOpen={Boolean(bedPendingDelete)}
        title="Dar alta ou remover leito?"
        description={
          bedPendingDelete
            ? `Tem certeza que deseja remover o leito ${bedPendingDelete.wardAndBed}${bedPendingDelete.patientNameOrInitials ? ` (${bedPendingDelete.patientNameOrInitials})` : ""} do mapa da enfermaria?`
            : ""
        }
        confirmLabel="Remover leito"
        cancelLabel="Cancelar"
        variant="danger"
        darkMode={darkMode}
        onConfirm={handleConfirmDeleteBedRecord}
        onCancel={() => setBedPendingDeleteId(null)}
      />
    </div>
  );
};

export default HospitalWardModuleView;
