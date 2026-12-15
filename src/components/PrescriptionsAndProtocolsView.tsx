import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useOptionalPatientsWorkspace } from "../contexts/PatientsWorkspaceContext";
import { CLINICAL_PROTOCOLS } from "../data/pediatricMeds";
import {
  getProtocolInitialLetter,
  normalizeProtocolSearchText,
  PROTOCOL_CATEGORIES,
  UNIFIED_CLINICAL_PROTOCOLS,
} from "../data/protocols";
import type { Patient, PrescriptionItem, UnifiedClinicalProtocol } from "../types";
import { detectAllergyConflicts } from "../utils/clinical/allergySafetyCore";
import { classificarReceita } from "../utils/isSpecialControlOrAntibiotic";
import {
  buildSelectedProtocolItems,
  getDefaultSelectedMedicationIds,
  type ProtocolNavigationRequest,
  type ProtocolsSubTab,
  protocolMedicationKey,
  resolveProtocolNavigationTransition,
} from "../utils/protocolPrescriptionBuilder";
import { Icon } from "./Icon";
import { ProtocolCatalogList } from "./protocols/ProtocolCatalogList";
import { ProtocolDetailDrawer } from "./protocols/ProtocolDetailDrawer";
import {
  ProtocolActiveFilterChips,
  ProtocolFiltersMenu,
  type ProtocolSanitaryFilter,
} from "./protocols/ProtocolFiltersMenu";
import { UrgencyProtocolsPanel } from "./protocols/UrgencyProtocolsPanel";
import { IconMedallion } from "./ui/IconMedallion";

export type { ProtocolNavigationRequest, ProtocolsSubTab };
export { resolveProtocolNavigationTransition };
export type ProtocolsViewDensity = "cards" | "compact";

export interface PrescriptionsAndProtocolsViewProps {
  patient: Patient;
  prescriptionCount?: number;
  initialSearchQuery?: string | null;
  initialProtocolId?: string | null;
  initialSubTab?: ProtocolsSubTab;
  onSubTabChange?: (subTab: ProtocolsSubTab) => void;
  navigationRequest?: ProtocolNavigationRequest | null;
  onConsumeNavigationRequest?: () => void;
  initialViewDensity?: ProtocolsViewDensity;
  onAddPrescriptionItems: (items: PrescriptionItem[], sourceLabel: string) => void;
  onNavigateToPrescription: () => void;
  onNavigateToScores?: () => void;
}

const EMPTY_SET: ReadonlySet<string> = new Set();
const SEGMENT_BTN_BASE =
  "touch-target shrink-0 min-h-[44px] px-3 py-1.5 rounded-[10px] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors";
const SEGMENT_INACTIVE = "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]";

/** Monta mensagem contextual resumindo os regimes sanitários dos itens inseridos na receita. */
export function formatProtocolApplyBanner(
  protocolName: string,
  items: readonly PrescriptionItem[],
): string {
  let especial = 0;
  let atb = 0;
  let simples = 0;
  for (const item of items) {
    const regime = classificarReceita(item);
    if (regime === "controle_especial") especial += 1;
    else if (regime === "antimicrobiano") atb += 1;
    else simples += 1;
  }
  const parts: string[] = [];
  if (especial > 0) parts.push(`${especial} controle especial`);
  if (atb > 0) parts.push(`${atb} ${atb === 1 ? "antimicrobiano" : "antimicrobianos"} 2 vias`);
  if (simples > 0) parts.push(`${simples} receita simples`);
  const countLabel =
    items.length === 1
      ? "1 item adicionado à receita"
      : `${items.length} itens adicionados à receita`;
  return `${protocolName}: ${countLabel} (${parts.join(" + ")})`;
}

/** Classifica o regime sanitário predominante de um protocolo para o filtro estruturado. */
function resolveProtocolSanitaryBucket(
  protocol: UnifiedClinicalProtocol,
): Exclude<ProtocolSanitaryFilter, "todos"> {
  let hasAtb = false;
  for (const med of protocol.medications) {
    const regime = classificarReceita(med);
    if (regime === "controle_especial") return "controle_especial";
    if (regime === "antimicrobiano") hasAtb = true;
  }
  return hasAtb ? "antimicrobiano" : "simples";
}

