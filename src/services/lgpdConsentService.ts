import { clinicalRepository } from "../core/storage/clinicalRepository";
import { dispatchActiveConsultationClearedEvent } from "../hooks/patientEncounterEventBus";
import type { LgpdConsentPreferences } from "../types";
import { db } from "./db";
import { storageService } from "./storageService";

export const LGPD_CONSENT_STORAGE_KEY = "prescmed_lgpd_consent";

/**
 * Chaves do localStorage que contêm dados clínicos ou rascunhos da consulta ativa
 * (higienizáveis em 1 clique ao encerrar o plantão em computador compartilhado).
 */
export const CLINICAL_SESSION_STORAGE_KEYS = [
  "prescmed_patient",
  "prescmed_prescription",
  "prescmed_exams",
  "prescmed_exam_indication",
  "prescmed_certificate",
  "prescmed_referral",
  "prescmed_sus_draft",
  "prescmed_draft_referral",
  "prescmed_draft_certificate",
  "prescmed_hospital_beds_v3",
  "pcm_sus_patient_case_v4",
] as const;

export const LGPD_CANCEL_AUTOSAVE_EVENT = "prescmed:cancel-pending-autosaves";
export const AI_ABORT_STREAMS_EVENT = "prescmed:abort-ai-streams";
export const CLINICAL_DATA_CLEARED_EVENT = "prescmed:clinical-data-cleared";
export const VAULT_STATE_STORAGE_KEY = "prescmed_vault_state";

/**
 * Todas as chaves de aplicativo no localStorage sujeitas ao Direito de Eliminação (Art. 18, VI da LGPD).
 */
export const ALL_PRESCMED_STORAGE_KEYS = [
  ...CLINICAL_SESSION_STORAGE_KEYS,
  "prescmed_doctor",
  "prescmed_active_context_id",
  "pcm_active_context_id",
  "prescmed_show_kits",
  "prescmed_custom_styles",
  "prescmed_cloud_auth_active",
  "prescmed_cloud_auth_last_uid",
  "prescmed_cloud_last_uid",
  "prescmed_cloud_pending_deletes",
  "pcm_sus_doctor_unit_v4",
  "prescmed_prescription_models",
  "prescmed_logo_left",
  "prescmed_logo_right",
  "prescmed_theme",
  "prescmed_scoreboard_favorites_v1",
  "prescmed_last_export_timestamp",
  VAULT_STATE_STORAGE_KEY,
  LGPD_CONSENT_STORAGE_KEY,
] as const;

export const DEFAULT_LGPD_CONSENT: LgpdConsentPreferences = {
  version: "1.0",
  consentedAt: null,
  essentialStorage: true,
  cloudAuthCookies: false,
  aiCloudProcessing: false,
  vaultE2eeSync: false,
  vaultAutoSync: false,
  keepLocalPhiOnTrustedDevice: false,
  sharedComputerMode: false,
  dismissedNoLoginNotice: false,
};

type LgpdConsentListener = (prefs: LgpdConsentPreferences) => void;
type VaultLockHandler = () => void;

let registeredVaultLockHandler: VaultLockHandler | null = null;

export function registerVaultLockCallback(handler: VaultLockHandler | null): void {
  registeredVaultLockHandler = handler;
}

export function invokeVaultLockCallback(): void {
  try {
    registeredVaultLockHandler?.();
  } catch {
    // Nunca interrompe fluxo de saída/limpeza
  }
}

class LgpdConsentService {
  private listeners: Set<LgpdConsentListener> = new Set();

  /**
   * Carrega o estado atual de consentimento LGPD e seleção de cookies do localStorage.
   * Quando `consentedAt === null`, significa que é o 1º acesso do médico no navegador.
   */
  loadConsent(): LgpdConsentPreferences {
    const raw = storageService.loadRawString(LGPD_CONSENT_STORAGE_KEY, null);
    if (!raw) {
      return { ...DEFAULT_LGPD_CONSENT };
    }

    try {
      const parsed = JSON.parse(raw) as Partial<LgpdConsentPreferences>;
      if (!parsed || typeof parsed !== "object") {
        return { ...DEFAULT_LGPD_CONSENT };
      }

      return {
        version: "1.0",
        consentedAt: typeof parsed.consentedAt === "number" ? parsed.consentedAt : null,
        essentialStorage: true,
        cloudAuthCookies: Boolean(parsed.cloudAuthCookies),
        aiCloudProcessing: Boolean(parsed.aiCloudProcessing),
        vaultE2eeSync: Boolean(parsed.vaultE2eeSync),
        vaultAutoSync: Boolean(parsed.vaultAutoSync),
        keepLocalPhiOnTrustedDevice: Boolean(parsed.keepLocalPhiOnTrustedDevice),
        sharedComputerMode: Boolean(parsed.sharedComputerMode),
        dismissedNoLoginNotice: Boolean(parsed.dismissedNoLoginNotice),
      };
    } catch {
      return { ...DEFAULT_LGPD_CONSENT };
    }
  }

