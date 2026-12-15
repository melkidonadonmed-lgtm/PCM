import { clinicalRepository } from "../core/storage/clinicalRepository";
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
] as const;

export const LGPD_CANCEL_AUTOSAVE_EVENT = "prescmed:cancel-pending-autosaves";
export const AI_ABORT_STREAMS_EVENT = "prescmed:abort-ai-streams";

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
  "prescmed_cloud_last_uid",
  "prescmed_cloud_pending_deletes",
  "prescmed_prescription_models",
  "prescmed_logo_left",
  "prescmed_logo_right",
  "prescmed_theme",
  "prescmed_scoreboard_favorites_v1",
  "prescmed_last_export_timestamp",
  LGPD_CONSENT_STORAGE_KEY,
] as const;

export const DEFAULT_LGPD_CONSENT: LgpdConsentPreferences = {
  version: "1.0",
  consentedAt: null,
  essentialStorage: true,
  cloudAuthCookies: false,
  aiCloudProcessing: false,
  sharedComputerMode: false,
  dismissedNoLoginNotice: false,
};

type LgpdConsentListener = (prefs: LgpdConsentPreferences) => void;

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
        dismissedNoLoginNotice: true,
      },
      { markConsentedNow: true },
    );
  }

  /**
   * Aceita armazenamento local essencial + cookies de autenticação em nuvem opcional (Google Firebase).
   * O opt-in de IA (Art. 11 LGPD) permanece desativado até consentimento específico.
   */
  acceptAllCookies(): LgpdConsentPreferences {
    return this.saveConsent(
      {
        consentedAt: Date.now(),
        cloudAuthCookies: true,
        aiCloudProcessing: false,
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
   * Higieniza imediatamente os dados clínicos de pacientes e da consulta ativa no navegador
   * (Art. 46 da LGPD — Segurança em Computador Compartilhado de Plantão / UBS / Enfermaria),
   * preservando os timbrados institucionais e o perfil profissional do médico.
   */
  sanitizeSharedShiftClinicalData(): void {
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
    clinicalRepository.clearHospitalBedsSessionCache?.();
    if (typeof indexedDB !== "undefined") {
      db.savedDocuments.delete("draft-current").catch(() => {});
      db.hospitalBeds.clear().catch(() => {});
      db.aiSessions.clear().catch(() => {});
    }
  }

  /**
   * Direito de Eliminação Total (Art. 18, VI da LGPD):
   * Remove todos os dados locais do PresCMed (localStorage + IndexedDB Dexie v4).
   */
  async eraseAllLocalData(): Promise<void> {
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
        ]);
      } catch (err) {
        console.warn("[LGPD] Aviso ao limpar tabelas do IndexedDB:", err);
      }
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
