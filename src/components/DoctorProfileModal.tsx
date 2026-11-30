import type React from "react";
import {
  PrescriptionConfigModal,
  type PrescriptionConfigModalProps,
} from "./settings/PrescriptionConfigModal";

/**
 * Wrapper retrocompatível que delega para o modal unificado de 3 abas (`PrescriptionConfigModal`).
 */
export const DoctorProfileModal: React.FC<PrescriptionConfigModalProps> = (props) => (
  <PrescriptionConfigModal {...props} initialTab={props.initialTab ?? "doctor"} />
);

export default DoctorProfileModal;
