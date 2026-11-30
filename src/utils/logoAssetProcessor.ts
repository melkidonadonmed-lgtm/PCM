import { sanitizeImageAssetUrl, sanitizeSvgDataUrl } from "./sanitizeHtml";

export const MAX_LOGO_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB entrada bruta
export const MAX_OPTIMIZED_LOGO_BYTES = 220 * 1024; // 220 KB por slot (seguro para Firestore < 1 MiB)
const MAX_LOGO_DIMENSION_PX = 640;

export interface ProcessedLogoResult {
  dataUrl: string;
  approxBytes: number;
  wasRasterized: boolean;
}

function estimateDataUrlBytes(dataUrl: string): number {
  return new TextEncoder().encode(dataUrl).length;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Falha ao ler arquivo de imagem."));
      }
    };
    reader.onerror = () => reject(new Error("Erro de leitura do arquivo selecionado."));
    reader.readAsDataURL(file);
  });
}

function rasterizeDataUrlInBrowser(dataUrl: string): Promise<string | null> {
  if (typeof document === "undefined" || typeof Image === "undefined") {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const naturalW = img.naturalWidth || img.width || 400;
        const naturalH = img.naturalHeight || img.height || 160;
        const scale = Math.min(1, MAX_LOGO_DIMENSION_PX / Math.max(naturalW, naturalH));
        const width = Math.max(1, Math.round(naturalW * scale));
        const height = Math.max(1, Math.round(naturalH * scale));

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        // Tenta WebP primeiro (menor peso com transparência), depois PNG
        const candidates = [
          canvas.toDataURL("image/webp", 0.86),
          canvas.toDataURL("image/webp", 0.72),
          canvas.toDataURL("image/png"),
        ];
        const valid = candidates.find(
          (c) => c.startsWith("data:image/") && estimateDataUrlBytes(c) <= MAX_OPTIMIZED_LOGO_BYTES,
        );
        resolve(valid || candidates[candidates.length - 1] || null);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

/**
 * Pipeline único de upload/sanitização de logotipo:
 * 1. Rejeita arquivos > 2 MB.
 * 2. Se SVG, sanitiza em TS puro (`sanitizeSvgDataUrl`) e rasteriza via `<canvas>` offscreen
 *    para evitar taint em `html2canvas-pro` e reduzir payload no Firestore.
 * 3. Comprime PNG/JPEG/WebP para `<= 220 KB`/slot.
 */
export async function processLogoImageFile(file: File): Promise<ProcessedLogoResult> {
  if (!file) {
    throw new Error("Nenhum arquivo de logotipo selecionado.");
  }
  if (file.size > MAX_LOGO_UPLOAD_BYTES) {
    throw new Error("A imagem excede o limite de 2 MB. Selecione um arquivo menor.");
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const isSvg =
    file.type === "image/svg+xml" ||
    file.name.toLowerCase().endsWith(".svg") ||
    rawDataUrl.toLowerCase().startsWith("data:image/svg+xml");

  if (isSvg) {
    const cleanSvgUrl = sanitizeSvgDataUrl(rawDataUrl);
    if (!cleanSvgUrl) {
      throw new Error("O arquivo SVG contém elementos bloqueados ou está malformado.");
    }
    const rasterized = await rasterizeDataUrlInBrowser(cleanSvgUrl);
    const finalUrl = rasterized || cleanSvgUrl;
    const approxBytes = estimateDataUrlBytes(finalUrl);
    if (approxBytes > MAX_OPTIMIZED_LOGO_BYTES) {
      throw new Error("O logotipo otimizado ultrapassou 220 KB. Utilize uma versão mais simples.");
    }
    return {
      dataUrl: finalUrl,
      approxBytes,
      wasRasterized: Boolean(rasterized),
    };
  }

  const safeRaster = sanitizeImageAssetUrl(rawDataUrl);
  if (!safeRaster) {
    throw new Error("Formato de imagem inválido. Use PNG, JPEG, WebP ou SVG.");
  }

  const initialBytes = estimateDataUrlBytes(safeRaster);
  if (initialBytes <= MAX_OPTIMIZED_LOGO_BYTES) {
    return {
      dataUrl: safeRaster,
      approxBytes: initialBytes,
      wasRasterized: false,
    };
  }

  const compressed = await rasterizeDataUrlInBrowser(safeRaster);
  const finalUrl = compressed || safeRaster;
  const approxBytes = estimateDataUrlBytes(finalUrl);
  if (approxBytes > MAX_OPTIMIZED_LOGO_BYTES) {
    throw new Error(
      "Não foi possível comprimir o logotipo abaixo de 220 KB. Reduza a resolução da imagem.",
    );
  }
  return {
    dataUrl: finalUrl,
    approxBytes,
    wasRasterized: Boolean(compressed),
  };
}
