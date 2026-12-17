# Especificação Clínica, Sanitária e de Runtime — PresCMed (`PCM`)

> Documento de referência detalhada carregado sob demanda (*Progressive Disclosure*) a partir de [`../AGENTS.md`](../AGENTS.md). Para o mapa completo de documentação e blueprints EGM por subsistema, consulte [`./README.md`](./README.md).

---

## 1. Arquitetura de Código & Fronteiras de Subsistema

> **Contagens verificadas:** `src/` = `368` arquivos TS/TSX (`294` produção + `74` suítes Vitest) + `10` CSS + `10` JSON + `1` WOFF2 | `server/` = `28` TS (`21` produção + `7` suítes Vitest) | `shared/` = `1` TS | `scripts/` = `3` utilitários.  
> **Blueprints detalhados de interface, invariantes e side effects:** [`src/README.md`](../src/README.md) · [`server/README.md`](../server/README.md) · [`shared/README.md`](../shared/README.md) · [`scripts/README.md`](../scripts/README.md).

```text
index.html                     # Entry HTML com script inline de tema e fontes
vite.config.ts                 # Plugins React + Tailwind + VitePWA; Rolldown codeSplitting (ai-assistant fora do SW precache) e proxy /api -> :8080
firestore.rules                # Regras Firestore Zero-Plaintext-PHI (profile/doctor, work_contexts, prescription_models, vault_meta, vault_blobs; BFF-only ai_usage/entitlements)
scripts/                       # build-server-catalog-index.mjs (catalog:build), subset-material-symbols.py (icons:subset), verify-dist-chunks.mjs (verify:dist)
shared/contracts/ai.ts         # Contratos TypeScript puros compartilhados entre SPA e BFF (zero runtime deps; schemas Zod isolados em server/)
server/                        # BFF opcional isolado prescmed-api (Node 24 + Hono + @google/genai 3.9.0 + firebase-admin; 28 arquivos em src/ e __tests__/)
src/
  main.tsx / App.tsx           # Bootstrap React 19 (StrictMode + AiAssistantUiProvider) e casca principal (<= 600L)
  types.ts / types/index.ts    # Interfaces de domínio + UIState / ComponentFSMState
  assets/fonts/                # material-symbols-outlined.subset.woff2 (137 glifos offline, 39.952 B)
  config/                      # navigation.ts (SSOT Alt+1..8 + Alt+N), aiBrand.ts (Nüwa), tokens.ts (DESIGN.md v8.0.0)
  contexts/                    # AiAssistantUiContext (isolado de FolhaA4), ClinicalSessionContext (+ bridge helpers), PatientsWorkspaceContext (v3)
  styles/                      # globals, dark-theme, tactile-components, satin-controls, visual-craft, hybrid-glass (<= 220L), satin-surface, a4-and-editor; ai-acrylic.css (<= 220L, lazy isolado)
  core/
    domain/                    # clinicalEntities, patientDomain (PNSP CNS/CPF + peso pediátrico fail-closed), patientAdapters (clone sem atestado + validade 344/471), templateScopeHelpers
    storage/                   # clinicalRepository (LocalDexieClinicalRepository v5), patientEncounterStore (imutabilidade médico-legal + vaultOutbox)
  components/
    Header.tsx                 # Topbar Iced Glass (#prescmed-header.surface-glass-topbar), busca Ctrl+K, Nüwa Alt+N, nuvem, LGPD e tema
    Sidebar.tsx / sidebar/     # Menu lateral deep navy + SidebarKitsAndFooterSection + SidebarCloudAuthCard (mobile)
    MobileBottomNav.tsx        # Barra inferior mobile (5 destinos SSOT + gatilho Mais)
    layout/ / bento/           # AppWorkspaceAndModals, AppGlobalModalsAndOverlays, NuwaOverlayAndToastHost, CommandPaletteModal (+ commandPaletteV3Options), ConsultationReadinessBar
    prescription/              # PrescriptionBuilder + PatientQuickCard, MedicationComposerCard, PrescribedItemsList, PrescriptionModelsModal, PrescriptionPreviewColumn, PrescriptionScopeControls
    protocols/                 # PrescriptionsAndProtocolsView + ProtocolPathologyCard, ProtocolCompactRow, ProtocolCatalogList, ProtocolAlphabetRail, ProtocolFiltersMenu, ProtocolDetailDrawer (Satin opaco), UrgencyProtocolsPanel
    documento/                 # Fonte única A4: FolhaA4, DocumentoClinico, ReceitaViaShell, ReceitaDuasVias, CabecalhoInstitucional, AssinaturaMedico, FormularioOficialSus
    sus/                       # ClinicalDocumentsHub, CertificateAndReferral, ReferralFormSection, ExamRequester, SusDocumentsFiller + 7 subcomponentes (.sus-grid 12 cols)
    editor/                    # DocumentEditorView + 12 subcomponentes Tiptap 3 (1/2 vias, EditorMobileWritingCanvas, SanitizedHtmlView, drawer de modelos)
    scores/                    # ScoreboardModuleView + 8 subcomponentes (114 escores, EPARADA, BIC, Radar SVG, Rastreio INCA/MS, ponte leito)
    hospital/                  # HospitalWardModuleView + 11 subcomponentes/hooks MOD-03 (censo EF/LT, evolução, labs, Conduta x Evolução, #hospital/ia, useSemicolonListDraft)
    patients/                  # Hub v3 Alt+8: PatientsHubView, DailyQueuePanel, PatientDirectoryPanel, PatientTimelinePanel, ClinicSwitchConfirmModal, SidebarDailyQueuePopover
    print/                     # PrintPreview + HistoricalReprintGuardBanner (2ª via vencida/anulada, CRM+UF, HITL duplicidade) + printPreviewTabs
    vault/ / backup/ / lgpd/   # Cofre E2EE (VaultModalsHost, VaultSetupUnlockModal, VaultSyncStatusPill, VaultLgpdSection), BackupModal + BackupEncryptedExportCard (.pcm.enc.json), LgpdConsentBanner/LocalModeNotice/SecurityModal
    settings/ / logo/          # PrescriptionConfigModal (Médico, Locais & Timbre, Folha & Impressão), LogoGeneratorModal + LogoSvgCanvas
    ai/                        # Chunk lazy Nüwa (11 arquivos: ClinicalAiAssistantPanel, A2UI cards, safety banners, sanitary badges, import card, citations, session picker)
    ui/                        # Primitivas compartilhadas: PageHeader, SegmentedControl, ChatComposerBox, ToggleSwitch, ActionButton, SurfaceCard, SoftCard, Badge, IconMedallion, AiToastSlot; Icon.tsx + iconAliases.ts (176 aliases)
  data/
    medications/               # 610 fármacos em 16 slices (barrel medicationDatabase.ts)
    protocols/                 # 57 patologias A–Z em 20 slices + index.ts (14 categorias)
    scores/                    # manifest.json + scoreboardManifest.ts + scoreboardBlockLoader.ts + 9 blocos (01 Emergência & UTI, 02 Cardio & TEP, 03 Neuro & Coluna, 04 Pneumo & VM, 05 Cirurgia & Trauma, 06 Nefro & Meio Interno, 07 Gastro & Hepato, 08 Pediatria & Neo, 09 Hemato & Hemostasia)
    pediatricMeds.ts           # 50 fármacos pediátricos (+ pediatricHospitalAndProtocols.ts com 6 protocolos de urgência)
    susDocumentsCatalog.ts     # 9 guias SUS + formulariosOficiaisSus.ts (APAC 55 campos e LME)
    examCatalog.ts             # 49 exames + 14 pacotes; cidCatalog.ts (+ cidSpecialtyAndAdminItems.ts: 107 CIDs); exemplos.ts; externalUrlsConfig.ts; presetAssets.ts
  hooks/                       # Sessão clínica, pacientes/fila v3 (useAppPatientsWorkspace, usePatientEncounterSession, patientEncounterEventBus), navegação SSOT, Editor A4, MOD-03, WorkContext, modelos, a11y modal, PWA e useClinicalAiAssistant
  services/                    # db.ts (Dexie v5), storageService, configMigrationService, lgpdConsentService, backupService, backupCrypto, api/apiClient.ts, cloud/* (Firebase lazy), vault/* (Cofre E2EE WebCrypto)
  utils/                       # Motores clínicos puros (doseCalculator, isSpecialControlOrAntibiotic, notificacaoDeReceita, protocolPrescriptionBuilder, documentoClinico, folhaA4, renderSheetToPdf, sanitizeHtml, fuzzySearch, prescricaoRapida, prescriptionConfig, prescriptionItemCloner, logoAssetProcessor, susFormSync) + ai/*, clinical/*, editor/*, hospital/*, scores/*
  __tests__/                   # 74 suítes determinísticas Vitest client (contagens vivas em .context/context.md)
```

