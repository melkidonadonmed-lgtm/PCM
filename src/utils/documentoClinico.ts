import { LOGO_DO_SUS } from "../data/presetAssets";
import type { DoctorProfile, Patient, PrescriptionItem, WorkContext } from "../types";
import { diffLocalCalendarDays, parseLocalIsoToDate } from "./clinical/pediatricAndIdGuards";
import { classificarReceita, type RegimeReceita } from "./isSpecialControlOrAntibiotic";

export { diffLocalCalendarDays, parseLocalIsoToDate };

import { medicoConfigurado } from "./medicoConfigurado";
import {
  type EffectiveSheetConfig,
  type EffectiveSheetDocumentTarget,
  resolveEffectiveSheetConfig,
} from "./prescriptionConfig";

/**
 * Regras de conteúdo dos documentos emitidos (sem JSX): quem aparece no
 * cabeçalho, título, orientação da folha e textos derivados. A folha em si é
 * desenhada por `components/documento/DocumentoClinico.tsx`.
 */

export type TipoDocumento =
  | "prescription"
  | "antimicrobial_prescription"
  | "special_prescription"
  | "exams"
  | "certificate"
  | "referral";

export type OrientacaoDocumento = "portrait" | "landscape";

function mapTipoToSheetTarget(tipo: TipoDocumento): EffectiveSheetDocumentTarget {
  switch (tipo) {
    case "prescription":
      return "receita_simples";
    case "antimicrobial_prescription":
      return "receita_antimicrobiano";
    case "special_prescription":
      return "receita_controle_especial";
    case "exams":
      return "exames";
    case "certificate":
      return "atestado";
    case "referral":
      return "encaminhamento";
  }
}

/**
 * Orientação da folha A4 conforme tipo de documento e `WorkContext` ativo:
 * - Antimicrobiano e Controle Especial: sempre `'landscape'` (trava YMYL de 2 vias).
 * - Receita Simples: respeita `activeContext.sheetConfig.simpleRxLayout` (default `'landscape'` PEC).
 * - Exames, Atestado e Encaminhamento: `'portrait'`.
 */
export function orientacaoDoDocumento(
  tipo: TipoDocumento,
  activeContext?: WorkContext | null,
): OrientacaoDocumento {
  if (!activeContext) {
    return tipo === "prescription" ||
      tipo === "special_prescription" ||
      tipo === "antimicrobial_prescription"
      ? "landscape"
      : "portrait";
  }
  return resolveEffectiveSheetConfig(activeContext, mapTipoToSheetTarget(tipo)).orientation;
}

/** Tipo de documento em que cada regime de receita é emitido. */
export const DOCUMENTO_DO_REGIME: Record<RegimeReceita, TipoDocumento> = {
  simples: "prescription",
  antimicrobiano: "antimicrobial_prescription",
  controle_especial: "special_prescription",
};

/** Separa os itens da prescrição pelo documento em que cada um deve sair. */
export function separarPorRegime(
  items: PrescriptionItem[],
): Record<RegimeReceita, PrescriptionItem[]> {
  const grupos: Record<RegimeReceita, PrescriptionItem[]> = {
    simples: [],
    antimicrobiano: [],
    controle_especial: [],
  };
  items.forEach((item) => {
    grupos[classificarReceita(item)].push(item);
  });
  return grupos;
}

export interface IdentidadeDocumento {
  /** true quando o médico ainda não foi configurado: a folha é só uma prévia marcada "EXEMPLO". */
  exemplo: boolean;
  /** Cabeçalho: sempre o local de atendimento. Só recai no nome do médico se não houver local cadastrado. */
  cabecalho: {
    titulo: string;
    /** true quando o título é o nome do médico (consultório sem nome de local cadastrado). */
    tituloEhMedico: boolean;
    linhas: string[];
    logo?: string;
    logoSecundario?: string;
    alinhamentoLogo: "left" | "center" | "right";
  };
  /** Identificação do médico: usada no bloco de assinatura e no emitente da receita especial. */
  medico: {
    nome: string;
    registro: string;
    especialidade: string;
    endereco: string;
    telefone: string;
    cidadeUf: string;
  };
  /** Configuração efetiva de tipografia, layout e visibilidade da folha A4 (sempre preenchida por resolverIdentidade). */
  folha?: EffectiveSheetConfig;
}

