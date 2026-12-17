import type React from "react";
import { useEffect, useRef, useState } from "react";
import { useModalAccessibility } from "../hooks/useModalAccessibility";
/**
 * Modal de Backup e Restauração Portátil (.pcm.json).
 * Estados de UI cobertos: empty (nenhum arquivo selecionado), loading (carregando exportação/importação),
 * success (sucesso na restauração/exportação) e error (erro de validação do arquivo).
 */
import {
  type BackupStats,
  ENCRYPTED_BACKUP_PASSPHRASE_REQUIRED,
  exportCompleteBackup,
  exportEncryptedBackup,
  getLocalDatabaseStats,
  importBackupData,
  type PresCMedBackup,
  parseAndValidateBackup,
} from "../services/backupService";
import type { DoctorProfile } from "../types";
import { BackupEncryptedExportCard } from "./backup/BackupEncryptedExportCard";
import { ConfirmationModal } from "./ConfirmationModal";
import {
  AlertTriangle,
  Check,
  Database,
  FileCheck,
  HardDrive,
  RefreshCw,
  ShieldCheck,
  Upload,
  X,
} from "./Icon";

interface BackupModalProps {
  isOpen: boolean;
  onClose: () => void;
  darkMode: boolean;
  doctor: DoctorProfile;
  onUpdateDoctor?: (doctor: DoctorProfile) => void;
  onBackupRestored?: () => Promise<void> | void;
}

