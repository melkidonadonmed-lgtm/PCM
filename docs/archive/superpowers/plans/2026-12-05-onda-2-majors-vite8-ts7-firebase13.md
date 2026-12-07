# Onda 2 — Majors da Stack (Vite 8/Rolldown, TypeScript 7 e Firebase 13) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Executar a Onda 2 de atualização major da stack do PresCMed (`PCM` v2.0.0) em três etapas independentes e verificáveis — **2A** (`vite@^8.4.1` + Rolldown `codeSplitting` + `@vitejs/plugin-react@^6.3.1` + `vite-plugin-pwa@^2.0.0`), **2B** (`typescript@~7.0.2` + `tsconfig.json` estrito + `declare` em Dexie) e **2C** (`firebase@^13.4.0` + contrato modular/LGPD) — preservando 100% dos invariantes clínicos YMYL, PWA offline `< 5 MB` e zero vulnerabilidades em produção.

**Architecture:** Manter `resolvePwaManualChunk(id)` em `vite.config.ts` como núcleo puro reutilizado pela nova função `resolveRolldownChunkName(moduleId): string | null` dentro de `build.rolldownOptions.output.codeSplitting.groups`, eliminando o compat-shim depreciado `rollupOptions.output.manualChunks` no Vite 8; mover `fsModuleCache: true` para `vitest.config.ts`; adotar os novos defaults do TypeScript 7 (`strict: true`, `types` explícitos, sem `experimentalDecorators`/`useDefineForClassFields: false`) protegendo `PresCMedDatabase` com `declare`; e validar a superfície dinâmica modular do Firebase 13 (`firebase/app`, `firebase/auth`, `firebase/firestore`) mantendo `vendor-firebase` fora do precache PWA.

**Tech Stack:** TypeScript `~7.0.2`, Vite `^8.4.1` (Rolldown/Oxc), `@vitejs/plugin-react` `^6.3.1`, `vite-plugin-pwa` `^2.0.0`, `@tailwindcss/vite` `^4.3.5`, Vitest `5.1.2`, Firebase JS SDK `^13.4.0`, Dexie `^4.4.7`, React `^19.3.1`, `html2canvas-pro` `2.6.6`.

**Spec:** [`.context/spec.md`](../../../.context/spec.md), [`AGENTS.md`](../../../AGENTS.md) e plano estratégico da modernização (`Onda 2A/2B/2C` pós-Onda 1 já concluída em `package.json`).

## Global Constraints

- **100% Client-Side SPA:** Proibido introduzir `@google/genai`, `express`, `dotenv` ou `motion`. Nunca substituir `html2canvas-pro` (`2.6.6`) por `html2canvas`.
- **FolhaA4 Física Intocável:** Zero alterações de layout/CSS em `FolhaA4` (`794×1123 px`, `#FFFFFF`, sem `sm:`/`md:`/`dark:`).
- **Teto Modular:** Todos os arquivos `.ts`/`.tsx` em `src/` devem permanecer `<= 600` linhas.
- **Orçamento PWA Offline:** `dist/sw.js` precache `< 5.000.000` bytes; `vendor-firebase-*.js`, `vendor-canvg-*.js` e `formularios-sus/*.png` **nunca** entram no precache; `vendor-pdf-canvas-*.js`, `protocols-catalog-*.js` e `scores-block-01..09-*.js` permanecem particionados e íntegros.
- **Segurança & Rede:** `npm audit --omit=dev` deve permanecer com `0` vulnerabilidades; manter `@types/node` em `^22.14.0` compatível com `engines.node` (`^22.12.0 || ^24.0.0 || >=26.0.0`).
- **Higiene Git:** Se a árvore de trabalho ainda tiver alterações pendentes da Onda 1 / expansão de protocolos no início da execução, confirmar com o usuário ou criar um commit de checkpoint separado antes da Task 1 para que cada sub-onda (`2A`, `2B`, `2C`) tenha diff limpo e reversível.

## Review Focus

