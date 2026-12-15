import React, { Suspense } from "react";
import type { DoctorProfile, Patient, PrescriptionItem, WorkContext } from "../../types";
import { DOCUMENTO_DO_REGIME, orientacaoDoDocumento } from "../../utils/documentoClinico";
import type { RegimeReceita } from "../../utils/isSpecialControlOrAntibiotic";
import { notificacaoExigida } from "../../utils/notificacaoDeReceita";
import { AcoesDaReceita } from "../AcoesDaReceita";
import { AvisoNotificacaoReceita } from "../AvisoNotificacaoReceita";
import { DocumentoClinico } from "../documento/DocumentoClinico";
import { FolhaA4 } from "../documento/FolhaA4";
import { Icon } from "../Icon";
import { IconMedallion } from "../ui/IconMedallion";

const PediatricCalculator = React.lazy(() =>
  import("../PediatricCalculator").then((m) => ({ default: m.PediatricCalculator })),
);

interface PrescriptionPreviewColumnProps {
  darkMode: boolean;
  mobileSection: "composer" | "preview";
  isDoctorConfigured: boolean;
  porRegime: Record<RegimeReceita, PrescriptionItem[]>;
  regimesComItens: RegimeReceita[];
  regimeAtivo: RegimeReceita;
  itemsInPreview: PrescriptionItem[];
  itemsCount: number;
  regimeLabels: Record<RegimeReceita, { rotulo: string; detalhe: string; tituloTexto: string }>;
  doctor: DoctorProfile;
  patient: Patient;
  activeContext: WorkContext | null;
  copiedSuccess: boolean;
  isPediatricDrawerOpen: boolean;
  pediatricDrawerRef: React.RefObject<HTMLDivElement | null>;
  folhaRef?: React.Ref<HTMLDivElement>;
  onSelectPreviewRegime: (regime: RegimeReceita) => void;
  onNavigateToPrint: () => void;
  onNavigateToEditor?: () => void;
  onSendWhatsApp: () => void;
  onCopyText: () => void;
  onAbrirPerfilMedico?: () => void;
  onClosePediatricDrawer: () => void;
  onUpdatePatientWeight: (weightKg: number) => void;
  onAddPediatricItem: (item: PrescriptionItem) => void;
}

