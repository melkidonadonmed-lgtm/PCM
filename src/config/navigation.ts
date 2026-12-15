import type { IconName } from "../components/Icon";
import type { ActiveTab } from "../types";

export type NavDocumentsSubTab = "certificate" | "referral" | "exams" | "sus";
export type NavProtocolsSubTab = "patologias" | "urgencia";
export type NavPatientsSubTab = "queue" | "directory";
export type NavHospitalSubViewId =
  | "ward_map"
  | "evolution_form"
  | "longitudinal_labs"
  | "analytics_dashboard"
  | "science_and_chat";

export type NavHospitalSlug = "leitos" | "evolution" | "labs" | "conduta" | "ia";

export interface PrimaryNavItemConfig {
  id: ActiveTab;
  label: string;
  fullLabel: string;
  shortLabel: string;
  iconName: IconName;
  shortcut: string;
  shortcutKey: string;
  group: "core" | "tools";
  hash: string;
}

/**
 * Fonte Única de Verdade (SSOT) das 8 rotas clínicas principais (Alt+1..8)
 * e sub-rotas suportadas na URL.
 */
export const PRIMARY_NAV_ITEMS: readonly PrimaryNavItemConfig[] = [
  {
    id: "prescription",
    label: "Receitas",
    fullLabel: "Prescrição Médica",
    shortLabel: "Receitas",
    iconName: "receita",
    shortcut: "Alt+1",
    shortcutKey: "1",
    group: "core",
    hash: "#prescription",
  },
  {
    id: "presc_comum",
    label: "Protocolos",
    fullLabel: "Prescrições e Protocolos",
    shortLabel: "Protocolos",
    iconName: "medication",
    shortcut: "Alt+2",
    shortcutKey: "2",
    group: "core",
    hash: "#presc_comum",
  },
  {
    id: "documents",
    label: "Documentos",
    fullLabel: "Central de Documentos e Guias SUS (Atestados, Encaminhamentos, Exames, APAC/LME)",
    shortLabel: "Docs",
    iconName: "documentos",
    shortcut: "Alt+3",
    shortcutKey: "3",
    group: "core",
    hash: "#documents",
  },
  {
    id: "editor",
    label: "Editor A4",
    fullLabel: "Editor de Prescrições e Laudos A4",
    shortLabel: "Editor",
    iconName: "editor",
    shortcut: "Alt+4",
    shortcutKey: "4",
    group: "core",
    hash: "#editor",
  },
  {
    id: "pediatric_calc",
    label: "Pediatria",
    fullLabel: "Calculadora Pediátrica por Peso (mg/kg)",
    shortLabel: "Doses",
    iconName: "calculate",
    shortcut: "Alt+5",
    shortcutKey: "5",
    group: "tools",
    hash: "#pediatric_calc",
  },
  {
    id: "scores",
    label: "Escores",
    fullLabel: "Escores Clínicos, Radar Fisiológico, BIC, EPARADA & Rastreio INCA",
    shortLabel: "Escores",
    iconName: "monitor_heart",
    shortcut: "Alt+6",
    shortcutKey: "6",
    group: "tools",
    hash: "#scores",
  },
  {
    id: "hospital",
    label: "Hospitalar",
    fullLabel: "Módulo Hospitalar e Gestão de Pacientes (EF/LT, Evolução, Labs, Conduta e IA)",
    shortLabel: "Leitos",
    iconName: "local_hospital",
    shortcut: "Alt+7",
    shortcutKey: "7",
    group: "tools",
    hash: "#hospital",
  },
  {
    id: "patients",
    label: "Pacientes",
    fullLabel: "Pacientes do Dia, Cadastro e Histórico Longitudinal",
    shortLabel: "Pacientes",
    iconName: "groups",
    shortcut: "Alt+8",
    shortcutKey: "8",
    group: "core",
    hash: "#patients",
  },
] as const;

export const NAV_SHORTCUT_MAP: Record<string, ActiveTab> = PRIMARY_NAV_ITEMS.reduce<
  Record<string, ActiveTab>
>((acc, item) => {
  acc[item.shortcutKey] = item.id;
  return acc;
}, {});

export const HOSPITAL_SUBVIEW_TO_SLUG: Record<NavHospitalSubViewId, NavHospitalSlug> = {
  ward_map: "leitos",
  evolution_form: "evolution",
  longitudinal_labs: "labs",
  analytics_dashboard: "conduta",
  science_and_chat: "ia",
};

export const HOSPITAL_SLUG_TO_SUBVIEW: Record<NavHospitalSlug, NavHospitalSubViewId> = {
  leitos: "ward_map",
  evolution: "evolution_form",
  labs: "longitudinal_labs",
  conduta: "analytics_dashboard",
  ia: "science_and_chat",
};

const VALID_PROTOCOLS_SUBTABS = new Set<NavProtocolsSubTab>(["patologias", "urgencia"]);
const VALID_PATIENTS_SUBTABS = new Set<NavPatientsSubTab>(["queue", "directory"]);

