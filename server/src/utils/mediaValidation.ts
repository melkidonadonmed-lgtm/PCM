import { ApiError } from "../middleware/errors.js";
import { validateDocxArchive } from "./zipBombGuard.js";

export type DocumentMediaKind = "pdf" | "image" | "docx" | "text";

export interface ValidatedDocumentMedia {
  kind: DocumentMediaKind;
  mimeType: string;
}

export interface ValidatedAudioMedia {
  mimeType: string;
}

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;
const HEIC_BRANDS = new Set(["heic", "heix", "hevc", "hevx"]);
const HEIF_BRANDS = new Set(["mif1", "msf1", "heif"]);
const MP4_AUDIO_BRANDS = new Set([
  "M4A ",
  "M4B ",
  "mp41",
  "mp42",
  "isom",
  "iso2",
  "iso5",
  "dash",
  "qt  ",
]);

function normalizeMime(rawMime: string): string {
  return rawMime.split(";")[0]?.trim().toLowerCase() ?? "";
}

/**
 * Remove caminhos, caracteres de controle e limita comprimento do rótulo do arquivo.
 * Nunca deve ser enviado para logs estruturados quando puder conter nome de paciente.
 */
export function sanitizeFilename(raw?: string): string {
  if (!raw) return "Documento importado";
  const base = raw.split(/[\\/]/).pop() ?? "";
  let cleaned = "";
  for (let i = 0; i < base.length; i += 1) {
    const code = base.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) continue;
    cleaned += base[i];
  }
  const normalized = cleaned.replace(/\s+/g, " ").trim().slice(0, 120);
  return normalized || "Documento importado";
}

function matchesPrefixBytes(buffer: Buffer, expected: readonly number[]): boolean {
  if (buffer.length < expected.length) return false;
  for (let i = 0; i < expected.length; i += 1) {
    if (buffer[i] !== expected[i]) return false;
  }
  return true;
}

function extractIsoBmffBrands(buffer: Buffer): string[] {
  if (buffer.length < 16 || buffer.subarray(4, 8).toString("ascii") !== "ftyp") {
    return [];
  }
  const boxSize = Math.min(buffer.readUInt32BE(0), buffer.length, 96);
  const brands: string[] = [];
  for (let offset = 8; offset + 4 <= boxSize; offset += 4) {
    if (offset === 12) continue; // minor_version uint32
    brands.push(buffer.subarray(offset, offset + 4).toString("ascii"));
  }
  return brands;
}

function isSafePlainTextBuffer(buffer: Buffer): boolean {
  if (buffer.includes(0x00)) return false;
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return false;
  }
  const head = text.trimStart().slice(0, 256).toLowerCase();
  if (!head) return false;
  if (
    head.startsWith("<!doctype") ||
    head.startsWith("<html") ||
    head.startsWith("<script") ||
    head.startsWith("<svg") ||
    head.startsWith("mz") ||
    head.startsWith("\x7felf")
  ) {
    return false;
  }
  return true;
}

/**
 * Valida magic bytes reais para importação clínica (PDF, JPEG, PNG, WebP, HEIC/HEIF, DOCX, TXT).
 */