export const PrescriptionPreviewColumn: React.FC<PrescriptionPreviewColumnProps> = ({
  darkMode,
  mobileSection,
  isDoctorConfigured,
  porRegime,
  regimesComItens,
  regimeAtivo,
  itemsInPreview,
  itemsCount,
  regimeLabels,
  doctor,
  patient,
  activeContext,
  copiedSuccess,
  isPediatricDrawerOpen,
  pediatricDrawerRef,
  folhaRef,
  onSelectPreviewRegime,
  onNavigateToPrint,
  onNavigateToEditor,
  onSendWhatsApp,
  onCopyText,
  onAbrirPerfilMedico,
  onClosePediatricDrawer,
  onUpdatePatientWeight,
  onAddPediatricItem,
}) => {
  return (
    <>
      {/* RIGHT COLUMN: Real-Time A4 Document Simulation (Sticky Tactile Sheet) */}
      <div
        data-state="idle"
        aria-busy={false}
        className={`@[960px]/workspace:col-span-5 @[960px]/workspace:sticky @[960px]/workspace:top-20 card-surface rounded-2xl p-3.5 sm:p-4 space-y-3 ${mobileSection === "composer" ? "hidden md:block" : "block"}`}
      >
        <div className="flex items-center justify-between gap-2 px-0.5">
          <h3 className="text-xs font-semibold text-[var(--text-main)] flex items-center gap-2">
            <IconMedallion icon="visibility" tone="info" size={16} />
            <span>Prévia da folha A4 — fiel à impressão</span>
          </h3>
          {!isDoctorConfigured && (
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              Carimbo manual habilitado
            </span>
          )}
        </div>

        {/* Controlados que exigem Notificação de Receita: em @[960px]/workspace fica aqui; abaixo disso, junto das ações */}
        {porRegime.controle_especial.some((it) => notificacaoExigida(it)) && (
          <div className="hidden @[960px]/workspace:block">
            <AvisoNotificacaoReceita items={porRegime.controle_especial} />
          </div>
        )}

        {/* Alternador de regime da folha: visível quando há mais de uma receita ou quando a receita está em branco (para imprimir 1 ou 2 vias em branco) */}
        {(regimesComItens.length > 1 || itemsCount === 0) && (
          <div className="flex items-center gap-1.5 p-1 rounded-xl nav-segmented-tray w-full overflow-x-auto">
            {(regimesComItens.length > 1
              ? regimesComItens
              : (["simples", "antimicrobiano", "controle_especial"] as RegimeReceita[])
            ).map((regime) => (
              <button
                key={regime}
                type="button"
                onClick={() => onSelectPreviewRegime(regime)}
                aria-pressed={regimeAtivo === regime}
                className={`touch-target flex-1 min-h-[44px] py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  regimeAtivo === regime
                    ? "nav-segmented-pill-active text-[var(--ink-accent)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-main)] border border-transparent"
                }`}
              >
                <span>
                  {regimeLabels[regime].rotulo}
                  {porRegime[regime].length > 0 ? ` (${porRegime[regime].length})` : ""}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Folha A4 da bancada: o mesmo documento que será impresso / exportado em PDF */}
        <div className="a4-bench-stage">
          <FolhaA4
            ref={folhaRef}
            id="printable-a4-sheet"
            orientacao={orientacaoDoDocumento(DOCUMENTO_DO_REGIME[regimeAtivo], activeContext)}
            imprimivel
          >
            <DocumentoClinico
              tipo={DOCUMENTO_DO_REGIME[regimeAtivo]}
              doctor={doctor}
              patient={patient}
              activeContext={activeContext}
              prescriptionItems={itemsInPreview}
            />
          </FolhaA4>
        </div>

        {/* Action Buttons: visível em @[960px]/workspace, nunca duplicado com o cartão */}
        <div className="hidden @[960px]/workspace:block">
          <AcoesDaReceita
            itemsCount={itemsCount}
            isMedicoConfigurado={isDoctorConfigured}
            onNavigateToPrint={onNavigateToPrint}
            onNavigateToEditor={onNavigateToEditor}
            onSendWhatsApp={onSendWhatsApp}
            onCopyText={onCopyText}
            copiedSuccess={copiedSuccess}
            onAbrirPerfilMedico={onAbrirPerfilMedico}
          />
        </div>
      </div>

      {/* Drawer Lateral Flutuante da Calculadora Pediátrica */}
      {isPediatricDrawerOpen && (
        <div
          ref={pediatricDrawerRef}
          role="dialog"
          aria-modal="true"
          aria-label="Calculadora pediátrica por peso"
          className="fixed inset-0 z-50 flex justify-end bg-[var(--modal-scrim-bg)] animate-backdrop-fade"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClosePediatricDrawer();
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") onClosePediatricDrawer();
          }}
        >
          <div className="w-full max-w-3xl h-full bg-[var(--surface-card)] shadow-[var(--elevation-high)] border-l border-[var(--border-subtle)] flex flex-col animate-drawer-right overflow-hidden">
            {/* Header do Drawer */}
            <div className="p-4 border-b border-[var(--hairline)] flex items-center justify-between bg-[var(--surface-elevated)] shrink-0">
              <div className="flex items-center gap-2.5">
                <IconMedallion icon="balanca" tone="clinical" />
                <h3 className="font-semibold text-sm text-[var(--text-main)]">
                  Calculadora pediátrica por peso
                </h3>
              </div>
              <button
                type="button"
                onClick={onClosePediatricDrawer}
                className="btn-tactile-icon touch-target text-[var(--ink-muted)] hover:text-[var(--ink-primary)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
                title="Fechar calculadora (Esc)"
                aria-label="Fechar calculadora"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>

            {/* Corpo do Drawer com rolagem */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 custom-scrollbar space-y-4">
              <Suspense fallback={null}>
                <PediatricCalculator
                  darkMode={darkMode}
                  patient={patient}
                  onUpdatePatientWeight={onUpdatePatientWeight}
                  onAddPrescriptionItem={onAddPediatricItem}
                  onNavigateToPrescription={onClosePediatricDrawer}
                  isDrawer={true}
                  onClose={onClosePediatricDrawer}
                />
              </Suspense>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
