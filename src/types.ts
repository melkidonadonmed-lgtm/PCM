export interface DoctorProfile {
  name: string;
  crm: string;
  crmState: string;
  specialty: string;
  rqe?: string;
  cityState: string;
  phone: string;
  email: string;
  cpf?: string;
  cns?: string; // Cartão Nacional de Saúde do médico (campo 15 da LME)
  updatedAt?: number;
  /** @deprecated Movido para WorkContext.clinicName; mantido opcional apenas para leitura legada */
  clinicName?: string;
  /** @deprecated Movido para WorkContext.clinicAddress; mantido opcional apenas para leitura legada */
  address?: string;
  /** @deprecated Movido para WorkContext.cnes; mantido opcional apenas para leitura legada */
  cnes?: string;
  /** @deprecated Substituído por WorkContext.sheetConfig.showFooter; mantido opcional apenas para compatibilidade */
  showSignature?: boolean;
  /** @deprecated Mantido opcional apenas para leitura legada */
  signatureText?: string;
  /** @deprecated Mantido opcional apenas para leitura legada */
  stampText?: string;
}

export interface Patient {
  id: string;
  name: string;
  weightKg: number;
  /** Data local (YYYY-MM-DD) da última aferição/confirmação explícita de peso (fail-closed pediátrico). */
  weightMeasuredAtIso?: string;
  weightCalcEnabled?: boolean;
  birthDate?: string;
  ageText?: string;
  gender: "male" | "female" | "other";
  /** Sexo informado explicitamente pelo médico (RDC Anvisa nº 471/2021 e impressos SUS); em branco quando não informado. */
  sex?: "" | "M" | "F";
  documentNumber?: string; // RG or CPF
  allergies: string[];
  motherName?: string;
  notes?: string;
  phone?: string;
  cns?: string; // Cartão Nacional de Saúde (15 dígitos)
  address?: string; // Logradouro e número
  neighborhood?: string; // Bairro
  city?: string; // Município
  state?: string; // UF
  cep?: string; // CEP formatado
}

export interface PediatricMedication {
  id: string;
  category: string;
  name: string;
  presentation: string;
  concentrationMgPerMl: number;
  standardDoseMgKg: number;
  maxDoseMg: number;
  unitType: "drops" | "ml" | "mg" | "fixed" | "spray" | "ampoule";
  frequency: string;
  route: string;
  observations: string;
  dropsPerMl?: number; // default is 20 drops per ml unless specified
  doseCustomLabel?: string;
  defaultDays?: number;
  isSpecialControl?: boolean;
}

export interface AdultMedication {
  id: string;
  activeIngredient: string;
  tradeName: string;
  concentration: string;
  pharmaceuticalForm: string;
  adultPosology: string;
  pediatricDose?: string;
  observations?: string;
  category?: string;
  route?: string;
  defaultQuantity?: string;
  defaultFrequency?: string;
  isSpecialControl?: boolean;
}

/**
 * Regime sanitário da receita: simples (1 via), antimicrobiano (2 vias, RDC 471/2021)
 * ou controle especial (2 vias, Portaria 344/98). Cada regime sai em um documento próprio.
 */
export type RegimeReceita = "simples" | "antimicrobiano" | "controle_especial";

export interface PrescriptionItem {
  id: string;
  name: string;
  presentation: string;
  route: string; // Oral, Tópica, Inalatória, Injetável, Otológica, Oftálmica, Sublingual, Retal
  quantity: string; // ex: "1 frasco", "2 caixas", "30 comprimidos"
  doseCalculatedText: string; // ex: "18 gotas (0,9 mL)", "1 comprimido", "5 mL"
  frequencyText: string; // ex: "de 6 em 6 horas se dor ou febre"
  scheduleInterval: string; // "4/4h", "6/6h", "8/8h", "12/12h", "24/24h", "Dose Única", "Uso Contínuo", "S.O.S"
  scheduleTimes: string[]; // ex: ["06:00", "12:00", "18:00", "00:00"]
  durationDays?: number;
  instructions: string; // Detailed instructions
  isContinuous: boolean;
  isSpecialControl?: boolean; // Sai em receita de 2 vias (antimicrobiano ou controle especial)
  regimeReceita?: RegimeReceita; // Tipo de receita escolhido no formulário; sem ele, vale a detecção pelo nome
  calculatedFromWeight?: number; // If calculated for a specific weight
  pediatricMedId?: string; // ID canônico em PEDIATRIC_MEDICATIONS para recálculo determinístico
}

