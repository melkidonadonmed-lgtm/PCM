import type { DoctorProfile } from "../../types";

export type SyncCollectionKey = "work_contexts" | "prescription_models";

export function utf8ByteLength(text: string): number {
  return typeof TextEncoder !== "undefined" ? new TextEncoder().encode(text).length : text.length;
}

/**
 * Remove recursivamente campos `undefined` para prevenir exceções do Firestore SDK
 * (Unsupported field value: undefined).
 */
export function sanitizeForFirestore<T>(data: T): T {
  if (data === undefined || data === null) {
    return data;
  }
  if (typeof data !== "object" || data instanceof Date) {
    return data;
  }
  if (Array.isArray(data)) {
    return data.map((item) => sanitizeForFirestore(item)) as unknown as T;
  }
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    if (value !== undefined) {
      clean[key] = sanitizeForFirestore(value);
    }
  }
  return clean as T;
}

/**
 * Whitelist estrita de campos profissionais do `DoctorProfile` permitidos na nuvem (LGPD — zero dados de paciente).
 */
export function buildSyncableDoctorProfilePayload(
  doctor: Partial<DoctorProfile>,
): Record<string, unknown> {
  return sanitizeForFirestore({
    name: String(doctor.name || ""),
    crm: String(doctor.crm || ""),
    crmState: String(doctor.crmState || ""),
    specialty: String(doctor.specialty || ""),
    rqe: typeof doctor.rqe === "string" ? doctor.rqe : "",
    phone: String(doctor.phone || ""),
    email: String(doctor.email || ""),
    cpf: typeof doctor.cpf === "string" ? doctor.cpf : "",
    cns: typeof doctor.cns === "string" ? doctor.cns : "",
    cityState: String(doctor.cityState || ""),
    updatedAt: typeof doctor.updatedAt === "number" ? doctor.updatedAt : Date.now(),
  });
}

export function buildCollectionTombstone(
  collectionKey: SyncCollectionKey,
  id: string,
): Record<string, unknown> {
  const now = Date.now();
  if (collectionKey === "prescription_models") {
    return {
      id,
      title: "",
      isTemplate: true,
      _deleted: true,
      updatedAt: now,
    };
  }
  return {
    id,
    name: "",
    _deleted: true,
    updatedAt: now,
  };
}