  /**
   * Verifica se o usuário já tomou uma decisão explícita sobre cookies e LGPD no navegador.
   */
  hasUserConsented(): boolean {
    return this.loadConsent().consentedAt !== null;
  }

  /**
   * Salva e propaga as preferências de consentimento LGPD e cookies.
   */
  saveConsent(
    partial: Partial<Omit<LgpdConsentPreferences, "version" | "essentialStorage">>,
    options?: { markConsentedNow?: boolean },
  ): LgpdConsentPreferences {
    const current = this.loadConsent();
    const shouldStampTime = options?.markConsentedNow ?? true;

    const next: LgpdConsentPreferences = {
      version: "1.0",
      consentedAt:
        partial.consentedAt !== undefined
          ? partial.consentedAt
          : shouldStampTime
            ? (current.consentedAt ?? Date.now())
            : current.consentedAt,
      essentialStorage: true,
      cloudAuthCookies:
        partial.cloudAuthCookies !== undefined
          ? Boolean(partial.cloudAuthCookies)
          : current.cloudAuthCookies,
      aiCloudProcessing:
        partial.aiCloudProcessing !== undefined
          ? Boolean(partial.aiCloudProcessing)
          : current.aiCloudProcessing,
      vaultE2eeSync:
        partial.vaultE2eeSync !== undefined
          ? Boolean(partial.vaultE2eeSync)
          : Boolean(current.vaultE2eeSync),
      vaultAutoSync:
        partial.vaultAutoSync !== undefined
          ? Boolean(partial.vaultAutoSync)
          : Boolean(current.vaultAutoSync),
      keepLocalPhiOnTrustedDevice:
        partial.keepLocalPhiOnTrustedDevice !== undefined
          ? Boolean(partial.keepLocalPhiOnTrustedDevice)
          : Boolean(current.keepLocalPhiOnTrustedDevice),
      sharedComputerMode:
        partial.sharedComputerMode !== undefined
          ? Boolean(partial.sharedComputerMode)
          : current.sharedComputerMode,
      dismissedNoLoginNotice:
        partial.dismissedNoLoginNotice !== undefined
          ? Boolean(partial.dismissedNoLoginNotice)
          : current.dismissedNoLoginNotice,
    };

    storageService.saveItem(LGPD_CONSENT_STORAGE_KEY, next);
    if (current.vaultE2eeSync && !next.vaultE2eeSync) {
      invokeVaultLockCallback();
    }
    if (
      current.aiCloudProcessing &&
      !next.aiCloudProcessing &&
      typeof window !== "undefined" &&
      typeof window.dispatchEvent === "function" &&
      typeof Event === "function"
    ) {
      window.dispatchEvent(new Event(AI_ABORT_STREAMS_EVENT));
    }
    this.notifyListeners(next);
    return next;
  }

  /**
   * Aceita apenas os cookies/armazenamento estritamente necessários (Modo 100% Local Offline, sem Firebase).
   */
  acceptEssentialOnly(): LgpdConsentPreferences {
    return this.saveConsent(
      {
        consentedAt: Date.now(),
        cloudAuthCookies: false,
        aiCloudProcessing: false,
        vaultE2eeSync: false,
        vaultAutoSync: false,
        dismissedNoLoginNotice: true,
      },
      { markConsentedNow: true },
    );
  }

  /**
   * Aceita armazenamento local essencial + cookies de autenticação em nuvem opcional (Google Firebase).
   * Os opt-ins de IA (Art. 11 LGPD) e Cofre E2EE permanecem desativados até consentimento específico.
   */
  acceptAllCookies(): LgpdConsentPreferences {
    return this.saveConsent(
      {
        consentedAt: Date.now(),
        cloudAuthCookies: true,
        aiCloudProcessing: false,
        vaultE2eeSync: false,
        vaultAutoSync: false,
        dismissedNoLoginNotice: true,
      },
      { markConsentedNow: true },
    );
  }

  /**
   * Recolhe ou exibe novamente a faixa contextual de "Modo Local • Sem Login (LGPD)".
   */
  setNoLoginNoticeDismissed(dismissed: boolean): LgpdConsentPreferences {
    return this.saveConsent(
      {
        dismissedNoLoginNotice: dismissed,
      },
      { markConsentedNow: false },
    );
  }

  /**
   * Limpa apenas a consulta ativa na tela (paciente, receita, exames, atestado, encaminhamento,
   * formulário SUS e rascunho `draft-current`), PRESERVANDO integralmente o diretório local de
   * pacientes, histórico longitudinal, leitos hospitalares, fila do Cofre E2EE e cursores.
   */
  async clearActiveConsultationOnly(): Promise<void> {
    if (
      typeof window !== "undefined" &&
      typeof window.dispatchEvent === "function" &&
      typeof Event === "function"
    ) {
      window.dispatchEvent(new Event(LGPD_CANCEL_AUTOSAVE_EVENT));
      window.dispatchEvent(new Event(AI_ABORT_STREAMS_EVENT));
    }
    CLINICAL_SESSION_STORAGE_KEYS.forEach((key) => {
      if (key === "prescmed_hospital_beds_v3") return;
      storageService.removeItem(key);
    });
    if (typeof indexedDB !== "undefined") {
      try {
        await db.savedDocuments.delete("draft-current");
      } catch {
        // Silencioso em ambientes sem IndexedDB funcional
      }
    }
    dispatchActiveConsultationClearedEvent();
  }

