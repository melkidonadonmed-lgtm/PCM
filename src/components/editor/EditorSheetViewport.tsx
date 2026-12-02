import type { Editor } from "@tiptap/react";
import type React from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type {
  DoctorProfile,
  DocumentHeaderConfig,
  DocumentLogoConfig,
  DocumentOrientation,
  DocumentViaLayout,
  Patient,
  WatermarkType,
  WorkContext,
} from "../../types";
import {
  alturaFolhaPx,
  larguraFolhaPx,
  limparRaizDeImpressao,
  prepararRaizDeImpressao,
} from "../../utils/folhaA4";
import type { RegimeReceita } from "../../utils/isSpecialControlOrAntibiotic";
import { Icon } from "../Icon";
import WatermarkOverlay from "../WatermarkOverlay";
import { EditorSingleViaCanvas } from "./EditorSingleViaCanvas";
import { EditorTwoViasCanvas } from "./EditorTwoViasCanvas";
import { type FontOption, getLogoSizeClass } from "./editorConfigAndFormatters";

/**
 * Sincroniza campos padrão do cabeçalho/rodapé com o perfil médico atualizado
 * sem sobrescrever customizações manuais já realizadas pelo médico no documento.
 */
export function mergeHeaderConfigWithDoctorProfile(
  prev: DocumentHeaderConfig,
  fresh: DocumentHeaderConfig,
  previousDefault?: DocumentHeaderConfig,
): DocumentHeaderConfig {
  const medicoIgualAoDefaultAnterior = Boolean(
    previousDefault &&
      prev.doctorName === previousDefault.doctorName &&
      prev.doctorCrm === previousDefault.doctorCrm,
  );
  const rodapeIgualAoDefaultAnterior = Boolean(
    previousDefault &&
      prev.footerDocName === previousDefault.footerDocName &&
      prev.footerCrm === previousDefault.footerCrm,
  );
  const clinicaIgualAoDefaultAnterior = Boolean(
    previousDefault &&
      prev.clinicName === previousDefault.clinicName &&
      prev.clinicAddress === previousDefault.clinicAddress,
  );

  const medicoEraPadrao =
    medicoIgualAoDefaultAnterior ||
    !prev.doctorName ||
    prev.doctorName === "Dr(a). Médico(a)" ||
    !prev.doctorCrm ||
    prev.doctorCrm.includes("------");
  const rodapeEraPadrao =
    rodapeIgualAoDefaultAnterior ||
    !prev.footerDocName ||
    prev.footerDocName === "Dr(a). Médico(a)" ||
    !prev.footerCrm ||
    prev.footerCrm.includes("------") ||
    prev.footerCrm === "Assinatura e carimbo do(a) médico(a) — CRM";
  const clinicaEraPadrao =
    clinicaIgualAoDefaultAnterior || !prev.clinicName || prev.clinicName === "Dr(a). Médico(a)";

  if (!medicoEraPadrao && !rodapeEraPadrao && !clinicaEraPadrao) {
    return prev;
  }

  return {
    ...prev,
    doctorName: medicoEraPadrao ? fresh.doctorName : prev.doctorName,
    doctorCrm: medicoEraPadrao ? fresh.doctorCrm : prev.doctorCrm,
    doctorSpecialty: medicoEraPadrao ? fresh.doctorSpecialty : prev.doctorSpecialty,
    footerDocName: rodapeEraPadrao ? fresh.footerDocName : prev.footerDocName,
    footerCrm: rodapeEraPadrao ? fresh.footerCrm : prev.footerCrm,
    footerSpecialty: rodapeEraPadrao ? fresh.footerSpecialty : prev.footerSpecialty,
    clinicName: clinicaEraPadrao ? fresh.clinicName : prev.clinicName,
    clinicAddress: clinicaEraPadrao ? fresh.clinicAddress : prev.clinicAddress,
  };
}

