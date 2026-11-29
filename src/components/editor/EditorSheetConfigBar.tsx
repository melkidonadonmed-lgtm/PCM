import React from 'react';
import {
  Icon,
  BookmarkPlus,
  Type,
  RectangleVertical,
  RectangleHorizontal,
  File,
  Files,
  Eye,
  EyeOff,
  RotateCcw,
  X,
} from '../Icon';
import {
  DocumentHeaderConfig,
  DocumentLogoConfig,
  DocumentOrientation,
  DocumentViaLayout,
  LogoPosition,
  PrescriptionItem,
  PrescriptionStyle,
  WatermarkType,
} from '../../types';
import WatermarkSelector from '../WatermarkSelector';
import { DEFAULT_PRESCRIPTION_STYLES, FONT_OPTIONS } from './editorConfigAndFormatters';
import {
  EditorLogoConfigDropdown,
  EditorLogoConfigDropdownProps,
  resolveLogoBadgeLabel,
} from './EditorLogoConfigDropdown';

export { EditorLogoConfigDropdown, resolveLogoBadgeLabel };
export type { EditorLogoConfigDropdownProps };

export interface EditorSheetConfigBarProps {
  customStyles: PrescriptionStyle[];
  handleApplyStyle: (style: PrescriptionStyle) => void;
  setIsSaveStyleModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  fontFamilyId: string;
  onChangeFontFamily: (fontFamilyId: string) => void;
  pageOrientation: DocumentOrientation;
  setPageOrientation: React.Dispatch<React.SetStateAction<DocumentOrientation>>;
  viaLayout: DocumentViaLayout;
  setViaLayout: React.Dispatch<React.SetStateAction<DocumentViaLayout>>;
  showToast: (msg: string) => void;
  headerConfig: DocumentHeaderConfig;
  handleHeaderFieldChange: <K extends keyof DocumentHeaderConfig>(field: K, value: DocumentHeaderConfig[K]) => void;
  handleLoadActivePrescription: (showToastMsg?: boolean) => void;
  prescriptionItems: PrescriptionItem[];
  logoConfig: DocumentLogoConfig;
  isLogoMenuOpen: boolean;
  setIsLogoMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  activeLogoTab: 'left' | 'right';
  setActiveLogoTab: React.Dispatch<React.SetStateAction<'left' | 'right'>>;
  handleChangeLogoPosition: (position: LogoPosition) => void;
  handleChangeLogoSize: (size: 'sm' | 'md' | 'lg' | 'xl') => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  handleLogoUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  logoUploading: boolean;
  setIsLogoGeneratorOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleApplyPresetLogo: (dataUrl: string, name: string) => void;
  handleRemoveLogo: () => void;
  handleChangeSecondaryLogoSize: (size: 'sm' | 'md' | 'lg' | 'xl') => void;
  secondaryFileInputRef: React.RefObject<HTMLInputElement | null>;
  handleSecondaryLogoUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  secondaryLogoUploading: boolean;
  handleApplySecondaryPresetLogo: (dataUrl: string, name: string) => void;
  handleRemoveSecondaryLogo: () => void;
  docWatermark: WatermarkType;
  handleWatermarkChange: (newType: WatermarkType) => void;
  onClose?: () => void;
}

