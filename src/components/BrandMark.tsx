import type React from "react";
import { useId } from "react";

interface BrandMarkProps {
  className?: string;
}

/**
 * Proprietary Swiss Clinical Monogram: satin top-lit Mineral Slate Navy plate
 * with a clean, unbroken precision clinical cross.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({ className = "w-8 h-8" }) => {
  const uid = useId().replace(/:/g, "");
  const plateId = `pcm-plate-${uid}`;
  const rimId = `pcm-rim-${uid}`;
  const crossId = `pcm-cross-${uid}`;

  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient
          id={plateId}
          x1="18"
          y1="1.5"
          x2="18"
          y2="34.5"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#2E3138" />
          <stop offset="52%" stopColor="#202329" />
          <stop offset="100%" stopColor="#15171C" />
        </linearGradient>
        <linearGradient
          id={rimId}
          x1="18"
          y1="1.5"
          x2="18"
          y2="34.5"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="rgba(255, 255, 255, 0.30)" />
          <stop offset="100%" stopColor="rgba(255, 255, 255, 0.08)" />
        </linearGradient>
        <linearGradient
          id={crossId}
          x1="18"
          y1="8.5"
          x2="18"
          y2="27.5"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E4ECF4" />
        </linearGradient>
      </defs>
      <rect x="1.5" y="1.5" width="33" height="33" rx="9.5" fill={`url(#${plateId})`} />
      <rect
        x="1.5"
        y="1.5"
        width="33"
        height="33"
        rx="9.5"
        stroke={`url(#${rimId})`}
        strokeWidth="1.25"
      />
      <path
        d="M15.25 10.5A2 2 0 0 1 17.25 8.5H18.75A2 2 0 0 1 20.75 10.5V15.25H25.5A2 2 0 0 1 27.5 17.25V18.75A2 2 0 0 1 25.5 20.75H20.75V25.5A2 2 0 0 1 18.75 27.5H17.25A2 2 0 0 1 15.25 25.5V20.75H10.5A2 2 0 0 1 8.5 18.75V17.25A2 2 0 0 1 10.5 15.25H15.25Z"
        fill={`url(#${crossId})`}
      />
    </svg>
  );
};
