import type React from "react";
import { useEffect, useRef, useState } from "react";
import { useOptionalPatientsWorkspace } from "../../contexts/PatientsWorkspaceContext";
import { useModalAccessibility } from "../../hooks/useModalAccessibility";
import type { DoctorUserProfile } from "../../services/cloud/cloudAuthService";
import { lgpdConsentService } from "../../services/lgpdConsentService";
import {
  type VaultPublicSnapshot,
  vaultSessionManager,
} from "../../services/vault/vaultSessionManager";
import { vaultSyncService } from "../../services/vault/vaultSyncService";
import { Icon } from "../Icon";
import { VaultAutoSyncSwitch, VaultPasswordInput } from "./VaultLgpdSection";

export interface VaultSetupUnlockModalProps {
  isOpen: boolean;
  onClose: () => void;
  cloudUser: DoctorUserProfile | null;
}

export const VaultSetupUnlockModal: React.FC<VaultSetupUnlockModalProps> = ({
  isOpen,
  onClose,
  cloudUser,
}) => {
  const patientsWs = useOptionalPatientsWorkspace();
  const dialogRef = useRef<HTMLDivElement>(null);
  const [snap, setSnap] = useState<VaultPublicSnapshot>(() => vaultSessionManager.getSnapshot());
  const [autoSync, setAutoSync] = useState(() =>
    Boolean(lgpdConsentService.loadConsent().vaultAutoSync),
  );
  const [mode, setMode] = useState<"checking" | "unconfigured" | "locked" | "unlocked">("checking");
  const [passphrase, setPassphrase] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [recoveryInput, setRecoveryInput] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [recoveryKey, setRecoveryKey] = useState<string | null>(null);
  const [recoveryAck, setRecoveryAck] = useState(false);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">("idle");
  const [unlockedViaRecovery, setUnlockedViaRecovery] = useState(false);
  const [showRotate, setShowRotate] = useState(false);
  const [rotateKey, setRotateKey] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirmNewPass, setConfirmNewPass] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const canCloseSafely = !recoveryKey || recoveryAck;

  const clearSecrets = () => {
    setPassphrase("");
    setConfirmPass("");
    setRecoveryInput("");
    setRotateKey("");
    setNewPass("");
    setConfirmNewPass("");
    setUnlockedViaRecovery(false);
    setShowRotate(false);
    setCopyStatus("idle");
  };

  const handleRequestClose = () => {
    if (!canCloseSafely) {
      setErrorMsg("Confirme que salvou a Chave de Recuperação antes de fechar.");
      return;
    }
    clearSecrets();
    onClose();
  };

  useModalAccessibility({ isOpen, onClose: handleRequestClose, containerRef: dialogRef });
  useEffect(() => vaultSessionManager.subscribe(setSnap), []);
  useEffect(() => lgpdConsentService.subscribe((p) => setAutoSync(Boolean(p.vaultAutoSync))), []);

  useEffect(() => {
    if (!isOpen || !cloudUser?.uid) return;
    let active = true;
    setErrorMsg(null);
    setFeedback(null);
    setConfirmDelete(false);
    setCopyStatus("idle");
    setAutoSync(Boolean(lgpdConsentService.loadConsent().vaultAutoSync));
    setMode("checking");
    vaultSyncService
      .checkVaultStatus(cloudUser.uid)
      .then((s) => {
        if (active) setMode(s);
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(err instanceof Error ? err.message : "Erro ao verificar Cofre E2EE.");
          setMode("locked");
        }
      });
    return () => {
      active = false;
    };
  }, [isOpen, cloudUser?.uid]);

  if (!isOpen) return null;

  const runBusy = async (fn: () => Promise<void>, fallbackErr: string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await fn();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : fallbackErr);
    } finally {
      setBusy(false);
    }
  };

  const handleCopyKey = async () => {
    if (!recoveryKey) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard indisponível");
      await navigator.clipboard.writeText(recoveryKey);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("error");
    }
  };

  const handleSetup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloudUser?.uid) return;
    if (passphrase.length < 10)
      return setErrorMsg("Use uma senha-mestra com pelo menos 10 caracteres.");
    if (passphrase !== confirmPass) return setErrorMsg("As senhas informadas não conferem.");
    void runBusy(async () => {
      const { recoveryKeyFormatted } = await vaultSyncService.setupNewVault(
        cloudUser.uid,
        passphrase,
      );
      setRecoveryKey(recoveryKeyFormatted);
      setRecoveryAck(false);
      setCopyStatus("idle");
      setPassphrase("");
      setConfirmPass("");
      setMode("unlocked");
      setFeedback("Cofre E2EE criado! Guarde sua Chave de Recuperação antes de continuar.");
    }, "Falha ao criar Cofre E2EE.");
  };

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloudUser?.uid) return;
    void runBusy(async () => {
      if (useRecovery) {
        const keyUsed = recoveryInput.trim();
        await vaultSyncService.unlockWithRecoveryKey(cloudUser.uid, keyUsed);
        setRotateKey(keyUsed);
        setRecoveryInput("");
        setUnlockedViaRecovery(true);
        setShowRotate(true);
        setFeedback(
          "Cofre desbloqueado via Chave de Recuperação. Redefina sua senha-mestra abaixo.",
        );
      } else {
        await vaultSyncService.unlockWithPassphrase(cloudUser.uid, passphrase);
        setPassphrase("");
        setUnlockedViaRecovery(false);
        setShowRotate(false);
        setFeedback("Cofre desbloqueado em memória. Clique em Sincronizar Agora para mesclar.");
      }
      setMode("unlocked");
    }, "Credencial incorreta.");
  };

  const handleRotate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloudUser?.uid) return;
    if (!rotateKey.trim()) return setErrorMsg("Informe sua Chave de Recuperação.");
    if (newPass.length < 10)
      return setErrorMsg("Use uma nova senha-mestra com pelo menos 10 caracteres.");
    if (newPass !== confirmNewPass) return setErrorMsg("As novas senhas informadas não conferem.");
    void runBusy(async () => {
      await vaultSyncService.resetPassphraseWithRecoveryKey(cloudUser.uid, rotateKey, newPass);
      setRotateKey("");
      setNewPass("");
      setConfirmNewPass("");
      setUnlockedViaRecovery(false);
      setShowRotate(false);
      setFeedback("Nova senha-mestra salva com sucesso no Cofre E2EE!");
    }, "Falha ao redefinir senha-mestra.");
  };

  const handleSyncNow = () => {
    if (!cloudUser?.uid) return;
    void runBusy(async () => {
      const res = await vaultSyncService.syncNow(cloudUser.uid);
      await patientsWs?.reloadPatientsAndQueue();
      const warn = res.warnings.length > 0 ? ` (${res.warnings.length} aviso(s) isolado(s))` : "";
      setFeedback(`Sincronizado E2EE: ${res.pushed} enviados, ${res.pulled} recebidos.${warn}`);
    }, "Erro ao sincronizar Cofre.");
  };

  const handleDeleteCloud = () => {
    if (!cloudUser?.uid) return;
    void runBusy(async () => {
      await vaultSyncService.deleteCloudVault(cloudUser.uid);
      setConfirmDelete(false);
      setRecoveryKey(null);
      clearSecrets();
      setMode("unconfigured");
      setFeedback("Cofre na nuvem eliminado com sucesso (seus dados locais foram preservados).");
    }, "Erro ao eliminar cofre na nuvem.");
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="vault-modal-title"
      className="fixed inset-0 z-[1150] flex items-center justify-center p-4 bg-[var(--modal-scrim-bg)] animate-backdrop-fade no-print"
    >
      <div
        ref={dialogRef}
        className="tactile-modal modal-content rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-5 space-y-4 modal-surface-spring custom-scrollbar"
      >
        <div className="flex items-center justify-between pb-2.5 border-b border-[var(--hairline)]">
          <div className="flex items-center gap-2">
            <Icon name="shield" size={20} className="text-[var(--ink-clinical)]" />
            <h3
              id="vault-modal-title"
              className="text-sm sm:text-base font-bold text-[var(--ink-primary)]"
            >
              Cofre Clínico E2EE Zero-Knowledge
            </h3>
          </div>
          <button
            type="button"
            aria-disabled={!canCloseSafely}
            onClick={handleRequestClose}
            aria-label="Fechar janela do Cofre E2EE"
            className={`btn-tactile-icon touch-target ${!canCloseSafely ? "opacity-50" : ""}`}
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        {!cloudUser?.uid ? (
          <p className="text-xs text-[var(--ink-secondary)]">
            Faça login com Google na barra lateral para configurar ou sincronizar seu Cofre E2EE.
          </p>
        ) : mode === "checking" ? (
          <p className="text-xs text-[var(--ink-muted)]">Verificando cofre na nuvem...</p>
        ) : recoveryKey ? (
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
                  onClick={() => void handleCopyKey()}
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
                onChange={(e) => {
                  setRecoveryAck(e.target.checked);
                  if (e.target.checked) setErrorMsg(null);
                }}
              />
              <span>
                Confirmo que salvei esta Chave de Recuperação em local seguro fora do sistema.
              </span>
            </label>
            <button
              type="button"
              disabled={!recoveryAck}
              onClick={() => {
                setRecoveryKey(null);
                setErrorMsg(null);
                setFeedback("Cofre pronto! Clique em Sincronizar Agora ou ative o Auto-Sync.");
              }}
              className="btn-tactile-primary w-full min-h-[44px] rounded-xl text-xs font-bold cursor-pointer disabled:opacity-45"
            >
              Continuar para o Cofre
            </button>
          </div>
        ) : mode === "unconfigured" ? (
          <form onSubmit={handleSetup} className="space-y-3">
            <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
              Defina uma senha-mestra forte (mín. 10 caracteres). Ela cifra localmente sua chave de
              dados com PBKDF2-SHA-256 (600.000 iterações) e nunca é enviada aos servidores.
            </p>
            <VaultPasswordInput
              id="vault-setup-pass"
              label="Senha-mestra do Cofre (mín. 10 caracteres)"
              value={passphrase}
              onChange={setPassphrase}
              placeholder="Ex.: PlantaoSeguro#2026"
              showPass={showPass}
              onToggleShow={() => setShowPass((p) => !p)}
              minLength={10}
            />
            <VaultPasswordInput
              id="vault-setup-confirm"
              label="Confirme a senha-mestra"
              value={confirmPass}
              onChange={setConfirmPass}
              placeholder="Ex.: repita sua senha-mestra"
              showPass={showPass}
              minLength={10}
            />
            <button
              type="submit"
              disabled={busy}
              className="btn-tactile-primary w-full min-h-[44px] rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {busy ? "Gerando chaves PBKDF2 (600k)..." : "Criar Cofre E2EE"}
            </button>
          </form>
        ) : mode === "locked" ? (
          <form onSubmit={handleUnlock} className="space-y-3">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setUseRecovery(false)}
                className={`flex-1 min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer ${!useRecovery ? "btn-tactile-primary" : "btn-tactile-secondary"}`}
              >
                Usar Senha-Mestra
              </button>
              <button
                type="button"
                onClick={() => setUseRecovery(true)}
                className={`flex-1 min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer ${useRecovery ? "btn-tactile-primary" : "btn-tactile-secondary"}`}
              >
                Chave de Recuperação
              </button>
            </div>
            {useRecovery ? (
              <div className="space-y-1">
                <label
                  htmlFor="vault-unlock-recovery"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  Chave de Recuperação (Crockford Base32)
                </label>
                <input
                  id="vault-unlock-recovery"
                  type="text"
                  required
                  value={recoveryInput}
                  onChange={(e) => setRecoveryInput(e.target.value)}
                  placeholder="Ex.: A1B2C-3D4E5-..."
                  aria-label="Chave de Recuperação do Cofre"
                  className="tactile-input w-full min-h-[44px] px-3 rounded-xl text-xs font-mono"
                />
              </div>
            ) : (
              <VaultPasswordInput
                id="vault-unlock-pass"
                label="Senha-mestra do Cofre"
                value={passphrase}
                onChange={setPassphrase}
                placeholder="Ex.: digite sua senha-mestra"
                showPass={showPass}
                onToggleShow={() => setShowPass((p) => !p)}
              />
            )}
            <button
              type="submit"
              disabled={busy}
              className="btn-tactile-primary w-full min-h-[44px] rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {busy ? "Desbloqueando..." : "Desbloquear Cofre"}
            </button>
          </form>
        ) : (
          <div className="space-y-3">
            <div className="rounded-xl border border-[var(--border-clinical-subtle)] bg-[var(--surface-clinical-subtle)] p-3 text-xs flex items-center justify-between gap-2">
              <span className="font-semibold text-[var(--ink-clinical)] flex items-center gap-1.5">
                <Icon name="cloud_done" size={16} />
                <span>Cofre desbloqueado em memória (chave não exportável).</span>
              </span>
              {snap.lastSyncAt && (
                <span className="text-[11px] text-[var(--ink-muted)] clinical-tabular-nums">
                  {new Date(snap.lastSyncAt).toLocaleTimeString("pt-BR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              )}
            </div>

            <VaultAutoSyncSwitch
              id="switch-modal-vault-auto-sync"
              checked={autoSync}
              compactDescription
              onToggle={() => {
                const next = !autoSync;
                setAutoSync(next);
                lgpdConsentService.saveConsent(
                  { vaultE2eeSync: true, vaultAutoSync: next },
                  { markConsentedNow: false },
                );
              }}
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleSyncNow}
                className="btn-tactile-primary flex-1 min-h-[44px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Icon name="sync" size={16} className={busy ? "animate-spin" : ""} />
                <span>{busy ? "Sincronizando..." : "Sincronizar Agora"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  vaultSessionManager.lock("manual");
                  clearSecrets();
                  setMode("locked");
                }}
                className="btn-tactile-secondary min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Icon name="lock" size={15} />
                <span>Bloquear Agora</span>
              </button>
            </div>

            {showRotate ? (
              <form
                onSubmit={handleRotate}
                className="p-3 rounded-xl border border-[var(--border-medium)] bg-[var(--surface-card-lit)] space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--ink-primary)]">
                    {unlockedViaRecovery
                      ? "Redefinir Senha-Mestra (via Recuperação)"
                      : "Alterar Senha-Mestra"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowRotate(false)}
                    className="btn-tactile-secondary min-h-[44px] px-2.5 rounded-lg text-xs cursor-pointer"
                  >
                    Ocultar
                  </button>
                </div>
                {!unlockedViaRecovery && (
                  <div className="space-y-1">
                    <label
                      htmlFor="vault-rotate-recovery"
                      className="block text-xs font-semibold text-[var(--ink-secondary)]"
                    >
                      Chave de Recuperação
                    </label>
                    <input
                      id="vault-rotate-recovery"
                      type="text"
                      required
                      value={rotateKey}
                      onChange={(e) => setRotateKey(e.target.value)}
                      placeholder="Ex.: A1B2C-3D4E5-..."
                      className="tactile-input w-full min-h-[44px] px-3 rounded-xl text-xs font-mono"
                    />
                  </div>
                )}
                <VaultPasswordInput
                  id="vault-rotate-new-pass"
                  label="Nova senha-mestra (mín. 10 caracteres)"
                  value={newPass}
                  onChange={setNewPass}
                  placeholder="Ex.: NovaSenhaClinica#2027"
                  showPass={showPass}
                  onToggleShow={() => setShowPass((p) => !p)}
                  minLength={10}
                />
                <VaultPasswordInput
                  id="vault-rotate-confirm"
                  label="Confirme a nova senha-mestra"
                  value={confirmNewPass}
                  onChange={setConfirmNewPass}
                  placeholder="Ex.: repita a nova senha"
                  showPass={showPass}
                  minLength={10}
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="btn-tactile-primary w-full min-h-[44px] rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {busy ? "Atualizando chave..." : "Salvar Nova Senha-Mestra"}
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setShowRotate(true)}
                className="btn-tactile-secondary w-full min-h-[44px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Alterar Senha-Mestra (com Chave de Recuperação)
              </button>
            )}
          </div>
        )}

        {cloudUser?.uid && (mode === "locked" || mode === "unlocked") && !recoveryKey && (
          <div className="pt-2 border-t border-[var(--hairline)]">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="min-h-[44px] px-2 text-xs font-semibold text-[var(--status-danger)] hover:underline cursor-pointer"
              >
                Eliminar Cofre da Nuvem...
              </button>
            ) : (
              <div className="rounded-xl border border-[var(--status-danger)] p-3 text-xs space-y-2.5">
                <p className="font-semibold text-[var(--status-danger)]">
                  Confirma apagar permanentemente os dados criptografados da nuvem? Seus dados
                  locais serão mantidos.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="btn-tactile-secondary min-h-[44px] px-3 rounded-xl text-xs cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleDeleteCloud}
                    className="btn-tactile-danger min-h-[44px] px-3 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Confirmar Eliminação na Nuvem
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {errorMsg && (
          <p role="alert" className="text-xs font-semibold text-[var(--status-danger)]">
            {errorMsg}
          </p>
        )}
        {feedback && (
          <p role="status" className="text-xs font-semibold text-[var(--ink-clinical)]">
            {feedback}
          </p>
        )}
      </div>
    </div>
  );
};

export default VaultSetupUnlockModal;
