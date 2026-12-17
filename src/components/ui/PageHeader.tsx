import type React from "react";
import type { IconName } from "../Icon";
import { IconMedallion, type IconMedallionTone } from "./IconMedallion";

export interface PageHeaderProps {
  title: string;
  subtitle?: React.ReactNode;
  icon?: IconName;
  iconTone?: IconMedallionTone;
  headingLevel?: "h1" | "h2";
  badge?: React.ReactNode;
  leading?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

/**
 * Cabeçalho compacto unificado para páginas e módulos do PresCMed.
 * Mantém visibilidade em mobile e desktop, hierarquia consistente (`text-sm font-semibold`)
 * e slot único à direita para navegação segmentada ou CTA primário.
 */
export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  icon,
  iconTone = "clinical",
  headingLevel = "h1",
  badge,
  leading,
  actions,
  className = "",
}) => {
  const HeadingTag = headingLevel;

  return (
    <header
      className={`cq-card card-surface surface-card-minimal rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${className}`.trim()}
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        {leading}
        {icon && <IconMedallion icon={icon} tone={iconTone} />}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <HeadingTag className="text-sm font-semibold tracking-tight text-[var(--ink-primary)] truncate">
              {title}
            </HeadingTag>
            {badge}
          </div>
          {subtitle ? (
            <div className="text-xs text-[var(--ink-muted)] truncate mt-0.5">{subtitle}</div>
          ) : null}
        </div>
      </div>

      {actions ? (
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0 max-w-full">
          {actions}
        </div>
      ) : null}
    </header>
  );
};
