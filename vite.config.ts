import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export const PWA_WORKBOX_GLOB_IGNORES: readonly string[] = [
  "**/vendor-firebase-*.js",
  "**/vendor-canvg-*.js",
  "**/ai-assistant-*.js",
  "**/ai-assistant-*.css",
  "**/formularios-sus/*.png",
];

export function isIgnoredFromPwaPrecache(assetPath: string): boolean {
  if (typeof assetPath !== "string") {
    return false;
  }
  const normalized = assetPath.trim().replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalized || normalized.includes("..")) {
    return false;
  }
  if (/^(?:assets\/)?vendor-firebase-[A-Za-z0-9_-]+\.js$/.test(normalized)) {
    return true;
  }
  if (/^(?:assets\/)?vendor-canvg-[A-Za-z0-9_-]+\.js$/.test(normalized)) {
    return true;
  }
  if (/^(?:assets\/)?ai-assistant-[A-Za-z0-9_-]+\.(?:js|css)$/.test(normalized)) {
    return true;
  }
  if (/^formularios-sus\/[^/]+\.png$/i.test(normalized)) {
    return true;
  }
  return false;
}

// Deduplicação determinística do manifesto Workbox (TASK-14):
// Como workbox.globPatterns já varre dist/ para js, css, html, ico, png, svg e woff2,
// manter includeAssets vazio e includeManifestIcons = false elimina entradas duplicadas
// de ícones estáticos em self.__WB_MANIFEST.
export const PWA_INCLUDE_ASSETS: readonly string[] = [];
export const PWA_INCLUDE_MANIFEST_ICONS = false;

export function resolvePwaManualChunk(id: string): string | undefined {
  if (typeof id !== "string" || !id.trim()) {
    return undefined;
  }
  if (
    id.includes("node_modules/react/") ||
    id.includes("node_modules\\react\\") ||
    id.includes("node_modules/react-dom/") ||
    id.includes("node_modules\\react-dom\\") ||
    id.includes("vite/preload-helper")
  ) {
    return "vendor-react";
  }
  if (id.includes("node_modules/dexie") || id.includes("node_modules\\dexie")) {
    return "vendor-dexie";
  }
  if (
    id.includes("node_modules/@tiptap") ||
    id.includes("node_modules\\@tiptap") ||
    id.includes("node_modules/prosemirror-") ||
    id.includes("node_modules\\prosemirror-")
  ) {
    return "vendor-tiptap";
  }
  if (
    id.includes("node_modules/firebase") ||
    id.includes("node_modules\\firebase") ||
    id.includes("node_modules/@firebase") ||
    id.includes("node_modules\\@firebase")
  ) {
    return "vendor-firebase";
  }
  if (
    id.includes("node_modules/canvg") ||
    id.includes("node_modules\\canvg") ||
    id.includes("node_modules/html2canvas/") ||
    id.includes("node_modules\\html2canvas\\") ||
    id.includes("node_modules/dompurify") ||
    id.includes("node_modules\\dompurify") ||
    id.includes("node_modules/core-js") ||
    id.includes("node_modules\\core-js") ||
    id.includes("node_modules/regenerator-runtime") ||
    id.includes("node_modules\\regenerator-runtime") ||
    id.includes("node_modules/svg-pathdata") ||
    id.includes("node_modules\\svg-pathdata") ||
    id.includes("node_modules/stackblur-canvas") ||
    id.includes("node_modules\\stackblur-canvas") ||
    id.includes("node_modules/rgbcolor") ||
    id.includes("node_modules\\rgbcolor") ||
    id.includes("node_modules/raf") ||
    id.includes("node_modules\\raf")
  ) {
    return "vendor-canvg";
  }
  if (
    id.includes("node_modules/jspdf") ||
    id.includes("node_modules\\jspdf") ||
    id.includes("node_modules/html2canvas-pro") ||
    id.includes("node_modules\\html2canvas-pro") ||
    id.includes("node_modules/@babel/runtime") ||
    id.includes("node_modules\\@babel\\runtime")
  ) {
    return "vendor-pdf-canvas";
  }
  if (
    id.includes("data/scores/manifest.json") ||
    id.includes("data\\scores\\manifest.json") ||
    id.includes("data/scores/scoreboardManifest") ||
    id.includes("data\\scores\\scoreboardManifest")
  ) {
    return "scores-manifest";
  }
  const scoreBlockMatch = id.match(/data[/\\]scores[/\\]blocks[/\\](block_0[1-9])\.json(?:$|\?)/);
  if (scoreBlockMatch) {
    return `scores-${scoreBlockMatch[1].replace("_", "-")}`;
  }
  if (
    id.includes("data/scores/scoreboardCatalog") ||
    id.includes("data\\scores\\scoreboardCatalog")
  ) {
    return "scores-catalog";
  }
  if (
    id.includes("data/cidCatalog") ||
    id.includes("data\\cidCatalog") ||
    id.includes("data/cidSpecialtyAndAdminItems") ||
    id.includes("data\\cidSpecialtyAndAdminItems")
  ) {
    return "cid-catalog";
  }
  if (
    id.includes("data/pediatricMeds") ||
    id.includes("data\\pediatricMeds") ||
    id.includes("data/pediatricHospitalAndProtocols") ||
    id.includes("data\\pediatricHospitalAndProtocols")
  ) {
    return "pediatric-catalog";
  }
  if (id.includes("data/protocols/") || id.includes("data\\protocols\\")) {
    return "protocols-catalog";
  }
  if (
    id.includes("data/medications/") ||
    id.includes("data\\medications\\") ||
    id.includes("data/medicationDatabase") ||
    id.includes("data\\medicationDatabase") ||
    id.includes("shared/contracts/ai") ||
    id.includes("shared\\contracts\\ai")
  ) {
    return "clinical-catalogs";
  }
  if (
    id.includes("src/components/ai/") ||
    id.includes("src\\components\\ai\\") ||
    id.includes("src/hooks/useClinicalAiAssistant") ||
    id.includes("src\\hooks\\useClinicalAiAssistant") ||
    id.includes("src/services/api/") ||
    id.includes("src\\services\\api\\") ||
    id.includes("src/utils/ai/") ||
    id.includes("src\\utils\\ai\\") ||
    id.includes("src/styles/ai-acrylic") ||
    id.includes("src\\styles\\ai-acrylic")
  ) {
    return "ai-assistant";
  }
  return undefined;
}