export interface ExamItem {
  id: string;
  category: string;
  name: string;
  description?: string;
  selected: boolean;
  urgency: "routine" | "urgent";
  clinicalIndication?: string;
}

export interface MedicalCertificate {
  id?: string;
  patientName: string;
  documentType?: "RG" | "CPF";
  documentNumber: string;
  birthDate?: string;
  daysOff: number;
  startDate: string;
  endDate: string;
  periodText: string; // "por motivo de saúde", "para fins de acompanhamento", "para fins de perícia"
  includeCID: boolean;
  cid10Code: string;
  cid10Description: string;
  observations: string;
  cityDateText?: string;
  date?: string;
}

export interface MedicalReferral {
  id?: string;
  patientName: string;
  documentNumber: string;
  destinationSpecialty: string;
  destinationInstitution?: string;
  reason: string;
  clinicalSummary: string;
  relevantExams: string;
  hypothesisCID: string;
  priority: "eletivo" | "prioritario" | "urgente";
  date?: string;
}

export interface ClinicalProtocol {
  id: string;
  title: string;
  condition: string;
  ruleFormula: string;
  routeDilution: string;
  frequencyTime: string;
  clinicalNotes: string;
  calculateVolume: (weight: number) => { volumeText: string; detail: string; rate?: string };
}

// Protocolos Clínicos Unificados (Prescrições e Protocolos A–Z)
export type ProtocolCategory =
  | "Cardiovascular"
  | "Dermatológica"
  | "Endocrinológica"
  | "Gastrointestinal"
  | "Ginecológica"
  | "Hematológica"
  | "Infectológica"
  | "Musculoesquelética"
  | "Neurológica"
  | "Obstétrica"
  | "Oftalmológica"
  | "Psiquiátrica"
  | "Respiratória"
  | "Reumatológica";

export type ProtocolTopicId =
  | "fisiopatologia"
  | "quadro_clinico"
  | "exames"
  | "conduta"
  | "sinais_alarme"
  | "referencias";

export interface ProtocolTopicSection {
  id: ProtocolTopicId;
  title: string;
  summary?: string;
  bullets: string[];
  callout?: {
    tone: "info" | "warning" | "danger";
    text: string;
  };
}

export interface ProtocolMedicationOption {
  id: string;
  /** Exact ID in PEDIATRIC_MEDICATIONS for deterministic weight calculation via calculatePediatricDose */
  pediatricMedId?: string;
  /** Target profile so adult/pediatric alternatives switch cleanly by patientWeight */
  audience?: "all" | "adult" | "pediatric";
  /** Defaults to true; set false for mutually exclusive 2nd options (HAS, ITU, Candidíase) or optional adjuncts */
  defaultSelected?: boolean;
  /** Short tag displayed in the card checklist (e.g. "1ª linha", "1ª linha tópica", "2ª linha VO", "Sintomático") */
  lineTag?: string;
  name: string;
  presentation: string;
  route: string;
  quantity: string;
  posology: string;
  frequencyText: string;
  scheduleInterval: string;
  durationDays?: number;
  isContinuous?: boolean;
  isSpecialControl?: boolean;
  instructions?: string;
}

export interface UnifiedClinicalProtocol {
  id: string;
  /** Canonical name optimized for pt-BR alphabetical A–Z sorting */
  name: string;
  searchAliases?: string[];
  cid10?: string;
  category: ProtocolCategory;
  firstLineSummary: string;
  regimenBadge: string;
  pediatricRelevant: boolean;
  clinicalWarning?: string;
  reference: string;
  guidelineYear: string;
  medications: ProtocolMedicationOption[];
  topics: ProtocolTopicSection[];
}