1. **Contrato `string | null` no `codeSplitting.groups[].name` do Rolldown em caminhos Windows e querystrings (`?import`):** Diferente do `manualChunks` (`string | undefined`), o Rolldown ignora módulos apenas quando `name(moduleId)` retorna `null`; entradas vazias, `null`, `block_00.json`, `block_10.json` ou caminhos `C:\repo\...` devem retornar `null` ou o nome exato do chunk sem vazar `vendor-firebase`/`vendor-canvg` para o precache. *(Coberto na Task 1 em `src/__tests__/doseCalculator.test.ts`)*
2. **Regressão de precache Workbox após `vite-plugin-pwa@2.0.0` + Rolldown:** O Rolldown pode renomear ou fundir chunks dinâmicos; a verificação pós-build deve inspecionar `dist/assets/` e `dist/sw.js` garantindo ausência de `vendor-firebase`/`vendor-canvg`/`formularios-sus/*.png` no precache e presença de `protocols-catalog`, `vendor-pdf-canvas` e `scores-block-01..09`. *(Coberto nas Tasks 1 e 4)*
3. **Sombreamento de tabelas Dexie 4 sob `useDefineForClassFields: true` (Oxc + TS 7):** Remover `"useDefineForClassFields": false` mantendo `workContexts!: Table<...>` arrisca inicialização de campo sobrescrevendo propriedades da classe; migrar para `declare` e testar instanciação real de `PresCMedDatabase` previne falhas silenciosas no IndexedDB. *(Coberto na Task 2 em `src/__tests__/cloudSyncSanitize.test.ts`)*
4. **Quebra silenciosa de tipos globais/ambientais no TypeScript 7 (`types: []`, `strict: true`, `noUncheckedSideEffectImports: true`):** Sem `"types": ["node", "vite/client", "vitest/globals"]` explícito e sem corrigir os 22 diagnósticos (`3 TS2322`, `1 TS7030`, `18 TS6133`), `tsc --noEmit` falha em `process`/`path`, `import.meta.env`, imports `.css` e testes. *(Coberto na Task 2 em `src/__tests__/securityAndQualityAudit.test.ts` + `npm run lint`)*
5. **Deriva de exports modulares dinâmicos ou fronteira LGPD no Firebase 13:** Como `firebase/app`, `firebase/auth` e `firebase/firestore` são carregados via `import()` dinâmico, uma mudança de export só apareceria ao clicar em "Conectar Nuvem"; um teste de contrato valida todos os símbolos consumidos + whitelist LGPD de `buildSyncableDoctorProfilePayload` + `isBenignPopupAuthError`. *(Coberto na Task 3 em `src/__tests__/cloudSyncSanitize.test.ts`)*

---

## Mapa de Arquivos da Onda 2

| Arquivo | Responsabilidade na Onda 2 | Task |
| :--- | :--- | :--- |
| `package.json` / `package-lock.json` | Upgrade major `2A` (Vite 8 + plugin-react 6 em `devDependencies` + pwa 2), `2B` (TypeScript 7.0.2), `2C` (Firebase 13.4.0) | 1, 2, 3 |
| `vite.config.ts` | Exportar `resolveRolldownChunkName`, `PWA_ROLLDOWN_CODE_SPLITTING`; migrar `build.rollupOptions.output.manualChunks` → `build.rolldownOptions.output.codeSplitting`; remover bloco `test` duplicado | 1 |
| `vitest.config.ts` | Receber `fsModuleCache: true` movido de `vite.config.ts` | 1 |
| `src/__tests__/doseCalculator.test.ts` | Testes unitários e adversariais de `resolveRolldownChunkName` e `PWA_ROLLDOWN_CODE_SPLITTING` | 1 |
| `tsconfig.json` | Remover `experimentalDecorators` e `useDefineForClassFields: false`; explicitar `strict: true`, `noUnusedLocals: true`, `noImplicitReturns: true` e `types: ["node", "vite/client", "vitest/globals"]` | 2 |
| `src/services/db.ts` | Converter `workContexts!:`, `savedDocuments!:`, `hospitalBeds!:` em `declare` para compatibilidade ES2022/Oxc/TS 7 | 2 |
| `src/components/layout/AppGlobalModalsAndOverlays.tsx` | Retorno explícito `return undefined;` no `useEffect` (linha 84) para `noImplicitReturns` | 2 |
| `src/components/AsyncErrorBoundary.tsx`, `src/components/PuxarParaAtualizar.tsx` e 17 arquivos em `src/__tests__/` | Corrigir os 3 `TS2322` (`clinicName ?? ""`) e remover os 18 imports não utilizados (`TS6133`) | 2 |
| `src/__tests__/securityAndQualityAudit.test.ts` | Teste de contrato de `tsconfig.json` (`strict`, `types`, sem flags legadas) + correção `TS2322` linha 185 | 2 |
| `src/__tests__/cloudSyncSanitize.test.ts` | Testes de instanciação `PresCMedDatabase` (Task 2) + contrato de exports Firebase 13, `isBenignPopupAuthError` e whitelist LGPD (Task 3) | 2, 3 |
| `.context/context.md`, `.context/spec.md`, `AGENTS.md` | Atualizar stack ativa (`Vite 8.4+`, `TypeScript 7.0+`, `Firebase 13.4+`, `strict: true`) e contagens verificadas | 4 |

