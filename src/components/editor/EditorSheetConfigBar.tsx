import type React from "react";
import type {
  DocumentHeaderConfig,
  DocumentOrientation,
  DocumentViaLayout,
  PrescriptionItem,
  PrescriptionStyle,
  WatermarkType,
} from "../../types";
import {
  Eye,
  EyeOff,
  File,
  Files,
  Icon,
  RectangleHorizontal,
  RectangleVertical,
  RotateCcw,
  Type,
  X,
} from "../Icon";
import WatermarkSelector from "../WatermarkSelector";
import { DEFAULT_PRESCRIPTION_STYLES, FONT_OPTIONS } from "./editorConfigAndFormatters";

export interface EditorSheetConfigBarProps {
  handleApplyStyle: (style: PrescriptionStyle) => void;
  fontFamilyId: string;
  onChangeFontFamily: (fontFamilyId: string) => void;
  pageOrientation: DocumentOrientation;
  onChangeOrientation: (orientation: DocumentOrientation) => void;
  viaLayout: DocumentViaLayout;
  onChangeViaLayout: (viaLayout: DocumentViaLayout) => void;
  hasLocalOverrides: boolean;
  onResetToContextDefaults: () => void;
  onOpenConfigModal?: (tab?: "doctor" | "contexts" | "sheet") => void;
  headerConfig: DocumentHeaderConfig;
  handleHeaderFieldChange: <K extends keyof DocumentHeaderConfig>(
    field: K,
    value: DocumentHeaderConfig[K],
  ) => void;
  handleLoadActivePrescription: (showToastMsg?: boolean) => void;
  prescriptionItems: PrescriptionItem[];
  docWatermark: WatermarkType;
  handleWatermarkChange: (newType: WatermarkType) => void;
  isLayoutLockedByRegulation?: boolean;
  onClose?: () => void;
}

/**
 * Ajustes pontuais do documento aberto no Editor A4.
 * Toda alteração aplica overrides locais apenas ao documento atual e nunca muta o `WorkContext`.
 */
