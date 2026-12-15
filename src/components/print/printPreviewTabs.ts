import type { PrescriptionItem } from "../../types";
import { DOCUMENTO_DO_REGIME, type TipoDocumento } from "../../utils/documentoClinico";
import type { RegimeReceita } from "../../utils/isSpecialControlOrAntibiotic";

export const PRINT_PREVIEW_REGIMES: RegimeReceita[] = [
  "simples",
  "antimicrobiano",
  "controle_especial",
];

export const PRINT_PREVIEW_REGIME_LABELS: Record<RegimeReceita, string> = {
  simples: "simples",
  antimicrobiano: "antimicrobiano",
  controle_especial: "controle especial",
};

export interface PrintPreviewTabItem {
  id: TipoDocumento;
  rotulo: string;
  icone: string;
}

export function buildPrintPreviewTabs(
  porRegime: Record<RegimeReceita, PrescriptionItem[]>,
  examsCount: number,
): PrintPreviewTabItem[] {
  return [
    {
      id: "prescription",
      rotulo: `Receita Simples (${porRegime.simples.length})`,
      icone: "description",
    },
    {
      id: "antimicrobial_prescription",
      rotulo: `Antimicrobiano • 2 Vias (${porRegime.antimicrobiano.length})`,
      icone: "layers",
    },
    {
      id: "special_prescription",
      rotulo: `Controle Especial • 2 Vias (${porRegime.controle_especial.length})`,
      icone: "layers",
    },
    { id: "exams", rotulo: `Exames (${examsCount})`, icone: "science" },
    { id: "certificate", rotulo: "Atestado", icone: "workspace_premium" },
    { id: "referral", rotulo: "Encaminhamento", icone: "share" },
  ];
}

export function getItemsForPrintDocType(
  tipo: TipoDocumento,
  porRegime: Record<RegimeReceita, PrescriptionItem[]>,
): PrescriptionItem[] | null {
  if (tipo === "prescription") return porRegime.simples;
  if (tipo === "antimicrobial_prescription") return porRegime.antimicrobiano;
  if (tipo === "special_prescription") return porRegime.controle_especial;
  return null;
}

export function resolveInitialPrintDocType(
  tipo: TipoDocumento,
  porRegime: Record<RegimeReceita, PrescriptionItem[]>,
  receitasComItens: RegimeReceita[],
): TipoDocumento {
  const itens = getItemsForPrintDocType(tipo, porRegime);
  if (itens === null || itens.length > 0 || receitasComItens.length === 0) return tipo;
  return DOCUMENTO_DO_REGIME[receitasComItens[0]];
}
