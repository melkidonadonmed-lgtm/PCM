import type React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useOptionalPatientsWorkspace } from "../../contexts/PatientsWorkspaceContext";
import type {
  HospitalBedPatientRecord,
  HospitalBedScoreEntry,
} from "../../core/domain/clinicalEntities";
import {
  DEFAULT_SCOREBOARD_CALCULATOR,
  getLoadedCalculatorByIdOrSlug,
  loadCalculatorByIdOrSlug,
  loadScoreBlock,
} from "../../data/scores/scoreboardBlockLoader";
import {
  DEFAULT_QUICK_PIN_IDS,
  SCOREBOARD_MANIFEST,
  SCOREBOARD_TOTAL_COUNT,
  searchScoreboardCatalog,
} from "../../data/scores/scoreboardManifest";
import { PATIENT_CONTEXT_SWITCH_EVENT } from "../../hooks/patientEncounterEventBus";
import { storageService } from "../../services/storageService";
import type { Patient, PrescriptionItem } from "../../types";
import {
  computeAgeDaysFromBirthOrText,
  computeAgeYearsFromBirthDate,
} from "../../utils/clinical/pediatricAndIdGuards";
import {
  DOBUTAMINE_PROTOCOL,
  NITROGLYCERIN_PROTOCOL,
  NOREPINEPHRINE_PROTOCOL,
  VASOPRESSIN_PROTOCOL,
} from "../../utils/scores/infusionEngine";
import type { Calculator } from "../../utils/scores/scoreTypes";
import { Icon } from "../Icon";
import { IconMedallion } from "../ui/IconMedallion";
import { EparadaAndScreeningPanel } from "./EparadaAndScreeningPanel";
import { ScoreBicInfusionCard } from "./ScoreBicInfusionCard";
import { ScoreCalculatorDetailView } from "./ScoreCalculatorDetailView";
import { ScoreCatalogTabSection } from "./ScoreCatalogTabSection";

const FAVORITES_STORAGE_KEY = "prescmed_scoreboard_favorites_v1";

export type ScoreboardTabMode = "CALCULATOR" | "CATALOG" | "BIC_DVA" | "EPARADA_ONCO";

export function resolveScoreboardAgeYears(
  patient: Pick<Patient, "birthDate" | "ageText">,
): number | null {
  const byBirth = computeAgeYearsFromBirthDate(patient.birthDate);
  if (byBirth !== null && byBirth >= 0) return byBirth;
  const byTextDays = computeAgeDaysFromBirthOrText(undefined, patient.ageText);
  if (byTextDays !== null && byTextDays >= 0) {
    return Math.floor(byTextDays / 365.25);
  }
  return null;
}

interface ScoreboardModuleViewProps {
  patient: Patient;
  initialCalculatorId?: string | null;
  onUpdatePatientWeight?: (weightKg: number) => void;
  onAddPrescriptionItem?: (item: PrescriptionItem) => void;
  onAddExamById?: (examId: string) => void;
  onSendToA4Editor?: (html: string, title?: string) => void;
  hospitalBeds?: HospitalBedPatientRecord[];
  activeHospitalBedId?: string;
  onSelectHospitalBed?: (bedId: string) => void;
  onRecordScoreToBed?: (
    bedId: string,
    entry: HospitalBedScoreEntry,
    options?: { appendConductToBed?: boolean },
  ) => void;
  onNavigateToHospitalDashboard?: (bedId: string, scoreAcronym: string) => void;
  onReturnToHospitalBed?: (bedId: string) => void;
}

