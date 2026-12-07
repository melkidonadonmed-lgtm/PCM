# SPEC.MD — Contrato de Implementação: PresCMed (`PCM` v2.0.0)

## 1. Objetivo e Fronteiras (Scope Lock)

- **O que construir:**
  1. **Módulo de Prescrição & Documentos (`MOD-01`, `Alt+1..6`):** Receituário digital em 3 regimes sanitários (`simples`, `antimicrobiano` RDC 471/2021 e `controle_especial` Portaria 344/98 + aviso `.no-print` para listas de Notificação e Lista `C4` SICLOM), calculadora pediátrica por peso (`50` fármacos), **Prescrições e Protocolos A–Z** (`57` patologias + `6` urgências/expansão volêmica), solicitação de exames (SADT, `14` rotinas), atestados médicos (sigilo CID-10 CFM), encaminhamentos, Editor Livre A4 (Tiptap 3) e `9` impressos oficiais do SUS (`APAC`, `LME`, `SISREG`, `GAL/LACEN`, `SISCAN`, `TRM-TB`).
  2. **Módulo Hospitalar (`MOD-03`, `Alt+7`):** Gestão de leitos (`Dexie v3`), admissão e evolução padronizada, ingestão multimodal determinística sem alucinação, monitoramento longitudinal (`tabular-nums`) e cruzamento *Conduta × Evolução* em 6 eixos.
  3. **Scoreboard CDSS & Emergência (`MOD-02`, `Alt+8`):** `114` calculadoras clínicas determinísticas em `9` blocos de especialidade, painel de PCR `EPARADA` (ACLS/PALS + 5H/5T), Rastreio Oncológico INCA/MS, Bomba de Infusão Contínua (`BIC`), Radar Fisiológico e vínculo com leitos (`HospitalBedScoreEntry`).
  4. **Design System Mineral Acetinado (`DESIGN.md` v8.0.0):** Tokens em 3 camadas `OKLCH` (`clinical-day` alabastro `#FFFFFF` sobre `oklch(0.962 0.006 248)` e `clinical-night` Obsidiana Acetinada `0.132 < 0.155 < 0.188 < 0.222`), contraste WCAG 2.2 AAA, cabeçalhos enxutos (`text-sm font-semibold` + `<Icon size={18} />`), campos lado a lado e ritmo compacto (`p-3.5 sm:p-4`, `gap-3`).
- **Não-Objetivos (Proibido fazer):**
  - Proibido adicionar dependências de backend ou IA server-side (`@google/genai`, `express`, `dotenv`, `motion`).
  - Proibido usar classes responsivas (`sm:`, `md:`) ou `dark:` dentro da `FolhaA4` (`794×1123 px` / `1123×794 px`) ou criar um segundo motor de layout manual em `jsPDF`.
  - Proibido inventar dados clínicos default (CID-10 sem `authorizedByPatient === true`, posologias de itens livres ou campos de exames/história em guias SUS).

## 2. Contratos de Dados e Interfaces (I/O)

