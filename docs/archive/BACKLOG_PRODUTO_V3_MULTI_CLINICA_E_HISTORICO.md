# Decisões Atuais, Processo & Backlog de Pendências (`v2.0.0 → v3`)

> **Status:** `ARQUIVADO — v3 OPÇÃO A IMPLEMENTADA E VERIFICADA` | **Plano Executado:** [`../superpowers/plans/2026-12-15-v3-opcao-a-local-first-vault-e2ee.md`](../superpowers/plans/2026-12-15-v3-opcao-a-local-first-vault-e2ee.md) | **Pendências Abertas (SSOT):** [`../PENDENCIAS_PACIF.md`](../PENDENCIAS_PACIF.md) | **Atualizado em:** 2026-12-15
>
> Este documento consolida: (1) as **decisões arquiteturais fechadas na v2.0.0**, (2) as **dores estruturais identificadas** que motivam a v3, (3) o **backlog de produto v3** (Multi-Clínica, Pacientes do Dia, Histórico Longitudinal e estudo Backend Opção A vs Opção B) e (4) o **registro de pendências técnicas, operacionais e de segurança**.

---

## 0. Decisões Arquiteturais Consolidadas na v2.0.0 (Base Fechada)

Todas as decisões abaixo estão implementadas, testadas (`428/428` client + `45/45` server + `verify:dist` OK), publicadas em produção (`prescmed` + `prescmed-api`) e validadas ao vivo em `https://precmed.web.app` (**9/9 PASS**, `0` erros de console, `0` erros `400` no Cloud Run):

1. **Separação SPA Offline-First (`src/`) vs BFF IA Stateless (`server/`):**
   - `src/` opera 100% offline sem login (receitas, protocolos, pediatria, documentos, SUS, Editor A4, 114 escores CDSS e módulo hospitalar `MOD-03`).
   - `server/` (`prescmed-api` em Cloud Run `southamerica-east1`) isola `@google/genai@3.9.0`, `firebase-admin`, `Hono`, cotas atômicas (`Reserve/Commit/Refund`) e streaming SSE — nunca importados em `src/`.
   - O chat da Nüwa é online-only por decisão explícita de produto (com fallback transparente `Modo Offline / Local` em `#hospital/ia`).
2. **Contrato Gemini 4 Stateless (`store: false`):**
   - Todas as chamadas usam `store: false` (retenção zero na Google API).
   - Em loops multi-step (`lookup_*`, auto-reparo Zod e síntese fundamentada `Web ON` + A2UI), `geminiChatService.ts` reconstrói e reenvia integralmente `Interactions.Step[]` em ordem exata de `ev.index` — preservando `ThoughtStep` (`thought_signature` + `thought_summary`) e `GoogleSearchCallStep`/`GoogleSearchResultStep` (`signature`), seguidos por `FunctionResultStep` 1-para-1.
   - Evidências web são filtradas pela allowlist determinística Tier 1/2 (`evidenceAllowlist.ts`, incluindo MS/CONITEC/ANVISA, OMS, CDC, NICE, sociedades médicas, `sccm.org`, `esicm.org`, `ilas.org.br`, PubMed, Cochrane, NEJM, Lancet, JAMA, BMJ, SciELO).
3. **Autenticação Google Same-Origin & Governança LGPD Zero-PHI:**
   - Firebase Auth opera em same-origin (`precmed.web.app/__/auth/handler` protegido no Workbox `navigateFallbackDenylist` via `/^\/__\//`), com pré-carregamento lazy (`preloadAuth`), espera determinística (`getRedirectResult` + `authStateReady`) e estado `"Reconectando..."` (`isRestoringSession`) pós-F5.
   - Firestore sincroniza exclusivamente perfil médico, postos/timbrados e modelos (`prescmed_cloud_last_uid` impede contaminação entre contas). Dados de pacientes, leitos e sessões `aiSessions` permanecem estritamente locais (Zero-PHI na nuvem).
4. **Travas Clínicas YMYL & Editor A4 Estável:**
   - `"Sem peso, sem dose"` determinístico em pediatria e cards A2UI; formatação em mg com vírgula decimal e zero separador de milhar (`"1000 mg"`); 3 regimes sanitários separados com selo `Receita Simples • 1 via` e aviso `.no-print` de Notificação Portaria 344/98 direto no card (`AiSanitaryRegimeBadges.tsx`); sigilo CID-10 por padrão (`Sigilo CFM 2.381/2024 (Sem CID)`); `susSemDadosInventados`; e Editor A4 protegido contra corrida de ciclo de vida Tiptap 3 + React 19 (`immediatelyRender: false` + `isEditorReady`).
