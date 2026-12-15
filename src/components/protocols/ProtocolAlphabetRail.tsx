import type React from "react";
import { useCallback, useRef, useState } from "react";

export interface ProtocolAlphabetRailProps {
  letters: readonly string[];
  activeLetter: string | null;
  onJumpToLetter: (letter: string) => void;
}

/**
 * Índice alfabético vertical A–Z fixo na lateral direita junto à barra de rolagem.
 * Permite salto por clique ou arraste contínuo (scrub) sem ocultar o restante da lista
 * e destaca a letra visível atual via scroll-spy.
 */
export const ProtocolAlphabetRail: React.FC<ProtocolAlphabetRailProps> = ({
  letters,
  activeLetter,
  onJumpToLetter,
}) => {
  const [scrubLetter, setScrubLetter] = useState<string | null>(null);
  const isPointerDownRef = useRef(false);
  const lastJumpedRef = useRef<string | null>(null);

  const jumpIfChanged = useCallback(
    (letter: string | null) => {
      if (!letter || letter === lastJumpedRef.current) return;
      lastJumpedRef.current = letter;
      setScrubLetter(letter);
      onJumpToLetter(letter);
    },
    [onJumpToLetter],
  );

  const resolveLetterAtPoint = useCallback((clientX: number, clientY: number): string | null => {
    if (typeof document === "undefined" || typeof document.elementFromPoint !== "function") {
      return null;
    }
    const el = document.elementFromPoint(clientX, clientY);
    const target = el?.closest<HTMLElement>("[data-rail-letter]");
    return target?.dataset.railLetter ?? null;
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const letter = resolveLetterAtPoint(e.clientX, e.clientY);
    if (!letter) return;
    isPointerDownRef.current = true;
    lastJumpedRef.current = null;
    if (typeof e.currentTarget.setPointerCapture === "function") {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Fallback silencioso quando pointer capture não é aplicável
      }
    }
    jumpIfChanged(letter);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPointerDownRef.current) return;
    const letter = resolveLetterAtPoint(e.clientX, e.clientY);
    jumpIfChanged(letter);
  };

  const endScrub = () => {
    isPointerDownRef.current = false;
    lastJumpedRef.current = null;
    setScrubLetter(null);
  };

  if (letters.length <= 1) return null;

  return (
    <nav
      aria-label="Índice alfabético A a Z"
      className="sticky top-20 self-start shrink-0 z-10 select-none"
    >
      <div className="relative flex items-center">
        {scrubLetter && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-full mr-2.5 w-10 h-10 rounded-full bg-[var(--primary)] text-[var(--text-inverse)] shadow-[var(--elevation-medium)] flex items-center justify-center text-sm font-bold clinical-tabular-nums"
          >
            {scrubLetter}
          </div>
        )}

        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endScrub}
          onPointerCancel={endScrub}
          className="satin-soft touch-none flex flex-col items-center gap-0.5 py-1.5 px-1 rounded-full max-h-[calc(100dvh-11rem)] overflow-y-auto scrollbar-none"
        >
          {letters.map((letter) => {
            const isActive = (scrubLetter ?? activeLetter) === letter;
            return (
              <button
                key={letter}
                type="button"
                data-rail-letter={letter}
                aria-current={isActive ? "location" : undefined}
                aria-label={`Ir para patologias iniciadas com a letra ${letter}`}
                onClick={() => onJumpToLetter(letter)}
                className={`w-6 h-6 sm:w-7 sm:h-6 rounded-full text-[11px] font-bold leading-none inline-flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] clinical-tabular-nums ${
                  isActive
                    ? "bg-[var(--primary)] text-[var(--text-inverse)] shadow-[var(--elev-tactile-sm)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-hover)]"
                }`}
              >
                {letter}
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
};