---

## 2. Estado em Tempo de Execução e Chaves `localStorage`

- **SPA com SSOT de Navegação e Histórico Real (`src/config/navigation.ts` + `useNavigationSync.ts`):** 8 módulos principais (`Alt+1..8`: `prescription`, `presc_comum`, `documents`, `editor`, `pediatric_calc`, `scores`, `hospital`, `patients`) + assistente Nüwa (`Alt+N`), rotas legadas compatíveis (`exams`, `certificate`, `referral`, `sus`, `protocols`, `print_preview`) e sub-rotas em hash (`#documents/{certificate,referral,exams,sus}`, `#presc_comum/{patologias,urgencia}`, `#hospital/{leitos,evolution,labs,conduta,ia}`, `#patients/{queue,directory}`).
  - `'documents'`, `'certificate'`, `'referral'`, `'exams'` e `'sus'` abrem a Central de Documentos (`ClinicalDocumentsHub.tsx`) na aba correspondente; documentos SUS são a 4ª aba (`#documents/sus`).
- **Chaves Oficiais de `localStorage` (`storageService` / `lgpdConsentService`):**
  1. `prescmed_theme`: `'light'` ou `'dark'`.
  2. `prescmed_doctor`: Perfil cadastrado do médico (`DoctorProfile`).
  3. `prescmed_active_context_id`: ID do posto de trabalho ativo em `db.workContexts`.
  4. `prescmed_patient`: Dados do paciente ambulatorial ativo (`Patient`).
  5. `prescmed_prescription`: Lista de medicamentos da receita ativa (`PrescriptionItem[]`).
  6. `prescmed_exams`: Lista de exames solicitados (`ExamItem[]`).
  7. `prescmed_exam_indication`: Indicação clínica da solicitação de exames.
  8. `prescmed_certificate`: Dados do atestado médico ativo.
  9. `prescmed_referral`: Dados do encaminhamento ativo.
  10. `prescmed_sus_draft`: Rascunho ativo das 9 guias oficiais SUS e extras clínicos.
  11. `prescmed_scoreboard_favorites_v1`: Calculadoras favoritas do Scoreboard CDSS.
  12. `prescmed_last_export_timestamp`: Data/hora do último backup `.pcm.json`.
  13. `prescmed_cloud_auth_active`: Flag de sessão ativa para carregamento lazy do Firebase Auth.
  14. `prescmed_cloud_last_uid`: Último UID sincronizado (proteção contra contaminação entre contas).
  15. `prescmed_cloud_pending_deletes`: Fila local de tombstones `_deleted: true` para sync multi-dispositivo.
  16. `prescmed_lgpd_consent`: Preferências de cookies, consentimento IA (Art. 11), Cofre E2EE (`vaultE2eeSync`, `vaultAutoSync`, `keepLocalPhiOnTrustedDevice`), modo computador compartilhado e LGPD (`LgpdConsentPreferences`).
  17. `prescmed_vault_state`: Vínculo local de `vaultOwnerUid` do Cofre E2EE (proteção contra contaminação entre contas).
  18. `prescmed_vault_cursor_<uid>`: Cursor exato `{ seconds, nanoseconds, lastDocId }` do Pull incremental do Cofre E2EE (higienizado ao encerrar plantão/logout).
  19. `sessionStorage["prescmed_active_encounter_id_v3"]`: Ponteiro resiliente ao F5 do encontro aberto em tela.
  - Prefixo de backups: `prescmed_backup_` (`.pcm.enc.json` criptografado v3 e `.pcm.json`). Chaves legadas migradas (`pcm_active_context_id`, `prescmed_hospital_beds_v3`, `prescmed_draft_referral`, `prescmed_draft_certificate`, `prescmed_prescription_models`, `prescmed_show_kits`, `prescmed_logo_left`, `prescmed_logo_right`) permanecem apenas na lista de limpeza LGPD (`prescmed_custom_styles` também é lida/gravada por `backupService.ts` para compatibilidade retroativa de backups).

