import { LOGO_DO_SUS } from "../data/presetAssets";
import type {
  BaseFontSizePt,
  CanonicalFontId,
  DocumentOrientation,
  DocumentViaLayout,
  EditorSheetOverrides,
  PrescriptionSheetConfig,
  RegimeReceita,
  SavedDocument,
  SavedDocumentKind,
  SimpleRxLayout,
  WatermarkType,
  WorkContext,
} from "../types";
import { sanitizeImageAssetUrl } from "./sanitizeHtml";

export const ACTIVE_CONTEXT_STORAGE_KEY = "prescmed_active_context_id";
export const LEGACY_ACTIVE_CONTEXT_STORAGE_KEY = "pcm_active_context_id";

export interface CanonicalFontOption {
  id: CanonicalFontId;
  label: string;
  description: string;
  cssFamily: string;
  defaultWeight: 400 | 500;
}

export const CANONICAL_FONT_OPTIONS: readonly CanonicalFontOption[] = [
  {
    id: "ibm-plex",
    label: "IBM Plex Sans",
    description: "Clínica moderna (padrão PresCMed)",
    cssFamily: "'IBM Plex Sans', system-ui, -apple-system, sans-serif",
    defaultWeight: 400,
  },
  {
    id: "arial",
    label: "Arial",
    description: "Sans-serif universal de impressora",
    cssFamily: "Arial, 'Helvetica Neue', Helvetica, sans-serif",
    defaultWeight: 400,
  },
  {
    id: "georgia",
    label: "Georgia",
    description: "Serifada clássica legível em papel",
    cssFamily: "Georgia, 'Times New Roman', serif",
    defaultWeight: 400,
  },
  {
    id: "cormorant",
    label: "Cormorant Garamond",
    description: "Editorial de consultório (peso 500)",
    cssFamily: "'Cormorant Garamond', Georgia, serif",
    defaultWeight: 500,
  },
] as const;

export const ALLOWED_BASE_FONT_SIZES: readonly BaseFontSizePt[] = [10, 11, 12, 13] as const;

export const DEFAULT_SHEET_CONFIG: PrescriptionSheetConfig = {
  simpleRxLayout: "pec_half_landscape",
  fontFamilyId: "ibm-plex",
  baseFontSize: 11,
  showHeader: true,
  headerSpacerMm: 28,
  showFooter: true,
};

export interface SheetConfigPreset {
  id: "sus_pec" | "consultorio_classico" | "hospital_duas_vias" | "papel_timbrado";
  name: string;
  description: string;
  sheetConfig: PrescriptionSheetConfig;
  watermarkType: WatermarkType;
  watermarkOpacity: number;
}

export const SHEET_CONFIG_PRESETS: readonly SheetConfigPreset[] = [
  {
    id: "sus_pec",
    name: "SUS / PEC Meia-Folha",
    description: "Paisagem meia-folha, IBM Plex 11pt e marca d’água SUS",
    sheetConfig: {
      simpleRxLayout: "pec_half_landscape",
      fontFamilyId: "ibm-plex",
      baseFontSize: 11,
      showHeader: true,
      headerSpacerMm: 28,
      showFooter: true,
    },
    watermarkType: "sus_double",
    watermarkOpacity: 0.08,
  },
  {
    id: "consultorio_classico",
    name: "Consultório Clássico",
    description: "A4 Retrato inteiro, Cormorant 12pt e folha limpa",
    sheetConfig: {
      simpleRxLayout: "portrait_full",
      fontFamilyId: "cormorant",
      baseFontSize: 12,
      showHeader: true,
      headerSpacerMm: 28,
      showFooter: true,
    },
    watermarkType: "none",
    watermarkOpacity: 0.08,
  },
  {
    id: "hospital_duas_vias",
    name: "Hospital / Ambulatório 2 Vias",
    description: "Paisagem 2 vias lado a lado, Arial 11pt",
    sheetConfig: {
      simpleRxLayout: "two_vias_landscape",
      fontFamilyId: "arial",
      baseFontSize: 11,
      showHeader: true,
      headerSpacerMm: 14,
      showFooter: true,
    },
    watermarkType: "none",
    watermarkOpacity: 0.08,
  },
  {
    id: "papel_timbrado",
    name: "Papel Pré-Timbrado",
    description: "Oculta cabeçalho digital com margem superior reservada",
    sheetConfig: {
      simpleRxLayout: "portrait_full",
      fontFamilyId: "ibm-plex",
      baseFontSize: 11,
      showHeader: false,
      headerSpacerMm: 28,
      showFooter: true,
    },
    watermarkType: "none",
    watermarkOpacity: 0.08,
  },
] as const;

