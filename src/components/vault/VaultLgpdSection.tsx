import type React from "react";
import { useEffect, useState } from "react";
import { useOptionalPatientsWorkspace } from "../../contexts/PatientsWorkspaceContext";
import { lgpdConsentService } from "../../services/lgpdConsentService";
import {
  type VaultPublicSnapshot,
  vaultSessionManager,
} from "../../services/vault/vaultSessionManager";
import { Icon } from "../Icon";
import { Badge } from "../ui/Badge";
import { ToggleSwitch } from "../ui/ToggleSwitch";

export interface VaultPasswordInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  showPass: boolean;
  onToggleShow?: () => void;
  minLength?: number;
}

export const VaultPasswordInput: React.FC<VaultPasswordInputProps> = ({
  id,
  label,
  value,
  onChange,
  placeholder,
  showPass,
  onToggleShow,
  minLength,
}) => (
  <div className="space-y-1">
    <label htmlFor={id} className="block text-xs font-semibold text-[var(--ink-secondary)]">
      {label}
    </label>
    <div className="relative">
      <input
        id={id}
        type={showPass ? "text" : "password"}
        required
        minLength={minLength}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className={`tactile-input w-full min-h-[44px] pl-3 rounded-xl text-xs ${onToggleShow ? "pr-12" : "pr-3"}`}
      />
      {onToggleShow && (
        <button
          type="button"
          onClick={onToggleShow}
          aria-label={showPass ? "Ocultar senha" : "Mostrar senha"}
          className="absolute right-0 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
        >
          <Icon name={showPass ? "visibility_off" : "visibility"} size={18} />
        </button>
      )}
    </div>
  </div>
);

export interface VaultAutoSyncSwitchProps {
  id: string;
  checked: boolean;
  onToggle: () => void;
  compactDescription?: boolean;
}

export const VaultAutoSyncSwitch: React.FC<VaultAutoSyncSwitchProps> = ({
  id,
  checked,
  onToggle,
  compactDescription = false,
}) => (
  <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl border border-[var(--hairline)] bg-[var(--bg-app)]">
    <div className="flex items-center gap-2 min-w-0">
      <Icon name="sync" size={16} className="text-[var(--ink-clinical)] shrink-0" />
      <div className="min-w-0">
        <label
          htmlFor={id}
          className="text-xs font-bold text-[var(--text-main)] block cursor-pointer"
        >
          Sincronização Automática{compactDescription ? "" : " do Cofre"}
        </label>
        <span className="text-[11px] text-[var(--ink-muted)] block">
          {checked
            ? compactDescription
              ? "Sincroniza em segundo plano"
              : "Sincroniza alterações automaticamente enquanto o cofre estiver desbloqueado"
            : compactDescription
              ? "Sincronização apenas manual"
              : "Sincronização apenas manual pelo botão Sincronizar Agora"}
        </span>
      </div>
    </div>
    <ToggleSwitch
      id={id}
      checked={checked}
      onChange={onToggle}
      statusText={checked ? "Ligado (ON)" : "Desligado (OFF)"}
    />
  </div>
);

export interface VaultLgpdSectionProps {
  isCloudAuthenticated: boolean;
  sharedComputerMode: boolean;
  vaultE2eeSync: boolean;
  onChangeVaultE2eeSync: (enabled: boolean) => void;
  vaultAutoSync?: boolean;
  onChangeVaultAutoSync?: (enabled: boolean) => void;
  keepLocalPhiOnTrustedDevice: boolean;
  onChangeKeepLocalPhiOnTrustedDevice: (keep: boolean) => void;
  onOpenVaultModal: () => void;
}

