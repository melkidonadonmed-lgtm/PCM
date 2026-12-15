import type React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useOptionalPatientsWorkspace } from "../contexts/PatientsWorkspaceContext";
import type { ClinicalEncounterEntity } from "../core/domain/clinicalEntities";
import type {
  DoctorProfile,
  ExamItem,
  MedicalCertificate,
  MedicalReferral,
  Patient,
  PrescriptionItem,
  WatermarkType,
  WorkContext,
} from "../types";
import { parseLocalIsoToDate } from "../utils/clinical/pediatricAndIdGuards";
import { formatarDocumentoPreviewTexto } from "../utils/compartilhamentoTexto";
import {
  nomeArquivoDocumento,
  nomeDoPaciente,
  orientacaoDoDocumento,
  resolverIdentidade,
  separarPorRegime,
  type TipoDocumento,
} from "../utils/documentoClinico";
import { exportarFolhaPdf, prepararRaizDeImpressao } from "../utils/folhaA4";
import { medicoConfigurado } from "../utils/medicoConfigurado";
import { sanitizeHtml } from "../utils/sanitizeHtml";
import { AvisoNotificacaoReceita } from "./AvisoNotificacaoReceita";
import { DocumentoClinico } from "./documento/DocumentoClinico";
import { FolhaA4 } from "./documento/FolhaA4";
import { Icon } from "./Icon";
import {
  computeHistoricalReprintGuards,
  ExpiredHistoricalSheetWatermark,
  HistoricalReprintGuardBanner,
  resolveHistoricalCopyPolicy,
  resolvePrintPreviewSnapshot,
  VoidedHistoricalSheetWatermark,
} from "./print/HistoricalReprintGuardBanner";
import {
  buildPrintPreviewTabs,
  getItemsForPrintDocType,
  PRINT_PREVIEW_REGIME_LABELS,
  PRINT_PREVIEW_REGIMES,
  resolveInitialPrintDocType,
} from "./print/printPreviewTabs";
import WatermarkSelector from "./WatermarkSelector";

/**
 * Tela de Emissão e Prévia A4.
 * Estados de UI cobertos: empty (vazio sem itens), loading (carregando exportação PDF),
 * success (sucesso ao copiar/exportar) e error (erro na geração ou médico não configurado).
 */

interface PrintPreviewProps {
  doctor: DoctorProfile;
  patient: Patient;
  prescriptionItems: PrescriptionItem[];
  exams: ExamItem[];
  examIndication: string;
  certificate: MedicalCertificate;
  referral: MedicalReferral;
  activeContext?: WorkContext | null;
  onSaveContext?: (ctx: WorkContext) => Promise<void>;
  onOpenConfigModal?: (tab?: "doctor" | "contexts" | "sheet") => void;
  initialDocType?: TipoDocumento;
  onBack: () => void;
  onAbrirPerfilMedico?: () => void;
  historicalEncounter?: ClinicalEncounterEntity | null;
}

const REGIMES = PRINT_PREVIEW_REGIMES;
const NOME_DO_REGIME = PRINT_PREVIEW_REGIME_LABELS;

/**
 * Tela de emissão: mostra a folha A4 do documento e as ações de saída. A
 * folha exibida (FolhaA4 + DocumentoClinico) é a mesma que vai para a
 * impressora e para o PDF — não há um segundo desenho do documento.
 */
