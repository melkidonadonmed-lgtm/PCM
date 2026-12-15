import type React from "react";
import type { ClinicalEncounterEntity } from "../../core/domain/clinicalEntities";
import {
  evaluateHistoricalPrescriptionValidity,
  type HistoricalValiditySummary,
} from "../../core/domain/patientAdapters";
import type {
  DoctorProfile,
  ExamItem,
  MedicalCertificate,
  MedicalReferral,
  Patient,
  PrescriptionItem,
  WorkContext,
} from "../../types";
import { Icon } from "../Icon";

export function resolvePrintPreviewSnapshot(params: {
  historical: ClinicalEncounterEntity | null;
  doctor: DoctorProfile;
  patient: Patient;
  prescriptionItems: PrescriptionItem[];
  exams: ExamItem[];
  examIndication: string;
  certificate: MedicalCertificate;
  referral: MedicalReferral;
  activeContext: WorkContext | null;
}) {
  const h = params.historical;
  return {
    effectiveDoctor: h?.doctorSnapshot
      ? { ...params.doctor, ...h.doctorSnapshot }
      : (h?.doctor ?? params.doctor),
    effectivePatient: h?.patientSnapshot ?? h?.patient ?? params.patient,
    effectiveRxItems: h?.prescriptionItems ?? params.prescriptionItems,
    effectiveExams: h?.selectedExams ?? params.exams,
    effectiveExamIndication: h?.examIndication ?? params.examIndication,
    effectiveCertificate: h?.certificate ?? params.certificate,
    effectiveReferral: h?.referral ?? params.referral,
    effectiveContext: h?.clinicSnapshot
      ? {
          ...(params.activeContext?.id === h.clinicSnapshot.id
            ? params.activeContext
            : {
                id: h.clinicSnapshot.id,
                logoAlignment: "left" as const,
                createdAt: 0,
                updatedAt: 0,
              }),
          ...h.clinicSnapshot,
          ...(params.activeContext?.id === h.clinicSnapshot.id
            ? {}
            : { logoDataUrl: undefined, secondaryLogoDataUrl: undefined }),
        }
      : params.activeContext,
  };
}

function normalizeCrmDigits(crm?: string): string {
  return (crm ?? "").replace(/\D/g, "").replace(/^0+/, "");
}

function normalizeCrmState(uf?: string): string {
  return (uf ?? "").trim().toUpperCase();
}

export function computeHistoricalReprintGuards(params: {
  historical: ClinicalEncounterEntity | null;
  items: PrescriptionItem[];
  activeDoctorCrm: string;
  activeDoctorCrmState?: string;
  duplicityConfirmed: boolean;
}) {
  const { historical, items, activeDoctorCrm, activeDoctorCrmState, duplicityConfirmed } = params;
  const isVoided = historical?.status === "voided";
  const historicalValidity = historical
    ? evaluateHistoricalPrescriptionValidity(items, historical.dateIso)
    : null;
  const issuer = historical?.doctorSnapshot ?? historical?.doctor;
  const activeCrmDigits = normalizeCrmDigits(activeDoctorCrm);
  const issuerCrmDigits = normalizeCrmDigits(issuer?.crm);
  const activeUf = normalizeCrmState(activeDoctorCrmState);
  const issuerUf = normalizeCrmState(issuer?.crmState);
  const ufMismatch = Boolean(
    activeDoctorCrmState !== undefined && (issuerUf || activeUf) && issuerUf !== activeUf,
  );
  const issuerCrmMismatch = Boolean(
    historical &&
      (!activeCrmDigits || (issuerCrmDigits && issuerCrmDigits !== activeCrmDigits) || ufMismatch),
  );
  const blockDispensingPrint = Boolean(
    historical &&
      (isVoided ||
        issuerCrmMismatch ||
        (historicalValidity &&
          !historicalValidity.isExpired &&
          historicalValidity.requiresDuplicityHitl &&
          !duplicityConfirmed)),
  );
  return { historicalValidity, issuerCrmMismatch, isVoided, blockDispensingPrint };
}

export function resolveHistoricalCopyPolicy(params: {
  isVoided: boolean;
  ehReceita: boolean;
  isExpired: boolean;
  blockDispensingPrint: boolean;
}) {
  const { isVoided, ehReceita, isExpired, blockDispensingPrint } = params;
  const historicalNotice = isVoided
    ? "[CÓPIA DE PRONTUÁRIO — ATENDIMENTO ANULADO / SEM VALOR CLÍNICO OU PARA DISPENSAÇÃO]"
    : ehReceita && isExpired
      ? "[CÓPIA DE PRONTUÁRIO — RECEITA VENCIDA / SEM VALOR PARA DISPENSAÇÃO]"
      : undefined;
  const blockCopy = blockDispensingPrint || isVoided;
  const blockWhatsApp = blockCopy || (ehReceita && isExpired);
  return { historicalNotice, blockCopy, blockWhatsApp };
}

const SHEET_WATERMARK_STYLE: React.CSSProperties = {
  border: "1.5px solid #991B1B",
  backgroundColor: "#FEF2F2",
  color: "#991B1B",
  padding: "6px 10px",
  marginBottom: "8px",
  fontSize: "10.5px",
  fontWeight: 700,
  textAlign: "center",
  letterSpacing: "0.04em",
};