export const EditorSheetConfigBar: React.FC<EditorSheetConfigBarProps> = ({
  handleApplyStyle,
  fontFamilyId,
  onChangeFontFamily,
  pageOrientation,
  onChangeOrientation,
  viaLayout,
  onChangeViaLayout,
  hasLocalOverrides,
  onResetToContextDefaults,
  onOpenConfigModal,
  headerConfig,
  handleHeaderFieldChange,
  handleLoadActivePrescription,
  prescriptionItems,
  docWatermark,
  handleWatermarkChange,
  isLayoutLockedByRegulation = false,
  onClose,
}) => {
  return (
    <div className="editor-toolbar no-print relative z-20 rounded-2xl p-2 sm:p-2.5 border shadow-[var(--elevation-low)] bg-[var(--surface-card)] border-[var(--hairline)] text-[var(--ink-primary)] flex flex-wrap items-center gap-1.5 animate-tab-fade">
      {/* Seletor Rápido de Estilo (aplica ao documento atual) */}
      <div className="flex items-center gap-1 bg-[var(--surface-card-lit)] border border-[var(--border-control)] rounded-xl pl-2.5 pr-1 h-11 min-h-[44px] text-xs">
        <span className="text-xs font-bold text-[var(--ink-clinical)] shrink-0">Estilo:</span>
        <div className="relative inline-flex items-center">
          <select
            id="editor-style-select"
            name="editorStyle"
            value=""
            onChange={(e) => {
              const val = e.target.value;
              if (!val) return;
              const found = DEFAULT_PRESCRIPTION_STYLES.find((s) => s.id === val);
              if (found) handleApplyStyle(found);
            }}
            className="pcm-select appearance-none bg-transparent text-[var(--ink-primary)] font-semibold cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] rounded text-xs max-w-40 h-11 min-h-[44px] leading-none pl-1 pr-6 truncate"
            title="Aplicar estilo rápido apenas a este documento"
            aria-label="Selecionar estilo visual da receita"
          >
            <option
              className="bg-[var(--surface-card)] text-[var(--ink-primary)]"
              value=""
              disabled
            >
              Estilos rápidos...
            </option>
            {DEFAULT_PRESCRIPTION_STYLES.map((s) => (
              <option
                className="bg-[var(--surface-card)] text-[var(--ink-primary)]"
                key={s.id}
                value={s.id}
              >
                {s.name}
              </option>
            ))}
          </select>
          <Icon
            name="expand_more"
            size={15}
            className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]"
          />
        </div>
      </div>

      {/* Seletor Tipográfico (4 fontes canônicas) */}
      <div className="relative w-full sm:w-auto min-w-0 flex items-center gap-1.5 bg-[var(--surface-card-lit)] border border-[var(--border-control)] rounded-xl pl-2.5 pr-2 h-11 min-h-[44px] text-xs">
        <Type className="w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0" />
        <select
          id="editor-font-family-select"
          name="editorFontFamily"
          value={fontFamilyId}
          onChange={(e) => onChangeFontFamily(e.target.value)}
          className="pcm-select appearance-none bg-transparent text-[var(--ink-primary)] font-semibold cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] rounded text-xs flex-1 min-w-0 sm:max-w-60 h-11 min-h-[44px] leading-none pr-8 truncate"
          aria-label="Família Tipográfica da Folha A4"
          title="Trocar fonte apenas neste documento"
        >
          {FONT_OPTIONS.map((f) => (
            <option
              className="bg-[var(--surface-card)] text-[var(--ink-primary)]"
              key={f.id}
              value={f.id}
            >
              {f.name}
            </option>
          ))}
        </select>
        <Icon
          name="expand_more"
          size={15}
          className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]"
        />
      </div>

      {/* Alternador de Orientação: Retrato / Paisagem */}
      <div className="flex items-center rounded-xl bg-[var(--surface-card-lit)] border border-[var(--border-control)] p-0.5 text-xs shrink-0 whitespace-nowrap">
        <button
          type="button"
          aria-pressed={pageOrientation === "portrait"}
          disabled={viaLayout === "2-vias"}
          onClick={() => onChangeOrientation("portrait")}
          className={`touch-target min-h-[44px] px-2.5 py-1 rounded-[10px] flex items-center gap-1 font-semibold transition cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none ${
            pageOrientation === "portrait"
              ? "pill-tactile-active font-bold"
              : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          }`}
          title={
            viaLayout === "2-vias"
              ? "2 vias exigem folha A4 em Paisagem"
              : "Orientação Retrato (Vertical 210×297mm)"
          }
        >
          <RectangleVertical className="w-3.5 h-3.5" />
          <span>Retrato</span>
        </button>
        <button
          type="button"
          aria-pressed={pageOrientation === "landscape"}
          onClick={() => onChangeOrientation("landscape")}
          className={`touch-target min-h-[44px] px-2.5 py-1 rounded-[10px] flex items-center gap-1 font-semibold transition cursor-pointer shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none ${
            pageOrientation === "landscape"
              ? "pill-tactile-active font-bold"
              : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          }`}
          title="Orientação Paisagem (Horizontal 297×210mm)"
        >
          <RectangleHorizontal className="w-3.5 h-3.5" />
          <span>Paisagem</span>
        </button>
      </div>

      {/* Alternador de Vias: 1 Via / 2 Vias */}
      <div className="flex items-center rounded-xl bg-[var(--surface-card-lit)] border border-[var(--border-control)] p-0.5 text-xs shrink-0 whitespace-nowrap">
        <button
          type="button"
          aria-pressed={viaLayout === "1-via"}
          disabled={isLayoutLockedByRegulation}
          onClick={() => onChangeViaLayout("1-via")}
          className={`touch-target min-h-[44px] px-2.5 py-1 rounded-[10px] flex items-center gap-1 font-semibold transition cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none ${
            viaLayout === "1-via"
              ? "pill-tactile-active font-bold"
              : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          }`}
          title={
            isLayoutLockedByRegulation
              ? "Antimicrobianos (RDC 471/2021) e Controle Especial (Portaria 344/98) exigem obrigatoriamente 2 vias em paisagem"
              : "Folha Única (1 Via)"
          }
        >
          <File className="w-3.5 h-3.5" />
          <span>1 Via</span>
        </button>
        <button
          type="button"
          aria-pressed={viaLayout === "2-vias"}
          onClick={() => onChangeViaLayout("2-vias")}
          className={`touch-target min-h-[44px] px-2.5 py-1 rounded-[10px] flex items-center gap-1 font-semibold transition cursor-pointer shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none ${
            viaLayout === "2-vias"
              ? "pill-tactile-active font-bold"
              : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          }`}
          title="2 Vias em Paisagem (Antimicrobiano / Controle Especial)"
        >
          <Files className="w-3.5 h-3.5" />
          <span>2 Vias</span>
        </button>
      </div>

      {/* Cabeçalho e Rodapé */}
      <button
        type="button"
        onClick={() => handleHeaderFieldChange("showHeader", !headerConfig.showHeader)}
        className={`touch-target btn-tactile-secondary min-h-[44px] px-2.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none ${
          headerConfig.showHeader ? "" : "border-[var(--accent-amber-border)] font-bold"
        }`}
        title={
          headerConfig.showHeader
            ? "Cabeçalho visível. Clique para ocultar (papel pré-timbrado)"
            : "Cabeçalho ocultado neste documento"
        }
      >
        {headerConfig.showHeader ? (
          <Eye className="w-3.5 h-3.5 text-[var(--ink-secondary)]" />
        ) : (
          <EyeOff className="w-3.5 h-3.5 text-[var(--accent-amber)]" />
        )}
        <span>Cabeçalho</span>
        <span className="text-xs opacity-75">({headerConfig.showHeader ? "Sim" : "Não"})</span>
      </button>

      <button
        type="button"
        onClick={() => handleHeaderFieldChange("showFooter", !headerConfig.showFooter)}
        className={`touch-target btn-tactile-secondary min-h-[44px] px-2.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none ${
          headerConfig.showFooter ? "" : "border-[var(--border-control-hover)] font-bold"
        }`}
        title={
          headerConfig.showFooter
            ? "Rodapé visível. Clique para ocultar"
            : "Rodapé ocultado neste documento"
        }
      >
        {headerConfig.showFooter ? (
          <Eye className="w-3.5 h-3.5 text-[var(--ink-secondary)]" />
        ) : (
          <EyeOff className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
        )}
        <span>Rodapé</span>
        <span className="text-xs opacity-75">({headerConfig.showFooter ? "Sim" : "Não"})</span>
      </button>

      {/* Carregar Receita Atual */}
      <button
        type="button"
        onClick={() => handleLoadActivePrescription(true)}
        className="touch-target btn-tactile-secondary min-h-[44px] px-3 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
        title="Preencher a folha A4 com os medicamentos da consulta ativa"
      >
        <RotateCcw className="w-3.5 h-3.5 text-[var(--ink-secondary)]" />
        <span className="hidden sm:inline">Carregar Receita Atual</span>
        <span className="sm:hidden">Receita</span>
        {prescriptionItems && prescriptionItems.length > 0 && (
          <span className="w-4 h-4 rounded-full bg-[var(--primary)] text-white text-xs font-bold flex items-center justify-center tabular-nums">
            {prescriptionItems.length}
          </span>
        )}
      </button>

      {/* Marca d'água (override local do documento) */}
      <WatermarkSelector currentType={docWatermark} onChange={handleWatermarkChange} />

      {/* Restaurar padrão do local */}
      {hasLocalOverrides && (
        <button
          type="button"
          onClick={onResetToContextDefaults}
          className="chip-neutral touch-target min-h-[44px] px-2.5 rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
          title="Descartar ajustes pontuais e herdar a folha padrão do local de atuação"
        >
          <Icon name="restart_alt" size={15} />
          <span>Padrão do local</span>
        </button>
      )}

      {/* Atalho para o modal unificado (Locais, Timbres e Folha padrão) */}
      {onOpenConfigModal && (
        <button
          type="button"
          onClick={() => onOpenConfigModal("sheet")}
          className="btn-tactile-secondary touch-target min-h-[44px] px-3 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
          title="Configurar timbres, logotipos e folha padrão do local de atuação"
        >
          <Icon name="tune" size={15} />
          <span>Configurar local</span>
        </button>
      )}

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Recolher ajustes da folha"
          title="Recolher barra de ajustes da folha"
          className="touch-target btn-tactile-secondary ml-auto min-h-[44px] px-2.5 text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Fechar</span>
        </button>
      )}

      {isLayoutLockedByRegulation && (
        <p className="w-full text-xs text-[var(--ink-secondary)] flex items-center gap-1.5 pt-1.5 mt-0.5 border-t border-[var(--hairline)]">
          <Icon name="verified_user" size={14} className="text-[var(--ink-clinical)] shrink-0" />
          <span>
            Regime sanitário ativo: 2 vias em paisagem obrigatórias (RDC 471/2021 ou Portaria
            344/98).
          </span>
        </p>
      )}
    </div>
  );
};
