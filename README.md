# PresCMed (`PCM`) — Plataforma Clínica Local-First, Prescrição Ambulatorial, Escores CDSS, Gestão Hospitalar e Assistente Nüwa

[![Produção Cloud Run](https://img.shields.io/badge/Produção-precmed.web.app%20(SP)-0ea5e9?style=flat-square&logo=googlecloud)](https://precmed.web.app)
[![React 19](https://img.shields.io/badge/React-19.3-61dafb?style=flat-square&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178c6?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8?style=flat-square&logo=tailwindcss)](https://tailwindcss.com/)
[![Dexie v5](https://img.shields.io/badge/IndexedDB-Dexie%20v5-f59e0b?style=flat-square)](https://dexie.org/)
[![Vitest](https://img.shields.io/badge/Testes-Vitest%20Client%20%2B%20Server-22c55e?style=flat-square&logo=vitest)](#8-testes-automatizados-e-portões-de-qualidade)
[![LGPD & CFM](https://img.shields.io/badge/Privacidade-LGPD%20%26%20Sigilo%20CFM-10b981?style=flat-square)](#3-segurança-seleção-de-cookies-e-conformidade-regulatória-lgpd-cfm-e-anvisa)
[![Design System](https://img.shields.io/badge/DESIGN.md-v8.0.0%20OKLCH-0284c7?style=flat-square)](DESIGN.md)
[![PWA](https://img.shields.io/badge/PWA-100%25%20Offline--First-8b5cf6?style=flat-square)](https://web.dev/progressive-web-apps/)

O **PresCMed (`PCM`)** é uma plataforma médica digital **offline-first** desenvolvida para o ecossistema de saúde brasileiro (`pt-BR`), atendendo consultórios, Unidades Básicas de Saúde (UBS), pronto-atendimento (UPA), enfermarias e UTIs, com BFF de IA opcional (`prescmed-api`) isolado no servidor.

Integra em uma única bancada de alta precisão:

- **Módulo Ambulatorial e Regulatório (`MOD-01` — `Alt+1..5`):** Receituário inteligente no padrão PEC/SUS (`610` fármacos e segregação sanitária automática), `57` protocolos clínicos unificados A–Z + `6` protocolos de urgência (`Alt+2`), Central de Documentos (`Alt+3` — atestados com sigilo CID-10 CFM, encaminhamentos, exames com 14 rotinas clínicas e **9 formulários regulatórios do SUS**), Editor A4 Rico (`Alt+4`, Tiptap `3.35.1`) e calculadora pediátrica por peso (`Alt+5`, `50` fármacos).
- **Scoreboard CDSS & Emergência (`MOD-02` — `Alt+6`):** **114 calculadoras clínicas** validadas em 9 blocos de especialidade, painel **EPARADA** (PCR ACLS/PALS + checklist 5H/5T), **Bomba de Infusão Contínua (`BIC`)**, **Radar Fisiológico SVG** e **Rastreio Oncológico Rápido INCA/MS** (Mama, Colo e Próstata).
- **Módulo Hospitalar & Gestão de Leitos (`MOD-03` — `Alt+7`):** Mapa de leitos (`EF/LT`), admissão e evolução padronizada, ingestão multimodal sob *Diretriz de Rigor Terapêutico* (zero alucinação), monitoramento longitudinal de exames e escores (`tabular-nums`), dashboard *Conduta × Evolução* em 6 eixos e assistente contextual do leito.
- **Multi-Clínica, Pacientes do Dia, Histórico Longitudinal & Cofre E2EE (`Alt+8`):** Fila diária isolada por clínica (`WorkContext.scopeMode`), cadastro canônico unificado (`PatientEntity`), linha do tempo com 2ª via segura (carimbo por via para vencidas/anuladas e bloqueio CRM+UF), clonagem HITL #1/#2, Cofre E2EE Zero-Knowledge opcional (Web Crypto PBKDF2 600k + HKDF + AES-GCM-256, sync automático ON/OFF com indicador giratório inferior e rotação de senha via Recovery Key) e Backup v3 criptografado (`.pcm.enc.json`).
- **Assistente Clínica Nüwa & BFF Opcional (`Alt+N` + `server/`):** Painel acrílico flutuante/acoplável fora do precache offline (`ai-assistant`), histórico salvo apenas localmente no IndexedDB (`aiSessions`), redação best-effort de PII no cliente, validação determinística YMYL/HITL (`"Sem peso, sem dose"`, alergias diretas/cruzadas, sigilo CFM 2.381/2024), ditado clínico por voz (`gemini-3.5-transcribe`) e chat SSE híbrido (`gemini-4-hydrogen` / `gemini-4-neon`, `store: false`, evidências Tier 1/2).
- **Governança LGPD, Seleção de Cookies & Modo Plantão:** Arquitetura *Zero-Knowledge* onde dados de pacientes permanecem estritamente locais por padrão (ou trafegam apenas cifrados ponta-a-ponta via opt-in `vaultE2eeSync: true`), com controle granular de cookies, opt-in específico para IA em nuvem (Art. 11) e limpeza separada entre consulta ativa na tela vs encerramento completo de plantão com confirmação.

**Ambiente de Produção:** [https://precmed.web.app](https://precmed.web.app) *(Google Cloud Run em `southamerica-east1` — São Paulo)*

> [!IMPORTANT]
> **Domínio Médico Crítico (YMYL):** Qualquer desenvolvedor ou agente de IA que atue neste repositório deve ler previamente o [`AGENTS.md`](AGENTS.md), o [`.context/context.md`](.context/context.md) e a especificação [`docs/CLINICAL_AND_RUNTIME_SPEC.md`](docs/CLINICAL_AND_RUNTIME_SPEC.md).

---

## Sumário

1. [Arquitetura: Local-First, Multi-Módulo e BFF Opcional](#1-arquitetura-local-first-multi-módulo-e-bff-opcional)
2. [Macro-Módulos e Funcionalidades Clínicas](#2-macro-módulos-e-funcionalidades-clínicas)
3. [Segurança, Seleção de Cookies e Conformidade Regulatória (LGPD, CFM e Anvisa)](#3-segurança-seleção-de-cookies-e-conformidade-regulatória-lgpd-cfm-e-anvisa)
4. [Stack Tecnológica](#4-stack-tecnológica)
5. [Estrutura do Repositório](#5-estrutura-do-repositório)
6. [Atalhos Globais de Produtividade](#6-atalhos-globais-de-produtividade)
7. [Como Executar Localmente](#7-como-executar-localmente)
8. [Testes Automatizados e Portões de Qualidade](#8-testes-automatizados-e-portões-de-qualidade)
9. [Deploy em Produção, CI/CD & Roadmap (`v3`)](#9-deploy-em-produção-cicd--roadmap-v3)
10. [Termo de Responsabilidade Clínica](#10-termo-de-responsabilidade-clínica)

---

## 1. Arquitetura: Local-First, Multi-Módulo e BFF Opcional

O PresCMed opera como uma **Single-Page Application (SPA) offline-first** e **Progressive Web App (PWA)**, garantindo disponibilidade contínua mesmo em postos de saúde ou enfermarias sem internet, com BFF opcional (`server/` -> `prescmed-api`) para recursos assistidos por IA.

```mermaid
flowchart TD
    subgraph UI["Camada de Interface & Navegação SSOT (Alt+1..8 | Alt+N | Ctrl+K)"]
        MOD01["MOD-01: Clínico & Prescrição (Alt+1..5)\n(Receitas, 57 Protocolos A–Z, Documentos/SUS, Editor A4, Pediatria)"]
        CDSS["MOD-02: Scoreboard CDSS (Alt+6)\n(114 Escores em 9 Blocos, EPARADA PCR, BIC, Radar Fisiológico, INCA)"]
        MOD03["MOD-03: Módulo Hospitalar (Alt+7)\n(Mapa de Leitos EF/LT, Evolução Padronizada, Labs Seriados, Conduta x Evolução)"]
        PAT["Hub de Pacientes & Histórico (Alt+8)\n(Fila do Dia por Clínica, Diretório Unificado, Timeline 2ª Via & Clone HITL)"]
        NUWA["Assistente Clínica Nüwa (Alt+N)\n(Painel Acrílico Lazy, PII Redactor, Validador A2UI YMYL/HITL, Ditado)"]
        LGPD_UI["Camada LGPD & Cofre E2EE (.no-print)\n(Banner 1º Acesso, Opt-in IA/Cofre, Auto-Sync ON/OFF & Limpeza de Plantão)"]
    end

    subgraph CORE["Motores Determinísticos & Folha Única A4"]
        ENG["Motores Clínicos Puros (src/utils/)\n(doseCalculator, Regimes 344/98 & RDC 471, Score Engines, A2UI Validator)"]
        A4["Fonte Única de Impressão A4 (src/components/documento/)\n(FolhaA4 + DocumentoClinico + ReceitaViaShell + SusInteractiveVectorSheet)"]
    end

    subgraph STORAGE["Persistência Local-First & Nuvem/BFF Opcionais"]
        LS["localStorage\n(Sessão ativa, médico, paciente, receita, tema, prescmed_lgpd_consent)"]
        IDB["IndexedDB via Dexie.js (Esquema v5)\n(patients, encounters, vaultOutbox, workContexts, savedDocuments, hospitalBeds, aiSessions)"]
        CLOUD["Firebase 13 (vendor-firebase sob demanda)\n(Sync de perfil/postos/modelos + Cofre E2EE ciphertext-only opt-in)"]
        BFF["BFF prescmed-api (server/ — Cloud Run)\n(Hono + Auth + App Check + Cotas + Gemini store:false)"]
    end

    MOD01 --> ENG
    CDSS <-->|"Ponte Bidirecional (Score -> Leito / Receita / A4)"| MOD03
    CDSS --> ENG
    MOD03 --> ENG
    NUWA --> ENG
    MOD01 --> A4
    MOD03 --> A4
    ENG --> LS
    ENG --> IDB
    LGPD_UI --> LS
    LGPD_UI --> IDB
    IDB <-->|"Sync Timbrados/Perfil/Modelos + Cofre E2EE (ciphertext opt-in)"| CLOUD
    NUWA -.->|"Somente se online + login + aiCloudProcessing=true"| BFF
```

- **Operação 100% Offline (PWA):** O Service Worker (`vite-plugin-pwa 2.0.0` / Workbox) faz precache dos bundles essenciais, fontes tipográficas e símbolos médicos (`137` glifos offline), mantendo `vendor-firebase`, `vendor-canvg`, `ai-assistant` e `formularios-sus/*.png` fora do precache inicial e validados por `npm run verify:dist`.
- **Persistência em Duas Camadas Locais:**
  - `localStorage` (`src/services/storageService.ts`): estado da consulta ativa, preferências visuais e consentimento LGPD (`prescmed_lgpd_consent`).
  - `IndexedDB` (`src/services/db.ts` — **Dexie.js esquema v5** + `src/core/storage/clinicalRepository.ts` / `patientEncounterStore.ts`): armazena pacientes (`patients`), atendimentos/fila do dia (`encounters`), fila do cofre (`vaultOutbox`), postos de trabalho (`workContexts`), documentos/modelos (`savedDocuments`), censo hospitalar (`hospitalBeds`) e histórico local do chat Nüwa (`aiSessions`).
- **Nuvem e IA Sob Demanda:** `vendor-firebase` e `ai-assistant` só são carregados sob demanda. A Nüwa requer internet, login Google e opt-in explícito (`aiCloudProcessing: true`).

---

## 2. Macro-Módulos e Funcionalidades Clínicas

### 2.1. Módulo Clínico & Prescrição Ambulatorial (`MOD-01` — `Alt+1` a `Alt+5`)

- **Receita Médica em A4 Paisagem — Padrão PEC do SUS (`Alt+1`):** busca fonética (`Ctrl+K`) em `610` medicamentos, modo rápido de posologia, 3 regimes sanitários segregados (**Simples** 1 via, **Antimicrobiano** 2 vias RDC 471/2021, **Controle Especial** 2 vias Portaria 344/98) e aviso `.no-print` para talonário físico (`Notificação de Receita` e Lista `C4` SICLOM).
- **Prescrições e Protocolos A–Z (`Alt+2`):** `57` patologias unificadas com diretrizes 2024–2026 (`20` slices + `index.ts`), inclusão direta pelo card e Drawer clínico recolhível + `6` protocolos de urgência por peso.
- **Central de Documentos & Guias SUS (`Alt+3`):** Atestado Médico (CID-10 bloqueado por padrão conforme Resolução CFM nº 2.381/2024), Encaminhamento Clínico, Solicitação de Exames (14 rotinas) e **9 Guias Oficiais do SUS** (`APAC`, `LME`, `SISREG`, `SISCAN`, `GAL/LACEN`, `TRM-TB`).
- **Editor A4 Rico (`Alt+4`):** Tiptap `3.35.1` em 1 ou 2 vias (compartilhando `ReceitaViaShell.tsx`), logotipos SVG sanitizados em TS puro e conversão reversa para itens estruturados.
- **Calculadora Pediátrica por Peso (`Alt+5`):** `50` fármacos com conversão determinística `mg/kg → mL / gotas` e trava **"Sem peso, sem dose"**.

### 2.2. Scoreboard CDSS (`MOD-02` — `Alt+6`)

- **114 Calculadoras Clínicas em 9 Blocos**, painel **`EPARADA`** (PCR ACLS/PALS + 5H/5T), **Bomba de Infusão Contínua (`BIC`)**, **Radar Fisiológico** e **Rastreio Oncológico INCA/MS**.

### 2.3. Módulo Hospitalar (`MOD-03` — `Alt+7`)

- **Censo e Mapa de Leitos (`EF/LT`)**, evolução estruturada em acordeão, ingestão multimodal sem alucinação, curvas longitudinais de exames/escores e dashboard *Conduta × Evolução* em 6 eixos.

### 2.4. Assistente Clínica Nüwa (`Alt+N` + `server/`)

- Painel acrílico amplo flutuante/acoplável (`ClinicalAiAssistantPanel.tsx`, `--nuwa-panel-width`, reflow docked `xl+`), composer compartilhado `<ChatComposerBox />` (menu `+` flutuante com `Enviar arquivo` e switches `Web`, `Thinking` e `PII`, chips inline ativos e controles `Ditar`/`Enviar` internos), microfone nativo (`mic`/`stop_circle`) para ditado clínico (`<= 2 min` via `gemini-3.5-transcribe`), importação multimodal (`<= 15 MB` com `sourceQuote` literal obrigatório), cards A2UI validados (`Receita Simples • 1 via`, `Antimicrobiano`, `Controle Especial` + aviso `.no-print` Portaria 344/98, `Sigilo CFM 2.381/2024 (Sem CID)`, `APAC/LME` com `susSemDadosInventados`, escores CDSS e ações hospitalares), motor stateless Gemini 4 (`store: false`, `ThoughtStep` + `thought_signature` e `GoogleSearch*` preservados entre turnos) e integração unificada com `#hospital/ia` (`Gemini Online`, `Limpar conversa` e fallback `Modo Offline / Local`).

---

## 3. Segurança, Seleção de Cookies e Conformidade Regulatória (LGPD, CFM e Anvisa)

- **Dados Sensíveis Locais:** Consultas, leitos e sessões da Nüwa (`aiSessions`) permanecem no navegador local. No BFF opcional (`server/`), todas as chamadas à Gemini API usam `store: false` (retenção zero) e logs zero-PHI.
- **Banner de 1º Acesso & Central LGPD (`src/components/lgpd/`):** Controle granular para `cloudAuthCookies`, `aiCloudProcessing` (Art. 11 LGPD), `Limpar Plantão` (Art. 46) e `Eliminar Base Local` (Art. 18, VI).
- **Hardening Técnico e Sanitização:** `src/utils/sanitizeHtml.ts` utiliza `DOMParser` W3C allowlist no browser + fallback multi-pass no Node (sem `dompurify` em `src/`), preservando operadores clínicos legítimos (`<`, `>`).
- **Cabeçalhos de Segurança HTTP (`nginx-security-headers.conf`):** CSP estrita, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy` e `Permissions-Policy: camera=(), microphone=(self), geolocation=()`.

---

## 4. Stack Tecnológica

| Camada | Tecnologias |
| :--- | :--- |
| **Frontend & UI** | React `19.3.1`, TypeScript `7.0.2`, Tailwind CSS v4 (`4.3.5`), Google Material Symbols offline (`137` glifos, `39.952 B`) |
| **Bundler & Code-Splitting** | Vite `8.4.1` (Rolldown `codeSplitting`) com chunks isolados (`vendor-react`, `vendor-react-ssr`, `vendor-tiptap`, `vendor-dexie`, `vendor-firebase`, `vendor-pdf-canvas`, `vendor-canvg`, `ai-assistant`, `clinical-catalogs`, `cid-catalog`, `pediatric-catalog`, `protocols-catalog`, `scores-manifest`, `scores-catalog`, `scores-block-01..09`) |
| **Editor Rich-Text A4** | Tiptap `3.35.1` (`@tiptap/react`, `starter-kit`, `extension-text-align`, `@tiptap/extensions`) |
| **Persistência Local** | Dexie.js `4.4.7` (IndexedDB esquema v5: `patients`, `encounters`, `vaultOutbox`, `workContexts`, `savedDocuments`, `hospitalBeds`, `aiSessions`) + `localStorage` |
| **Motor de PDF/A4** | `html2canvas-pro` (`2.6.6`) + `jsPDF` (`4.2.1`) |
| **PWA / Offline** | `vite-plugin-pwa` (`2.0.0` / Workbox `generateSW`) + portão pós-build `npm run verify:dist` |
| **Nuvem & BFF Opcionais** | Firebase `13.4.0` (Auth + Firestore) e `server/` (TypeScript `~5.8.2`, `Hono 5.0.1`, `@google/genai 3.9.0`, `firebase-admin 14.6.0`, `busboy`, `mammoth`, `zod`) |
| **Qualidade & Testes** | Vitest `5.1.2` (contagens vivas em [`.context/context.md`](.context/context.md)), Biome `2.6.9` e `@google/design.md` |
| **Infraestrutura** | Google Cloud Run (`prescmed` e `prescmed-api` em `southamerica-east1`) + Firebase Hosting (`precmed.web.app`) |

---

## 5. Estrutura do Repositório

```plaintext
PCM/
├── AGENTS.md                        # Governança, comandos e invariantes clínicas/sanitárias (leitura obrigatória)
├── DESIGN.md                        # Contrato de Design System v8.0.0 OKLCH (validado por `npm run design:lint`)
├── SECURITY.md                      # Fronteiras Zero-PHI, Cofre E2EE v3, BFF stateless e reporte de vulnerabilidades
├── Dockerfile / cloudbuild.yaml     # Build e deploy canary da SPA (node:24-alpine -> nginx:alpine)
├── src/                             # SPA modular offline-first (blueprint: src/README.md)
├── server/                          # BFF prescmed-api isolado (blueprint: server/README.md)
├── shared/                          # Contratos TypeScript puros compartilhados (blueprint: shared/README.md)
├── scripts/                         # catalog:build, icons:subset e verify:dist (blueprint: scripts/README.md)
├── .context/                        # Tríade de estado e contratos (context.md [SSOT de métricas], spec.md, changelog_archive.md)
└── docs/                            # Mapa documental (docs/README.md), specs normativas, PENDENCIAS_PACIF.md e archive/
```

**Blueprints EGM de Subsistema & Mapa Documental:** [`docs/README.md`](docs/README.md) · [`src/README.md`](src/README.md) · [`server/README.md`](server/README.md) · [`shared/README.md`](shared/README.md) · [`scripts/README.md`](scripts/README.md)

---

## 6. Atalhos Globais de Produtividade

| Atalho | Módulo / Ação |
| :--- | :--- |
| `Ctrl+K` / `Cmd+K` | Abre a **Command Palette Global** (medicamentos, kits, protocolos, leitos `MOD-03`, guias SUS, 114 escores e Nüwa) |
| `Alt+1` | **Receitas** (`PrescriptionBuilder`) |
| `Alt+2` | **Protocolos** (`PrescriptionsAndProtocolsView` — `57` patologias A–Z + `6` urgência) |
| `Alt+3` | **Documentos** (`ClinicalDocumentsHub`: Atestado, Encaminhamento, Exames, SUS) |
| `Alt+4` | **Editor A4** (`DocumentEditorView`) |
| `Alt+5` | **Pediatria** (`PediatricCalculator`) |
| `Alt+6` | **Escores** (`ScoreboardModuleView` — 114 calculadoras CDSS, EPARADA, BIC, Radar, INCA/MS) |
| `Alt+7` | **Hospitalar** (`HospitalWardModuleView` — `MOD-03`) |
| `Alt+8` | **Pacientes** (`PatientsHubView` — Fila do Dia, Diretório e Histórico Longitudinal) |
| `Alt+N` | **Assistente Clínica Nüwa** (`ClinicalAiAssistantPanel`) |

---

## 7. Como Executar Localmente

```powershell
git clone https://github.com/melkidonadonmed-lgtm/PCM.git
cd PCM

npm ci
npm run dev
```

Acesse `http://localhost:3001` no navegador. Para rodar também o BFF local da Nüwa na porta `8080`:

```powershell
npm --prefix server ci
npm --prefix server run dev
```

Consulte [`.env.example`](.env.example) (SPA) e [`server/.env.example`](server/.env.example) (BFF) para variáveis opcionais.

---

## 8. Testes Automatizados e Portões de Qualidade

```powershell
npm run lint                 # Type-check estrito client (tsc --noEmit v7.0.2)
npm --prefix server run lint # Type-check estrito server BFF (tsc ~5.8.2)
npm run check                # Biome lint & formatting check
npm run design:lint          # Validação DESIGN.md
npm run test                 # Suíte Vitest client (contagens vivas em .context/context.md)
npm --prefix server run test # Suíte Vitest server
npm run build                # Build de produção Vite 8 e Service Worker PWA em dist/
npm run verify:dist          # Portão pós-build contra vazamento de chunks no boot/SW
```

---

## 9. Deploy em Produção, CI/CD & Roadmap (`v3`)

- **CI (GitHub Actions):** [`.github/workflows/quality.yml`](.github/workflows/quality.yml) executa em todo push/PR para `main` os portões `Quality` (Biome, `tsc` client/server, `design:lint`, testes client/server, build e `verify:dist`) e `Security SAST & Secret Scan` (Gitleaks + CodeQL).
- **SPA (`prescmed`):** deploy contínuo automático na `main` via Cloud Build trigger **`gcpmain`** ([`cloudbuild.yaml`](cloudbuild.yaml)) e servida em **[https://precmed.web.app](https://precmed.web.app)** (com login Google same-origin em `https://precmed.web.app/__/auth/handler`).
- **BFF IA (`prescmed-api`):** deploy contínuo automático na `main` via Cloud Build trigger **`gcpmain-api`** ([`cloudbuild-api.yaml`](cloudbuild-api.yaml), monitorando `server/**` e `shared/**`) com deploy canary `--no-traffic`, smoke-test `/health` e promoção automática preservando `_FOUNDER_UIDS`.
- **Disparo Manual da SPA:** `pwsh -File .\deploy-cloudrun.ps1` ou `bash deploy-cloudrun.sh`.
- **Pendências Abertas & Histórico (`v3`):** consulte [`docs/PENDENCIAS_PACIF.md`](docs/PENDENCIAS_PACIF.md) (lista viva única de pendências operacionais/segurança) e [`docs/archive/BACKLOG_PRODUTO_V3_MULTI_CLINICA_E_HISTORICO.md`](docs/archive/BACKLOG_PRODUTO_V3_MULTI_CLINICA_E_HISTORICO.md) (histórico arquivado da entrega v3 Opção A).

---

## 10. Termo de Responsabilidade Clínica

O **PresCMed (`PCM`)** é uma ferramenta tecnológica de apoio à produtividade médica e suporte à decisão clínica (*Clinical Decision Support System*). A indicação diagnóstica, a prescrição farmacológica, a revisão de sugestões assistidas por IA e a conferência final do documento impresso ou exportado são de **responsabilidade técnica, ética e legal exclusiva do médico assistente devidamente inscrito no CRM**.
