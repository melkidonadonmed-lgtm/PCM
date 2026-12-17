import React, { Suspense, useEffect, useState } from "react";
import { useAiAssistantUi } from "../../contexts/AiAssistantUiContext";
import {
  useClinicalSessionActions,
  useClinicalSessionState,
} from "../../contexts/ClinicalSessionContext";
import { Icon } from "../Icon";

const ClinicalAiAssistantPanel = React.lazy(() => import("../ai/ClinicalAiAssistantPanel"));

export interface NuwaOverlayAndToastHostProps {
  kitToast: string | null;
  isKitToastUndoable?: boolean;
}

/**
 * Folha isolada que assina `useAiAssistantUi()` exclusivamente para o painel Nüwa
 * e o toast inferior, impedindo que toggles da assistente re-renderizem `App` ou `FolhaA4`.
 */
export const NuwaOverlayAndToastHost: React.FC<NuwaOverlayAndToastHostProps> = ({
  kitToast,
  isKitToastUndoable,
}) => {
  const { isAiOpen, closeAi } = useAiAssistantUi();
  const { canUndoAiAction } = useClinicalSessionState();
  const clinicalActions = useClinicalSessionActions();
  const [hasOpenedAi, setHasOpenedAi] = useState(isAiOpen);

  useEffect(() => {
    if (isAiOpen) {
      setHasOpenedAi(true);
    }
  }, [isAiOpen]);

  return (
    <>
      {hasOpenedAi && (
        <Suspense fallback={null}>
          <ClinicalAiAssistantPanel
            isOpen={isAiOpen}
            onClose={(opts) => closeAi(opts ?? { restoreFocus: true })}
          />
        </Suspense>
      )}

      {kitToast && (
        <div
          role="status"
          aria-live="polite"
          data-ai-open={isAiOpen ? "true" : "false"}
          className="ai-toast no-print flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[var(--sidebar-surface-elevated)] text-[var(--sidebar-text-primary)] text-xs font-semibold shadow-tactile-lg border border-[var(--surface-panel-border)]"
        >
          <span className="w-2 h-2 rounded-full bg-[var(--status-dot-clinical)] shrink-0" />
          <span>{kitToast}</span>
          {canUndoAiAction && (isKitToastUndoable ?? true) && (
            <button
              type="button"
              onClick={clinicalActions.undoLastAiAction}
              aria-label="Desfazer última alteração do assistente"
              className="touch-target ml-1 inline-flex items-center gap-1 min-h-[44px] px-3 rounded-lg border border-white/25 bg-white/15 text-white hover:bg-white/25 text-xs font-semibold cursor-pointer shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-white/85"
            >
              <Icon name="undo" size={15} />
              <span>Desfazer</span>
            </button>
          )}
        </div>
      )}
    </>
  );
};
