import type React from "react";

export interface ToggleSwitchProps {
  id?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  size?: "sm" | "md";
  tone?: "clinical" | "primary" | "warning";
  ariaLabel?: string;
  srLabel?: string;
  statusText?: string;
  testId?: string;
  compactHitArea?: boolean;
  className?: string;
}

const TONE_ACTIVE_BG: Record<NonNullable<ToggleSwitchProps["tone"]>, string> = {
  clinical: "bg-[var(--switch-track-clinical)]",
  primary: "bg-[var(--switch-track-primary)]",
  warning: "bg-[var(--switch-track-warning)]",
};

/**
 * Canonical proportional `role="switch"` control (`ui-satin` + Modern Web Guidance).
 * Keeps an accessible 44px touch target while applying the focus outline strictly
 * around the compact pill track (never a giant 44x44 circle).
 */
export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  id,
  checked,
  onChange,
  disabled = false,
  size = "md",
  tone = "clinical",
  ariaLabel,
  srLabel,
  statusText,
  testId,
  compactHitArea = false,
  className = "",
}) => {
  const isSmall = size === "sm";
  const trackClasses = isSmall ? "h-[18px] w-8" : "h-5 w-9";
  const thumbClasses = isSmall
    ? checked
      ? "h-3.5 w-3.5 translate-x-[15px]"
      : "h-3.5 w-3.5 translate-x-[2px]"
    : checked
      ? "h-4 w-4 translate-x-[17px]"
      : "h-4 w-4 translate-x-[2px]";

  const hitClasses = compactHitArea
    ? "min-h-[32px] min-w-[36px] px-0.5"
    : statusText
      ? "touch-target min-h-[44px] px-1.5 gap-2"
      : "touch-target min-h-[44px] min-w-[44px]";

  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      data-testid={testId}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`group relative inline-flex shrink-0 items-center justify-center rounded-xl cursor-pointer select-none focus:outline-none disabled:opacity-45 disabled:cursor-not-allowed ${hitClasses} ${className}`}
    >
      {srLabel && <span className="sr-only">{srLabel}</span>}
      {statusText && (
        <span className="text-[11px] font-semibold text-[var(--ink-secondary)] whitespace-nowrap">
          {statusText}
        </span>
      )}
      <span
        aria-hidden="true"
        data-switch-track="true"
        className={`relative inline-flex shrink-0 items-center rounded-full transition-colors duration-150 motion-reduce:transition-none shadow-[inset_0_1px_2px_oklch(0.14_0.02_252_/_0.22)] group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-[var(--accent-focus)] ${trackClasses} ${
          checked ? TONE_ACTIVE_BG[tone] : "bg-[var(--border-control)]"
        }`}
      >
        <span
          className={`pointer-events-none inline-block rounded-full shadow-[0_1px_2px_oklch(0.14_0.02_252_/_0.30)] transition-transform duration-150 motion-reduce:transition-none ${
            checked ? "bg-white dark:bg-[var(--surface-canvas)]" : "bg-white"
          } ${thumbClasses}`}
        />
      </span>
    </button>
  );
};
