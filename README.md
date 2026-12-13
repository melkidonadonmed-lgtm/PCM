# PresCMed (`PCM`) — Plataforma Clínica Local-First, Prescrição Ambulatorial, Escores CDSS, Gestão Hospitalar e Assistente Nüwa

[![Produção Cloud Run](https://img.shields.io/badge/Produção-precmed.web.app%20(SP)-0ea5e9?style=flat-square&logo=googlecloud)](https://precmed.web.app)
[![React 19](https://img.shields.io/badge/React-19.3-61dafb?style=flat-square&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178c6?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8?style=flat-square&logo=tailwindcss)](https://tailwindcss.com/)
[![Dexie v4](https://img.shields.io/badge/IndexedDB-Dexie%20v4-f59e0b?style=flat-square)](https://dexie.org/)
[![Vitest](https://img.shields.io/badge/Testes-361%20Client%20%2B%2017%20Server%20Vitest-22c55e?style=flat-square&logo=vitest)](#8-testes-automatizados-e-portões-de-qualidade-43-suítes-client--3-suítes-server)
[![LGPD & CFM](https://img.shields.io/badge/Privacidade-LGPD%20%26%20Sigilo%20CFM-10b981?style=flat-square)](#3-segurança-seleção-de-cookies-e-conformidade-regulatória-lgpd-cfm-e-anvisa)
[![Design System](https://img.shields.io/badge/DESIGN.md-v8.0.0%20OKLCH-0284c7?style=flat-square)](DESIGN.md)
[![PWA](https://img.shields.io/badge/PWA-100%25%20Offline--First-8b5cf6?style=flat-square)](https://web.dev/progressive-web-apps/)

O **PresCMed (`PCM`)** é uma plataforma médica digital **offline-first** desenvolvida para o ecossistema de saúde brasileiro (`pt-BR`), atendendo consultórios, Unidades Básicas de Saúde (UBS), pronto-atendimento (UPA), enfermarias e UTIs, com BFF de IA opcional (`prescmed-api`) isolado no servidor.

Integra em uma única bancada de alta precisão:

- **Módulo Ambulatorial e Regulatório (`MOD-01` — `Alt+1..5`):** Receituário inteligente no padrão PEC/SUS (`610` fármacos e segregação sanitária automática), `57` protocolos clínicos unificados A–Z + `6` protocolos de urgência (`Alt+2`), Central de Documentos (`Alt+3` — atestados com sigilo CID-10 CFM, encaminhamentos, exames com 14 rotinas clínicas e **9 formulários regulatórios do SUS**), Editor A4 Rico (`Alt+4`, Tiptap `3.35.1`) e calculadora pediátrica por peso (`Alt+5`, `50` fármacos).
- **Scoreboard CDSS & Emergência (`MOD-02` — `Alt+6`):** **114 calculadoras clínicas** validadas em 9 blocos de especialidade, painel **EPARADA** (PCR ACLS/PALS + checklist 5H/5T), **Bomba de Infusão Contínua (`BIC`)**, **Radar Fisiológico SVG** e **Rastreio Oncológico Rápido INCA/MS** (Mama, Colo e Próstata).
- **Módulo Hospitalar & Gestão de Leitos (`MOD-03` — `Alt+7`):** Mapa de leitos (`EF/LT`), admissão e evolução padronizada, ingestão multimodal sob *Diretriz de Rigor Terapêutico* (zero alucinação), monitoramento longitudinal de exames e escores (`tabular-nums`), dashboard *Conduta × Evolução* em 6 eixos e assistente contextual do leito.
- **Assistente Clínica Nüwa & BFF Opcional (`Alt+N` + `server/`):** Painel acrílico flutuante/acoplável fora do precache offline (`ai-assistant`), histórico salvo apenas localmente no IndexedDB (`aiSessions`), redação best-effort de PII no cliente, validação determinística YMYL/HITL (`"Sem peso, sem dose"`, alergias diretas/cruzadas, sigilo CFM 1.658/2002), ditado clínico por voz (`gemini-3.5-transcribe`) e chat SSE (`gemini-4-hydrogen`, `store: false`).
- **Governança LGPD, Seleção de Cookies & Modo Plantão:** Arquitetura *Zero-Knowledge* onde dados de pacientes jamais deixam o navegador na operação local, com controle granular de cookies, opt-in específico para IA em nuvem (Art. 11) e higienização rápida para computadores compartilhados de plantão.

**Ambiente de Produção:** [https://precmed.web.app](https://precmed.web.app) *(Google Cloud Run em `southamerica-east1` — São Paulo)*

> [!IMPORTANT]
> **Domínio Médico Crítico (YMYL):** Qualquer desenvolvedor ou agente de IA que atue neste repositório deve ler previamente o [`AGENTS.md`](AGENTS.md), o [`.context/context.md`](.context/context.md) e a especificação [`docs/CLINICAL_AND_RUNTIME_SPEC.md`](docs/CLINICAL_AND_RUNTIME_SPEC.md).

---

## Sumário

1. [Arquitetura: Local-First, Multi-Módulo e BFF Opcional](#1-arquitetura-local-first-multi-módulo-e-bff-opcional)
2. [Macro-Módulos e Funcionalidades Clínicas](#2-macro-módulos-e-funcionalidades-clínicas)
3. [Segurança, Seleção de Cookies e Conformidade Regulatória (LGPD, CFM e Anvisa)](#3-segurança-seleção-de-cookies-e-conformidade-regulatória-lgpd-cfm-e-anvisa)
4. [Stack Tecnológica](#4-stack-tecnológica)
5. [Estrutura do Repositório (`288` arquivos em `src/` + `22` em `server/`)](#5-estrutura-do-repositório-288-arquivos-em-src--22-em-server)
6. [Atalhos Globais de Produtividade](#6-atalhos-globais-de-produtividade)
7. [Como Executar Localmente](#7-como-executar-localmente)
8. [Testes Automatizados e Portões de Qualidade (`43` suítes client / `3` suítes server)](#8-testes-automatizados-e-portões-de-qualidade-43-suítes-client--3-suítes-server)
9. [Deploy em Produção (Google Cloud Run & Firebase Hosting)](#9-deploy-em-produção-google-cloud-run--firebase-hosting)
10. [Termo de Responsabilidade Clínica](#10-termo-de-responsabilidade-clínica)

---

## 1. Arquitetura: Local-First, Multi-Módulo e BFF Opcional

O PresCMed opera como uma **Single-Page Application (SPA) offline-first** e **Progressive Web App (PWA)**, garantindo disponibilidade contínua mesmo em postos de saúde ou enfermarias sem internet, com BFF opcional (`server/` -> `prescmed-api`) para recursos assistidos por IA.

```mermaid
flowchart TD
    subgraph UI["Camada de Interface & Navegação SSOT (Alt+1..7 | Alt+N | Ctrl+K)"]
        MOD01["MOD-01: Clínico & Prescrição (Alt+1..5)\n(Receitas, 57 Protocolos A–Z, Documentos/SUS, Editor A4, Pediatria)"]
        CDSS["MOD-02: Scoreboard CDSS (Alt+6)\n(114 Escores em 9 Blocos, EPARADA PCR, BIC, Radar Fisiológico, INCA)"]
        MOD03["MOD-03: Módulo Hospitalar (Alt+7)\n(Mapa de Leitos EF/LT, Evolução Padronizada, Labs Seriados, Conduta x Evolução)"]
        NUWA["Assistente Clínica Nüwa (Alt+N)\n(Painel Acrílico Lazy, PII Redactor, Validador A2UI YMYL/HITL, Ditado)"]
        LGPD_UI["Camada LGPD & Segurança (.no-print)\n(Banner 1º Acesso, Opt-in IA Art. 11, Cookies & Higienização de Plantão)"]
    end

    subgraph CORE["Motores Determinísticos & Folha Única A4"]
        ENG["Motores Clínicos Puros (src/utils/)\n(doseCalculator, Regimes 344/98 & RDC 471, Score Engines, A2UI Validator)"]
        A4["Fonte Única de Impressão A4 (src/components/documento/)\n(FolhaA4 + DocumentoClinico + ReceitaViaShell + FormularioOficialSus)"]
    end

    subgraph STORAGE["Persistência Local-First & Nuvem/BFF Opcionais"]
        LS["localStorage\n(Sessão ativa, médico, paciente, receita, tema, prescmed_lgpd_consent)"]
        IDB["IndexedDB via Dexie.js (Esquema v4)\n(workContexts, savedDocuments, hospitalBeds, aiSessions)"]
        CLOUD["Firebase 13 (vendor-firebase sob demanda)\n(Sync de perfil/postos/modelos — Zero Pacientes)"]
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
    IDB <-->|"Sincroniza apenas Timbrados, Perfil e Modelos"| CLOUD
    NUWA -.->|"Somente se online + login + aiCloudProcessing=true"| BFF
```

- **Operação 100% Offline (PWA):** O Service Worker (`vite-plugin-pwa 2.0.0` / Workbox) faz precache dos bundles essenciais, fontes tipográficas e símbolos médicos (`137` glifos offline), mantendo `vendor-firebase`, `vendor-canvg`, `ai-assistant` e `formularios-sus/*.png` fora do precache inicial e validados por `npm run verify:dist`.
- **Persistência em Duas Camadas Locais:**
  - `localStorage` (`src/services/storageService.ts`): estado da consulta ativa, preferências visuais e consentimento LGPD (`prescmed_lgpd_consent`).
  - `IndexedDB` (`src/services/db.ts` — **Dexie.js esquema v4** + `src/core/storage/clinicalRepository.ts`): armazena postos de trabalho (`workContexts`), documentos/modelos (`savedDocuments`), censo hospitalar (`hospitalBeds`) e histórico local do chat Nüwa (`aiSessions`).
- **Nuvem e IA Sob Demanda:** `vendor-firebase` e `ai-assistant` só são carregados sob demanda. A Nüwa requer internet, login Google e opt-in explícito (`aiCloudProcessing: true`).

---

## 2. Macro-Módulos e Funcionalidades Clínicas

### 2.1. Módulo Clínico & Prescrição Ambulatorial (`MOD-01` — `Alt+1` a `Alt+5`)

- **Receita Médica em A4 Paisagem — Padrão PEC do SUS (`Alt+1`):** busca fonética (`Ctrl+K`) em `610` medicamentos, modo rápido de posologia, 3 regimes sanitários segregados (**Simples** 1 via, **Antimicrobiano** 2 vias RDC 471/2021, **Controle Especial** 2 vias Portaria 344/98) e aviso `.no-print` para talonário físico (`Notificação de Receita` e Lista `C4` SICLOM).
- **Prescrições e Protocolos A–Z (`Alt+2`):** `57` patologias unificadas com diretrizes 2024–2026 (`21` slices), inclusão direta pelo card e Drawer clínico recolhível + `6` protocolos de urgência por peso.
- **Central de Documentos & Guias SUS (`Alt+3`):** Atestado Médico (CID-10 bloqueado por padrão conforme CFM 1.658/2002), Encaminhamento Clínico, Solicitação de Exames (14 rotinas) e **9 Guias Oficiais do SUS** (`APAC`, `LME`, `SISREG`, `SISCAN`, `GAL/LACEN`, `TRM-TB`).
- **Editor A4 Rico (`Alt+4`):** Tiptap `3.35.1` em 1 ou 2 vias (compartilhando `ReceitaViaShell.tsx`), logotipos SVG sanitizados em TS puro e conversão reversa para itens estruturados.
- **Calculadora Pediátrica por Peso (`Alt+5`):** `50` fármacos com conversão determinística `mg/kg → mL / gotas` e trava **"Sem peso, sem dose"**.

### 2.2. Scoreboard CDSS (`MOD-02` — `Alt+6`)

- **114 Calculadoras Clínicas em 9 Blocos**, painel **`EPARADA`** (PCR ACLS/PALS + 5H/5T), **Bomba de Infusão Contínua (`BIC`)**, **Radar Fisiológico** e **Rastreio Oncológico INCA/MS**.

### 2.3. Módulo Hospitalar (`MOD-03` — `Alt+7`)

- **Censo e Mapa de Leitos (`EF/LT`)**, evolução estruturada em acordeão, ingestão multimodal sem alucinação, curvas longitudinais de exames/escores e dashboard *Conduta × Evolução* em 6 eixos.

### 2.4. Assistente Clínica Nüwa (`Alt+N` + `server/`)

- Painel acrílico flutuante/acoplável (`ClinicalAiAssistantPanel.tsx`) com minimização por clique fora e trava de rolagem do fundo no modo flutuante, microfone nativo (`mic`/`stop_circle`) para ditado clínico (`<= 2 min`), importação multimodal (`<= 15 MB` com `sourceQuote` literal obrigatório), cards A2UI com travas YMYL e decisões HITL (alergias diretas/cruzadas e pediatria fora do catálogo).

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
| **Bundler & Code-Splitting** | Vite `8.4.1` (Rolldown `codeSplitting`) com chunks isolados (`vendor-react`, `vendor-tiptap`, `vendor-dexie`, `vendor-firebase`, `vendor-pdf-canvas`, `ai-assistant`, `protocols-catalog`, `scores-block-01..09`) |
| **Editor Rich-Text A4** | Tiptap `3.35.1` (`@tiptap/react`, `starter-kit`, `extension-text-align`, `@tiptap/extensions`) |
| **Persistência Local** | Dexie.js `4.4.7` (IndexedDB esquema v4: `workContexts`, `savedDocuments`, `hospitalBeds`, `aiSessions`) + `localStorage` |
| **Motor de PDF/A4** | `html2canvas-pro` (`2.6.6`) + `jsPDF` (`4.2.1`) |
| **PWA / Offline** | `vite-plugin-pwa` (`2.0.0` / Workbox `generateSW`) + portão pós-build `npm run verify:dist` |
| **Nuvem & BFF Opcionais** | Firebase `13.4.0` (Auth + Firestore) e `server/` (`Hono 5.0.1`, `@google/genai 3.9.0`, `firebase-admin 14.6.0`, `busboy`, `mammoth`, `zod`) |
| **Qualidade & Testes** | Vitest `5.1.2` (`43` suítes / `361` testes client + `3` suítes / `17` testes server), Biome `2.6.9` e `@google/design.md` |
| **Infraestrutura** | Google Cloud Run (`prescmed` e `prescmed-api` em `southamerica-east1`) + Firebase Hosting (`precmed.web.app`) |

---

## 5. Estrutura do Repositório (`288` arquivos em `src/` + `22` em `server/`)

```plaintext
PCM/
├── AGENTS.md                        # Governança, comandos e invariantes clínicas/sanitárias (leitura obrigatória)
├── DESIGN.md                        # Contrato de Design System v8.0.0 OKLCH (validado por `npm run design:lint`)
├── Dockerfile / cloudbuild.yaml     # Build e deploy canary da SPA (node:24-alpine -> nginx:alpine)
├── server/                          # BFF prescmed-api isolado (22 arquivos: Hono, Auth, App Check, Cotas, Gemini SSE & Multimodal)
├── shared/contracts/ai.ts           # Contratos Zod/TS compartilhados entre frontend e BFF
├── scripts/                         # subset-material-symbols.py (137 glifos) e verify-dist-chunks.mjs (verify:dist)
├── .context/                        # Tríade de estado e contratos (context.md, spec.md, changelog_archive.md)
├── docs/                            # CLINICAL_AND_RUNTIME_SPEC.md, PLAN_V2_BACKEND_AI_A2UI.md, PLAN_V2_NAVIGATION_AND_NUWA_ACRYLIC.md
└── src/                             # 288 arquivos: components/, config/, contexts/, core/, data/, hooks/, services/, styles/, utils/, __tests__/
```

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

Consulte [`.env.example`](.env.example) para variáveis opcionais Firebase e `VITE_API_BASE_URL`.

---

## 8. Testes Automatizados e Portões de Qualidade (`43` suítes client / `3` suítes server)

```powershell
npm run lint                 # Type-check estrito client (tsc --noEmit v7.0.2)
npm --prefix server run lint # Type-check estrito server BFF
npm run check                # Biome lint & formatting check
npm run design:lint          # Validação DESIGN.md
npm run test                 # Suíte Vitest client (43 suítes, 361 testes)
npm --prefix server run test # Suíte Vitest server (3 suítes, 17 testes)
npm run build                # Build de produção Vite 8 e Service Worker PWA em dist/
npm run verify:dist          # Portão pós-build contra vazamento de chunks no boot/SW
```

---

## 9. Deploy em Produção (Google Cloud Run & Firebase Hosting)

- **SPA (`prescmed`):** publicada via [`cloudbuild.yaml`](cloudbuild.yaml) e servida em **[https://precmed.web.app](https://precmed.web.app)**.
- **BFF IA (`prescmed-api`):** publicado via [`cloudbuild-api.yaml`](cloudbuild-api.yaml) com deploy canary `--no-traffic`, smoke-test e promoção automática.
- **Disparo Manual da SPA:** `pwsh -File .\deploy-cloudrun.ps1` ou `bash deploy-cloudrun.sh`.

---

## 10. Termo de Responsabilidade Clínica

O **PresCMed (`PCM`)** é uma ferramenta tecnológica de apoio à produtividade médica e suporte à decisão clínica (*Clinical Decision Support System*). A indicação diagnóstica, a prescrição farmacológica, a revisão de sugestões assistidas por IA e a conferência final do documento impresso ou exportado são de **responsabilidade técnica, ética e legal exclusiva do médico assistente devidamente inscrito no CRM**.
