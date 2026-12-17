import type React from "react";
import type {
  DoctorProfile,
  ExamItem,
  MedicalCertificate,
  MedicalReferral,
  Patient,
  PrescriptionItem,
  WatermarkType,
  WorkContext,
} from "../../types";
import {
  dataCurta,
  nomeDoPaciente,
  numeroPorExtenso,
  resolverIdentidade,
  type TipoDocumento,
  tituloDoDocumento,
} from "../../utils/documentoClinico";
import { resolveEffectiveSheetConfig } from "../../utils/prescriptionConfig";
import { WatermarkOverlay } from "../WatermarkOverlay";
import { AssinaturaMedico } from "./AssinaturaMedico";
import { CabecalhoInstitucional } from "./CabecalhoInstitucional";
import { ReceitaDuasVias } from "./ReceitaDuasVias";

export interface DocumentoClinicoProps {
  tipo: TipoDocumento;
  doctor: DoctorProfile;
  patient: Patient;
  activeContext?: WorkContext | null;
  /** Itens já filtrados para este documento (simples, antimicrobianos OU controle especial — nunca misturados). */
  prescriptionItems?: PrescriptionItem[];
  exams?: ExamItem[];
  examIndication?: string;
  certificate?: MedicalCertificate;
  referral?: MedicalReferral;
  /** Marca d'água da folha; por padrão, a do local de atendimento ativo. */
  marcaDagua?: WatermarkType;
  emissao?: Date;
  /** Faixa impressa no topo do documento (em 2 vias, replicada em ambas as vias). */
  sheetTopBanner?: React.ReactNode;
}

const TINTA = "#0F172A";
const TINTA_SUAVE = "#334155";
const TINTA_APAGADA = "#64748B";
const FILETE = "#CBD5E1";

const rotulo: React.CSSProperties = {
  margin: 0,
  fontSize: 9.5,
  fontWeight: 700,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  color: TINTA_APAGADA,
};

const Secao: React.FC<{ titulo: string; children: React.ReactNode }> = ({ titulo, children }) => (
  <section className="print-avoid-break" style={{ marginTop: 18 }}>
    <p style={rotulo}>{titulo}</p>
    <div
      style={{
        marginTop: 4,
        fontFamily: "inherit",
        fontSize: 13.5,
        lineHeight: 1.6,
        color: TINTA,
        whiteSpace: "pre-wrap",
      }}
    >
      {children}
    </div>
  </section>
);

/**
 * Conteúdo do documento clínico, diagramado para a FolhaA4. É o ÚNICO desenho
 * de receita, pedido de exames, atestado e encaminhamento: a prévia na tela, a
 * impressão e o PDF saem todos deste componente.
 */
