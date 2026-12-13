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
    packageVersion: "0.47.5",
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

function createMaterialIcon(iconName: IconName): React.FC<MappedIconProps> {
  const MappedIcon: React.FC<MappedIconProps> = ({ strokeWidth: _sw, ...rest }) => (
    <Icon name={iconName} {...rest} />
  );
  MappedIcon.displayName = `MaterialIcon(${iconName})`;
  return MappedIcon;
}

export const Award = createMaterialIcon("workspace_premium");
export const Share2 = createMaterialIcon("send");
export const Download = createMaterialIcon("download");
export const CheckCircle2 = createMaterialIcon("check_circle");
export const AlertCircle = createMaterialIcon("warning");
export const FileText = createMaterialIcon("description");
export const Building2 = createMaterialIcon("domain");
export const Stethoscope = createMaterialIcon("stethoscope");
export const Sparkles = createMaterialIcon("auto_awesome");
export const RefreshCw = createMaterialIcon("refresh");
export const Plus = createMaterialIcon("add");
export const Trash2 = createMaterialIcon("delete");
export const Calendar = createMaterialIcon("calendar_today");
export const Clock = createMaterialIcon("schedule");
export const User = createMaterialIcon("person");
export const Hash = createMaterialIcon("tag");
export const Send = createMaterialIcon("send");
export const UserCheck = createMaterialIcon("verified_user");
export const Check = createMaterialIcon("check");
export const X = createMaterialIcon("close");
export const Shield = createMaterialIcon("shield");
export const Eraser = createMaterialIcon("ink_eraser");
export const Phone = createMaterialIcon("call");
export const MapPin = createMaterialIcon("location_on");
export const Upload = createMaterialIcon("upload");
export const Database = createMaterialIcon("database");
export const AlertTriangle = createMaterialIcon("warning");
export const ShieldCheck = createMaterialIcon("verified_user");
export const HardDrive = createMaterialIcon("hard_drive");
export const FileCheck = createMaterialIcon("fact_check");
export const Activity = createMaterialIcon("monitor_heart");
export const Heart = createMaterialIcon("favorite");
export const Type = createMaterialIcon("title");
export const Circle = createMaterialIcon("circle");
export const Hexagon = createMaterialIcon("hexagon");
export const Square = createMaterialIcon("square");
export const Palette = createMaterialIcon("palette");
export const Eye = createMaterialIcon("visibility");
export const EyeOff = createMaterialIcon("visibility_off");
export const Pencil = createMaterialIcon("edit");
export const RotateCcw = createMaterialIcon("refresh");
export const Move = createMaterialIcon("open_with");
export const Scissors = createMaterialIcon("content_cut");
export const Bold = createMaterialIcon("format_bold");
export const Italic = createMaterialIcon("format_italic");
export const Underline = createMaterialIcon("format_underlined");
export const AlignLeft = createMaterialIcon("format_align_left");
export const AlignCenter = createMaterialIcon("format_align_center");
export const AlignRight = createMaterialIcon("format_align_right");
export const AlignJustify = createMaterialIcon("format_align_justify");
export const List = createMaterialIcon("format_list_bulleted");
export const ListOrdered = createMaterialIcon("format_list_numbered");
export const Undo = createMaterialIcon("undo");
export const Redo = createMaterialIcon("redo");
export const FolderOpen = createMaterialIcon("folder_open");
export const Save = createMaterialIcon("save");
export const LayoutTemplate = createMaterialIcon("dashboard");
export const Search = createMaterialIcon("search");
export const BookmarkPlus = createMaterialIcon("bookmark_add");
export const Files = createMaterialIcon("layers");
export const File = createMaterialIcon("description");
export const ChevronLeft = createMaterialIcon("chevron_left");
export const Loader2 = createMaterialIcon("progress_activity");
export const Printer = createMaterialIcon("print");
export const Pill = createMaterialIcon("medication");
export const RectangleVertical = createMaterialIcon("crop_portrait");
export const RectangleHorizontal = createMaterialIcon("crop_landscape");
export const Image = createMaterialIcon("image");

export default Icon;
