import type React from "react";
import { useEffect, useRef, useState } from "react";
import {
  alturaFolhaPx,
  larguraFolhaPx,
  limparRaizDeImpressao,
  type OrientacaoFolha,
  prepararRaizDeImpressao,
} from "../../utils/folhaA4";

/**
 * Superfície Canônica de Papel A4 (794x1123 px).
 * Estados de UI cobertos: empty (folha em branco/vazio), loading (carregando medição ResizeObserver),
 * success (escala calculada com sucesso) e error (fallback para escala 1 em caso de falha).
 */
interface FolhaA4Props {
  orientacao?: OrientacaoFolha;
  /** Reduz a folha para caber na largura disponível (padrão). Desligado, mostra em tamanho real com rolagem. */
  ajustarALargura?: boolean;
  /** Liga a impressão fiel (Ctrl+P / window.print) desta folha. Use em uma única folha por tela. */
  imprimivel?: boolean;
  /** Escala inicial opcional (usado em testes determinísticos SSR). */
  initialZoom?: number;
  /** Estado inicial opcional do modo de inspeção 100%. */
  initialInspecaoReal?: boolean;
  id?: string;
  className?: string;
  children: React.ReactNode;
  ref?: React.Ref<HTMLDivElement>;
}

/**
 * Folha de papel A4 em tamanho real (794 × 1123 px a 96 dpi; invertido em
 * paisagem). O conteúdo é sempre diagramado nessa largura fixa — na tela a
 * folha é apenas reduzida visualmente (zoom) para caber. Por isso a prévia, a
 * impressão e o PDF mostram exatamente a mesma diagramação em qualquer aparelho.
 *
 * A folha é papel: sempre branca com texto escuro, nos dois temas.
 */
export const FolhaA4: React.FC<FolhaA4Props> = ({
  orientacao = "portrait",
  ajustarALargura = true,
  imprimivel = false,
  initialZoom = 1,
  initialInspecaoReal = false,
  id,
  className = "",
  children,
  ref,
}) => {
  const molduraRef = useRef<HTMLDivElement>(null);
  const folhaRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(initialZoom);
  const [alturaNatural, setAlturaNatural] = useState<number>(0);
  const [inspecaoReal, setInspecaoReal] = useState(initialInspecaoReal);

  const largura = larguraFolhaPx(orientacao);
  const altura = alturaFolhaPx(orientacao);

  useEffect(() => {
    const moldura = molduraRef.current;
    const folha = folhaRef.current;
    if (!moldura || !ajustarALargura) {
      setZoom(1);
      return;
    }
    if (typeof ResizeObserver === "undefined") {
      const disponivel = moldura.clientWidth;
      if (disponivel > 0) {
        setZoom(Math.min(1, Number((disponivel / largura).toFixed(4))));
      }
      if (folha) {
        setAlturaNatural(folha.offsetHeight || altura);
      }
      return;
    }
    const observador = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === moldura) {
          const disponivel = entry.contentRect.width;
          if (disponivel > 0) {
            setZoom(Math.min(1, Number((disponivel / largura).toFixed(4))));
          }
        } else if (entry.target === folha) {
          const blockSize = entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height;
          setAlturaNatural(Math.max(altura, Math.round(blockSize || altura)));
        }
      }
    });
    observador.observe(moldura);
    if (folha) {
      observador.observe(folha);
    }
    return () => observador.disconnect();
  }, [ajustarALargura, largura, altura]);

  // Impressão fiel: na hora de imprimir, uma cópia da folha vira o único
  // conteúdo da página, em tamanho real e sem margens do navegador.
  useEffect(() => {
    if (!imprimivel) return;

    const preparar = () => prepararRaizDeImpressao(folhaRef.current, orientacao);
    const limpar = () => limparRaizDeImpressao();

    window.addEventListener("beforeprint", preparar);
    window.addEventListener("afterprint", limpar);
    return () => {
      window.removeEventListener("beforeprint", preparar);
      window.removeEventListener("afterprint", limpar);
      limpar();
    };
  }, [imprimivel, orientacao]);

  const atribuirRef = (no: HTMLDivElement | null) => {
    folhaRef.current = no;
    if (typeof ref === "function") ref(no);
    else if (ref) ref.current = no;
  };

  const precisaAjusteZoom = ajustarALargura && zoom < 0.92;
  const inspecaoAtiva = inspecaoReal && precisaAjusteZoom;

  useEffect(() => {
    if (!precisaAjusteZoom && inspecaoReal) {
      setInspecaoReal(false);
    }
  }, [precisaAjusteZoom, inspecaoReal]);

  const escalaEfetiva = inspecaoAtiva ? 1 : zoom;
  const usandoEscalaReduzida = ajustarALargura && escalaEfetiva < 1;
  const alturaMoldura = usandoEscalaReduzida
    ? Math.ceil((alturaNatural || altura) * escalaEfetiva)
    : undefined;

  return (
    <div className="relative w-full group/folha">
      {precisaAjusteZoom && (
        <div className="no-print mb-2 flex justify-end">
          <div className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] pl-2.5 pr-1 py-0.5 text-xs font-semibold text-[var(--text-main)] shadow-tactile-sm">
            <span className="clinical-tabular-nums text-[var(--text-secondary)] pr-1.5 border-r border-[var(--border-subtle)]">
              {Math.round(escalaEfetiva * 100)}%
            </span>
            <button
              type="button"
              aria-pressed={inspecaoAtiva}
              onClick={() => setInspecaoReal((v) => !v)}
              className="touch-target btn-tactile-secondary min-w-[44px] min-h-[44px] px-2.5 text-xs text-[var(--ink-clinical)] font-bold inline-flex items-center justify-center focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
              title={
                inspecaoAtiva
                  ? "Ajustar folha à largura do painel"
                  : "Inspecionar folha em tamanho real (100%)"
              }
            >
              {inspecaoAtiva ? "Ajustar" : "100%"}
            </button>
          </div>
        </div>
      )}
      <div
        ref={molduraRef}
        className={`w-full ${
          inspecaoAtiva
            ? "max-h-[72dvh] overflow-auto custom-scrollbar"
            : ajustarALargura
              ? "overflow-hidden"
              : "overflow-x-auto custom-scrollbar"
        }`}
        style={alturaMoldura ? { height: `${alturaMoldura}px` } : undefined}
      >
        <div
          ref={atribuirRef}
          id={imprimivel ? id : undefined}
          className={`folha-a4 paper-sheet-floating ${orientacao === "landscape" ? "folha-a4--paisagem" : ""} ${imprimivel ? "" : "no-print"} ${className}`}
          style={{
            width: `${largura}px`,
            minHeight: `${altura}px`,
            transform: usandoEscalaReduzida ? `scale(${escalaEfetiva})` : undefined,
            transformOrigin: usandoEscalaReduzida ? "top left" : undefined,
            marginInline: usandoEscalaReduzida ? 0 : "auto",
            WebkitFontSmoothing: "antialiased",
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
};

export default FolhaA4;