---

## 3. Regras Clínicas, Sanitárias e de Impressão A4 (Invariantes YMYL)

1. **Fonte Única de Desenho A4 (`FolhaA4.tsx` + `DocumentoClinico.tsx`):**
   - A prévia na tela, a tela de emissão, a impressão (`window.print`) e o PDF (`html2canvas-pro` → `jsPDF` via `exportarFolhaPdf`) saem do **mesmo componente**. Nunca crie um segundo desenho manual em jsPDF.
   - Largura fixa A4 (`794 px` retrato / `1123 px` paisagem) reduzida por `zoom` na tela. Proibido usar variantes responsivas (`sm:`, `md:`) ou `dark:` dentro da folha A4 (`#FFFFFF` com tinta escura sempre).
   - Datas de documento usam `dataLocalISO` (nunca `toISOString()`, que à noite avança para o dia seguinte em UTC).
2. **Três Regimes de Receita em A4 Paisagem (`classificarReceita` em `utils/isSpecialControlOrAntibiotic.ts`):**
   - *Simples:* 1 via na metade esquerda da folha A4 paisagem, linha de corte central (`✂`) e metade direita livre (padrão PEC do SUS).
   - *Antimicrobiano (RDC Anvisa nº 471/2021):* 2 vias lado a lado no modelo limpo da receita simples, validade de 10 dias; farmácia retém a **2ª via** e a 1ª fica com o paciente.
   - *Controle Especial (Portaria SVS/MS nº 344/98):* 2 vias lado a lado; farmácia retém a **1ª via**; quadros de comprador/fornecedor e endereço do paciente.
   - *Notificação de Receita (Listas A1, A2 > 100 mg, A3, B1, B2, C2, C3 e Lista C4 SICLOM):* O app não emite talonário físico; `notificacaoExigida` exibe `AvisoNotificacaoReceita` sempre com `.no-print`. Codeína/tramadol $\le 100\text{ mg}$/unidade e fenobarbital seguem em Controle Especial.