export const BackupModal: React.FC<BackupModalProps> = ({
  isOpen,
  onClose,
  darkMode,
  doctor,
  onUpdateDoctor,
  onBackupRestored,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  // Estados de estatísticas locais
  const [stats, setStats] = useState<BackupStats>({
    contextsCount: 0,
    documentsCount: 0,
    templatesCount: 0,
    hospitalBedsCount: 0,
    patientsCount: 0,
    encountersCount: 0,
  });
  const [isExporting, setIsExporting] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [needsImportPassphrase, setNeedsImportPassphrase] = useState(false);
  const [importPassphrase, setImportPassphrase] = useState("");
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [parsedBackup, setParsedBackup] = useState<PresCMedBackup | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [importStrategy, setImportStrategy] = useState<"merge" | "replace">("merge");
  const [isImporting, setIsImporting] = useState(false);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [confirmReplaceOpen, setConfirmReplaceOpen] = useState(false);

  const handleOuterClose = () => {
    if (confirmReplaceOpen) return;
    onClose();
  };

  useModalAccessibility({
    isOpen,
    onClose: handleOuterClose,
    containerRef: modalRef,
  });

  // Carrega estatísticas do banco local ao abrir
  useEffect(() => {
    if (isOpen) {
      getLocalDatabaseStats()
        .then(setStats)
        .catch((err) => console.error("Erro ao ler estatísticas do banco:", err));
      setExportFeedback(null);
      setSelectedFile(null);
      setParsedBackup(null);
      setValidationError(null);
      setImportSuccess(null);
      setConfirmReplaceOpen(false);
      setNeedsImportPassphrase(false);
      setImportPassphrase("");
      setIsDecrypting(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleExportPlain = async () => {
    setIsExporting(true);
    setExportFeedback(null);
    setValidationError(null);
    try {
      const result = await exportCompleteBackup(doctor);
      setExportFeedback(
        `Arquivo gerado: ${result.filename} (${(result.sizeBytes / 1024).toFixed(1)} kB)`,
      );
    } catch (err) {
      console.error("Falha ao exportar backup:", err);
      setValidationError("Ocorreu um erro ao exportar os dados.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportEncrypted = async (passphrase: string) => {
    setIsExporting(true);
    setExportFeedback(null);
    setValidationError(null);
    try {
      const result = await exportEncryptedBackup(passphrase, doctor);
      setExportFeedback(
        `Backup E2EE gerado: ${result.filename} (${(result.sizeBytes / 1024).toFixed(1)} kB)`,
      );
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : "Erro ao gerar backup criptografado.",
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleProcessFile = async (file: File, pass?: string) => {
    setSelectedFile(file);
    setValidationError(null);
    setParsedBackup(null);
    setImportSuccess(null);
    if (pass === undefined) {
      setImportPassphrase("");
      setNeedsImportPassphrase(false);
    } else {
      setIsDecrypting(true);
    }

    try {
      const validated = await parseAndValidateBackup(file, pass);
      setNeedsImportPassphrase(false);
      setImportPassphrase("");
      setParsedBackup(validated);
    } catch (err: unknown) {
      if (err instanceof Error && err.message === ENCRYPTED_BACKUP_PASSPHRASE_REQUIRED) {
        setNeedsImportPassphrase(true);
        setValidationError(null);
        return;
      }
      setValidationError(err instanceof Error ? err.message : "Arquivo inválido.");
    } finally {
      setIsDecrypting(false);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) {
      void handleProcessFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleProcessFile(file);
    }
  };

  const performImport = async () => {
    if (!parsedBackup) return;
    setConfirmReplaceOpen(false);
    setIsImporting(true);
    setValidationError(null);

    try {
      const result = await importBackupData(parsedBackup, importStrategy);

      if (result.doctorProfile && onUpdateDoctor) {
        onUpdateDoctor(result.doctorProfile);
      }

      setImportSuccess(
        `Restauração concluída: ${result.importedContexts} locais, ${result.importedDocs} documentos/modelos, ${result.importedPatients} pacientes, ${result.importedEncounters} atendimentos e ${result.importedBeds} leitos hospitalares importados com sucesso!`,
      );

      // Notifica o aplicativo pai para atualizar contextos na tela
      if (onBackupRestored) {
        await onBackupRestored();
      }

      // Atualiza estatísticas locais
      const updatedStats = await getLocalDatabaseStats();
      setStats(updatedStats);

      // Limpa seleção após alguns instantes
      setTimeout(() => {
        setSelectedFile(null);
        setParsedBackup(null);
      }, 2500);
    } catch (err: unknown) {
      console.error("Falha na restauração do backup:", err);
      setValidationError(
        err instanceof Error ? err.message : "Ocorreu um erro ao restaurar os dados.",
      );
    } finally {
      setIsImporting(false);
    }
  };

  // Ação: Executar Restauração
  const handleExecuteImport = async () => {
    if (!parsedBackup) return;

    if (importStrategy === "replace") {
      setConfirmReplaceOpen(true);
      return;
    }

    await performImport();
  };

  return (
    <div
      ref={modalRef}
      data-state={isExporting || isImporting || isDecrypting ? "loading" : "idle"}
      aria-busy={isExporting || isImporting || isDecrypting}
      className="fixed inset-0 z-[1100] flex items-center justify-center p-3 sm:p-5 bg-[var(--modal-scrim-bg)] isolate animate-backdrop-fade surface-raised"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !confirmReplaceOpen) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !confirmReplaceOpen) onClose();
      }}
    >
      <div className="w-full max-w-2xl tactile-modal modal-content text-[var(--text-main)] rounded-2xl overflow-hidden flex flex-col max-h-[92vh] modal-surface-spring">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-[var(--hairline)] flex items-center justify-between bg-transparent">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--surface-chip-muted)] text-[var(--ink-clinical)] border border-[var(--hairline)] flex items-center justify-center font-bold">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 id="backup-modal-title" className="text-base sm:text-lg font-bold">
                Portabilidade & Backup de Plantão
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Exporte ou restaure seus timbrados, modelos, pacientes, atendimentos e leitos
                (.pcm.enc.json / .pcm.json)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal de backup"
            className="btn-tactile-icon touch-target text-[var(--ink-muted)] hover:text-[var(--ink-primary)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] focus-visible:outline-none"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 custom-scrollbar">
          {/* CARD 1: EXPORTAR BASE COMPLETA (v3 Criptografado + Sem Senha) */}
          <BackupEncryptedExportCard
            contextsCount={stats.contextsCount}
            templatesCount={stats.templatesCount}
            patientsCount={stats.patientsCount}
            encountersCount={stats.encountersCount}
            isExporting={isExporting}
            onExportEncrypted={handleExportEncrypted}
            onExportPlain={handleExportPlain}
            exportFeedback={exportFeedback}
          />

          {/* CARD 2: RESTAURAR BACKUP */}
          <div className="p-4 sm:p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-modal-subbar)] shadow-tactile-sm space-y-4">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Upload className="w-4 h-4 text-[var(--ink-clinical)]" />
                <span>2. Restaurar Base no Navegador</span>
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                Carregue um arquivo{" "}
                <code className="font-mono text-[var(--ink-clinical)] font-bold">
                  .pcm.enc.json
                </code>{" "}
                ou <code className="font-mono text-[var(--ink-clinical)] font-bold">.pcm.json</code>{" "}
                gerado em outro computador para recuperar imediatamente seu ambiente.
              </p>
            </div>

            {/* Dropzone */}
            <input
              id="backup-file-upload-input"
              name="backupFile"
              type="file"
              ref={fileInputRef}
              onChange={handleFileInputChange}
              accept=".json,.pcm.json,.pcm.enc.json"
              className="hidden"
            />

            <button
              type="button"
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              aria-label="Selecionar arquivo de backup"
              className={`w-full p-6 rounded-2xl border transition-colors cursor-pointer flex flex-col items-center justify-center text-center gap-2.5 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] focus-visible:outline-none ${
                isDragOver || selectedFile
                  ? "border-[var(--accent-primary-border)] bg-[var(--surface-card-lit)] ring-1 ring-[var(--accent-focus)]/20"
                  : "border-dashed border-[var(--border-medium)] bg-[var(--surface-inset)] hover:bg-[var(--surface-hover)]"
              }`}
            >
              <div className="w-10 h-10 rounded-xl bg-[var(--surface-chip-muted)] border border-[var(--hairline)] flex items-center justify-center text-[var(--ink-muted)]">
                {selectedFile ? (
                  <FileCheck className="w-5 h-5 text-[var(--ink-clinical)]" />
                ) : (
                  <HardDrive className="w-5 h-5" />
                )}
              </div>

              <div>
                <p className="text-xs font-bold">
                  {selectedFile
                    ? selectedFile.name
                    : "Clique para selecionar ou arraste o arquivo aqui"}
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Suporta <code className="font-mono">.pcm.enc.json</code> (v3 E2EE) e{" "}
                  <code className="font-mono">.pcm.json</code>
                </p>
              </div>
            </button>

            {needsImportPassphrase && selectedFile && !parsedBackup && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleProcessFile(selectedFile, importPassphrase);
                }}
                className="p-3 rounded-xl border border-[var(--accent-amber-border)] bg-[var(--accent-amber-subtle)] space-y-2"
              >
                <label
                  htmlFor="backup-decrypt-passphrase"
                  className="block text-xs font-bold text-[var(--ink-primary)]"
                >
                  Senha do backup criptografado (.pcm.enc.json)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    id="backup-decrypt-passphrase"
                    type="password"
                    required
                    disabled={isDecrypting}
                    value={importPassphrase}
                    onChange={(e) => setImportPassphrase(e.target.value)}
                    placeholder="Ex.: senha definida ao exportar"
                    aria-label="Senha do arquivo de backup criptografado"
                    className="tactile-input flex-1 min-h-[44px] px-3 rounded-xl text-xs disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={isDecrypting}
                    className="btn-tactile-primary min-h-[44px] px-4 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    {isDecrypting ? "Decifrando..." : "Decifrar Backup"}
                  </button>
                </div>
              </form>
            )}

            {/* Alerta de Erro de Validação */}
            {validationError && (
              <div className="p-3 rounded-xl bg-[var(--surface-card-lit)] border border-[var(--hairline)] border-l-[3px] border-l-[var(--status-danger)] text-[var(--ink-primary)] text-xs font-medium flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-[var(--status-danger)]" />
                <span>{validationError}</span>
              </div>
            )}

            {/* Sucesso na Restauração */}
            {importSuccess && (
              <div className="p-3 rounded-xl bg-[var(--surface-card-lit)] border border-[var(--border-medium)] text-[var(--ink-primary)] text-xs font-semibold flex items-center gap-2 animate-tab-fade">
                <Check className="w-4 h-4 shrink-0 text-[var(--ink-clinical)]" />
                <span>{importSuccess}</span>
              </div>
            )}

            {/* Prévia dos Dados a Importar e Estratégia */}
            {parsedBackup && (
              <div className="p-4 rounded-xl border border-[var(--border-medium)] bg-[var(--surface-card-lit)] space-y-3 animate-tab-fade">
                <div className="flex items-center justify-between text-xs pb-2 border-b border-[var(--hairline)]">
                  <span className="font-bold text-[var(--ink-primary)] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[var(--ink-clinical)]" />
                    <span>Backup Válido ({parsedBackup.system})</span>
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">
                    Exportado em: {new Date(parsedBackup.exportedAt).toLocaleDateString("pt-BR")} às{" "}
                    {new Date(parsedBackup.exportedAt).toLocaleTimeString("pt-BR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                  <div className="p-2 rounded-lg bg-[var(--surface-card)] border border-[var(--hairline)]">
                    <span className="text-xs text-[var(--text-muted)] uppercase font-semibold block">
                      Locais de Atendimento
                    </span>
                    <strong className="text-sm font-bold text-[var(--text-main)] clinical-tabular-nums">
                      {parsedBackup.data.workContexts?.length || 0}
                    </strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[var(--surface-card)] border border-[var(--hairline)]">
                    <span className="text-xs text-[var(--text-muted)] uppercase font-semibold block">
                      Modelos e Documentos
                    </span>
                    <strong className="text-sm font-bold text-[var(--text-main)] clinical-tabular-nums">
                      {parsedBackup.data.savedDocuments?.length || 0}
                    </strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[var(--surface-card)] border border-[var(--hairline)]">
                    <span className="text-xs text-[var(--text-muted)] uppercase font-semibold block">
                      Leitos Hospitalares
                    </span>
                    <strong className="text-sm font-bold text-[var(--text-main)] clinical-tabular-nums">
                      {parsedBackup.data.hospitalBeds?.length || 0}
                    </strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[var(--surface-card)] border border-[var(--hairline)]">
                    <span className="text-xs text-[var(--text-muted)] uppercase font-semibold block">
                      Pacientes
                    </span>
                    <strong className="text-sm font-bold text-[var(--text-main)] clinical-tabular-nums">
                      {parsedBackup.data.patients?.length || 0}
                    </strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[var(--surface-card)] border border-[var(--hairline)]">
                    <span className="text-xs text-[var(--text-muted)] uppercase font-semibold block">
                      Atendimentos
                    </span>
                    <strong className="text-sm font-bold text-[var(--text-main)] clinical-tabular-nums">
                      {parsedBackup.data.encounters?.length || 0}
                    </strong>
                  </div>
                </div>

                {/* Seletor de Estratégia */}
                <div className="pt-2 space-y-2">
                  <p className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    Estratégia de Restauração:
                  </p>

                  <div className="space-y-1.5 text-xs">
                    <label className="flex items-center gap-2 p-2 rounded-xl border border-[var(--hairline)] bg-[var(--surface-card)] cursor-pointer">
                      <input
                        type="radio"
                        name="import_strategy"
                        value="merge"
                        checked={importStrategy === "merge"}
                        onChange={() => setImportStrategy("merge")}
                        className="focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
                      />
                      <div>
                        <span className="font-bold text-[var(--text-main)] block">
                          Mesclar com dados atuais (Recomendado)
                        </span>
                        <span className="text-xs text-[var(--text-muted)] block">
                          Insere os novos modelos e atualiza os existentes sem apagar nada local.
                        </span>
                      </div>
                    </label>

                    <label className="flex items-center gap-2 p-2 rounded-xl border border-[var(--hairline)] bg-[var(--surface-card)] cursor-pointer">
                      <input
                        type="radio"
                        name="import_strategy"
                        value="replace"
                        checked={importStrategy === "replace"}
                        onChange={() => setImportStrategy("replace")}
                        className="focus-visible:ring-2 focus-visible:ring-[var(--status-danger)]"
                      />
                      <div>
                        <span className="font-bold text-[var(--status-danger)] block">
                          Substituir base local completa
                        </span>
                        <span className="text-xs text-[var(--text-muted)] block">
                          Limpa o IndexedDB local e aplica exatamente o conteúdo do arquivo.
                        </span>
                      </div>
                    </label>
                  </div>
                </div>

                {/* Botão de Confirmação */}
                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={handleExecuteImport}
                    disabled={isImporting}
                    className={`min-h-[44px] px-5 py-2.5 text-xs font-bold rounded-xl flex items-center gap-2 disabled:opacity-50 focus-visible:ring-2 focus-visible:outline-none ${
                      importStrategy === "replace"
                        ? "btn-tactile-danger focus-visible:ring-[var(--status-danger)]"
                        : "btn-tactile-primary focus-visible:ring-[var(--accent-focus)]"
                    }`}
                  >
                    {isImporting ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <Check className="w-4 h-4" />
                    )}
                    <span>
                      {importStrategy === "replace"
                        ? "Substituir e Restaurar"
                        : "Mesclar e Restaurar Dados"}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 sm:p-5 border-t border-[var(--hairline)] flex items-center justify-between bg-[var(--surface-modal-subbar)]">
          <span className="text-xs text-[var(--text-muted)]">
            Operação 100% offline no navegador • Sem envio a servidores externos
          </span>

          <button
            type="button"
            onClick={onClose}
            className="btn-tactile-secondary touch-target min-h-[44px] min-w-[44px] px-4 py-2 text-xs font-semibold rounded-xl focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] focus-visible:outline-none"
          >
            Fechar
          </button>
        </div>
      </div>

      <ConfirmationModal
        isOpen={confirmReplaceOpen}
        title="Substituir base local completa?"
        description="Esta opção apagará os dados atuais do navegador antes de restaurar o arquivo de backup selecionado. Deseja prosseguir?"
        confirmLabel="Substituir e Restaurar"
        cancelLabel="Cancelar"
        variant="danger"
        darkMode={darkMode}
        onConfirm={performImport}
        onCancel={() => setConfirmReplaceOpen(false)}
      />
    </div>
  );
};

export default BackupModal;
