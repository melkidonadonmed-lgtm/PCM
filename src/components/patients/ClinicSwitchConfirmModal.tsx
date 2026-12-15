import type React from "react";
import { useRef } from "react";
import { useOptionalPatientsWorkspace } from "../../contexts/PatientsWorkspaceContext";
import { useModalAccessibility } from "../../hooks/useModalAccessibility";
import { Icon } from "../Icon";

export const ClinicSwitchConfirmModal: React.FC = () => {
  const patientsWs = useOptionalPatientsWorkspace();
  const dialogRef = useRef<HTMLDivElement>(null);
  const prompt = patientsWs?.pendingClinicSwitchPrompt ?? null;

  useModalAccessibility({
    isOpen: Boolean(prompt),
    onClose: () => {
      void patientsWs?.resolveClinicSwitchPrompt("cancel");
    },
    containerRef: dialogRef,
  });

  if (!patientsWs || !prompt) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="clinic-switch-prompt-title"
      className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-[var(--modal-scrim-bg)] animate-backdrop-fade no-print"
    >
      <div
        ref={dialogRef}
        className="tactile-modal modal-content rounded-2xl max-w-md w-full p-4 sm:p-5 space-y-3 modal-surface-spring"
      >
        <div className="flex items-start justify-between gap-2 pb-2 border-b border-[var(--hairline)]">
          <div className="flex items-center gap-2">
            <Icon name="domain" size={18} className="text-[var(--ink-clinical)]" />
            <h3
              id="clinic-switch-prompt-title"
              className="text-sm font-semibold text-[var(--ink-primary)]"
            >
              Trocar para {prompt.targetClinicName}?
            </h3>
          </div>
          <button
            type="button"
            onClick={() => void patientsWs.resolveClinicSwitchPrompt("cancel")}
            aria-label="Cancelar troca de clínica"
            className="btn-tactile-icon touch-target"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
          Há um paciente ou prescrição em edição na clínica atual. Como deseja prosseguir para
          evitar misturar atendimentos entre locais diferentes?
        </p>

        <div className="flex flex-col gap-2 pt-1">
          <button
            type="button"
            onClick={() => void patientsWs.resolveClinicSwitchPrompt("clean_slot")}
            className="btn-tactile-primary min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold text-left flex items-center justify-between cursor-pointer"
          >
            <span>Guardar atual e iniciar em branco na nova clínica</span>
            <Icon name="check_circle" size={16} />
          </button>
          <button
            type="button"
            onClick={() => void patientsWs.resolveClinicSwitchPrompt("migrate_draft")}
            className="btn-tactile-secondary min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold text-left flex items-center justify-between cursor-pointer"
          >
            <span>Levar prescrição/rascunho atual para a nova clínica</span>
            <Icon name="content_copy" size={15} />
          </button>
          <button
            type="button"
            onClick={() => void patientsWs.resolveClinicSwitchPrompt("cancel")}
            className="btn-tactile-secondary min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium cursor-pointer"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
};
