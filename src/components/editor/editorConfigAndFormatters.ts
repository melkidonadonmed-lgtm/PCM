import { Mark } from "@tiptap/react";
import type {
  DoctorProfile,
  DocumentHeaderConfig,
  DocumentLogoConfig,
  DocumentOrientation,
  DocumentViaLayout,
  Patient,
  PrescriptionItem,
  PrescriptionStyle,
  WorkContext,
} from "../../types";
import {
  resolverIdentidade,
  rotuloApresentacao,
  separarPorRegime,
} from "../../utils/documentoClinico";
import type { RegimeReceita } from "../../utils/isSpecialControlOrAntibiotic";
import {
  CANONICAL_FONT_OPTIONS,
  resolveEffectiveSheetConfig,
  SHEET_CONFIG_PRESETS,
} from "../../utils/prescriptionConfig";
import { escapeHtml } from "../../utils/sanitizeHtml";

export type PresetQuickTemplateType =
  | "laudo"
  | "receita"
  | "receita_especial"
  | "parecer"
  | "risco"
  | "atestado"
  | "laudo_com_receita"
  | "relatorio_circunstanciado"
  | "declaracao_comparecimento";

export const DEFAULT_PRESCRIPTION_STYLES: PrescriptionStyle[] = SHEET_CONFIG_PRESETS.map(
  (preset) => {
    const isTwoVias = preset.sheetConfig.simpleRxLayout === "two_vias_landscape";
    const isPortrait = preset.sheetConfig.simpleRxLayout === "portrait_full";
    return {
      id: preset.id,
      name: preset.name,
      fontFamilyId: preset.sheetConfig.fontFamilyId,
      baseFontSize: preset.sheetConfig.baseFontSize,
      pageOrientation: isPortrait ? "portrait" : "landscape",
      viaLayout: isTwoVias ? "2-vias" : "1-via",
      showHeader: preset.sheetConfig.showHeader,
      showFooter: preset.sheetConfig.showFooter,
      watermarkType: preset.watermarkType,
    };
  },
);

// Extensão Tiptap Customizada para Sublinhado (Ctrl+U)
export const CustomUnderline = Mark.create({
  name: "underline",
  parseHTML() {
    return [
      { tag: "u" },
      {
        style: "text-decoration",
        consuming: false,
        getAttrs: (style: string | HTMLElement) =>
          typeof style === "string" && style.includes("underline") ? {} : false,
      },
    ];
  },
  renderHTML({ HTMLAttributes }) {
    return ["u", HTMLAttributes, 0];
  },
  addKeyboardShortcuts() {
    return {
      "Mod-u": () => this.editor.commands.toggleMark(this.name),
    };
  },
});

export function shouldDeselectFreeLogoOnClick(target: EventTarget | null): boolean {
  const element =
    typeof Element !== "undefined" && target instanceof Element
      ? target
      : ((target as { parentElement?: Element | null } | null)?.parentElement ?? null);
  if (
    element &&
    typeof element.closest === "function" &&
    element.closest("[data-free-logo-container]")
  ) {
    return false;
  }
  return true;
}

export function isEditorReady<T extends { isDestroyed?: boolean; schema?: unknown }>(
  ed: T | null | undefined,
): ed is T {
  return Boolean(ed && !ed.isDestroyed && ed.schema != null);
}

export function htmlDoEditorMontado(
  ed: { isDestroyed: boolean; schema?: unknown; view?: { dom: Element } } | null | undefined,
): string | null {
  if (!isEditorReady(ed) || !ed.view) return null;
  try {
    return ed.view.dom.innerHTML;
  } catch {
    return null;
  }
}

export const REGIMES_RECEITA: RegimeReceita[] = ["simples", "antimicrobiano", "controle_especial"];

export const RECEITA_NO_EDITOR: Record<
  RegimeReceita,
  { botao: string; titulo: string; selo: string; modelo: string; aviso: string }
