import { type Editor, EditorContent } from "@tiptap/react";
import type React from "react";
import type { DocumentHeaderConfig, DocumentViaLayout, Patient } from "../../types";
import type { RegimeReceita } from "../../utils/isSpecialControlOrAntibiotic";
import { Eye, EyeOff, Icon, RotateCcw } from "../Icon";

export interface EditorMobileWritingCanvasProps {
  editor: Editor | null;
  viaLayout: DocumentViaLayout;
  headerConfig: DocumentHeaderConfig;
  patient: Patient;
  regimeDuasVias: RegimeReceita;
  handleHeaderFieldChange: <K extends keyof DocumentHeaderConfig>(
    field: K,
    value: DocumentHeaderConfig[K],
  ) => void;
  handleResetHeaderFromProfile: () => void;
  onSwitchToPreview: () => void;
}

const REGIME_DESCRICAO: Record<RegimeReceita, string> = {
  simples: "Receituário em 2 vias (1ª e 2ª vias sincronizadas)",
  antimicrobiano: "Antimicrobiano (RDC 471/2021): 2 vias obrigatórias",
  controle_especial: "Controle Especial (Portaria 344/98): 2 vias obrigatórias",
};

/**
 * Superfície dedicada de escrita mobile (< 768 px) com tipografia de 16 px.
 * Mantém uma única instância de `<EditorContent />` enquanto a folha física A4
 * permanece sincronizada em espelho para impressão e exportação em PDF.
 */