export type ActiveTab =
  | "prescription"
  | "presc_comum"
  | "pediatric_calc"
  | "documents"
  | "exams"
  | "certificate"
  | "referral"
  | "sus"
  | "protocols"
  | "scores"
  | "editor"
  | "print_preview"
  | "hospital"
  | "patients";

// Tipagem para os Contextos de Atendimento (Multi-Instituição)
export type InstitutionalSphere = "municipal" | "state" | "private" | "federal";

export type WatermarkType =
  | "none"
  | "sus_single"
  | "sus_double"
  | "sus_triple"
  | "rondonia"
  | "custom";

export type SimpleRxLayout = "pec_half_landscape" | "portrait_full" | "two_vias_landscape";
export type CanonicalFontId = "ibm-plex" | "arial" | "georgia" | "cormorant";
export type BaseFontSizePt = 10 | 11 | 12 | 13;

export interface PrescriptionSheetConfig {
  simpleRxLayout: SimpleRxLayout;
  fontFamilyId: CanonicalFontId;
  baseFontSize: BaseFontSizePt;
  showHeader: boolean;
  headerSpacerMm?: number;
  showFooter: boolean;
}

export interface EditorSheetOverrides {
  orientation?: DocumentOrientation;
  viaLayout?: DocumentViaLayout;
  fontFamilyId?: CanonicalFontId;
  baseFontSize?: BaseFontSizePt;
  showHeader?: boolean;
  headerSpacerMm?: number;
  showFooter?: boolean;
  watermarkType?: WatermarkType;
  watermarkOpacity?: number;
}

export type SavedDocumentKind = "prescription_model" | "editor_template" | "draft";

export interface WorkContext {
  id: string; // ex: 'ctx-ubs', 'ctx-hospital', 'ctx-consultorio'
  name: string; // ex: "UBS / Atenção Básica (SUS)"
  sphere: InstitutionalSphere;
  clinicName: string;
  clinicAddress: string;
  cityState?: string;
  clinicPhone?: string;
  cnes?: string;
  showCnesOnHeader?: boolean;
  examHeaderTitle?: string;
  logoDataUrl?: string; // Imagem do Brasão/Logo (Base64 otimizado ou /logos/*)
  logoAlignment: "left" | "center" | "right";
  /** null = explicitamente oculto; undefined = ainda não configurado */
  secondaryLogoDataUrl?: string | null;
  watermarkType?: WatermarkType;
  watermarkOpacity?: number; // 0.05 a 0.20 (padrão 0.08)
  sheetConfig?: PrescriptionSheetConfig;
  scopeMode?: "isolated" | "shared";
  isDefault?: boolean;
  createdAt: number;
  updatedAt: number;
  /** @deprecated Normalizado para sheetConfig/showCnesOnHeader/examHeaderTitle; nunca persistido em novos registros */
  documentFormatting?: {
    headerType?: "standard" | "minimal" | "custom_logo";
    prescriptionViaCount?: 1 | 2;
    showCnesOnHeader?: boolean;
    referralModel?: "sus_regulation" | "direct_ambulatory";
    examHeaderTitle?: string;
  };
  /** @deprecated Removido da persistência; mantido opcional apenas para leitura legada */
  secondaryLogoAlignment?: "left" | "center" | "right";
  /** @deprecated Removido da persistência; mantido opcional apenas para leitura legada */
  customHeaderMarkdown?: string;
  /** @deprecated Removido da persistência; mantido opcional apenas para leitura legada */
  customFooterMarkdown?: string;
  /** @deprecated Credenciais agora vivem exclusivamente em DoctorProfile */
  doctorCredentials?: {
    crm: string;
    uf: string;
    rqe?: string;
    specialty?: string;
  };
}

export type LogoPosition =
  | "top-left"
  | "top-center"
  | "top-right"
  | "header-left"
  | "header-right"
  | "free";

