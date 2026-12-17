import type React from "react";

export type BadgeTone = "neutral" | "info" | "clinical" | "warning" | "danger" | "navy";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  tabular?: boolean;
  /** Emite role="alert" somente quando o selo comunica alerta dinâmico em tempo real (opt-in) */
  liveAlert?: boolean;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-[var(--surface-chip-muted)] text-[var(--ink-secondary)] border-[var(--hairline)]",
  info: "bg-[var(--surface-info-subtle)] text-[var(--ink-accent)] border-[var(--border-info-subtle)]",
  clinical:
    "bg-[var(--surface-clinical-subtle)] text-[var(--ink-clinical)] border-[var(--border-clinical-subtle)]",
  warning:
    "bg-[var(--accent-amber-subtle)] text-[var(--ink-warning)] border-[var(--accent-amber-border)]",
  danger:
    "bg-[var(--accent-rose-subtle)] text-[var(--status-danger)] border-[var(--accent-rose-border)]",
  navy: "bg-[var(--sidebar-surface-bg)] text-[var(--sidebar-text-primary)] border-[var(--surface-panel-border)]",
};

const TONE_DOT_CLASSES: Partial<Record<BadgeTone, string>> = {
  info: "bg-[var(--status-dot-info)]",
  clinical: "bg-[var(--status-dot-clinical)]",
  warning: "bg-[var(--icon-warning)]",
  danger: "bg-[var(--icon-danger)]",
};

export const Badge: React.FC<BadgeProps> = ({
  tone = "neutral",
  tabular = true,
  liveAlert = false,
  className = "",
  children,
  ...rest
}) => {
  const hasResponsiveDisplay = /\bhidden\b/.test(className);
  const dotClass = TONE_DOT_CLASSES[tone];
  return (
    <span
      data-state="idle"
      aria-busy={false}
      role={liveAlert ? "alert" : undefined}
      className={`${hasResponsiveDisplay ? "" : "inline-flex "}items-center gap-1.5 px-2 py-0.5 rounded-[6px] text-[11px] font-semibold tracking-tight border shadow-[inset_0_1px_0_oklch(1_0_0/0.45)] dark:shadow-[inset_0_1px_0_oklch(1_0_0/0.08)] shrink-0 select-none ${
        TONE_CLASSES[tone]
      } ${tabular ? "tabular-nums clinical-tabular-nums" : ""} ${className}`.trim()}
      {...rest}
    >
      {dotClass && (
        <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} />
      )}
      {children}
    </span>
  );
};