| Domínio | Arquivo Principal | Contrato / Invariante Obrigatória |
| :--- | :--- | :--- |
| **Cálculo Pediátrico** | `src/utils/doseCalculator.ts` | Regra estrita `"sem peso, sem dose"`; formatação decimal com vírgula sem separador de milhar (`"1000 mg"`); `buildDosePrescriptionText` sem duplicação de duração (`1 dia` vs `N dias`). |
| **Protocolos Unificados A–Z** | `src/utils/protocolPrescriptionBuilder.ts`, `src/data/protocols/` | `57` patologias A–Z (`21` arquivos); `resolveCalculatedProtocolSchedule` garante paridade 100% entre prévia, receita A4 e WhatsApp; `resolveProtocolNavigationTransition` com `requestId` incremental. |
| **Urgência & Expansão Volêmica** | `src/data/pediatricHospitalAndProtocols.ts` | `6` protocolos por peso (MS 6ª ed. 2024): Dengue Grupo A Adulto (`≥ 13a`, `60 mL/kg/dia`) e Pediatria (`< 13a`, `130 / 100 / 80 mL/kg/dia`) separados, Dengue C/D, Choque Séptico Phoenix 2024 e Hipoglicemia. |
| **Regimes de Receita** | `src/utils/isSpecialControlOrAntibiotic.ts` | Classificação determinística em `simples` (1 via), `antimicrobiano` (2 vias RDC 471/2021) e `controle_especial` (2 vias Portaria 344/98). |
| **Notificação & Lista C4** | `src/utils/notificacaoDeReceita.ts`, `src/components/AvisoNotificacaoReceita.tsx` | Aviso `.no-print` na tela para listas `A1`, `A2` (> 100 mg), `A3`, `B1`, `B2`, `C2`, `C3` e orientação separada para Lista `C4` (ARV / SICLOM) sem contaminar a folha impressa. |
| **Folha Única A4** | `src/components/documento/FolhaA4.tsx`, `ReceitaViaShell.tsx` | Geometria fixa A4 (`794×1123 px` retrato / `1123×794 px` paisagem), fundo `#FFFFFF`, casca regulatória compartilhada entre Bancada e Editor A4, exportação via `html2canvas-pro` + `jspdf`. |
| **Configuração de Receitas** | `src/utils/prescriptionConfig.ts`, `src/components/settings/PrescriptionConfigModal.tsx` | Fonte única por `WorkContext` (`sheetConfig`), 4 fontes canônicas, presets 1-clique, travas YMYL em 2 vias, sanitizador SVG TS puro, migração idempotente e sync de `DoctorProfile` em `users/{uid}/profile/doctor`. |
| **Formulários SUS** | `src/data/formulariosOficiaisSus.ts` | Sobreposição exata por coordenadas sobre a imagem oficial (`<img>`) para APAC (`55` campos) e LME (`23` campos) ou `.sus-grid` vetorial 12 colunas; campos vazios permanecem em branco. |
| **Sigilo CFM** | `src/components/CertificateAndReferral.tsx` | Inclusão de CID-10 em atestados exige `authorizedByPatient === true` (Resoluções CFM 1.658/2002, 1.819/2007 e 2.381/2024). |
| **Módulo Hospitalar (`MOD-03`)** | `src/utils/hospital/hospitalEvolutionFormatter.ts` | Ingestão multimodal determinística sem dados inventados, evolução padronizada, exames e escores em ordem cronológica e cruzamento *Conduta × Evolução* em 6 eixos. |
| **Scoreboard CDSS & EPARADA** | `src/utils/scores/calculationEngine.ts` | `114` calculadoras determinísticas em `9` blocos, trava `"sem peso, sem dose"` no `EPARADA` (PCR) e registro longitudinal direto no leito (`HospitalBedScoreEntry`). |

## 3. Critério de Aceite e Parada (Definition of Done)

- [x] Passar no typecheck estrito sem erros (`npm run lint` / `tsc --noEmit` v7.0.2 em modo `strict: true`).
- [x] Passar no linter de design tokens sem erros ou avisos (`npm run design:lint`).
- [x] Passar em 100% da suíte determinística Vitest (`npm run test` — `35/35` suítes, `326/326` testes).
- [x] Gerar build de produção Vite 8/Rolldown e service worker PWA 2.0 sem erros (`npm run build`) e passar na verificação pós-build obrigatória (`npm run verify:dist` / `scripts/verify-dist-chunks.mjs`), mantendo `vendor-firebase`, `vendor-canvg` e `formularios-sus/*.png` fora do precache Workbox e com zero imports estáticos desses chunks no boot ou no grafo precacheado (`60 entries / ~5312 KiB`).

## 4. Contrato Ativo: Onda 2 (Stack Major) + Correções PR #21 + Sanitização Documental (`2026-12-06`)

- **Escopo:**
  1. **Stack Major (`Onda 2`):** Vite `8.4.1` (Rolldown `codeSplitting`), TypeScript `7.0.2` (`strict: true`), `vite-plugin-pwa 2.0.0`, Firebase `13.4.0`, Biome `2.6.9`.
  2. **Fechamento PR #21:** Dengue Grupo A separado em Adulto e Pediatria (MS 6ª ed., 2024), paridade prévia/receita/WhatsApp sem duplicação de duração, verificação pós-build obrigatória (`npm run verify:dist`) em CI e `Dockerfile`, e navegação incremental da paleta (`ProtocolNavigationRequest`).
  3. **Paridade `Docs-vs-Disk` & Sanitização:** Alinhamento integral de `README.md`, `DESIGN.md`, `AGENTS.md`, `.context/{spec,context,changelog_archive}.md`, `docs/CLINICAL_AND_RUNTIME_SPEC.md`, `.github/copilot-instructions.md` e `SECURITY.md` ao inventário real (`264` arquivos em `src/`, `35/35` suítes / `326` testes, `57` patologias, `610` fármacos, `v2.0.0`), com remoção de artefatos legados (`metadata.json`, `public/watermarks/` vazio, auditorias visuais encerradas).
- **Portão de Verificação:** `npm run lint`, `npm run design:lint`, `npm run lint:md`, `npm run test` (`35/35`, `326/326`), `npm run build` e `npm run verify:dist`.