/**
 * Garante que dependências compartilhadas do núcleo não sejam puxadas pelo Rollup
 * para o chunk manual lazy `"ai-assistant"`, mantendo `index.html` e `index-*.js`
 * livres de imports/preloads de `ai-assistant` para boot 100% offline.
 */
export function resolveRollupManualChunk(id: string): string | undefined {
  const manual = resolvePwaManualChunk(id);
  if (manual) {
    return manual;
  }
  const normalized = id.replace(/\\/g, "/");
  if (
    normalized.includes("/src/components/Icon") ||
    normalized.includes("/src/components/ui/AiToastSlot") ||
    normalized.includes("/src/contexts/") ||
    normalized.includes("/src/core/") ||
    normalized.includes("/src/services/") ||
    normalized.includes("/src/config/") ||
    normalized.includes("/src/data/protocols") ||
    normalized.includes("/src/utils/documentoClinico") ||
    normalized.includes("/src/utils/doseCalculator") ||
    normalized.includes("/src/utils/isSpecialControlOrAntibiotic") ||
    normalized.includes("/src/utils/sanitizeHtml")
  ) {
    return "app-core";
  }
  return undefined;
}

export function resolveRolldownChunkName(moduleId: string): string | null {
  return resolvePwaManualChunk(moduleId) ?? null;
}

export const PWA_ROLLDOWN_CODE_SPLITTING = {
  groups: [
    {
      name: "vendor-react",
      priority: 30,
      test: (moduleId: string) => resolveRolldownChunkName(moduleId) === "vendor-react",
      includeDependenciesRecursively: true,
    },
    {
      name: "vendor-pdf-canvas",
      priority: 25,
      test: (moduleId: string) => resolveRolldownChunkName(moduleId) === "vendor-pdf-canvas",
      includeDependenciesRecursively: true,
    },
    {
      name: "ai-assistant",
      priority: 20,
      minSize: 0,
      test: (moduleId: string) => resolveRolldownChunkName(moduleId) === "ai-assistant",
      includeDependenciesRecursively: false,
    },
    {
      debugName: "pwa-manual-chunks",
      priority: 10,
      name: (moduleId: string) => {
        const chunk = resolveRolldownChunkName(moduleId);
        return chunk === "ai-assistant" ? null : chunk;
      },
      includeDependenciesRecursively: true,
    },
  ],
};

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: "autoUpdate",
        injectRegister: "auto",
        includeAssets: [...PWA_INCLUDE_ASSETS],
        includeManifestIcons: PWA_INCLUDE_MANIFEST_ICONS,
        manifest: {
          name: "PresCMed — Prescrição Médica & Cálculos",
          short_name: "PresCMed",
          description:
            "Sistema de prescrição médica digital, cálculo de doses pediátricas, atestados e receitas com funcionamento 100% offline.",
          theme_color: "#0B0C0E",
          background_color: "#0B0C0E",
          display: "standalone",
          orientation: "any",
          scope: "/",
          start_url: "/",
          lang: "pt-BR",
          icons: [
            {
              src: "/pwa-192x192.png",
              sizes: "192x192",
              type: "image/png",
              purpose: "any",
            },
            {
              src: "/pwa-512x512.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "any",
            },
            {
              src: "/maskable-icon-512x512.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "maskable",
            },
            {
              src: "/favicon.svg",
              sizes: "any",
              type: "image/svg+xml",
              purpose: "any",
            },
          ],
          categories: ["medical", "productivity", "health"],
        },
        workbox: {
          globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"],
          globIgnores: [...PWA_WORKBOX_GLOB_IGNORES],
          navigateFallbackDenylist: [/^\/api\//, /^\/health$/],
          maximumFileSizeToCacheInBytes: 2 * 1024 * 1024,
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          runtimeCaching: [
            {
              urlPattern: /^\/api\/.*/i,
              handler: "NetworkOnly",
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: "CacheFirst",
              options: {
                cacheName: "google-fonts-cache",
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: "CacheFirst",
              options: {
                cacheName: "gstatic-fonts-cache",
                expiration: {
                  maxEntries: 30,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
      }),
    ],
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "."),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== "true",
      watch: process.env.DISABLE_HMR === "true" ? null : {},
      proxy: {
        "/api": {
          target: "http://127.0.0.1:8080",
          changeOrigin: true,
        },
        "/health": {
          target: "http://127.0.0.1:8080",
          changeOrigin: true,
        },
      },
    },
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: PWA_ROLLDOWN_CODE_SPLITTING,
        },
      },
    },
  };
});
