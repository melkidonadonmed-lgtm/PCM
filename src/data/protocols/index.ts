import {
  getProtocolInitialLetter,
  normalizeProtocolSearchText,
  sortProtocolsAlphabetically,
} from "../../utils/protocolPrescriptionBuilder";
import { PROTOCOLS_A_TO_D } from "./protocolsAtoD";
import { PROTOCOLS_E_TO_L } from "./protocolsEtoL";
import { PROTOCOLS_M_TO_Z } from "./protocolsMtoZ";

/**
 * Catálogo Único de Prescrições e Protocolos Clínicos (ordenado estritamente A–Z em pt-BR).
 * Projetado para expansão contínua sem duplicidades de patologias.
 */
export const UNIFIED_CLINICAL_PROTOCOLS = sortProtocolsAlphabetically([
  ...PROTOCOLS_A_TO_D,
  ...PROTOCOLS_E_TO_L,
  ...PROTOCOLS_M_TO_Z,
]);

export const PROTOCOL_CATEGORIES: string[] = [
  "Todas",
  ...Array.from(new Set(UNIFIED_CLINICAL_PROTOCOLS.map((p) => p.category))).sort((a, b) =>
    a.localeCompare(b, "pt-BR", { sensitivity: "base" }),
  ),
];

export const PROTOCOL_AVAILABLE_LETTERS: string[] = Array.from(
  new Set(UNIFIED_CLINICAL_PROTOCOLS.map((p) => getProtocolInitialLetter(p.name))),
).sort((a, b) => a.localeCompare(b, "pt-BR"));

export { getProtocolInitialLetter, normalizeProtocolSearchText };
