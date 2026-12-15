import { type Editor, EditorContent } from "@tiptap/react";
import type React from "react";
import type {
  BaseFontSizePt,
  CanonicalFontId,
  DoctorProfile,
  DocumentHeaderConfig,
  DocumentLogoConfig,
  Patient,
  RegimeReceita,
  WorkContext,
} from "../../types";
import { resolverIdentidade } from "../../utils/documentoClinico";
import { resolveEffectiveSheetConfig } from "../../utils/prescriptionConfig";
import { ReceitaViaShell } from "../documento/ReceitaViaShell";
import { Icon } from "../Icon";
import { isEditorReady } from "./editorConfigAndFormatters";
import { SanitizedHtmlView } from "./SanitizedHtmlView";

export interface EditorTwoViasCanvasProps {
  editor: Editor | null;
  doctor: DoctorProfile;
  activeContext: WorkContext | null;
  headerConfig: DocumentHeaderConfig;
  logoConfig: DocumentLogoConfig;
  patient: Patient;
  editorDomHtml: string;
  editorHtml: string;
  regime: RegimeReceita;
  fontFamilyId: string;
  baseFontSize: number;
  readOnlyMirror?: boolean;
}

const FILETE = "#94A3B8";
const TINTA_APAGADA = "#64748B";

/**
 * Canvas de 2 vias do Editor A4: usa a mesma casca regulatória canônica (`ReceitaViaShell`)
 * da bancada de Receitas e do `PrintPreview`, garantindo 100% de paridade legal (Portaria 344/98
 * e RDC 471/2021) sem duplicar cabeçalhos, quadros de comprador/fornecedor ou ramos mortos em retrato.
 */
export const EditorTwoViasCanvas: React.FC<EditorTwoViasCanvasProps> = ({
  editor,
  doctor,
  activeContext,
  headerConfig,
  logoConfig,
  patient,
  editorDomHtml,
  editorHtml,
  regime,
  fontFamilyId,
  baseFontSize,
  readOnlyMirror = false,
}) => {
  const tipoDoc =
    regime === "controle_especial"
      ? "special_prescription"
      : regime === "antimicrobiano"
        ? "antimicrobial_prescription"
        : "prescription";

  const baseIdentidade = resolverIdentidade(doctor, activeContext, tipoDoc);
  const identidade = {
    ...baseIdentidade,
    cabecalho: {
      ...baseIdentidade.cabecalho,
      titulo: headerConfig.clinicName || baseIdentidade.cabecalho.titulo,
      linhas: headerConfig.clinicAddress
        ? headerConfig.clinicAddress.split(" • ").filter(Boolean)
        : baseIdentidade.cabecalho.linhas,
      logo: logoConfig.visible ? logoConfig.dataUrl || baseIdentidade.cabecalho.logo : undefined,
      logoSecundario:
        logoConfig.secondaryVisible === false
          ? undefined
          : logoConfig.secondaryDataUrl || baseIdentidade.cabecalho.logoSecundario,
    },
  };

  const folha = resolveEffectiveSheetConfig(activeContext, regime, {
    fontFamilyId: fontFamilyId as CanonicalFontId,
    baseFontSize: baseFontSize as BaseFontSizePt,
    showHeader: headerConfig.showHeader,
    showFooter: headerConfig.showFooter,
  });

  const nomePaciente = patient?.name?.trim() || headerConfig.patientCustomText?.trim() || "";
  const emissao = new Date();
  const rawMirrorHtml =
    editorDomHtml || editorHtml || (isEditorReady(editor) ? editor.getHTML() : "");
  const mostrarRotuloViaSimples = regime === "simples";

  return (
    <div
      style={{
        position: "relative",
        zIndex: 1,
        flex: 1,
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1fr)",
        columnGap: 16,
      }}
    >
      {/* 1ª VIA — Editor Tiptap interativo ou espelho sanitizado offscreen */}
      <ReceitaViaShell
        via={1}
        regime={regime}
        identidade={identidade}
        folha={folha}
        patient={patient}
        nomePaciente={nomePaciente}
        emissao={emissao}
        compacto
        mostrarRotuloViaSimples={mostrarRotuloViaSimples}
        mostrarQuadroPaciente={headerConfig.showPatientBanner !== false}
      >
        <div className="text-slate-900 py-1">
          {readOnlyMirror ? (
            <SanitizedHtmlView
              className="ProseMirror via-preview-content outline-none leading-relaxed text-inherit"
              html={rawMirrorHtml}
            />
          ) : (
            <EditorContent editor={editor} />
          )}
        </div>
      </ReceitaViaShell>

      {/* Linha de corte central */}
      <div
        aria-hidden="true"
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          borderLeft: `1px dotted ${FILETE}`,
          width: 0,
        }}
      >
        <span
          style={{
            backgroundColor: "#FFFFFF",
            color: TINTA_APAGADA,
            transform: "translateX(-0.5px)",
            padding: "4px 0",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name="content_cut" size={12} style={{ transform: "rotate(90deg)" }} />
        </span>
      </div>

      {/* 2ª VIA — Espelho em tempo real sanitizado */}
      <ReceitaViaShell
        via={2}
        regime={regime}
        identidade={identidade}
        folha={folha}
        patient={patient}
        nomePaciente={nomePaciente}
        emissao={emissao}
        compacto
        mostrarRotuloViaSimples={mostrarRotuloViaSimples}
        mostrarQuadroPaciente={headerConfig.showPatientBanner !== false}
      >
        <div className="text-slate-900 py-1">
          <SanitizedHtmlView
            className="ProseMirror via-preview-content outline-none leading-relaxed text-inherit"
            html={rawMirrorHtml}
          />
        </div>
      </ReceitaViaShell>
    </div>
  );
};