> = {
  simples: {
    botao: "Receita simples",
    titulo: "RECEITUÁRIO MÉDICO",
    selo: "RECEITUÁRIO MÉDICO",
    modelo: "Receita Médica (Consulta)",
    aviso: "Receita simples carregada no editor.",
  },
  antimicrobiano: {
    botao: "Antimicrobiano",
    titulo: "RECEITUÁRIO MÉDICO",
    selo: "RECEITUÁRIO MÉDICO — ANTIMICROBIANO",
    modelo: "Receita de Antimicrobiano (Consulta)",
    aviso: "Receita de antimicrobiano (2 vias) carregada no editor.",
  },
  controle_especial: {
    botao: "Controle especial",
    titulo: "RECEITUÁRIO DE CONTROLE ESPECIAL",
    selo: "RECEITUÁRIO DE CONTROLE ESPECIAL",
    modelo: "Receita de Controle Especial (Consulta)",
    aviso: "Receita de controle especial (2 vias) carregada no editor.",
  },
};

export interface FontOption {
  id: string;
  name: string;
  family: string;
  defaultWeight: 400 | 500;
  category: "Serif" | "Sans";
}

export const FONT_OPTIONS: FontOption[] = CANONICAL_FONT_OPTIONS.map((opt) => ({
  id: opt.id,
  name: `${opt.label} (${opt.description})`,
  family: opt.cssFamily,
  defaultWeight: opt.defaultWeight,
  category: opt.id === "georgia" || opt.id === "cormorant" ? "Serif" : "Sans",
}));

/** Folha em branco por padrão — nunca pré-popula antibióticos ou analgésicos fictícios. */
export const INITIAL_EDITOR_CONTENT = "<p></p>";

export function getLogoSizeClass(size: DocumentLogoConfig["size"]): string {
  switch (size) {
    case "sm":
      return "max-h-12 max-w-[128px]";
    case "md":
      return "max-h-16 max-w-44";
    case "lg":
      return "max-h-24 max-w-[240px]";
    case "xl":
      return "max-h-32 max-w-[280px]";
    default:
      return "max-h-16 max-w-44";
  }
}

export function buildDefaultHeaderConfig(
  doctor: DoctorProfile,
  activeContext: WorkContext | null,
): DocumentHeaderConfig {
  const { cabecalho } = resolverIdentidade(doctor, activeContext);
  const sheet = resolveEffectiveSheetConfig(activeContext, "editor");
  const rawCrm = (doctor?.crm || "").trim();
  const docCrmState = (doctor?.crmState || "SP").trim();
  const docRqe = (doctor?.rqe || "").trim();
  const docSpecialty = (doctor?.specialty || "").trim();
  const docName = doctor?.name?.trim() || "";
  const crmFormatted = rawCrm
    ? `CRM-${docCrmState} ${rawCrm}${docRqe ? ` • RQE ${docRqe}` : ""}`
    : "";
  const today = new Date().toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  return {
    doctorName: docName,
    doctorCrm: crmFormatted,
    doctorSpecialty: docSpecialty,
    clinicName: cabecalho.titulo,
    clinicAddress: cabecalho.linhas.join(" • "),
    badgeText: "DOCUMENTO CLÍNICO LIVRE",
    dateText: today,
    showHeader: sheet.showHeader,
    showFooter: sheet.showFooter,
    showPatientBanner: true,
    patientCustomText: "",
    footerDocName: docName,
    footerCrm: crmFormatted
      ? `Médico(a) — ${crmFormatted}`
      : "Assinatura e carimbo do(a) médico(a) — CRM",
    footerSpecialty: docSpecialty,
    footerSubtext: "",
  };
}