---

### Task 1 (Onda 2A): Migrar `vite.config.ts` para Vite 8 + Rolldown `codeSplitting`, Mover `fsModuleCache` e Atualizar `vite`, `@vitejs/plugin-react` e `vite-plugin-pwa`

**Files:**
- Modify: `package.json:27-55`
- Modify: `vite.config.ts:40-149`, `vite.config.ts:249-259`
- Modify: `vitest.config.ts:10-14`
- Test: `src/__tests__/doseCalculator.test.ts:1-12`, `src/__tests__/doseCalculator.test.ts:238-316`

**Interfaces:**
- Consumes: `resolvePwaManualChunk(id: string): string | undefined` e `PWA_WORKBOX_GLOB_IGNORES` já exportados em `vite.config.ts`.
- Produces:
  - `resolveRolldownChunkName(moduleId: string): string | null` em `vite.config.ts` (retorna `resolvePwaManualChunk(moduleId) ?? null`).
  - `PWA_ROLLDOWN_CODE_SPLITTING: { groups: Array<{ name: (moduleId: string) => string | null }> }` em `vite.config.ts`.
  - `build.rolldownOptions.output.codeSplitting: PWA_ROLLDOWN_CODE_SPLITTING` em `vite.config.ts` (zero `rollupOptions.output.manualChunks`, zero bloco `test`).
  - `test.fsModuleCache: true` em `vitest.config.ts`.

- [ ] **Step 1: Escrever o teste que falha para `resolveRolldownChunkName` e `PWA_ROLLDOWN_CODE_SPLITTING`**

Em `src/__tests__/doseCalculator.test.ts`, importar `PWA_ROLLDOWN_CODE_SPLITTING` e `resolveRolldownChunkName` de `../../vite.config` e adicionar um `it(...)` dentro do bloco `describe` de integridade do bundle/PWA:

```ts
it("adapta particionamento para Rolldown codeSplitting retornando string | null sem vazar chunks ignorados (Onda 2A)", () => {
  expect(PWA_ROLLDOWN_CODE_SPLITTING.groups).toHaveLength(1);
  const groupName = PWA_ROLLDOWN_CODE_SPLITTING.groups[0].name;

  expect(resolveRolldownChunkName("/app/node_modules/firebase/app/dist/index.esm.js")).toBe(
    "vendor-firebase",
  );
  expect(resolveRolldownChunkName("C:\\repo\\node_modules\\canvg\\lib\\index.es.js")).toBe(
    "vendor-canvg",
  );
  expect(
    resolveRolldownChunkName("/app/node_modules/html2canvas-pro/dist/html2canvas-pro.esm.js"),
  ).toBe("vendor-pdf-canvas");
  expect(resolveRolldownChunkName("C:\\repo\\src\\data\\protocols\\protocolsDiabetes.ts")).toBe(
    "protocols-catalog",
  );
  expect(resolveRolldownChunkName("/app/src/data/scores/blocks/block_09.json?import")).toBe(
    "scores-block-09",
  );

  // Contrato estrito Rolldown: módulos não casados ou adversariais retornam null (nunca undefined)
  expect(groupName("/app/src/utils/sanitizeHtml.ts")).toBeNull();
  expect(resolveRolldownChunkName("")).toBeNull();
  expect(resolveRolldownChunkName("   ")).toBeNull();
  expect(resolveRolldownChunkName(null as unknown as string)).toBeNull();
  expect(resolveRolldownChunkName("/app/src/data/scores/blocks/block_00.json")).toBeNull();
  expect(resolveRolldownChunkName("/app/src/data/scores/blocks/block_10.json")).toBeNull();
});
```

- [ ] **Step 2: Rodar o teste para verificar a falha esperada**

Run: `npx vitest run src/__tests__/doseCalculator.test.ts`
Expected: FAIL (`resolveRolldownChunkName` e `PWA_ROLLDOWN_CODE_SPLITTING` não exportados por `vite.config.ts`).

- [ ] **Step 3: Atualizar pacotes da Onda 2A no `package.json` / `package-lock.json`**

