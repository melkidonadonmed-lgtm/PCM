import type React from "react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useModalAccessibility } from "../../hooks/useModalAccessibility";
import type { ProtocolTopicId, UnifiedClinicalProtocol } from "../../types";
import { resolveProtocolMedicationPreview } from "../../utils/protocolPrescriptionBuilder";
import { Icon, type IconName } from "../Icon";

export interface ProtocolDetailDrawerProps {
  protocol: UnifiedClinicalProtocol | null;
  patientWeight: number;
  selectedMedIds: ReadonlySet<string>;
  prescriptionCount: number;
  hasPrev: boolean;
  hasNext: boolean;
  justAdded: boolean;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleMed: (protocolId: string, medId: string) => void;
  onApplyProtocol: (protocol: UnifiedClinicalProtocol) => void;
  onNavigateToPrescription: () => void;
}

const TOPIC_ICON_MAP: Record<ProtocolTopicId, IconName> = {
  fisiopatologia: "biotech",
  quadro_clinico: "stethoscope",
  exames: "diagnosis",
  conduta: "medication",
  sinais_alarme: "warning",
  referencias: "clinical_notes",
};

export const ProtocolDetailDrawer: React.FC<ProtocolDetailDrawerProps> = ({
  protocol,
  patientWeight,
  selectedMedIds,
  prescriptionCount,
  hasPrev,
  hasNext,
  justAdded,
  onClose,
  onPrev,
  onNext,
  onToggleMed,
  onApplyProtocol,
  onNavigateToPrescription,
}) => {
  const [expandedTopics, setExpandedTopics] = useState<Record<string, boolean>>({});
  const [showMedsInDrawer, setShowMedsInDrawer] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  // Todo protocolo abre com os 6 tópicos recolhidos por padrão
  const activeProtocolId = protocol?.id ?? null;
  useEffect(() => {
    if (!activeProtocolId) return;
    setExpandedTopics({});
    setShowMedsInDrawer(false);
  }, [activeProtocolId]);

  useModalAccessibility({
    isOpen: Boolean(protocol),
    onClose,
    containerRef: drawerRef,
    initialFocusRef: closeButtonRef,
  });

  if (!protocol) return null;

  const selectedCount = protocol.medications.filter((m) => selectedMedIds.has(m.id)).length;
  const totalCount = protocol.medications.length;
  const allTopicsExpanded =
    protocol.topics.length > 0 &&
    protocol.topics.every((topic) => Boolean(expandedTopics[topic.id]));

  const handleToggleTopic = (topicId: string) => {
    setExpandedTopics((prev) => ({
      ...prev,
      [topicId]: !prev[topicId],
    }));
  };

  const handleToggleAllTopics = () => {
    if (allTopicsExpanded) {
      setExpandedTopics({});
      return;
    }
    const nextState: Record<string, boolean> = {};
    for (const topic of protocol.topics) {
      nextState[topic.id] = true;
    }
    setExpandedTopics(nextState);
  };

  const drawerNode = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="protocol-drawer-title"
      data-state="idle"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
      className="fixed inset-0 z-[1100] flex justify-end bg-[var(--modal-scrim-bg)] animate-backdrop-fade no-print"
    >
      <div
        ref={drawerRef}
        className="w-full lg:max-w-xl h-dvh bg-[var(--surface-card)] border-l border-[var(--hairline)] shadow-elevation-high flex flex-col overflow-hidden"
      >
        {/* Cabeçalho Sticky do Drawer */}
        <header className="shrink-0 p-3.5 sm:p-4 border-b border-[var(--hairline)] bg-[var(--surface-card)] space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-[6px] bg-[var(--surface-chip-muted)] border border-[var(--hairline)] text-[var(--ink-clinical)]">
                  {protocol.category}
                </span>
                {protocol.cid10 && (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-[6px] bg-[var(--surface-chip-muted)] border border-[var(--hairline)] text-[var(--ink-secondary)] clinical-tabular-nums">
                    CID-10: {protocol.cid10}
                  </span>
                )}
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-[6px] bg-[var(--surface-chip-muted)] border border-[var(--hairline)] text-[var(--ink-muted)] clinical-tabular-nums">
                  Diretriz {protocol.guidelineYear}
                </span>
              </div>
              <h2
                id="protocol-drawer-title"
                className="text-base font-semibold text-[var(--ink-primary)] leading-snug"
              >
                {protocol.name}
              </h2>
            </div>

            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Fechar protocolo"
              className="btn-tactile-icon touch-target shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
            >
              <Icon name="close" size={18} />
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleToggleAllTopics}
              className="chip-neutral touch-target min-h-[44px] px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Icon name={allTopicsExpanded ? "expand_less" : "expand_more"} size={15} />
              <span>{allTopicsExpanded ? "Recolher todos" : "Expandir todos"}</span>
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!hasPrev}
                onClick={onPrev}
                aria-label="Protocolo anterior em ordem alfabética"
                className="btn-tactile-secondary touch-target min-h-[44px] px-2.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1 rounded-[10px] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Icon name="chevron_left" size={15} />
                <span>Anterior</span>
              </button>
              <button
                type="button"
                disabled={!hasNext}
                onClick={onNext}
                aria-label="Próximo protocolo em ordem alfabética"
                className="btn-tactile-secondary touch-target min-h-[44px] px-2.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1 rounded-[10px] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <span>Próxima</span>
                <Icon name="chevron_right" size={15} />
              </button>
            </div>
          </div>
        </header>

        {/* Conteúdo Rolável: Alerta + 6 Tópicos Sanfona + Seleção Rápida */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-3.5 sm:p-4 space-y-2.5 bg-[var(--surface-canvas)]">
          {protocol.clinicalWarning && (
            <div className="p-3 rounded-xl bg-[var(--surface-card)] border border-[var(--hairline)] border-l-[3px] border-l-[var(--accent-amber)] text-xs text-[var(--ink-secondary)] flex items-start gap-2">
              <Icon
                name="warning"
                size={16}
                className="text-[var(--icon-warning)] shrink-0 mt-0.5"
              />
              <span className="leading-relaxed">{protocol.clinicalWarning}</span>
            </div>
          )}

          <div className="space-y-2">
            {protocol.topics.map((topic) => {
              const isOpen = Boolean(expandedTopics[topic.id]);
              const panelId = `protocol-topic-panel-${protocol.id}-${topic.id}`;

              return (
                <div
                  key={topic.id}
                  className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-card)] overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => handleToggleTopic(topic.id)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[var(--surface-hover)] transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent-focus)] outline-none"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon
                        name={TOPIC_ICON_MAP[topic.id] || "clinical_notes"}
                        size={17}
                        className="text-[var(--ink-clinical)] shrink-0"
                      />
                      <span className="text-xs sm:text-[13px] font-semibold text-[var(--ink-primary)] truncate">
                        {topic.title}
                      </span>
                    </div>
                    <Icon
                      name={isOpen ? "expand_less" : "expand_more"}
                      size={18}
                      className="text-[var(--ink-muted)] shrink-0"
                    />
                  </button>

                  {isOpen && (
                    <div
                      id={panelId}
                      className="px-3.5 pb-3.5 pt-2 border-t border-[var(--hairline)] space-y-2 bg-[var(--surface-card)]"
                    >
                      {topic.summary && (
                        <p className="text-xs font-medium text-[var(--ink-secondary)] leading-relaxed">
                          {topic.summary}
                        </p>
                      )}
                      <ul className="space-y-1.5 list-disc pl-4 text-xs text-[var(--ink-secondary)] leading-relaxed max-w-[65ch]">
                        {topic.bullets.map((bullet) => (
                          <li key={bullet}>{bullet}</li>
                        ))}
                      </ul>
                      {topic.callout && (
                        <div
                          className={`p-2.5 rounded-lg border text-xs leading-relaxed ${
                            topic.callout.tone === "danger"
                              ? "bg-[var(--accent-rose-subtle)] border-[var(--accent-rose-border)] text-[var(--status-danger)]"
                              : topic.callout.tone === "warning"
                                ? "bg-[var(--accent-amber-subtle)] border-[var(--accent-amber-border)] text-[var(--ink-warning)]"
                                : "bg-[var(--surface-chip-muted)] border-[var(--hairline)] text-[var(--ink-primary)]"
                          }`}
                        >
                          {topic.callout.text}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Ajuste Rápido da Prescrição Sincronizado com o Card */}
          <div className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-card)] overflow-hidden">
            <button
              type="button"
              aria-expanded={showMedsInDrawer}
              aria-controls={`protocol-drawer-meds-${protocol.id}`}
              onClick={() => setShowMedsInDrawer((prev) => !prev)}
              className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[var(--surface-hover)] transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent-focus)] outline-none"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Icon
                  name="prescriptions"
                  size={17}
                  className="text-[var(--ink-clinical)] shrink-0"
                />
                <span className="text-xs sm:text-[13px] font-semibold text-[var(--ink-primary)] truncate">
                  Itens da prescrição rápida ({selectedCount}/{totalCount})
                </span>
              </div>
              <Icon
                name={showMedsInDrawer ? "expand_less" : "expand_more"}
                size={18}
                className="text-[var(--ink-muted)] shrink-0"
              />
            </button>

            {showMedsInDrawer && (
              <div
                id={`protocol-drawer-meds-${protocol.id}`}
                className="p-2.5 border-t border-[var(--hairline)] space-y-1.5"
              >
                {protocol.medications.map((med) => {
                  const isSelected = selectedMedIds.has(med.id);
                  const preview = resolveProtocolMedicationPreview(med, patientWeight);
                  const checkboxId = `drawer-med-${protocol.id}-${med.id}`;
                  return (
                    <label
                      key={med.id}
                      htmlFor={checkboxId}
                      className="flex items-start justify-between gap-2 rounded-lg border border-[var(--hairline)] bg-[var(--surface-recessed)] px-2.5 py-2 text-xs cursor-pointer"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="font-semibold text-[var(--ink-primary)]">
                          {preview.resolvedName}
                        </div>
                        <div className="text-[11px] text-[var(--ink-secondary)] clinical-tabular-nums">
                          {preview.resolvedPresentation} • {preview.resolvedPosology}
                        </div>
                      </div>
                      <input
                        id={checkboxId}
                        name={checkboxId}
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleMed(protocol.id, med.id)}
                        className="mt-1 h-4 w-4 accent-[var(--clinical)] cursor-pointer shrink-0"
                      />
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Rodapé Sticky Sincronizado */}
        <footer className="shrink-0 p-3.5 sm:p-4 border-t border-[var(--hairline)] bg-[var(--surface-card)] flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[var(--ink-muted)] clinical-tabular-nums">
            {selectedCount} de {totalCount} selecionados
          </span>

          <div className="flex items-center gap-2 flex-wrap">
            {prescriptionCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateToPrescription();
                }}
                className="btn-tactile-secondary touch-target min-h-[44px] px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 rounded-[10px] cursor-pointer"
              >
                <Icon name="receita" size={15} />
                <span className="clinical-tabular-nums">Ver receita ({prescriptionCount})</span>
              </button>
            )}
            <button
              type="button"
              disabled={selectedCount === 0}
              onClick={() => {
                if (selectedCount > 0) {
                  onApplyProtocol(protocol);
                }
              }}
              className={`touch-target min-h-[44px] px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 rounded-[10px] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                justAdded ? "pill-tactile-clinical" : "btn-tactile-clinical"
              }`}
            >
              <Icon name={justAdded ? "check" : "add_circle"} size={16} />
              <span>{justAdded ? "Adicionado!" : `Aplicar na Receita (${selectedCount})`}</span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  );

  if (typeof document !== "undefined" && document.body) {
    return createPortal(drawerNode, document.body);
  }

  return drawerNode;
};