export async function detectDocumentMediaType(
  buffer: Buffer,
  declaredMime: string,
): Promise<ValidatedDocumentMedia> {
  if (buffer.length === 0) {
    throw new ApiError(400, "VALIDATION_ERROR", "O arquivo enviado está vazio.");
  }

  const normalizedMime = normalizeMime(declaredMime);

  // 1. PDF (%PDF-)
  if (buffer.length >= 5 && buffer.subarray(0, 5).toString("ascii") === "%PDF-") {
    return { kind: "pdf", mimeType: "application/pdf" };
  }

  // 2. PNG
  if (matchesPrefixBytes(buffer, PNG_MAGIC)) {
    return { kind: "image", mimeType: "image/png" };
  }

  // 3. JPEG (FF D8 FF)
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { kind: "image", mimeType: "image/jpeg" };
  }

  // 4. WebP (RIFF....WEBP)
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { kind: "image", mimeType: "image/webp" };
  }

  // 5. HEIC / HEIF (ISO BMFF ftyp)
  const brands = extractIsoBmffBrands(buffer);
  if (brands.some((b) => HEIC_BRANDS.has(b))) {
    return { kind: "image", mimeType: "image/heic" };
  }
  if (brands.some((b) => HEIF_BRANDS.has(b))) {
    return { kind: "image", mimeType: "image/heif" };
  }

  // 6. DOCX (ZIP + estrutura OOXML + proteção contra ZIP bomb)
  if (
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    buffer[2] === 0x03 &&
    buffer[3] === 0x04
  ) {
    await validateDocxArchive(buffer);
    return {
      kind: "docx",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    };
  }

  // 7. TXT estrito (apenas quando declarado como text/plain e sem assinatura HTML/SVG/binário)
  if (normalizedMime === "text/plain" && isSafePlainTextBuffer(buffer)) {
    return { kind: "text", mimeType: "text/plain" };
  }

  throw new ApiError(
    415,
    "UNSUPPORTED_MEDIA_TYPE",
    "Formato não suportado. Envie PDF, imagem (PNG/JPEG/WebP/HEIC), DOCX ou TXT válido.",
  );
}

/**
 * Valida magic bytes reais para áudio e normaliza `audio/mp4` (Safari/iOS) para `audio/m4a`.
 */
export function detectAudioMediaType(buffer: Buffer, declaredMime: string): ValidatedAudioMedia {
  if (buffer.length === 0) {
    throw new ApiError(400, "VALIDATION_ERROR", "O arquivo de áudio enviado está vazio.");
  }

  const rawNorm = normalizeMime(declaredMime);
  const normalizedDeclared =
    rawNorm === "audio/mp4" || rawNorm === "audio/x-m4a" ? "audio/m4a" : rawNorm;

  // 1. WebM (EBML header 1A 45 DF A3)
  if (matchesPrefixBytes(buffer, [0x1a, 0x45, 0xdf, 0xa3])) {
    const headerHasWebm = buffer.subarray(0, 96).includes(Buffer.from("webm"));
    if (headerHasWebm || normalizedDeclared === "audio/webm") {
      return { mimeType: "audio/webm" };
    }
  }

  // 2. OGG (OggS)
  if (buffer.length >= 4 && buffer.subarray(0, 4).toString("ascii") === "OggS") {
    return { mimeType: "audio/ogg" };
  }

  // 3. WAV (RIFF....WAVE)
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WAVE"
  ) {
    return { mimeType: "audio/wav" };
  }

  // 4. MP4 / M4A (Safari iOS/macOS) -> normalizado para audio/m4a
  const brands = extractIsoBmffBrands(buffer);
  if (brands.some((b) => MP4_AUDIO_BRANDS.has(b))) {
    return { mimeType: "audio/m4a" };
  }

  // 5. FLAC (fLaC)
  if (buffer.length >= 4 && buffer.subarray(0, 4).toString("ascii") === "fLaC") {
    return { mimeType: "audio/flac" };
  }

  // 6. MP3 (ID3 tag ou frame sync MPEG Audio completo >= 4 bytes com bitrate/sample-rate válidos)
  if (
    (buffer.length >= 3 && buffer.subarray(0, 3).toString("ascii") === "ID3") ||
    (buffer.length >= 4 &&
      buffer[0] === 0xff &&
      (buffer[1] & 0xe0) === 0xe0 &&
      (buffer[1] & 0x06) !== 0x00 &&
      (buffer[2] & 0xf0) !== 0xf0 &&
      (buffer[2] & 0x0c) !== 0x0c)
  ) {
    return { mimeType: "audio/mp3" };
  }

  // 7. AAC ADTS
  if (buffer.length >= 2 && buffer[0] === 0xff && (buffer[1] & 0xf6) === 0xf0) {
    return { mimeType: "audio/aac" };
  }

  throw new ApiError(
    415,
    "UNSUPPORTED_MEDIA_TYPE",
    "Formato de áudio não suportado. Use WebM, OGG, M4A/MP4, WAV, MP3 ou FLAC.",
  );
}