export const VaultLgpdSection: React.FC<VaultLgpdSectionProps> = ({
  isCloudAuthenticated,
  sharedComputerMode,
  vaultE2eeSync,
  onChangeVaultE2eeSync,
  vaultAutoSync,
  onChangeVaultAutoSync,
  keepLocalPhiOnTrustedDevice,
  onChangeKeepLocalPhiOnTrustedDevice,
  onOpenVaultModal,
}) => {
  const patientsWs = useOptionalPatientsWorkspace();
  const [vaultSnap, setVaultSnap] = useState<VaultPublicSnapshot>(() =>
    vaultSessionManager.getSnapshot(),
  );
  const [fallbackAutoSync, setFallbackAutoSync] = useState<boolean>(() =>
    Boolean(lgpdConsentService.loadConsent().vaultAutoSync),
  );

  useEffect(() => vaultSessionManager.subscribe(setVaultSnap), []);

  const effectiveAutoSync = vaultAutoSync ?? fallbackAutoSync;
  const handleToggleAutoSync = () => {
    const next = !effectiveAutoSync;
    if (onChangeVaultAutoSync) {
      onChangeVaultAutoSync(next);
    } else {
      setFallbackAutoSync(next);
      lgpdConsentService.saveConsent({ vaultAutoSync: next }, { markConsentedNow: false });
    }
  };

  const stateBadge = !vaultE2eeSync
    ? { label: "Modo Local-Only", tone: "neutral" as const }
    : vaultSnap.status === "unlocked" || vaultSnap.status === "syncing"
      ? { label: "Cofre E2EE Desbloqueado", tone: "clinical" as const }
      : { label: "Cofre E2EE Bloqueado", tone: "warning" as const };

  return (
    <div className="p-3.5 sm:p-4 rounded-2xl border border-[var(--border-medium)] bg-[var(--surface-card-lit)] space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon name="lock" size={16} className="text-[var(--ink-clinical)]" />
          <label
            htmlFor="switch-vault-e2ee-sync"
            className="text-xs sm:text-sm font-bold text-[var(--text-main)] cursor-pointer"
          >
            Cofre Clínico E2EE Zero-Knowledge (Opcional)
          </label>
          <Badge tone={stateBadge.tone}>{stateBadge.label}</Badge>
        </div>

        <ToggleSwitch
          id="switch-vault-e2ee-sync"
          checked={vaultE2eeSync && isCloudAuthenticated}
          disabled={!isCloudAuthenticated}
          onChange={onChangeVaultE2eeSync}
          srLabel="Ativar Cofre E2EE Zero-Knowledge"
        />
      </div>

      <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
        {vaultE2eeSync && isCloudAuthenticated
          ? "Seus pacientes, atendimentos e leitos são cifrados no navegador (AES-GCM-256 + PBKDF2 600k) antes de sair do dispositivo. O servidor armazena apenas ciphertext ilegível e nunca possui sua senha."
          : "Por padrão, dados clínicos de pacientes permanecem exclusivamente neste navegador (Local-Only). Faça login com Google e ative este interruptor para sincronizar via Cofre E2EE."}
      </p>

      {vaultE2eeSync && isCloudAuthenticated && (
        <div className="space-y-2.5 pt-1">
          <VaultAutoSyncSwitch
            id="switch-vault-auto-sync"
            checked={effectiveAutoSync}
            onToggle={handleToggleAutoSync}
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            {!sharedComputerMode && (
              <label className="inline-flex items-center gap-2 min-h-[44px] text-xs text-[var(--ink-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={keepLocalPhiOnTrustedDevice}
                  onChange={(e) => onChangeKeepLocalPhiOnTrustedDevice(e.target.checked)}
                />
                <span>Manter cache local no navegador ao sair (apenas dispositivo pessoal)</span>
              </label>
            )}

            {patientsWs && (
              <button
                type="button"
                onClick={onOpenVaultModal}
                className="btn-tactile-secondary min-h-[44px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Icon name="verified_user" size={15} className="text-[var(--ink-clinical)]" />
                <span>Configurar / Desbloquear Cofre</span>
              </button>
            )}
          </div>
        </div>
      )}

      <p className="text-[11px] text-[var(--ink-muted)] leading-snug">
        Aviso CFM nº 1.821/2007: o PresCMed é ferramenta auxiliar local e não substitui Prontuário
        Eletrônico certificado SBIS/NGS2. Em computadores compartilhados, o navegador mantém cópia
        em IndexedDB durante o uso — sempre clique em &ldquo;Encerrar plantão em computador
        compartilhado&rdquo;.
      </p>
    </div>
  );
};

export interface VaultRecoveryKeyCardProps {
  recoveryKey: string;
  recoveryAck: boolean;
  copyStatus: "idle" | "copied" | "error";
  onCopyKey: () => void;
  onChangeAck: (checked: boolean) => void;
  onContinue: () => void;
}

export const VaultRecoveryKeyCard: React.FC<VaultRecoveryKeyCardProps> = ({
  recoveryKey,
  recoveryAck,
  copyStatus,
  onCopyKey,
  onChangeAck,
  onContinue,
}) => (
  <div className="space-y-3">
    <div className="rounded-xl border border-[var(--accent-amber-border)] bg-[var(--accent-amber-subtle)] p-3 text-xs space-y-2.5">
      <p className="font-bold text-[var(--ink-primary)]">
        Sua Chave de Recuperação Única (Zero-Knowledge):
      </p>
      <code className="block break-all font-mono text-xs p-2 rounded-lg bg-[var(--surface-card)] border border-[var(--hairline)]">
        {recoveryKey}
      </code>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onCopyKey}
          className="btn-tactile-secondary min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          {copyStatus === "copied" ? (
            <Icon name="check" size={15} />
          ) : (
            <Icon name="content_copy" size={15} />
          )}
          <span>Copiar chave</span>
        </button>
        <span
          role="status"
          aria-live="polite"
          className="text-xs font-semibold text-[var(--ink-clinical)]"
        >
          {copyStatus === "copied"
            ? "Chave copiada!"
            : copyStatus === "error"
              ? "Não foi possível copiar automaticamente."
              : ""}
        </span>
      </div>
    </div>
    <label className="flex items-center gap-2.5 min-h-[44px] text-xs text-[var(--ink-primary)] cursor-pointer">
      <input
        type="checkbox"
        checked={recoveryAck}
        onChange={(e) => onChangeAck(e.target.checked)}
      />
      <span>Confirmo que salvei esta Chave de Recuperação em local seguro fora do sistema.</span>
    </label>
    <button
      type="button"
      disabled={!recoveryAck}
      onClick={onContinue}
      className="btn-tactile-primary w-full min-h-[44px] rounded-xl text-xs font-bold cursor-pointer disabled:opacity-45"
    >
      Continuar para o Cofre
    </button>
  </div>
);
