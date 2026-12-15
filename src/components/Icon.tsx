import type React from "react";
import { ICON_ALIASES } from "./iconAliases";

export { ICON_ALIASES };

/**
 * Subset Canônico de Glifos (Material Symbols Outlined WOFF2) utilizado no PresCMed.
 * Mantido em ordem alfabética estrita (requisito da especificação `icon_names` do Google Fonts
 * e de pipelines de subsetting `pyftsubset --layout-features=liga`).
 * Referência: https://github.com/google/material-design-icons
 */
export const CANONICAL_MATERIAL_SYMBOLS_SUBSET = [
  "add",
  "add_chart",
  "add_circle",
  "alarm",
  "analytics",
  "approval",
  "apps",
  "arrow_back",
  "arrow_forward",
  "auto_awesome",
  "baby_changing_station",
  "badge",
  "biotech",
  "bloodtype",
  "bookmark_add",
  "calculate",
  "calendar_today",
  "call",
  "check",
  "check_circle",
  "chevron_left",
  "chevron_right",
  "child_care",
  "circle",
  "clinical_notes",
  "close",
  "close_fullscreen",
  "cloud",
  "cloud_done",
  "cloud_download",
  "cloud_sync",
  "cloud_upload",
  "content_copy",
  "content_cut",
  "crop_landscape",
  "crop_portrait",
  "dark_mode",
  "dashboard",
  "database",
  "delete",
  "description",
  "diagnosis",
  "domain",
  "download",
  "draw",
  "ecg_heart",
  "edit",
  "edit_document",
  "error",
  "event_available",
  "expand_less",
  "expand_more",
  "fact_check",
  "favorite",
  "filter_list",
  "folder_open",
  "format_align_center",
  "format_align_justify",
  "format_align_left",
  "format_align_right",
  "format_bold",
  "format_italic",
  "format_list_bulleted",
  "format_list_numbered",
  "format_underlined",
  "gastroenterology",
  "groups",
  "hard_drive",
  "help",
  "hexagon",
  "history",
  "image",
  "info",
  "ink_eraser",
  "layers",
  "light_mode",
  "local_hospital",
  "location_on",
  "lock",
  "medical_services",
  "medication",
  "menu",
  "menu_open",
  "mic",
  "monitor_heart",
  "monitoring",
  "more_horiz",
  "more_vert",
  "neurology",
  "open_in_full",
  "open_with",
  "palette",
  "person",
  "person_add",
  "person_remove",
  "picture_as_pdf",
  "pill",
  "prescriptions",
  "print",
  "progress_activity",
  "pulmonology",
  "qr_code_2",
  "radiology",
  "redo",
  "refresh",
  "restart_alt",
  "rule",
  "save",
  "scale",
  "schedule",
  "science",
  "search",
  "security",
  "sell",
  "send",
  "share",
  "shield",
  "shield_with_heart",
  "signature",
  "square",
  "star",
  "stethoscope",
  "stop_circle",
  "sync",
  "syringe",
  "tag",
  "title",
  "tune",
  "undo",
  "upload",
  "vaccines",
  "verified_user",
  "visibility",
  "visibility_off",
  "warning",
  "water_drop",
  "workspace_premium",
] as const;

export type CanonicalIconName = (typeof CANONICAL_MATERIAL_SYMBOLS_SUBSET)[number];

const CANONICAL_MATERIAL_SYMBOLS_SET: ReadonlySet<string> = new Set(
  CANONICAL_MATERIAL_SYMBOLS_SUBSET,
);

/**
 * Permite autocompletação das chaves canônicas com suporte aberto a qualquer símbolo oficial do Google.
 */
export type IconName = CanonicalIconName | (string & {});

/**
 * Resolve o nome canônico do ícone tratando aliases e normalização de strings.
 */
export function resolveIconName(name: string): string {
  if (!name) return "help";
  const clean = name.trim().toLowerCase().replace(/-/g, "_");
  return ICON_ALIASES[clean] || clean;
}

/**
 * Verifica se um nome ou alias resolve para o subset canônico auditado do Material Symbols.
 */
export function isCanonicalMaterialSymbol(name: string): boolean {
  if (!name?.trim()) return false;
  return CANONICAL_MATERIAL_SYMBOLS_SET.has(resolveIconName(name));
}

export interface MaterialSymbolsSubsetEvaluation {
  packageVersion: string;
  upstreamWoff2Bytes: number;
  upstreamTotalGlyphsApprox: number;
  subsetGlyphCount: number;
  estimatedSubsetWoff2Bytes: number;
  actualSubsetWoff2Bytes: number;
  estimatedSavingsPercent: number;
  preservedAxes: readonly ("FILL" | "opsz")[];
  instancedAxes: Readonly<{ wght: 400; GRAD: 0 }>;
  isSortedAlphabetically: boolean;
  hasDuplicateGlyphs: boolean;
  unmappedAliasTargets: string[];
  offlineStrategy: "local-woff2-precache-with-canonical-subset-guard";
}