export interface DocumentHeaderConfig {
  doctorName?: string;
  doctorCrm?: string;
  doctorSpecialty?: string;
  clinicName?: string;
  clinicAddress?: string;
  badgeText?: string;
  dateText?: string;
  showHeader?: boolean;
  showFooter?: boolean;
  showPatientBanner?: boolean;
  patientCustomText?: string;
  footerDocName?: string;
  footerCrm?: string;
  footerSpecialty?: string;
  footerSubtext?: string;
}

export interface DocumentLogoConfig {
  dataUrl?: string; // Logotipo Principal / Esquerdo
  position: LogoPosition;
  x?: number; // percentual horizontal 0-100 na folha A4
  y?: number; // percentual vertical 0-100 na folha A4
  size: "sm" | "md" | "lg" | "xl" | number;
  visible: boolean;
  // Suporte a Timbrado Duplo (Logotipo Secundário / Direito)
  secondaryDataUrl?: string;
  secondaryPosition?: LogoPosition;
  secondarySize?: "sm" | "md" | "lg" | "xl" | number;
  secondaryVisible?: boolean;
}

export type DocumentOrientation = "portrait" | "landscape";
export type DocumentViaLayout = "1-via" | "2-vias";

export interface SavedDocument {
  id: string;
  title: string;
  contentJson: Record<string, unknown> | null; // Estado do documento Tiptap
  contentHtml: string;
  contextId: string; // 'global' para templates reutilizáveis ou contexto do rascunho
  isTemplate: boolean; // Invariante: isTemplate === (documentKind !== 'draft')
  documentKind?: SavedDocumentKind;
  encounterId?: string;
  patientId?: string;
  prescriptionItems?: PrescriptionItem[]; // Medicamentos estruturados caso seja um modelo de receita
  headerConfig?: DocumentHeaderConfig;
  logoConfig?: DocumentLogoConfig;
  typography?: string;
  fontSize?: number;
  orientation?: DocumentOrientation;
  viaLayout?: DocumentViaLayout;
  sheetOverrides?: EditorSheetOverrides;
  createdAt: number;
  updatedAt: number;
}

export interface PrescriptionStyle {
  id: string;
  name: string;
  fontFamilyId: string;
  baseFontSize: number;
  pageOrientation: DocumentOrientation;
  viaLayout: DocumentViaLayout;
  showHeader: boolean;
  showFooter: boolean;
  watermarkType: WatermarkType;
  isCustom?: boolean;
}

// Tipagem dos Formulários e Requisições Oficiais do SUS (SIA/SISREG, CEAF, SISCAN, GAL/LACEN)
export type SusDocumentId =
  | "apac_principal"
  | "apac_complementar"
  | "sisreg_guia"
  | "lme_medicamentos"
  | "siscan_citopatologico"
  | "gal_lacen_geral"
  | "siscan_histopatologico"
  | "siscan_mamografia"
  | "gal_trm_tb";

export interface SusDocumentItem {
  id: SusDocumentId;
  title: string;
  shortTitle: string;
  system: string;
  complexity:
    | "Alta Complexidade"
    | "Média Complexidade"
    | "Atenção Básica"
    | "Vigilância Laboratorial";
  category: "apac" | "sisreg" | "lme" | "siscan" | "gal";
  description: string;
  badge: string;
  defaultSigtap?: string;
  defaultProcedure?: string;
  defaultJustification?: string;
  defaultCid10?: string;
}

export interface SusFilledFormData {
  // Dados do Médico
  doctorName: string;
  doctorCrm: string;
  doctorCrmState: string;
  doctorSpecialty: string;
  doctorCnes: string;
  doctorClinicName: string;
  doctorCpf?: string;

  // Dados do Paciente
  patientName: string;
  patientCns: string;
  patientCpf: string;
  patientBirthDate: string;
  patientAge: string;
  patientGender: "male" | "female" | "other";
  patientMotherName: string;
  patientPhone: string;
  patientAddress: string;
  patientNeighborhood: string;
  patientCity: string;
  patientState: string;
  patientCep: string;

