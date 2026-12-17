import type React from "react";
import { useRef } from "react";
import { Icon, type IconName } from "../Icon";

export interface SegmentedOption<T extends string> {
  id: T;
  label: string;
  icon?: IconName;
  badge?: string | number;
  title?: string;
  disabled?: boolean;
  tone?: "default" | "danger";
  buttonId?: string;
  ariaControls?: string;
}

export interface SegmentedControlProps<T extends string> {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  mode?: "tablist" | "toggle";
  className?: string;
  stretch?: boolean;
}

/**
 * Controle segmentado canônico (`.nav-segmented-tray` + `.nav-segmented-pill-active`).
 * Substitui botões `btn-tactile-primary` repetidos em abas/filtros e garante navegação
 * por teclado (ArrowLeft/ArrowRight/Home/End) e alvo tátil >= 44 px.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  mode = "toggle",
  className = "",
  stretch = false,
}: SegmentedControlProps<T>): React.ReactElement {
  const isTablist = mode === "tablist";
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    if (!isTablist) return;
    const enabledIndexes = options
      .map((opt, idx) => (opt.disabled ? -1 : idx))
      .filter((idx) => idx >= 0);
    if (enabledIndexes.length <= 1) return;

    const pos = enabledIndexes.indexOf(currentIndex);
    let nextIndex = -1;
    if (e.key === "ArrowRight") {
      nextIndex = enabledIndexes[(pos + 1) % enabledIndexes.length];
    } else if (e.key === "ArrowLeft") {
      nextIndex = enabledIndexes[(pos - 1 + enabledIndexes.length) % enabledIndexes.length];
    } else if (e.key === "Home") {
      nextIndex = enabledIndexes[0];
    } else if (e.key === "End") {
      nextIndex = enabledIndexes[enabledIndexes.length - 1];
    }
    if (nextIndex === -1) return;

    e.preventDefault();
    const target = options[nextIndex];
    onChange(target.id);
    if (buttonRefs.current[nextIndex]) {
      buttonRefs.current[nextIndex]?.focus();
    } else if (target.buttonId && typeof document !== "undefined") {
      document.getElementById(target.buttonId)?.focus();
    }
  };

  const renderOptionContent = (opt: SegmentedOption<T>, isActive: boolean) => (
    <>
      {opt.icon ? (
        <Icon
          name={opt.icon}
          size={15}
          filled={isActive}
          className={
            isActive
              ? opt.tone === "danger"
                ? "shrink-0"
                : "text-[var(--icon-clinical)] shrink-0"
              : "text-[var(--icon-muted)] shrink-0"
          }
        />
      ) : null}
      <span>{opt.label}</span>
      {opt.badge !== undefined && opt.badge !== "" ? (
        <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-[6px] bg-[var(--surface-chip-muted)] text-[var(--ink-primary)] border border-[var(--hairline)] clinical-tabular-nums">
          {opt.badge}
        </span>
      ) : null}
    </>
  );

  const getOptionClassName = (opt: SegmentedOption<T>, isActive: boolean) => {
    const activeClass =
      opt.tone === "danger" ? "pill-tactile-danger" : "nav-segmented-pill-active font-bold";
    return `touch-target min-h-[44px] px-3 rounded-[10px] text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none clinical-tabular-nums ${
      stretch ? "flex-1" : ""
    } ${
      isActive
        ? activeClass
        : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-hover)] font-semibold"
    }`;
  };

  if (isTablist) {
    return (
      <div
        role="tablist"
        aria-label={ariaLabel}
        className={`flex items-center gap-1 p-1 rounded-xl nav-segmented-tray overflow-x-auto scrollbar-none max-w-full ${className}`.trim()}
      >
        {options.map((opt, idx) => {
          const isActive = value === opt.id;
          return (
            <button
              key={opt.id}
              ref={(el) => {
                buttonRefs.current[idx] = el;
              }}
              id={opt.buttonId}
              type="button"
              disabled={opt.disabled}
              role="tab"
              aria-selected={isActive}
              aria-controls={opt.ariaControls}
              tabIndex={isActive ? 0 : -1}
              title={opt.title}
              onClick={() => onChange(opt.id)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={getOptionClassName(opt, isActive)}
            >
              {renderOptionContent(opt, isActive)}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <fieldset
      aria-label={ariaLabel}
      className={`border-0 m-0 flex items-center gap-1 p-1 rounded-xl nav-segmented-tray overflow-x-auto scrollbar-none max-w-full ${className}`.trim()}
    >
      {options.map((opt) => {
        const isActive = value === opt.id;
        return (
          <button
            key={opt.id}
            id={opt.buttonId}
            type="button"
            disabled={opt.disabled}
            aria-pressed={isActive}
            title={opt.title}
            onClick={() => onChange(opt.id)}
            className={getOptionClassName(opt, isActive)}
          >
            {renderOptionContent(opt, isActive)}
          </button>
        );
      })}
    </fieldset>
  );
}
