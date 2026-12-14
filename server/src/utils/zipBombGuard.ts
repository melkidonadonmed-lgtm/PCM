import { createInflateRaw } from "node:zlib";
import { AI_LIMITS } from "../../../shared/contracts/ai.js";
import { ApiError } from "../middleware/errors.js";

const ZIP_LOCAL_FILE_HEADER_SIG = 0x04034b50;
const ZIP_CENTRAL_DIR_SIG = 0x02014b50;
const ZIP_EOCD_SIG = 0x06054b50;
const MAX_ZIP_ENTRIES = 1000;
const MAX_COMPRESSION_RATIO_FOR_LARGE_ENTRY = 100;
const LARGE_ENTRY_RATIO_THRESHOLD_BYTES = 1024 * 1024;

interface ZipCentralEntry {
  fileName: string;
  compressionMethod: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
}

function findEocdOffset(buffer: Buffer): number {
  const minOffset = Math.max(0, buffer.length - 65557);
  for (let i = buffer.length - 22; i >= minOffset; i -= 1) {
    if (buffer.readUInt32LE(i) === ZIP_EOCD_SIG) {
      const commentLen = buffer.readUInt16LE(i + 20);
      if (i + 22 + commentLen === buffer.length) {
        return i;
      }
    }
  }
  return -1;
}

function validateSafeEntryName(rawName: string): string {
  if (!rawName || rawName.includes("\0")) {
    throw new ApiError(
      422,
      "ZIP_BOMB_REJECTED",
      "Nome de entrada inválido dentro do arquivo DOCX.",
    );
  }
  const normalized = rawName.replace(/\\/g, "/");
  if (normalized.startsWith("/")) {
    throw new ApiError(422, "ZIP_BOMB_REJECTED", "Caminho absoluto não permitido em DOCX.");
  }
  const segments = normalized.split("/");
  if (segments.includes("..")) {
    throw new ApiError(422, "ZIP_BOMB_REJECTED", "Caminho malicioso (path traversal) em DOCX.");
  }
  return normalized;
}

function inflateEntryWithLimit(
  compressedSlice: Buffer,
  entryRemainingLimit: number,
  archiveRemainingLimit: number,
): Promise<number> {
  return new Promise((resolve, reject) => {
    const hardLimit = Math.min(entryRemainingLimit, archiveRemainingLimit);
    const inflater = createInflateRaw();
    let totalBytes = 0;
    let settled = false;

    const fail = (err: ApiError) => {
      if (settled) return;
      settled = true;
      inflater.destroy();
      reject(err);
    };

    inflater.on("data", (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > hardLimit) {
        fail(
          new ApiError(
            422,
            "ZIP_BOMB_REJECTED",
            "Arquivo DOCX excede o limite de segurança ao descompactar (possível ZIP bomb).",
          ),
        );
        return;
      }
      if (
        totalBytes > LARGE_ENTRY_RATIO_THRESHOLD_BYTES &&
        totalBytes / Math.max(1, compressedSlice.length) > MAX_COMPRESSION_RATIO_FOR_LARGE_ENTRY
      ) {
        fail(
          new ApiError(
            422,
            "ZIP_BOMB_REJECTED",
            "Taxa de compressão anômala detectada no arquivo DOCX (possível ZIP bomb).",
          ),
        );
      }
    });

    inflater.on("error", () => {
      fail(new ApiError(415, "UNSUPPORTED_MEDIA_TYPE", "Arquivo DOCX corrompido ou inválido."));
    });

    inflater.on("end", () => {
      if (settled) return;
      settled = true;
      resolve(totalBytes);
    });

    inflater.end(compressedSlice);
  });
}