export const VALID_DIRECT_TABS = new Set<ActiveTab>([
  "prescription",
  "presc_comum",
  "documents",
  "certificate",
  "referral",
  "exams",
  "sus",
  "pediatric_calc",
  "protocols",
  "editor",
  "hospital",
  "scores",
  "print_preview",
  "patients",
]);

export interface ParsedRoute {
  tab: ActiveTab;
  documentsSubTab?: NavDocumentsSubTab;
  hospitalSubView?: NavHospitalSubViewId;
  protocolsSubTab?: NavProtocolsSubTab;
  patientsSubTab?: NavPatientsSubTab;
}

/**
 * Converte um hash de URL (#scores, #documents/sus, #hospital/conduta, #presc_comum/urgencia)
 * em rota estruturada compatível com módulos e sub-abas.
 */
export function parseRouteFromHash(rawHash: string): ParsedRoute | null {
  const clean = rawHash.replace(/^#+/, "").trim().toLowerCase();
  if (!clean) return null;

  if (clean === "protocols") {
    return { tab: "presc_comum", protocolsSubTab: "patologias" };
  }
  if (clean.startsWith("presc_comum/") || clean.startsWith("protocols/")) {
    const [, rawSub] = clean.split("/");
    const sub =
      rawSub && VALID_PROTOCOLS_SUBTABS.has(rawSub as NavProtocolsSubTab)
        ? (rawSub as NavProtocolsSubTab)
        : "patologias";
    return { tab: "presc_comum", protocolsSubTab: sub };
  }

  if (clean === "documents/certificate" || clean === "certificate") {
    return { tab: "certificate", documentsSubTab: "certificate" };
  }
  if (clean === "documents/referral" || clean === "referral") {
    return { tab: "referral", documentsSubTab: "referral" };
  }
  if (clean === "documents/exams" || clean === "exams") {
    return { tab: "exams", documentsSubTab: "exams" };
  }
  if (clean === "documents/sus" || clean === "sus") {
    return { tab: "sus", documentsSubTab: "sus" };
  }

  if (clean.startsWith("hospital/")) {
    const [, rawSlug] = clean.split("/");
    const subView =
      rawSlug && rawSlug in HOSPITAL_SLUG_TO_SUBVIEW
        ? HOSPITAL_SLUG_TO_SUBVIEW[rawSlug as NavHospitalSlug]
        : "ward_map";
    return { tab: "hospital", hospitalSubView: subView };
  }

  if (clean === "patients" || clean.startsWith("patients/")) {
    const [, rawSub] = clean.split("/");
    const sub =
      rawSub && VALID_PATIENTS_SUBTABS.has(rawSub as NavPatientsSubTab)
        ? (rawSub as NavPatientsSubTab)
        : "queue";
    return { tab: "patients", patientsSubTab: sub };
  }

  if (VALID_DIRECT_TABS.has(clean as ActiveTab)) {
    const tab = clean as ActiveTab;
    if (tab === "presc_comum") {
      return { tab, protocolsSubTab: "patologias" };
    }
    if (tab === "hospital") {
      return { tab, hospitalSubView: "ward_map" };
    }
    return { tab };
  }

  return null;
}

export function normalizeNavigationTarget(tab: ActiveTab): {
  activeTab: ActiveTab;
  documentsSubTab?: NavDocumentsSubTab;
} {
  if (tab === "certificate" || tab === "referral" || tab === "exams" || tab === "sus") {
    return { activeTab: "documents", documentsSubTab: tab };
  }
  if (tab === "protocols") {
    return { activeTab: "presc_comum" };
  }
  return { activeTab: tab };
}

/**
 * Serializa o estado ativo de navegação em hash canônico para o histórico do navegador.
 */
export function formatHashFromRoute(opts: {
  activeTab: ActiveTab;
  documentsSubTab: NavDocumentsSubTab;
  hospitalSubView?: NavHospitalSubViewId;
  protocolsSubTab?: NavProtocolsSubTab;
  patientsSubTab?: NavPatientsSubTab;
}): string {
  const {
    activeTab,
    documentsSubTab,
    hospitalSubView = "ward_map",
    protocolsSubTab = "patologias",
    patientsSubTab = "queue",
  } = opts;
  const normalized = normalizeNavigationTarget(activeTab);

  if (normalized.activeTab === "documents") {
    return `#documents/${normalized.documentsSubTab ?? documentsSubTab}`;
  }
  if (normalized.activeTab === "hospital") {
    return `#hospital/${HOSPITAL_SUBVIEW_TO_SLUG[hospitalSubView] ?? "leitos"}`;
  }
  if (normalized.activeTab === "presc_comum") {
    return `#presc_comum/${protocolsSubTab}`;
  }
  if (normalized.activeTab === "patients") {
    return `#patients/${patientsSubTab}`;
  }
  return `#${normalized.activeTab}`;
}

/**
 * Retorna o rótulo canônico amigável para uma ActiveTab (usado em retornos e breadcrumbs).
 */
export function getNavigationLabel(tab: ActiveTab): string {
  const normalized = normalizeNavigationTarget(tab).activeTab;
  if (normalized === "print_preview") return "Impressão";
  return PRIMARY_NAV_ITEMS.find((item) => item.id === normalized)?.label ?? "Receitas";
}