Instalar via npm (movendo `@vitejs/plugin-react` para `devDependencies` com `-D`):
```powershell
npm install -D vite@^8.4.1 @vitejs/plugin-react@^6.3.1 vite-plugin-pwa@^2.0.0
```
Confirmar em `package.json` que `@vitejs/plugin-react` saiu de `dependencies` para `devDependencies`, `vite` está em `^8.4.1` e `vite-plugin-pwa` está em `^2.0.0`. Confirmar que `npm install` terminou sem `--force` nem `ERESOLVE`.

- [ ] **Step 4: Migrar `vite.config.ts` para `rolldownOptions.output.codeSplitting` e mover `fsModuleCache` para `vitest.config.ts`**

1. Em `vite.config.ts`:
   - Logo abaixo de `resolvePwaManualChunk`, exportar:
     - `export function resolveRolldownChunkName(moduleId: string): string | null` retornando `resolvePwaManualChunk(moduleId) ?? null`.
     - `export const PWA_ROLLDOWN_CODE_SPLITTING = { groups: [{ name: resolveRolldownChunkName }] };`
   - Substituir `build.rollupOptions.output.manualChunks` por:
     ```ts
     build: {
       rolldownOptions: {
         output: {
           codeSplitting: PWA_ROLLDOWN_CODE_SPLITTING,
         },
       },
     },
     ```
   - Remover o bloco `test: { fsModuleCache: true }` de `vite.config.ts` (linhas 256-258).
2. Em `vitest.config.ts`:
   - Adicionar `fsModuleCache: true` dentro de `test: { ... }`.

- [ ] **Step 5: Validar testes, lint, build Vite 8 + Rolldown e invariantes de chunks/precache PWA**

Run:
```powershell
npx vitest run src/__tests__/doseCalculator.test.ts
npm run lint
npm run build
```
Em seguida, validar que o bundle real gerado pelo Vite 8/Rolldown + `vite-plugin-pwa@2.0.0` preservou os chunks e exclusões PWA:
```powershell
$assets = (Get-ChildItem dist/assets -File).Name
$requiredPrefixes = @("protocols-catalog-", "vendor-pdf-canvas-", "clinical-catalogs-", "pediatric-catalog-", "cid-catalog-", "scores-block-01-", "scores-block-09-")
foreach ($p in $requiredPrefixes) { if (-not ($assets | Where-Object { $_ -like "$p*.js" })) { throw "Chunk ausente: $p" } }
$sw = Get-Content dist/sw.js -Raw
if ($sw -match "vendor-firebase|vendor-canvg|formularios-sus/.*\.png") { throw "Asset proibido vazou no precache Workbox!" }
"PWA_CHUNKS_AND_PRECACHE_OK"
npm audit --omit=dev
```
Expected:
- `doseCalculator.test.ts`: PASS
- `npm run lint`: `0` erros
- `npm run build`: PASS sem warnings de `manualChunks` depreciado e precache PWA `< 5000 KiB`
- `PWA_CHUNKS_AND_PRECACHE_OK`
- `npm audit --omit=dev`: `found 0 vulnerabilities`

- [ ] **Step 6: Rodar toda a suíte Vitest para garantir zero regressões de Vitest 5.1.2 sob Vite 8**

Run: `npm run test`
Expected: 100% das suítes (`34/34`) e testes aprovados.

- [ ] **Step 7: Commit da Onda 2A**

```powershell
git add package.json package-lock.json vite.config.ts vitest.config.ts src/__tests__/doseCalculator.test.ts
git commit -m "build(vite): upgrade to Vite 8, Rolldown codeSplitting, plugin-react 6 and pwa 2"
```

---

### Task 2 (Onda 2B): Atualizar para TypeScript 7 (`~7.0.2`), Endurecer `tsconfig.json` (`strict: true`, `types` explícitos) e Proteger `PresCMedDatabase` com `declare`

