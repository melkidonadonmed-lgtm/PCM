# Especificação Clínica, Sanitária e de Runtime — PresCMed (`PCM`)

> Documento de referência detalhada carregado sob demanda (*Progressive Disclosure*) a partir de [`../AGENTS.md`](../AGENTS.md) e [`../README.md`](../README.md).

---

## 1. Árvore Completa de Código (`src/` — 264 Arquivos)

```text
index.html                     # Entry HTML com script inline anti-FOUC de tema e fontes
vite.config.ts                 # Plugins React + Tailwind + VitePWA 2.0; Rolldown codeSplitting e alias '@' -> raiz
vitest.config.ts               # Configuração Vitest 5.1 (environment node, fsModuleCache: true)
scripts/
  subset-material-symbols.py   # Gerador determinístico do subset offline WOFF2 de Material Symbols
  verify-dist-chunks.mjs       # Validador pós-build obrigatório (npm run verify:dist) do grafo de chunks e SW
src/
  vite-env.d.ts                # Declarações de ambiente Vite/PWA (ambient types)
  main.tsx                     # Bootstrap React 19.3 (StrictMode)
  App.tsx                      # Estado global da aplicação, activeTab e solicitação incremental da paleta
  types.ts                     # Interfaces de domínio (DoctorProfile, Patient, PrescriptionItem, ActiveTab, etc.)
  types/
    index.ts                   # Contratos de estado finito (UIState) e reexportações de tipos
  assets/
    fonts/
      material-symbols-outlined.subset.woff2 # Subset determinístico offline dos glifos canônicos (39,5 KB)
  config/
    tokens.ts                  # Registro canônico de tokens semânticos, propósito e densidade (DESIGN.md v8.0.0)
  styles/                      # 7 folhas CSS modulares (<= 600 linhas cada)
    globals.css                # Tokens semânticos CSS (:root), escala tipográfica clamp(), .clinical-unit e .touch-target
    dark-theme.css             # Tokens Obsidiana Acetinada Dark Mode AAA (0.132 < 0.155 < 0.188 < 0.222)
    tactile-components.css     # Primitivas táteis (.card-surface, .btn-tactile-*, .chip-neutral, .nav-segmented-*)
    satin-surface.css          # Micro-textura acetinada (feTurbulence) isolada fora da Folha A4
    satin-controls.css         # Controles acetinados, inputs rebaixados SC 1.4.11 e .pcm-select (base-select)
    visual-craft.css           # Refinamentos ópticos, --in-oklab, .icon-medallion, .protocol-card-cv e view transitions
    a4-and-editor.css          # Estilos isolados da folha A4 (#FFFFFF) e @font-face offline de Material Symbols
  core/
    domain/
      clinicalEntities.ts      # Registro de macro-módulos (MOD-01..03) e contratos SOAP/PEP e Hospitalar
    storage/
      clinicalRepository.ts    # Repositório desacoplado (IClinicalRepository / LocalDexieClinicalRepository)
  index.css                    # Tailwind v4, @theme e orquestração das folhas em src/styles/
  components/                  # 101 componentes (30 raiz + 13 subpastas por domínio)
    Header.tsx                 # Barra superior 100% matte, navegação Alt+1..8, Ctrl+K, Nuvem e Escudo LGPD
    Sidebar.tsx                # Menu lateral grafite acetinado (.panel-navy), posto SUS, módulos e rodapé LGPD/Backup
    SidebarKitsAndFooterSection.tsx # Entrada unificada de protocolos e rodapé de utilidades da sidebar
    MobileBottomNav.tsx        # Barra inferior mobile com 5 destinos principais
    BrandMark.tsx              # Marca visual SVG do PresCMed
    Icon.tsx                   # Componente canônico anti-mutação baseado no Google Material Symbols offline
    iconAliases.ts             # Mapa determinístico de aliases clínicos em pt-BR para glifos Material Symbols
    ui/                        # 5 primitivas atômicas
      SurfaceCard.tsx          # Primitiva de superfície com estados FSM (idle, loading, success, empty, error)
      SoftCard.tsx             # Cartão tátil leve com variantes flat, raised e inset
      ActionButton.tsx         # Botão semântico reutilizável com variantes e estado de loading
      Badge.tsx                # Pílula de status em 6 tons OKLCH com indicador semântico
      IconMedallion.tsx        # Medalhão 32x32px em 6 tons semânticos com <Icon size={18} />
    layout/
      AppGlobalModalsAndOverlays.tsx # Modais globais (Paciente, Configuração, Backup, LGPD, Confirmação) e Ctrl+K
      AppWorkspaceAndModals.tsx # Casca principal (#conteudo-principal), carregamento lazy e transições de aba
      CommandPaletteModal.tsx  # Paleta global (Ctrl+K) para 610 fármacos, 57 protocolos, leitos, SUS e 114 escores
    bento/
      ConsultationReadinessBar.tsx # Barra de prontidão clínica (Emitente, Paciente/Peso e Conduta)
    PrescriptionBuilder.tsx    # Construtor de receitas (orquestrador: paciente, lista, regimes e gaveta pediátrica)
    prescription/              # 6 subcomponentes do construtor de receitas
      PatientQuickCard.tsx     # Identificação rápida do paciente e atalhos de documentos
      MedicationComposerCard.tsx # Busca/composição rápida de medicamento, dose, vias e aviso de talonário
      PrescribedItemsList.tsx  # Lista reordenável por regime sanitário, escalação sanitária e modelos
      PrescriptionModelsModal.tsx # Biblioteca e criação de modelos reutilizáveis de prescrição
      PrescriptionPreviewColumn.tsx # Coluna direita: alternância de regime, FolhaA4 e barra de ações
      prescriptionComposerHelpers.ts # Helpers puros de composição posológica e formatação
    AcoesDaReceita.tsx         # Barra única de ações da receita (Imprimir/PDF, Editor, WhatsApp, Copiar)
    PediatricCalculator.tsx    # Calculadora pediátrica por peso (50 fármacos, mg/kg -> mL/gotas)
    ExamRequester.tsx          # Solicitação de exames laboratoriais e de imagem (14 rotinas clínicas)
    CertificateAndReferral.tsx # Atestados médicos (sigilo CID-10 CFM) e encaminhamentos
    ReferralFormSection.tsx    # Seção modular do formulário de encaminhamento clínico
    ClinicalDocumentsHub.tsx   # Central de Documentos: Atestado, Encaminhamento, Exames e Guias SUS
    SusDocumentsFiller.tsx     # Catálogo e preenchimento dos 9 documentos SUS (orquestrador)
    sus/                       # 7 módulos dos formulários regulatórios do SUS
      SusCatalogListView.tsx   # Grade filtrável dos 9 formulários SUS (APAC, LME, SISREG, GAL/LACEN, SISCAN, TRM-TB)
      SusCommonIdentityFields.tsx # Campos comuns (unidade/CNES, paciente/CNS, CID-10 e justificativa)
      SusRegulatorySpecificFields.tsx # Campos específicos de LME e APAC (oncologia/nefrologia/procedimentos)
      SusLmeMedicationFieldsSection.tsx # Medicamentos e quantidades mensais (1º–6º mês) da LME
      SusInteractiveVectorSheet.tsx # Grade vetorial interativa de 12 colunas (.sus-grid)
      SusSheetPreviewAndActionsColumn.tsx # Prévia A4 SUS e ações de impressão/PDF
      SusVectorSheetBlocks.tsx # Blocos vetoriais componíveis da grade oficial SUS
    AvisoNotificacaoReceita.tsx # Aviso `.no-print` para Notificação de Receita (A1..C3) e Lista C4 (SICLOM)
    PrescriptionsAndProtocolsView.tsx # Módulo unificado Prescrições e Protocolos (57 patologias A–Z + Urgência)
    protocols/                 # 4 componentes do módulo unificado de protocolos
      ProtocolPathologyCard.tsx # Card com checklist colapsável (> 3 itens), dose pediátrica ao vivo e selo sanitário
      ProtocolCompactRow.tsx   # Visualização em lista compacta A–Z (densidade Cards vs. Lista)
      ProtocolDetailDrawer.tsx # Slide-over Drawer matte (z-1100) com 6 tópicos sanfona recolhidos por padrão
      UrgencyProtocolsPanel.tsx # Aba Urgência & Volêmia (6 protocolos por peso, com Dengue A Adulto e Pediatria)
    DocumentEditorView.tsx     # Editor visual avançado para laudos e documentos livres (Tiptap 3)
    editor/                    # 11 módulos do Editor A4 Rico
      editorConfigAndFormatters.ts # Constantes tipográficas, temas de documento e geradores HTML (1 e 2 vias)
      editorDocumentPayloads.ts # Payloads e serialização de rascunhos/modelos
      EditorTopActionsBar.tsx  # Barra superior (1/2 vias, modelos, impressão, PDF e salvar)
      EditorSheetConfigBar.tsx # Ajustes pontuais da folha no Editor A4 (overrides locais sem mutar WorkContext)
      EditorTextFormattingToolbar.tsx # Formatação rich-text Tiptap (fontes, alinhamento, listas, tabelas, imagem)
      EditorSheetViewport.tsx  # Palco de visualização com zoom e área imprimível A4
      EditorSingleViaCanvas.tsx # Folha A4 (1 via) com cabeçalho editável, ProseMirror e assinatura
      EditorTwoViasCanvas.tsx  # Folha A4 paisagem (2 vias) sobre a casca canônica ReceitaViaShell
      EditorModelsAndStylesDrawer.tsx # Gaveta lateral de modelos salvos e estilos rápidos
      EditorStylesTabAndSaveModals.tsx # Aba de estilos rápidos e modal de salvamento
      EditorDocumentHeaderBlock.tsx # Bloco de cabeçalho institucional editável no canvas do Editor A4
    settings/                  # 4 módulos da configuração unificada de receitas e locais
      PrescriptionConfigModal.tsx # Modal unificado de 3 abas (Médico, Locais & Timbre, Folha & Impressão)
      DoctorIdentityTab.tsx    # Identidade pessoal/profissional do médico emitente
      WorkContextsTab.tsx      # CRUD de locais de atuação, timbres (principal/secundário) e CNES
      SheetAppearanceTab.tsx   # Layout Receita Simples, 4 fontes canônicas, pré-timbrado, marca d'água e prévia A4
    hospital/                  # 10 módulos do Módulo Hospitalar (MOD-03, Alt+7)
      HospitalWardModuleView.tsx # Bancada principal, Mapa de Leitos e seletor rápido de round
      HospitalWardCensusGrid.tsx # Censo da enfermaria, filtro por setor e ações rápidas
      HospitalQuickAdmissionModal.tsx # Nova Admissão Rápida (manual essencial ou prontuário colado)
      HospitalEvolutionFormPanel.tsx # Formulário padronizado de evolução/admissão e exportação A4
      HospitalAdmissionIdentitySection.tsx # Identificação e dados de admissão do paciente internado
      HospitalPhysicalExamAndConductSection.tsx # Exame físico estruturado e plano terapêutico do leito
      HospitalLabsAndAnalyticsPanel.tsx # Monitoramento longitudinal de exames, escores CDSS e analytics
      HospitalAnalyticsDashboardSection.tsx # Painel analítico Conduta × Evolução em 6 eixos terapêuticos
      HospitalBedChatAndSciencePanel.tsx # Assistente contextual do leito e apoio de protocolos
      HospitalMultimodalImportModal.tsx # Ingestão multimodal determinística (PDF, DOC, imagem, voz, texto) sem alucinação
    scores/                    # 9 módulos do Scoreboard CDSS (MOD-02, Alt+8)
      ScoreboardModuleView.tsx # Bancada principal (114 calculadoras em 9 blocos) e ponte com leitos
      ScoreCatalogTabSection.tsx # Catálogo filtrável por blocos de especialidade e busca
      ScoreCalculatorDetailView.tsx # Calculadora interativa com interpretação, BIC, Radar e envio p/ Receita/Leito/A4
      EparadaAndScreeningPanel.tsx # Painel EPARADA (PCR ACLS/PALS + 5H/5T) e Rastreio Oncológico INCA/MS
      OncologyScreeningSubPanel.tsx # Subpainel de rastreio oncológico INCA/MS (Mama, Colo e Próstata)
      ScoreBicInfusionCard.tsx # Calculadora de Bomba de Infusão Contínua (mcg/kg/min <-> mL/h)
      ScoreParameterGroupInput.tsx # Controles segmentados e numéricos dos parâmetros
      ScorePhysiologicalRadar.tsx # Radar fisiológico SVG multissistêmico
      ScoreExportAndBedBridgeCard.tsx # Exportação SOAP/SBAR para prontuário, Editor A4 e vínculo ao leito
    PrintPreview.tsx           # Tela de emissão: folha A4 + ações (baixar PDF, imprimir, WhatsApp, copiar)
    documento/                 # 7 módulos do motor único de Folha A4
      FolhaA4.tsx              # Papel A4 em tamanho real (794×1123 px / 1123×794 px) reduzido por zoom
      DocumentoClinico.tsx     # ÚNICO desenho de receita, exames, atestado e encaminhamento
      ReceitaViaShell.tsx      # Casca regulatória única (Portaria 344/98 e RDC 471/2021) Bancada + Editor A4
      ReceitaDuasVias.tsx      # Receitas A4: simples (PEC meia-folha, retrato ou 2 vias), antimicrobiano e controle especial
      CabecalhoInstitucional.tsx # Timbre: logo do órgão + local de atendimento + segundo logo (SUS na rede pública)
      FormularioOficialSus.tsx # Impresso oficial (APAC, LME) como fundo com sobreposição por coordenadas
      AssinaturaMedico.tsx     # Local, data e assinatura com nome/CRM do médico
    PatientModal.tsx           # Modal de edição e cadastro de dados do paciente
    DoctorProfileModal.tsx     # Compatibilidade / acesso ao perfil do médico emitente
    CidSearchBar.tsx           # Busca preditiva de diagnósticos e códigos CID-10
    BackupModal.tsx            # Exportação e restauração de backups portáteis (.pcm.json)
    ConfirmationModal.tsx      # Confirmação para ações destrutivas ou de descarte
    AsyncErrorBoundary.tsx     # Barreira de erro para módulos carregados sob demanda
    ContextSwitcher.tsx        # Seletor rápido de postos de trabalho / contextos clínicos
    LogoGeneratorModal.tsx     # Gerador vetorial de brasões e monogramas
    logo/
      LogoGeneratorControlsColumn.tsx # Controles cromáticos, tipográficos e simbólicos
      LogoSvgCanvas.tsx        # Renderizador SVG vetorial parametrizado
    lgpd/
      LgpdConsentBanner.tsx    # Banner inferior não-bloqueante de 1º acesso (cookies e LGPD)
      LgpdLocalModeNotice.tsx  # Faixa de Modo Local Sem Login e alerta de Computador Compartilhado (Art. 46 LGPD)
      LgpdSecurityModal.tsx    # Central LGPD, seleção granular de cookies e direitos do titular (Art. 18 LGPD)
    PuxarParaAtualizar.tsx     # Gesto tátil de pull-to-refresh em dispositivos móveis
    WatermarkOverlay.tsx       # Camada visual de marca d'água no preview de documentos
    WatermarkSelector.tsx      # Seletor de marcas d'água predefinidas e personalizadas
  data/                        # 61 arquivos de catálogos clínicos determinísticos
    pediatricMeds.ts           # Catálogo de 50 fármacos pediátricos (oral + hospitalar/emergência/suplementos)
    pediatricHospitalAndProtocols.ts # Fármacos pediátricos hospitalares + 6 protocolos de urgência/expansão volêmica
    examCatalog.ts             # Catálogo de exames laboratoriais/imagem e 14 rotinas clínicas
    cidCatalog.ts              # Base de códigos e descrições CID-10
    cidSpecialtyAndAdminItems.ts # Itens especializados e administrativos de CID-10
    protocols/                 # 21 arquivos (index.ts + 20 fatias temáticas) consolidando 57 patologias únicas A–Z
      index.ts                 # Barrel ordenado A–Z pt-BR, índice alfabético e categorias
      protocolsAtoD.ts / protocolsEtoL.ts / protocolsMtoZ.ts # Núcleo ambulatorial A–Z
      protocolsCardioHemaEndo.ts / protocolsDiabetes.ts # Cardio, Hematologia e Endocrinologia (HAS 2025, DM1/DM2/DMG)
      protocolsDermatologyEczema.ts / protocolsDermatologyPsoriasisTinea.ts # Dermatologia
      protocolsGynecology.ts / protocolsObstetricsUro.ts # Ginecologia, Obstetrícia e Urologia
      protocolsInfectiousEndemic.ts / protocolsInfectiousHiv.ts / protocolsInfectiousSti.ts # Infectologia, HIV (C4) e IST
      protocolsNeuroHeadacheEpilepsy.ts / protocolsNeurology.ts # Neurologia
      protocolsRheumOrlOftalmo.ts # Reumatologia, ORL e Oftalmologia
      protocolsExtrasPart1.ts..protocolsExtrasPart5.ts # Expansão ambulatorial complementar
    medicationDatabase.ts      # Barrel único consolidando 610 medicamentos (UNIFIED_MEDICATIONS)
    medications/               # 16 submódulos por classe terapêutica (<= 600 linhas cada)
      analgesicsAndAntiInflammatories.ts
      antimicrobialsAndAntiparasitics.ts
      cardioAndMetabolicMeds.ts
      cardioBetablockersLipidsAndAntithrombotics.ts
      cardioHypertensionExtrasMeds.ts
      cnsAntidepressantsMeds.ts
      cnsAntipsychoticsSedativesAndOphthalmicMeds.ts
      cnsMoodStabilizersAndAnticonvulsantsMeds.ts
      dermatologyAndImmunosuppressantsMeds.ts
      diabetesAndIncretinsMeds.ts
      gynecologyObstetricsAndUrologyMeds.ts
      hematologyRespiratoryAndGoutMeds.ts
      infectiousProgramsMeds.ts
      opioidsSteroidsAndTriptans.ts
      respiratoryGastroAndCnsMeds.ts
      thyroidAndVitaminsMeds.ts
    scores/                    # 4 módulos + 9 blocos JSON (114 calculadoras CDSS)
      manifest.json / scoreboardManifest.ts / scoreboardCatalog.ts / scoreboardBlockLoader.ts
      blocks/block_01.json..block_09.json
    exemplos.ts                # Dados fictícios de demonstração para prévia/placeholders
    externalUrlsConfig.ts      # Endpoints externos isolados (documentação/links seguros)
    presetAssets.ts            # Logos e marcas d'água apontando para public/logos/ (zero Base64 embutido)
    susDocumentsCatalog.ts     # Catálogo dos 9 documentos SUS, laudo copiável e HTML (`TimbreSus`)
    formulariosOficiaisSus.ts  # Coordenadas exatas da APAC (55 campos) e LME (23 campos) e grade vetorial
  hooks/                       # 10 hooks customizados
    useDocumentActiveLoadersAndDraft.ts
    useDocumentLogoManager.ts
    useDocumentTemplatesAndStyles.ts
    useHospitalWardSession.ts
    useModalAccessibility.ts
    useNavigationSync.ts       # Hash sync, view transitions e atalhos Alt+1..8 / Ctrl+K
    usePrescriptionModels.ts
    usePrescriptionSession.ts
    usePwaInstall.ts
    useWorkContext.ts
  services/                    # 8 serviços (local + nuvem lazy)
    db.ts                      # Dexie.js v4 (esquema v3 com declare: workContexts, savedDocuments, hospitalBeds)
    storageService.ts          # Persistência tipada em localStorage com tratamento de QuotaExceededError
    lgpdConsentService.ts      # Governança de consentimento LGPD, cookies e higienização de plantão
    backupService.ts           # Exportação e importação de backups portáteis (.pcm.json)
    cloud/
      cloudAuthService.ts      # Autenticação Google sob demanda (Firebase 13)
      cloudSyncManager.ts      # Sincronização Zero-Knowledge (timbrados, perfil médico e modelos; zero pacientes)
      firebaseClient.ts        # Inicialização lazy de Firebase/Firestore
  utils/                       # 31 motores determinísticos (19 raiz + 3 hospital + 9 scores)
    hospital/
      hospitalEvolutionFormatter.ts # Evolução padronizada, deltas de escores e Conduta x Evolução
      hospitalMultimodalIngestor.ts # Ingestor multimodal determinístico (zero alucinação)
      hospitalAiAssistantService.ts # Motor contextual do assistente de leito
    scores/
      calculationEngine.ts / clinicalSpecialtyScores.ts / neuroSpineEngine.ts / neurovascularEngine.ts
      eparadaAndScreeningEngine.ts / infusionEngine.ts / radarEngine.ts / pepExportEngine.ts / scoreTypes.ts
    doseCalculator.ts          # Cálculo pediátrico, volumes, gotas, horários e buildDosePrescriptionText
    protocolPrescriptionBuilder.ts # Ordenação A–Z, resolveCalculatedProtocolSchedule e resolveProtocolNavigationTransition
    fuzzySearch.ts / fuzzySearchTaxonomy.ts # Busca fonética/aproximada com priorização de monofármacos
    medicoConfigurado.ts       # Validador de identificação médica obrigatória (nome e CRM)
    prescriptionConfig.ts      # Configuração canônica de folha por WorkContext e migração idempotente
    logoAssetProcessor.ts      # Sanitização SVG em TS puro (sanitizeSvgDataUrl) e rasterização <= 220 KB
    documentoClinico.ts        # Regras de conteúdo de documentos, cabeçalho e dataLocalISO
    folhaA4.ts / renderSheetToPdf.ts / downloadPdf.ts # Geometria A4 e captura PDF via html2canvas-pro + jsPDF
    isSpecialControlOrAntibiotic.ts # `classificarReceita`: simples, antimicrobiano e controle_especial
    notificacaoDeReceita.ts    # `notificacaoExigida`: listas A1..C3 (talonário) e separação da Lista C4 (SICLOM)
    formularioOficial.ts       # Encaixe e quebra de linha nos campos da APAC/LME
    prescricaoRapida.ts        # Posologia estruturada e cálculo de quantidade a dispensar
    parsePrescriptionHtml.ts   # Engenharia reversa de HTML do Editor A4 para PrescriptionItem[]
    sanitizeHtml.ts            # Sanitizador anti-XSS (DOMPurify + escapeHtml preservando operadores < e >)
    compartilhamentoTexto.ts   # Formatadores puros de texto para cópia e WhatsApp por regime sanitário
    susFormSync.ts             # Sincronização bidirecional e persistência de rascunho SUS
  __tests__/                   # 35 suítes Vitest (326 testes determinísticos e adversariais)
```