5. **CI/CD Dual Automatizado na `main`:**
   - Push na `main` executa GitHub Actions (`Quality` + `Security SAST & Secret Scan`) e dispara em paralelo dois triggers no Cloud Build: **`gcpmain`** (`cloudbuild.yaml` → `prescmed`) e **`gcpmain-api`** (`cloudbuild-api.yaml` → `prescmed-api`, preservando `_FOUNDER_UIDS`).

---

## 1. Dores Estruturais Identificadas na v2.0.0 (Motivação da Fase v3)

O PresCMed v2.0.0 nasceu modular/offline-first para atendimento pontual:

1. **Slot único de paciente ambulatorial:** `localStorage["prescmed_patient"]` guarda apenas 1 paciente por vez; clicar em **Nova Consulta** (`startNewConsultation()`) apaga a consulta anterior sem arquivar histórico.
2. **Clínicas (`WorkContext`) apenas como timbrado:** `WorkContext` armazena nome/endereço/CNES/logo/estilo de folha, mas templates/modelos são achatados em `contextId: "global"` e não existe isolamento de fila de pacientes ou histórico por clínica/local de trabalho.
3. **Modelos incompatíveis entre ambulatorial e hospitalar:** `Patient` (`src/types.ts`) e `HospitalBedPatientRecord` (`src/core/domain/clinicalEntities.ts`) não compartilham `patientId` nem esquema canônico (`allergies: string[]` vs `allergiesText: string`, peso em níveis distintos).
4. **Fronteira Zero-PHI atual no Firestore:** `firestore.rules` bloqueia todas as coleções de paciente/encontro/leito, e `prescmed-api` é exclusivamente um BFF stateless de IA/cotas (`store: false`).

---

## 2. Capacidades Planejadas para a Fase v3 (Produto)

### 2.1 Gestão Multi-Clínica / Múltiplos Locais de Trabalho

- Evoluir `WorkContext` para um **Local de Atendimento / Clínica (`clinicId`)** de primeira classe (ex.: Consultório Particular, UBS Centro, UPA Plantão, Enfermaria Hospitalar).
- Permitir ao médico alternar rapidamente de clínica com escopo isolado de:
  - Cabeçalho, timbrado, CNES, logotipos e assinaturas por unidade;
  - Modelos de receita/documentos (globais do médico **ou** exclusivos daquela clínica);
  - Fila de **Pacientes do Dia** e histórico de atendimentos filtrados pela clínica ativa.

### 2.2 Pacientes do Dia & Histórico Longitudinal de Consultas

- **Pacientes do Dia (Fila / Agenda do Turno):** lista leve de pacientes atendidos ou agendados no dia por clínica (status: *aguardando*, *em atendimento*, *finalizado*), permitindo alternar entre pacientes sem perder rascunhos.
- **Cadastro Canônico Unificado (`PatientEntity`):** unificar gradualmente os dados comuns do paciente ambulatorial (`Patient`) e hospitalar (`HospitalBedPatientRecord`) sob um `patientId` estável.
- **Histórico Longitudinal de Consultas (`ClinicalEncounterEntity`):** efetivar as entidades já tipadas em `src/core/domain/clinicalEntities.ts` (`ClinicalEncounterEntity`, `EvolutionSoapEntity`, `HospitalAdmissionEntity`) para arquivar receitas, exames, atestados, encaminhamentos, guias SUS e evoluções por paciente e data, com busca rápida e reemissão segura.

---

## 3. Estudo Arquitetural do Backend v3 (Duas Opções a Decidir)

Antes de implementar a v3, decidir entre duas arquiteturas de backend:

| Critério | Opção A — Local-First + Vault E2EE (Evolução da v2) | Opção B — Backend Clínico SaaS Multi-Tenant |
| :--- | :--- | :--- |
| **Persistência principal** | Dexie `v5` (`patients`, `encounters`, `dailyQueue`, `workContexts`) + sync opcional criptografado ponta-a-ponta (E2EE) em Firestore/Storage | API de domínio clínico dedicada (Cloud Run + PostgreSQL/Cloud SQL ou Firestore com KMS) + cache offline local |
| **Separação do backend** | `prescmed-api` continua enxuto apenas como AI Gateway + cotas/entitlements | Separação limpa entre **Clinical API** (prontuário, multi-clínica, RBAC, auditoria LGPD/CFM) e **AI Gateway** (`prescmed-api`) |
| **Multi-dispositivo / Equipe** | Excelente para médico individual (PC + tablet + celular) com privacidade máxima; limitado para secretária/equipe compartilhando a mesma clínica | Pronto para produto comercial SaaS com secretária/recepção, múltiplos médicos na mesma clínica, backup legal e trilha de auditoria CFM/LGPD |
| **Custo & Complexidade** | Baixo custo de infra e menor risco regulatório inicial | Maior complexidade operacional (migrations, RBAC, LGPD DPO/audit log, retenção 20 anos CFM) |