export const ExpiredHistoricalSheetWatermark: React.FC = () => (
  <div style={SHEET_WATERMARK_STYLE}>
    CÓPIA DE PRONTUÁRIO — RECEITA VENCIDA / SEM VALOR PARA DISPENSAÇÃO
  </div>
);

export const VoidedHistoricalSheetWatermark: React.FC<{ reason?: string }> = ({ reason }) => (
  <div style={SHEET_WATERMARK_STYLE}>
    <div>CÓPIA DE PRONTUÁRIO — ATENDIMENTO ANULADO / SEM VALOR CLÍNICO OU PARA DISPENSAÇÃO</div>
    {reason?.trim() ? (
      <div style={{ fontSize: "9.5px", fontWeight: 600, marginTop: "2px" }}>
        Motivo: {reason.trim()}
      </div>
    ) : null}
  </div>
);

export interface HistoricalReprintGuardBannerProps {
  dateIso?: string;
  doctorName?: string;
  doctorCrm?: string;
  validity: HistoricalValiditySummary;
  isVoided?: boolean;
  voidReason?: string;
  issuerCrmMismatch: boolean;
  duplicityConfirmed: boolean;
  onToggleDuplicityConfirmed: (checked: boolean) => void;
  hasHistoricalEditorDoc: boolean;
  viewingHistoricalEditorDoc: boolean;
  onToggleViewHistoricalEditorDoc: () => void;
}

export const HistoricalReprintGuardBanner: React.FC<HistoricalReprintGuardBannerProps> = ({
  dateIso,
  doctorName,
  doctorCrm,
  validity,
  isVoided = false,
  voidReason,
  issuerCrmMismatch,
  duplicityConfirmed,
  onToggleDuplicityConfirmed,
  hasHistoricalEditorDoc,
  viewingHistoricalEditorDoc,
  onToggleViewHistoricalEditorDoc,
}) => {
  return (
    <div className="no-print space-y-2.5">
      <div className="rounded-2xl border border-[var(--border-medium)] bg-[var(--surface-card-lit)] p-3.5 sm:p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--ink-primary)]">
            <Icon name="history" size={18} className="text-[var(--ink-clinical)]" />
            <span>
              2ª Via de Prontuário Histórico {dateIso ? `(${dateIso})` : ""}{" "}
              {doctorName ? `— Emitido por ${doctorName}` : ""}
              {doctorCrm ? ` (CRM ${doctorCrm})` : ""}
            </span>
          </div>

          {hasHistoricalEditorDoc && (
            <button
              type="button"
              onClick={onToggleViewHistoricalEditorDoc}
              className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                viewingHistoricalEditorDoc ? "btn-tactile-primary" : "btn-tactile-secondary"
              }`}
            >
              {viewingHistoricalEditorDoc ? "Ver Folha Estruturada" : "Ver Documento A4 Salvo"}
            </button>
          )}
        </div>

        {isVoided && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--status-danger)] bg-[var(--accent-rose-subtle)] p-2.5 text-xs text-[var(--status-danger)] font-semibold space-y-1"
          >
            <div className="flex items-center gap-1.5">
              <Icon name="warning" size={16} />
              <span>
                CÓPIA DE PRONTUÁRIO — ATENDIMENTO ANULADO / SEM VALOR CLÍNICO OU PARA DISPENSAÇÃO
              </span>
            </div>
            {voidReason?.trim() ? (
              <p className="font-normal">Motivo da anulação: {voidReason.trim()}</p>
            ) : null}
          </div>
        )}

        {!isVoided && validity.isExpired && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--status-danger)] bg-[var(--accent-rose-subtle)] p-2.5 text-xs text-[var(--status-danger)] font-semibold space-y-1"
          >
            <div className="flex items-center gap-1.5">
              <Icon name="warning" size={16} />
              <span>CÓPIA DE PRONTUÁRIO — RECEITA VENCIDA / SEM VALOR PARA DISPENSAÇÃO</span>
            </div>
            {validity.expiryReasons.map((r) => (
              <p key={r} className="font-normal">
                {r}
              </p>
            ))}
          </div>
        )}

        {issuerCrmMismatch && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--status-danger)] bg-[var(--accent-rose-subtle)] p-2.5 text-xs text-[var(--status-danger)] font-semibold flex items-center gap-1.5"
          >
            <Icon name="warning" size={16} />
            <span>
              Emissão bloqueada: o CRM do emissor original diverge do perfil médico ativo (modo
              somente visualização).
            </span>
          </div>
        )}

        {!isVoided &&
          !validity.isExpired &&
          !issuerCrmMismatch &&
          validity.requiresDuplicityHitl && (
            <label className="flex items-start gap-2 rounded-xl border border-[var(--accent-amber-border)] bg-[var(--accent-amber-subtle)] p-2.5 text-xs text-[var(--ink-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={duplicityConfirmed}
                onChange={(e) => onToggleDuplicityConfirmed(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                <strong>Confirmação HITL de 2ª via:</strong> confirmo que esta reimpressão de
                antimicrobiano/controlado destina-se apenas ao registro/extravio comprovado e não
                gerará duplicidade de dispensação.
              </span>
            </label>
          )}
      </div>
    </div>
  );
};
