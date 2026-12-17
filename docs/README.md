# `docs/` — Mapa Mestre de Documentação (`PCM` / PresCMed)

> **Princípio de Manutenção & Expansão (Single Source of Truth — SSOT):** cada assunto tem **um único documento canônico**. Nunca copie métricas vivas, listas de pendências ou regras visuais entre arquivos — sempre aponte para o documento dono daquele contrato.

## 1. Mapa de Navegação Rápida (Documentos Vivos)

| Camada | Arquivo | Papel / Fonte de Verdade (SSOT) | Quando Atualizar |
| :--- | :--- | :--- | :--- |
| **Entrada do Produto** | [`../README.md`](../README.md) | Visão geral do PresCMed, arquitetura, atalhos, setup local, testes e deploy | Mudança de módulos macro, stack, scripts ou URLs de produção |
| **Governança & YMYL** | [`../AGENTS.md`](../AGENTS.md) | Comandos executáveis, invariantes clínicas (YMYL), regras de IA/CI e contrato visual resumido | Mudança de invariantes, limites de arquivo ou pipeline de qualidade |
| **Design System** | [`../DESIGN.md`](../DESIGN.md) | Contrato visual `v8.0.0` OKLCH, superfícies Satin/Iced Glass/Acrylic, tipografia e acessibilidade (`npm run design:lint`) | Alteração de tokens, temas Claro/Escuro ou superfícies |
| **Segurança & LGPD** | [`../SECURITY.md`](../SECURITY.md) | Versões suportadas, fronteiras Zero-PHI, Cofre E2EE v3, BFF stateless e reporte de vulnerabilidades | Mudança no modelo de ameaças, criptografia ou `firestore.rules` |
| **Instruções Copilot** | [`../.github/copilot-instructions.md`](../.github/copilot-instructions.md) | Resumo operacional sincronizado com `AGENTS.md` para agentes GitHub/IDE | Alteração de comandos, rotas `Alt+1..8`, Dexie ou deploy |
| **Estado Vivo (Tríade)** | [`../.context/context.md`](../.context/context.md) | Contagens vivas de testes, changelog recente e arquitetura ativa | Ao concluir cada marco/entrega relevante |
| **Contrato Ativo (Tríade)** | [`../.context/spec.md`](../.context/spec.md) | Scope Lock, tabela de contratos I/O e Definition of Done | Ao adicionar ou alterar contratos de módulo |
| **Especificação Clínica** | [`./CLINICAL_AND_RUNTIME_SPEC.md`](./CLINICAL_AND_RUNTIME_SPEC.md) | Especificação detalhada `pt-BR`: chaves `localStorage`, regras sanitárias/A4, contrato stateless Gemini 4 e validação pós-deploy | Ao mudar chaves de storage, regras A4/SUS/CFM ou contrato SSE |
| **Marco Regulatório** | [`./REGRAS_DOCUMENTOS_CLINICOS_SUS_CFM_ANVISA.md`](./REGRAS_DOCUMENTOS_CLINICOS_SUS_CFM_ANVISA.md) | Consolidação normativa federal (PEC/SUS, Portaria 344/98, RDC 471/2021, CFM 2.381/2024, GLP-1, SNCR) | Publicação de nova resolução CFM/ANVISA/MS |
| **Backlog & Pendências** | [`./PENDENCIAS_PACIF.md`](./PENDENCIAS_PACIF.md) | **Única lista viva de pendências abertas** no formato PACIF (`PEND-01..07`) | Ao abrir, repriorizar ou encerrar pendências técnicas/operacionais |

## 2. Blueprints de Código (EGM Hay — Fronteiras de Subsistema)

Use estes blueprints ao dar manutenção ou expandir um subsistema sem precisar varrer toda a árvore de código:

- [`../src/README.md`](../src/README.md) — SPA offline-first React/TS (`368` TS/TSX, Dexie `v5`, Cofre E2EE, `FolhaA4`, módulos `Alt+1..8` e Nüwa `Alt+N`).
- [`../server/README.md`](../server/README.md) — BFF isolado `prescmed-api` (`28` TS/TSX, endpoints Hono, Auth/App Check, cotas atômicas, Gemini 4 `store: false`, multimodal e allowlist Tier 1/2).
- [`../shared/README.md`](../shared/README.md) — Contratos TypeScript puros compartilhados (`shared/contracts/ai.ts`, zero runtime deps).
- [`../scripts/README.md`](../scripts/README.md) — Portões e geradores determinísticos (`catalog:build`, `icons:subset`, `verify:dist`).

## 3. Histórico & Arquivos Congelados (Somente Leitura)

Documentos históricos não devem ser atualizados nem usados como fonte de verdade sobre o estado atual do código — servem apenas como trilha de auditoria e contexto de decisões passadas:

- **Planos e Decisões Executados (`./archive/`):**
  - [`./archive/BACKLOG_PRODUTO_V3_MULTI_CLINICA_E_HISTORICO.md`](./archive/BACKLOG_PRODUTO_V3_MULTI_CLINICA_E_HISTORICO.md) — Decisões fechadas v2 → v3 (Opção A implementada e verificada; pendências abertas migradas para [`PENDENCIAS_PACIF.md`](./PENDENCIAS_PACIF.md)).
  - [`./archive/PLAN_V2_BACKEND_AI_A2UI.md`](./archive/PLAN_V2_BACKEND_AI_A2UI.md) — Arquitetura histórica da Fase 1 do BFF `prescmed-api` e A2UI (Etapas 0–5 concluídas).
  - [`./archive/PLAN_V2_NAVIGATION_AND_NUWA_ACRYLIC.md`](./archive/PLAN_V2_NAVIGATION_AND_NUWA_ACRYLIC.md) — Plano executado de navegação SSOT, ergonomia mobile e painel Nüwa (Fases 1–4 concluídas).
- **Planos & Specs Superpowers (`./superpowers/`):**
  - `./superpowers/specs/` — Pesquisas e designs históricos datados (`2026-12-04` protocolos, `2026-12-14` Nüwa total coverage, `2026-12-16` Hybrid Depth).
  - `./superpowers/plans/` — Planos de execução datados (`2026-12-04` a `2026-12-16`).
- **Logs Arquivados (`../.context/`):**
  - [`../.context/changelog_archive.md`](../.context/changelog_archive.md) — Entregas `TASK-01..19` (`2026-11-09` a `2026-11-17`).
  - `../.context/visual-audits/round-1..6.md` — Relatórios históricos de auditoria visual por rodada.

## 4. Como Expandir a Documentação Sem Criar Drift

1. **Nova feature ou módulo:** atualize o blueprint do subsistema afetado (`src/README.md`, `server/README.md`, `shared/README.md` ou `scripts/README.md`), registre o marco em [`.context/context.md`](../.context/context.md) e, se houver nova regra clínica/storage, atualize [`CLINICAL_AND_RUNTIME_SPEC.md`](./CLINICAL_AND_RUNTIME_SPEC.md).
2. **Nova pendência ou dívida técnica:** registre exclusivamente em [`PENDENCIAS_PACIF.md`](./PENDENCIAS_PACIF.md) (não duplique tabelas em `README.md` ou `context.md`).
3. **Plano/spec de projeto grande:** crie em `docs/superpowers/{specs,plans}/YYYY-MM-DD-<topico>.md`; ao concluir, mantenha-o congelado lá (ou mova planos soltos para `docs/archive/`) e atualize apenas os documentos vivos da Seção 1.
4. **Validação obrigatória:** execute `npm run lint:md` e `npm run design:lint` antes de fechar o PR.