export const ScoreboardModuleView: React.FC<ScoreboardModuleViewProps> = ({
  patient,
  initialCalculatorId,
  onUpdatePatientWeight,
  onAddPrescriptionItem,
  onAddExamById,
  onSendToA4Editor,
  hospitalBeds = [],
  activeHospitalBedId,
  onSelectHospitalBed,
  onRecordScoreToBed,
  onNavigateToHospitalDashboard,
  onReturnToHospitalBed,
}) => {
  const [tabMode, setTabMode] = useState<ScoreboardTabMode>("CALCULATOR");
  const [activeCalculator, setActiveCalculator] = useState<Calculator>(
    () =>
      getLoadedCalculatorByIdOrSlug(initialCalculatorId || "calc_qsofa") ??
      DEFAULT_SCOREBOARD_CALCULATOR,
  );
  const [isLoadingBlock, setIsLoadingBlock] = useState<boolean>(false);
  const requestSeqRef = useRef<number>(0);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedBlockId, setSelectedBlockId] = useState<string>("ALL");
  const [onlyFavoritesFilter, setOnlyFavoritesFilter] = useState<boolean>(false);
  const activeHospitalBed = useMemo(
    () => hospitalBeds.find((b) => b.id === activeHospitalBedId) ?? hospitalBeds[0],
    [hospitalBeds, activeHospitalBedId],
  );
  const [bedIdentifier, setBedIdentifier] = useState<string>(
    activeHospitalBed?.wardAndBed || "UTI-01",
  );

  useEffect(() => {
    if (activeHospitalBed?.wardAndBed) {
      setBedIdentifier(activeHospitalBed.wardAndBed);
    }
  }, [activeHospitalBed?.wardAndBed]);

  const patientsWs = useOptionalPatientsWorkspace();
  const encounterRevision = patientsWs?.encounterRevision ?? 0;
  const activeWeightGuard = patientsWs?.activeWeightGuard ?? null;
  const isWeightStale = Boolean(activeWeightGuard?.requiresConfirmation);
  const [patientResetNonce, setPatientResetNonce] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const onSwitch = () => setPatientResetNonce((n) => n + 1);
    window.addEventListener(PATIENT_CONTEXT_SWITCH_EVENT, onSwitch);
    return () => window.removeEventListener(PATIENT_CONTEXT_SWITCH_EVENT, onSwitch);
  }, []);

  const [localWeightKg, setLocalWeightKg] = useState<number>(() =>
    !isWeightStale && Number.isFinite(patient.weightKg) && patient.weightKg > 0
      ? patient.weightKg
      : 0,
  );

  const patientAgeYears = useMemo<number | null>(
    () => resolveScoreboardAgeYears(patient),
    [patient],
  );

  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => {
    const saved = storageService.loadItem<string[] | null>(FAVORITES_STORAGE_KEY, null);
    return Array.isArray(saved) && saved.length > 0 ? saved : DEFAULT_QUICK_PIN_IDS;
  });

  const handleSelectScore = useCallback((idOrSlug: string) => {
    const syncCalc = getLoadedCalculatorByIdOrSlug(idOrSlug);
    if (syncCalc) {
      requestSeqRef.current += 1;
      setIsLoadingBlock(false);
      setActiveCalculator(syncCalc);
      setTabMode("CALCULATOR");
      return;
    }
    const seq = ++requestSeqRef.current;
    setIsLoadingBlock(true);
    void loadCalculatorByIdOrSlug(idOrSlug).then((loaded) => {
      if (seq !== requestSeqRef.current) return;
      setIsLoadingBlock(false);
      if (loaded) {
        setActiveCalculator(loaded);
        setTabMode("CALCULATOR");
      }
    });
  }, []);

  useEffect(() => {
    if (initialCalculatorId) {
      handleSelectScore(initialCalculatorId);
    }
  }, [initialCalculatorId, handleSelectScore]);

  useEffect(() => {
    if (selectedBlockId !== "ALL") {
      void loadScoreBlock(selectedBlockId);
    }
  }, [selectedBlockId]);

  useEffect(() => {
    void patient.id;
    void encounterRevision;
    void patientResetNonce;
    const nextWeight =
      !isWeightStale && Number.isFinite(patient.weightKg) && patient.weightKg > 0
        ? patient.weightKg
        : 0;
    setLocalWeightKg(nextWeight);
  }, [patient.weightKg, patient.id, encounterRevision, patientResetNonce, isWeightStale]);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const handleToggleFavorite = (calcId: string) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(calcId) ? prev.filter((id) => id !== calcId) : [...prev, calcId];
      storageService.saveItem(FAVORITES_STORAGE_KEY, next);
      return next;
    });
  };

  const handleWeightUpdate = (newWeight: number) => {
    const safeWeight = Number.isFinite(newWeight) && newWeight > 0 ? newWeight : 0;
    setLocalWeightKg(safeWeight);
    if (onUpdatePatientWeight) {
      onUpdatePatientWeight(safeWeight);
    }
    if (safeWeight > 0 && patientsWs?.confirmActivePediatricWeight) {
      void patientsWs.confirmActivePediatricWeight(safeWeight);
    }
  };

  const filteredManifest = useMemo(
    () => searchScoreboardCatalog(searchQuery, selectedBlockId, favoriteSet, onlyFavoritesFilter),
    [searchQuery, selectedBlockId, favoriteSet, onlyFavoritesFilter],
  );

  const quickPinManifestItems = useMemo(
    () => SCOREBOARD_MANIFEST.filter((item) => favoriteSet.has(item.id)).slice(0, 10),
    [favoriteSet],
  );

  return (
    <section
      className="w-full max-w-7xl mx-auto flex flex-col gap-3"
      aria-label="Módulo de Escores Clínicos e Ferramentas de Apoio"
      aria-busy={isLoadingBlock}
      data-state={isLoadingBlock ? "loading" : "idle"}
    >
      {/* Cabeçalho Enxuto da Bancada Scoreboard CDSS */}
      <div className="cq-card card-surface surface-card-minimal rounded-2xl p-3.5 sm:p-4 flex flex-col gap-2.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <IconMedallion icon="monitor_heart" tone="clinical" />
            <h1 className="text-sm font-semibold tracking-tight text-[var(--text-main)] truncate">
              Scoreboard CDSS
            </h1>
            <span className="rounded-md bg-[var(--surface-chip-muted)] border border-[var(--border-subtle)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--text-secondary)] clinical-tabular-nums">
              {SCOREBOARD_TOTAL_COUNT} Escores Monográficos
            </span>
            {activeHospitalBed && onReturnToHospitalBed && (
              <button
                type="button"
                onClick={() => onReturnToHospitalBed(activeHospitalBed.id)}
                className="touch-target btn-tactile-secondary min-h-[44px] inline-flex items-center gap-1.5 rounded-[10px] px-3 py-1 text-xs font-semibold clinical-tabular-nums"
                title={`Retornar diretamente ao prontuário do Leito ${activeHospitalBed.wardAndBed}`}
              >
                <Icon name="arrow_back" size={14} />
                <span>Voltar ao Leito {activeHospitalBed.wardAndBed}</span>
              </button>
            )}
            <section aria-label="Caminho de navegação" className="hidden 2xl:block">
              <ol className="breadcrumbsList">
                <li>
                  <button
                    type="button"
                    className="touch-target min-h-[44px] inline-flex items-center px-1 bg-transparent border-0 text-[var(--ink-secondary)] hover:text-[var(--ink-accent)] hover:font-bold focus-visible:text-[var(--ink-accent)] focus-visible:font-bold focus-visible:outline-none whitespace-nowrap cursor-pointer"
                    onClick={() => setTabMode("CATALOG")}
                  >
                    Escores Clínicos
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    className="touch-target min-h-[44px] inline-flex items-center px-1 bg-transparent border-0 text-[var(--ink-secondary)] hover:text-[var(--ink-accent)] hover:font-bold focus-visible:text-[var(--ink-accent)] focus-visible:font-bold focus-visible:outline-none whitespace-nowrap cursor-pointer"
                    onClick={() => setTabMode("CATALOG")}
                  >
                    {activeCalculator.categoryName || "Escores Clínicos"}
                  </button>
                </li>
                <li>
                  <a
                    href={`#calc-${activeCalculator.id}`}
                    className="touch-target min-h-[44px] inline-flex items-center px-1"
                    aria-current="page"
                    onClick={(e) => e.preventDefault()}
                  >
                    {activeCalculator.acronym}
                  </a>
                </li>
              </ol>
            </section>
          </div>

          {/* Navegação Segmentada da Bancada */}
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-1 rounded-xl nav-segmented-tray p-1 shrink-0">
            <button
              type="button"
              onClick={() => setTabMode("CALCULATOR")}
              className={`touch-target inline-flex items-center justify-center gap-1.5 rounded-lg min-h-[44px] px-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                tabMode === "CALCULATOR"
                  ? "nav-segmented-pill-active text-[var(--ink-clinical)] font-bold"
                  : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
              }`}
            >
              <Icon name="calculate" size={14} filled={tabMode === "CALCULATOR"} />
              <span>Calculadora ({activeCalculator.acronym})</span>
            </button>
            <button
              type="button"
              onClick={() => setTabMode("CATALOG")}
              className={`touch-target inline-flex items-center justify-center gap-1.5 rounded-lg min-h-[44px] px-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                tabMode === "CATALOG"
                  ? "nav-segmented-pill-active text-[var(--ink-clinical)] font-bold"
                  : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
              }`}
            >
              <Icon name="apps" size={14} filled={tabMode === "CATALOG"} />
              <span>Catálogo ({SCOREBOARD_TOTAL_COUNT})</span>
            </button>
            <button
              type="button"
              onClick={() => setTabMode("BIC_DVA")}
              className={`touch-target inline-flex items-center justify-center gap-1.5 rounded-lg min-h-[44px] px-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                tabMode === "BIC_DVA"
                  ? "nav-segmented-pill-active text-[var(--ink-clinical)] font-bold"
                  : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
              }`}
            >
              <Icon name="vaccines" size={14} filled={tabMode === "BIC_DVA"} />
              <span>Drogas Vasoativas (BIC)</span>
            </button>
            <button
              type="button"
              aria-pressed={tabMode === "EPARADA_ONCO"}
              onClick={() => setTabMode("EPARADA_ONCO")}
              className={`touch-target inline-flex items-center justify-center gap-1.5 rounded-[10px] min-h-[44px] px-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none ${
                tabMode === "EPARADA_ONCO"
                  ? "pill-tactile-danger"
                  : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
              }`}
            >
              <Icon name="emergency" size={14} filled={tabMode === "EPARADA_ONCO"} />
              <span>EPARADA & INCA</span>
            </button>
          </div>
        </div>

        {/* Barra de Acesso Rápido (Quick-Pins Favoritos) em Linha Única */}
        <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 border-t border-[var(--hairline)] pt-2">
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none fade-scroll-x pr-7 min-w-0 flex-1 py-0.5">
            <span className="mr-0.5 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] shrink-0">
              <Icon name="bookmark_add" size={12} className="text-[var(--text-muted)]" />
              Rápido:
            </span>
            {quickPinManifestItems.map((pin) => {
              const isActive = tabMode === "CALCULATOR" && activeCalculator.id === pin.id;
              return (
                <button
                  key={pin.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => handleSelectScore(pin.id)}
                  className={`touch-target rounded-[10px] min-h-[44px] px-2.5 font-mono text-[11px] font-semibold shrink-0 whitespace-nowrap focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none ${
                    isActive ? "pill-tactile-active" : "chip-neutral"
                  }`}
                >
                  {pin.acronym}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {hospitalBeds.length > 0 && activeHospitalBed && onSelectHospitalBed ? (
              <div className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--border-control)] bg-[var(--surface-inset)] min-h-[44px] px-2.5 text-[11px] font-semibold text-[var(--text-main)]">
                <Icon
                  name="local_hospital"
                  size={14}
                  className="text-[var(--ink-clinical)] shrink-0"
                />
                <label htmlFor="scoreboard-top-bed-select" className="sr-only">
                  Leito Hospitalar Vinculado (MOD-03)
                </label>
                <div className="relative flex items-center">
                  <select
                    id="scoreboard-top-bed-select"
                    value={activeHospitalBed.id}
                    onChange={(e) => onSelectHospitalBed(e.target.value)}
                    className="pcm-select appearance-none bg-transparent min-h-[44px] pr-6 font-mono text-[11px] font-semibold focus:outline-none cursor-pointer clinical-tabular-nums max-w-52"
                  >
                    {hospitalBeds.map((b) => (
                      <option key={b.id} value={b.id}>
                        Leito {b.wardAndBed} •{" "}
                        {(b.patientNameOrInitials || "Sem ID").replace(/\s*\(Pront\.[^)]*\)/i, "")}
                      </option>
                    ))}
                  </select>
                  <Icon
                    name="expand_more"
                    size={14}
                    className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                  />
                </div>
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => setTabMode("CATALOG")}
              className="touch-target btn-tactile-secondary inline-flex items-center gap-1.5 min-h-[44px] px-3 text-xs font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
            >
              <Icon name="search" size={14} className="text-[var(--ink-clinical)]" />
              <span>Buscar ({SCOREBOARD_TOTAL_COUNT})</span>
            </button>
          </div>
        </div>
      </div>

      {/* ABA 1: Calculadora Ativa */}
      {tabMode === "CALCULATOR" ? (
        <ScoreCalculatorDetailView
          key={`${activeCalculator.id}:${patient.id}:${encounterRevision}:${patientResetNonce}`}
          calculator={activeCalculator}
          isFavorite={favoriteSet.has(activeCalculator.id)}
          onToggleFavorite={handleToggleFavorite}
          patientWeightKg={localWeightKg}
          onWeightChange={handleWeightUpdate}
          bedIdentifier={bedIdentifier}
          onBedIdentifierChange={setBedIdentifier}
          onAddPrescriptionItem={onAddPrescriptionItem}
          onSendToA4Editor={onSendToA4Editor}
          onOpenScoreBySlug={handleSelectScore}
          hospitalBeds={hospitalBeds}
          activeHospitalBedId={activeHospitalBed?.id}
          onSelectHospitalBed={onSelectHospitalBed}
          onRecordScoreToBed={onRecordScoreToBed}
          onNavigateToHospitalDashboard={onNavigateToHospitalDashboard}
        />
      ) : null}

      {/* ABA 2: Catálogo Completo (114 Escores) */}
      {tabMode === "CATALOG" ? (
        <ScoreCatalogTabSection
          searchQuery={searchQuery}
          selectedBlockId={selectedBlockId}
          onlyFavoritesFilter={onlyFavoritesFilter}
          favoriteIdsCount={favoriteIds.length}
          favoriteSet={favoriteSet}
          filteredManifest={filteredManifest}
          onSearchQueryChange={setSearchQuery}
          onSelectBlockId={setSelectedBlockId}
          onToggleOnlyFavorites={() => setOnlyFavoritesFilter((prev) => !prev)}
          onClearFilters={() => {
            setSearchQuery("");
            setSelectedBlockId("ALL");
            setOnlyFavoritesFilter(false);
          }}
          onToggleFavorite={handleToggleFavorite}
          onSelectScore={handleSelectScore}
        />
      ) : null}

      {/* ABA 3: Bancada Dedicada de Drogas Vasoativas em BIC */}
      {tabMode === "BIC_DVA" ? (
        <div className="flex flex-col gap-3">
          <div className="cq-card card-surface surface-card-minimal rounded-2xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5">
            <div>
              <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                Bancada de Titulação de Drogas Vasoativas em Bomba de Infusão Contínua (BIC)
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Protocolos padronizados de terapia intensiva com alertas de veículo, adsorção em
                PVC, teto de choque refratário e envio direto para Receita/A4.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label
                htmlFor="global-bic-weight"
                className="text-xs font-semibold text-[var(--ink-secondary)]"
              >
                Peso do Paciente:
              </label>
              <input
                id="global-bic-weight"
                type="number"
                min={0}
                max={300}
                placeholder="Informe peso"
                value={localWeightKg > 0 ? localWeightKg : ""}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  handleWeightUpdate(Number.isFinite(v) && v > 0 ? Math.min(300, v) : 0);
                }}
                className="w-24 h-11 min-h-[44px] rounded-lg border border-[var(--border-control)] bg-[var(--surface-inset)] px-2.5 py-1 font-mono text-xs font-bold text-[var(--text-main)] clinical-tabular-nums"
              />
              <span className="font-mono text-xs text-[var(--ink-muted)] clinical-unit">kg</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
            {[
              NOREPINEPHRINE_PROTOCOL,
              VASOPRESSIN_PROTOCOL,
              DOBUTAMINE_PROTOCOL,
              NITROGLYCERIN_PROTOCOL,
            ].map((proto) => (
              <ScoreBicInfusionCard
                key={`${proto.drugId ?? proto.drugName}:${patient.id}:${encounterRevision}:${patientResetNonce}`}
                protocol={proto}
                patientWeightKg={localWeightKg}
                isWeightStale={isWeightStale}
                weightStaleReason={activeWeightGuard?.reason}
                onWeightChange={handleWeightUpdate}
                onAddPrescriptionItem={onAddPrescriptionItem}
                onSendToA4Editor={onSendToA4Editor}
              />
            ))}
          </div>
        </div>
      ) : null}

      {/* ABA 4: Painel EPARADA (PCR ACLS/PALS) & Rastreio Oncológico Rápido */}
      {tabMode === "EPARADA_ONCO" ? (
        <EparadaAndScreeningPanel
          key={`${patient.id}:${encounterRevision}:${patientResetNonce}`}
          patientWeightKg={localWeightKg}
          patientAgeYears={patientAgeYears}
          isWeightStale={isWeightStale}
          weightStaleReason={activeWeightGuard?.reason}
          onWeightChange={handleWeightUpdate}
          onAddExamById={onAddExamById}
          onSendToA4Editor={onSendToA4Editor}
        />
      ) : null}
    </section>
  );
};
