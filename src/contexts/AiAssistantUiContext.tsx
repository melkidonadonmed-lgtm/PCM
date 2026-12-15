import type React from "react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

export type AiAssistantLayoutMode = "drawer" | "docked";

export const NUWA_DEFAULT_WIDTH_CSS = "clamp(440px, 34vw, 500px)";
export const NUWA_EXPANDED_WIDTH_CSS = "clamp(580px, 46vw, 720px)";

export interface AiAssistantUiContextValue {
  isAiOpen: boolean;
  layoutMode: AiAssistantLayoutMode;
  setLayoutMode: React.Dispatch<React.SetStateAction<AiAssistantLayoutMode>>;
  isExpandedWidth: boolean;
  toggleExpandedWidth: () => void;
  openAi: (opts?: { focusPanel?: boolean }) => void;
  closeAi: (opts?: { restoreFocus?: boolean }) => void;
  toggleAi: () => void;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  focusPanelOnOpenRef: React.MutableRefObject<boolean>;
}

const NOOP_UI_VALUE: AiAssistantUiContextValue = {
  isAiOpen: false,
  layoutMode: "drawer",
  setLayoutMode: () => {},
  isExpandedWidth: false,
  toggleExpandedWidth: () => {},
  openAi: () => {},
  closeAi: () => {},
  toggleAi: () => {},
  triggerRef: { current: null },
  focusPanelOnOpenRef: { current: false },
};

const AiAssistantUiContext = createContext<AiAssistantUiContextValue>(NOOP_UI_VALUE);

export interface AiAssistantUiProviderProps {
  children: React.ReactNode;
  initialIsOpen?: boolean;
  initialLayoutMode?: AiAssistantLayoutMode;
}

/**
 * Isola o estado UI aberto/fechado e modo drawer/docked da assistente Nüwa fora de App.tsx
 * e ClinicalSessionContext, impedindo re-renderizações na FolhaA4 ao alternar o painel.
 */
export const AiAssistantUiProvider: React.FC<AiAssistantUiProviderProps> = ({
  children,
  initialIsOpen = false,
  initialLayoutMode = "drawer",
}) => {
  const [isAiOpen, setIsAiOpen] = useState(initialIsOpen);
  const [layoutMode, setLayoutMode] = useState<AiAssistantLayoutMode>(initialLayoutMode);
  const [isExpandedWidth, setIsExpandedWidth] = useState(false);
  const isAiOpenRef = useRef(isAiOpen);
  isAiOpenRef.current = isAiOpen;
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const focusPanelOnOpenRef = useRef(false);

  const toggleExpandedWidth = useCallback(() => {
    setIsExpandedWidth((prev) => !prev);
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.style.setProperty(
      "--nuwa-panel-width",
      isExpandedWidth ? NUWA_EXPANDED_WIDTH_CSS : NUWA_DEFAULT_WIDTH_CSS,
    );
  }, [isExpandedWidth]);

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
      layoutMode,
      setLayoutMode,
      isExpandedWidth,
      toggleExpandedWidth,
      openAi,
      closeAi,
      toggleAi,
      triggerRef,
      focusPanelOnOpenRef,
    }),
    [isAiOpen, layoutMode, isExpandedWidth, toggleExpandedWidth, openAi, closeAi, toggleAi],
  );

  return <AiAssistantUiContext.Provider value={value}>{children}</AiAssistantUiContext.Provider>;
};

export function useAiAssistantUi(): AiAssistantUiContextValue {
  return useContext(AiAssistantUiContext);
}

export interface NuwaDockedWorkspaceContainerProps {
  className?: string;
  dockedClassName?: string;
  children: React.ReactNode;
}

/**
 * Wrapper isolado do workspace principal para aplicar reflow lateral apenas quando
 * a assistente Nüwa está aberta no modo acoplado (`docked`), evitando re-renders em App/FolhaA4.
 */
export const NuwaDockedWorkspaceContainer: React.FC<NuwaDockedWorkspaceContainerProps> = ({
  className = "",
  dockedClassName = "xl:pr-[calc(var(--nuwa-panel-width,480px)+16px)]",
  children,
}) => {
  const { isAiOpen, layoutMode } = useAiAssistantUi();
  const isDockedOpen = isAiOpen && layoutMode === "docked";

  return (
    <div
      data-nuwa-docked={isDockedOpen ? "true" : "false"}
      className={`${className}${isDockedOpen ? ` ${dockedClassName}` : ""}`.trim()}
    >
      {children}
    </div>
  );
};
