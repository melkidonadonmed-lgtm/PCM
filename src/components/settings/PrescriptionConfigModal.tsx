import type React from "react";
import { useEffect, useRef, useState } from "react";
import { useModalAccessibility } from "../../hooks/useModalAccessibility";
import type { DoctorProfile, WorkContext } from "../../types";
import { Icon } from "../Icon";
import { DoctorIdentityTab } from "./DoctorIdentityTab";
import { SheetAppearanceTab } from "./SheetAppearanceTab";
import { WorkContextsTab } from "./WorkContextsTab";

export type PrescriptionConfigTab = "doctor" | "contexts" | "sheet";

export interface PrescriptionConfigModalProps {
  darkMode: boolean;
  doctor: DoctorProfile;
  onSaveDoctor: (doctor: DoctorProfile) => void;
  onClose: () => void;
  contexts?: WorkContext[];
  activeContext?: WorkContext | null;
  onSaveContext?: (updatedContext: WorkContext) => Promise<void>;
  onCreateContext?: (
    draft: Omit<WorkContext, "id" | "createdAt" | "updatedAt"> & { id?: string },
    options?: { activate?: boolean },
  ) => Promise<WorkContext>;
  onDeleteContext?: (id: string) => Promise<boolean>;
  onSwitchContext?: (id: string) => void;
  initialTab?: PrescriptionConfigTab;
}

const TABS: Array<{
  id: PrescriptionConfigTab;
  label: string;
  icon: "badge" | "domain" | "palette";
}> = [
  { id: "doctor", label: "Médico", icon: "badge" },
  { id: "contexts", label: "Locais & Timbre", icon: "domain" },
  { id: "sheet", label: "Folha & Impressão", icon: "palette" },
];

export const PrescriptionConfigModal: React.FC<PrescriptionConfigModalProps> = ({
  doctor,
  onSaveDoctor,
  onClose,
  contexts = [],
  activeContext = null,
  onSaveContext,
  onCreateContext,
  onDeleteContext,
  onSwitchContext,
  initialTab = "doctor",
}) => {
  const modalRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<PrescriptionConfigTab>(initialTab);
  const [feedback, setFeedback] = useState<string | null>(null);

  const effectiveContexts = contexts.length > 0 ? contexts : activeContext ? [activeContext] : [];
  const [editingContextId, setEditingContextId] = useState<string>(
    activeContext?.id || effectiveContexts[0]?.id || "",
  );

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!editingContextId && effectiveContexts[0]) {
      setEditingContextId(activeContext?.id || effectiveContexts[0].id);
    }
  }, [activeContext?.id, editingContextId, effectiveContexts]);

  useModalAccessibility({
    isOpen: true,
    onClose,
    containerRef: modalRef,
  });

  const handleSavedFeedback = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 2600);
  };

  return (
    <div
      data-state="idle"
      aria-busy={false}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[var(--modal-scrim-bg)] isolate animate-backdrop-fade"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prescription-config-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div
        ref={modalRef}
        className="w-full max-w-4xl tactile-modal modal-content text-[var(--ink-primary)] rounded-2xl overflow-hidden flex flex-col max-h-[92vh] modal-surface-spring"
      >
        {/* Cabeçalho compacto Mineral Matte */}
        <div className="p-3.5 sm:p-4 border-b border-[var(--hairline)] flex items-center justify-between gap-3 bg-[var(--surface-card)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[var(--surface-chip-muted)] border border-[var(--hairline)] text-[var(--ink-clinical)] flex items-center justify-center shrink-0">
              <Icon name="tune" size={18} />
            </div>
            <div className="min-w-0">
              <h2 id="prescription-config-modal-title" className="text-sm font-semibold truncate">
                Configurações de Receitas e Perfil
              </h2>
              <p className="text-xs text-[var(--ink-muted)] truncate">
                Identidade do médico, locais de atuação, timbres e folha A4 em um só lugar
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar configurações"
            className="btn-tactile-icon touch-target text-[var(--ink-muted)] hover:text-[var(--ink-primary)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] focus-visible:outline-none"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        {/* Barra de 3 Abas */}
        <div
          role="tablist"
          aria-label="Seções de configuração"
          className="px-3.5 sm:px-4 py-2 border-b border-[var(--hairline)] bg-[var(--surface-card-lit)] flex items-center gap-2 overflow-x-auto"
        >
          {TABS.map((tab) => {
            const disabled = tab.id !== "doctor" && effectiveContexts.length === 0;
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                disabled={disabled}
                onClick={() => setActiveTab(tab.id)}
                className={`touch-target min-h-[44px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                  isSelected ? "btn-tactile-primary" : "btn-tactile-secondary"
                }`}
              >
                <Icon name={tab.icon} size={16} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {feedback && (
          <div
            role="status"
            aria-live="polite"
            className="px-4 py-2 bg-[var(--surface-card-lit)] border-b border-[var(--border-medium)] text-xs font-semibold text-[var(--ink-primary)] flex items-center gap-2"
          >
            <Icon name="check" size={15} className="text-[var(--ink-clinical)]" />
            <span>{feedback}</span>
          </div>
        )}

        {/* Corpo da aba ativa */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 custom-scrollbar">
          {activeTab === "doctor" && (
            <DoctorIdentityTab
              doctor={doctor}
              onSaveDoctor={onSaveDoctor}
              onSavedFeedback={handleSavedFeedback}
            />
          )}

          {activeTab === "contexts" && onSaveContext && (
            <WorkContextsTab
              doctor={doctor}
              contexts={effectiveContexts}
              editingContextId={editingContextId}
              onSelectEditingContextId={setEditingContextId}
              onSaveContext={onSaveContext}
              onCreateContext={onCreateContext}
              onDeleteContext={onDeleteContext}
              onSwitchContext={onSwitchContext}
              onSavedFeedback={handleSavedFeedback}
            />
          )}

          {activeTab === "sheet" && onSaveContext && (
            <SheetAppearanceTab
              doctor={doctor}
              contexts={effectiveContexts}
              editingContextId={editingContextId}
              onSelectEditingContextId={setEditingContextId}
              onSaveContext={onSaveContext}
              onSavedFeedback={handleSavedFeedback}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default PrescriptionConfigModal;