export const EditorSheetConfigBar: React.FC<EditorSheetConfigBarProps> = ({
  customStyles,
  handleApplyStyle,
  setIsSaveStyleModalOpen,
  fontFamilyId,
  onChangeFontFamily,
  pageOrientation,
  setPageOrientation,
  viaLayout,
  setViaLayout,
  showToast,
  headerConfig,
  handleHeaderFieldChange,
  handleLoadActivePrescription,
  prescriptionItems,
  logoConfig,
  isLogoMenuOpen,
  setIsLogoMenuOpen,
  activeLogoTab,
  setActiveLogoTab,
  handleChangeLogoPosition,
  handleChangeLogoSize,
  fileInputRef,
  handleLogoUpload,
  logoUploading,
  setIsLogoGeneratorOpen,
  handleApplyPresetLogo,
  handleRemoveLogo,
  handleChangeSecondaryLogoSize,
  secondaryFileInputRef,
  handleSecondaryLogoUpload,
  secondaryLogoUploading,
  handleApplySecondaryPresetLogo,
  handleRemoveSecondaryLogo,
  docWatermark,
  handleWatermarkChange,
  onClose,
}) => {
  return (
    <div className="editor-toolbar no-print relative z-20 rounded-2xl p-2 sm:p-2.5 border shadow-[var(--elevation-low)] bg-[var(--surface-card)] border-[var(--hairline)] text-[var(--ink-primary)] flex flex-wrap items-center gap-1.5 animate-tab-fade">
      {/* Seletor Rápido de Estilo de Receita Atual */}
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
              const found = [...DEFAULT_PRESCRIPTION_STYLES, ...customStyles].find(s => s.id === val);
              if (found) handleApplyStyle(found);
            }}
            className="pcm-select appearance-none bg-transparent text-[var(--ink-primary)] font-semibold cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] rounded text-xs max-w-40 h-11 min-h-[44px] leading-none pl-1 pr-6 truncate"
            title="Selecionar estilo visual da receita médica atual (1 via, 2 vias, SUS, clássico...)"
            aria-label="Selecionar estilo visual da receita"
          >
            <option className="bg-[var(--surface-card)] text-[var(--ink-primary)]" value="" disabled>Selecionar estilo...</option>
            <optgroup label="Estilos Padrão" className="bg-[var(--surface-card)] text-[var(--ink-primary)]">
              {DEFAULT_PRESCRIPTION_STYLES.map(s => (
                <option className="bg-[var(--surface-card)] text-[var(--ink-primary)]" key={s.id} value={s.id}>{s.name}</option>
              ))}
            </optgroup>
            {customStyles.length > 0 && (
              <optgroup label="Meus Estilos Salvos" className="bg-[var(--surface-card)] text-[var(--ink-primary)]">
                {customStyles.map(s => (
                  <option className="bg-[var(--surface-card)] text-[var(--ink-primary)]" key={s.id} value={s.id}>{s.name}</option>
                ))}
              </optgroup>
            )}
          </select>
          <Icon name="expand_more" size={15} className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
        </div>
        <button
          type="button"
          onClick={() => setIsSaveStyleModalOpen(true)}
          className="btn-tactile-toolbar min-w-[44px] min-h-[44px] -mr-1 flex items-center justify-center text-[var(--ink-clinical)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
          title="Salvar configuração visual atual como novo estilo personalizado"
        >
          <BookmarkPlus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Seletor Tipográfico Docs Style */}
      <div className="relative flex items-center gap-1.5 bg-[var(--surface-card-lit)] border border-[var(--border-control)] rounded-xl pl-2.5 pr-2 h-11 min-h-[44px] text-xs">
        <Type className="w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0" />
        <select
          id="editor-font-family-select"
          name="editorFontFamily"
          value={fontFamilyId}
          onChange={(e) => onChangeFontFamily(e.target.value)}
          className="pcm-select appearance-none bg-transparent text-[var(--ink-primary)] font-semibold cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] rounded text-xs max-w-52 h-11 min-h-[44px] leading-none pr-6 truncate"
          aria-label="Família Tipográfica da Folha A4"
          title="Trocar fonte da receita médica estilo Google Docs"
        >
          {FONT_OPTIONS.map(f => (
            <option className="bg-[var(--surface-card)] text-[var(--ink-primary)]" key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
        <Icon name="expand_more" size={15} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
      </div>

      {/* Alternador de Orientação: Retrato / Paisagem */}
      <div className="flex items-center rounded-xl bg-[var(--surface-card-lit)] border border-[var(--border-control)] p-0.5 text-xs shrink-0 whitespace-nowrap">
        <button
          type="button"
          aria-pressed={pageOrientation === 'portrait'}
          onClick={() => setPageOrientation('portrait')}
          className={`touch-target min-h-[44px] px-2.5 py-1 rounded-[10px] flex items-center gap-1 font-semibold transition cursor-pointer shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none ${
            pageOrientation === 'portrait' ? 'pill-tactile-active font-bold' : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
          }`}
          title="Orientação Retrato (Vertical 210×297mm)"
        >
          <RectangleVertical className="w-3.5 h-3.5" />
          <span>Retrato</span>
        </button>
        <button
          type="button"
          aria-pressed={pageOrientation === 'landscape'}
          onClick={() => setPageOrientation('landscape')}
          className={`touch-target min-h-[44px] px-2.5 py-1 rounded-[10px] flex items-center gap-1 font-semibold transition cursor-pointer shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none ${
            pageOrientation === 'landscape' ? 'pill-tactile-active font-bold' : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
          }`}
          title="Orientação Paisagem (Horizontal 297×210mm — Ideal para 2 Vias)"
        >
          <RectangleHorizontal className="w-3.5 h-3.5" />
          <span>Paisagem</span>
        </button>
      </div>

      {/* Alternador de Vias: 1 Via / 2 Vias na Mesma Folha */}
      <div className="flex items-center rounded-xl bg-[var(--surface-card-lit)] border border-[var(--border-control)] p-0.5 text-xs shrink-0 whitespace-nowrap">
        <button
          type="button"
          aria-pressed={viaLayout === '1-via'}
          onClick={() => setViaLayout('1-via')}
          className={`touch-target min-h-[44px] px-2.5 py-1 rounded-[10px] flex items-center gap-1 font-semibold transition cursor-pointer shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none ${
            viaLayout === '1-via' ? 'pill-tactile-active font-bold' : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
          }`}
          title="Folha Única (1 Via Padrão)"
        >
          <File className="w-3.5 h-3.5" />
          <span>1 Via</span>
        </button>
        <button
          type="button"
          aria-pressed={viaLayout === '2-vias'}
          onClick={() => {
            setViaLayout('2-vias');
            if (pageOrientation === 'portrait') {
              setPageOrientation('landscape');
              showToast('Modo 2 Vias ativado! Paisagem recomendada para imprimir as duas vias lado a lado.');
            }
          }}
          className={`touch-target min-h-[44px] px-2.5 py-1 rounded-[10px] flex items-center gap-1 font-semibold transition cursor-pointer shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none ${
            viaLayout === '2-vias' ? 'pill-tactile-active font-bold' : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
          }`}
          title="2 Vias na Mesma Folha (1ª Via Farmácia + 2ª Via Paciente — Portaria 344/98)"
        >
          <Files className="w-3.5 h-3.5" />
          <span>2 Vias</span>
        </button>
      </div>

      {/* Alternador de Visibilidade do Cabeçalho */}
      <button
        type="button"
        onClick={() => handleHeaderFieldChange('showHeader', !headerConfig.showHeader)}
        className={`touch-target btn-tactile-secondary min-h-[44px] px-2.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none ${
          headerConfig.showHeader
            ? ''
            : 'border-l-[3px] border-l-[var(--accent-amber)] font-bold'
        }`}
        title={headerConfig.showHeader ? 'Cabeçalho visível. Clique para ocultar (ideal para papel já timbrado)' : 'Cabeçalho ocultado. Clique para restaurar'}
      >
        {headerConfig.showHeader ? <Eye className="w-3.5 h-3.5 text-[var(--ink-secondary)]" /> : <EyeOff className="w-3.5 h-3.5 text-[var(--accent-amber)]" />}
        <span>Cabeçalho</span>
        <span className="text-xs opacity-75">({headerConfig.showHeader ? 'Sim' : 'Não'})</span>
      </button>

      {/* Alternador de Visibilidade do Rodapé */}
      <button
        type="button"
        onClick={() => handleHeaderFieldChange('showFooter', !headerConfig.showFooter)}
        className={`touch-target btn-tactile-secondary min-h-[44px] px-2.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none ${
          headerConfig.showFooter
            ? ''
            : 'border-l-[3px] border-l-[var(--border-control)] font-bold'
        }`}
        title={headerConfig.showFooter ? 'Rodapé de carimbo visível. Clique para ocultar' : 'Rodapé ocultado. Clique para restaurar'}
      >
        {headerConfig.showFooter ? <Eye className="w-3.5 h-3.5 text-[var(--ink-secondary)]" /> : <EyeOff className="w-3.5 h-3.5 text-[var(--ink-muted)]" />}
        <span>Rodapé</span>
        <span className="text-xs opacity-75">({headerConfig.showFooter ? 'Sim' : 'Não'})</span>
      </button>

      {/* Botão CARREGAR RECEITA ATUAL */}
      <button
        type="button"
        onClick={() => handleLoadActivePrescription(true)}
        className="touch-target btn-tactile-secondary min-h-[44px] px-3 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
        title="Preencher a folha A4 com os dados do paciente e medicamentos prescritos nesta consulta"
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

      {/* MENU / CONTROLE DE LOGOTIPO (Mudar de lugar, carregar, redimensionar) */}
      <EditorLogoConfigDropdown
        logoConfig={logoConfig}
        isLogoMenuOpen={isLogoMenuOpen}
        setIsLogoMenuOpen={setIsLogoMenuOpen}
        activeLogoTab={activeLogoTab}
        setActiveLogoTab={setActiveLogoTab}
        handleChangeLogoPosition={handleChangeLogoPosition}
        handleChangeLogoSize={handleChangeLogoSize}
        fileInputRef={fileInputRef}
        handleLogoUpload={handleLogoUpload}
        logoUploading={logoUploading}
        setIsLogoGeneratorOpen={setIsLogoGeneratorOpen}
        handleApplyPresetLogo={handleApplyPresetLogo}
        handleRemoveLogo={handleRemoveLogo}
        handleChangeSecondaryLogoSize={handleChangeSecondaryLogoSize}
        secondaryFileInputRef={secondaryFileInputRef}
        handleSecondaryLogoUpload={handleSecondaryLogoUpload}
        secondaryLogoUploading={secondaryLogoUploading}
        handleApplySecondaryPresetLogo={handleApplySecondaryPresetLogo}
        handleRemoveSecondaryLogo={handleRemoveSecondaryLogo}
      />

      {/* Seletor de Marca d'Água Oficial */}
      <WatermarkSelector
        currentType={docWatermark}
        onChange={handleWatermarkChange}
      />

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
    </div>
  );
};
