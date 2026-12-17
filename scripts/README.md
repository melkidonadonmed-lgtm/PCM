# `scripts/` — Build, Asset & Isolation Gates (EGM Blueprint)

## Overview

Deterministic build-time and post-build tooling enforcing offline icon subsetting, client-to-server catalog synchronization without cross-importing `src/`, and production bundle/Service Worker isolation.

## Interface

- [`./build-server-catalog-index.mjs`](./build-server-catalog-index.mjs) (`npm run catalog:build`) — Registers `tsx/esm/api`, imports canonical clinical catalogs from `src/data/` and `src/utils/isSpecialControlOrAntibiotic.ts:classificarReceita`, computes deterministic sorted indexes (`57` protocols, `6` emergency protocols, `610` medications, `50` pediatric meds, `9` SUS forms, `114` clinical scores), and writes [`../server/src/data/generatedCatalogIndex.json`](../server/src/data/generatedCatalogIndex.json) formatted with Biome.
- [`./subset-material-symbols.py`](./subset-material-symbols.py) (`npm run icons:subset`, Python `>= 3.12` + `fonttools` + `brotli`) — Parses `CANONICAL_MATERIAL_SYMBOLS_SUBSET` from `src/components/Icon.tsx`, prunes GSUB `LookupType 4` ligatures in `node_modules/material-symbols/material-symbols-outlined.woff2`, instantiates `wght=400` / `GRAD=0` while preserving `FILL` and `opsz`, writes `src/assets/fonts/material-symbols-outlined.subset.woff2`, and verifies 100% GSUB ligature resolution (`<= 300` total glyphs + `FeatureVariations`).
- [`./verify-dist-chunks.mjs`](./verify-dist-chunks.mjs) (`npm run verify:dist`; exports `verifyDistChunkGraph(distDir)`) — Mandatory post-build gate verifying `dist/index.html`, `dist/sw.js`, and `dist/assets/*.js` against lazy-chunk leakage into initial boot or Service Worker precache.

## Invariants

- **Strict Bundle & SW Isolation (`verify-dist-chunks.mjs:verifyDistChunkGraph`):** Exits non-zero if `dist/index.html` preloads or entry `assets/index-*.js` statically imports `vendor-pdf-canvas-`, `vendor-canvg-`, `vendor-firebase-`, or `ai-assistant-`, or if `dist/sw.js` precaches `ai-assistant-*.{js,css}`, `vendor-firebase-*.{js,css}`, `vendor-canvg-*.{js,css}`, exceeds the `6.00 MiB` total precache ceiling, or precaches any JS chunk statically importing them.
- **Canonical Alphabetical Icon Subset (`subset-material-symbols.py:extract_canonical_subset`):** Fails if `CANONICAL_MATERIAL_SYMBOLS_SUBSET` is unsorted, contains duplicates, or misses any GSUB ligature in upstream `material-symbols`.
- **Zero Direct `server/` -> `src/` Imports:** Whenever clinical catalogs in `src/data/` change, `npm run catalog:build` must be re-run so `server/src/data/generatedCatalogIndex.json` stays in sync (guarded by `src/__tests__/catalogIndexParity.test.ts` and `server/__tests__/catalogIndexLookup.test.ts`).

## Side Effects

- `build-server-catalog-index.mjs` overwrites `server/src/data/generatedCatalogIndex.json` on disk.
- `subset-material-symbols.py` overwrites `src/assets/fonts/material-symbols-outlined.subset.woff2` on disk.
- `verify-dist-chunks.mjs` is read-only over `dist/` and writes status only to stdout/stderr.

## Verification

- Run: `npm run build && npm run verify:dist`
- Run: `npm run catalog:build && npm --prefix server run test`