export function resolverIdentidade(
  doctor: DoctorProfile | null | undefined,
  activeContext?: WorkContext | null,
  tipo: TipoDocumento = "prescription",
): IdentidadeDocumento {
  const configurado = medicoConfigurado(doctor);

  const nome = configurado ? doctor!.name.trim() : "";
  const crm = configurado
    ? (doctor!.crm || activeContext?.doctorCredentials?.crm || "").trim()
    : "";
  const uf = (doctor?.crmState || activeContext?.doctorCredentials?.uf || "SP").trim();
  const rqe = configurado
    ? (doctor!.rqe || activeContext?.doctorCredentials?.rqe || "").trim()
    : "";
  const especialidade = configurado
    ? (doctor!.specialty || activeContext?.doctorCredentials?.specialty || "").trim()
    : "";

  const local = activeContext?.clinicName?.trim() || doctor?.clinicName?.trim() || "";
  const endereco = activeContext?.clinicAddress?.trim() || doctor?.address?.trim() || "";
  const telefone = activeContext?.clinicPhone?.trim() || doctor?.phone?.trim() || "";
  const cidadeUf = activeContext?.cityState?.trim() || doctor?.cityState?.trim() || "";
  const mostrarCnes =
    activeContext?.showCnesOnHeader ?? activeContext?.documentFormatting?.showCnesOnHeader ?? false;
  const cnes =
    activeContext?.cnes?.trim() && mostrarCnes ? `CNES ${activeContext.cnes.trim()}` : "";

  const contato = [cnes, telefone ? `Tel. ${telefone}` : ""].filter(Boolean).join(" • ");

  // Timbre: se `secondaryLogoDataUrl === null`, o usuário ocultou explicitamente o segundo logo.
  const logo = activeContext?.logoDataUrl || undefined;
  const localPublico = Boolean(activeContext) && activeContext!.sphere !== "private";
  let logoSecundario: string | undefined;
  if (activeContext?.secondaryLogoDataUrl === null) {
    logoSecundario = undefined;
  } else if (activeContext?.secondaryLogoDataUrl) {
    logoSecundario = activeContext.secondaryLogoDataUrl;
  } else if (localPublico && logo && logo !== LOGO_DO_SUS) {
    logoSecundario = LOGO_DO_SUS;
  }

  const registro = crm ? `CRM-${uf} ${crm}${rqe ? ` • RQE ${rqe}` : ""}` : "";
  const folha = resolveEffectiveSheetConfig(activeContext, mapTipoToSheetTarget(tipo));

  return {
    exemplo: !configurado,
    cabecalho: {
      titulo: local || nome,
      tituloEhMedico: !local && Boolean(nome),
      linhas: [endereco, contato].filter(Boolean),
      logo,
      logoSecundario,
      alinhamentoLogo: activeContext?.logoAlignment || "left",
    },
    medico: {
      nome,
      registro,
      especialidade,
      endereco,
      telefone,
      cidadeUf,
    },
    folha,
  };
}

export function tituloDoDocumento(tipo: TipoDocumento, activeContext?: WorkContext | null): string {
  switch (tipo) {
    case "prescription":
    case "antimicrobial_prescription":
      return "Receituário Médico";
    case "special_prescription":
      return "Receituário de Controle Especial";
    case "exams":
      return (
        activeContext?.examHeaderTitle?.trim() ||
        activeContext?.documentFormatting?.examHeaderTitle?.trim() ||
        "Solicitação de Exames"
      );
    case "certificate":
      return "Atestado Médico";
    case "referral":
      return "Encaminhamento Médico";
  }
}

/** Nome exibido do paciente: o cadastrado, ou vazio para preenchimento manual à mão na folha impressa. */
export function nomeDoPaciente(
  patient: Patient | null | undefined,
  _exemplo?: boolean,
  alternativas: Array<string | undefined> = [],
): string {
  const candidato = [patient?.name, ...alternativas].map((n) => n?.trim()).find(Boolean);
  return candidato || "";
}

/** Endereço completo do paciente em uma linha (exigido na receita de controle especial). */
export function enderecoDoPaciente(patient: Patient | null | undefined): string {
  if (!patient) return "";
  const cidadeUf = [patient.city?.trim(), patient.state?.trim()].filter(Boolean).join(" - ");
  return [
    patient.address?.trim(),
    patient.neighborhood?.trim(),
    cidadeUf,
    patient.cep?.trim() ? `CEP ${patient.cep.trim()}` : "",
  ]
    .filter(Boolean)
    .join(", ");
}

