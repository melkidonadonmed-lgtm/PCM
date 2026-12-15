import type React from "react";
import type { Patient, RegimeReceita } from "../../types";
import { enderecoDoPaciente, type IdentidadeDocumento } from "../../utils/documentoClinico";
import type { EffectiveSheetConfig } from "../../utils/prescriptionConfig";
import { AssinaturaMedico } from "./AssinaturaMedico";
import { CabecalhoInstitucional } from "./CabecalhoInstitucional";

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

const quadro: React.CSSProperties = {
  padding: "4px 8px",
  border: `1px solid ${FILETE}`,
  borderRadius: 3,
  fontSize: 9.5,
  lineHeight: 1.45,
  color: TINTA,
};

/** Campo a preencher à mão: rótulo seguido de linha. */
const Campo: React.FC<{ nome: string; largura?: string }> = ({ nome, largura = "100%" }) => (
  <span
    style={{ display: "inline-flex", alignItems: "flex-end", gap: 4, width: largura, marginTop: 6 }}
  >
    <span style={{ whiteSpace: "nowrap" }}>{nome}:</span>
    <span style={{ flex: 1, borderBottom: `1px solid ${FILETE}`, height: 10 }} />
  </span>
);

export interface ReceitaViaShellProps {
  via: 1 | 2;
  regime: RegimeReceita;
  identidade: IdentidadeDocumento;
  folha: EffectiveSheetConfig;
  patient: Patient;
  nomePaciente: string;
  emissao: Date;
  compacto?: boolean;
  /** Exibe selo 1ª/2ª via mesmo na receita simples quando em modo 2 vias lado a lado. */
  mostrarRotuloViaSimples?: boolean;
  /** Oculta a caixa padrão de paciente quando o Editor A4 optar por banner desativado em receita simples. */
  mostrarQuadroPaciente?: boolean;
  /** Título customizado opcional (ex.: Editor A4). */
  tituloCustomizado?: string;
  /** Faixa opcional impressa no topo de cada via (ex.: carimbo de receita histórica vencida ou anulada). */
  sheetTopBanner?: React.ReactNode;
  /** Slot para o corpo da prescrição (itens estruturados ou `<EditorContent />` / HTML espelhado). */
  children: React.ReactNode;
}

/**
 * Casca regulatória canônica e única da via de receita (usada tanto pela Bancada/PrintPreview
 * quanto pelo Editor A4).
 *
 * Invariante YMYL:
 * - Em `antimicrobiano` (RDC 471/2021) e `controle_especial` (Portaria 344/98), `showHeader: false`
 *   oculta apenas o timbre institucional decorativo (inserindo `headerSpacerMm`), mas NUNCA oculta
 *   Identificação do Emitente, Paciente/Endereço, rótulos de via, Validade 10 dias, Dispensação,
 *   Comprador/Fornecedor ou Assinatura/Data.
 */
