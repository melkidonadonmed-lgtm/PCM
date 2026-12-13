import {
  getProtocolInitialLetter,
  normalizeProtocolSearchText,
  sortProtocolsAlphabetically,
} from "../../utils/protocolPrescriptionBuilder";
import { PROTOCOLS_A_TO_D } from "./protocolsAtoD";
import { PROTOCOLS_CARDIO_HEMA_ENDO } from "./protocolsCardioHemaEndo";
import { PROTOCOLS_DERMATOLOGY_ECZEMA } from "./protocolsDermatologyEczema";
import { PROTOCOLS_DERMATOLOGY_PSORIASIS_TINEA } from "./protocolsDermatologyPsoriasisTinea";
import { PROTOCOLS_DIABETES } from "./protocolsDiabetes";
import { PROTOCOLS_E_TO_L } from "./protocolsEtoL";
import { PROTOCOLS_EXTRAS_PART_1 } from "./protocolsExtrasPart1";
import { PROTOCOLS_EXTRAS_PART_2 } from "./protocolsExtrasPart2";
import { PROTOCOLS_EXTRAS_PART_3 } from "./protocolsExtrasPart3";
import { PROTOCOLS_EXTRAS_PART_4 } from "./protocolsExtrasPart4";
import { PROTOCOLS_EXTRAS_PART_5 } from "./protocolsExtrasPart5";
import { PROTOCOLS_GYNECOLOGY } from "./protocolsGynecology";
import { PROTOCOLS_INFECTIOUS_ENDEMIC } from "./protocolsInfectiousEndemic";
import { PROTOCOLS_INFECTIOUS_HIV } from "./protocolsInfectiousHiv";
import { PROTOCOLS_INFECTIOUS_STI } from "./protocolsInfectiousSti";
import { PROTOCOLS_M_TO_Z } from "./protocolsMtoZ";
import { PROTOCOLS_NEURO_HEADACHE_EPILEPSY } from "./protocolsNeuroHeadacheEpilepsy";
import { PROTOCOLS_NEUROLOGY } from "./protocolsNeurology";
import { PROTOCOLS_OBSTETRICS_URO } from "./protocolsObstetricsUro";
import { PROTOCOLS_RHEUM_ORL_OFTALMO } from "./protocolsRheumOrlOftalmo";

/**
 * Catálogo Único de Prescrições e Protocolos Clínicos (ordenado estritamente A–Z em pt-BR).
 * Projetado para expansão contínua sem duplicidades de patologias.
 */
export const UNIFIED_CLINICAL_PROTOCOLS = sortProtocolsAlphabetically([
  ...PROTOCOLS_A_TO_D,
  ...PROTOCOLS_DIABETES,
  ...PROTOCOLS_E_TO_L,
  ...PROTOCOLS_M_TO_Z,
  ...PROTOCOLS_CARDIO_HEMA_ENDO,
  ...PROTOCOLS_NEUROLOGY,
  ...PROTOCOLS_NEURO_HEADACHE_EPILEPSY,
  ...PROTOCOLS_RHEUM_ORL_OFTALMO,
  ...PROTOCOLS_GYNECOLOGY,
  ...PROTOCOLS_OBSTETRICS_URO,
  ...PROTOCOLS_DERMATOLOGY_ECZEMA,
  ...PROTOCOLS_DERMATOLOGY_PSORIASIS_TINEA,
  ...PROTOCOLS_INFECTIOUS_HIV,
  ...PROTOCOLS_INFECTIOUS_STI,
  ...PROTOCOLS_INFECTIOUS_ENDEMIC,
  ...PROTOCOLS_EXTRAS_PART_1,
  ...PROTOCOLS_EXTRAS_PART_2,
  ...PROTOCOLS_EXTRAS_PART_3,
  ...PROTOCOLS_EXTRAS_PART_4,
  ...PROTOCOLS_EXTRAS_PART_5,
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