---

## 2. Estado em Tempo de Execução e Chaves `localStorage`

- **SPA sem roteador (`activeTab: ActiveTab` em `src/types.ts` — `13` valores):** `'prescription'`, `'presc_comum'`, `'pediatric_calc'`, `'documents'`, `'exams'`, `'certificate'`, `'referral'`, `'sus'`, `'protocols'` (redireciona para `'presc_comum'`), `'scores'`, `'editor'`, `'print_preview'`, `'hospital'`.
  - `'documents'`, `'certificate'`, `'referral'` e `'exams'` abrem a Central de Documentos (`ClinicalDocumentsHub.tsx`) na aba correspondente; documentos SUS são a 4ª aba.
- **Chaves Oficiais de `localStorage` (`storageService` / prefixo `prescmed_`):**
  - **Sessão clínica ativa:** `prescmed_doctor`, `prescmed_patient`, `prescmed_prescription`, `prescmed_exams`, `prescmed_exam_indication`, `prescmed_certificate`, `prescmed_referral`, `prescmed_sus_draft`, `prescmed_draft_certificate`, `prescmed_draft_referral`.
  - **Preferências, contextos e modelos:** `prescmed_theme`, `prescmed_active_context_id`, `prescmed_show_kits`, `prescmed_custom_styles`, `prescmed_prescription_models`, `prescmed_logo_left`, `prescmed_logo_right`.
  - **Governança LGPD, backup e nuvem opcional:** `prescmed_lgpd_consent`, `prescmed_cloud_auth_active`, `prescmed_cloud_pending_deletes`, `prescmed_last_export_timestamp`, além do prefixo de backup `prescmed_backup_` (`.pcm.json`).