**Files:**
- Modify: `package.json:50`
- Modify: `tsconfig.json:1-21`
- Modify: `src/services/db.ts:7-11`
- Modify: `src/components/layout/AppGlobalModalsAndOverlays.tsx:84-94`
- Modify: `src/components/AsyncErrorBoundary.tsx:1`
- Modify: `src/components/PuxarParaAtualizar.tsx:1`
- Modify: `src/__tests__/securityAndQualityAudit.test.ts:185` (e novo teste de contrato de `tsconfig.json`)
- Modify: `src/__tests__/susEditableVectorAndSync.test.tsx:1`, `src/__tests__/susEditableVectorAndSync.test.tsx:89`
- Modify: `src/__tests__/uiNavigationAndLayout.test.tsx:1`, `src/__tests__/uiNavigationAndLayout.test.tsx:558`
- Modify: `src/__tests__/iconComponent.test.ts:7`
- Modify: `src/__tests__/susDocumentsAndEditorEnhancements.test.ts:10`
- Modify (remover `import React` não usado — `TS6133`): `src/__tests__/designInterfaceMedicaMinimalista.test.tsx:3`, `src/__tests__/documentoClinico.test.tsx:1`, `src/__tests__/formulariosOficiaisSus.test.tsx:3`, `src/__tests__/hospitalModuleAndPatientManagement.test.tsx:1`, `src/__tests__/lgpdSecurityAndCookies.test.tsx:1`, `src/__tests__/notificacaoDeReceita.test.tsx:1`, `src/__tests__/prescriptionConfigAndSanitization.test.tsx:3`, `src/__tests__/prescriptionsAndProtocols.test.tsx:1`, `src/__tests__/regimesDeReceita.test.tsx:1`, `src/__tests__/scoreboardIntegrationAndTools.test.tsx:1`, `src/__tests__/uiErgonomicsAndA11y.test.tsx:1`, `src/__tests__/uiFourAxesRefactorAudit.test.tsx:3`
- Test: `src/__tests__/cloudSyncSanitize.test.ts` (teste de instanciação `PresCMedDatabase`), `src/__tests__/securityAndQualityAudit.test.ts` (teste de contrato `tsconfig.json`)

**Interfaces:**
- Consumes: `PresCMedDatabase` (`src/services/db.ts`) e `tsconfig.json`.
- Produces:
  - `PresCMedDatabase` declarando `declare workContexts: Table<WorkContext, string>`, `declare savedDocuments: Table<SavedDocument, string>`, `declare hospitalBeds: Table<HospitalBedPatientRecord, string>` (zero emissão de class fields em ES2022/Oxc).
  - `tsconfig.json` compatível com TypeScript 7 (`strict: true`, `noUnusedLocals: true`, `noImplicitReturns: true`, `types: ["node", "vite/client", "vitest/globals"]`, sem `experimentalDecorators` nem `useDefineForClassFields: false`).

- [ ] **Step 1: Escrever os testes que falham para o contrato de `tsconfig.json` (TS 7) e instanciação segura de `PresCMedDatabase`**

1. Em `src/__tests__/securityAndQualityAudit.test.ts`, importar `fs` de `"node:fs"` e `path` de `"node:path"` e adicionar teste lendo `tsconfig.json` na raiz do repositório:
```ts
it("mantém tsconfig.json endurecido para TypeScript 7 (strict, types explícitos e sem flags legadas)", () => {
  const tsconfigPath = path.resolve(__dirname, "../../tsconfig.json");
  const tsconfig = JSON.parse(fs.readFileSync(tsconfigPath, "utf-8"));
  const opts = tsconfig.compilerOptions;

  expect(opts.strict).toBe(true);
  expect(opts.noUnusedLocals).toBe(true);
  expect(opts.noImplicitReturns).toBe(true);
  expect(opts.types).toEqual(expect.arrayContaining(["node", "vite/client", "vitest/globals"]));
  expect(opts.experimentalDecorators).toBeUndefined();
  expect(opts.useDefineForClassFields).toBeUndefined();
});
```
2. Em `src/__tests__/cloudSyncSanitize.test.ts`, importar `PresCMedDatabase` de `../services/db` e adicionar teste verificando que a subclasse Dexie mantém as 3 tabelas mapeadas sem serem sobrescritas por `undefined` sob `useDefineForClassFields: true`:
```ts
it("preserva as 3 tabelas Dexie em PresCMedDatabase sob ES2022 class fields (Onda 2B)", () => {
  const testDb = new PresCMedDatabase();
  expect(testDb.workContexts).toBeDefined();
  expect(testDb.workContexts.name).toBe("workContexts");
  expect(testDb.savedDocuments).toBeDefined();
  expect(testDb.savedDocuments.name).toBe("savedDocuments");
  expect(testDb.hospitalBeds).toBeDefined();
  expect(testDb.hospitalBeds.name).toBe("hospitalBeds");
  testDb.close();
});
```

- [ ] **Step 2: Rodar os testes para confirmar falha esperada**