function parseCentralDirectory(buffer: Buffer, maxUncompressedBytes: number): ZipCentralEntry[] {
  if (buffer.length < 22 || buffer.readUInt32LE(0) !== ZIP_LOCAL_FILE_HEADER_SIG) {
    throw new ApiError(415, "UNSUPPORTED_MEDIA_TYPE", "Arquivo DOCX sem assinatura ZIP válida.");
  }

  const eocdOffset = findEocdOffset(buffer);
  if (eocdOffset === -1) {
    throw new ApiError(415, "UNSUPPORTED_MEDIA_TYPE", "Estrutura ZIP (EOCD) inválida no DOCX.");
  }

  const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
  const cdSize = buffer.readUInt32LE(eocdOffset + 12);
  const cdOffset = buffer.readUInt32LE(eocdOffset + 16);

  if (
    totalEntries === 0xffff ||
    cdSize === 0xffffffff ||
    cdOffset === 0xffffffff ||
    cdOffset + cdSize > eocdOffset
  ) {
    throw new ApiError(
      422,
      "ZIP_BOMB_REJECTED",
      "Estrutura de diretório DOCX inválida ou Zip64 não suportado.",
    );
  }

  if (totalEntries > MAX_ZIP_ENTRIES) {
    throw new ApiError(
      422,
      "ZIP_BOMB_REJECTED",
      "Arquivo DOCX contém entradas excessivas (limite de segurança).",
    );
  }

  const entries: ZipCentralEntry[] = [];
  let cursor = cdOffset;
  const cdEnd = cdOffset + cdSize;
  let declaredTotal = 0;

  for (let i = 0; i < totalEntries; i += 1) {
    if (cursor + 46 > cdEnd || buffer.readUInt32LE(cursor) !== ZIP_CENTRAL_DIR_SIG) {
      throw new ApiError(415, "UNSUPPORTED_MEDIA_TYPE", "Diretório central DOCX corrompido.");
    }

    const compressionMethod = buffer.readUInt16LE(cursor + 10);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const uncompressedSize = buffer.readUInt32LE(cursor + 24);
    const fileNameLen = buffer.readUInt16LE(cursor + 28);
    const extraLen = buffer.readUInt16LE(cursor + 30);
    const commentLen = buffer.readUInt16LE(cursor + 32);
    const localHeaderOffset = buffer.readUInt32LE(cursor + 42);

    const nextCursor = cursor + 46 + fileNameLen + extraLen + commentLen;
    if (nextCursor > cdEnd) {
      throw new ApiError(
        415,
        "UNSUPPORTED_MEDIA_TYPE",
        "Entrada truncada no diretório central DOCX.",
      );
    }

    const fileName = validateSafeEntryName(
      buffer.subarray(cursor + 46, cursor + 46 + fileNameLen).toString("utf8"),
    );

    if (
      compressedSize === 0xffffffff ||
      uncompressedSize === 0xffffffff ||
      localHeaderOffset + 30 > eocdOffset
    ) {
      throw new ApiError(422, "ZIP_BOMB_REJECTED", "Cabeçalho DOCX excede limites seguros.");
    }

    declaredTotal += uncompressedSize;
    if (declaredTotal > maxUncompressedBytes) {
      throw new ApiError(
        422,
        "ZIP_BOMB_REJECTED",
        "Tamanho descomprimido declarado do DOCX excede 20 MB.",
      );
    }

    entries.push({
      fileName,
      compressionMethod,
      compressedSize,
      uncompressedSize,
      localHeaderOffset,
    });
    cursor = nextCursor;
  }

  return entries;
}

/**
 * Valida estrutura OOXML e descompacta cada entrada com contagem real de bytes em streaming,
 * bloqueando ZIP bombs declaradas ou com cabeçalho forjado antes de acionar `mammoth`.
 */
export async function validateDocxArchive(
  buffer: Buffer,
  maxUncompressedBytes: number = AI_LIMITS.MAX_DOCX_UNCOMPRESSED_BYTES,
): Promise<void> {
  const entries = parseCentralDirectory(buffer, maxUncompressedBytes);
  const eocdOffset = findEocdOffset(buffer);

  let hasContentTypes = false;
  let hasWordDocument = false;
  let actualTotalUncompressed = 0;

  for (const entry of entries) {
    if (entry.fileName === "[Content_Types].xml") {
      hasContentTypes = true;
    }
    if (entry.fileName === "word/document.xml") {
      hasWordDocument = true;
    }

    const localSig = buffer.readUInt32LE(entry.localHeaderOffset);
    if (localSig !== ZIP_LOCAL_FILE_HEADER_SIG) {
      throw new ApiError(
        415,
        "UNSUPPORTED_MEDIA_TYPE",
        "Cabeçalho local inválido no arquivo DOCX.",
      );
    }

    const localNameLen = buffer.readUInt16LE(entry.localHeaderOffset + 26);
    const localExtraLen = buffer.readUInt16LE(entry.localHeaderOffset + 28);
    const dataStart = entry.localHeaderOffset + 30 + localNameLen + localExtraLen;
    const dataEnd = dataStart + entry.compressedSize;

    if (dataStart > eocdOffset || dataEnd > eocdOffset) {
      throw new ApiError(
        415,
        "UNSUPPORTED_MEDIA_TYPE",
        "Offsets inválidos dentro do arquivo DOCX.",
      );
    }

    const slice = buffer.subarray(dataStart, dataEnd);
    const remaining = maxUncompressedBytes - actualTotalUncompressed;

    if (entry.compressionMethod === 0) {
      if (slice.length > remaining) {
        throw new ApiError(422, "ZIP_BOMB_REJECTED", "Arquivo DOCX excede 20 MB descomprimidos.");
      }
      actualTotalUncompressed += slice.length;
    } else if (entry.compressionMethod === 8) {
      const actualBytes = await inflateEntryWithLimit(slice, maxUncompressedBytes, remaining);
      actualTotalUncompressed += actualBytes;
    } else {
      throw new ApiError(
        415,
        "UNSUPPORTED_MEDIA_TYPE",
        "Método de compressão não suportado para arquivo DOCX.",
      );
    }

    if (actualTotalUncompressed > maxUncompressedBytes) {
      throw new ApiError(422, "ZIP_BOMB_REJECTED", "Arquivo DOCX excede 20 MB descomprimidos.");
    }
  }

  if (!hasContentTypes || !hasWordDocument) {
    throw new ApiError(
      415,
      "UNSUPPORTED_MEDIA_TYPE",
      "Arquivo ZIP enviado não corresponde a um documento Word (.docx) válido.",
    );
  }
}
