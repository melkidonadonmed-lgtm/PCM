import type React from "react";
import { useEffect, useMemo, useState } from "react";
import { PRESET_WATERMARKS } from "../../data/presetAssets";
import type {
  BaseFontSizePt,
  DoctorProfile,
  Patient,
  PrescriptionItem,
  SimpleRxLayout,
  WatermarkType,
  WorkContext,
} from "../../types";
import {
  ALLOWED_BASE_FONT_SIZES,
  CANONICAL_FONT_OPTIONS,
  clampWatermarkOpacity,
  normalizeHeaderSpacerMm,
  normalizeWorkContext,
  resolveEffectiveSheetConfig,
  SHEET_CONFIG_PRESETS,
} from "../../utils/prescriptionConfig";
import { DocumentoClinico } from "../documento/DocumentoClinico";
import { FolhaA4 } from "../documento/FolhaA4";
import { Icon } from "../Icon";

interface SheetAppearanceTabProps {
  doctor: DoctorProfile;
  contexts: WorkContext[];
  editingContextId: string;
  onSelectEditingContextId: (id: string) => void;
  onSaveContext: (ctx: WorkContext) => Promise<void>;
  onSavedFeedback: (msg: string) => void;
}

const PREVIEW_PATIENT: Patient = {
  id: "preview-p",
  name: "Paciente Exemplo",
  weightKg: 70,
  ageText: "38 anos",
  gender: "other",
  allergies: [],
};

const PREVIEW_ITEMS: PrescriptionItem[] = [
  {
    id: "preview-rx-1",
    name: "Dipirona Sódica 500 mg",
    presentation: "Comprimidos",
    route: "Oral",
    quantity: "10 comprimidos",
    doseCalculatedText: "1 comprimido",
    frequencyText: "de 6 em 6 horas se dor ou febre",
    scheduleInterval: "6/6h",
    scheduleTimes: [],
    instructions: "Tomar 1 comprimido por via oral até de 6 em 6 horas em caso de dor ou febre.",
    isContinuous: false,
  },
];

const SIMPLE_LAYOUT_OPTIONS: Array<{
  id: SimpleRxLayout;
  title: string;
  subtitle: string;
  icon: "crop_landscape" | "crop_portrait" | "layers";
}> = [
  {
    id: "pec_half_landscape",
    title: "Meia-folha PEC",
    subtitle: "Paisagem (1 via à esquerda)",
    icon: "crop_landscape",
  },
  {
    id: "portrait_full",
    title: "A4 Retrato inteiro",
    subtitle: "1 via em folha cheia",
    icon: "crop_portrait",
  },
  {
    id: "two_vias_landscape",
    title: "2 Vias lado a lado",
    subtitle: "Paisagem espelhada",
    icon: "layers",
  },
];