---

## 3. Regras Clínicas, Sanitárias e de Impressão A4 (Invariantes YMYL)

1. **Fonte Única de Desenho A4 (`FolhaA4.tsx` + `DocumentoClinico.tsx` + `ReceitaViaShell.tsx`):**
   - A prévia na tela, a tela de emissão, a impressão (`window.print`) e o PDF (`html2canvas-pro` → `jsPDF` via `exportarFolhaPdf`) saem do **mesmo componente**. Nunca crie um segundo desenho manual em `jsPDF`.
   - Largura fixa A4 (`794 px` retrato / `1123 px` paisagem) reduzida por `zoom` na tela. Proibido usar variantes responsivas (`sm:`, `md:`) ou `dark:` dentro da folha A4 (`#FFFFFF` com tinta escura sempre).
   - Datas de documento usam `dataLocalISO` (nunca `toISOString()`, que à noite avança para o dia seguinte em UTC).
2. **Três Regimes de Receita em A4 Paisagem (`classificarReceita` em `utils/isSpecialControlOrAntibiotic.ts`):**
   - *Simples:* 1 via na metade esquerda da folha A4 paisagem, linha de corte central (`✂`) e metade direita livre (padrão PEC do SUS), ou formatos retrato/2 vias conforme `WorkContext.sheetConfig`.
   - *Antimicrobiano (RDC Anvisa nº 471/2021):* 2 vias lado a lado no modelo limpo, validade de 10 dias; farmácia retém a **2ª via** e a 1ª fica com o paciente.
   - *Controle Especial (Portaria SVS/MS nº 344/98):* 2 vias lado a lado; farmácia retém a **1ª via**; quadros de comprador/fornecedor e endereço do paciente.
   - *Notificação de Receita & Lista C4 (`notificacaoDeReceita.ts` / `AvisoNotificacaoReceita.tsx`):* O app não emite talonário físico (`A1`, `A2` > 100 mg, `A3`, `B1`, `B2`, `C2`, `C3`) e distingue explicitamente antirretrovirais da **Lista C4** (formulário próprio do programa DST/AIDS / SICLOM) sempre em aviso `.no-print`. Codeína/tramadol `<= 100 mg`/unidade e fenobarbital seguem em Controle Especial.
