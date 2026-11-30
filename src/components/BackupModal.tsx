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
  exportCompleteBackup,
  getLocalDatabaseStats,
  importBackupData,
  type PresCMedBackup,
  parseAndValidateBackup,
} from "../services/backupService";
import type { DoctorProfile } from "../types";
import { ConfirmationModal } from "./ConfirmationModal";
import {
  AlertTriangle,
  Building2,
  Check,
  Database,
  Download,
  FileCheck,
  FileText,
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
  });
  const [isExporting, setIsExporting] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  // Estados de importação
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [parsedBackup, setParsedBackup] = useState<PresCMedBackup | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [importStrategy, setImportStrategy] = useState<"merge" | "replace">("merge");
  const [isImporting, setIsImporting] = useState(false);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [confirmReplaceOpen, setConfirmReplaceOpen] = useState(false);

  useModalAccessibility({
    isOpen,
    onClose,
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
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Ação: Exportar Backup
  const handleExport = async () => {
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

  // Processa arquivo selecionado
  const handleProcessFile = async (file: File) => {
    setSelectedFile(file);
    setValidationError(null);
    setParsedBackup(null);
    setImportSuccess(null);

    try {
      const validated = await parseAndValidateBackup(file);
      setParsedBackup(validated);
    } catch (err: unknown) {
      setValidationError(err instanceof Error ? err.message : "Arquivo inválido.");
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleProcessFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleProcessFile(file);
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
        `Restauração concluída: ${result.importedContexts} locais, ${result.importedDocs} documentos/modelos e ${result.importedBeds} leitos hospitalares importados com sucesso!`,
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
      data-state={isExporting || isImporting ? "loading" : "idle"}
      aria-busy={isExporting || isImporting}
      className="fixed inset-0 z-[1100] flex items-center justify-center p-3 sm:p-5 bg-[var(--modal-scrim-bg)] isolate animate-backdrop-fade surface-raised"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl tactile-modal modal-content text-[var(--text-main)] rounded-2xl overflow-hidden flex flex-col max-h-[92vh] modal-surface-spring"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-[var(--hairline)] flex items-center justify-between bg-[var(--surface-card)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--surface-chip-muted)] text-[var(--ink-clinical)] border border-[var(--hairline)] flex items-center justify-center font-bold">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 id="backup-modal-title" className="text-base sm:text-lg font-bold">
                Portabilidade & Backup de Plantão
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Exporte ou restaure seus timbrados, logos e modelos em arquivo único (.pcm.json)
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
          {/* CARD 1: EXPORTAR BASE COMPLETA */}
          <div className="p-4 sm:p-5 rounded-2xl border border-[var(--hairline)] bg-[var(--bg-app)] shadow-tactile-sm space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Download className="w-4 h-4 text-[var(--ink-clinical)]" />
                  <span>1. Exportar Base Completa (.pcm.json)</span>
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                  Gera um arquivo com todos os seus locais de atuação, timbrados em SVG, credenciais
                  e modelos de laudo para levar no pendrive.
                </p>
              </div>

              {/* Badges de Contagem */}
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="px-2 py-1 rounded-lg bg-[var(--surface-chip-muted)] text-[var(--ink-primary)] border border-[var(--hairline)] text-xs font-bold flex items-center gap-1.5 clinical-tabular-nums">
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-[var(--ink-clinical)] shrink-0"
                    aria-hidden="true"
                  />
                  <Building2 className="w-3 h-3 text-[var(--ink-clinical)]" />
                  <span>{stats.contextsCount} locais</span>
                </span>
                <span className="px-2 py-1 rounded-lg bg-[var(--surface-chip-muted)] text-[var(--ink-secondary)] border border-[var(--hairline)] text-xs font-bold flex items-center gap-1 clinical-tabular-nums">
                  <FileText className="w-3 h-3" />
                  <span>{stats.templatesCount} modelos</span>
                </span>
              </div>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleExport}
                disabled={isExporting}
                className="btn-tactile-primary w-full sm:w-auto px-5 py-2.5 text-xs font-bold rounded-xl flex items-center justify-center gap-2 shadow-tactile-btn cursor-pointer transition active:scale-95 disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] focus-visible:outline-none"
              >
                {isExporting ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                <span>Baixar Backup Completo (.pcm.json)</span>
              </button>

              {exportFeedback && (
                <div className="text-xs text-[var(--ink-clinical)] font-semibold flex items-center gap-1.5 animate-tab-fade">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{exportFeedback}</span>
                </div>
              )}
            </div>
          </div>

          {/* CARD 2: RESTAURAR BACKUP */}
          <div className="p-4 sm:p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-app)] shadow-tactile-sm space-y-4">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Upload className="w-4 h-4 text-[var(--ink-clinical)]" />
                <span>2. Restaurar Base no Navegador</span>
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                Carregue o arquivo{" "}
                <code className="font-mono text-[var(--ink-clinical)] font-bold">.pcm.json</code>{" "}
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
              accept=".json,.pcm.json"
              className="hidden"
            />

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              tabIndex={0}
              role="button"
              aria-label="Selecionar arquivo de backup"
              className={`p-6 rounded-2xl border transition-colors cursor-pointer flex flex-col items-center justify-center text-center gap-2.5 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] focus-visible:outline-none ${
                isDragOver || selectedFile
                  ? "border-[var(--border-control)] bg-[var(--surface-card-lit)] ring-1 ring-[var(--accent-focus)]/30"
                  : "border-[var(--border-control)] bg-[var(--surface-inset)] hover:bg-[var(--surface-hover)]"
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
                  Suporta arquivos com extensão .pcm.json ou .json
                </p>
              </div>
            </div>

            {/* Alerta de Erro de Validação */}
            {validationError && (
              <div className="p-3 rounded-xl bg-[var(--surface-card-lit)] border border-[var(--hairline)] border-l-[3px] border-l-[var(--status-danger)] text-[var(--ink-primary)] text-xs font-medium flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-[var(--status-danger)]" />
                <span>{validationError}</span>
              </div>
            )}

            {/* Sucesso na Restauração */}
            {importSuccess && (
              <div className="p-3 rounded-xl bg-[var(--surface-card-lit)] border border-[var(--hairline)] border-l-[3px] border-l-[var(--ink-clinical)] text-[var(--ink-primary)] text-xs font-semibold flex items-center gap-2 animate-tab-fade">
                <Check className="w-4 h-4 shrink-0 text-[var(--ink-clinical)]" />
                <span>{importSuccess}</span>
              </div>
            )}

            {/* Prévia dos Dados a Importar e Estratégia */}
            {parsedBackup && (
              <div className="p-4 rounded-xl border border-[var(--hairline)] border-l-[3px] border-l-[var(--ink-clinical)] bg-[var(--surface-card-lit)] space-y-3 animate-tab-fade">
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

                <div className="grid grid-cols-3 gap-2 text-xs">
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
                </div>

                {/* Seletor de Estratégia */}
                <div className="pt-2 space-y-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    Estratégia de Restauração:
                  </label>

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
        <div className="p-4 sm:p-5 border-t border-[var(--hairline)] flex items-center justify-between bg-[var(--bg-app)]">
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
