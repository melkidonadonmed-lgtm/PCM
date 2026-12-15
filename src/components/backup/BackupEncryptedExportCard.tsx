import type React from "react";
import { useState } from "react";
import { Icon } from "../Icon";

interface BackupEncryptedExportCardProps {
  contextsCount: number;
  templatesCount: number;
  patientsCount: number;
  encountersCount?: number;
  isExporting: boolean;
  onExportEncrypted: (passphrase: string) => Promise<void>;
  onExportPlain: () => Promise<void>;
  exportFeedback: string | null;
}

export const BackupEncryptedExportCard: React.FC<BackupEncryptedExportCardProps> = ({
  contextsCount,
  templatesCount,
  patientsCount,
  encountersCount = 0,
  isExporting,
  onExportEncrypted,
  onExportPlain,
  exportFeedback,
}) => {
  const [passphrase, setPassphrase] = useState("");
  const [passConfirm, setPassConfirm] = useState("");
  const [localErr, setLocalErr] = useState<string | null>(null);

  const handleEncryptedSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalErr(null);
    if (passphrase.length < 8) {
      setLocalErr("Defina uma senha com pelo menos 8 caracteres para cifrar o arquivo.");
      return;
    }
    if (passphrase !== passConfirm) {
      setLocalErr("As senhas informadas não conferem.");
      return;
    }
    await onExportEncrypted(passphrase);
    setPassphrase("");
    setPassConfirm("");
  };

  return (
    <div className="p-4 sm:p-5 rounded-2xl border border-[var(--hairline)] bg-[var(--bg-app)] shadow-tactile-sm space-y-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div>
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Icon name="lock" size={16} className="text-[var(--ink-clinical)]" />
            <span>1. Exportar Backup Completo (v3)</span>
          </h3>
          <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
            Inclui locais, modelos, pacientes, histórico clínico e leitos. Recomendado exportar
            cifrado (<code className="font-mono">.pcm.enc.json</code>) com AES-GCM-256.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0 text-xs font-bold clinical-tabular-nums">
          <span className="px-2 py-1 rounded-lg bg-[var(--surface-chip-muted)] border border-[var(--hairline)]">
            {contextsCount} locais
          </span>
          <span className="px-2 py-1 rounded-lg bg-[var(--surface-chip-muted)] border border-[var(--hairline)]">
            {templatesCount} modelos
          </span>
          <span className="px-2 py-1 rounded-lg bg-[var(--surface-chip-muted)] border border-[var(--hairline)]">
            {patientsCount} pacientes
          </span>
          <span className="px-2 py-1 rounded-lg bg-[var(--surface-chip-muted)] border border-[var(--hairline)]">
            {encountersCount} atendimentos
          </span>
        </div>
      </div>

      <form onSubmit={(e) => void handleEncryptedSubmit(e)} className="space-y-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="password"
            minLength={8}
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            placeholder="Senha do backup (mín. 8 caracteres)"
            aria-label="Senha do backup criptografado"
            className="tactile-input w-full min-h-[44px] px-3 rounded-xl text-xs"
          />
          <input
            type="password"
            minLength={8}
            value={passConfirm}
            onChange={(e) => setPassConfirm(e.target.value)}
            placeholder="Confirme a senha"
            aria-label="Confirmar senha do backup"
            className="tactile-input w-full min-h-[44px] px-3 rounded-xl text-xs"
          />
        </div>

        {localErr && (
          <p role="alert" className="text-xs font-semibold text-[var(--status-danger)]">
            {localErr}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="submit"
            disabled={isExporting}
            className="btn-tactile-primary min-h-[44px] px-4 py-2 text-xs font-bold rounded-xl inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Icon name="lock" size={15} />
            <span>Exportar Criptografado (.pcm.enc.json)</span>
          </button>

          <button
            type="button"
            disabled={isExporting}
            onClick={() => void onExportPlain()}
            className="btn-tactile-secondary min-h-[44px] px-3.5 py-2 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            title="Arquivo sem senha (evite armazenar em nuvem não criptografada se houver dados de pacientes)"
          >
            <Icon name="warning" size={14} className="text-[var(--icon-warning)]" />
            <span>Exportar Sem Senha (.pcm.json)</span>
          </button>
        </div>
      </form>

      {exportFeedback && (
        <div className="text-xs text-[var(--ink-clinical)] font-semibold flex items-center gap-1.5">
          <Icon name="check_circle" size={15} />
          <span>{exportFeedback}</span>
        </div>
      )}
    </div>
  );
};