Run: `npx vitest run src/__tests__/securityAndQualityAudit.test.ts src/__tests__/cloudSyncSanitize.test.ts`
Expected: FAIL no teste de `tsconfig.json` (`strict` é `undefined`, `experimentalDecorators` é `true`, `useDefineForClassFields` é `false`).

- [ ] **Step 3: Atualizar `typescript` para `~7.0.2`**

Run:
```powershell
npm install -D typescript@~7.0.2
npx tsc --version
```
Expected: `Version 7.0.2` (ou `7.0.x`).

- [ ] **Step 4: Atualizar `tsconfig.json`, `src/services/db.ts` e corrigir os 22 diagnósticos estáticos**

1. Atualizar `tsconfig.json` mantendo `target: "ES2022"`, `module: "ESNext"`, `lib: ["ES2022", "DOM", "DOM.Iterable"]`, `skipLibCheck: true`, `moduleResolution: "bundler"`, `isolatedModules: true`, `moduleDetection: "force"`, `allowJs: true`, `jsx: "react-jsx"`, `paths: { "@/*": ["./*"] }`, `allowImportingTsExtensions: true`, `noFallthroughCasesInSwitch: true`, `noEmit: true`; remover `experimentalDecorators` e `useDefineForClassFields`; adicionar:
   - `"strict": true`
   - `"noUnusedLocals": true`
   - `"noImplicitReturns": true`
   - `"types": ["node", "vite/client", "vitest/globals"]`
2. Em `src/services/db.ts:8-10`, trocar `workContexts!:`, `savedDocuments!:`, `hospitalBeds!:` por `declare workContexts:`, `declare savedDocuments:`, `declare hospitalBeds:`.
3. Em `src/components/layout/AppGlobalModalsAndOverlays.tsx:84-94`, adicionar `return undefined;` ao final do `useEffect` (após o bloco `if (isMobile && sidebarOpen) { ... }`).
4. Corrigir os 3 `TS2322`:
   - `src/__tests__/securityAndQualityAudit.test.ts:185`: `doctorClinicName: medicoPadrao.clinicName ?? "",`
   - `src/__tests__/susEditableVectorAndSync.test.tsx:89`: `doctorClinicName: BASE_DOCTOR.clinicName ?? "",`
   - `src/__tests__/uiNavigationAndLayout.test.tsx:558`: `doctorClinicName: configuredDoctor.clinicName ?? "",`
5. Remover os 18 imports não utilizados (`TS6133`) listados em `Files` acima (`React` default em `AsyncErrorBoundary.tsx`, `PuxarParaAtualizar.tsx` e 14 arquivos de teste; `ICON_ALIASES` em `iconComponent.test.ts:7`; `SusDocumentItem` em `susDocumentsAndEditorEnhancements.test.ts:10`).
6. Rodar `npm run lint` — caso o TypeScript 7 aponte qualquer diagnóstico adicional específico da versão 7 (ex.: `noUncheckedSideEffectImports`), corrigir pontualmente sem desabilitar `strict`.

- [ ] **Step 5: Validar typecheck TS 7, testes e build**

Run:
```powershell
npm run lint
npx vitest run src/__tests__/securityAndQualityAudit.test.ts src/__tests__/cloudSyncSanitize.test.ts
npm run test
npm run build
```
Expected:
- `tsc --noEmit` (TS 7.0.2): `0` erros
- Todas as suítes Vitest: PASS
- `vite build`: PASS

- [ ] **Step 6: Commit da Onda 2B**

```powershell
git add package.json package-lock.json tsconfig.json src/services/db.ts src/components/AsyncErrorBoundary.tsx src/components/PuxarParaAtualizar.tsx src/components/layout/AppGlobalModalsAndOverlays.tsx src/__tests__/
git commit -m "chore(ts): upgrade to TypeScript 7.0, enable strict tsconfig and declare Dexie tables"
```

---

### Task 3 (Onda 2C): Atualizar Firebase JS SDK para v13 (`^13.4.0`) e Blindar Contrato Modular & Fronteira LGPD

**Files:**
- Modify: `package.json:36`
- Test: `src/__tests__/cloudSyncSanitize.test.ts`

**Interfaces:**
- Consumes: `getFirebaseInstances` (`src/services/cloud/firebaseClient.ts`), `isBenignPopupAuthError` (`src/services/cloud/cloudAuthService.ts`), `buildSyncableDoctorProfilePayload` e `sanitizeForFirestore` (`src/services/cloud/cloudSyncManager.ts`).
- Produces: Cobertura determinística em `src/__tests__/cloudSyncSanitize.test.ts` validando todos os 15 exports dinâmicos consumidos de `firebase/app`, `firebase/auth` e `firebase/firestore` sob v13, além de fronteiras adversariais de autenticação e whitelist LGPD.