3. **Segredos Clínicos e Posologia Segura:**
   - **Sem Peso, Sem Dose:** Calculadora pediátrica (`PediatricCalculator.tsx` / `doseCalculator.ts`) e protocolos bloqueiam cálculo sem peso cadastrado.
   - **Formatação Numérica:** Vírgula decimal e **sem separador de milhar** em mg (`"7,5 mg"`, `"1000 mg"` — nunca `"1.000 mg"`). Concordância singular/plural (`"1 gota"`, `"X gotas"`).
   - **Sem Horários ou Dados Inventados:** `scheduleTimes` só é preenchido a partir de catálogo/protocolo estruturado; itens livres usam `scheduleInterval: 'Conforme posologia'` e `scheduleTimes: []`. Em documentos SUS (`susDocumentsCatalog.ts`), campos vazios jamais recebem valores clínicos default (`susSemDadosInventados.test.ts`).
   - **Impresso Oficial SUS (9 Guias Vetoriais):** Em produção, todas as 9 guias (APAC, LME, SISREG, GAL/LACEN, SISCAN e TRM-TB) renderizam via folha vetorial `.sus-grid` de 12 colunas (`SusInteractiveVectorSheet.tsx` + `SusVectorSheetBlocks.tsx`) com `TimbreSus` (`LOGO_DO_ESTADO` para categoria `apac`, logo do posto ativo + `LOGO_DO_SUS` para rede pública). `formulariosOficiaisSus.ts` e `FormularioOficialSus.tsx` permanecem como referência regulatória (`medicamentosDaLme` e matriz de testes dos 55 campos oficiais APAC/LME).
   - **Sigilo CID-10 (Res. CFM 1.658/2002, 1.819/2007 e 2.381/2024):** CID-10 só é impresso com `authorizedByPatient = true`.