export const PrintPreview: React.FC<PrintPreviewProps> = ({
  doctor,
  patient,
  prescriptionItems,
  exams,
  examIndication,
  certificate,
  referral,
  activeContext = null,
  onSaveContext,
  onOpenConfigModal,
  initialDocType = "prescription",
  onBack,
  onAbrirPerfilMedico,
  historicalEncounter: historicalEncounterProp = null,
}) => {
  const patientsWs = useOptionalPatientsWorkspace();
  const clearHistoricalRef = useRef(patientsWs?.setHistoricalPreviewEncounter);
  clearHistoricalRef.current = patientsWs?.setHistoricalPreviewEncounter;
  useEffect(
    () => () => {
      clearHistoricalRef.current?.(null);
    },
    [],
  );

  const effectiveHistorical =
    historicalEncounterProp ?? patientsWs?.historicalPreviewEncounter ?? null;
  const {
    effectiveDoctor,
    effectivePatient,
    effectiveRxItems,
    effectiveExams,
    effectiveExamIndication,
    effectiveCertificate,
    effectiveReferral,
    effectiveContext,
  } = resolvePrintPreviewSnapshot({
    historical: effectiveHistorical,
    doctor,
    patient,
    prescriptionItems,
    exams,
    examIndication,
    certificate,
    referral,
    activeContext,
  });

  const isConfigured = medicoConfigurado(effectiveDoctor);

  // Cada regime sanitário sai em um documento próprio: receita simples, antimicrobiano
  // (2 vias, RDC 471/2021) e controle especial (2 vias, Portaria 344/98).
  const porRegime = useMemo(() => separarPorRegime(effectiveRxItems), [effectiveRxItems]);
  const itensDoTipo = useCallback(
    (tipo: TipoDocumento) => getItemsForPrintDocType(tipo, porRegime),
    [porRegime],
  );
  const receitasComItens = useMemo(
    () => REGIMES.filter((regime) => porRegime[regime].length > 0),
    [porRegime],
  );
  const resolverTipoInicial = useCallback(
    (tipo: TipoDocumento) => resolveInitialPrintDocType(tipo, porRegime, receitasComItens),
    [porRegime, receitasComItens],
  );

  const [docType, setDocType] = useState<TipoDocumento>(() => resolverTipoInicial(initialDocType));
  const [textoCopiado, setTextoCopiado] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportSuccess, setExportSuccess] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [ajustarATela, setAjustarATela] = useState(true);
  const [docWatermark, setDocWatermark] = useState<WatermarkType>(
    effectiveContext?.watermarkType || "none",
  );
  const [duplicityConfirmed, setDuplicityConfirmed] = useState(false);
  const [viewingHistoricalEditorDoc, setViewingHistoricalEditorDoc] = useState(false);

  const folhaRef = useRef<HTMLDivElement>(null);
  const emissao = useMemo(() => {
    if (effectiveHistorical) {
      return (
        parseLocalIsoToDate(effectiveHistorical.dateIso) ?? new Date(effectiveHistorical.startedAt)
      );
    }
    return new Date();
  }, [effectiveHistorical]);

  useEffect(() => {
    void effectiveHistorical?.id;
    setDuplicityConfirmed(false);
    setViewingHistoricalEditorDoc(false);
  }, [effectiveHistorical?.id]);

  useEffect(() => {
    setDocType(resolverTipoInicial(initialDocType));
  }, [initialDocType, resolverTipoInicial]);

  useEffect(() => {
    if (effectiveContext?.watermarkType !== undefined) {
      setDocWatermark(effectiveContext.watermarkType);
    }
  }, [effectiveContext?.watermarkType]);

  // Itens da folha conforme a aba selecionada (exames/atestado/encaminhamento jamais herdam validade de receita)
  const itensReceitaAba = itensDoTipo(docType);
  const ehReceita = itensReceitaAba !== null;
  const itensDaFolha = itensReceitaAba ?? effectiveRxItems;
  const { historicalValidity, issuerCrmMismatch, isVoided, blockDispensingPrint } = useMemo(
    () =>
      computeHistoricalReprintGuards({
        historical: effectiveHistorical,
        items: ehReceita ? itensReceitaAba : [],
        activeDoctorCrm: doctor.crm,
        activeDoctorCrmState: doctor.crmState,
        duplicityConfirmed,
      }),
    [
      effectiveHistorical,
      ehReceita,
      itensReceitaAba,
      doctor.crm,
      doctor.crmState,
      duplicityConfirmed,
    ],
  );
  const { historicalNotice, blockCopy, blockWhatsApp } = resolveHistoricalCopyPolicy({
    isVoided,
    ehReceita,
    isExpired: Boolean(historicalValidity?.isExpired),
    blockDispensingPrint,
  });
  const sheetTopBanner = isVoided ? (
    <VoidedHistoricalSheetWatermark reason={effectiveHistorical?.voidReason} />
  ) : ehReceita && historicalValidity?.isExpired ? (
    <ExpiredHistoricalSheetWatermark />
  ) : undefined;

  const identidade = resolverIdentidade(effectiveDoctor, effectiveContext);
  const patientName = nomeDoPaciente(effectivePatient, identidade.exemplo, [
    effectiveCertificate?.patientName,
    effectiveReferral?.patientName,
  ]);
  const patientWeight =
    effectivePatient?.weightKg && effectivePatient.weightKg > 0 ? effectivePatient.weightKg : null;

  const orientacaoAtual = orientacaoDoDocumento(docType, effectiveContext);

  const handleWatermarkChange = async (nextType: WatermarkType) => {
    setDocWatermark(nextType);
    if (!effectiveHistorical && activeContext && onSaveContext) {
      try {
        await onSaveContext({ ...activeContext, watermarkType: nextType });
      } catch (err) {
        console.warn("[PrintPreview] Falha ao persistir marca d’água no local ativo:", err);
      }
    }
  };

  const handleExportPDF = async () => {
    if (blockDispensingPrint || !folhaRef.current) return;
    try {
      setIsExportingPdf(true);
      setPdfError(null);
      await exportarFolhaPdf(
        folhaRef.current,
        nomeArquivoDocumento(docType, patientName, emissao),
        {
          orientation: orientacaoAtual,
        },
      );
      setExportSuccess(true);
      setTimeout(() => setExportSuccess(false), 3000);
    } catch (err: unknown) {
      console.error("Erro ao exportar PDF da folha:", err);
      setPdfError("Não foi possível gerar o PDF. Tente novamente ou use Imprimir.");
    } finally {
      setIsExportingPdf(false);
    }
  };

  const getFormattedDocumentText = (): string =>
    formatarDocumentoPreviewTexto({
      isConfigured,
      docType,
      emissao,
      identidade,
      patientName,
      patientWeight,
      ehReceita,
      itensDaFolha,
      certificate: effectiveCertificate,
      referral: effectiveReferral,
      exams: effectiveExams,
      examIndication: effectiveExamIndication,
      historicalNotice,
    });

  const handleSendWhatsApp = () => {
    if (blockWhatsApp) return;
    const text = getFormattedDocumentText();
    if (!text) {
      setPdfError("Não há conteúdo neste documento para enviar.");
      return;
    }
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, "_blank");
  };

  const handleCopyFormattedText = async () => {
    if (blockCopy) return;
    const text = getFormattedDocumentText();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setTextoCopiado(true);
      setTimeout(() => setTextoCopiado(false), 2000);
    } catch {
      setPdfError("Não foi possível copiar o texto neste navegador.");
    }
  };

  const handlePrint = () => {
    if (blockDispensingPrint) return;
    prepararRaizDeImpressao(folhaRef.current, orientacaoAtual);
    window.print();
  };

  const abas = buildPrintPreviewTabs(porRegime, effectiveExams.length);

  const temTextoCompartilhavel = Boolean(getFormattedDocumentText());
  const tituloAcao = (texto: string) => texto;
  const classeBotaoSecundario =
    "btn-tactile-secondary touch-target min-h-[44px] px-3.5 rounded-[10px] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0 whitespace-nowrap transition active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] focus-visible:outline-none";

  return (
    <div
      data-state="idle"
      aria-busy={false}
      id="print-preview-section"
      className="space-y-4 sm:space-y-5 pb-12"
    >
      {/* Barra de ações */}
      <div className="tactile-card surface-card-minimal p-4 sm:p-5 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 no-print bg-[var(--surface-card)] border-[var(--hairline)]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (patientsWs?.historicalPreviewEncounter) {
                patientsWs.setHistoricalPreviewEncounter(null);
              }
              onBack();
            }}
            className="btn-tactile-icon touch-target text-[var(--ink-muted)] hover:text-[var(--ink-primary)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] focus-visible:outline-none"
            title="Voltar para edição"
            aria-label="Voltar para edição"
          >
            <Icon name="arrow_back" className="text-[20px]" />
          </button>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[var(--ink-primary)]">
              Emitir documento
            </h2>
            <p className="text-xs text-[var(--ink-muted)] font-medium mt-0.5">
              O PDF e a impressão saem exatamente como a folha abaixo.
            </p>
          </div>
        </div>

        <div className="flex flex-col items-stretch md:items-end gap-2.5 max-w-full">
          {!isConfigured && (
            <div
              role="status"
              className="w-full flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl text-xs font-medium bg-[var(--surface-card-lit)] border border-[var(--accent-amber-border)] text-[var(--ink-secondary)]"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2 h-2 rounded-full bg-[var(--accent-amber)] shrink-0"
                  aria-hidden="true"
                />
                <span>Configure nome e CRM do médico para emitir documentos.</span>
              </div>
              {onAbrirPerfilMedico && (
                <button
                  type="button"
                  onClick={onAbrirPerfilMedico}
                  className="btn-tactile-secondary touch-target px-3.5 py-1.5 min-h-[44px] rounded-[10px] font-semibold text-xs inline-flex items-center justify-center whitespace-nowrap shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] focus-visible:outline-none"
                >
                  Configurar médico
                </button>
              )}
            </div>
          )}

          {pdfError && (
            <div
              role="alert"
              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-medium bg-[var(--surface-card-lit)] border border-[var(--accent-rose-border)] text-[var(--ink-primary)]"
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className="w-1.5 h-1.5 rounded-full bg-[var(--status-danger)] shrink-0"
                  aria-hidden="true"
                />
                <span>{pdfError}</span>
              </span>
              <button
                type="button"
                onClick={() => setPdfError(null)}
                className="touch-target min-h-[44px] px-2 inline-flex items-center text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] font-semibold hover:underline shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] focus-visible:outline-none"
              >
                Fechar
              </button>
            </div>
          )}

          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 max-w-full scrollbar-none">
            <button
              type="button"
              onClick={handleCopyFormattedText}
              disabled={!temTextoCompartilhavel || blockCopy}
              className={classeBotaoSecundario}
              title={tituloAcao("Copiar o texto do documento para o prontuário")}
            >
              {textoCopiado ? (
                <Icon name="check" className="text-[16px] text-[var(--ink-clinical)] shrink-0" />
              ) : (
                <Icon
                  name="content_copy"
                  className="text-[16px] text-[var(--ink-muted)] shrink-0"
                />
              )}
              <span>{textoCopiado ? "Copiado!" : "Copiar texto"}</span>
            </button>

            <button
              type="button"
              onClick={handleSendWhatsApp}
              disabled={!temTextoCompartilhavel || blockWhatsApp}
              className={classeBotaoSecundario}
              title={tituloAcao("Enviar o texto do documento pelo WhatsApp")}
            >
              <Icon name="send" className="text-[16px] text-[var(--ink-muted)] shrink-0" />
              <span>WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={handleExportPDF}
              disabled={isExportingPdf || blockDispensingPrint}
              className={classeBotaoSecundario}
              title={tituloAcao("Baixar o PDF desta folha")}
            >
              {isExportingPdf ? (
                <>
                  <Icon name="sync" className="text-[16px] animate-spin shrink-0" />
                  <span>Gerando PDF...</span>
                </>
              ) : exportSuccess ? (
                <>
                  <Icon name="check" className="text-[16px] text-[var(--ink-clinical)] shrink-0" />
                  <span>PDF baixado</span>
                </>
              ) : (
                <>
                  <Icon name="download" className="text-[16px] text-[var(--ink-muted)] shrink-0" />
                  <span>Baixar PDF</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handlePrint}
              disabled={blockDispensingPrint}
              aria-label="Imprimir a folha"
              className="btn-tactile-primary touch-target min-h-[44px] px-5 rounded-[10px] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shrink-0 whitespace-nowrap transition active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] focus-visible:outline-none"
              title={tituloAcao("Imprimir a folha direto na impressora (Ctrl+P)")}
            >
              <Icon name="print" className="text-[16px] shrink-0" />
              <span>Imprimir</span>
            </button>
          </div>
        </div>
      </div>

      {/* Tipo de documento, marca d'água e zoom */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 no-print">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {abas.map(({ id, rotulo, icone }) => (
            <button
              key={id}
              type="button"
              onClick={() => setDocType(id)}
              aria-pressed={docType === id}
              className={`touch-target text-xs px-3.5 py-2 min-h-[44px] rounded-[10px] whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] focus-visible:outline-none ${
                docType === id
                  ? "btn-tactile-primary font-bold"
                  : "btn-tactile-secondary font-semibold"
              }`}
            >
              <Icon name={icone} className="text-[16px] shrink-0" />
              <span>{rotulo}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0 ml-auto">
          <WatermarkSelector currentType={docWatermark} onChange={handleWatermarkChange} />

          {onOpenConfigModal && (
            <button
              type="button"
              onClick={() => onOpenConfigModal("sheet")}
              className="btn-tactile-secondary touch-target px-3.5 py-2 min-h-[44px] rounded-[10px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] focus-visible:outline-none"
              title="Configurar layout, fonte e cabeçalho da folha"
            >
              <Icon name="tune" className="text-[16px] shrink-0" />
              <span className="hidden sm:inline">Folha</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setAjustarATela(!ajustarATela)}
            className="lg:hidden btn-tactile-secondary touch-target px-3.5 py-2 min-h-[44px] rounded-[10px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] focus-visible:outline-none"
            title={ajustarATela ? "Ver em tamanho real" : "Ajustar à tela"}
          >
            <Icon
              name={ajustarATela ? "open_in_full" : "close_fullscreen"}
              className="text-[16px] shrink-0"
            />
            <span>{ajustarATela ? "Tamanho real" : "Ajustar"}</span>
          </button>
        </div>
      </div>

      {/* Mais de uma receita na mesma consulta: cada uma é um documento e precisa ser emitida */}
      {receitasComItens.length > 1 && itensDoTipo(docType) !== null && (
        <div
          role="status"
          className="no-print px-4 py-2.5 rounded-xl bg-[var(--surface-card-lit)] border border-[var(--border-medium)] text-xs font-medium text-[var(--ink-secondary)]"
        >
          Esta consulta gera {receitasComItens.length} receitas separadas (
          {receitasComItens.map((r) => NOME_DO_REGIME[r]).join(", ")}). Emita cada uma pela sua aba.
        </div>
      )}

      {/* Guardas clínicas de 2ª via histórica (validade sanitária, duplicidade HITL e emissor) */}
      {effectiveHistorical && historicalValidity && (
        <HistoricalReprintGuardBanner
          dateIso={effectiveHistorical.dateIso}
          doctorName={effectiveHistorical.doctorSnapshot?.name ?? effectiveHistorical.doctor?.name}
          doctorCrm={effectiveHistorical.doctorSnapshot?.crm ?? effectiveHistorical.doctor?.crm}
          validity={historicalValidity}
          isVoided={isVoided}
          voidReason={effectiveHistorical.voidReason}
          issuerCrmMismatch={issuerCrmMismatch}
          duplicityConfirmed={duplicityConfirmed}
          onToggleDuplicityConfirmed={setDuplicityConfirmed}
          hasHistoricalEditorDoc={Boolean(effectiveHistorical.editorDocumentSnapshot?.contentHtml)}
          viewingHistoricalEditorDoc={viewingHistoricalEditorDoc}
          onToggleViewHistoricalEditorDoc={() => setViewingHistoricalEditorDoc((prev) => !prev)}
        />
      )}

      {/* Controlados que exigem Notificação de Receita em talonário próprio (aviso de tela, fora da folha) */}
      {docType === "special_prescription" && <AvisoNotificacaoReceita items={itensDaFolha} />}

      {/* Bancada com a folha A4: única fonte da prévia, da impressão e do PDF */}
      <div className="p-3 sm:p-8 bg-[var(--a4-bench-bg)] rounded-2xl border border-[var(--a4-bench-border)] shadow-[var(--shadow-inset-sunken)]">
        <FolhaA4
          ref={folhaRef}
          id="printable-a4-sheet"
          orientacao={orientacaoAtual}
          ajustarALargura={ajustarATela}
          imprimivel={!blockDispensingPrint}
        >
          {viewingHistoricalEditorDoc &&
          effectiveHistorical?.editorDocumentSnapshot?.contentHtml ? (
            <>
              {sheetTopBanner}
              <div
                style={{ color: "#0F172A", fontSize: "13px", lineHeight: 1.55 }}
                // biome-ignore lint/security/noDangerouslySetInnerHtml: Sanitizado por allowlist estrita DOMParser
                dangerouslySetInnerHTML={{
                  __html: sanitizeHtml(effectiveHistorical.editorDocumentSnapshot.contentHtml),
                }}
              />
            </>
          ) : (
            <DocumentoClinico
              tipo={docType}
              doctor={effectiveDoctor}
              patient={effectivePatient}
              activeContext={effectiveContext}
              prescriptionItems={itensDaFolha}
              exams={effectiveExams}
              examIndication={effectiveExamIndication}
              certificate={effectiveCertificate}
              referral={effectiveReferral}
              marcaDagua={docWatermark}
              emissao={emissao}
              sheetTopBanner={sheetTopBanner}
            />
          )}
        </FolhaA4>
      </div>
    </div>
  );
};

export default PrintPreview;