- [ ] **Step 1: Escrever testes de contrato modular Firebase 13 + fronteiras adversariais Auth/LGPD em `src/__tests__/cloudSyncSanitize.test.ts`**

Adicionar em `src/__tests__/cloudSyncSanitize.test.ts` (importando `fs` de `"node:fs"`, `path` de `"node:path"`, `type DoctorProfile` de `"../types"`, `isBenignPopupAuthError` de `"../services/cloud/cloudAuthService"` e `buildSyncableDoctorProfilePayload` de `"../services/cloud/cloudSyncManager"`):
```ts
it("valida que o Firebase JS SDK v13 exporta toda a superfície modular dinâmica usada por Auth e Firestore", async () => {
  const pkgPath = path.resolve(__dirname, "../../package.json");
  const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
  expect(String(pkg.dependencies.firebase)).toMatch(/^\^?13\./);

  const [appMod, authMod, firestoreMod] = await Promise.all([
    import("firebase/app"),
    import("firebase/auth"),
    import("firebase/firestore"),
  ]);

  expect(typeof appMod.initializeApp).toBe("function");
  for (const fn of [
    "getAuth",
    "GoogleAuthProvider",
    "signInWithPopup",
    "signInWithRedirect",
    "getRedirectResult",
    "onAuthStateChanged",
    "signOut",
  ] as const) {
    expect(typeof authMod[fn], `firebase/auth.${fn}`).toBe("function");
  }
  for (const fn of [
    "getFirestore",
    "collection",
    "doc",
    "getDoc",
    "getDocs",
    "setDoc",
    "writeBatch",
  ] as const) {
    expect(typeof firestoreMod[fn], `firebase/firestore.${fn}`).toBe("function");
  }
});

it("classifica erros benignos de popup Auth e bloqueia vazamento de dados de paciente no perfil sincronizável (LGPD)", () => {
  expect(isBenignPopupAuthError({ code: "auth/popup-closed-by-user" })).toBe(true);
  expect(isBenignPopupAuthError({ code: "auth/cancelled-popup-request" })).toBe(true);
  expect(isBenignPopupAuthError({ code: "auth/popup-blocked" })).toBe(false);
  expect(isBenignPopupAuthError(null)).toBe(false);
  expect(isBenignPopupAuthError(undefined)).toBe(false);
  expect(isBenignPopupAuthError({})).toBe(false);

  const adversarialPayload = buildSyncableDoctorProfilePayload({
    name: "Dra. Ana",
    crm: "123456",
    crmState: "SP",
    patientName: "Paciente Confidencial",
    cid10: "F32.9",
  } as unknown as Partial<DoctorProfile>);

  expect(adversarialPayload).toHaveProperty("name", "Dra. Ana");
  expect(adversarialPayload).not.toHaveProperty("patientName");
  expect(adversarialPayload).not.toHaveProperty("cid10");
});
```

- [ ] **Step 2: Rodar o teste para confirmar falha esperada antes do upgrade**

Run: `npx vitest run src/__tests__/cloudSyncSanitize.test.ts`
Expected: FAIL na asserção `expect(String(pkg.dependencies.firebase)).toMatch(/^\^?13\./)` (ainda em `^12.19.0`).

- [ ] **Step 3: Atualizar `firebase` para `^13.4.0`**

Run:
```powershell
npm install firebase@^13.4.0
```
Expected: Instalação limpa sem `ERESOLVE` nem warnings incompatíveis; `package.json` atualizado para `"firebase": "^13.4.0"`.

- [ ] **Step 4: Rodar testes de cloud/sanitização, lint, build e auditoria de segurança**

Run:
```powershell
npx vitest run src/__tests__/cloudSyncSanitize.test.ts src/__tests__/prescriptionConfigAndSanitization.test.tsx src/__tests__/lgpdSecurityAndCookies.test.tsx
npm run lint
npm run build
npm audit --omit=dev
```
Confirmar também que `dist/assets/vendor-firebase-*.js` existe e **não** aparece em `dist/sw.js`:
```powershell
$fbChunks = (Get-ChildItem dist/assets -Filter "vendor-firebase-*.js" -File).Name
if (-not $fbChunks) { throw "vendor-firebase chunk ausente!" }
if ((Get-Content dist/sw.js -Raw) -match "vendor-firebase") { throw "vendor-firebase vazou no precache Workbox!" }
"FIREBASE_13_ISOLATION_OK: $($fbChunks -join ', ')"
```
Expected:
- Todas as 3 suítes: PASS
- `npm run lint`: `0` erros
- `npm run build`: PASS
- `npm audit --omit=dev`: `found 0 vulnerabilities`
- `FIREBASE_13_ISOLATION_OK`

