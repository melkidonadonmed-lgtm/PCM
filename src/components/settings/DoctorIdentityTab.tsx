import type React from "react";
import { useEffect, useRef, useState } from "react";
import type { DoctorProfile } from "../../types";
import { Icon } from "../Icon";

const ESTADOS_BR = [
  "AC",
  "AL",
  "AP",
  "AM",
  "BA",
  "CE",
  "DF",
  "ES",
  "GO",
  "MA",
  "MT",
  "MS",
  "MG",
  "PA",
  "PB",
  "PR",
  "PE",
  "PI",
  "RJ",
  "RN",
  "RS",
  "RO",
  "RR",
  "SC",
  "SP",
  "SE",
  "TO",
] as const;

interface DoctorIdentityTabProps {
  doctor: DoctorProfile;
  onSaveDoctor: (doctor: DoctorProfile) => void;
  onSavedFeedback: (msg: string) => void;
}

export const DoctorIdentityTab: React.FC<DoctorIdentityTabProps> = ({
  doctor,
  onSaveDoctor,
  onSavedFeedback,
}) => {
  const nameInputRef = useRef<HTMLInputElement>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [formData, setFormData] = useState<DoctorProfile>({
    name: doctor?.name || "",
    crm: doctor?.crm || "",
    crmState: doctor?.crmState || "SP",
    specialty: doctor?.specialty || "Clínica Médica",
    rqe: doctor?.rqe || "",
    cityState: doctor?.cityState || "",
    phone: doctor?.phone || "",
    email: doctor?.email || "",
    cpf: doctor?.cpf || "",
    cns: doctor?.cns || "",
  });

  useEffect(() => {
    setFormData({
      name: doctor?.name || "",
      crm: doctor?.crm || "",
      crmState: doctor?.crmState || "SP",
      specialty: doctor?.specialty || "Clínica Médica",
      rqe: doctor?.rqe || "",
      cityState: doctor?.cityState || "",
      phone: doctor?.phone || "",
      email: doctor?.email || "",
      cpf: doctor?.cpf || "",
      cns: doctor?.cns || "",
    });
  }, [doctor]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.crm.trim()) {
      setValidationError("Informe pelo menos o nome completo e o número do CRM.");
      nameInputRef.current?.focus();
      return;
    }
    setValidationError(null);
    onSaveDoctor({
      ...doctor,
      ...formData,
      name: formData.name.trim(),
      crm: formData.crm.trim(),
      crmState: (formData.crmState || "SP").trim().toUpperCase(),
      specialty: formData.specialty.trim(),
      rqe: formData.rqe?.trim() || "",
      cityState: formData.cityState.trim(),
      phone: formData.phone.trim(),
      email: formData.email.trim(),
      cpf: formData.cpf?.trim() || "",
      cns: formData.cns?.trim() || "",
      updatedAt: Date.now(),
    });
    onSavedFeedback("Dados do médico salvos.");
  };

  const handleClear = () => {
    setFormData({
      name: "",
      crm: "",
      crmState: "SP",
      specialty: "",
      rqe: "",
      cityState: "",
      phone: "",
      email: "",
      cpf: "",
      cns: "",
    });
    setValidationError(null);
  };

  const inputClass =
    "w-full min-h-[44px] px-3 py-2 text-xs rounded-xl bg-[var(--surface-inset)] border border-[var(--border-control)] text-[var(--ink-primary)] outline-none focus:border-[var(--accent-focus)] focus:ring-2 focus:ring-[var(--accent-focus)]/20";
  const labelClass = "block text-xs font-semibold text-[var(--ink-secondary)] mb-1";

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="p-3 rounded-xl bg-[var(--surface-card-lit)] border border-[var(--hairline)] text-xs text-[var(--ink-secondary)] flex items-start gap-2">
        <Icon
          name="verified_user"
          size={16}
          className="text-[var(--ink-clinical)] shrink-0 mt-0.5"
        />
        <span>
          Estes dados identificam o prescritor na assinatura, no quadro do emitente (Portaria 344/98
          e RDC 471/2021) e nos formulários SUS. Nome da unidade, endereço e timbre ficam em{" "}
          <strong>Locais &amp; Timbre</strong>.
        </span>
      </div>

      {validationError && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-[var(--surface-card-lit)] border border-[var(--hairline)] border-l-[3px] border-l-[var(--status-danger)] text-xs font-medium text-[var(--ink-primary)] flex items-center gap-2"
        >
          <Icon name="warning" size={16} className="text-[var(--status-danger)] shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-7">
          <label htmlFor="cfg-doc-name" className={labelClass}>
            Nome completo do médico *
          </label>
          <input
            ref={nameInputRef}
            id="cfg-doc-name"
            type="text"
            value={formData.name}
            onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
            placeholder="Ex.: Dra. Helena Costa"
            className={inputClass}
          />
        </div>

        <div className="sm:col-span-3">
          <label htmlFor="cfg-doc-crm" className={labelClass}>
            CRM *
          </label>
          <input
            id="cfg-doc-crm"
            type="text"
            value={formData.crm}
            onChange={(e) => setFormData((prev) => ({ ...prev, crm: e.target.value }))}
            placeholder="Ex.: 123456"
            className={inputClass}
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="cfg-doc-uf" className={labelClass}>
            UF
          </label>
          <select
            id="cfg-doc-uf"
            value={formData.crmState}
            onChange={(e) => setFormData((prev) => ({ ...prev, crmState: e.target.value }))}
            className={inputClass}
          >
            {ESTADOS_BR.map((uf) => (
              <option key={uf} value={uf}>
                {uf}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-6">
          <label htmlFor="cfg-doc-specialty" className={labelClass}>
            Especialidade
          </label>
          <input
            id="cfg-doc-specialty"
            type="text"
            value={formData.specialty}
            onChange={(e) => setFormData((prev) => ({ ...prev, specialty: e.target.value }))}
            placeholder="Ex.: Clínica Médica / MFC"
            className={inputClass}
          />
        </div>

        <div className="sm:col-span-3">
          <label htmlFor="cfg-doc-rqe" className={labelClass}>
            RQE (opcional)
          </label>
          <input
            id="cfg-doc-rqe"
            type="text"
            value={formData.rqe || ""}
            onChange={(e) => setFormData((prev) => ({ ...prev, rqe: e.target.value }))}
            placeholder="Ex.: 12345"
            className={inputClass}
          />
        </div>

        <div className="sm:col-span-3">
          <label htmlFor="cfg-doc-city" className={labelClass}>
            Cidade / UF padrão
          </label>
          <input
            id="cfg-doc-city"
            type="text"
            value={formData.cityState}
            onChange={(e) => setFormData((prev) => ({ ...prev, cityState: e.target.value }))}
            placeholder="Ex.: São Paulo - SP"
            className={inputClass}
          />
        </div>

        <div className="sm:col-span-4">
          <label htmlFor="cfg-doc-phone" className={labelClass}>
            Telefone profissional
          </label>
          <input
            id="cfg-doc-phone"
            type="tel"
            value={formData.phone}
            onChange={(e) => setFormData((prev) => ({ ...prev, phone: e.target.value }))}
            placeholder="(00) 00000-0000"
            className={inputClass}
          />
        </div>

        <div className="sm:col-span-4">
          <label htmlFor="cfg-doc-email" className={labelClass}>
            E-mail profissional
          </label>
          <input
            id="cfg-doc-email"
            type="email"
            value={formData.email}
            onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
            placeholder="medico@dominio.com.br"
            className={inputClass}
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="cfg-doc-cpf" className={labelClass}>
            CPF (SUS/LME)
          </label>
          <input
            id="cfg-doc-cpf"
            type="text"
            value={formData.cpf || ""}
            onChange={(e) => setFormData((prev) => ({ ...prev, cpf: e.target.value }))}
            placeholder="000.000.000-00"
            className={inputClass}
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="cfg-doc-cns" className={labelClass}>
            CNS médico
          </label>
          <input
            id="cfg-doc-cns"
            type="text"
            value={formData.cns || ""}
            onChange={(e) => setFormData((prev) => ({ ...prev, cns: e.target.value }))}
            placeholder="15 dígitos"
            className={inputClass}
          />
        </div>
      </div>

      <div className="pt-3 border-t border-[var(--hairline)] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleClear}
          className="chip-neutral touch-target min-h-[44px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <Icon name="delete" size={16} />
          <span>Limpar campos</span>
        </button>

        <button
          type="submit"
          className="btn-tactile-primary touch-target min-h-[44px] px-5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Icon name="check" size={16} />
          <span>Salvar dados do médico</span>
        </button>
      </div>
    </form>
  );
};