/** Módulo Unificado "Prescrições e Protocolos" (A–Z, Drawer clínico e protocolos de urgência). */
export const PrescriptionsAndProtocolsView: React.FC<PrescriptionsAndProtocolsViewProps> = ({
  patient,
  prescriptionCount = 0,
  initialSearchQuery = null,
  initialProtocolId = null,
  initialSubTab = "patologias",
  onSubTabChange,
  navigationRequest = null,
  onConsumeNavigationRequest,
  initialViewDensity = "cards",
  onAddPrescriptionItems,
  onNavigateToPrescription,
  onNavigateToScores,
}) => {
  const [subTab, setSubTab] = useState<ProtocolsSubTab>(
    navigationRequest?.subTab ?? initialSubTab,
  );
  const selectSubTab = (next: ProtocolsSubTab) => {
    setSubTab(next);
    onSubTabChange?.(next);
  };
  const [viewDensity, setViewDensity] = useState<ProtocolsViewDensity>(initialViewDensity);
  const [searchQuery, setSearchQuery] = useState<string>(
    navigationRequest?.query ?? initialSearchQuery ?? "",
  );
  const [selectedCategory, setSelectedCategory] = useState<string>("Todas");
  const [selectedLetter, setSelectedLetter] = useState<string>("Todas");
  const [pediatricOnly, setPediatricOnly] = useState<boolean>(false);
  const [selectedRegime, setSelectedRegime] = useState<ProtocolSanitaryFilter>("todos");
  const [activeDrawerProtocolId, setActiveDrawerProtocolId] = useState<string | null>(
    navigationRequest?.protocolId ?? initialProtocolId,
  );
  const [customOverrides, setCustomOverrides] = useState<Record<string, boolean>>({});
  const [justAddedMap, setJustAddedMap] = useState<Record<string, boolean>>({});
  const [applyBanner, setApplyBanner] = useState<string | null>(null);
  const patientsWs = useOptionalPatientsWorkspace();
  const encounterRevision = patientsWs?.encounterRevision ?? 0;
  const isWeightStale = Boolean(patientsWs?.activeWeightGuard?.requiresConfirmation);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastConsumedNavIdRef = useRef<number>(0);
  const patientWeight =
    !isWeightStale && patient?.weightKg && patient.weightKg > 0 ? patient.weightKg : 0;

  useEffect(() => {
    void patient?.id;
    void encounterRevision;
    setCustomOverrides({});
    setJustAddedMap({});
    setApplyBanner(null);
  }, [patient?.id, encounterRevision]);

  useEffect(() => {
    const next = resolveProtocolNavigationTransition(
      { subTab, activeDrawerProtocolId, searchQuery, selectedCategory, selectedLetter },
      navigationRequest,
      lastConsumedNavIdRef.current,
    );
    if (!next || !navigationRequest) return;
    lastConsumedNavIdRef.current = navigationRequest.requestId;
    setSubTab(next.subTab);
    setActiveDrawerProtocolId(next.activeDrawerProtocolId);
    setSearchQuery(next.searchQuery);
    setSelectedCategory(next.selectedCategory);
    setSelectedLetter(next.selectedLetter);
    onConsumeNavigationRequest?.();
  }, [
    navigationRequest, onConsumeNavigationRequest, subTab, activeDrawerProtocolId,
    searchQuery, selectedCategory, selectedLetter,
  ]);

  useEffect(() => { if (initialSubTab) setSubTab(initialSubTab); }, [initialSubTab]);
  useEffect(() => {
    if (initialSearchQuery !== null && initialSearchQuery !== undefined) {
      setSearchQuery(initialSearchQuery);
      setSelectedCategory("Todas");
      setSelectedLetter("Todas");
      setSubTab("patologias");
    }
  }, [initialSearchQuery]);
  useEffect(() => {
    if (initialProtocolId) {
      setActiveDrawerProtocolId(initialProtocolId);
      setSubTab("patologias");
    }
  }, [initialProtocolId]);
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (subTab !== "patologias" || e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) return;
      e.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [subTab]);
  useEffect(() => () => { if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current); }, []);

  const { categoryCounts, pediatricCount, regimeCounts } = useMemo(() => {
    const counts: Record<string, number> = { Todas: UNIFIED_CLINICAL_PROTOCOLS.length };
    const regimes: Record<ProtocolSanitaryFilter, number> = {
      todos: UNIFIED_CLINICAL_PROTOCOLS.length,
      simples: 0,
      antimicrobiano: 0,
      controle_especial: 0,
    };
    let ped = 0;
    for (const protocol of UNIFIED_CLINICAL_PROTOCOLS) {
      counts[protocol.category] = (counts[protocol.category] || 0) + 1;
      if (protocol.pediatricRelevant) ped += 1;
      regimes[resolveProtocolSanitaryBucket(protocol)] += 1;
    }
    return { categoryCounts: counts, pediatricCount: ped, regimeCounts: regimes };
  }, []);

  const getSelectedSetForProtocol = (protocol: UnifiedClinicalProtocol): Set<string> => {
    const defaultIds = new Set(getDefaultSelectedMedicationIds(protocol, patientWeight, patient));
    const resolved = new Set<string>();
    for (const med of protocol.medications) {
      const override = customOverrides[protocolMedicationKey(protocol.id, med.id)];
      if (override !== undefined ? override : defaultIds.has(med.id)) resolved.add(med.id);
    }
    return resolved;
  };

  const handleToggleMed = (protocolId: string, medId: string) => {
    const protocol = UNIFIED_CLINICAL_PROTOCOLS.find((p) => p.id === protocolId);
    if (!protocol) return;
    const currentSet = getSelectedSetForProtocol(protocol);
    setCustomOverrides((prev) => ({
      ...prev,
      [protocolMedicationKey(protocolId, medId)]: !currentSet.has(medId),
    }));
  };

  const handleApplyProtocol = (protocol: UnifiedClinicalProtocol) => {
    const items = buildSelectedProtocolItems(protocol, getSelectedSetForProtocol(protocol), patientWeight);
    if (items.length === 0) return;
    onAddPrescriptionItems(items, protocol.name);
    setJustAddedMap((prev) => ({ ...prev, [protocol.id]: true }));
    setTimeout(() => setJustAddedMap((prev) => ({ ...prev, [protocol.id]: false })), 2000);
    setApplyBanner(formatProtocolApplyBanner(protocol.name, items));
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = setTimeout(() => setApplyBanner(null), 4000);
  };

  const filteredProtocols = useMemo(() => {
    const normalizedQuery = normalizeProtocolSearchText(searchQuery);
    return UNIFIED_CLINICAL_PROTOCOLS.filter((protocol) => {
      if (selectedCategory !== "Todas" && protocol.category !== selectedCategory) return false;
      if (selectedLetter !== "Todas" && getProtocolInitialLetter(protocol.name) !== selectedLetter) return false;
      if (pediatricOnly && !protocol.pediatricRelevant) return false;
      if (selectedRegime !== "todos" && resolveProtocolSanitaryBucket(protocol) !== selectedRegime) return false;
      if (!normalizedQuery) return true;
      const chunks = [
        protocol.name, protocol.category, protocol.cid10 || "", protocol.firstLineSummary,
        protocol.regimenBadge, ...(protocol.searchAliases || []), ...protocol.medications.map((m) => m.name),
      ];
      return chunks.some((chunk) => normalizeProtocolSearchText(chunk).includes(normalizedQuery));
    });
  }, [searchQuery, selectedCategory, selectedLetter, pediatricOnly, selectedRegime]);

  const activeDrawerIndex = useMemo(
    () => (activeDrawerProtocolId ? filteredProtocols.findIndex((p) => p.id === activeDrawerProtocolId) : -1),
    [activeDrawerProtocolId, filteredProtocols],
  );
  const activeDrawerProtocol = useMemo(
    () => (activeDrawerProtocolId ? UNIFIED_CLINICAL_PROTOCOLS.find((p) => p.id === activeDrawerProtocolId) || null : null),
    [activeDrawerProtocolId],
  );
  const protocolAllergyConflicts = useMemo(() => {
    if (!patient?.allergies?.length) return [];
    const targetProtocols = activeDrawerProtocol ? [activeDrawerProtocol] : filteredProtocols;
    const meds = targetProtocols.flatMap((p) => p.medications.map((m) => ({ name: m.name })));
    return detectAllergyConflicts(meds, patient.allergies).slice(0, 6);
  }, [activeDrawerProtocol, filteredProtocols, patient?.allergies]);

  const activeMenuFilterCount =
    (selectedCategory !== "Todas" ? 1 : 0) +
    (pediatricOnly ? 1 : 0) +
    (selectedRegime !== "todos" ? 1 : 0);
  const hasActiveFilter =
    searchQuery.trim().length > 0 || activeMenuFilterCount > 0 || selectedLetter !== "Todas";
  const handleClearMenuFilters = () => {
    setSelectedCategory("Todas");
    setPediatricOnly(false);
    setSelectedRegime("todos");
    setSelectedLetter("Todas");
  };
  const handleClearFilters = () => {
    setSearchQuery("");
    handleClearMenuFilters();
  };

  return (
    <section
      id="presc-comum-view"
      data-state="idle"
      aria-busy={false}
      aria-label="Prescrições e Protocolos"
      className="w-full max-w-7xl mx-auto flex flex-col gap-3"
    >
      <div className="cq-card card-surface surface-card-minimal p-3.5 sm:p-4 rounded-2xl space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <IconMedallion icon="medication" tone="clinical" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-sm font-semibold text-[var(--ink-primary)] tracking-[-0.01em] truncate">
                  Prescrições e Protocolos
                </h1>
                {patientWeight > 0 && (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-[6px] bg-[var(--surface-chip-muted)] border border-[var(--hairline)] text-[var(--ink-clinical)] clinical-tabular-nums shrink-0">
                    Ajuste pediátrico: {patientWeight.toLocaleString("pt-BR")} kg
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--ink-muted)] truncate">
                Condutas clínicas atualizadas (A–Z) com inclusão direta na receita e resumo por tópicos
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {onNavigateToScores && (
              <button
                type="button"
                onClick={onNavigateToScores}
                className="btn-tactile-secondary touch-target min-h-[44px] px-3 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 rounded-[10px] cursor-pointer whitespace-nowrap"
              >
                <Icon name="monitor_heart" size={15} className="text-[var(--ink-clinical)]" />
                <span>Escores & BIC</span>
              </button>
            )}
            <button
              type="button"
              onClick={onNavigateToPrescription}
              className="btn-tactile-primary touch-target min-h-[44px] px-3.5 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 rounded-[10px] cursor-pointer whitespace-nowrap"
            >
              <Icon name="receita" size={15} />
              <span className="clinical-tabular-nums">
                {prescriptionCount > 0 ? `Ver receita (${prescriptionCount})` : "Ver receita"}
              </span>
              <Icon name="arrow_forward" size={14} />
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-[var(--hairline)]">
          <div
            role="tablist"
            aria-label="Seções de Prescrições e Protocolos"
            className="nav-segmented-track inline-flex items-center gap-1 self-start max-w-full overflow-x-auto scrollbar-none"
          >
            <button
              id="tab-protocols-patologias"
              type="button"
              role="tab"
              aria-selected={subTab === "patologias"}
              onClick={() => selectSubTab("patologias")}
              className={`${SEGMENT_BTN_BASE} ${subTab === "patologias" ? "nav-segmented-pill-active" : SEGMENT_INACTIVE}`}
            >
              <Icon name="clinical_notes" size={15} />
              <span>Patologias & Protocolos</span>
              <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-[6px] bg-[var(--surface-chip-muted)] border border-[var(--hairline)] clinical-tabular-nums">
                {UNIFIED_CLINICAL_PROTOCOLS.length}
              </span>
            </button>
            <button
              id="tab-protocols-urgencia"
              type="button"
              role="tab"
              aria-selected={subTab === "urgencia"}
              onClick={() => selectSubTab("urgencia")}
              className={`${SEGMENT_BTN_BASE} ${subTab === "urgencia" ? "nav-segmented-pill-active" : SEGMENT_INACTIVE}`}
            >
              <Icon name="emergency" size={15} />
              <span>Urgência & Volêmia</span>
              <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-[6px] bg-[var(--surface-chip-muted)] border border-[var(--hairline)] clinical-tabular-nums">
                {CLINICAL_PROTOCOLS.length}
              </span>
            </button>
          </div>

          <span className="text-[11px] font-medium text-[var(--ink-muted)] clinical-tabular-nums">
            {subTab === "patologias"
              ? `${filteredProtocols.length} de ${UNIFIED_CLINICAL_PROTOCOLS.length} patologias em ordem alfabética`
              : `${CLINICAL_PROTOCOLS.length} protocolos de emergência por peso`}
          </span>
        </div>
      </div>

      <div className="notice-discreet px-3.5 py-2 text-xs flex items-start gap-2">
        <Icon name="info" size={15} className="text-[var(--ink-clinical)] shrink-0 mt-0.5" />
        <span>
          Referências de apoio baseadas em diretrizes vigentes (MS, SBC, SBD, GINA, SBPT, SBP, SBU). A decisão clínica, a individualização de doses e a prescrição final são de responsabilidade exclusiva do médico assistente.
        </span>
      </div>

      {protocolAllergyConflicts.length > 0 && (
        <div role="alert" className="no-print rounded-xl border border-[var(--accent-rose-border)] bg-[var(--accent-rose-subtle)] px-3.5 py-2.5 text-xs text-[var(--status-danger)] flex items-start gap-2">
          <Icon name="warning" size={16} className="shrink-0 mt-0.5" />
          <span>
            <strong>Alerta de alergia nos protocolos:</strong>{" "}
            {Array.from(new Set(protocolAllergyConflicts.map((c) => `${c.medicationName} (${c.matchedAllergy})`))).join(" • ")}
          </span>
        </div>
      )}

      {applyBanner && (
        <div
          role="status"
          aria-live="polite"
          className="notice-discreet px-3.5 py-2 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Icon name="check_circle" size={16} tone="clinical" className="shrink-0" />
            <span className="font-medium text-[var(--ink-primary)] clinical-tabular-nums">
              {applyBanner}
            </span>
          </div>
          <button
            type="button"
            onClick={onNavigateToPrescription}
            className="btn-tactile-secondary touch-target min-h-[44px] px-3 py-1.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5 rounded-[10px] shrink-0 cursor-pointer self-start sm:self-auto"
          >
            <span>Abrir receita</span>
            <Icon name="arrow_forward" size={14} />
          </button>
        </div>
      )}

      {subTab === "patologias" ? (
        <div className="space-y-3">
          <div className="relative z-30 cq-card card-surface surface-card-minimal p-3.5 sm:p-4 rounded-2xl space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <Icon
                  name="search"
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] pointer-events-none"
                />
                <input
                  ref={searchInputRef}
                  id="protocol-search-input"
                  name="protocolSearch"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Ex.: Amigdalite, Asma, Dengue, HAS, Amoxicilina, J03..."
                  aria-label="Filtrar prescrições e protocolos por patologia, CID-10 ou medicação"
                  className="tactile-input w-full h-11 min-h-[44px] pl-9 pr-20 text-base sm:text-xs font-medium text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
                />
                {searchQuery.trim().length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="chip-neutral absolute right-1.5 top-1/2 -translate-y-1/2 px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                  >
                    Limpar
                  </button>
                ) : (
                  <kbd className="hidden sm:inline-flex items-center justify-center absolute right-2.5 top-1/2 -translate-y-1/2 min-w-[24px] h-6 px-1.5 rounded-[6px] text-[11px] font-semibold bg-[var(--surface-chip-muted)] border border-[var(--hairline)] text-[var(--ink-muted)] pointer-events-none select-none clinical-tabular-nums">
                    /
                  </kbd>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <ProtocolFiltersMenu
                  categories={PROTOCOL_CATEGORIES}
                  categoryCounts={categoryCounts}
                  selectedCategory={selectedCategory}
                  onSelectCategory={setSelectedCategory}
                  pediatricOnly={pediatricOnly}
                  pediatricCount={pediatricCount}
                  onTogglePediatricOnly={() => setPediatricOnly((prev) => !prev)}
                  selectedRegime={selectedRegime}
                  regimeCounts={regimeCounts}
                  onSelectRegime={setSelectedRegime}
                  activeFilterCount={activeMenuFilterCount}
                  onClearAll={handleClearMenuFilters}
                />

                <fieldset
                  aria-label="Densidade de exibição dos protocolos"
                  className="border-0 p-0 m-0 nav-segmented-track inline-flex items-center gap-1 shrink-0"
                >
                  <button
                    type="button"
                    aria-pressed={viewDensity === "cards"}
                    onClick={() => setViewDensity("cards")}
                    className={`${SEGMENT_BTN_BASE} ${viewDensity === "cards" ? "nav-segmented-pill-active" : SEGMENT_INACTIVE}`}
                  >
                    <Icon name="apps" size={15} />
                    <span>Cards</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={viewDensity === "compact"}
                    onClick={() => setViewDensity("compact")}
                    className={`${SEGMENT_BTN_BASE} ${viewDensity === "compact" ? "nav-segmented-pill-active" : SEGMENT_INACTIVE}`}
                  >
                    <Icon name="format_list_bulleted" size={15} />
                    <span>Lista A–Z</span>
                  </button>
                </fieldset>
              </div>
            </div>

            {hasActiveFilter && (
              <ProtocolActiveFilterChips
                selectedCategory={selectedCategory}
                pediatricOnly={pediatricOnly}
                selectedRegime={selectedRegime}
                selectedLetter={selectedLetter}
                onClearCategory={() => setSelectedCategory("Todas")}
                onClearPediatric={() => setPediatricOnly(false)}
                onClearRegime={() => setSelectedRegime("todos")}
                onClearLetter={() => setSelectedLetter("Todas")}
                onClearAll={handleClearFilters}
              />
            )}
          </div>

          <ProtocolCatalogList
            protocols={filteredProtocols}
            viewDensity={viewDensity}
            patientWeight={patientWeight}
            hasActiveFilter={hasActiveFilter}
            justAddedMap={justAddedMap}
            getSelectedSetForProtocol={getSelectedSetForProtocol}
            onToggleMed={handleToggleMed}
            onApplyProtocol={handleApplyProtocol}
            onOpenProtocol={(item) => setActiveDrawerProtocolId(item.id)}
            onClearFilters={handleClearFilters}
          />
        </div>
      ) : (
        <UrgencyProtocolsPanel
          patientWeight={patientWeight}
          onNavigateToScores={onNavigateToScores}
        />
      )}

      <ProtocolDetailDrawer
        protocol={activeDrawerProtocol}
        patientWeight={patientWeight}
        selectedMedIds={activeDrawerProtocol ? getSelectedSetForProtocol(activeDrawerProtocol) : EMPTY_SET}
        prescriptionCount={prescriptionCount}
        hasPrev={activeDrawerIndex > 0}
        hasNext={activeDrawerIndex >= 0 && activeDrawerIndex < filteredProtocols.length - 1}
        justAdded={Boolean(activeDrawerProtocol && justAddedMap[activeDrawerProtocol.id])}
        onClose={() => setActiveDrawerProtocolId(null)}
        onPrev={() => activeDrawerIndex > 0 && setActiveDrawerProtocolId(filteredProtocols[activeDrawerIndex - 1].id)}
        onNext={() => activeDrawerIndex >= 0 && activeDrawerIndex < filteredProtocols.length - 1 && setActiveDrawerProtocolId(filteredProtocols[activeDrawerIndex + 1].id)}
        onToggleMed={handleToggleMed}
        onApplyProtocol={handleApplyProtocol}
        onNavigateToPrescription={onNavigateToPrescription}
      />
    </section>
  );
};