export function formatPrescriptionItemsList(items: PrescriptionItem[]): string {
  if (!items || items.length === 0) {
    return '<p style="color: #64748b;">(Nenhum medicamento registrado na aba de prescrição)</p>';
  }
  return items
    .map((item, idx) => {
      const pres = rotuloApresentacao(item);
      const presLabel = pres ? ` (${escapeHtml(pres)})` : "";
      const routeLabel = item.route ? ` (${escapeHtml(item.route)})` : "";
      const qtyLabel = item.quantity
        ? ` &nbsp;—&nbsp; <strong>${escapeHtml(item.quantity)}</strong>`
        : "";
      const instructions = escapeHtml(item.instructions || "Conforme orientação médica.");
      const times =
        item.scheduleTimes && item.scheduleTimes.length > 0
          ? `<br><span style="font-size: 0.9em; color: #475569;">Horários recomendados: ${escapeHtml(item.scheduleTimes.join(" — "))}</span>`
          : "";
      return `
        <p><strong>${idx + 1}. ${escapeHtml(item.name)}${presLabel}</strong>${routeLabel}${qtyLabel}</p>
        <p style="margin-left: 20px; color: #334155;">${instructions}${times}</p>
      `;
    })
    .join("<p><br></p>");
}

export function interpolateMedicalTags(
  rawHtml: string,
  patient: Patient,
  prescriptionItems: PrescriptionItem[],
  doctor: DoctorProfile,
  activeContext: WorkContext | null,
): string {
  const today = escapeHtml(
    new Date().toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    }),
  );
  const pName = escapeHtml(patient?.name?.trim() || "______________________________");
  const pAge = escapeHtml(
    patient?.ageText || (patient?.birthDate ? patient.birthDate : "____ anos"),
  );
  const pDoc = escapeHtml(patient?.documentNumber?.trim() || "____________________");
  const pCns = escapeHtml(patient?.cns?.trim() || "____________________");
  const pAddressParts = [
    patient?.address,
    patient?.neighborhood,
    patient?.city ? `${patient.city}${patient.state ? `/${patient.state}` : ""}` : "",
  ].filter(Boolean);
  const pAddress = escapeHtml(pAddressParts.join(", ") || "______________________________");
  const pWeight = escapeHtml(patient?.weightKg ? `${patient.weightKg} kg` : "");
  const meds = formatPrescriptionItemsList(prescriptionItems);

  const rawDocName = doctor?.name
    ? doctor.name.startsWith("Dr")
      ? doctor.name
      : `Dr(a). ${doctor.name}`
    : "Dr(a). ____________________";
  const docName = escapeHtml(rawDocName);
  const docCrm = escapeHtml(
    doctor?.crm
      ? `CRM ${doctor.crm}${doctor.crmState ? `/${doctor.crmState}` : ""}`
      : "CRM: ____________",
  );
  const docSpec = escapeHtml(doctor?.specialty?.trim() || "Medicina Geral");
  const clinicName = escapeHtml(
    activeContext?.clinicName || doctor?.clinicName || "Serviço de Saúde",
  );
  const clinicAddress = escapeHtml(activeContext?.clinicAddress || doctor?.address || "");
  const clinicPhone = escapeHtml(activeContext?.clinicPhone || doctor?.phone || "");
  const clinicCnes = escapeHtml(activeContext?.cnes || doctor?.cnes || "");

  return rawHtml
    .replace(/\{\{paciente_nome\}\}/g, () => pName)
    .replace(/\{\{paciente_idade\}\}/g, () => pAge)
    .replace(/\{\{paciente_documento\}\}/g, () => pDoc)
    .replace(/\{\{paciente_cns\}\}/g, () => pCns)
    .replace(/\{\{paciente_endereco\}\}/g, () => pAddress)
    .replace(/\{\{paciente_peso\}\}/g, () => pWeight)
    .replace(/\{\{medicamentos_prescritos\}\}/g, () => meds)
    .replace(/\{\{data_atendimento\}\}/g, () => today)
    .replace(/\{\{medico_nome\}\}/g, () => docName)
    .replace(/\{\{medico_crm\}\}/g, () => docCrm)
    .replace(/\{\{medico_especialidade\}\}/g, () => docSpec)
    .replace(/\{\{clinica_nome\}\}/g, () => clinicName)
    .replace(/\{\{clinica_endereco\}\}/g, () => clinicAddress)
    .replace(/\{\{clinica_telefone\}\}/g, () => clinicPhone)
    .replace(/\{\{clinica_cnes\}\}/g, () => clinicCnes);
}