- [ ] **Step 5: Commit da Onda 2C**

```powershell
git add package.json package-lock.json src/__tests__/cloudSyncSanitize.test.ts
git commit -m "deps(firebase): upgrade Firebase JS SDK to v13 and add modular/LGPD contract tests"
```

---

### Task 4: Verificação Integrada da Onda 2, Auditoria de Bundle/Runtime e Paridade de Documentação

**Files:**
- Modify: `.context/context.md`
- Modify: `.context/spec.md`
- Modify: `AGENTS.md`

**Interfaces:**
- Consumes: Resultados reais das Tasks 1, 2 e 3 (`package.json`, `tsconfig.json`, `vite.config.ts`, `dist/sw.js`, saída de `npm run test` / `npm run build`).
- Produces: Tríade de governança (`.context/context.md`, `.context/spec.md`, `AGENTS.md`) sincronizada com os números e versões exatas em disco.

- [ ] **Step 1: Executar a bateria completa de qualidade, segurança, modularidade e precache**

Run:
```powershell
npm run check
npm run lint
npm run design:lint
npm run test
npm run build
npm audit --omit=dev
```
Verificar teto modular (`<= 600` linhas em `src/`) e precache PWA `< 5.000.000` B:
```powershell
$over600 = Get-ChildItem -Path src -Recurse -Include *.ts,*.tsx | Where-Object { (Get-Content $_.FullName).Count -gt 600 }
if ($over600) { $over600 | Select-Object FullName; throw "Arquivos acima de 600 linhas!" }
"MODULARITY_OK"
```
Expected:
- `npm run lint`: exit `0` (`tsc --noEmit` v7.0.2)
- `npm run design:lint`: `0` erros, `0` warnings
- `npm run test`: 100% das suítes e testes passando
- `npm run build`: PASS (`dist/sw.js` precache `< 5000 KiB`)
- `npm audit --omit=dev`: `found 0 vulnerabilities`
- `MODULARITY_OK`

- [ ] **Step 2: Smoke test de runtime no build de produção (`vite preview`)**

Subir `npm run preview -- --port 4173 --host 127.0.0.1` em background, abrir a aplicação no navegador (ou via `chrome-devtools-mcp` / subagente `browser`), confirmar:
1. `0` erros de console e `0` falhas de rede ao carregar `#prescription`, `#presc_comum` (chunk `protocols-catalog`), `#hospital` e `#scores` (lazy block).
2. `PresCMedDatabase` (IndexedDB) inicializa sem erros após a troca para `declare` em `db.ts`.
3. `FolhaA4` renderiza intacta (`#FFFFFF`, sem quebra de tipografia) e o botão de exportar PDF não lança exceção de bundle (`html2canvas-pro` 2.6.6 sob Rolldown).
Encerrar o servidor `vite preview` após a checagem.

- [ ] **Step 3: Atualizar `.context/context.md`, `.context/spec.md` e `AGENTS.md` com as versões e métricas reais**

Atualizar a linha de stack e o changelog em `.context/context.md`, `.context/spec.md` e `AGENTS.md`:
- `TypeScript 7.0+` (`strict: true`), `React 19.3+`, `Vite 8.4+` (Rolldown/Oxc), `vite-plugin-pwa 2.0+`, `Firebase 13.4+` (opcional), `Vitest 5.1.2`, `html2canvas-pro 2.6.6`.
- Registrar a contagem exata observada de suítes/testes Vitest e tamanho final do precache PWA em `.context/context.md`.

- [ ] **Step 4: Revalidar `npm run lint`, `npm run test` e `npm run design:lint` após atualizar docs**

Run:
```powershell
npm run lint; npm run design:lint; npm run test
```
Expected: PASS com `0` erros.

- [ ] **Step 5: Commit final da Onda 2**

```powershell
git add .context/context.md .context/spec.md AGENTS.md
git commit -m "docs(context): record Onda 2 major stack upgrades (Vite 8, TypeScript 7, Firebase 13)"
```