/**
 * Avalia deterministicamente o subset WOFF2 de `material-symbols` frente ao pacote
 * completo empacotado para operação 100% offline no PWA.
 */
export function evaluateMaterialSymbolsSubset(): MaterialSymbolsSubsetEvaluation {
  const upstreamWoff2Bytes = 4_001_608;
  const actualSubsetWoff2Bytes = 39_952;
  const subsetGlyphCount = CANONICAL_MATERIAL_SYMBOLS_SUBSET.length;
  const estimatedSubsetWoff2Bytes = actualSubsetWoff2Bytes;
  const estimatedSavingsPercent =
    Math.round(((upstreamWoff2Bytes - actualSubsetWoff2Bytes) / upstreamWoff2Bytes) * 1000) / 10;

  const isSortedAlphabetically = CANONICAL_MATERIAL_SYMBOLS_SUBSET.every(
    (glyph, i, arr) => i === 0 || arr[i - 1].localeCompare(glyph) < 0,
  );
  const hasDuplicateGlyphs =
    CANONICAL_MATERIAL_SYMBOLS_SET.size !== CANONICAL_MATERIAL_SYMBOLS_SUBSET.length;
  const unmappedAliasTargets = Array.from(
    new Set(
      Object.values(ICON_ALIASES).filter((target) => !CANONICAL_MATERIAL_SYMBOLS_SET.has(target)),
    ),
  );

  return {
    packageVersion: "0.50.0",
    upstreamWoff2Bytes,
    upstreamTotalGlyphsApprox: 3500,
    subsetGlyphCount,
    estimatedSubsetWoff2Bytes,
    actualSubsetWoff2Bytes,
    estimatedSavingsPercent,
    preservedAxes: ["FILL", "opsz"],
    instancedAxes: { wght: 400, GRAD: 0 },
    isSortedAlphabetically,
    hasDuplicateGlyphs,
    unmappedAliasTargets,
    offlineStrategy: "local-woff2-precache-with-canonical-subset-guard",
  };
}

export type IconSize = "xs" | "sm" | "md" | "lg" | "xl" | "2xl" | number;
export type IconTone =
  | "inherit"
  | "primary"
  | "secondary"
  | "muted"
  | "clinical"
  | "accent"
  | "info"
  | "warning"
  | "danger"
  | "sun"
  | "on-navy"
  | "on-navy-active";

const SIZE_MAP: Record<string, number> = {
  xs: 14,
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
  "2xl": 40,
};

const TEXT_SIZE_CLASS_MAP: Record<string, number> = {
  xs: 14,
  sm: 16,
  base: 18,
  lg: 20,
  xl: 24,
};

function inferIconPixelSize(className: string): number | undefined {
  const pxMatch = className.match(/(?:^|\s)text-\[(\d+)px\](?=\s|$)/);
  if (pxMatch) return Number(pxMatch[1]);
  const widthMatch = className.match(/(?:^|\s)w-(\d+(?:\.\d+)?)(?=\s|$)/);
  if (widthMatch) return Math.round(Number(widthMatch[1]) * 4);
  const tokenMatch = className.match(/(?:^|\s)text-(xs|sm|base|lg|xl)(?=\s|$)/);
  if (tokenMatch) return TEXT_SIZE_CLASS_MAP[tokenMatch[1]];
  return undefined;
}

export interface IconProps extends React.HTMLAttributes<HTMLSpanElement> {
  /** Nome canônico ou alias do Material Symbols */
  name: IconName;
  /** Dimensão do ícone (xs: 14px, sm: 16px, md: 20px, lg: 24px, xl: 32px, 2xl: 40px ou valor numérico) */
  size?: IconSize;
  /** Tom semântico mapeado para `var(--icon-${tone})` quando não há classe `text-*` de cor sobrescrevendo */
  tone?: IconTone;
  /** Se o ícone deve ser preenchido (FILL 1) ou vazado (FILL 0, padrão) */
  filled?: boolean;
  /** Peso tipográfico da linha (100 a 700, padrão 400). Nota: o subset WOFF2 offline (39,5 KB) instancia `wght=400` e `GRAD=0` fixos e preserva `FILL` e `opsz` dinâmicos. */
  weight?: 100 | 200 | 300 | 400 | 500 | 600 | 700;
  /** Grau de ênfase (-25, 0, 200, padrão 0). Nota: o subset WOFF2 offline (39,5 KB) instancia `wght=400` e `GRAD=0` fixos e preserva `FILL` e `opsz` dinâmicos. */
  grade?: -25 | 0 | 200;
  /** Tamanho óptico (20, 24, 40, 48, padrão calculado com base no tamanho) */
  opticalSize?: 20 | 24 | 40 | 48;
  /** Animação de rotação contínua (ideal para spinners de carregamento) */
  spin?: boolean;
  /** Classes CSS adicionais (Tailwind) */
  className?: string;
  /** Título acessível */
  title?: string;
}

