# PresCMed (`PCM`) — Plataforma Clínica Local-First, Prescrição Digital, Escores CDSS e Gestão Hospitalar

[![Produção Cloud Run](https://img.shields.io/badge/Produção-precmed.web.app%20(SP)-0ea5e9?style=flat-square&logo=googlecloud)](https://precmed.web.app)
[![React 19.3](https://img.shields.io/badge/React-19.3-61dafb?style=flat-square&logo=react)](https://react.dev/)
[![TypeScript 7.0](https://img.shields.io/badge/TypeScript-7.0%20strict-3178c6?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Vite 8 Rolldown](https://img.shields.io/badge/Vite-8%20(Rolldown)-646cff?style=flat-square&logo=vite)](https://vite.dev/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4.3-38bdf8?style=flat-square&logo=tailwindcss)](https://tailwindcss.com/)
[![Dexie v4](https://img.shields.io/badge/IndexedDB-Dexie%20v4-f59e0b?style=flat-square)](https://dexie.org/)
[![Vitest](https://img.shields.io/badge/Testes-326%2F326%20Vitest%20(35%20suítes)-22c55e?style=flat-square&logo=vitest)](#5-início-rápido-qualidade-e-deploy)
[![Design System](https://img.shields.io/badge/DESIGN.md-v8.0.0%20OKLCH-0284c7?style=flat-square)](DESIGN.md)
[![LGPD & CFM](https://img.shields.io/badge/Privacidade-LGPD%20%26%20Sigilo%20CFM-10b981?style=flat-square)](#2-arquitetura-local-first-e-governança-lgpd)
[![PWA](https://img.shields.io/badge/PWA-100%25%20Offline--First-8b5cf6?style=flat-square)](https://web.dev/progressive-web-apps/)

O **PresCMed (`PCM` v2.0.0)** é uma plataforma clínica **100% client-side e *offline-first*** para a prática médica brasileira (`pt-BR`), projetada para consultórios, UBS, UPA, enfermarias e UTIs.

- **Prescrição & Documentos Regulatórios (`MOD-01`):** receituário no padrão PEC/SUS com segregação automática em 3 regimes sanitários (*Simples*, *Antimicrobiano* RDC 471/2021 e *Controle Especial* Portaria 344/98 + avisos `.no-print` para listas `A1/A2/A3/B1/B2/C2/C3` e `C4/SICLOM`), calculadora pediátrica por peso (`"sem peso, sem dose"`), atestados (sigilo CID-10 CFM), encaminhamentos, exames (14 rotinas), Editor A4 Rico (Tiptap 3) e **9 guias oficiais do SUS**.
- **Prescrições e Protocolos Unificados (A–Z):** **57 patologias clínicas** (diretrizes 2024–2026) com inclusão direta na receita, cálculo pediátrico automático por peso, Drawer clínico recolhível e **6 protocolos de urgência/expansão volêmica** (Dengue Grupo A Adulto e Pediatria separados, Dengue C/D, Choque Séptico Phoenix 2024 e Hipoglicemia).
- **Scoreboard CDSS & Emergência (`MOD-02`):** **114 calculadoras clínicas** em 9 blocos sob demanda, painel **EPARADA** (PCR ACLS/PALS + checklist 5H/5T), **Bomba de Infusão Contínua (`BIC`)**, **Radar Fisiológico SVG** e **Rastreio Oncológico INCA/MS**.
- **Módulo Hospitalar (`MOD-03`):** mapa de leitos (`EF/LT`), evolução padronizada, ingestão multimodal determinística sem alucinação, acompanhamento longitudinal (`tabular-nums`) e cruzamento *Conduta × Evolução* em 6 eixos.

**Produção:** [https://precmed.web.app](https://precmed.web.app) *(Google Cloud Run em `southamerica-east1` — São Paulo)*

> [!IMPORTANT]
> **Domínio Clínico Crítico (YMYL):** Antes de alterar cálculos, catálogos, regras sanitárias ou layout A4, leia [`AGENTS.md`](AGENTS.md), [`docs/CLINICAL_AND_RUNTIME_SPEC.md`](docs/CLINICAL_AND_RUNTIME_SPEC.md) e [`docs/REGRAS_DOCUMENTOS_CLINICOS_SUS_CFM_ANVISA.md`](docs/REGRAS_DOCUMENTOS_CLINICOS_SUS_CFM_ANVISA.md).

---

## 1. Mapa de Módulos e Atalhos Globais

| Atalho | Módulo / Destino | Escopo Principal |
| :--- | :--- | :--- |
| `Ctrl+K` / `Cmd+K` | **Command Palette Global** | Busca instantânea em 610 fármacos, 57 protocolos, leitos `MOD-03`, guias SUS e 114 escores CDSS |
| `Alt+1` | **Receitas Médicas** (`PrescriptionBuilder`) | Busca fonética, posologia rápida, 3 regimes em A4 paisagem PEC/SUS e prévia A4 única |
| `Alt+2` | **Central de Documentos** (`ClinicalDocumentsHub`) | Atestado (sigilo CID-10), Encaminhamento, Exames (14 rotinas) e aba de Guias SUS |
| `Alt+3` | **Calculadora Pediátrica** (`PediatricCalculator`) | 50 fármacos pediátricos (`mg/kg → mL/gotas`), tetos de segurança e regra `"sem peso, sem dose"` |
| `Alt+4` | **Prescrições e Protocolos** (`PrescriptionsAndProtocolsView`) | 57 patologias A–Z com adição direta à receita + 6 protocolos de urgência/expansão volêmica |
| `Alt+5` | **Editor A4 Rico** (`DocumentEditorView`) | Tiptap 3 em 1 ou 2 vias (casca compartilhada `ReceitaViaShell`), brasões SVG e marca d'água |
| `Alt+6` | **Guias Oficiais do SUS** (`SusDocumentsFiller`) | APAC (55 campos) e LME (23 campos) sobre impresso oficial MS + 7 guias vetoriais (`.sus-grid`) |
| `Alt+7` | **Módulo Hospitalar (`MOD-03`)** (`HospitalWardModuleView`) | Censo de leitos, evolução padronizada, ingestão multimodal sem alucinação e dashboard 6 eixos |
| `Alt+8` | **Scoreboard CDSS (`MOD-02`)** (`ScoreboardModuleView`) | 114 escores em 9 blocos lazy, `EPARADA`, `BIC`, Radar Fisiológico e Rastreio INCA/MS |

---

## 2. Arquitetura Local-First e Governança LGPD

O PresCMed executa 100% no navegador (SPA + PWA Workbox) com **fonte única de folha física A4** (`FolhaA4.tsx` + `DocumentoClinico.tsx`): a prévia na tela, `window.print()` e a exportação PDF (`html2canvas-pro` + `jsPDF`) renderizam exatamente o mesmo componente `#FFFFFF`.

```mermaid
flowchart TD
    subgraph UI["Interface & Navegação (Alt+1..8 | Ctrl+K)"]
        MOD01["MOD-01: Prescrição, Pediatria, Protocolos A-Z, Documentos, SUS e Editor A4"]
        CDSS["MOD-02: Scoreboard CDSS (114 Escores, EPARADA, BIC, Radar, Rastreio INCA)"]
        MOD03["MOD-03: Módulo Hospitalar (Leitos EF/LT, Evolução, Labs, Conduta x Evolução)"]
        LGPD["Governança LGPD (.no-print): Banner 1º Acesso, Cookies e Modo Plantão"]
    end

    subgraph CORE["Motores Determinísticos & Folha Única A4"]
        ENG["Motores Puros (src/utils/): Doses, Regimes 344/98 + RDC 471 + C4, Escores, Ingestor"]
        A4["Folha Única A4 (src/components/documento/): FolhaA4 + ReceitaViaShell + SUS"]
    end

    subgraph STORAGE["Persistência Local-First & Nuvem Opcional"]
        LS["localStorage (sessão ativa, médico, paciente, consentimento LGPD e rascunhos)"]
        IDB["IndexedDB via Dexie.js v4 (esquema v3: workContexts, savedDocuments, hospitalBeds)"]
        CLOUD["Firebase 13 (vendor-firebase sob demanda — apenas se cloudAuthCookies=true + login)"]
    end

    MOD01 --> ENG
    CDSS <-->|"Ponte Bidirecional (Score <-> Leito / Receita / A4)"| MOD03
    CDSS --> ENG
    MOD03 --> ENG
    MOD01 --> A4
    MOD03 --> A4
    ENG --> LS
    ENG --> IDB
    LGPD --> LS
    LGPD --> IDB
    IDB <-->|"Sincroniza apenas Timbrados, Perfil Médico e Modelos (Zero Pacientes)"| CLOUD
```

### Privacidade, LGPD e Hardening

- **Dados de Pacientes 100% Locais (Art. 11 LGPD):** pacientes, receitas, exames, atestados e evoluções nunca saem do navegador — mesmo com a nuvem opcional ativa.
- **Consentimento sem *Dark Patterns* (`src/components/lgpd/`):** banner não-bloqueante de 1º acesso (`Apenas Necessários` bloqueia tecnicamente o download do chunk `vendor-firebase`), aviso de operação sem login e **Modo Plantão** (`Limpar Plantão` limpa dados do paciente preservando timbrados).
- **Direitos do Titular (Art. 18 LGPD):** portabilidade completa via backup portátil `.pcm.json` (`BackupModal.tsx`) e eliminação integral da base local (`lgpdConsentService.eraseAllLocalData()`).
- **Segurança Técnica:** sanitização anti-XSS (`DOMPurify` + `escapeHtml` em `src/utils/sanitizeHtml.ts`), sanitizador SVG em TypeScript puro (`src/utils/logoAssetProcessor.ts`), isolamento Firestore por `request.auth.uid` ([`firestore.rules`](firestore.rules)) e cabeçalhos HTTP restritivos ([`nginx-security-headers.conf`](nginx-security-headers.conf)). Consulte [`SECURITY.md`](SECURITY.md) para política de reporte.

---

## 3. Stack Tecnológica

| Camada | Tecnologias (Versões em [`package.json`](package.json)) |
| :--- | :--- |
| **Frontend & UI** | React `19.3.1`, TypeScript `7.0.2` (`strict: true`), Tailwind CSS `4.3.5` (`@tailwindcss/vite`), Material Symbols offline (`39,5 KB` WOFF2 via `<Icon />`) |
| **Build & PWA** | Vite `8.4.1` (Rolldown/Oxc), `@vitejs/plugin-react` `6.3.1`, `vite-plugin-pwa` `2.0.0` (Workbox `generateSW`, chunks isolados) |
| **Editor & PDF A4** | Tiptap `3.35.1`, `html2canvas-pro` `2.6.6` (suporte nativo a `oklch()`), `jsPDF` `4.2.1` (lazy) |
| **Persistência & Nuvem** | Dexie.js `4.4.7` (IndexedDB v3) + `localStorage`; Firebase `13.4.0` opcional sob demanda |
| **Qualidade & Linting** | Vitest `5.1.2` (`35` suítes / `326` testes), Biome `2.6.9`, `@google/design.md` (`DESIGN.md` v8.0.0), `markdownlint-cli2` |
| **Infraestrutura** | Google Cloud Run (`southamerica-east1`) + Firebase Hosting (`node:24-alpine` → `nginx:alpine`) |

---

## 4. Estrutura do Repositório

> O inventário detalhado arquivo-a-arquivo dos **264 arquivos em `src/`** é mantido exclusivamente em [`docs/CLINICAL_AND_RUNTIME_SPEC.md`](docs/CLINICAL_AND_RUNTIME_SPEC.md) para evitar duplicação.

```text
PCM/
├── src/                        # 264 arquivos de código-fonte, catálogos, estilos e testes (<= 600 linhas/arquivo)
│   ├── components/             # 101 componentes (prescription, protocols, documento, sus, editor, hospital, scores, settings, lgpd, ui, layout)
│   ├── data/                   # 61 arquivos (610 fármacos em 16 fatias, 57 patologias A-Z em 21 fatias, 50 pediátricos, 6 urgências, 114 escores em 9 blocos)
│   ├── utils/                  # 31 motores determinísticos (doses, protocolos, regimes sanitários, PDF A4, escores, hospital, XSS/SVG)
│   ├── hooks/                  # 10 hooks de sessão, navegação (Alt+1..8 / Ctrl+K), modelos, hospital, PWA e acessibilidade
│   ├── services/               # Dexie v3 (db.ts), localStorage, LGPD, backup .pcm.json e cloud/ (Firebase 13 lazy)
│   ├── styles/                 # 7 folhas CSS (tokens OKLCH Light/Dark Obsidiana Acetinada, tátil, visual craft e A4)
│   ├── core/                   # Entidades de domínio (MOD-01..03) e repositório local Dexie
│   └── __tests__/              # 35 suítes Vitest (326 testes determinísticos e adversariais)
├── public/                     # Ícones PWA, logos institucionais (logos/), impressos oficiais SUS (formularios-sus/) e catálogo offline
├── scripts/                    # subset-material-symbols.py (WOFF2 offline) e verify-dist-chunks.mjs (validação pós-build)
├── docs/                       # Especificações normativas vivas + archive/ (planos históricos concluídos)
├── .context/                   # Estado autoritativo de engenharia (context.md, spec.md, changelog_archive.md)
├── .github/ & .agents/         # CI (quality.yml), instruções do repositório e subagentes clínicos/UI
├── AGENTS.md / DESIGN.md / SECURITY.md
└── Dockerfile / cloudbuild.yaml / nginx*.conf / firestore.rules / vite.config.ts
```

---

## 5. Início Rápido, Qualidade e Deploy

### Execução Local (Node.js 24+)

```powershell
git clone https://github.com/melkidonadonmed-lgtm/PCM.git
cd PCM
npm ci
npm run dev   # http://localhost:3001 (host 0.0.0.0, 100% local sem chaves externas)
```

Para testar a sincronização opcional em nuvem, configure as variáveis `VITE_FIREBASE_*` conforme [`.env.example`](.env.example).

### Comandos de Qualidade e Build

```powershell
npm run lint          # Type-check estrito (tsc --noEmit v7.0.2)
npm run design:lint   # Validação do contrato DESIGN.md (@google/design.md)
npm run test          # Suíte completa Vitest (35 suítes / 326 testes)
npm run build         # Build de produção Vite 8/Rolldown + Service Worker PWA em dist/
npm run verify:dist   # Validação pós-build obrigatória do grafo de chunks e precache SW
npm run check         # Auditoria Biome (lint + formatação)
npm run lint:md       # Validação de sintaxe Markdown
npm run verify        # Pipeline completo (check -> lint -> test -> build -> verify:dist)
```

### Deploy em Produção

- **Automático (`main`):** push na branch `main` dispara o Cloud Build ([`cloudbuild.yaml`](cloudbuild.yaml)) para o serviço `prescmed` (`southamerica-east1` → `https://precmed.web.app`).
- **Portão no [`Dockerfile`](Dockerfile):** executa `npm run lint && npm run test`, seguido de `npm run build && npm run verify:dist` — qualquer falha aborta a imagem.
- **Disparo manual:** `pwsh -File .\deploy-cloudrun.ps1` (Windows) ou `bash deploy-cloudrun.sh` (Linux/macOS).

---

## 6. Mapa da Documentação (*Single Source of Truth*)

| Documento | Finalidade Única |
| :--- | :--- |
| [`README.md`](README.md) | Visão geral, módulos, atalhos, arquitetura, setup e comandos |
| [`AGENTS.md`](AGENTS.md) | Governança concisa e invariantes clínicos YMYL obrigatórios |
| [`DESIGN.md`](DESIGN.md) | Contrato de Design System v8.0.0 (tokens OKLCH, física óptica, acessibilidade e adendos) |
| [`docs/CLINICAL_AND_RUNTIME_SPEC.md`](docs/CLINICAL_AND_RUNTIME_SPEC.md) | Inventário detalhado de `src/`, rotas `ActiveTab`, chaves `localStorage` e regras de runtime A4 |
| [`docs/REGRAS_DOCUMENTOS_CLINICOS_SUS_CFM_ANVISA.md`](docs/REGRAS_DOCUMENTOS_CLINICOS_SUS_CFM_ANVISA.md) | Referência jurídica/regulatória consolidada (PEC/e-SUS, Portaria 344/98, RDC 471/2021, CFM) |
| [`.context/spec.md`](.context/spec.md) | Contratos I/O de módulos e critérios de aceite (*Definition of Done*) |
| [`.context/context.md`](.context/context.md) | Estado técnico ativo, decisões recentes e backlog de engenharia |
| [`SECURITY.md`](SECURITY.md) | Política de segurança, fronteira LGPD e canal de reporte de vulnerabilidades |

---

## 7. Termo de Responsabilidade Clínica

O **PresCMed (`PCM`)** é uma ferramenta tecnológica de produtividade e apoio à decisão clínica (*CDSS*). Embora doses, escores e leiautes sigam diretrizes médicas consolidadas e normas brasileiras (CFM, ANVISA e Ministério da Saúde), a indicação diagnóstica, a prescrição farmacológica e a conferência final do documento impresso ou exportado são de **responsabilidade técnica, ética e legal exclusiva do médico assistente inscrito no CRM**.