  // Dados Clínicos & Procedimento
  sigtapCode?: string;
  procedureName?: string;
  cid10Code?: string;
  cid10Description?: string;
  clinicalJustification?: string;
  sinanNumber?: string;
  symptomsStartDate?: string;
  renalCreatinine?: string;
  renalEtfg?: string;
  isContrastNeeded?: boolean;
  gynecologyDum?: string;
  gynecologyPreviousExam?: string;
  specimenType?: string;
  tuberculosisSymptomsDuration?: string;
  lmeMedicationName?: string;
  lmeMedicationPosology?: string;
  lmeMedicationQuantityMonthly?: string;

  // Campos que só existem nos formulários oficiais (APAC e LME). Todos abrem
  // em branco: campo vazio fica em branco na folha, para preenchimento à mão.
  doctorCns?: string;
  patientSex?: "" | "M" | "F";
  patientRaceColor?: "" | "branca" | "preta" | "parda" | "amarela" | "indigena";
  patientEthnicity?: string;
  patientWeightKg?: string;
  patientHeightCm?: string;
  patientEmail?: string;
  procedureQuantity?: string;
  patientChartNumber?: string; // Campo 4 da APAC (Nº do Prontuário)
  apacResponsibleName?: string; // Campo 11 da APAC (Nome do Responsável)
  apacResponsiblePhone?: string; // Campo 12 da APAC (Telefone de Contato do Responsável)
  patientCityIbgeCode?: string; // Campo 15 da APAC (Cód. IBGE Município — 7 dígitos)
  apacSecondaryProcedures?: ApacSecondaryProcedureRow[]; // Campos 21 a 35 da APAC (até 5 procedimentos secundários)
  cid10Secondary?: string; // Campo 38 da APAC (CID-10 Secundário)
  cid10AssociatedCauses?: string; // Campo 39 da APAC (CID-10 Causas Associadas)
  lmeMedications?: LmeMedicationRow[];
  lmePreviousTreatment?: "" | "nao" | "sim";
  lmePreviousTreatmentReport?: string;
  lmeIncapable?: "" | "nao" | "sim";
  lmeResponsibleName?: string;
}

/** Linha de procedimento secundário da APAC (campos 21–35, até 5 linhas). */
export interface ApacSecondaryProcedureRow {
  sigtapCode: string;
  procedureName: string;
  quantity?: string;
}

/** Linha do campo 7/8 da LME: medicamento e quantidade solicitada do 1º ao 6º mês. */
export interface LmeMedicationRow {
  name: string;
  quantities: string[];
}

/**
 * Preferências de Consentimento de Cookies, Armazenamento Local e Governança LGPD
 * (Lei nº 13.709/2018 — Art. 7º, 11, 18 e 46 + Resoluções CFM nº 2.381/2024 e nº 1.821/2007).
 */
export interface LgpdConsentPreferences {
  version: "1.0";
  /** Timestamp (ms) de quando o médico registrou a escolha; null no 1º acesso */
  consentedAt: number | null;
  /** Armazenamento estritamente necessário (localStorage clínico + IndexedDB + PWA offline) */
  essentialStorage: true;
  /** Cookies/tokens de autenticação Google Firebase para sincronização opcional de timbrados e modelos */
  cloudAuthCookies: boolean;
  /** Opt-in explícito para processamento assistido por IA no BFF (Gemini API, store: false) */
  aiCloudProcessing: boolean;
  /** Opt-in explícito para sincronização criptografada ponta-a-ponta (Vault E2EE Zero-Knowledge) */
  vaultE2eeSync?: boolean;
  /** Sincronização automática em segundo plano do Cofre E2EE enquanto desbloqueado (ON/OFF) */
  vaultAutoSync?: boolean;
  /** Mantém cache local em IndexedDB após logout quando em dispositivo pessoal confiável */
  keepLocalPhiOnTrustedDevice?: boolean;
  /** Modo Computador Compartilhado (UBS/UPA/Hospital): destaca alerta permanente de plantão e limpeza rápida */
  sharedComputerMode: boolean;
  /** Controla se o aviso compacto de operação sem login (Modo Local) foi recolhido pelo usuário */
  dismissedNoLoginNotice?: boolean;
}

export type { UnifiedMedication } from "./data/medicationDatabase";