export function normalizeFontFamilyId(raw?: string | null): CanonicalFontId {
  if (!raw) return "ibm-plex";
  const key = raw.trim().toLowerCase();
  if (
    key === "ibm-plex" ||
    key === "sans" ||
    key === "jakarta" ||
    key === "inter" ||
    key === "jetbrains"
  ) {
    return "ibm-plex";
  }
  if (key === "arial") return "arial";
  if (key === "georgia" || key === "times") return "georgia";
  if (key === "cormorant" || key === "serif") return "cormorant";
  return "ibm-plex";
}

export function getCanonicalFontOption(id?: string | null): CanonicalFontOption {
  const canonicalId = normalizeFontFamilyId(id);
  return CANONICAL_FONT_OPTIONS.find((f) => f.id === canonicalId) || CANONICAL_FONT_OPTIONS[0];
}

export function normalizeBaseFontSize(raw?: number | null): BaseFontSizePt {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return 11;
  if (raw <= 10) return 10;
  if (raw === 11) return 11;
  if (raw === 12) return 12;
  return 13;
}

export function normalizeSimpleRxLayout(
  raw?: string | null,
  legacyViaCount?: 1 | 2,
): SimpleRxLayout {
  if (raw === "pec_half_landscape" || raw === "portrait_full" || raw === "two_vias_landscape") {
    return raw;
  }
  if (legacyViaCount === 2) return "two_vias_landscape";
  return DEFAULT_SHEET_CONFIG.simpleRxLayout;
}

export function clampWatermarkOpacity(raw?: number | null): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return 0.08;
  return Math.min(0.2, Math.max(0.05, Number(raw.toFixed(2))));
}

export function normalizeHeaderSpacerMm(raw?: number | null, fallback = 28): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return fallback;
  return Math.min(60, Math.max(0, Math.round(raw)));
}

export function normalizeSheetConfig(
  raw?: Partial<PrescriptionSheetConfig> | null,
  legacyViaCount?: 1 | 2,
): PrescriptionSheetConfig {
  const simpleRxLayout = normalizeSimpleRxLayout(raw?.simpleRxLayout, legacyViaCount);
  const defaultSpacer = simpleRxLayout === "two_vias_landscape" ? 14 : 28;
  return {
    simpleRxLayout,
    fontFamilyId: normalizeFontFamilyId(raw?.fontFamilyId),
    baseFontSize: normalizeBaseFontSize(raw?.baseFontSize),
    showHeader: raw?.showHeader ?? true,
    headerSpacerMm: normalizeHeaderSpacerMm(raw?.headerSpacerMm, defaultSpacer),
    showFooter: raw?.showFooter ?? true,
  };
}

/**
 * 3 contextos nacionais neutros (zero PII, zero endereço/CNES regional hardcoded).
 */
