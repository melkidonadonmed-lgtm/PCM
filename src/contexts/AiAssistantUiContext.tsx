import type React from "react";
import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";

export interface AiAssistantUiContextValue {
  isAiOpen: boolean;
  openAi: (opts?: { focusPanel?: boolean }) => void;
  closeAi: (opts?: { restoreFocus?: boolean }) => void;
  toggleAi: () => void;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  focusPanelOnOpenRef: React.MutableRefObject<boolean>;
}

const NOOP_UI_VALUE: AiAssistantUiContextValue = {
  isAiOpen: false,
  openAi: () => {},
  closeAi: () => {},
  toggleAi: () => {},
  triggerRef: { current: null },
  focusPanelOnOpenRef: { current: false },
};

const AiAssistantUiContext = createContext<AiAssistantUiContextValue>(NOOP_UI_VALUE);

/**
 * Isola o estado UI aberto/fechado da assistente Nüwa fora de App.tsx e ClinicalSessionContext,
 * impedindo re-renderizações na FolhaA4 ao alternar o painel.
 */
export const AiAssistantUiProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isAiOpen, setIsAiOpen] = useState(false);
  const isAiOpenRef = useRef(isAiOpen);
  isAiOpenRef.current = isAiOpen;
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const focusPanelOnOpenRef = useRef(false);

  const openAi = useCallback((opts?: { focusPanel?: boolean }) => {
    focusPanelOnOpenRef.current = opts?.focusPanel ?? true;
    setIsAiOpen(true);
  }, []);

  const closeAi = useCallback((opts?: { restoreFocus?: boolean }) => {
    setIsAiOpen(false);
    if (
      opts?.restoreFocus !== false &&
      typeof document !== "undefined" &&
      typeof window !== "undefined" &&
      !document.querySelector('[role="dialog"][aria-modal="true"]')
    ) {
      window.requestAnimationFrame(() => {
        triggerRef.current?.focus();
      });
    }
  }, []);

  const toggleAi = useCallback(() => {
    if (isAiOpenRef.current) {
      closeAi({ restoreFocus: true });
      return;
    }
    openAi({ focusPanel: true });
  }, [openAi, closeAi]);

  const value = useMemo<AiAssistantUiContextValue>(
    () => ({
      isAiOpen,
      openAi,
      closeAi,
      toggleAi,
      triggerRef,
      focusPanelOnOpenRef,
    }),
    [isAiOpen, openAi, closeAi, toggleAi],
  );

  return <AiAssistantUiContext.Provider value={value}>{children}</AiAssistantUiContext.Provider>;
};

export function useAiAssistantUi(): AiAssistantUiContextValue {
  return useContext(AiAssistantUiContext);
}