3. **Travas Clínicas e Posologia Segura:**
   - **Sem Peso, Sem Dose:** Calculadora pediátrica (`PediatricCalculator.tsx` / `doseCalculator.ts`), protocolos unificados (`protocolPrescriptionBuilder.ts`) e `EPARADA` bloqueiam doses calculadas sem peso cadastrado.
   - **Formatação Numérica:** Vírgula decimal e **sem separador de milhar** em mg (`"7,5 mg"`, `"1000 mg"` — nunca `"1.000 mg"`). Concordância singular/plural (`"1 gota"` / `"X gotas"`, `"1 dia"` / `"N dias"`).
   - **Paridade Protocolo ↔ Receita ↔ WhatsApp:** `resolveCalculatedProtocolSchedule` garante que frequência e duração definidas no protocolo clínico sejam preservadas na prévia, na folha A4 e no WhatsApp sem duplicar cláusulas `"por X dias"`.
   - **Hidratação Dengue Grupo A (MS 6ª ed., 2024):** Cards independentes em `UrgencyProtocolsPanel.tsx` para Adulto (`≥ 13 anos`: `60 mL/kg/dia`) e Pediatria (`< 13 anos`: `≤ 10 kg = 130`, `> 10–20 kg = 100`, `> 20 kg = 80 mL/kg/dia`), evitando contradição por falta de idade.
   - **Sem Horários ou Dados Inventados:** `scheduleTimes` só é preenchido a partir de catálogo/protocolo estruturado; itens livres usam `scheduleInterval: 'Conforme posologia'` e `scheduleTimes: []`. Em documentos SUS (`susDocumentsCatalog.ts`), campos vazios jamais recebem valores clínicos default (`susSemDadosInventados.test.ts`).
   - **Impresso Oficial SUS (APAC e LME):** Usa a imagem oficial em `<img>` (`public/formularios-sus/`) e posiciona os dados nas coordenadas numeradas (`formulariosOficiaisSus.ts` / `FormularioOficialSus.tsx`). Demais guias (SISREG, GAL/LACEN, SISCAN, TRM-TB) usam `TimbreSus`.
   - **Sigilo CID-10 (Resoluções CFM nº 1.658/2002, 1.819/2007 e 2.381/2024):** CID-10 só é impresso em atestados com `authorizedByPatient = true`. Consulte [`REGRAS_DOCUMENTOS_CLINICOS_SUS_CFM_ANVISA.md`](REGRAS_DOCUMENTOS_CLINICOS_SUS_CFM_ANVISA.md) para o detalhamento legal completo.
