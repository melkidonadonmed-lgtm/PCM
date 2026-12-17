import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const FORBIDDEN_PRELOAD_CHUNKS = [
  "vendor-pdf-canvas-",
  "vendor-canvg-",
  "vendor-firebase-",
  "ai-assistant-",
];
const FORBIDDEN_ENTRY_IMPORTS = [
  "vendor-pdf-canvas-",
  "vendor-canvg-",
  "vendor-firebase-",
  "ai-assistant-",
];
const FORBIDDEN_PRECACHE_IMPORTS = ["vendor-canvg-", "vendor-firebase-", "ai-assistant-"];

/**
 * Valida o grafo de chunks gerados em `dist/` após `npm run build`.
 * Falha explicitamente caso `dist/index.html`, `dist/sw.js` ou `dist/assets/` estejam ausentes,
 * ou caso algum chunk excluído do boot/precache vaze por `modulepreload` ou import estático.
 *
 * @param {string} distDir
 */
export function verifyDistChunkGraph(distDir) {
  const distHtmlPath = path.join(distDir, "index.html");
  const distSwPath = path.join(distDir, "sw.js");
  const assetsDir = path.join(distDir, "assets");

  if (!fs.existsSync(distHtmlPath)) {
    throw new Error(`Artefato obrigatório ausente após o build: ${distHtmlPath}`);
  }
  if (!fs.existsSync(distSwPath)) {
    throw new Error(`Artefato obrigatório ausente após o build: ${distSwPath}`);
  }
  if (!fs.existsSync(assetsDir)) {
    throw new Error(`Diretório obrigatório ausente após o build: ${assetsDir}`);
  }

  const distHtml = fs.readFileSync(distHtmlPath, "utf-8");
  for (const chunkPrefix of FORBIDDEN_PRELOAD_CHUNKS) {
    const preloadRegex = new RegExp(`modulepreload[^>]*${chunkPrefix}`);
    if (preloadRegex.test(distHtml)) {
      throw new Error(`dist/index.html não pode fazer modulepreload de ${chunkPrefix}`);
    }
  }

  const assetFiles = fs.readdirSync(assetsDir);
  const entryIndexFile = assetFiles.find((file) => /^index-[A-Za-z0-9_-]+\.js$/.test(file));
  if (!entryIndexFile) {
    throw new Error("Chunk principal de entrada (assets/index-*.js) não encontrado em dist/assets");
  }

  const entryCode = fs.readFileSync(path.join(assetsDir, entryIndexFile), "utf-8");
  for (const chunkPrefix of FORBIDDEN_ENTRY_IMPORTS) {
    const importRegex = new RegExp(`(?:from|import)\\s*["']\\.\\/${chunkPrefix}`);
    if (importRegex.test(entryCode)) {
      throw new Error(`Chunk de entrada ${entryIndexFile} não pode importar ${chunkPrefix}`);
    }
  }

  const swContent = fs.readFileSync(distSwPath, "utf-8");
  for (const chunkPrefix of FORBIDDEN_PRECACHE_IMPORTS) {
    const swChunkRegex = new RegExp(`${chunkPrefix}[A-Za-z0-9_-]+\\.(?:js|css)`);
    if (swChunkRegex.test(swContent)) {
      throw new Error(`dist/sw.js não pode fazer precache do chunk ${chunkPrefix}`);
    }
  }
  const precachedUrls = Array.from(swContent.matchAll(/url:"([^"]+)"/g)).map((match) => match[1]);
  const precachedJs = precachedUrls.filter((url) => /^assets\/.+\.js$/.test(url));
  if (precachedJs.length === 0) {
    throw new Error("dist/sw.js não contém chunks JS no manifesto de precache");
  }

  let totalPrecacheBytes = 0;
  for (const relPath of precachedUrls) {
    const filePath = path.join(distDir, relPath);
    if (fs.existsSync(filePath)) {
      totalPrecacheBytes += fs.statSync(filePath).size;
    }
  }
  const MAX_TOTAL_PRECACHE_BYTES = 6 * 1024 * 1024;
  if (totalPrecacheBytes > MAX_TOTAL_PRECACHE_BYTES) {
    throw new Error(
      `Precache total do Service Worker (${(totalPrecacheBytes / (1024 * 1024)).toFixed(2)} MiB) excede o teto de 6.00 MiB`,
    );
  }

  for (const relPath of precachedJs) {
    const chunkPath = path.join(distDir, relPath);
    if (!fs.existsSync(chunkPath)) {
      throw new Error(`Chunk listado no precache de sw.js não encontrado: ${relPath}`);
    }
    const chunkCode = fs.readFileSync(chunkPath, "utf-8");
    for (const chunkPrefix of FORBIDDEN_PRECACHE_IMPORTS) {
      const importRegex = new RegExp(`(?:from|import)\\s*["']\\.\\/${chunkPrefix}`);
      if (importRegex.test(chunkCode)) {
        throw new Error(`Chunk precacheado ${relPath} não pode importar ${chunkPrefix}`);
      }
    }
  }

  return {
    entryIndexFile,
    precachedJsCount: precachedJs.length,
    totalPrecacheMiB: (totalPrecacheBytes / (1024 * 1024)).toFixed(2),
  };
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMainModule) {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const distDir = path.join(repoRoot, "dist");
  const summary = verifyDistChunkGraph(distDir);
  console.log(
    `[verify:dist] OK — entry=${summary.entryIndexFile}, precachedJs=${summary.precachedJsCount}, precache=${summary.totalPrecacheMiB} MiB`,
  );
}