---

## 4. Registro de Pendências Técnicas, Operacionais e de Segurança

| Prioridade | Categoria | Pendência | Ação Recomendada / Critério de Conclusão |
| :---: | :--- | :--- | :--- |
| **P1** | **Produto / Arquitetura** | ✅ **Concluído e Endurecido na v3 Opção A:** Multi-Clínica + Pacientes do Dia + Histórico Longitudinal + Cofre E2EE Zero-Knowledge (auto-sync ON/OFF + indicador giratório + rotação de senha) + Divisão LGPD + Backup v3 (`.pcm.enc.json`) | Plano executado e endurecido em [`../superpowers/plans/2026-12-15-v3-opcao-a-local-first-vault-e2ee.md`](../superpowers/plans/2026-12-15-v3-opcao-a-local-first-vault-e2ee.md) com `66/66` suítes client (`490/490`) + `7/7` server (`45/45`) + `verify:dist` OK |
| **P1** | **Segurança / BFF** | Ativar **Firebase App Check Enforcement** em produção (`APP_CHECK_ENFORCE` atualmente `'false'` em `prescmed-api`) | Cadastrar chave de site reCAPTCHA v3 em `_VITE_FIREBASE_APP_CHECK_SITE_KEY` no trigger `gcpmain`, validar emissão de `X-Firebase-AppCheck` em produção e virar `APP_CHECK_ENFORCE=true` no `gcpmain-api` |
| **P2** | **Segurança / Deps** | Alerta Dependabot de severidade baixa (`dependabot/1`) reportado pelo GitHub na branch `main` | Inspecionar `https://github.com/melkidonadonmed-lgtm/PCM/security/dependabot/1`, atualizar a dependência afetada via lockfile e reexecutar `npm run verify` |
| **P2** | **QA / E2E Multimodal** | Validar ao vivo em produção os fluxos binários da Nüwa (**upload PDF/DOCX/imagem** via `/api/v1/ai/import-document` e **ditado de áudio** via `/api/v1/ai/transcribe`) | Executar bateria E2E autenticada com PDF real de exame/receita (validando `verifiedExcerpts` + checkbox decimal HITL) e clipe de áudio curto `pt-BR` (`gemini-3.5-transcribe`) |
| **P2** | **UX Clínica (Pediatria)** | Atalho explícito de peso no card A2UI pediátrico travado | Quando o médico informar o peso no chat sem tê-lo preenchido no prontuário, avaliar botão explícito de confirmação humana (`"Confirmar peso no prontuário: XX kg"`) que preencha `patient.weightKg` sob ação do médico, mantendo a trava `"Sem peso, sem dose"` 100% determinística |
| **P3** | **PWA / Performance** | Orçamento de precache do Service Worker (`~5.38 MiB` com 63 entradas após expansão para 57 protocolos A–Z) | Avaliar carregamento sob demanda de `protocols-catalog` ou compressão de catálogos se novos protocolos expandirem o precache além de `6 MiB`, preservando `vendor-firebase`, `vendor-canvg` e `ai-assistant` sempre fora do `dist/sw.js` |
| **P3** | **Qualidade / Docs** | `npm run lint:md` reporta avisos `MD022`/`MD032` em arquivos legados de `.agents/` e `docs/superpowers/` | Configurar `.markdownlint-cli2.jsonc` para escopo das documentações canônicas (ou limpar os arquivos legados) caso queira incluir `lint:md` como portão estrito no CI |

---

## 5. Próximo Passo Recomendado

Com a **Fase v3 (Opção A)** concluída, auditada e endurecida (Ondas A/B/C), priorizar o fechamento operacional em produção (**Firebase App Check Enforcement** + **Dependabot #1** + validação E2E ao vivo de upload multimodal/áudio e regras Firestore do Cofre E2EE) antes de eventual expansão futura para **Opção B** (equipes multi-médico com recepção/RBAC).
