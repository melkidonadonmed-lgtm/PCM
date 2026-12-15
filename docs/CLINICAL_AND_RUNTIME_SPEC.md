# Especificação Clínica, Sanitária e de Runtime — PresCMed (`PCM`)

> Documento de referência detalhada carregado sob demanda (*Progressive Disclosure*) a partir de [`../AGENTS.md`](../AGENTS.md).

---

## 1. Árvore Completa de Código (`src/` — 348 Arquivos TS/TSX + `server/` — 29 Arquivos)

```text
index.html                     # Entry HTML com script inline de tema e fontes
vite.config.ts                 # Plugins React + Tailwind + VitePWA; Rolldown codeSplitting (ai-assistant fora do SW precache) e proxy /api -> :8080
scripts/
  verify-dist-chunks.mjs       # Portão pós-build (verify:dist) contra vazamento de vendor-firebase/vendor-canvg/ai-assistant no boot/SW
shared/
  contracts/
    ai.ts                      # Contratos Zod/TS compartilhados entre SPA e BFF (SSE, A2UI cards, cotas e limites)
server/                        # BFF opcional isolado (prescmed-api: Node 24 + Hono + @google/genai 3.9.0 + firebase-admin; 29 arquivos em src/ e __tests__/)
src/
  vite-env.d.ts                # Declarações de ambiente Vite/PWA (ambient types)
  main.tsx                     # Bootstrap React 19 (StrictMode + AiAssistantUiProvider)
  App.tsx                      # Casca principal e roteamento por abas (<= 600L)
  types.ts                     # Interfaces de domínio (DoctorProfile, Patient, PrescriptionItem, etc.)
  types/
    index.ts                   # Contratos de estado finito (UIState) e reexportações de tipos
  assets/
    fonts/
      material-symbols-outlined.subset.woff2 # Subset determinístico offline dos 137 glifos canônicos (39.952 B)
  config/
    aiBrand.ts                 # Identidade da assistente clínica Nüwa (panelId, titleId, rótulos)
    navigation.ts              # SSOT de navegação (Alt+1..8 + Alt+N, rótulos, shortLabel mobile e sub-rotas)
    tokens.ts                  # Registro canônico de tokens semânticos, propósito e densidade
  contexts/
    AiAssistantUiContext.tsx   # Estado aberto/fechado da Nüwa isolado (zero re-render em FolhaA4)
    ClinicalSessionContext.tsx # Contexto particionado State + Actions da sessão clínica ativa
    PatientsWorkspaceContext.tsx # Contexto v3 de Fila do Dia, Pacientes, Multi-Clínica e Modal do Cofre E2EE
  styles/
    globals.css                # Tokens semânticos CSS (:root), escala clamp(), .ai-toast, .clinical-unit e .touch-target
    dark-theme.css             # Tokens de contraste Dark Mode AAA e superfícies minerais
    tactile-components.css     # Primitivas táteis (.card-surface, .btn-tactile-*, .chip-neutral, .nav-segmented-*)
    satin-controls.css         # Controles acetinados e seletores base-select (.pcm-select)
    a4-and-editor.css          # Estilos isolados da folha A4 (#FFFFFF) e @font-face offline de Material Symbols
    ai-acrylic.css             # Superfície acrílica clínica da Nüwa (chunk lazy fora de index.css e dist/sw.js)
  core/
    domain/
      clinicalEntities.ts      # Registro de macro-módulos (MOD-01..03) e contratos SOAP/PEP e Hospitalar
    storage/
      clinicalRepository.ts    # Repositório desacoplado (IClinicalRepository / LocalDexieClinicalRepository)
  index.css                    # Tailwind v4, @theme e orquestração das folhas em src/styles/
  components/
    Header.tsx                 # Header superior 100% matte (3 macro-contextos, busca Ctrl+K, gatilho Nüwa Alt+N, nuvem, LGPD e tema)
    Sidebar.tsx                # Menu lateral de navegação, macro-módulos e kits clínicos de plantão (deep navy contínuo)
    SidebarKitsAndFooterSection.tsx # Gaveta de kits clínicos e rodapé de utilidades da sidebar
    sidebar/
      SidebarCloudAuthCard.tsx # Autenticação Google e status de sincronização acessível no Drawer Mobile (< 640px)
    MobileBottomNav.tsx        # Barra de navegação inferior mobile com 5 destinos (shortLabel SSOT) e gatilho único Mais
    ai/
      ClinicalAiAssistantPanel.tsx # Painel acrílico da assistente Nüwa (--nuwa-panel-width, xl+ docked, controles 1 linha, microfone mic/stop_circle, login inline, retry)
      AiAssistantCards.tsx     # Orquestrador A2UI + cartões de Exames, Atestado (Sigilo CFM 2.381/2024), Encaminhamento e Editor A4
      AiPrescriptionCard.tsx   # Cartão A2UI editável de prescrição (append/replace/update_items/remove_items, trava pediátrica e CTAs A4)
      AiPrescriptionSafetyBanners.tsx # Alertas HITL #1/#2 (alergias, peso ausente, pediatria fora do catálogo, edição inline, excertos)
      AiSanitaryRegimeBadges.tsx # Selos sanitários (Receita Simples 1 via, Antimicrobiano 2 vias, Controle Especial 2 vias) + aviso .no-print Notificação Portaria 344/98
      AiPrescriptionRemoveSection.tsx # Revisão segura de remoção de itens existentes na receita
      AiDocumentImportCard.tsx # Cartão multimodal de extração documental com excertos literais verificáveis e checkbox decimal HITL
      AiDocumentImportMedsSection.tsx # Seção revisável de medicamentos importados com travas pediátricas e de alergia
      AiExtendedCards.tsx      # Cartões A2UI estendidos: Guias SUS (susSemDadosInventados), Ações Hospitalares e Escores CDSS
      AiCitationsBar.tsx       # Chips clicáveis de evidências Tier 1/2 e banner grounding_warning
      AiSessionPicker.tsx      # Seletor e histórico local de sessões da Nüwa no IndexedDB (Dexie aiSessions)
    ui/
      AiToastSlot.tsx          # Slot de toast posicionado dinamicamente conforme abertura da Nüwa (.ai-toast)
      SurfaceCard.tsx          # Primitiva de superfície com estados FSM (idle, loading, success, empty, error)
      SoftCard.tsx             # Cartão tátil leve com variantes flat, raised e inset
      ActionButton.tsx         # Botão semântico reutilizável com variantes e estado de loading
      Badge.tsx                # Pílula de status com suporte a alinhamento tabular (tabular-nums)
    layout/
      AppGlobalModalsAndOverlays.tsx # Camada global de modais (Paciente, Médico, Backup, LGPD, Confirmação) e atalhos
      AppWorkspaceAndModals.tsx # Casca principal da área de trabalho (#conteudo-principal) e transições de aba
      CommandPaletteModal.tsx  # Paleta de comandos global (Ctrl+K) para medicamentos, kits, protocolos e guias SUS
    bento/
      ConsultationReadinessBar.tsx # Barra de prontidão clínica (Emitente, Paciente/Peso, Conduta e Busca Ctrl+K)
    PrescriptionBuilder.tsx    # Construtor de receitas (orquestrador: paciente, sessões, lista e gaveta pediátrica)
    prescription/
      PatientQuickCard.tsx     # Card compacto de identificação rápida do paciente e atalhos de documentos
      MedicationComposerCard.tsx # Card de busca/composição rápida de medicamento, dose, horários e aviso de talonário
      PrescribedItemsList.tsx  # Lista reordenável de medicamentos prescritos por regime sanitário e modelos
      PrescriptionModelsModal.tsx # Modal de biblioteca e criação de modelos reutilizáveis de prescrição
      PrescriptionPreviewColumn.tsx # Coluna direita: alternância de regime (Simples/2 Vias), FolhaA4 e barra de ações
      prescriptionComposerHelpers.ts # Helpers puros de composição posológica e formatação de itens
    AcoesDaReceita.tsx         # Barra de ações única da receita (Imprimir/PDF, Editor, WhatsApp, Copiar)
    PediatricCalculator.tsx    # Calculadora pediátrica dedicada por peso (mg/kg → mL/gotas)
    ExamRequester.tsx          # Solicitação de exames laboratoriais e diagnósticos por imagem
    CertificateAndReferral.tsx # Emissão de atestados médicos e encaminhamentos com conformidade CFM
    ReferralFormSection.tsx    # Seção modular do formulário de encaminhamento clínico
    ClinicalDocumentsHub.tsx   # Central de Documentos: abas Atestado, Encaminhamento, Pedidos de Exames e Documentos SUS
    SusDocumentsFiller.tsx     # Catálogo e preenchimento dos documentos SUS (orquestrador de estado e impressão/PDF)
    sus/
      SusCatalogListView.tsx   # Grade filtrável dos 9 formulários SUS (APAC, LME, SISREG, GAL/LACEN, SISCAN, TRM-TB)
      SusCommonIdentityFields.tsx # Campos comuns de identificação (unidade/CNES, paciente/CNS, CID-10 e justificativa)
      SusRegulatorySpecificFields.tsx # Campos específicos de LME (anamnese, 1º–6º mês, incapaz) e APAC (procedimentos/oncologia/nefrologia)
      SusLmeMedicationFieldsSection.tsx # Seção de medicamentos e quantidades mensais da LME
      SusInteractiveVectorSheet.tsx # Grade vetorial interativa de 12 colunas (.sus-grid) para edição direta na folha SUS
      SusSheetPreviewAndActionsColumn.tsx # Coluna de prévia A4 SUS e ações de impressão/PDF
      SusVectorSheetBlocks.tsx # Blocos vetoriais componíveis da grade oficial SUS
    AvisoNotificacaoReceita.tsx # Aviso de tela (.no-print) para controlados que exigem Notificação de Receita
    PrescriptionsAndProtocolsView.tsx # Módulo unificado Prescrições e Protocolos (A–Z, adição direta e Drawer de tópicos)
    protocols/
      ProtocolPathologyCard.tsx # Card compacto com checklist direto, dose pediátrica ao vivo e botão Ver protocolo
      ProtocolDetailDrawer.tsx # Slide-over Drawer (z-1100, matte) com 6 tópicos sanfona recolhidos por padrão
      UrgencyProtocolsPanel.tsx # Aba Urgência & Volêmia (6 cálculos por peso)
    DocumentEditorView.tsx     # Editor visual avançado para laudos e documentos médicos livres (orquestrador Tiptap)
    editor/
      editorConfigAndFormatters.ts # Constantes tipográficas, temas de documento e geradores HTML (1 via e 2 vias)
      editorDocumentPayloads.ts # Payloads e serialização de rascunhos/modelos do Editor A4
      EditorTopActionsBar.tsx  # Barra superior do editor (alternância 1/2 vias, modelos, impressão, PDF e salvar)
      EditorSheetConfigBar.tsx # Barra de ajustes pontuais da folha no Editor A4 (overrides locais sem mutar WorkContext)
      EditorTextFormattingToolbar.tsx # Barra de formatação rich-text Tiptap (fontes, alinhamento, listas, tabelas e imagem)
      EditorSheetViewport.tsx  # Palco de visualização com zoom e área imprimível do Editor A4
      EditorSingleViaCanvas.tsx # Folha A4 (1 via) com cabeçalho editável, corpo ProseMirror e rodapé de assinatura
      EditorTwoViasCanvas.tsx  # Folha A4 paisagem (2 vias) unificada sobre a casca canônica ReceitaViaShell
      EditorModelsAndStylesDrawer.tsx # Gaveta lateral de modelos salvos, modelos clínicos predefinidos e estilos rápidos
      EditorStylesTabAndSaveModals.tsx # Aba de estilos rápidos e modal de salvamento de modelos do Editor A4
    settings/
      PrescriptionConfigModal.tsx # Modal unificado de 3 abas (Médico, Locais & Timbre, Folha & Impressão)
      DoctorIdentityTab.tsx    # Identidade pessoal/profissional do médico emitente
      WorkContextsTab.tsx      # CRUD de locais de atuação, timbres (principal/secundário) e CNES
      SheetAppearanceTab.tsx   # Layout da Receita Simples, 4 fontes canônicas, pré-timbrado, marca d'água e prévia A4 ao vivo
    hospital/
      HospitalWardModuleView.tsx # Bancada principal do Módulo Hospitalar (MOD-03, Alt+7), Mapa de Leitos e seletor rápido de round
      HospitalWardCensusGrid.tsx # Mapa de Leitos e Censo da Enfermaria (cards clínicos, filtro por setor e ações rápidas)
      HospitalQuickAdmissionModal.tsx # Modal de Nova Admissão Rápida (manual essencial ou prontuário colado em novo leito)
      HospitalEvolutionFormPanel.tsx # Formulário padronizado de evolução/admissão hospitalar em acordeão e exportação A4
      HospitalAdmissionIdentitySection.tsx # Seção de identificação e dados de admissão do paciente internado
      HospitalPhysicalExamAndConductSection.tsx # Seção de exame físico estruturado e plano terapêutico do leito
      HospitalLabsAndAnalyticsPanel.tsx # Monitoramento longitudinal de exames, escores CDSS e Dashboard Conduta x Evolução
      HospitalAnalyticsDashboardSection.tsx # Painel analítico Conduta × Evolução em 6 eixos terapêuticos
      HospitalBedChatAndSciencePanel.tsx # Assistente do leito e Agente Science (motor Gemini 4 SSE + fallback offline)
      HospitalBedChatFeed.tsx  # Feed estruturado de conversa do leito e cartões A2UI
      HospitalMultimodalImportModal.tsx # Modal de ingestão multimodal (PDF, DOC, imagem, voz e texto) sem alucinação
    scores/
      ScoreboardModuleView.tsx # Bancada principal do Scoreboard CDSS (Alt+6, 114 calculadoras em 9 blocos) e ponte com leitos
      ScoreCatalogTabSection.tsx # Catálogo filtrável por blocos de especialidade e busca do Scoreboard CDSS
      ScoreCalculatorDetailView.tsx # Calculadora interativa com interpretação, condutas, BIC, Radar e envio p/ Receita/Leito/A4
      EparadaAndScreeningPanel.tsx # Painel EPARADA (PCR ACLS/PALS + 5H/5T) e Rastreio Oncológico Rápido INCA/MS
      OncologyScreeningSubPanel.tsx # Subpainel de rastreio oncológico INCA/MS (Mama, Colo e Próstata)
      ScoreBicInfusionCard.tsx # Calculadora de Bomba de Infusão Contínua (mcg/kg/min <-> mL/h)
      ScoreParameterGroupInput.tsx # Controles segmentados e numéricos dos parâmetros de escores
      ScorePhysiologicalRadar.tsx # Radar fisiológico SVG multissistêmico
      ScoreExportAndBedBridgeCard.tsx # Exportação SOAP/SBAR para prontuário, Editor A4 e vínculo direto ao leito hospitalar
    PrintPreview.tsx           # Tela de emissão: folha A4 + ações (baixar PDF, imprimir, WhatsApp, copiar)
    documento/
      FolhaA4.tsx              # Papel A4 em tamanho real (794×1123 px), reduzido por zoom para caber; impressão fiel
      DocumentoClinico.tsx     # ÚNICO desenho de receita, exames, atestado e encaminhamento
      ReceitaViaShell.tsx      # Casca regulatória única (Portaria 344/98 e RDC 471/2021) compartilhada entre Bancada e Editor A4
      ReceitaDuasVias.tsx      # Receitas A4: simples (PEC meia-folha, retrato inteiro ou 2 vias), antimicrobiano (2 vias RDC 471/2021) e controle especial (2 vias Portaria 344/98)
      CabecalhoInstitucional.tsx  # Timbre: logo do órgão + local de atendimento + segundo logo (SUS na rede pública)
      FormularioOficialSus.tsx # Impresso oficial (APAC, LME) como fundo da folha, com os dados escritos por cima
      AssinaturaMedico.tsx     # Local, data e assinatura com nome/CRM do médico
    PatientModal.tsx           # Modal de edição rápida e cadastro de dados do paciente
    DoctorProfileModal.tsx     # Modal de configuração do médico emitente (nome, CRM/UF, clínica)
    CidSearchBar.tsx           # Campo de busca preditiva de diagnósticos e códigos CID-10
    BackupModal.tsx            # Modal de exportação e restauração de backups portáteis (.pcm.json)
    ConfirmationModal.tsx      # Modal genérico de confirmação para ações destrutivas ou de descarte
    AsyncErrorBoundary.tsx     # Barreira de erro das telas carregadas sob demanda, com opção de tentar de novo
    ContextSwitcher.tsx        # Seletor rápido de postos de trabalho e contextos clínicos do médico
    LogoGeneratorModal.tsx     # Utilitário para personalização de cabeçalho e monograma de receituário
    logo/
      LogoGeneratorControlsColumn.tsx # Controles de personalização cromática, tipográfica e simbólica do logotipo
      LogoSvgCanvas.tsx        # Renderizador SVG vetorial parametrizado para logotipos e monogramas médicos
    lgpd/
      LgpdConsentBanner.tsx    # Banner inferior não-bloqueante de 1º acesso para seleção de cookies e aviso LGPD
      LgpdLocalModeNotice.tsx  # Faixa contextual de Modo Local Sem Login e alerta de Computador Compartilhado (Art. 46 LGPD)
      LgpdSecurityModal.tsx    # Central de Segurança, Seleção Granular de Cookies e Direitos do Titular (Art. 18 LGPD)
    PuxarParaAtualizar.tsx     # Gesto tátil de pull-to-refresh para atualização em dispositivos móveis
    WatermarkOverlay.tsx       # Camada visual de marca d'água no preview de documentos
    WatermarkSelector.tsx      # Seletor de marcas d'água predefinidas e personalizadas
    Icon.tsx                   # Componente canônico anti-mutação baseado no Google Material Symbols
  data/
    pediatricMeds.ts           # Catálogo de fármacos pediátricos com faixas de dosagem (mg/kg)
    pediatricHospitalAndProtocols.ts # Protocolos pediátricos hospitalares e regimes clínicos complementares
    examCatalog.ts             # Catálogo de exames laboratoriais e procedimentos diagnósticos
    cidCatalog.ts              # Base de códigos e descrições CID-10 com termos de busca
    cidSpecialtyAndAdminItems.ts # Itens especializados de CID-10 e cadastros administrativos complementares
    protocols/                 # Catálogo unificado de 57 patologias A–Z em 20 slices + barrel index.ts com diretrizes 2024–2026 e 6 tópicos por protocolo
      index.ts
      protocolsAtoD.ts ... protocolsObstetricsUro.ts
    medicationDatabase.ts      # Ponto único de agregação (barrel) da base de 610 medicamentos SUS/RENAME
    medications/               # Base modular RENAME (16 submódulos por classe terapêutica <= 600 linhas)
    scores/
      manifest.json            # Manifesto indexado das 114 calculadoras clínicas CDSS
      scoreboardBlockLoader.ts # Carregamento sob demanda por bloco (scores-block-01..09)
      scoreboardCatalog.ts     # Catálogo, busca fonética/sinônimos e metadados dos 9 blocos de especialidades
      scoreboardManifest.ts    # Índice leve do Scoreboard para boot e Ctrl+K
      blocks/
        block_01.json..block_09.json # 9 blocos monográficos (Emergência/UTI, Cardio, Neuro, Pneumo, Nefro, Gastro, Trauma, Infecto, Ped/GO/Tox)
    exemplos.ts                # Dados fictícios de exemplo (Melki Donadon / Seu Melki) para prévia e placeholders
    externalUrlsConfig.ts      # Endpoints externos isolados (documentação/links seguros)
    presetAssets.ts            # Logos e marcas d'água predefinidos (apontam para arquivos em public/; nunca embutir base64 aqui)
    presetClinicalTemplates.ts # Modelos estruturados de documentos e atestados clínicos
    susDocumentsCatalog.ts     # Catálogo dos 9 documentos SUS, laudo copiável e HTML do modelo do app (`TimbreSus`)
    formulariosOficiaisSus.ts  # Campos numerados da APAC (matriz 55 campos) e da LME: coordenadas e grade vetorial
  hooks/
    useClinicalAiAssistant.ts  # Orquestrador de chat SSE, retry, importação multimodal, ditado clínico e Dexie aiSessions
    useDocumentActiveLoadersAndDraft.ts # Carregamento de consulta ativa e rascunho no Editor A4
    useDocumentLogoManager.ts  # Estado e persistência de logotipos esquerdo/direito e estilos do Editor A4
    useDocumentTemplatesAndStyles.ts # Gerenciamento de modelos personalizados, estilos visuais e sincronização com a receita
    useHospitalWardSession.ts  # Estado e persistência do censo hospitalar (MOD-03)
    useModalAccessibility.ts   # Focus trap, restauração de foco e fechamento por Escape em modais
    useNavigationSync.ts       # Sincronização de rotas/sub-rotas com pushState/popstate e atalhos Alt+1..8 / Alt+N / Ctrl+K
    usePrescriptionModels.ts   # Persistência local de modelos reutilizáveis de prescrição
    usePrescriptionSession.ts  # Gerenciamento de sessão, rascunhos e ciclo de vida da receita
    usePwaInstall.ts           # Detecção de suporte e acionamento de instalação como Progressive Web App
    useWorkContext.ts          # Controle de posto de trabalho ativo e alternância de contexto
  services/
    db.ts                      # Banco IndexedDB local via Dexie.js (esquema v5: patients, encounters, vaultOutbox, workContexts, savedDocuments, hospitalBeds, aiSessions)
    backupCrypto.ts            # Criptografia AES-GCM-256 + PBKDF2-SHA-256 (600k) do Backup v3 (.pcm.enc.json)
    vault/                     # Cofre E2EE Zero-Knowledge (vaultCrypto, vaultMergeHelpers, vaultSessionManager, vaultSyncService, vaultAutoSyncController)
    storageService.ts          # Camada de persistência segura com fallback tipado para localStorage
    lgpdConsentService.ts      # Governança de consentimento LGPD (incl. aiCloudProcessing), seleção de cookies e higienização de plantão
    backupService.ts           # Geração e importação de backups integrais em formato .pcm.json
    api/
      apiClient.ts             # Cliente HTTP/SSE do BFF prescmed-api (auth retry 401, validação Content-Type SSE e erros de rede)
    cloud/
      cloudAuthService.ts      # Autenticação Google (same-origin, preloadAuth, getRedirectResult/authStateReady, isRestoringSession pós-F5)
      cloudSyncHelpers.ts      # Helpers puros de proteção entre contas (prescmed_cloud_last_uid), tamanho UTF-8 Firestore e tombstones
      cloudSyncManager.ts      # Orquestrador de sincronização Zero-Knowledge lazy com eventos reativos downstream
      firebaseClient.ts        # Inicialização lazy dos serviços Firebase/Firestore com resolveFirebaseAuthDomain same-origin
  utils/
    ai/
      a2uiAllergySafety.ts     # Cruzamento determinístico de alergias diretas e reatividade cruzada (HITL #2)
      a2uiClinicalValidator.ts # Validador clínico YMYL dos cards A2UI (Sem peso sem dose, CFM CID-10, regimes 344/471)
      a2uiDocumentHelpers.ts   # Helpers puros de atestado, encaminhamento, exames e normalização de duração
      a2uiExtendedValidators.ts # Validadores determinísticos para Guias SUS (susSemDadosInventados), Ações Hospitalares e Escores CDSS
      aiSessionStorage.ts      # Persistência local e fatiamento de janela de histórico no IndexedDB (aiSessions)
      audioRecorder.ts         # Gravador de ditado clínico (<= 2 min) com normalização de MIME Safari/Chrome
      clinicalContextBuilder.ts # Construtor Zero-PII do contexto clínico anônimo (redação em todos os campos livres)
      piiRedactor.ts           # Redação e reidratação best-effort de PII no cliente antes de enviar ao BFF
      safeMarkdown.tsx         # Renderizador declarativo seguro de Markdown clínico (zero dangerouslySetInnerHTML)
      susObjectiveMatcher.ts   # Ancoragem estrita de campos objetivos SUS (creatinina, eTFG, SINAN, DUM, datas) contra sourceQuote literal
    hospital/
      hospitalEvolutionFormatter.ts # Formatador do Modelo Padronizado de Evolução, deltas de escores e Conduta x Evolução
      hospitalMultimodalIngestor.ts # Ingestor multimodal determinístico sob Diretriz de Rigor Terapêutico (zero alucinação)
      hospitalAiAssistantService.ts # Fallback offline contextual do Copiloto do Leito e biblioteca local do Agente Science
      hospitalBedAiController.ts # Controlador unificado do #hospital/ia (Gemini SSE online, abort em troca de leito, ditado e fallback offline)
      hospitalBedPatientAdapter.ts # Adaptador anônimo de HospitalBedPatientRecord -> Patient para validação de cards A2UI no leito
    scores/
      calculationEngine.ts     # Motor principal de avaliação numérica e estratificação das 114 calculadoras
      clinicalSpecialtyScores.ts # Fórmulas clínicas especializadas por domínio
      neuroSpineEngine.ts      # Motor de neuro-intensivismo, Glasgow-P e escalas de coluna (TLICS, SLIC, ASIA, ODI)
      neurovascularEngine.ts   # Motor neurovascular complementar (NIHSS, ABCD2, escalas de AVC)
      eparadaAndScreeningEngine.ts # Motor de PCR (ACLS/PALS por peso) e Rastreio Oncológico INCA/MS (BI-RADS, Colo, PSA)
      infusionEngine.ts        # Motor de diluição e vazão em Bomba de Infusão Contínua (BIC)
      radarEngine.ts           # Normalizador de eixos fisiológicos para o Radar SVG
      pepExportEngine.ts       # Exportador estruturado SOAP/SBAR para prontuário e Editor A4
      scoreTypes.ts            # Contratos tipados das calculadoras, parâmetros e interpretações
    doseCalculator.ts          # Motor de cálculo pediátrico, volumes, gotas e horários de tomada
    fuzzySearch.ts             # Algoritmo de busca textual fonética/aproximada com priorização de monofármacos
    fuzzySearchTaxonomy.ts     # Taxonomia e sinônimos farmacológicos para busca clínica
    medicoConfigurado.ts       # Validador de obrigatoriedade de identificação médica (nome e CRM)
    protocolPrescriptionBuilder.ts # Ordenação A–Z, seleção padrão segura e montagem determinística de itens dos protocolos
    documentoClinico.ts        # Regras de conteúdo dos documentos (identidade do cabeçalho, título, orientação, textos)
    folhaA4.ts                 # Geometria da folha e `exportarFolhaPdf` (entrada leve; carrega o motor sob demanda)
    renderSheetToPdf.ts        # Motor de PDF: fotografa a folha na largura real do A4 e pagina
    downloadPdf.ts             # Download por blob compatível com WebView/PWA
    isSpecialControlOrAntibiotic.ts # `classificarReceita`: regime da receita (simples, antimicrobiano, controle especial)
    notificacaoDeReceita.ts    # `notificacaoExigida`: controlados que pedem Notificação de Receita em talonário próprio
    formularioOficial.ts       # Encaixe e quebra de linha do texto nas caixas do impresso oficial
    prescricaoRapida.ts        # Prescrição rápida: posologia estruturada e total de comprimidos a dispensar
    parsePrescriptionHtml.ts   # Converte o HTML do Editor A4 de volta em itens tipados da receita
    sanitizeHtml.ts            # Sanitizador anti-XSS (DOMParser allowlist W3C + fallback Node preservando operadores < e >)
    compartilhamentoTexto.ts   # Formatadores puros de texto para cópia e WhatsApp por regime sanitário
    susFormSync.ts             # Sincronização 0ms bidirecional entre Paciente, Médico, Posto e Formulários SUS
  __tests__/                   # Suítes determinísticas Vitest client + server (contagens vivas em .context/context.md) cobrindo cálculo pediátrico, Portaria 344/98, RDC 471/2021, CFM CID-10, APAC/LME, 57 Protocolos A–Z, Módulo Hospitalar (MOD-03), Scoreboard CDSS (114 escores), Nüwa/A2UI/BFF, verify:dist e UI/A11y/PWA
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
  - Prefixo de backups: `prescmed_backup_` (`.pcm.enc.json` criptografado v3 e `.pcm.json`). Chaves legadas migradas (`pcm_active_context_id`, `prescmed_hospital_beds_v3`, `prescmed_draft_referral`, `prescmed_draft_certificate`, `prescmed_prescription_models`, `prescmed_show_kits`, `prescmed_custom_styles`, `prescmed_logo_left`, `prescmed_logo_right`) permanecem apenas na lista de limpeza LGPD.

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
   - **Impresso Oficial SUS (APAC e LME):** Usa a imagem oficial em `<img>` (`public/formularios-sus/`) e posiciona os dados nas coordenadas numeradas (`formulariosOficiaisSus.ts` / `FormularioOficialSus.tsx`). Demais guias (SISREG, GAL/LACEN, SISCAN, TRM-TB) usam `TimbreSus` (`LOGO_DO_ESTADO` para categoria `apac`, logo do posto ativo + `LOGO_DO_SUS` para rede pública).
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