/**
 * Componente Canônico `<Icon />` do PresCMed.
 *
 * Utiliza o Google Material Design Icons (Material Symbols Outlined) de forma 100% offline,
 * com cache PWA e resolução inteligente de sinônimos/aliases para prevenir a mutação visual.
 */
export const Icon: React.FC<IconProps> = ({
  name,
  size,
  tone = "inherit",
  filled = false,
  weight: _weight = 400,
  grade: _grade = 0,
  opticalSize,
  spin = false,
  className = "",
  style = {},
  title,
  ...props
}) => {
  const resolvedName = resolveIconName(name);
  const inferredPx = size === undefined ? inferIconPixelSize(className) : undefined;
  const resolvedSize = size !== undefined ? size : inferredPx !== undefined ? inferredPx : "md";
  const pixelSize = typeof resolvedSize === "number" ? resolvedSize : SIZE_MAP[resolvedSize] || 20;
  const opsz =
    opticalSize || (pixelSize <= 20 ? 20 : pixelSize <= 24 ? 24 : pixelSize <= 40 ? 40 : 48);

  const fontVariation = `'FILL' ${filled ? 1 : 0}, 'opsz' ${opsz}`;
  const hasTextColorClass = /(?:^|\s)text-(?!xs\b|sm\b|base\b|lg\b|xl\b|2xl\b|\[\d+px\])/.test(
    className,
  );
  const toneColor = tone !== "inherit" && !hasTextColorClass ? `var(--icon-${tone})` : undefined;

  return (
    <span
      className={`material-symbols-outlined select-none shrink-0 inline-flex items-center justify-center leading-none overflow-hidden ${spin ? "icon-spin" : ""} ${className}`}
      style={{
        fontSize: `${pixelSize}px`,
        width: `${pixelSize}px`,
        height: `${pixelSize}px`,
        fontVariationSettings: fontVariation,
        ...(toneColor ? { color: toneColor } : {}),
        ...style,
      }}
      title={title}
      aria-hidden={title ? undefined : "true"}
      {...props}
    >
      {resolvedName}
    </span>
  );
};

export interface MappedIconProps extends Omit<IconProps, "name"> {
  strokeWidth?: number;
}

const renderMapped = (name: IconName, { strokeWidth: _sw, ...rest }: MappedIconProps) => (
  <Icon name={name} {...rest} />
);

