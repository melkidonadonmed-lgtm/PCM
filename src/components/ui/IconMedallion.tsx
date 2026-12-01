import type React from "react";
import { Icon, type IconName } from "../Icon";

export type IconMedallionTone = "clinical" | "primary" | "info" | "warning" | "danger" | "neutral";

export interface IconMedallionProps {
  icon: IconName;
  tone?: IconMedallionTone;
  size?: number;
  filled?: boolean;
  className?: string;
}

export const IconMedallion: React.FC<IconMedallionProps> = ({
  icon,
  tone = "neutral",
  size = 18,
  filled = false,
  className = "",
}) => {
  return (
    <span
      aria-hidden="true"
      className={`icon-medallion icon-medallion--${tone} ${className}`.trim()}
    >
      <Icon name={icon} size={size} filled={filled} />
    </span>
  );
};