export function buildActivePrescriptionPayload(
  prescriptionItems: PrescriptionItem[],
  patient: Patient,
  currentHeader: DocumentHeaderConfig,
  targetMode: "auto" | RegimeReceita = "auto",
  activeContext: WorkContext | null = null,
) {
  const allItems = prescriptionItems || [];
  const grupos = separarPorRegime(allItems);
  const comItens = REGIMES_RECEITA.filter((regime) => grupos[regime].length > 0);

  const regime: RegimeReceita =
    targetMode !== "auto"
      ? targetMode
      : comItens.length > 0
        ? comItens[comItens.length - 1]
        : "simples";
  const receita = RECEITA_NO_EDITOR[regime];
  const itemsToLoad = grupos[regime];
  const effective = resolveEffectiveSheetConfig(activeContext, regime);

  const pName = escapeHtml(patient?.name?.trim() || "______________________________");
  const pDoc = patient?.documentNumber ? ` • Doc: ${escapeHtml(patient.documentNumber)}` : "";
  const pAge = patient?.ageText
    ? escapeHtml(patient.ageText)
    : patient?.birthDate
      ? ` • Idade: ${escapeHtml(patient.birthDate)}`
      : "";
  const pWeight = patient?.weightKg > 0 ? ` • Peso: ${escapeHtml(patient.weightKg)} kg` : "";
  const today = new Date().toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  const nextViaLayout: DocumentViaLayout = effective.viaLayout;
  const nextOrientation: DocumentOrientation = effective.orientation;
  const nextFontSize = effective.effectiveFontSizePt;

  const itemsHtml =
    itemsToLoad && itemsToLoad.length > 0
      ? itemsToLoad
          .map((item, idx) => {
            const route = item.route ? `(${escapeHtml(item.route)})` : "";
            const pres = rotuloApresentacao(item);
            const presentation = pres ? ` (${escapeHtml(pres)})` : "";
            const quantity = item.quantity
              ? ` &nbsp;—&nbsp; <strong>${escapeHtml(item.quantity)}</strong>`
              : "";
            const instructions = escapeHtml(item.instructions || "");
            const times =
              item.scheduleTimes && item.scheduleTimes.length > 0
                ? `<br><span style="font-size: 0.9em; color: #475569;">Horários recomendados: ${escapeHtml(item.scheduleTimes.join(" — "))}</span>`
                : "";

            return `
            <p><strong>${idx + 1}. ${escapeHtml(item.name)}${presentation}</strong> ${route}${quantity}</p>
            <p style="margin-left: 20px; color: #334155;">${instructions}${times}</p>
            <p></p>
          `;
          })
          .join("")
      : `
          <p><strong>1. </strong></p>
          <p style="margin-left: 20px; color: #64748b;">(Digite a posologia ou adicione medicamentos na consulta)</p>
          <p></p>
        `;

  const patientLineHtml = currentHeader.showPatientBanner
    ? ""
    : `<p><strong>Paciente:</strong> ${pName}${pDoc}${pAge}${pWeight}</p><p></p>`;

  const tituloCorpoHtml = effective.showHeader
    ? ""
    : `<p style="text-align: center;"><strong>${escapeHtml(receita.titulo)}</strong></p>`;

  const newHtml = `
    ${tituloCorpoHtml}
    ${patientLineHtml}
    <p><strong>PRESCRIÇÃO:</strong></p>
    <p></p>
    ${itemsHtml}
  `;

  const nextHeader: DocumentHeaderConfig = {
    ...currentHeader,
    showHeader: effective.showHeader,
    showFooter: effective.showFooter,
    showPatientBanner: true,
    badgeText: receita.selo,
    dateText: today,
  };

  return {
    regime,
    receita,
    newHtml,
    nextHeader,
    nextViaLayout,
    nextOrientation,
    nextFontSize,
  };
}

export {
  buildActiveCertificatePayload,
  buildActiveReferralPayload,
  buildPresetQuickTemplatePayload,
} from "./editorDocumentPayloads";
