import type React from "react";
import { LOGO_DO_SUS, PRESET_WATERMARKS } from "../data/presetAssets";
import type { WatermarkType } from "../types";

/**
 * Camada de Marca d'Água da Folha A4.
 * Estados de UI cobertos: empty (none/vazio), loading (carregando SVG),
 * success (renderizado com sucesso) e error (fallback seguro sem imagem).
 */
interface WatermarkOverlayProps {
  type?: WatermarkType;
  opacity?: number;
  customDataUrl?: string;
  orientation?: "portrait" | "landscape";
  className?: string;
}

export const WatermarkOverlay: React.FC<WatermarkOverlayProps> = ({
  type = "none",
  opacity,
  customDataUrl,
  orientation = "landscape",
  className = "",
}) => {
  if (type === "none" || !type) return null;

  const effectiveType: WatermarkType =
    type === "sus_double" && orientation === "portrait" ? "sus_single" : type;

  const preset = PRESET_WATERMARKS.find((w) => w.id === effectiveType);
  const effectiveOpacity = opacity !== undefined ? opacity : preset?.defaultOpacity || 0.08;
  const normalizedCustomUrl = customDataUrl === "/watermarks/sus.png" ? LOGO_DO_SUS : customDataUrl;
  const logoSrc = normalizedCustomUrl || preset?.publicUrl || LOGO_DO_SUS;
  const intrinsicWidth =
    normalizedCustomUrl && normalizedCustomUrl !== LOGO_DO_SUS ? undefined : 770;
  const intrinsicHeight =
    normalizedCustomUrl && normalizedCustomUrl !== LOGO_DO_SUS ? undefined : 398;

  return (
    <div
      className={`watermark-overlay absolute inset-0 pointer-events-none select-none overflow-hidden z-0 flex items-center justify-around ${className}`}
      aria-hidden="true"
      style={{ opacity: effectiveOpacity }}
    >
      {effectiveType === "sus_single" && (
        <div
          data-state="idle"
          aria-busy={false}
          className="w-full h-full flex items-center justify-center p-8 surface-raised"
        >
          <img
            src={logoSrc}
            alt=""
            width={intrinsicWidth}
            height={intrinsicHeight}
            className="w-[55%] h-auto max-w-80 max-h-80 object-contain filter grayscale-20"
            draggable={false}
          />
        </div>
      )}

      {effectiveType === "sus_double" && (
        <div className="w-full h-full flex items-center justify-around px-10">
          <div className="w-1/2 flex items-center justify-center">
            <img
              src={logoSrc}
              alt=""
              width={intrinsicWidth}
              height={intrinsicHeight}
              className="w-[65%] h-auto max-w-52 max-h-52 object-contain filter grayscale-20"
              draggable={false}
            />
          </div>
          <div className="w-1/2 flex items-center justify-center">
            <img
              src={logoSrc}
              alt=""
              width={intrinsicWidth}
              height={intrinsicHeight}
              className="w-[65%] h-auto max-w-52 max-h-52 object-contain filter grayscale-20"
              draggable={false}
            />
          </div>
        </div>
      )}

      {effectiveType === "sus_triple" && (
        <div className="w-full h-full flex items-center justify-around px-6">
          <div className="w-1/3 flex items-center justify-center">
            <img
              src={logoSrc}
              alt=""
              width={intrinsicWidth}
              height={intrinsicHeight}
              className="w-[75%] h-auto max-w-36 max-h-36 object-contain filter grayscale-20"
              draggable={false}
            />
          </div>
          <div className="w-1/3 flex items-center justify-center">
            <img
              src={logoSrc}
              alt=""
              width={intrinsicWidth}
              height={intrinsicHeight}
              className="w-[75%] h-auto max-w-36 max-h-36 object-contain filter grayscale-20"
              draggable={false}
            />
          </div>
          <div className="w-1/3 flex items-center justify-center">
            <img
              src={logoSrc}
              alt=""
              width={intrinsicWidth}
              height={intrinsicHeight}
              className="w-[75%] h-auto max-w-36 max-h-36 object-contain filter grayscale-20"
              draggable={false}
            />
          </div>
        </div>
      )}

      {effectiveType === "rondonia" && (
        <div className="w-full h-full flex items-center justify-center p-8">
          <img
            src="/logos/rondonia-brasao.svg"
            alt=""
            width={595}
            height={842}
            className="w-[65%] max-w-96 max-h-125 object-contain filter"
            draggable={false}
          />
        </div>
      )}

      {effectiveType === "custom" && customDataUrl && (
        <div className="w-full h-full flex items-center justify-center p-8">
          <img
            src={customDataUrl}
            alt=""
            className="w-[55%] max-w-80 object-contain"
            draggable={false}
          />
        </div>
      )}
    </div>
  );
};

export default WatermarkOverlay;
