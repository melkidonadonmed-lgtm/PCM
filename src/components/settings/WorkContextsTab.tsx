import React, { Suspense, useEffect, useState } from "react";
import { LOGO_DO_SUS, PRESET_LOGOS } from "../../data/presetAssets";
import type { DoctorProfile, InstitutionalSphere, WorkContext } from "../../types";
import { processLogoImageFile } from "../../utils/logoAssetProcessor";
import { DEFAULT_SHEET_CONFIG, normalizeWorkContext } from "../../utils/prescriptionConfig";
import { Icon } from "../Icon";

const LogoGeneratorModal = React.lazy(() => import("../LogoGeneratorModal"));

interface WorkContextsTabProps {
  doctor: DoctorProfile;
  contexts: WorkContext[];
  editingContextId: string;
  onSelectEditingContextId: (id: string) => void;
  onSaveContext: (ctx: WorkContext) => Promise<void>;
  onCreateContext?: (
    draft: Omit<WorkContext, "id" | "createdAt" | "updatedAt"> & { id?: string },
    options?: { activate?: boolean },
  ) => Promise<WorkContext>;
  onDeleteContext?: (id: string) => Promise<boolean>;
  onSwitchContext?: (id: string) => void;
  onSavedFeedback: (msg: string) => void;
}

const SPHERE_OPTIONS: Array<{ value: InstitutionalSphere; label: string }> = [
  { value: "municipal", label: "Municipal (SUS / UBS)" },
  { value: "state", label: "Estadual (Hospital / Policlínica)" },
  { value: "federal", label: "Federal (Hosp. Universitário / Rede)" },
  { value: "private", label: "Consultório / Clínica Particular" },
];