---

## 4. Contrato Operacional da Nüwa (Gemini 4 Stateless) & Processo de Deploy/Validação

### 4.1. Invariantes da Gemini 4 Interactions API em Modo Stateless (`server/src/services/geminiChatService.ts`)

- **Retenção Zero (`store: false`):** Nenhuma interação clínica é persistida nos servidores do Google (`store: false`, sem `previous_interaction_id`).
- **Preservação Integral de Assinaturas (`Interactions.Step[]`):** Em loops multi-step (até 3 voltas com `lookup_*`, auto-reparo Zod de 1 tentativa ou síntese fundamentada em `Web ON`), o servidor reconstrói todos os steps emitidos pelo modelo em ordem crescente de `ev.index` — preservando obrigatoriamente `ThoughtStep` (`signature` + `summary`), `GoogleSearchCallStep` (`signature`), `GoogleSearchResultStep` (`signature`), `ModelOutputStep` e `FunctionCallStep` (com `arguments_delta` parseado) — e os reenvia integralmente seguidos de `FunctionResultStep` 1-para-1.
- **Busca Científica Combinada (`Web ON` + A2UI):** Quando `enableGrounding: true` e o modelo emite um cartão A2UI sem texto/citações ainda no turno intermediário, o servidor executa um turno final exclusivo de síntese (`tools: [{ type: "google_search" }]`) para emitir o resumo clínico e as citações clicáveis filtradas pela allowlist determinística Tier 1/2 (`evidenceAllowlist.ts`, incluindo MS/CONITEC/ANVISA, OMS, CDC, NICE, sociedades brasileiras/internacionais, `sccm.org`, `esicm.org`, `ilas.org.br`, PubMed, Cochrane, NEJM, Lancet, JAMA, BMJ, SciELO).
- **Observabilidade Zero-PHI:** Erros upstream do Gemini registram apenas metadados técnicos e tokens sanitizados de uma allowlist fechada (`upstreamReason`), sem jamais logar texto do paciente ou do médico.

### 4.2. Processo Padrão de Desenvolvimento, CI/CD e Validação em Produção

1. **Verificação Local Obrigatória antes de Commit:**
   - `npx biome check --config-path=biome.jsonc --diagnostic-level=error .` e `npx biome lint shared/ server/src/`
   - `npm run lint` (TS 7.0.2 client) e `npm --prefix server run lint` (TS ~5.8.2 server)
   - `npm run design:lint`
   - `npm test` (client) e `npm --prefix server test` (server)
   - `npm run build && npm run verify:dist` (bloqueia vazamento de `ai-assistant`, `vendor-firebase` e `vendor-canvg` no boot/SW)
2. **Integração Contínua & Deploy Automático (`origin/main`):**
   - **GitHub Actions (`.github/workflows/quality.yml`):** executa `Quality` (Biome, typechecks, design:lint, testes client/server, build e `verify:dist`) + `Security SAST & Secret Scan` (Gitleaks + CodeQL).
   - **Cloud Build Trigger `gcpmain` (`cloudbuild.yaml`):** constrói `Dockerfile` (Node 24 -> Nginx Alpine) e publica o serviço **`prescmed`** em `southamerica-east1` (exposto em `https://precmed.web.app` via Firebase Hosting rewrite).
   - **Cloud Build Trigger `gcpmain-api` (`cloudbuild-api.yaml`):** dispara em alterações de `server/**`, `shared/**`, `cloudbuild-api.yaml` e `tsconfig.server.json`, executando deploy canary `--no-traffic`, smoke-test `/health` e promoção automática do serviço **`prescmed-api`** preservando `_FOUNDER_UIDS`.
3. **Validação Pós-Deploy em Produção:**
   - Confirmar revisões `READY` no Cloud Run (`prescmed` e `prescmed-api`) e `0` erros upstream nos logs de `prescmed-api`.
   - Confirmar autenticação same-origin (`https://precmed.web.app/__/auth/handler` cadastrado nas URIs de redirecionamento do cliente OAuth Web), persistência pós-F5 (`Reconectando...` → conectado) e bateria clínica de fumaça na Nüwa + `#hospital/ia` + `Editor A4`.
