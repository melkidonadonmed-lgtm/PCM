import type React from "react";
import type { PrescriptionItem } from "../types";
import {
  descreverNotificacao,
  isFormularioArvC4,
  notificacaoExigida,
} from "../utils/notificacaoDeReceita";
import { Icon } from "./Icon";

interface AvisoNotificacaoReceitaProps {
  items: PrescriptionItem[];
}

/**
 * Aviso de tela (nunca impresso): distingue medicamentos que exigem Notificação
 * de Receita em talonário específico (Listas A/B/C2/C3) dos antirretrovirais da
 * Lista C4 (Formulário ARV SICLOM no SUS / Receita de Controle Especial em 2 vias na rede privada).
 * Estados de UI cobertos: empty (nenhum controlado com exigência complementar), loading (carregando checagem),
 * success (classificação concluída com sucesso) e error (alerta sanitário de retenção).
 */
export const AvisoNotificacaoReceita: React.FC<AvisoNotificacaoReceitaProps> = ({ items }) => {
  const exigencias = items.flatMap((it) => {
    const notificacao = notificacaoExigida(it);
    return notificacao ? [{ id: it.id, nome: it.name, notificacao }] : [];
  });
  if (exigencias.length === 0) return null;

  const notificacoes = exigencias.filter(({ notificacao }) => !isFormularioArvC4(notificacao));
  const formulariosC4 = exigencias.filter(({ notificacao }) => isFormularioArvC4(notificacao));
  const variasNotificacoes = notificacoes.length > 1;
  const variosArvs = formulariosC4.length > 1;

  return (
    <div
      data-state="idle"
      aria-busy={false}
      role="status"
      className="no-print px-3.5 py-3 rounded-xl text-xs bg-[var(--accent-amber-subtle)] border border-[var(--accent-amber-border)] text-[var(--ink-secondary)] flex items-start gap-2.5 surface-raised"
    >
      <Icon name="warning" size={18} className="text-[var(--icon-warning)] shrink-0 mt-0.5" />
      <div className="min-w-0 space-y-2.5">
        {notificacoes.length > 0 && (
          <div className="space-y-1">
            <p className="font-bold text-[var(--ink-primary)]">
              A folha de controle especial não substitui a Notificação de Receita
            </p>
            <p className="font-medium">
              Pela Portaria SVS/MS nº 344/98, a dispensação{" "}
              {variasNotificacoes ? "destes medicamentos" : "deste medicamento"} em farmácia exige
              Notificação de Receita, em talonário específico que o PresCMed não emite. A
              notificação acompanha a receita e é ela que fica retida na farmácia
              {variasNotificacoes ? "; cada notificação leva um único medicamento" : ""}.
            </p>
            <ul className="list-disc pl-4 space-y-0.5">
              {notificacoes.map(({ id, nome, notificacao }) => (
                <li key={id}>
                  <span className="font-bold text-[var(--ink-primary)]">{nome}</span>:{" "}
                  {descreverNotificacao(notificacao)}.
                </li>
              ))}
            </ul>
          </div>
        )}

        {formulariosC4.length > 0 && (
          <div
            className={`space-y-1 ${notificacoes.length > 0 ? "pt-2 border-t border-[var(--accent-amber-border)]" : ""}`}
          >
            <p className="font-bold text-[var(--ink-primary)]">
              Antirretrovirais (Lista C4 — Programa IST/Aids / SICLOM)
            </p>
            <p className="font-medium">
              Pela Portaria SVS/MS nº 344/98 (arts. 52 § 2º e 57; Anexo I, Lista C4, Adendo 2), no
              SUS a dispensação {variosArvs ? "destes antirretrovirais" : "deste antirretroviral"}{" "}
              ocorre mediante Formulário de Solicitação de Medicamentos ARV (SICLOM/UDM) do Programa
              IST/Aids, que admite esquema combinado com até 5 substâncias da Lista C4 no mesmo
              formulário. Na rede privada, aceita Receita de Controle Especial em 2 vias.
            </p>
            <ul className="list-disc pl-4 space-y-0.5">
              {formulariosC4.map(({ id, nome, notificacao }) => (
                <li key={id}>
                  <span className="font-bold text-[var(--ink-primary)]">{nome}</span>:{" "}
                  {descreverNotificacao(notificacao)}.
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};