export const DocumentoClinico: React.FC<DocumentoClinicoProps> = ({
  tipo,
  doctor,
  patient,
  activeContext = null,
  prescriptionItems = [],
  exams = [],
  examIndication = "",
  certificate,
  referral,
  marcaDagua,
  emissao = new Date(),
  sheetTopBanner,
}) => {
  const identidade = resolverIdentidade(doctor, activeContext, tipo);
  const folha = identidade.folha ?? resolveEffectiveSheetConfig(activeContext, "receita_simples");
  const paciente = nomeDoPaciente(patient, identidade.exemplo, [
    certificate?.patientName,
    referral?.patientName,
  ]);
  const documentoPaciente =
    patient?.documentNumber?.trim() ||
    certificate?.documentNumber?.trim() ||
    referral?.documentNumber?.trim() ||
    "";
  const idade = patient?.ageText?.trim() || "";
  const peso =
    patient?.weightKg && patient.weightKg > 0
      ? `${String(patient.weightKg).replace(".", ",")} kg`
      : "";
  const marca = marcaDagua ?? folha.watermarkType ?? "none";

  const fundo = (
    <WatermarkOverlay
      type={marca}
      opacity={folha.watermarkOpacity}
      orientation={folha.orientation}
    />
  );

  if (
    tipo === "prescription" ||
    tipo === "special_prescription" ||
    tipo === "antimicrobial_prescription"
  ) {
    const regime =
      tipo === "special_prescription"
        ? "controle_especial"
        : tipo === "antimicrobial_prescription"
          ? "antimicrobiano"
          : "simples";
    return (
      <>
        {fundo}
        <ReceitaDuasVias
          regime={regime}
          identidade={identidade}
          patient={patient}
          nomePaciente={paciente}
          items={prescriptionItems}
          emissao={emissao}
          sheetTopBanner={sheetTopBanner}
        />
      </>
    );
  }

  const dadosPaciente = [
    documentoPaciente && { rotulo: "Documento", valor: documentoPaciente },
    idade && { rotulo: "Idade", valor: idade },
    peso && { rotulo: "Peso", valor: peso },
  ].filter(Boolean) as Array<{ rotulo: string; valor: string }>;

  const escala = folha.baseFontSizePt / 11;

  return (
    <>
      {fundo}
      <div
        style={{
          position: "relative",
          zIndex: 1,
          display: "flex",
          flexDirection: "column",
          flex: 1,
          fontFamily: folha.fontFamilyCss,
          fontWeight: folha.fontWeight,
          color: TINTA,
        }}
      >
        {sheetTopBanner}
        {folha.showHeader ? (
          <CabecalhoInstitucional cabecalho={identidade.cabecalho} />
        ) : folha.headerSpacerMm > 0 ? (
          <div aria-hidden="true" style={{ height: `${folha.headerSpacerMm}mm`, flexShrink: 0 }} />
        ) : null}

        <h1
          style={{
            margin: "20px 0 0",
            textAlign: "center",
            fontFamily: "inherit",
            fontSize: 18,
            fontWeight: 700,
            letterSpacing: "0.09em",
            textTransform: "uppercase",
            color: TINTA,
          }}
        >
          {tituloDoDocumento(tipo, activeContext)}
        </h1>

        {/* Identificação do paciente */}
        <div
          style={{
            marginTop: 16,
            padding: "8px 0",
            display: "flex",
            alignItems: "baseline",
            justifyContent: "space-between",
            gap: 20,
            borderTop: `1px solid ${FILETE}`,
            borderBottom: `1px solid ${FILETE}`,
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: 13.5,
              color: TINTA,
              minWidth: 0,
              flex: 1,
              display: "flex",
              alignItems: "baseline",
              gap: 6,
            }}
          >
            <span style={{ ...rotulo, display: "inline" }}>Paciente</span>
            {paciente ? (
              <strong style={{ fontWeight: 700 }}>{paciente}</strong>
            ) : (
              <span
                role="img"
                aria-label="Linha para nome do paciente à mão"
                style={{
                  flex: 1,
                  maxWidth: 380,
                  borderBottom: `1px solid ${FILETE}`,
                  height: 14,
                  display: "inline-block",
                }}
              />
            )}
          </p>
          <p
            style={{
              margin: 0,
              display: "flex",
              gap: 18,
              flexShrink: 0,
              fontSize: 12,
              color: TINTA_SUAVE,
            }}
          >
            {dadosPaciente.map((dado) => (
              <span key={dado.rotulo}>
                <span style={{ ...rotulo, display: "inline", marginRight: 5 }}>{dado.rotulo}</span>
                <span style={{ fontWeight: 600 }}>{dado.valor}</span>
              </span>
            ))}
          </p>
        </div>

        <main style={{ marginTop: 8 }}>
          {/* 1. Solicitação de exames */}
          {tipo === "exams" && (
            <>
              {examIndication.trim() && <Secao titulo="Indicação clínica">{examIndication}</Secao>}
              {exams.length === 0 ? (
                <section
                  style={{ marginTop: 18, minHeight: 320 }}
                  aria-label="Espaço em branco para solicitação de exames à mão"
                >
                  <p style={rotulo}>Exames solicitados</p>
                </section>
              ) : (
                <section style={{ marginTop: 18 }}>
                  <p style={rotulo}>Exames solicitados</p>
                  <ol
                    style={{
                      margin: "8px 0 0",
                      paddingLeft: 26,
                      fontFamily: "inherit",
                      fontSize: Math.round(14 * escala * 10) / 10,
                      lineHeight: 1.55,
                      color: TINTA,
                    }}
                  >
                    {exams.map((exam) => (
                      <li
                        key={exam.id}
                        className="print-avoid-break"
                        style={{ marginTop: 5, paddingLeft: 4 }}
                      >
                        <span style={{ fontWeight: 600 }}>{exam.name}</span>
                        {exam.urgency === "urgent" && (
                          <span
                            style={{
                              marginLeft: 8,
                              fontSize: 10,
                              fontWeight: 700,
                              letterSpacing: "0.06em",
                              textTransform: "uppercase",
                            }}
                          >
                            Urgente
                          </span>
                        )}
                      </li>
                    ))}
                  </ol>
                </section>
              )}
            </>
          )}

          {/* 3. Atestado médico */}
          {tipo === "certificate" &&
            certificate &&
            (() => {
              const dias =
                typeof certificate.daysOff === "number" && Number.isFinite(certificate.daysOff)
                  ? Math.max(0, Math.floor(certificate.daysOff))
                  : 1;
              const documento = certificate.documentNumber?.trim() || documentoPaciente;
              const nomeAtestado =
                certificate.patientName?.trim() ||
                paciente ||
                "________________________________________";
              return (
                <div
                  style={{ marginTop: 34, padding: "0 16px", fontFamily: "inherit", color: TINTA }}
                >
                  <p
                    style={{
                      margin: 0,
                      fontSize: Math.round(14.5 * escala * 10) / 10,
                      lineHeight: 1.85,
                      textAlign: "justify",
                      textIndent: 40,
                    }}
                  >
                    Atesto para os devidos fins de direito que o(a) paciente{" "}
                    <strong style={{ fontWeight: 700, textTransform: "uppercase" }}>
                      {nomeAtestado}
                    </strong>
                    , {documento ? `portador(a) do documento nº ${documento}, ` : ""}
                    {dias === 0 ? (
                      <>
                        compareceu sob meus cuidados médicos profissionais no dia{" "}
                        {dataCurta(certificate.startDate, emissao)}
                        {certificate.periodText?.trim() ? ` ${certificate.periodText.trim()}` : ""}.
                      </>
                    ) : (
                      <>
                        esteve sob meus cuidados médicos profissionais no dia{" "}
                        {dataCurta(certificate.startDate, emissao)}, necessitando de{" "}
                        <strong style={{ fontWeight: 700 }}>
                          {dias} ({numeroPorExtenso(dias)}) dia(s)
                        </strong>{" "}
                        de repouso e afastamento de suas atividades habituais
                        {certificate.periodText?.trim() ? ` ${certificate.periodText.trim()}` : ""},
                        com retorno previsto a partir de {dataCurta(certificate.endDate, emissao)}.
                      </>
                    )}
                  </p>

                  {/* CID-10 somente com consentimento expresso do paciente (Resolução CFM nº 2.381/2024) */}
                  {certificate.includeCID &&
                    certificate.cid10Code &&
                    (certificate as MedicalCertificate & { authorizedByPatient?: boolean })
                      .authorizedByPatient !== false && (
                      <div
                        className="print-avoid-break"
                        style={{ marginTop: 26, paddingLeft: 14, borderLeft: `2px solid ${TINTA}` }}
                      >
                        <p style={{ margin: 0, fontSize: 13.5 }}>
                          <strong style={{ fontWeight: 700 }}>CID-10: </strong>
                          {certificate.cid10Code}
                          {certificate.cid10Description ? ` — ${certificate.cid10Description}` : ""}
                        </p>
                        <p style={{ margin: "2px 0 0", fontSize: 10, color: TINTA_APAGADA }}>
                          * Inclusão do CID expressamente solicitada e autorizada pelo(a) paciente
                          (Resolução CFM nº 2.381/2024).
                        </p>
                      </div>
                    )}

                  {certificate.observations?.trim() && (
                    <p
                      style={{
                        margin: "24px 0 0",
                        fontSize: 13.5,
                        lineHeight: 1.6,
                        whiteSpace: "pre-wrap",
                      }}
                    >
                      <strong style={{ fontWeight: 700 }}>Observações: </strong>
                      {certificate.observations}
                    </p>
                  )}
                </div>
              );
            })()}

          {/* 4. Encaminhamento: só entra o que o médico escreveu (campos vazios não geram texto) */}
          {tipo === "referral" && referral && (
            <>
              <Secao titulo="Ao serviço especializado de">
                <strong style={{ fontWeight: 700, fontSize: 15.5 }}>
                  {referral.destinationSpecialty?.trim() || "—"}
                </strong>
                {referral.destinationInstitution?.trim() && (
                  <span style={{ display: "block", fontSize: 13.5, color: TINTA_SUAVE }}>
                    {referral.destinationInstitution}
                  </span>
                )}
              </Secao>
              {referral.reason?.trim() && (
                <Secao titulo="Motivo da solicitação">{referral.reason}</Secao>
              )}
              {referral.clinicalSummary?.trim() && (
                <Secao titulo="Resumo clínico / evolução">{referral.clinicalSummary}</Secao>
              )}
              {referral.relevantExams?.trim() && (
                <Secao titulo="Exames complementares realizados">{referral.relevantExams}</Secao>
              )}
              {referral.hypothesisCID?.trim() && (
                <Secao titulo="Hipótese diagnóstica (CID-10)">{referral.hypothesisCID}</Secao>
              )}
            </>
          )}
        </main>

        {folha.showFooter && <AssinaturaMedico medico={identidade.medico} emissao={emissao} />}
      </div>
    </>
  );
};

export default DocumentoClinico;