export const EditorMobileWritingCanvas: React.FC<EditorMobileWritingCanvasProps> = ({
  editor,
  viaLayout,
  headerConfig,
  patient,
  regimeDuasVias,
  handleHeaderFieldChange,
  handleResetHeaderFromProfile,
  onSwitchToPreview,
}) => {
  const resumoCabecalho = [
    headerConfig.clinicName?.trim() || "Cabeçalho padrão",
    headerConfig.badgeText?.trim(),
  ]
    .filter(Boolean)
    .join(" · ");

  const pacienteResumo = patient?.name?.trim()
    ? `${patient.name.trim()}${patient.weightKg > 0 ? ` (${String(patient.weightKg).replace(".", ",")} kg)` : ""}`
    : headerConfig.patientCustomText?.trim() || "Sem paciente selecionado";

  return (
    <div className="no-print flex flex-col gap-3 min-w-0">
      <details className="editor-mobile-header-details rounded-2xl border border-[var(--hairline)] bg-[var(--surface-card)] shadow-[var(--elevation-low)]">
        <summary className="min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-2.5 cursor-pointer select-none focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none rounded-2xl">
          <span className="flex items-center gap-2 shrink-0">
            <Icon
              name="chevron_right"
              size={18}
              className="editor-mobile-header-chevron text-[var(--ink-muted)] shrink-0"
            />
            <span className="text-[13px] font-semibold text-[var(--ink-primary)] whitespace-nowrap">
              Cabeçalho e timbre
            </span>
          </span>
          <span className="text-[13px] text-[var(--ink-muted)] truncate flex-1 text-right min-w-0">
            {resumoCabecalho}
          </span>
        </summary>

        <div className="px-3.5 pb-3.5 pt-2 border-t border-[var(--hairline)] space-y-3">
          {viaLayout === "1-via" ? (
            <>
              <div className="space-y-2.5">
                <div>
                  <label
                    htmlFor="mobile-header-clinic-name"
                    className="block text-[13px] font-medium text-[var(--ink-secondary)] mb-1"
                  >
                    Local de atendimento
                  </label>
                  <input
                    id="mobile-header-clinic-name"
                    type="text"
                    value={headerConfig.clinicName || ""}
                    onChange={(e) => handleHeaderFieldChange("clinicName", e.target.value)}
                    placeholder="Nome da unidade ou consultório"
                    className="w-full min-h-[44px] px-3 py-2 text-sm rounded-xl border border-[var(--border-control)] text-[var(--ink-primary)] outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="mobile-header-clinic-address"
                    className="block text-[13px] font-medium text-[var(--ink-secondary)] mb-1"
                  >
                    Endereço e contato
                  </label>
                  <input
                    id="mobile-header-clinic-address"
                    type="text"
                    value={headerConfig.clinicAddress || ""}
                    onChange={(e) => handleHeaderFieldChange("clinicAddress", e.target.value)}
                    placeholder="Endereço, telefone ou CNES"
                    className="w-full min-h-[44px] px-3 py-2 text-sm rounded-xl border border-[var(--border-control)] text-[var(--ink-primary)] outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor="mobile-header-badge-text"
                      className="block text-[13px] font-medium text-[var(--ink-secondary)] mb-1"
                    >
                      Tipo de documento
                    </label>
                    <input
                      id="mobile-header-badge-text"
                      type="text"
                      value={headerConfig.badgeText || ""}
                      onChange={(e) => handleHeaderFieldChange("badgeText", e.target.value)}
                      placeholder="RECEITUÁRIO"
                      className="w-full min-h-[44px] px-3 py-2 text-sm rounded-xl border border-[var(--border-control)] text-[var(--ink-primary)] outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="mobile-header-date-text"
                      className="block text-[13px] font-medium text-[var(--ink-secondary)] mb-1"
                    >
                      Data de emissão
                    </label>
                    <input
                      id="mobile-header-date-text"
                      type="text"
                      value={headerConfig.dateText || ""}
                      onChange={(e) => handleHeaderFieldChange("dateText", e.target.value)}
                      placeholder="Data"
                      className="w-full min-h-[44px] px-3 py-2 text-sm rounded-xl border border-[var(--border-control)] text-[var(--ink-primary)] outline-none"
                    />
                  </div>
                </div>

                {!patient?.name && (
                  <div>
                    <label
                      htmlFor="mobile-header-patient-custom"
                      className="block text-[13px] font-medium text-[var(--ink-secondary)] mb-1"
                    >
                      Identificação do paciente
                    </label>
                    <input
                      id="mobile-header-patient-custom"
                      type="text"
                      value={headerConfig.patientCustomText || ""}
                      onChange={(e) => handleHeaderFieldChange("patientCustomText", e.target.value)}
                      placeholder="Nome e documento do paciente"
                      className="w-full min-h-[44px] px-3 py-2 text-sm rounded-xl border border-[var(--border-control)] text-[var(--ink-primary)] outline-none"
                    />
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleResetHeaderFromProfile}
                  className="btn-tactile-secondary min-h-[44px] px-3 text-[13px] font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                  <span>Puxar do perfil</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleHeaderFieldChange("showHeader", !headerConfig.showHeader)}
                  className="btn-tactile-secondary min-h-[44px] px-3 text-[13px] font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  {headerConfig.showHeader ? (
                    <EyeOff className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                  ) : (
                    <Eye className="w-3.5 h-3.5 text-[var(--ink-clinical)]" />
                  )}
                  <span>{headerConfig.showHeader ? "Ocultar cabeçalho" : "Mostrar cabeçalho"}</span>
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-1.5 text-[13px] text-[var(--ink-secondary)]">
              <p className="font-semibold text-[var(--ink-primary)]">
                {REGIME_DESCRICAO[regimeDuasVias]}
              </p>
              <p>
                <strong className="text-[var(--ink-primary)]">Unidade:</strong>{" "}
                {headerConfig.clinicName?.trim() || "Não informada"}
              </p>
              <p>
                <strong className="text-[var(--ink-primary)]">Paciente:</strong> {pacienteResumo}
              </p>
              <p className="text-xs text-[var(--ink-muted)]">
                Os quadros de emitente, paciente e comprador/fornecedor seguem automaticamente o
                modelo legal de 2 vias na folha A4.
              </p>
            </div>
          )}
        </div>
      </details>

      <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface-card)] shadow-[var(--elevation-low)] overflow-hidden">
        <div className="mobile-writing-canvas p-4 min-h-[280px] text-base leading-relaxed text-[var(--ink-primary)]">
          <EditorContent editor={editor} />
        </div>

        {viaLayout === "2-vias" && (
          <div className="border-t border-[var(--hairline)] px-4 py-2 bg-[var(--surface-card-lit)] flex items-center justify-between gap-2 text-[13px] text-[var(--ink-secondary)]">
            <span className="min-w-0">2ª via atualizada automaticamente na folha A4.</span>
            <button
              type="button"
              onClick={onSwitchToPreview}
              className="touch-target min-h-[44px] px-2.5 text-[13px] font-semibold text-[var(--ink-clinical)] hover:underline cursor-pointer shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none rounded-lg"
            >
              Ver folha A4
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
