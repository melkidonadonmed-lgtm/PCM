import { Readable } from "node:stream";
import busboy from "busboy";
import { ApiError } from "../middleware/errors.js";

export interface ParsedMultipartFile {
  buffer: Buffer;
  declaredMime: string;
  filename: string;
  fields: Record<string, string>;
}

const MULTIPART_OVERHEAD_BYTES = 64 * 1024;

/**
 * Faz parsing multipart/form-data em streaming via `busboy`, respeitando `maxBytes`
 * antes de carregar o payload completo em memória (nunca chama `req.formData()`).
 */
export async function parseSingleFileMultipart(
  req: Request,
  opts: { maxBytes: number; fieldName?: string },
): Promise<ParsedMultipartFile> {
  const contentType = req.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("multipart/form-data")) {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      "Content-Type deve ser multipart/form-data para envio de arquivo.",
    );
  }

  const contentLengthRaw = req.headers.get("content-length");
  if (contentLengthRaw) {
    const contentLength = Number(contentLengthRaw);
    if (
      Number.isFinite(contentLength) &&
      contentLength > opts.maxBytes + MULTIPART_OVERHEAD_BYTES
    ) {
      throw new ApiError(
        413,
        "PAYLOAD_TOO_LARGE",
        `Arquivo excede o limite máximo permitido de ${Math.round(opts.maxBytes / (1024 * 1024))} MB.`,
      );
    }
  }

  if (!req.body) {
    throw new ApiError(400, "VALIDATION_ERROR", "Corpo da requisição multipart ausente.");
  }

  const nodeReadable = Readable.fromWeb(req.body as Parameters<typeof Readable.fromWeb>[0]);
  const headersObj: Record<string, string> = {};
  req.headers.forEach((value, key) => {
    headersObj[key.toLowerCase()] = value;
  });

  return new Promise<ParsedMultipartFile>((resolve, reject) => {
    let settled = false;
    let fileReceived = false;
    let fileBuffer: Buffer | null = null;
    let declaredMime = "";
    let filename = "";
    const fields: Record<string, string> = {};

    let bb: ReturnType<typeof busboy>;
    try {
      bb = busboy({
        headers: headersObj,
        limits: {
          files: 1,
          fileSize: opts.maxBytes,
          fields: 10,
          fieldSize: 8 * 1024,
        },
      });
    } catch {
      settled = true;
      nodeReadable.destroy();
      reject(
        new ApiError(
          400,
          "VALIDATION_ERROR",
          "Cabeçalho multipart/form-data inválido ou boundary ausente.",
        ),
      );
      return;
    }

    const fail = (err: ApiError) => {
      if (settled) return;
      settled = true;
      nodeReadable.unpipe(bb);
      nodeReadable.destroy();
      queueMicrotask(() => {
        if (!bb.destroyed) {
          bb.destroy();
        }
      });
      reject(err);
    };

    bb.on("field", (name, value) => {
      if (settled) return;
      fields[name] = value;
    });

    bb.on("file", (name, fileStream, info) => {
      if (settled) {
        fileStream.resume();
        return;
      }

      if (opts.fieldName && name !== opts.fieldName) {
        fileStream.resume();
        return;
      }

      if (fileReceived) {
        fileStream.resume();
        fail(new ApiError(400, "VALIDATION_ERROR", "Envie apenas um arquivo por requisição."));
        return;
      }

      fileReceived = true;
      declaredMime = info.mimeType || "";
      filename = info.filename || "";

      const chunks: Buffer[] = [];
      let totalBytes = 0;

      fileStream.on("data", (chunk: Buffer) => {
        if (settled) return;
        totalBytes += chunk.length;
        if (totalBytes > opts.maxBytes) {
          fileStream.resume();
          fail(
            new ApiError(
              413,
              "PAYLOAD_TOO_LARGE",
              `Arquivo excede o limite máximo permitido de ${Math.round(opts.maxBytes / (1024 * 1024))} MB.`,
            ),
          );
          return;
        }
        chunks.push(chunk);
      });

      fileStream.on("limit", () => {
        fileStream.resume();
        fail(
          new ApiError(
            413,
            "PAYLOAD_TOO_LARGE",
            `Arquivo excede o limite máximo permitido de ${Math.round(opts.maxBytes / (1024 * 1024))} MB.`,
          ),
        );
      });

      fileStream.on("error", () => {
        fail(new ApiError(400, "VALIDATION_ERROR", "Falha ao ler stream do arquivo enviado."));
      });

      fileStream.on("end", () => {
        if (settled) return;
        fileBuffer = Buffer.concat(chunks, totalBytes);
      });
    });

    bb.on("filesLimit", () => {
      fail(new ApiError(400, "VALIDATION_ERROR", "Envie apenas um arquivo por requisição."));
    });

    bb.on("fieldsLimit", () => {
      fail(new ApiError(400, "VALIDATION_ERROR", "Número excessivo de campos no formulário."));
    });

    bb.on("error", () => {
      fail(new ApiError(400, "VALIDATION_ERROR", "Payload multipart/form-data inválido."));
    });

    bb.on("close", () => {
      if (settled) return;
      settled = true;
      if (!fileReceived || !fileBuffer) {
        reject(
          new ApiError(400, "VALIDATION_ERROR", "Nenhum arquivo válido encontrado no upload."),
        );
        return;
      }
      resolve({
        buffer: fileBuffer,
        declaredMime,
        filename,
        fields,
      });
    });

    nodeReadable.on("error", () => {
      fail(new ApiError(400, "VALIDATION_ERROR", "Conexão de upload interrompida."));
    });

    nodeReadable.pipe(bb);
  });
}