interface EditorSheetViewportProps {
  sheetRef: React.RefObject<HTMLDivElement | null>;
  editor: Editor | null;
  doctor: DoctorProfile;
  activeContext: WorkContext | null;
  pageOrientation: DocumentOrientation;
  viaLayout: DocumentViaLayout;
  selectedFont: FontOption;
  baseFontSize: number;
  headerSpacerMm?: number;
  docWatermark: WatermarkType;
  watermarkOpacity?: number;
  headerConfig: DocumentHeaderConfig;
  logoConfig: DocumentLogoConfig;
  logoSelected: boolean;
  setLogoSelected: (selected: boolean) => void;
  patient: Patient;
  editorDomHtml: string;
  editorHtml: string;
  activeLoadedRecipeType: RegimeReceita | null;
  handleLogoPointerDown: (e: React.PointerEvent<HTMLDivElement>) => void;
  handleLogoPointerMove: (e: React.PointerEvent<HTMLDivElement>) => void;
  handleLogoPointerUp: (e: React.PointerEvent<HTMLDivElement>) => void;
  handleChangeLogoPosition: (position: DocumentLogoConfig["position"]) => void;
  handleChangeLogoSize: (size: DocumentLogoConfig["size"]) => void;
  handleChangeSecondaryLogoSize: (size: DocumentLogoConfig["size"]) => void;
  handleHeaderFieldChange: <K extends keyof DocumentHeaderConfig>(
    field: K,
    value: DocumentHeaderConfig[K],
  ) => void;
  handleResetHeaderFromProfile: () => void;
  readOnlyMirror?: boolean;
  offscreenForExport?: boolean;
}

const useIsomorphicLayoutEffect = typeof document !== "undefined" ? useLayoutEffect : useEffect;