export const SheetAppearanceTab: React.FC<SheetAppearanceTabProps> = ({
  doctor,
  contexts,
  editingContextId,
  onSelectEditingContextId,
  onSaveContext,
  onSavedFeedback,
}) => {
  const selectedCtx = contexts.find((c) => c.id === editingContextId) || contexts[0] || null;
  const [draft, setDraft] = useState<WorkContext | null>(() =>
    selectedCtx ? normalizeWorkContext(selectedCtx) : null,
  );
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (selectedCtx) {
      setDraft(normalizeWorkContext(selectedCtx));
    }
  }, [selectedCtx]);

  const effective = useMemo(
    () => (draft ? resolveEffectiveSheetConfig(draft, "receita_simples") : null),
    [draft],
  );

  if (!draft || !effective) return null;

  const sheet = draft.sheetConfig!;

  const updateSheet = (patch: Partial<NonNullable<WorkContext["sheetConfig"]>>) => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            sheetConfig: {
              ...prev.sheetConfig!,
              ...patch,
            },
          }
        : prev,
    );
  };

  const handleApplyPreset = (presetId: (typeof SHEET_CONFIG_PRESETS)[number]["id"]) => {
    const preset = SHEET_CONFIG_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            sheetConfig: { ...preset.sheetConfig },
            watermarkType: preset.watermarkType,
            watermarkOpacity: preset.watermarkOpacity,
          }
        : prev,
    );
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await onSaveContext(draft);
      onSavedFeedback(`Configuração da folha salva para "${draft.name}".`);
    } catch (err) {
      onSavedFeedback(
        err instanceof Error ? err.message : "Não foi possível salvar a configuração da folha.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Seletor do local cuja folha está sendo editada */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-[var(--ink-muted)] mr-1">
          Editando folha de:
        </span>
        {contexts.map((ctx) => (
          <button
            key={ctx.id}
            type="button"
            aria-pressed={ctx.id === draft.id}
            onClick={() => onSelectEditingContextId(ctx.id)}
            className={`touch-target min-h-[44px] px-3 rounded-xl text-xs font-semibold cursor-pointer ${
              ctx.id === draft.id ? "pill-tactile-active font-bold" : "btn-tactile-secondary"
            }`}
          >
            {ctx.name}
          </button>
        ))}
      </div>

      {/* Presets 1-clique */}
      <div>
        <p className="text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
          Estilos rápidos (1 clique)
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {SHEET_CONFIG_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleApplyPreset(preset.id)}
              className="btn-tactile-secondary touch-target min-h-[44px] p-2.5 rounded-xl text-left flex flex-col gap-0.5 cursor-pointer"
            >
              <span className="text-xs font-bold text-[var(--ink-primary)]">{preset.name}</span>
              <span className="text-[11px] text-[var(--ink-muted)] leading-snug">
                {preset.description}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Controles (7 colunas) */}
        <div className="lg:col-span-7 space-y-4">
          {/* Layout Receita Simples */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[var(--ink-secondary)]">
              Layout da Receita Simples
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {SIMPLE_LAYOUT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={sheet.simpleRxLayout === opt.id}
                  onClick={() => updateSheet({ simpleRxLayout: opt.id })}
                  className={`touch-target min-h-[44px] p-2.5 rounded-xl text-left flex items-start gap-2 cursor-pointer ${
                    sheet.simpleRxLayout === opt.id
                      ? "pill-tactile-active font-bold"
                      : "btn-tactile-secondary"
                  }`}
                >
                  <Icon name={opt.icon} size={18} className="shrink-0 mt-0.5" />
                  <span className="min-w-0">
                    <span className="block text-xs font-bold leading-tight">{opt.title}</span>
                    <span className="block text-[11px] opacity-80 leading-tight mt-0.5">
                      {opt.subtitle}
                    </span>
                  </span>
                </button>
              ))}
            </div>
            <p className="text-[11px] text-[var(--ink-muted)] flex items-start gap-1.5">
              <Icon name="lock" size={14} className="shrink-0 mt-0.5 text-[var(--ink-clinical)]" />
              <span>
                Antimicrobiano (RDC 471/2021) e Controle Especial (Portaria 344/98) permanecem
                sempre em 2 vias paisagem com quadros legais obrigatórios.
              </span>
            </p>
          </div>

          {/* Tipografia e Tamanho */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-7">
              <label
                htmlFor="cfg-sheet-font"
                className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1"
              >
                Tipografia da folha
              </label>
              <select
                id="cfg-sheet-font"
                value={sheet.fontFamilyId}
                onChange={(e) =>
                  updateSheet({
                    fontFamilyId: e.target.value as NonNullable<
                      WorkContext["sheetConfig"]
                    >["fontFamilyId"],
                  })
                }
                className="w-full min-h-[44px] px-3 py-2 text-xs rounded-xl bg-[var(--surface-inset)] border border-[var(--border-control)] text-[var(--ink-primary)]"
              >
                {CANONICAL_FONT_OPTIONS.map((font) => (
                  <option key={font.id} value={font.id}>
                    {font.label} — {font.description}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-5">
              <span className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                Tamanho base
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {ALLOWED_BASE_FONT_SIZES.map((pt: BaseFontSizePt) => (
                  <button
                    key={pt}
                    type="button"
                    aria-pressed={sheet.baseFontSize === pt}
                    onClick={() => updateSheet({ baseFontSize: pt })}
                    className={`touch-target min-h-[44px] rounded-xl text-xs font-bold cursor-pointer ${
                      sheet.baseFontSize === pt
                        ? "nav-segmented-pill-active"
                        : "btn-tactile-secondary"
                    }`}
                  >
                    {pt}pt
                  </button>
                ))}
              </div>
            </div>
          </div>

          {sheet.baseFontSize > 11 && (
            <p className="text-[11px] text-[var(--ink-muted)]">
              Nota: em receitas de 2 vias paisagem, o texto usa ajuste compacto (até 11pt) para
              caber integralmente na folha A4.
            </p>
          )}

          {/* Cabeçalho / Papel Pré-Timbrado e Rodapé */}
          <div className="p-3 rounded-xl bg-[var(--surface-card-lit)] border border-[var(--hairline)] space-y-2.5">
            <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--ink-primary)]">
              <label className="inline-flex items-center gap-2 cursor-pointer min-h-[44px]">
                <input
                  type="checkbox"
                  checked={sheet.showHeader}
                  onChange={(e) => updateSheet({ showHeader: e.target.checked })}
                />
                <span>Imprimir cabeçalho institucional</span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer min-h-[44px]">
                <input
                  type="checkbox"
                  checked={sheet.showFooter}
                  onChange={(e) => updateSheet({ showFooter: e.target.checked })}
                />
                <span>Imprimir rodapé e assinatura</span>
              </label>
            </div>

            {!sheet.showHeader && (
              <div className="flex items-center gap-3 text-xs text-[var(--ink-secondary)]">
                <label htmlFor="cfg-header-spacer" className="font-semibold whitespace-nowrap">
                  Espaço para papel pré-timbrado:
                </label>
                <input
                  id="cfg-header-spacer"
                  type="number"
                  min={0}
                  max={60}
                  value={sheet.headerSpacerMm ?? 28}
                  onChange={(e) =>
                    updateSheet({
                      headerSpacerMm: normalizeHeaderSpacerMm(Number(e.target.value), 28),
                    })
                  }
                  className="w-20 min-h-[44px] px-2.5 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-control)] text-[var(--ink-primary)]"
                />
                <span>mm</span>
              </div>
            )}
          </div>

          {/* Marca d'água + opacidade */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-7">
              <label
                htmlFor="cfg-watermark-type"
                className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1"
              >
                Marca d’água de fundo
              </label>
              <select
                id="cfg-watermark-type"
                value={draft.watermarkType || "none"}
                onChange={(e) =>
                  setDraft({ ...draft, watermarkType: e.target.value as WatermarkType })
                }
                className="w-full min-h-[44px] px-3 py-2 text-xs rounded-xl bg-[var(--surface-inset)] border border-[var(--border-control)] text-[var(--ink-primary)]"
              >
                {PRESET_WATERMARKS.map((wm) => (
                  <option key={wm.id} value={wm.id}>
                    {wm.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-5">
              <label
                htmlFor="cfg-watermark-opacity"
                className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1"
              >
                Opacidade: {Math.round(clampWatermarkOpacity(draft.watermarkOpacity) * 100)}%
              </label>
              <input
                id="cfg-watermark-opacity"
                type="range"
                min={5}
                max={20}
                step={1}
                disabled={(draft.watermarkType || "none") === "none"}
                value={Math.round(clampWatermarkOpacity(draft.watermarkOpacity) * 100)}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    watermarkOpacity: clampWatermarkOpacity(Number(e.target.value) / 100),
                  })
                }
                className="w-full min-h-[44px] cursor-pointer disabled:opacity-40"
              />
            </div>
          </div>
        </div>

        {/* Mini-prévia ao vivo usando os componentes canônicos FolhaA4 + DocumentoClinico (5 colunas) */}
        <div className="lg:col-span-5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--ink-secondary)] flex items-center gap-1.5">
              <Icon name="visibility" size={15} />
              <span>Prévia ao vivo da folha</span>
            </span>
            <span className="text-[11px] text-[var(--ink-muted)]">
              {effective.orientation === "portrait" ? "A4 Retrato" : "A4 Paisagem"}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-[var(--a4-bench-bg)] border border-[var(--a4-bench-border)] overflow-hidden">
            <FolhaA4 orientacao={effective.orientation} ajustarALargura>
              <DocumentoClinico
                tipo="prescription"
                doctor={doctor}
                patient={PREVIEW_PATIENT}
                activeContext={draft}
                prescriptionItems={PREVIEW_ITEMS}
              />
            </FolhaA4>
          </div>
        </div>
      </div>

      {/* Salvar folha */}
      <div className="pt-3 border-t border-[var(--hairline)] flex justify-end">
        <button
          type="button"
          onClick={handleSave}
          disabled={isSaving}
          className="btn-tactile-primary touch-target min-h-[44px] px-5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Icon name="check" size={16} />
          <span>Salvar folha do local</span>
        </button>
      </div>
    </div>
  );
};
