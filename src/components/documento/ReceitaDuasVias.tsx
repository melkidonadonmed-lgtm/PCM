import type React from "react";
import type { Patient, PrescriptionItem } from "../../types";
import {
  agruparPorVia,
  type IdentidadeDocumento,
  rotuloApresentacao,
} from "../../utils/documentoClinico";
import { resolveEffectiveSheetConfig } from "../../utils/prescriptionConfig";
import { Icon } from "../Icon";
import { ReceitaViaShell } from "./ReceitaViaShell";

/** Regime da receita em folha A4: simples (PEC meia-folha, retrato inteiro ou 2 vias), antimicrobiano (2 vias) ou controle especial (2 vias Portaria 344/98). */
export type RegimeDuasVias = "simples" | "controle_especial" | "antimicrobiano";

interface ReceitaDuasViasProps {
  regime: RegimeDuasVias;
  identidade: IdentidadeDocumento;
  patient: Patient;
  nomePaciente: string;
  items: PrescriptionItem[];
  emissao: Date;
  sheetTopBanner?: React.ReactNode;
}

const TINTA = "#0F172A";
const TINTA_SUAVE = "#334155";
const TINTA_APAGADA = "#64748B";
const FILETE = "#94A3B8";

const rotulo: React.CSSProperties = {
  margin: 0,
  fontSize: 7.5,
  fontWeight: 700,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  color: TINTA_APAGADA,
};

interface CorpoPrescricaoProps {
  items: PrescriptionItem[];
  compacto: boolean;
  effectiveFontSizePt: number;
}

const CorpoPrescricao: React.FC<CorpoPrescricaoProps> = ({
  items,
  compacto,
  effectiveFontSizePt,
}) => {
  const escala = effectiveFontSizePt / 11;
  const tamanhoTituloItem = Math.round((compacto ? 11.5 : 14) * escala * 10) / 10;
  const tamanhoPosologia = Math.round((compacto ? 11 : 13) * escala * 10) / 10;

  return (
    <>
      <p style={{ ...rotulo, fontSize: compacto ? 8 : 9.5, color: TINTA_SUAVE }}>Prescrição</p>
      {items.length === 0 ? (
        <section
          style={{ minHeight: compacto ? 200 : 340 }}
          aria-label="Espaço em branco para prescrição e anotações à mão"
        />
      ) : (
        agruparPorVia(items).map((grupo) => (
          <div key={grupo.via} style={{ marginTop: compacto ? 4 : 10 }}>
            <p style={{ ...rotulo, fontSize: compacto ? 8 : 9.5 }}>{grupo.via}</p>
            <ol
              style={{
                margin: "2px 0 0",
                padding: 0,
                listStyle: "none",
                fontFamily: "inherit",
                color: TINTA,
              }}
            >
              {grupo.itens.map((item, idx) => {
                const apresentacao = rotuloApresentacao(item);
                return (
                  <li key={item.id} style={{ marginTop: idx === 0 ? 0 : compacto ? 6 : 10 }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "baseline",
                        gap: 6,
                        fontSize: tamanhoTituloItem,
                        lineHeight: 1.35,
                      }}
                    >
                      <span style={{ fontWeight: 700 }}>
                        {idx + 1}. {item.name}
                        {apresentacao && (
                          <span style={{ fontWeight: 500, color: TINTA_SUAVE }}>
                            {" "}
                            ({apresentacao})
                          </span>
                        )}
                      </span>
                      <span
                        aria-hidden="true"
                        style={{
                          flex: 1,
                          minWidth: 14,
                          borderBottom: `1px dotted ${TINTA_APAGADA}`,
                          transform: "translateY(-3px)",
                        }}
                      />
                      <span style={{ fontWeight: 600, whiteSpace: "nowrap" }}>{item.quantity}</span>
                    </div>
                    <p
                      style={{
                        margin: "1px 0 0",
                        paddingLeft: 14,
                        fontSize: tamanhoPosologia,
                        lineHeight: 1.45,
                        color: TINTA_SUAVE,
                        whiteSpace: "pre-wrap",
                      }}
                    >
                      {item.instructions}
                    </p>
                    {item.scheduleTimes && item.scheduleTimes.length > 0 && (
                      <p
                        style={{
                          margin: 0,
                          paddingLeft: 14,
                          fontSize: compacto ? 8.5 : 10,
                          color: TINTA_SUAVE,
                        }}
                      >
                        Horários sugeridos: {item.scheduleTimes.join(" • ")}
                      </p>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        ))
      )}
    </>
  );
};

/**
 * Receita em folha única A4:
 *  - simples: respeita `folha.simpleRxLayout` (`pec_half_landscape`, `portrait_full` ou `two_vias_landscape`);
 *  - antimicrobiano (RDC Anvisa nº 471/2021): sempre 2 vias lado a lado em paisagem;
 *  - controle especial (Portaria SVS/MS nº 344/98): sempre 2 vias lado a lado em paisagem com quadros legais.
 */
export const ReceitaDuasVias: React.FC<ReceitaDuasViasProps> = ({
  regime,
  identidade,
  patient,
  nomePaciente,
  items,
  emissao,
  sheetTopBanner,
}) => {
  const folha = identidade.folha ?? resolveEffectiveSheetConfig(null, regime);
  const simples = regime === "simples";

  // Receita Simples em A4 Retrato folha inteira (sem linha de corte e sem modo compacto)
  if (simples && folha.orientation === "portrait" && folha.viaLayout === "1-via") {
    return (
      <div
        style={{
          position: "relative",
          zIndex: 1,
          flex: 1,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <ReceitaViaShell
          via={1}
          regime="simples"
          identidade={identidade}
          folha={folha}
          patient={patient}
          nomePaciente={nomePaciente}
          emissao={emissao}
          compacto={false}
          sheetTopBanner={sheetTopBanner}
        >
          <CorpoPrescricao
            items={items}
            compacto={false}
            effectiveFontSizePt={folha.effectiveFontSizePt}
          />
        </ReceitaViaShell>
      </div>
    );
  }

  const renderSegundaVia = !simples || folha.viaLayout === "2-vias";
  const mostrarRotuloViaSimples = simples && folha.viaLayout === "2-vias";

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
        sheetTopBanner={sheetTopBanner}
      >
        <CorpoPrescricao items={items} compacto effectiveFontSizePt={folha.effectiveFontSizePt} />
      </ReceitaViaShell>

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

      {renderSegundaVia ? (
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
          sheetTopBanner={sheetTopBanner}
        >
          <CorpoPrescricao items={items} compacto effectiveFontSizePt={folha.effectiveFontSizePt} />
        </ReceitaViaShell>
      ) : (
        <div aria-hidden="true" />
      )}
    </div>
  );
};

export default ReceitaDuasVias;