/**
 * Apresentação entre parênteses ao lado do nome do medicamento. Omitida quando
 * só repetiria a quantidade ou a via (ex.: quantidade "20 comprimidos" e
 * apresentação "comprimidos").
 */
export function rotuloApresentacao(
  item: Pick<PrescriptionItem, "presentation" | "quantity">,
): string {
  const apresentacao = (item.presentation || "").trim();
  if (!apresentacao) return "";
  const pres = apresentacao.toLowerCase();
  const qtd = (item.quantity || "").toLowerCase();
  if (pres === qtd || pres === "uso oral" || pres.includes("caixa") || qtd.includes(pres))
    return "";
  return apresentacao;
}

export interface GrupoPorVia {
  via: string;
  itens: PrescriptionItem[];
}

/** Agrupa os itens pela via de administração, na ordem em que foram prescritos ("USO ORAL", "USO TÓPICO"...). */
export function agruparPorVia(items: PrescriptionItem[]): GrupoPorVia[] {
  const grupos: GrupoPorVia[] = [];
  items.forEach((item) => {
    const bruta = (item.route || "Oral").trim().toUpperCase();
    const via = bruta.startsWith("USO ") ? bruta : `USO ${bruta}`;
    const existente = grupos.find((g) => g.via === via);
    if (existente) existente.itens.push(item);
    else grupos.push({ via, itens: [item] });
  });
  return grupos;
}

const NUMEROS_POR_EXTENSO: Record<number, string> = {
  1: "um",
  2: "dois",
  3: "três",
  4: "quatro",
  5: "cinco",
  6: "seis",
  7: "sete",
  8: "oito",
  9: "nove",
  10: "dez",
  11: "onze",
  12: "doze",
  13: "treze",
  14: "quatorze",
  15: "quinze",
  16: "dezesseis",
  17: "dezessete",
  18: "dezoito",
  19: "dezenove",
  20: "vinte",
  30: "trinta",
  40: "quarenta",
  50: "cinquenta",
  60: "sessenta",
  70: "setenta",
  80: "oitenta",
  90: "noventa",
};

/** Número de dias por extenso (1 a 99); fora da faixa devolve os próprios algarismos. */
export function numeroPorExtenso(num: number): string {
  if (!Number.isInteger(num) || num < 1 || num > 99) return String(num);
  if (NUMEROS_POR_EXTENSO[num]) return NUMEROS_POR_EXTENSO[num];
  const dezena = Math.floor(num / 10) * 10;
  return `${NUMEROS_POR_EXTENSO[dezena]} e ${NUMEROS_POR_EXTENSO[num - dezena]}`;
}

/**
 * Data local no formato aaaa-mm-dd. Não use `toISOString()` para isso: ele
 * converte para UTC e, à noite no Brasil, devolve a data do dia seguinte.
 */
export function dataLocalISO(data: Date = new Date()): string {
  return [
    data.getFullYear(),
    String(data.getMonth() + 1).padStart(2, "0"),
    String(data.getDate()).padStart(2, "0"),
  ].join("-");
}

/** Data ISO (aaaa-mm-dd) em dd/mm/aaaa; vazia ou inválida cai na data de emissão. */
export function dataCurta(iso: string | undefined, emissao: Date): string {
  if (iso) {
    const data = new Date(`${iso}T00:00:00`);
    if (!Number.isNaN(data.getTime())) return data.toLocaleDateString("pt-BR");
  }
  return emissao.toLocaleDateString("pt-BR");
}

/** "Cidade - UF, 10 de outubro de 2026" — sem cidade cadastrada, apenas a data (nunca uma cidade inventada). */
export function localEData(cidadeUf: string, emissao: Date): string {
  const data = emissao.toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return cidadeUf ? `${cidadeUf}, ${data}` : data;
}

const PREFIXO_ARQUIVO: Record<TipoDocumento, string> = {
  prescription: "Receita_Medica",
  antimicrobial_prescription: "Receita_Antimicrobiano",
  special_prescription: "Receita_Controle_Especial",
  exams: "Pedido_Exames",
  certificate: "Atestado_Medico",
  referral: "Encaminhamento_Medico",
};

export function nomeArquivoDocumento(
  tipo: TipoDocumento,
  nomePaciente: string,
  emissao: Date,
): string {
  const paciente =
    (nomePaciente || "Paciente")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || "Paciente";
  return `${PREFIXO_ARQUIVO[tipo]}_${paciente}_${dataLocalISO(emissao)}.pdf`;
}