export function createDefaultNationalWorkContexts(now = Date.now()): WorkContext[] {
  return [
    {
      id: "ctx-ubs",
      name: "UBS / Atenção Básica (SUS)",
      sphere: "municipal",
      clinicName: "Unidade Básica de Saúde (SUS)",
      clinicAddress: "",
      cityState: "",
      clinicPhone: "",
      cnes: "",
      showCnesOnHeader: true,
      examHeaderTitle: "SOLICITAÇÃO DE EXAMES — ATENÇÃO BÁSICA (SUS)",
      logoDataUrl: "",
      logoAlignment: "left",
      secondaryLogoDataUrl: LOGO_DO_SUS,
      watermarkType: "sus_double",
      watermarkOpacity: 0.08,
      sheetConfig: { ...SHEET_CONFIG_PRESETS[0].sheetConfig },
      isDefault: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "ctx-hospital",
      name: "Ambulatório / Hospital (SUS)",
      sphere: "state",
      clinicName: "Ambulatório / Hospital de Referência (SUS)",
      clinicAddress: "",
      cityState: "",
      clinicPhone: "",
      cnes: "",
      showCnesOnHeader: true,
      examHeaderTitle: "REQUISIÇÃO DE EXAMES E PROCEDIMENTOS",
      logoDataUrl: "",
      logoAlignment: "center",
      secondaryLogoDataUrl: LOGO_DO_SUS,
      watermarkType: "sus_single",
      watermarkOpacity: 0.08,
      sheetConfig: { ...SHEET_CONFIG_PRESETS[2].sheetConfig },
      isDefault: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "ctx-consultorio",
      name: "Consultório Particular",
      sphere: "private",
      clinicName: "Consultório Médico",
      clinicAddress: "",
      cityState: "",
      clinicPhone: "",
      cnes: "",
      showCnesOnHeader: false,
      examHeaderTitle: "SOLICITAÇÃO DE EXAMES COMPLEMENTARES",
      logoDataUrl: "",
      logoAlignment: "left",
      secondaryLogoDataUrl: null,
      watermarkType: "none",
      watermarkOpacity: 0.08,
      sheetConfig: { ...SHEET_CONFIG_PRESETS[1].sheetConfig },
      isDefault: false,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

/**
 * Normaliza qualquer WorkContext legado para o schema enxuto (<= 19 chaves de topo,
 * sem `doctorCredentials` e sem `documentFormatting`), preservando `createdAt` e `updatedAt`.
 */
export function normalizeWorkContext(raw: WorkContext): WorkContext {
  const legacyFormatting = raw.documentFormatting;
  const normalizedSheet = normalizeSheetConfig(
    raw.sheetConfig,
    legacyFormatting?.prescriptionViaCount,
  );

  const safePrimaryLogo = sanitizeImageAssetUrl(raw.logoDataUrl) ?? "";
  let safeSecondaryLogo: string | null | undefined;
  if (raw.secondaryLogoDataUrl === null) {
    safeSecondaryLogo = null;
  } else if (typeof raw.secondaryLogoDataUrl === "string") {
    safeSecondaryLogo = sanitizeImageAssetUrl(raw.secondaryLogoDataUrl) ?? null;
  } else {
    safeSecondaryLogo = undefined;
  }

  const normalized: WorkContext = {
    id: String(raw.id),
    name: String(raw.name || "Local de Atendimento"),
    sphere: raw.sphere || "private",
    clinicName: String(raw.clinicName || ""),
    clinicAddress: String(raw.clinicAddress || ""),
    cityState: typeof raw.cityState === "string" ? raw.cityState : "",
    clinicPhone: typeof raw.clinicPhone === "string" ? raw.clinicPhone : "",
    cnes: typeof raw.cnes === "string" ? raw.cnes : "",
    showCnesOnHeader:
      raw.showCnesOnHeader ?? legacyFormatting?.showCnesOnHeader ?? raw.sphere !== "private",
    examHeaderTitle:
      raw.examHeaderTitle ??
      legacyFormatting?.examHeaderTitle ??
      "SOLICITAÇÃO DE EXAMES COMPLEMENTARES",
    logoDataUrl: safePrimaryLogo,
    logoAlignment:
      raw.logoAlignment === "center" || raw.logoAlignment === "right" ? raw.logoAlignment : "left",
    ...(safeSecondaryLogo !== undefined ? { secondaryLogoDataUrl: safeSecondaryLogo } : {}),
    ...(raw.scopeMode === "isolated" || raw.scopeMode === "shared"
      ? { scopeMode: raw.scopeMode }
      : {}),
    watermarkType: raw.watermarkType || "none",
    watermarkOpacity: clampWatermarkOpacity(raw.watermarkOpacity),
    sheetConfig: normalizedSheet,
    isDefault: Boolean(raw.isDefault),
    createdAt: typeof raw.createdAt === "number" ? raw.createdAt : Date.now(),
    updatedAt: typeof raw.updatedAt === "number" ? raw.updatedAt : Date.now(),
  };

  return normalized;
}

export type EffectiveSheetDocumentTarget =
  | RegimeReceita
  | "receita_simples"
  | "receita_antimicrobiano"
  | "receita_controle_especial"
  | "atestado"
  | "encaminhamento"
  | "exames"
  | "editor";

export interface EffectiveSheetConfig {
  orientation: DocumentOrientation;
  viaLayout: DocumentViaLayout;
  simpleRxLayout: SimpleRxLayout;
  fontFamilyId: CanonicalFontId;
  fontFamilyCss: string;
  fontWeight: 400 | 500;
  baseFontSizePt: BaseFontSizePt;
  effectiveFontSizePt: BaseFontSizePt;
  isCompactFontClamped: boolean;
  showHeader: boolean;
  headerSpacerMm: number;
  showFooter: boolean;
  watermarkType: WatermarkType;
  watermarkOpacity: number;
  mandatoryRegulatoryBlocks: boolean;
  isLayoutLockedByRegulation: boolean;
}

/**
 * Fonte única da verdade para resolução de folha A4:
 * `DEFAULT_SHEET_CONFIG -> workContext.sheetConfig -> overrides -> Trava YMYL`.
 */
export function resolveEffectiveSheetConfig(
  workContext: WorkContext | null | undefined,
  docTypeOrRegime: EffectiveSheetDocumentTarget,
  overrides?: EditorSheetOverrides | null,
): EffectiveSheetConfig {
  const baseSheet = normalizeSheetConfig(
    workContext?.sheetConfig,
    workContext?.documentFormatting?.prescriptionViaCount,
  );

  const isRegulatoryTwoVias =
    docTypeOrRegime === "antimicrobiano" ||
    docTypeOrRegime === "controle_especial" ||
    docTypeOrRegime === "receita_antimicrobiano" ||
    docTypeOrRegime === "receita_controle_especial";

  const isSimpleRx = docTypeOrRegime === "simples" || docTypeOrRegime === "receita_simples";

  const fontId = normalizeFontFamilyId(overrides?.fontFamilyId ?? baseSheet.fontFamilyId);
  const fontOpt = getCanonicalFontOption(fontId);
  const baseFontSizePt = normalizeBaseFontSize(overrides?.baseFontSize ?? baseSheet.baseFontSize);

  let orientation: DocumentOrientation = "portrait";
  let viaLayout: DocumentViaLayout = "1-via";

  if (isRegulatoryTwoVias) {
    // Trava sanitária YMYL inegociável (RDC 471/2021 e Portaria 344/98)
    orientation = "landscape";
    viaLayout = "2-vias";
  } else if (isSimpleRx) {
    if (baseSheet.simpleRxLayout === "portrait_full") {
      orientation = "portrait";
      viaLayout = "1-via";
    } else if (baseSheet.simpleRxLayout === "two_vias_landscape") {
      orientation = "landscape";
      viaLayout = "2-vias";
    } else {
      orientation = "landscape";
      viaLayout = "1-via";
    }
  } else if (docTypeOrRegime === "editor") {
    const fallbackOrientation: DocumentOrientation =
      baseSheet.simpleRxLayout === "portrait_full" ? "portrait" : "landscape";
    const fallbackVia: DocumentViaLayout =
      baseSheet.simpleRxLayout === "two_vias_landscape" ? "2-vias" : "1-via";
    viaLayout = overrides?.viaLayout ?? fallbackVia;
    orientation =
      viaLayout === "2-vias" ? "landscape" : (overrides?.orientation ?? fallbackOrientation);
  } else {
    orientation = "portrait";
    viaLayout = "1-via";
  }

  // Clamp compacto para impedir overflow vertical de 794px em 2 vias paisagem
  const isTwoViasLandscape = viaLayout === "2-vias" && orientation === "landscape";
  const effectiveFontSizePt: BaseFontSizePt =
    isTwoViasLandscape && baseFontSizePt > 11 ? 11 : baseFontSizePt;

  const showHeader = overrides?.showHeader ?? baseSheet.showHeader;
  const defaultSpacer = isTwoViasLandscape ? 14 : 28;
  const headerSpacerMm = showHeader
    ? 0
    : normalizeHeaderSpacerMm(overrides?.headerSpacerMm ?? baseSheet.headerSpacerMm, defaultSpacer);
  const showFooter = overrides?.showFooter ?? baseSheet.showFooter;

  const watermarkType = overrides?.watermarkType ?? workContext?.watermarkType ?? "none";
  const watermarkOpacity = clampWatermarkOpacity(
    overrides?.watermarkOpacity ?? workContext?.watermarkOpacity,
  );

  return {
    orientation,
    viaLayout,
    simpleRxLayout: baseSheet.simpleRxLayout,
    fontFamilyId: fontId,
    fontFamilyCss: fontOpt.cssFamily,
    fontWeight: fontOpt.defaultWeight,
    baseFontSizePt,
    effectiveFontSizePt,
    isCompactFontClamped: effectiveFontSizePt < baseFontSizePt,
    showHeader,
    headerSpacerMm,
    showFooter,
    watermarkType,
    watermarkOpacity,
    mandatoryRegulatoryBlocks: isRegulatoryTwoVias,
    isLayoutLockedByRegulation: isRegulatoryTwoVias,
  };
}

export function simpleRxLayoutShortBadge(layout: SimpleRxLayout): string {
  if (layout === "portrait_full") return "Retrato";
  if (layout === "two_vias_landscape") return "2 vias";
  return "PEC";
}

export function inferSavedDocumentKind(doc: SavedDocument): SavedDocumentKind {
  if (
    doc.documentKind === "prescription_model" ||
    doc.documentKind === "editor_template" ||
    doc.documentKind === "draft"
  ) {
    return doc.documentKind;
  }
  if (!doc.isTemplate || doc.id === "draft-current") {
    return "draft";
  }
  if (Array.isArray(doc.prescriptionItems) && doc.prescriptionItems.length > 0) {
    return "prescription_model";
  }
  return "editor_template";
}

export function normalizeSavedDocument(doc: SavedDocument): SavedDocument {
  const documentKind = inferSavedDocumentKind(doc);
  const isTemplate = documentKind !== "draft";
  const rawContextId = typeof doc.contextId === "string" ? doc.contextId.trim() : "";
  const contextId = !rawContextId || rawContextId === "general" ? "global" : rawContextId;

  const sanitizedLogoConfig = doc.logoConfig
    ? {
        ...doc.logoConfig,
        ...(doc.logoConfig.dataUrl !== undefined
          ? { dataUrl: sanitizeImageAssetUrl(doc.logoConfig.dataUrl) }
          : {}),
        ...(doc.logoConfig.secondaryDataUrl !== undefined
          ? { secondaryDataUrl: sanitizeImageAssetUrl(doc.logoConfig.secondaryDataUrl) }
          : {}),
      }
    : undefined;

  return {
    ...doc,
    documentKind,
    isTemplate,
    contextId,
    ...(doc.typography ? { typography: normalizeFontFamilyId(doc.typography) } : {}),
    ...(sanitizedLogoConfig ? { logoConfig: sanitizedLogoConfig } : {}),
  };
}

/**
 * Identificação determinística dos 7 templates legados contaminados de `presetClinicalTemplates.ts`.
 * Purga exige: id na lista + createdAt <= 1727500000010 + fingerprint estrutural idêntico ao original
 * (preservando cópias editadas pelo médico mesmo se mantiverem o mesmo ID).
 */
export const LEGACY_PRESET_MAX_CREATED_AT = 1727500000010;

export const LEGACY_PRESET_FINGERPRINTS: Readonly<Record<string, string>> = {
  "tpl-receita-ubs-pvh": "172cf831",
  "tpl-receita-poc-sesau": "afeb63e9",
  "tpl-receituario-controle-especial": "4a727b85",
  "tpl-exames-poc-tripla": "0c8b5e22",
  "tpl-exames-ubs-tripla": "5ade7d9f",
  "tpl-atestado-ubs-pvh": "f696a7e2",
  "tpl-encaminhamento-ubs-pvh": "6164cd9c",
};

export const LEGACY_PRESET_TEMPLATE_IDS: readonly string[] = Object.keys(
  LEGACY_PRESET_FINGERPRINTS,
);

function fnv1aHex(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

export function computeTemplateContentFingerprint(
  doc: Pick<SavedDocument, "title" | "contentHtml" | "prescriptionItems">,
): string {
  const normHtml = String(doc.contentHtml || "")
    .replace(/\s+/g, " ")
    .trim();
  const items = Array.isArray(doc.prescriptionItems)
    ? doc.prescriptionItems.map((i) => String(i.name || "").trim()).join("|")
    : "";
  return fnv1aHex(`${String(doc.title || "").trim()}::${normHtml}::${items}`);
}

export function isUntouchedLegacyPresetTemplate(doc: SavedDocument): boolean {
  const expectedHash = LEGACY_PRESET_FINGERPRINTS[doc.id];
  if (!expectedHash) return false;
  if (typeof doc.createdAt !== "number" || doc.createdAt > LEGACY_PRESET_MAX_CREATED_AT) {
    return false;
  }
  return computeTemplateContentFingerprint(doc) === expectedHash;
}
