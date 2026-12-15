import type React from "react";
import { useRef } from "react";
import { useModalAccessibility } from "../../hooks/useModalAccessibility";
import type { PrescriptionStyle, WorkContext } from "../../types";
import { BookmarkPlus, Check, File, Files, FileText, Icon, Stethoscope, X } from "../Icon";
import {
  DEFAULT_PRESCRIPTION_STYLES,
  FONT_OPTIONS,
  type PresetQuickTemplateType,
} from "./editorConfigAndFormatters";

const resolveFontLabel = (fontId: string): string =>
  FONT_OPTIONS.find((f) => f.id === fontId)?.name.replace(/\s*\(.*\)$/, "") || fontId;

export const PRESET_STANDARD_MODELS: Array<{
  id: PresetQuickTemplateType;
  badge: string;
  title: string;
  desc: string;
  badgeColor: string;
}> = [
  {
    id: "receita_especial",
    badge: "Portaria 344/98 • 2 Vias",
    title: "Receituário de Controle Especial (2 Vias)",
    desc: "Receita Lista C1 (Portaria 344/98) em 2 vias lado a lado para retenção da farmácia e orientação do paciente.",
    badgeColor: "bg-amber-600",
  },
  {
    id: "receita",
    badge: "Ambulatorial",
    title: "Receita Ambulatorial Livre Padrão",
    desc: "Prescrição ambulatorial livre em 1 via com espaçamento limpo.",
    badgeColor: "bg-[var(--primary)]",
  },
  {
    id: "relatorio_circunstanciado",
    badge: "SUS / Perícia / INSS",
    title: "Relatório Médico Circunstanciado",
    desc: "Para perícia médica, regulação do SUS ou INSS com anamnese dirigida e terapêutica em curso.",
    badgeColor: "bg-[var(--clinical)]",
  },
  {
    id: "laudo_com_receita",
    badge: "Consulta Ativa",
    title: "Laudo com Prescrição Anexa",
    desc: "Avaliação clínica estruturada acompanhada dos medicamentos prescritos na consulta atual.",
    badgeColor: "bg-[var(--primary)]",
  },
  {
    id: "declaracao_comparecimento",
    badge: "Declaração",
    title: "Declaração de Comparecimento com Receita",
    desc: "Comprovação de horário de atendimento com prescrição dos fármacos indicados.",
    badgeColor: "bg-[var(--primary)]",
  },
  {
    id: "laudo",
    badge: "Clínico",
    title: "Laudo de Avaliação Clínica",
    desc: "Sumário de atendimento, hipótese diagnóstica e conduta terapêutica.",
    badgeColor: "bg-slate-600",
  },
  {
    id: "risco",
    badge: "Cardiológico",
    title: "Risco Cirúrgico Pré-Operatório",
    desc: "Avaliação pré-anestésica com estratificação ASA e recomendações clínicas.",
    badgeColor: "bg-rose-700",
  },
  {
    id: "parecer",
    badge: "Especialista",
    title: "Parecer Especializado / Contra-Referência",
    desc: "Resposta ao médico da Atenção Básica com plano terapêutico e seguimento.",
    badgeColor: "bg-[var(--primary)]",
  },
  {
    id: "atestado",
    badge: "Aptidão",
    title: "Atestado de Aptidão Física",
    desc: "Declaração de aptidão para esportes e academia conforme diretrizes do CFM.",
    badgeColor: "bg-[var(--clinical)]",
  },
];

export interface EditorStylesDrawerTabProps {
  setIsModelsDrawerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleApplyStyle: (style: PrescriptionStyle) => void;
  onOpenConfigModal?: (tab?: "doctor" | "contexts" | "sheet") => void;
}