export const EditorSheetViewport: React.FC<EditorSheetViewportProps> = ({
  sheetRef,
  editor,
  doctor,
  activeContext,
  pageOrientation,
  viaLayout,
  selectedFont,
  baseFontSize,
  headerSpacerMm = 0,
  docWatermark,
  watermarkOpacity,
  headerConfig,
  logoConfig,
  logoSelected,
  setLogoSelected,
  patient,
  editorDomHtml,
  editorHtml,
  activeLoadedRecipeType,
  handleLogoPointerDown,
  handleLogoPointerMove,
  handleLogoPointerUp,
  handleChangeLogoPosition,
  handleChangeLogoSize,
  handleChangeSecondaryLogoSize,
  handleHeaderFieldChange,
  handleResetHeaderFromProfile,
  readOnlyMirror = false,
  offscreenForExport = false,
}) => {
  const molduraEditorRef = useRef<HTMLDivElement>(null);
  const [availableWidth, setAvailableWidth] = useState<number>(0);
  const [zoomMode, setZoomMode] = useState<"fit" | "via1" | "real">("fit");

  const effectiveOrientation: DocumentOrientation =
    viaLayout === "2-vias" ? "landscape" : pageOrientation;
  const larguraFolhaEditor = larguraFolhaPx(effectiveOrientation);
  const alturaFolhaEditor = alturaFolhaPx(effectiveOrientation);

  useEffect(() => {
    setZoomMode("fit");
  }, [viaLayout, effectiveOrientation]);

  useIsomorphicLayoutEffect(() => {
    if (offscreenForExport) {
      setAvailableWidth(larguraFolhaEditor);
      return;
    }
    const moldura = molduraEditorRef.current;
    if (!moldura) {
      setAvailableWidth(0);
      return;
    }
    const atualizarLargura = (disponivel: number) => {
      if (disponivel > 0) {
        setAvailableWidth(disponivel);
      }
    };
    atualizarLargura(moldura.clientWidth);
    if (typeof ResizeObserver !== "undefined") {
      const obs = new ResizeObserver((entries) => {
        const disponivel = entries[0]?.contentRect.width;
        if (typeof disponivel === "number" && disponivel > 0) {
          atualizarLargura(disponivel);
        }
      });
      obs.observe(moldura);
      return () => obs.disconnect();
    }
    const onResize = () => atualizarLargura(moldura.clientWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [larguraFolhaEditor, offscreenForExport]);

  const fitZoom =
    availableWidth > 0
      ? Math.min(1, Number((availableWidth / larguraFolhaEditor).toFixed(4)))
      : 1;
  const via1Zoom =
    availableWidth > 0
      ? Math.min(1, Number((availableWidth / (larguraFolhaEditor * 0.52)).toFixed(4)))
      : 1;
  const sheetZoom = offscreenForExport
    ? 1
    : zoomMode === "real"
      ? 1
      : zoomMode === "via1" && viaLayout === "2-vias"
        ? via1Zoom
        : fitZoom;
  const showVia1Option = viaLayout === "2-vias" && availableWidth > 0 && availableWidth < 768;

  useEffect(() => {
    const preparar = () => prepararRaizDeImpressao(sheetRef.current, effectiveOrientation);
    const limpar = () => limparRaizDeImpressao();

    window.addEventListener("beforeprint", preparar);
    window.addEventListener("afterprint", limpar);
    return () => {
      window.removeEventListener("beforeprint", preparar);
      window.removeEventListener("afterprint", limpar);
      limpar();
    };
  }, [effectiveOrientation, sheetRef]);

  const regimeDuasVias: RegimeReceita =
    activeLoadedRecipeType === "controle_especial" ||
    /controle especial/i.test(headerConfig.badgeText || "")
      ? "controle_especial"
      : activeLoadedRecipeType === "antimicrobiano" ||
          /antimicrobiano/i.test(headerConfig.badgeText || "")
        ? "antimicrobiano"
        : "simples";

  const sheetNode = (
    <div
      ref={sheetRef}
      id="printable-a4-sheet"
      className={`a4-editor-canvas shrink-0 bg-white text-slate-900 rounded-lg folha-a4-shadow relative transition-[box-shadow] duration-200 ${
        effectiveOrientation === "landscape" ? "canvas-landscape" : "canvas-portrait"
      } ${viaLayout === "2-vias" ? "vias-2" : ""}`}
      style={
        {
          width: `${larguraFolhaEditor}px`,
          minHeight: `${alturaFolhaEditor}px`,
          "--sheet-zoom": sheetZoom,
          marginInline: zoomMode === "fit" || offscreenForExport ? "auto" : undefined,
          padding: effectiveOrientation === "landscape" ? "10mm 14mm" : "20mm",
          boxSizing: "border-box",
          backgroundColor: "#FFFFFF",
          color: "#0F172A",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          position: "relative",
          fontFamily: selectedFont.family,
          fontWeight: selectedFont.defaultWeight,
          fontSize: `${baseFontSize}pt`,
        } as React.CSSProperties
      }
    >
        <WatermarkOverlay
          type={docWatermark}
          opacity={watermarkOpacity}
          orientation={effectiveOrientation}
        />

        {/* LOGOTIPO NO MODO LIVRE (apenas 1-via) */}
        {viaLayout === "1-via" &&
          logoConfig.dataUrl &&
          logoConfig.visible &&
          logoConfig.position === "free" && (
            <div
              role="group"
              aria-label="Logotipo institucional posicionável"
              onPointerDown={handleLogoPointerDown}
              onPointerMove={handleLogoPointerMove}
              onPointerUp={handleLogoPointerUp}
              onClick={(e) => {
                e.stopPropagation();
                setLogoSelected(true);
              }}
              className={`absolute select-none z-30 group touch-none cursor-move transition-shadow ${
                logoSelected ? "ring-2 ring-[var(--accent-focus)] rounded p-1" : ""
              }`}
              style={{
                left: `${logoConfig.x ?? 4}%`,
                top: `${logoConfig.y ?? 3}%`,
              }}
            >
              <img
                src={logoConfig.dataUrl}
                alt="Logotipo Institucional"
                className={`${getLogoSizeClass(logoConfig.size)} object-contain pointer-events-none drop-shadow-xs`}
              />

              <div className="no-print opacity-0 group-hover:opacity-100 transition-opacity absolute -top-8 left-0 bg-slate-900 text-white rounded-lg px-2 py-1 flex items-center gap-1.5 shadow-[var(--elevation-high)] text-xs whitespace-nowrap">
                <Icon name="open_with" size={12} className="text-[var(--icon-on-navy-active)]" />
                <span>Arraste para posicionar</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleChangeLogoPosition("top-center");
                  }}
                  className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-xs cursor-pointer"
                  title="Alinhar ao centro do topo"
                >
                  Centralizar
                </button>
              </div>
            </div>
          )}

        {/* AVISO E RESTAURAÇÃO DE CABEÇALHO OCULTADO (no-print) */}
        {!headerConfig.showHeader && (
          <>
            <div className="no-print mb-4 p-2.5 rounded-xl bg-[var(--surface-card-lit)] border border-[var(--hairline)] border-l-[3px] border-l-[var(--accent-amber)] text-[var(--ink-secondary)] text-xs flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Icon
                  name="visibility_off"
                  size={16}
                  className="text-[var(--accent-amber)] shrink-0"
                />
                <span>
                  <strong className="text-[var(--ink-primary)]">Cabeçalho Ocultado:</strong> Espaço
                  superior reservado para papel pré-timbrado.
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleHeaderFieldChange("showHeader", true)}
                className="btn-tactile-secondary min-h-[44px] px-3 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Icon name="visibility" size={14} />
                <span>Restaurar Cabeçalho</span>
              </button>
            </div>
            {viaLayout === "1-via" && headerSpacerMm > 0 && (
              <div aria-hidden="true" style={{ height: `${headerSpacerMm}mm`, flexShrink: 0 }} />
            )}
          </>
        )}

        {viaLayout === "1-via" && (
          <EditorSingleViaCanvas
            editor={editor}
            pageOrientation={effectiveOrientation}
            headerConfig={headerConfig}
            logoConfig={logoConfig}
            patient={patient}
            handleHeaderFieldChange={handleHeaderFieldChange}
            handleResetHeaderFromProfile={handleResetHeaderFromProfile}
            handleChangeLogoPosition={handleChangeLogoPosition}
            handleChangeLogoSize={handleChangeLogoSize}
            handleChangeSecondaryLogoSize={handleChangeSecondaryLogoSize}
            readOnlyMirror={readOnlyMirror || offscreenForExport}
            editorDomHtml={editorDomHtml}
            editorHtml={editorHtml}
          />
        )}

        {viaLayout === "2-vias" && (
          <EditorTwoViasCanvas
            editor={editor}
            doctor={doctor}
            activeContext={activeContext}
            headerConfig={headerConfig}
            logoConfig={logoConfig}
            patient={patient}
            editorDomHtml={editorDomHtml}
            editorHtml={editorHtml}
            regime={regimeDuasVias}
            fontFamilyId={selectedFont.id}
            baseFontSize={baseFontSize}
            readOnlyMirror={readOnlyMirror || offscreenForExport}
          />
        )}

        {/* AVISO E RESTAURAÇÃO DE RODAPÉ OCULTADO (no-print) */}
        {!headerConfig.showFooter && viaLayout === "1-via" && (
          <div className="no-print mt-4 p-2.5 rounded-xl bg-[var(--surface-card-lit)] border border-[var(--hairline)] border-l-[3px] border-l-[var(--border-control)] text-[var(--ink-secondary)] text-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Icon name="visibility_off" size={14} className="text-[var(--ink-muted)] shrink-0" />
              <span>
                <strong className="text-[var(--ink-primary)]">Rodapé Ocultado:</strong> Carimbo e
                assinatura não serão impressos.
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleHeaderFieldChange("showFooter", true)}
              className="btn-tactile-secondary min-h-[44px] px-3 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Icon name="visibility" size={14} />
              <span>Restaurar Rodapé</span>
            </button>
          </div>
        )}
    </div>
  );

  if (offscreenForExport) {
    return (
      <div
        aria-hidden="true"
        inert={true}
        className="fixed -left-[99999px] top-0 pointer-events-none opacity-0"
        style={{ width: `${larguraFolhaEditor}px` }}
      >
        {sheetNode}
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 flex flex-col">
      {fitZoom < 0.92 && (
        <div className="no-print mb-1.5 flex items-center justify-end gap-2">
          <div
            role="group"
            aria-label="Escala de visualização da folha A4"
            className="inline-flex items-center rounded-xl bg-[var(--surface-card)] border border-[var(--hairline)] p-0.5 shadow-[var(--elevation-low)]"
          >
            <button
              type="button"
              aria-pressed={zoomMode === "fit"}
              onClick={() => setZoomMode("fit")}
              className={`touch-target min-h-[44px] px-2.5 rounded-[10px] text-[13px] font-semibold transition-[background-color,color] duration-150 cursor-pointer clinical-tabular-nums focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none ${
                zoomMode === "fit"
                  ? "pill-tactile-active font-bold"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
              title="Ajustar folha inteira à largura disponível"
            >
              Ajustar ({Math.round(fitZoom * 100)}%)
            </button>
            {showVia1Option && (
              <button
                type="button"
                aria-pressed={zoomMode === "via1"}
                onClick={() => setZoomMode("via1")}
                className={`touch-target min-h-[44px] px-2.5 rounded-[10px] text-[13px] font-semibold transition-[background-color,color] duration-150 cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none ${
                  zoomMode === "via1"
                    ? "pill-tactile-active font-bold"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
                title="Ampliar foco na 1ª via com rolagem horizontal"
              >
                1ª Via
              </button>
            )}
            <button
              type="button"
              aria-pressed={zoomMode === "real"}
              onClick={() => setZoomMode("real")}
              className={`touch-target min-h-[44px] px-2.5 rounded-[10px] text-[13px] font-semibold transition-[background-color,color] duration-150 cursor-pointer clinical-tabular-nums focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none ${
                zoomMode === "real"
                  ? "pill-tactile-active font-bold"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
              title="Inspecionar folha em tamanho real (100%)"
            >
              100%
            </button>
          </div>
        </div>
      )}
      <div
        ref={molduraEditorRef}
        className={`w-0 min-w-full max-w-full py-2 ${
          zoomMode === "fit" ? "overflow-hidden" : "overflow-x-auto custom-scrollbar"
        }`}
      >
        {sheetNode}
      </div>
    </div>
  );
};
