import type React from "react";
import { useAiAssistantUi } from "../../contexts/AiAssistantUiContext";

interface AiToastSlotProps {
  children: React.ReactNode;
  className?: string;
  role?: "status" | "alert";
  ariaLive?: "polite" | "assertive" | "off";
  ariaBusy?: boolean;
  dataState?: string;
}

/**
 * Folha terminal para emissores de Toast compatíveis com o painel Nüwa.
 * Consome `useAiAssistantUi()` internamente para evitar re-renders em bancadas e na `FolhaA4`.
 */
export const AiToastSlot: React.FC<AiToastSlotProps> = ({
  children,
  className = "",
  role,
  ariaLive,
  ariaBusy,
  dataState,
}) => {
  const { isAiOpen } = useAiAssistantUi();

  return (
    <div
      role={role}
      aria-live={ariaLive}
      aria-busy={ariaBusy}
      data-state={dataState}
      data-ai-open={isAiOpen ? "true" : "false"}
      className={`ai-toast no-print ${className}`.trim()}
    >
      {children}
    </div>
  );
};