export const WorkContextsTab: React.FC<WorkContextsTabProps> = ({
  doctor,
  contexts,
  editingContextId,
  onSelectEditingContextId,
  onSaveContext,
  onCreateContext,
  onDeleteContext,
  onSwitchContext,
  onSavedFeedback,
}) => {
  const selectedCtx = contexts.find((c) => c.id === editingContextId) || contexts[0] || null;
  const [draft, setDraft] = useState<WorkContext | null>(() =>
    selectedCtx ? normalizeWorkContext(selectedCtx) : null,
  );
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isLogoGeneratorOpen, setIsLogoGeneratorOpen] = useState(false);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (isCreatingNew) return;
    if (selectedCtx) {
      setDraft(normalizeWorkContext(selectedCtx));
      setUploadError(null);
      setConfirmingDeleteId(null);
    }
  }, [selectedCtx, isCreatingNew]);

  if (!draft) return null;

  const handleStartNew = () => {
    setIsCreatingNew(true);
    setUploadError(null);
    setDraft(
      normalizeWorkContext({
        id: "",
        name: "Novo Local de Atendimento",
        sphere: "private",
        clinicName: "",
        clinicAddress: "",
        cityState: doctor.cityState || "",
        clinicPhone: doctor.phone || "",
        cnes: "",
        showCnesOnHeader: false,
        examHeaderTitle: "SOLICITAÇÃO DE EXAMES COMPLEMENTARES",
        logoDataUrl: "",
        logoAlignment: "left",
        secondaryLogoDataUrl: null,
        watermarkType: "none",
        watermarkOpacity: 0.08,
        sheetConfig: { ...DEFAULT_SHEET_CONFIG, simpleRxLayout: "portrait_full" },
        isDefault: false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }),
    );
  };

  const handleUploadLogo = async (slot: "primary" | "secondary", file?: File | null) => {
    if (!file) return;
    setUploadError(null);
    try {
      const result = await processLogoImageFile(file);
      setDraft((prev) => {
        if (!prev) return prev;
        return slot === "primary"
          ? { ...prev, logoDataUrl: result.dataUrl }
          : { ...prev, secondaryLogoDataUrl: result.dataUrl };
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Falha ao processar a imagem.");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim()) {
      setUploadError("Informe o nome do local de atendimento.");
      return;
    }
    setIsSaving(true);
    setUploadError(null);
    try {
      if (isCreatingNew && onCreateContext) {
        const created = await onCreateContext(
          {
            ...draft,
            id: undefined,
            name: draft.name.trim(),
            clinicName: draft.clinicName.trim() || draft.name.trim(),
          },
          { activate: true },
        );
        setIsCreatingNew(false);
        onSelectEditingContextId(created.id);
        onSavedFeedback(`Local "${created.name}" criado e ativado.`);
      } else {
        await onSaveContext({
          ...draft,
          name: draft.name.trim(),
          clinicName: draft.clinicName.trim() || draft.name.trim(),
        });
        onSavedFeedback(`Local "${draft.name.trim()}" salvo.`);
      }
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Não foi possível salvar o local de atendimento.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!onDeleteContext || isCreatingNew || contexts.length <= 1) return;
    setConfirmingDeleteId(null);
    setUploadError(null);
    try {
      const deleted = await onDeleteContext(draft.id);
      if (deleted) {
        const next = contexts.find((c) => c.id !== draft.id);
        if (next) onSelectEditingContextId(next.id);
        onSavedFeedback("Local excluído.");
      }
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Não foi possível excluir o local de atendimento.",
      );
    }
  };

  const inputClass =
    "w-full min-h-[44px] px-3 py-2 text-xs rounded-xl bg-[var(--surface-inset)] border border-[var(--border-control)] text-[var(--ink-primary)] outline-none focus:border-[var(--accent-focus)]";
  const labelClass = "block text-xs font-semibold text-[var(--ink-secondary)] mb-1";

  return (
    <form onSubmit={handleSave} className="space-y-4">
      {/* Seletor de locais + Novo local */}
      <div className="flex flex-wrap items-center gap-2">
        {contexts.map((ctx) => {
          const isSelected = !isCreatingNew && ctx.id === draft.id;
          return (
            <button
              key={ctx.id}
              type="button"
              onClick={() => {
                setIsCreatingNew(false);
                onSelectEditingContextId(ctx.id);
              }}
              className={`touch-target min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                isSelected ? "nav-segmented-pill-active font-bold" : "btn-tactile-secondary"
              }`}
            >
              {ctx.isDefault && <Icon name="star" size={14} />}
              <span className="truncate max-w-[180px]">{ctx.name}</span>
            </button>
          );
        })}

        {onCreateContext && (
          <button
            type="button"
            onClick={handleStartNew}
            className={`touch-target min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              isCreatingNew ? "nav-segmented-pill-active font-bold" : "chip-neutral"
            }`}
          >
            <Icon name="add" size={16} />
            <span>Novo local</span>
          </button>
        )}
      </div>

      {uploadError && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-[var(--accent-rose-subtle)] border border-[var(--accent-rose-border)] text-xs font-medium text-[var(--ink-primary)] flex items-center gap-2"
        >
          <Icon name="warning" size={16} className="text-[var(--status-danger)] shrink-0" />
          <span>{uploadError}</span>
        </div>
      )}

      {/* Identificação institucional */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-7">
          <label htmlFor="cfg-ctx-name" className={labelClass}>
            Apelido no seletor *
          </label>
          <input
            id="cfg-ctx-name"
            type="text"
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            placeholder="Ex.: UBS Centro ou Consultório"
            className={inputClass}
          />
        </div>

        <div className="sm:col-span-5">
          <label htmlFor="cfg-ctx-sphere" className={labelClass}>
            Esfera / Tipo
          </label>
          <select
            id="cfg-ctx-sphere"
            value={draft.sphere}
            onChange={(e) => setDraft({ ...draft, sphere: e.target.value as InstitutionalSphere })}
            className={inputClass}
          >
            {SPHERE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-7">
          <label htmlFor="cfg-ctx-clinic" className={labelClass}>
            Nome impresso no cabeçalho
          </label>
          <input
            id="cfg-ctx-clinic"
            type="text"
            value={draft.clinicName}
            onChange={(e) => setDraft({ ...draft, clinicName: e.target.value })}
            placeholder="Ex.: Unidade Básica de Saúde Central"
            className={inputClass}
          />
        </div>

        <div className="sm:col-span-5">
          <label htmlFor="cfg-ctx-city" className={labelClass}>
            Cidade / UF deste local
          </label>
          <input
            id="cfg-ctx-city"
            type="text"
            value={draft.cityState || ""}
            onChange={(e) => setDraft({ ...draft, cityState: e.target.value })}
            placeholder="Sobrescreve cidade do médico"
            className={inputClass}
          />
        </div>

        <div className="sm:col-span-8">
          <label htmlFor="cfg-ctx-address" className={labelClass}>
            Endereço do local
          </label>
          <input
            id="cfg-ctx-address"
            type="text"
            value={draft.clinicAddress}
            onChange={(e) => setDraft({ ...draft, clinicAddress: e.target.value })}
            placeholder="Rua, número, bairro e CEP"
            className={inputClass}
          />
        </div>

        <div className="sm:col-span-4">
          <label htmlFor="cfg-ctx-phone" className={labelClass}>
            Telefone do local
          </label>
          <input
            id="cfg-ctx-phone"
            type="tel"
            value={draft.clinicPhone || ""}
            onChange={(e) => setDraft({ ...draft, clinicPhone: e.target.value })}
            placeholder="(00) 0000-0000"
            className={inputClass}
          />
        </div>

        <div className="sm:col-span-4">
          <label htmlFor="cfg-ctx-cnes" className={labelClass}>
            CNES (opcional)
          </label>
          <input
            id="cfg-ctx-cnes"
            type="text"
            value={draft.cnes || ""}
            onChange={(e) => setDraft({ ...draft, cnes: e.target.value })}
            placeholder="7 dígitos"
            className={inputClass}
          />
        </div>

        <div className="sm:col-span-8">
          <label htmlFor="cfg-ctx-exam-title" className={labelClass}>
            Título em pedidos de exame
          </label>
          <input
            id="cfg-ctx-exam-title"
            type="text"
            value={draft.examHeaderTitle || ""}
            onChange={(e) => setDraft({ ...draft, examHeaderTitle: e.target.value })}
            placeholder="SOLICITAÇÃO DE EXAMES COMPLEMENTARES"
            className={inputClass}
          />
        </div>
      </div>

      {/* Opções booleanas e modo de escopo de modelos */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--ink-secondary)]">
        <label className="inline-flex items-center gap-2 cursor-pointer min-h-[44px]">
          <input
            type="checkbox"
            checked={Boolean(draft.showCnesOnHeader)}
            onChange={(e) => setDraft({ ...draft, showCnesOnHeader: e.target.checked })}
          />
          <span>Mostrar CNES no cabeçalho</span>
        </label>
        <label className="inline-flex items-center gap-2 cursor-pointer min-h-[44px]">
          <input
            type="checkbox"
            checked={Boolean(draft.isDefault)}
            onChange={(e) => setDraft({ ...draft, isDefault: e.target.checked })}
          />
          <span>Definir como local padrão ao abrir</span>
        </label>
        <label className="inline-flex items-center gap-2 min-h-[44px]">
          <span className="font-medium text-[var(--ink-primary)]">Modelos do local:</span>
          <select
            aria-label="Modo de escopo de modelos do local"
            value={draft.scopeMode === "isolated" ? "isolated" : "shared"}
            onChange={(e) =>
              setDraft({
                ...draft,
                scopeMode: e.target.value === "isolated" ? "isolated" : "shared",
              })
            }
            className="min-h-[44px] px-2.5 py-1 rounded-lg border border-[var(--border-control)] bg-[var(--surface-card)] text-xs text-[var(--ink-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
          >
            <option value="shared">Compartilhar com globais (padrão)</option>
            <option value="isolated">Isolar novos modelos nesta clínica</option>
          </select>
        </label>
      </div>

      {/* Timbres (Principal e Secundário) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3.5 rounded-xl bg-[var(--surface-card-lit)] border border-[var(--hairline)]">
        {/* Logo Principal */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--ink-primary)] flex items-center gap-1.5">
              <Icon name="image" size={16} />
              <span>Logotipo principal</span>
            </span>
            {draft.logoDataUrl && (
              <button
                type="button"
                onClick={() => setDraft({ ...draft, logoDataUrl: "" })}
                className="touch-target chip-neutral min-h-[44px] px-3 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
              >
                Remover
              </button>
            )}
          </div>

          <div className="h-16 rounded-xl bg-white border border-[var(--hairline)] flex items-center justify-center p-2">
            {draft.logoDataUrl ? (
              <img
                src={draft.logoDataUrl}
                alt="Timbre principal"
                className="max-h-full max-w-full object-contain"
              />
            ) : (
              <span className="text-[11px] text-slate-600">Sem logotipo principal</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <label className="btn-tactile-secondary touch-target min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--accent-focus)]">
              <Icon name="upload" size={15} />
              <span>Enviar imagem</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.currentTarget.value = "";
                  void handleUploadLogo("primary", file);
                }}
              />
            </label>
            <button
              type="button"
              onClick={() => setIsLogoGeneratorOpen(true)}
              className="btn-tactile-secondary touch-target min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Icon name="auto_awesome" size={15} />
              <span>Galeria / Gerador</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-semibold text-[var(--ink-muted)] mr-1">Posição:</span>
            {(["left", "center", "right"] as const).map((align) => (
              <button
                key={align}
                type="button"
                aria-pressed={draft.logoAlignment === align}
                onClick={() => setDraft({ ...draft, logoAlignment: align })}
                className={`touch-target min-h-[44px] px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                  draft.logoAlignment === align
                    ? "nav-segmented-pill-active font-bold"
                    : "chip-neutral"
                }`}
              >
                {align === "left" ? "Esquerda" : align === "center" ? "Centro" : "Direita"}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {Object.values(PRESET_LOGOS).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setDraft({ ...draft, logoDataUrl: preset.publicUrl })}
                className="chip-neutral min-h-[44px] px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer"
                title={`Aplicar ${preset.name} no logotipo principal`}
              >
                {preset.name.split("—")[0].trim()}
              </button>
            ))}
          </div>
        </div>

        {/* Logo Secundário */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--ink-primary)] flex items-center gap-1.5">
              <Icon name="layers" size={16} />
              <span>Logotipo secundário (direita)</span>
            </span>
            <button
              type="button"
              onClick={() => setDraft({ ...draft, secondaryLogoDataUrl: null })}
              className="chip-neutral touch-target min-h-[44px] px-3 rounded-lg text-[11px] font-semibold cursor-pointer"
            >
              Ocultar
            </button>
          </div>

          <div className="h-16 rounded-xl bg-white border border-[var(--hairline)] flex items-center justify-center p-2">
            {draft.secondaryLogoDataUrl ? (
              <img
                src={draft.secondaryLogoDataUrl}
                alt="Timbre secundário"
                className="max-h-full max-w-full object-contain"
              />
            ) : (
              <span className="text-[11px] text-slate-600">Oculto neste local</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDraft({ ...draft, secondaryLogoDataUrl: LOGO_DO_SUS })}
              className="btn-tactile-secondary touch-target min-h-[44px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Usar logo SUS
            </button>
            <label className="btn-tactile-secondary touch-target min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--accent-focus)]">
              <Icon name="upload" size={15} />
              <span>Enviar</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.currentTarget.value = "";
                  void handleUploadLogo("secondary", file);
                }}
              />
            </label>
          </div>
        </div>
      </div>

      {/* Rodapé de ações do local */}
      <div className="pt-3 border-t border-[var(--hairline)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {!isCreatingNew && onDeleteContext && confirmingDeleteId === draft.id ? (
            <>
              <button
                type="button"
                onClick={handleDelete}
                className="btn-tactile-danger touch-target min-h-[44px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Icon name="delete" size={16} />
                <span>Confirmar exclusão</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmingDeleteId(null)}
                className="btn-tactile-secondary touch-target min-h-[44px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
            </>
          ) : (
            !isCreatingNew &&
            onDeleteContext && (
              <button
                type="button"
                onClick={() => setConfirmingDeleteId(draft.id)}
                disabled={contexts.length <= 1}
                title={
                  contexts.length <= 1
                    ? "Mantenha pelo menos 1 local cadastrado"
                    : "Excluir este local"
                }
                className="chip-neutral touch-target min-h-[44px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Icon name="delete" size={16} />
                <span>Excluir local</span>
              </button>
            )
          )}
          {!isCreatingNew && onSwitchContext && (
            <button
              type="button"
              onClick={() => {
                onSwitchContext(draft.id);
              }}
              className="btn-tactile-secondary touch-target min-h-[44px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Ativar agora
            </button>
          )}
        </div>

        <button
          type="submit"
          disabled={isSaving}
          className="btn-tactile-primary touch-target min-h-[44px] px-5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Icon name="check" size={16} />
          <span>{isCreatingNew ? "Criar local" : "Salvar local"}</span>
        </button>
      </div>

      {isLogoGeneratorOpen && (
        <Suspense fallback={null}>
          <LogoGeneratorModal
            isOpen={isLogoGeneratorOpen}
            onClose={() => setIsLogoGeneratorOpen(false)}
            activeContext={draft}
            doctor={doctor}
            onApplyLogo={(dataUrl) => {
              setDraft((prev) => (prev ? { ...prev, logoDataUrl: dataUrl } : prev));
            }}
          />
        </Suspense>
      )}
    </form>
  );
};