  /**
   * Higieniza imediatamente os dados clínicos de pacientes e da consulta ativa no navegador
   * (Art. 46 da LGPD — Segurança em Computador Compartilhado de Plantão / UBS / Enfermaria),
   * trancando a chave do Cofre E2EE em RAM e preservando timbrados e perfil do médico.
   * Nunca emite tombstones de exclusão para o Cofre em nuvem.
   */
  async sanitizeSharedShiftClinicalData(): Promise<void> {
    invokeVaultLockCallback();
    if (
      typeof window !== "undefined" &&
      typeof window.dispatchEvent === "function" &&
      typeof Event === "function"
    ) {
      window.dispatchEvent(new Event(LGPD_CANCEL_AUTOSAVE_EVENT));
      window.dispatchEvent(new Event(AI_ABORT_STREAMS_EVENT));
    }
    CLINICAL_SESSION_STORAGE_KEYS.forEach((key) => {
      storageService.removeItem(key);
    });
    storageService.removeItem(VAULT_STATE_STORAGE_KEY);

    const ls =
      typeof localStorage !== "undefined"
        ? localStorage
        : typeof window !== "undefined"
          ? window.localStorage
          : null;
    if (ls) {
      try {
        const cursorKeys: string[] = [];
        for (let i = 0; i < ls.length; i++) {
          const k = ls.key(i);
          if (k?.startsWith("prescmed_vault_cursor_")) {
            cursorKeys.push(k);
          }
        }
        for (const k of cursorKeys) {
          ls.removeItem(k);
        }
      } catch {
        // Ignora erro de acesso restrito ao storage
      }
    }

    clinicalRepository.clearHospitalBedsSessionCache?.();
    if (typeof indexedDB !== "undefined") {
      try {
        await Promise.allSettled([
          db.patients.clear(),
          db.encounters.clear(),
          db.vaultOutbox.clear(),
          db.hospitalBeds.clear(),
          db.aiSessions.clear(),
          db.savedDocuments
            .filter((d) => !d.isTemplate)
            .delete()
            .catch(() => db.savedDocuments.delete("draft-current")),
        ]);
      } catch {
        // Silencioso em ambientes sem IndexedDB funcional
      }
    }
    if (
      typeof window !== "undefined" &&
      typeof window.dispatchEvent === "function" &&
      typeof Event === "function"
    ) {
      window.dispatchEvent(new Event(CLINICAL_DATA_CLEARED_EVENT));
    }
  }

  /**
   * Direito de Eliminação Total (Art. 18, VI da LGPD):
   * Remove todos os dados locais do PresCMed (localStorage + IndexedDB Dexie v5).
   */
  async eraseAllLocalData(): Promise<void> {
    invokeVaultLockCallback();
    if (
      typeof window !== "undefined" &&
      typeof window.dispatchEvent === "function" &&
      typeof Event === "function"
    ) {
      window.dispatchEvent(new Event(LGPD_CANCEL_AUTOSAVE_EVENT));
      window.dispatchEvent(new Event(AI_ABORT_STREAMS_EVENT));
    }
    ALL_PRESCMED_STORAGE_KEYS.forEach((key) => {
      storageService.removeItem(key);
    });
    clinicalRepository.clearHospitalBedsSessionCache?.();

    if (typeof window !== "undefined" && window.localStorage) {
      try {
        const keysToRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && (k.startsWith("prescmed_") || k.startsWith("pcm_"))) {
            keysToRemove.push(k);
          }
        }
        for (const k of keysToRemove) {
          localStorage.removeItem(k);
        }
      } catch {
        // Ignora erro de acesso restrito ao storage
      }
    }

    if (typeof indexedDB !== "undefined") {
      try {
        await Promise.all([
          db.workContexts.clear(),
          db.savedDocuments.clear(),
          db.hospitalBeds.clear(),
          db.aiSessions.clear(),
          db.patients.clear(),
          db.encounters.clear(),
          db.vaultOutbox.clear(),
        ]);
      } catch (err) {
        console.warn("[LGPD] Aviso ao limpar tabelas do IndexedDB:", err);
      }
    }

    if (
      typeof window !== "undefined" &&
      typeof window.dispatchEvent === "function" &&
      typeof Event === "function"
    ) {
      window.dispatchEvent(new Event(CLINICAL_DATA_CLEARED_EVENT));
    }
    const resetPrefs: LgpdConsentPreferences = { ...DEFAULT_LGPD_CONSENT };
    this.notifyListeners(resetPrefs);
  }

  subscribe(listener: LgpdConsentListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners(prefs: LgpdConsentPreferences): void {
    for (const cb of this.listeners) {
      cb(prefs);
    }
  }
}

export const lgpdConsentService = new LgpdConsentService();