export const Award: React.FC<MappedIconProps> = (p) => renderMapped("workspace_premium", p);
export const Share2: React.FC<MappedIconProps> = (p) => renderMapped("send", p);
export const Download: React.FC<MappedIconProps> = (p) => renderMapped("download", p);
export const CheckCircle2: React.FC<MappedIconProps> = (p) => renderMapped("check_circle", p);
export const AlertCircle: React.FC<MappedIconProps> = (p) => renderMapped("warning", p);
export const FileText: React.FC<MappedIconProps> = (p) => renderMapped("description", p);
export const Building2: React.FC<MappedIconProps> = (p) => renderMapped("domain", p);
export const Stethoscope: React.FC<MappedIconProps> = (p) => renderMapped("stethoscope", p);
export const Sparkles: React.FC<MappedIconProps> = (p) => renderMapped("auto_awesome", p);
export const RefreshCw: React.FC<MappedIconProps> = (p) => renderMapped("refresh", p);
export const Plus: React.FC<MappedIconProps> = (p) => renderMapped("add", p);
export const Trash2: React.FC<MappedIconProps> = (p) => renderMapped("delete", p);
export const Calendar: React.FC<MappedIconProps> = (p) => renderMapped("calendar_today", p);
export const Clock: React.FC<MappedIconProps> = (p) => renderMapped("schedule", p);
export const User: React.FC<MappedIconProps> = (p) => renderMapped("person", p);
export const Hash: React.FC<MappedIconProps> = (p) => renderMapped("tag", p);
export const Send: React.FC<MappedIconProps> = (p) => renderMapped("send", p);
export const UserCheck: React.FC<MappedIconProps> = (p) => renderMapped("verified_user", p);
export const Check: React.FC<MappedIconProps> = (p) => renderMapped("check", p);
export const X: React.FC<MappedIconProps> = (p) => renderMapped("close", p);
export const Shield: React.FC<MappedIconProps> = (p) => renderMapped("shield", p);
export const Eraser: React.FC<MappedIconProps> = (p) => renderMapped("ink_eraser", p);
export const Phone: React.FC<MappedIconProps> = (p) => renderMapped("call", p);
export const MapPin: React.FC<MappedIconProps> = (p) => renderMapped("location_on", p);
export const Upload: React.FC<MappedIconProps> = (p) => renderMapped("upload", p);
export const Database: React.FC<MappedIconProps> = (p) => renderMapped("database", p);
export const AlertTriangle: React.FC<MappedIconProps> = (p) => renderMapped("warning", p);
export const ShieldCheck: React.FC<MappedIconProps> = (p) => renderMapped("verified_user", p);
export const HardDrive: React.FC<MappedIconProps> = (p) => renderMapped("hard_drive", p);
export const FileCheck: React.FC<MappedIconProps> = (p) => renderMapped("fact_check", p);
export const Activity: React.FC<MappedIconProps> = (p) => renderMapped("monitor_heart", p);
export const Heart: React.FC<MappedIconProps> = (p) => renderMapped("favorite", p);
export const Type: React.FC<MappedIconProps> = (p) => renderMapped("title", p);
export const Circle: React.FC<MappedIconProps> = (p) => renderMapped("circle", p);
export const Hexagon: React.FC<MappedIconProps> = (p) => renderMapped("hexagon", p);
export const Square: React.FC<MappedIconProps> = (p) => renderMapped("square", p);
export const Palette: React.FC<MappedIconProps> = (p) => renderMapped("palette", p);
export const Eye: React.FC<MappedIconProps> = (p) => renderMapped("visibility", p);
export const EyeOff: React.FC<MappedIconProps> = (p) => renderMapped("visibility_off", p);
export const Pencil: React.FC<MappedIconProps> = (p) => renderMapped("edit", p);
export const RotateCcw: React.FC<MappedIconProps> = (p) => renderMapped("refresh", p);
export const Move: React.FC<MappedIconProps> = (p) => renderMapped("open_with", p);
export const Scissors: React.FC<MappedIconProps> = (p) => renderMapped("content_cut", p);
export const Bold: React.FC<MappedIconProps> = (p) => renderMapped("format_bold", p);
export const Italic: React.FC<MappedIconProps> = (p) => renderMapped("format_italic", p);
export const Underline: React.FC<MappedIconProps> = (p) => renderMapped("format_underlined", p);
export const AlignLeft: React.FC<MappedIconProps> = (p) => renderMapped("format_align_left", p);
export const AlignCenter: React.FC<MappedIconProps> = (p) => renderMapped("format_align_center", p);
export const AlignRight: React.FC<MappedIconProps> = (p) => renderMapped("format_align_right", p);
export const AlignJustify: React.FC<MappedIconProps> = (p) =>
  renderMapped("format_align_justify", p);
export const List: React.FC<MappedIconProps> = (p) => renderMapped("format_list_bulleted", p);
export const ListOrdered: React.FC<MappedIconProps> = (p) =>
  renderMapped("format_list_numbered", p);
export const Undo: React.FC<MappedIconProps> = (p) => renderMapped("undo", p);
export const Redo: React.FC<MappedIconProps> = (p) => renderMapped("redo", p);
export const FolderOpen: React.FC<MappedIconProps> = (p) => renderMapped("folder_open", p);
export const Save: React.FC<MappedIconProps> = (p) => renderMapped("save", p);
export const LayoutTemplate: React.FC<MappedIconProps> = (p) => renderMapped("dashboard", p);
export const Search: React.FC<MappedIconProps> = (p) => renderMapped("search", p);
export const BookmarkPlus: React.FC<MappedIconProps> = (p) => renderMapped("bookmark_add", p);
export const Files: React.FC<MappedIconProps> = (p) => renderMapped("layers", p);
export const File: React.FC<MappedIconProps> = (p) => renderMapped("description", p);
export const ChevronLeft: React.FC<MappedIconProps> = (p) => renderMapped("chevron_left", p);
export const Loader2: React.FC<MappedIconProps> = (p) => renderMapped("progress_activity", p);
export const Printer: React.FC<MappedIconProps> = (p) => renderMapped("print", p);
export const Pill: React.FC<MappedIconProps> = (p) => renderMapped("medication", p);
export const RectangleVertical: React.FC<MappedIconProps> = (p) => renderMapped("crop_portrait", p);
export const RectangleHorizontal: React.FC<MappedIconProps> = (p) =>
  renderMapped("crop_landscape", p);
export const Image: React.FC<MappedIconProps> = (p) => renderMapped("image", p);

export default Icon;