export const EditorStylesDrawerTab: React.FC<EditorStylesDrawerTabProps> = ({
  setIsModelsDrawerOpen,
  handleApplyStyle,
  onOpenConfigModal,
}) => {
  return (
    <div className="space-y-4">
      {onOpenConfigModal && (
        <div className="p-3 rounded-xl bg-[var(--surface-card-lit)] border border-[var(--border-medium)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="text-xs text-[var(--ink-secondary)] min-w-0">
            <p className="font-bold text-[var(--ink-primary)]">Padrão permanente do local</p>
            <p className="text-xs text-[var(--ink-muted)]">
              Ajuste fonte, timbres e vias nas configurações
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setIsModelsDrawerOpen(false);
              onOpenConfigModal("sheet");
            }}
            className="btn-tactile-secondary w-full sm:w-auto min-h-[44px] px-3 py-1.5 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
          >
            <Icon name="tune" size={14} className="shrink-0" />
            <span>Personalizar padrão do local</span>
          </button>
        </div>
      )}

      {/* Presets Rápidos do Sistema (aplicam apenas overrides pontuais neste documento) */}
      <div className="space-y-2.5">
        <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)] flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5" />
          <span>Estilos Rápidos (Documento Atual)</span>
        </h4>
        {DEFAULT_PRESCRIPTION_STYLES.map((st) => (
          <div
            key={st.id}
            className="p-3.5 rounded-xl border border-[var(--hairline)] bg-[var(--surface-card)] hover:border-[var(--border-control)] transition"
          >
            <div className="flex items-center justify-between mb-1 gap-2">
              <h5 className="text-xs font-bold text-[var(--ink-primary)] flex items-center gap-1.5">
                {st.viaLayout === "2-vias" ? (
                  <Files className="w-3.5 h-3.5 text-[var(--ink-clinical)]" />
                ) : st.watermarkType !== "none" ? (
                  <Stethoscope className="w-3.5 h-3.5 text-[var(--ink-clinical)]" />
                ) : (
                  <File className="w-3.5 h-3.5 text-[var(--ink-clinical)]" />
                )}
                <span>{st.name}</span>
              </h5>
              <span className="inline-flex items-center gap-1.5 text-xs px-2 py-0.5 rounded-[6px] bg-[var(--surface-chip-muted)] text-[var(--ink-primary)] border border-[var(--hairline)] font-semibold clinical-tabular-nums shrink-0">
                <span
                  className="w-1.5 h-1.5 rounded-full bg-[var(--ink-clinical)] shrink-0"
                  aria-hidden="true"
                />
                <span>
                  {resolveFontLabel(st.fontFamilyId)} • {st.baseFontSize}pt
                </span>
              </span>
            </div>
            <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
              {st.id === "hospital_duas_vias"
                ? "Orientação Paisagem (297×210mm) com 2 vias lado a lado e linha de corte central."
                : st.id === "sus_pec"
                  ? "Configuração meia-folha PEC em paisagem com tipografia IBM Plex Sans e marca d’água SUS."
                  : st.id === "consultorio_classico"
                    ? "Tipografia serifada Cormorant Garamond em A4 retrato inteiro para consultórios."
                    : "Oculta cabeçalho digital e reserva margem superior para papel pré-timbrado."}
            </p>
            <button
              type="button"
              onClick={() => {
                handleApplyStyle(st);
                setIsModelsDrawerOpen(false);
              }}
              className="mt-2.5 btn-tactile-primary w-full min-h-[44px] py-1.5 px-3 text-xs font-semibold cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
            >
              Aplicar Estilo
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export interface EditorSaveModelAndStyleModalsProps {
  isSaveModelModalOpen: boolean;
  setIsSaveModelModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleSaveAsTemplate: (e: React.FormEvent) => void;
  newModelTitle: string;
  setNewModelTitle: React.Dispatch<React.SetStateAction<string>>;
  activeContext?: WorkContext | null;
  newModelScope?: "global" | "clinic";
  setNewModelScope?: React.Dispatch<React.SetStateAction<"global" | "clinic">>;
}

export const EditorSaveModelAndStyleModals: React.FC<EditorSaveModelAndStyleModalsProps> = ({
  isSaveModelModalOpen,
  setIsSaveModelModalOpen,
  handleSaveAsTemplate,
  newModelTitle,
  setNewModelTitle,
  activeContext = null,
  newModelScope = "global",
  setNewModelScope,
}) => {
  const saveModelModalRef = useRef<HTMLDivElement>(null);

  useModalAccessibility({
    isOpen: isSaveModelModalOpen,
    onClose: () => setIsSaveModelModalOpen(false),
    containerRef: saveModelModalRef,
  });

  if (!isSaveModelModalOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="editor-save-model-modal-title"
      className="fixed inset-0 z-[65] flex items-center justify-center p-4 bg-[var(--modal-scrim-bg)] no-print animate-backdrop-fade"
      onClick={(e) => {
        if (e.target === e.currentTarget) setIsSaveModelModalOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") setIsSaveModelModalOpen(false);
      }}
    >
      <div
        ref={saveModelModalRef}
        className="tactile-modal modal-content text-[var(--ink-primary)] rounded-2xl max-w-md w-full p-4 relative modal-surface-spring"
      >
        <div className="flex items-center justify-between pb-2.5 border-b border-[var(--hairline)]">
          <div className="flex items-center gap-2">
            <BookmarkPlus size={18} className="text-[var(--ink-clinical)]" />
            <h3 id="editor-save-model-modal-title" className="text-sm font-semibold">
              Salvar como Modelo
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setIsSaveModelModalOpen(false)}
            aria-label="Fechar modal de salvar modelo"
            className="btn-tactile-icon touch-target text-[var(--ink-muted)] hover:text-[var(--ink-primary)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSaveAsTemplate} className="mt-3.5 space-y-3">
          <div>
            <label
              htmlFor="save-model-title"
              className="block text-xs font-bold mb-1 text-[var(--ink-secondary)]"
            >
              Nome do Modelo Clínico
            </label>
            <input
              id="save-model-title"
              type="text"
              required
              value={newModelTitle}
              onChange={(e) => setNewModelTitle(e.target.value)}
              placeholder="Ex.: Laudo Cardiológico Padrão"
              className="w-full min-h-[44px] px-3 py-2 text-xs rounded-xl border border-[var(--border-control)] bg-[var(--surface-card-lit)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] font-medium transition"
            />
          </div>

          {activeContext && setNewModelScope && (
            <div className="space-y-1">
              <span className="text-xs font-bold text-[var(--ink-secondary)] block">
                Escopo do modelo
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  aria-pressed={newModelScope === "clinic"}
                  onClick={() => setNewModelScope("clinic")}
                  className={`min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${newModelScope === "clinic" ? "btn-tactile-primary" : "btn-tactile-secondary"}`}
                >
                  Apenas {activeContext.clinicName || activeContext.name}
                </button>
                <button
                  type="button"
                  aria-pressed={newModelScope === "global"}
                  onClick={() => setNewModelScope("global")}
                  className={`min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${newModelScope === "global" ? "btn-tactile-primary" : "btn-tactile-secondary"}`}
                >
                  Global (todos os locais)
                </button>
              </div>
            </div>
          )}

          <p className="text-xs text-[var(--ink-muted)]">
            {newModelScope === "clinic" && activeContext
              ? `Este modelo ficará associado ao local ${activeContext.clinicName || activeContext.name}.`
              : "Modelos globais ficam disponíveis em todos os seus locais de atuação."}
          </p>

          <div className="flex items-center justify-end gap-2 pt-1.5">
            <button
              type="button"
              onClick={() => setIsSaveModelModalOpen(false)}
              className="btn-tactile-secondary min-h-[44px] px-4 py-2 text-xs font-semibold focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!newModelTitle.trim()}
              className="btn-tactile-primary min-h-[44px] px-4 py-2 text-xs font-bold disabled:opacity-50 cursor-pointer flex items-center gap-1.5 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Salvar Modelo</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