export const ReceitaViaShell: React.FC<ReceitaViaShellProps> = ({
  via,
  regime,
  identidade,
  folha,
  patient,
  nomePaciente,
  emissao,
  compacto = true,
  mostrarRotuloViaSimples = false,
  mostrarQuadroPaciente = true,
  tituloCustomizado,
  sheetTopBanner,
  children,
}) => {
  const simples = regime === "simples";
  const controleEspecial = regime === "controle_especial";
  const antimicrobiano = regime === "antimicrobiano";
  const { medico } = identidade;

  const endereco = enderecoDoPaciente(patient);
  const documento = patient?.documentNumber?.trim() || "";
  const idade = patient?.ageText?.trim() || "";
  const sexo =
    patient?.sex === "M" ? "Sexo: Masculino" : patient?.sex === "F" ? "Sexo: Feminino" : "";
  const peso =
    patient?.weightKg && patient.weightKg > 0
      ? `${String(patient.weightKg).replace(".", ",")} kg`
      : "";

  const viaLabel = controleEspecial
    ? via === 1
      ? "1ª via — Farmácia (retenção)"
      : "2ª via — Paciente (orientação)"
    : antimicrobiano
      ? via === 1
        ? "1ª via — Paciente"
        : "2ª via — Farmácia (retenção)"
      : mostrarRotuloViaSimples
        ? via === 1
          ? "1ª via"
          : "2ª via"
        : "";

  const showPacienteBox = !simples || mostrarQuadroPaciente;
  const showFooterEffective = folha.mandatoryRegulatoryBlocks || folha.showFooter;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        minWidth: 0,
        flex: 1,
        fontFamily: folha.fontFamilyCss,
        fontWeight: folha.fontWeight,
        color: TINTA,
      }}
    >
      {sheetTopBanner}
      {folha.showHeader ? (
        <CabecalhoInstitucional cabecalho={identidade.cabecalho} compacto={compacto} />
      ) : folha.headerSpacerMm > 0 ? (
        <div
          aria-hidden="true"
          data-preprinted-spacer-mm={folha.headerSpacerMm}
          style={{ height: `${folha.headerSpacerMm}mm`, flexShrink: 0 }}
        />
      ) : null}

      <div
        style={{
          marginTop: compacto ? 7 : 16,
          display: "flex",
          alignItems: "baseline",
          justifyContent: compacto || viaLabel ? "space-between" : "center",
          gap: 10,
        }}
      >
        <h1
          style={{
            margin: 0,
            fontFamily: "inherit",
            fontSize: compacto ? 13.5 : 17,
            fontWeight: 700,
            letterSpacing: "0.07em",
            textTransform: "uppercase",
            color: TINTA,
          }}
        >
          {tituloCustomizado ||
            (controleEspecial ? "Receituário de Controle Especial" : "Receituário Médico")}
        </h1>
        {viaLabel && (
          <p
            style={{
              margin: 0,
              fontSize: 8.5,
              fontWeight: 700,
              letterSpacing: "0.05em",
              textTransform: "uppercase",
              color: TINTA,
              whiteSpace: "nowrap",
            }}
          >
            {viaLabel}
          </p>
        )}
      </div>

      {antimicrobiano && (
        <p style={{ margin: "2px 0 0", fontSize: 8.5, color: TINTA_SUAVE }}>
          Antimicrobiano — receita válida por 10 dias a contar da data de emissão (RDC Anvisa nº
          471/2021).
        </p>
      )}

      {/* Identificação do emitente em quadro próprio (obrigatória em 2 vias: antimicrobiano e controle especial) */}
      {!simples && (
        <div style={{ ...quadro, marginTop: 7 }}>
          <p style={rotulo}>Identificação do emitente</p>
          {medico.nome || medico.registro ? (
            <>
              <p style={{ margin: "2px 0 0", fontSize: 11, fontWeight: 700 }}>
                {medico.nome || "Médico(a)"}{" "}
                {medico.registro && (
                  <span style={{ fontWeight: 600, color: TINTA_SUAVE }}>— {medico.registro}</span>
                )}
              </p>
              <p style={{ margin: 0, fontSize: 9, color: TINTA_SUAVE }}>
                {[
                  medico.endereco,
                  medico.cidadeUf && !medico.endereco.includes(medico.cidadeUf)
                    ? medico.cidadeUf
                    : "",
                  medico.telefone ? `Tel. ${medico.telefone}` : "",
                ]
                  .filter(Boolean)
                  .join(" • ") || "\u00A0"}
              </p>
            </>
          ) : (
            <>
              <div>
                <Campo nome="Médico(a)" largura="62%" /> <Campo nome="CRM/UF" largura="35%" />
              </div>
              <Campo nome="Endereço / Telefone" />
            </>
          )}
        </div>
      )}

      {/* Identificação do paciente; endereço obrigatório na receita de controle especial */}
      {showPacienteBox && (
        <div
          style={{
            ...quadro,
            marginTop: simples ? (compacto ? 8 : 14) : 5,
            padding: compacto ? "4px 8px" : "7px 12px",
          }}
        >
          <p style={rotulo}>Paciente</p>
          {nomePaciente ? (
            <p style={{ margin: "2px 0 0", fontSize: compacto ? 11 : 13 }}>
              <strong style={{ fontWeight: 700 }}>{nomePaciente}</strong>
              {documento && <span style={{ color: TINTA_SUAVE }}> — Doc. {documento}</span>}
              {idade && <span style={{ color: TINTA_SUAVE }}> — {idade}</span>}
              {sexo && <span style={{ color: TINTA_SUAVE }}> — {sexo}</span>}
              {peso && <span style={{ color: TINTA_SUAVE }}> — {peso}</span>}
            </p>
          ) : (
            <Campo nome="Nome" />
          )}
          {controleEspecial &&
            (endereco ? (
              <p style={{ margin: 0, fontSize: 9, color: TINTA_SUAVE }}>Endereço: {endereco}</p>
            ) : (
              <Campo nome="Endereço" />
            ))}
        </div>
      )}

      {/* Corpo da prescrição (slot estruturado ou Tiptap Editor) */}
      <div style={{ marginTop: compacto ? 9 : 16, flex: 1, minHeight: 0 }}>{children}</div>

      {/* Blocos regulatórios obrigatórios de dispensação/comprador/fornecedor (jamais ocultáveis) */}
      {antimicrobiano && (
        <div style={{ ...quadro, marginTop: 8, fontSize: 8.5 }}>
          <p style={rotulo}>Dispensação — preenchimento da farmácia</p>
          <Campo nome="Data" largura="28%" /> <Campo nome="Quantidade aviada" largura="38%" />{" "}
          <Campo nome="Lote" largura="30%" />
        </div>
      )}

      {controleEspecial &&
        (via === 1 ? (
          <div style={{ marginTop: 8, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
            <div style={{ ...quadro, fontSize: 8.5 }}>
              <p style={rotulo}>Identificação do comprador</p>
              <Campo nome="Nome" />
              <Campo nome="RG" largura="48%" /> <Campo nome="Órgão emissor" largura="48%" />
              <Campo nome="Endereço" />
              <Campo nome="Cidade/UF" largura="58%" /> <Campo nome="Telefone" largura="38%" />
            </div>
            <div style={{ ...quadro, fontSize: 8.5 }}>
              <p style={rotulo}>Identificação do fornecedor</p>
              <Campo nome="Farmácia/Drogaria" />
              <Campo nome="Quantidade dispensada" />
              <Campo nome="Lote" largura="58%" /> <Campo nome="Data" largura="38%" />
              <span
                style={{
                  display: "block",
                  marginTop: 20,
                  paddingTop: 2,
                  borderTop: `1px solid ${FILETE}`,
                  textAlign: "center",
                  fontSize: 7.5,
                  color: TINTA_APAGADA,
                }}
              >
                Assinatura do farmacêutico
              </span>
            </div>
          </div>
        ) : (
          <div style={{ ...quadro, marginTop: 8, fontSize: 8.5, color: TINTA_SUAVE }}>
            <p style={rotulo}>Orientações ao paciente (Portaria SVS/MS nº 344/98)</p>
            <p style={{ margin: "4px 0 0" }}>
              • Medicamento sujeito a controle especial. Uso estritamente individual conforme
              prescrito.
            </p>
            <p style={{ margin: 0 }}>
              • Não altere as doses nem interrompa o tratamento sem prévia avaliação médica.
            </p>
            <p style={{ margin: 0 }}>
              • Mantenha fora do alcance de crianças, em local seguro e protegido de luz e umidade.
            </p>
          </div>
        ))}

      {showFooterEffective && (
        <AssinaturaMedico medico={medico} emissao={emissao} compacto={compacto} />
      )}
    </div>
  );
};

export default ReceitaViaShell;
