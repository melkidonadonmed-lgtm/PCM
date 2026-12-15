import type { User } from "firebase/auth";
import { CLINICAL_SESSION_STORAGE_KEYS, lgpdConsentService } from "../lgpdConsentService";
import { storageService } from "../storageService";
import { getFirebaseInstances } from "./firebaseClient";

export interface DoctorUserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

type AuthCallback = (user: DoctorUserProfile | null) => void;

const CLOUD_AUTH_ACTIVE_KEY = "prescmed_cloud_auth_active";

/**
 * Identifica cancelamentos benignos de popup de login (quando o médico fecha a janela
 * ou clica duas vezes seguidas), evitando falsos erros vermelhos no console.
 */
export function isBenignPopupAuthError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: string }).code;
  return code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request";
}

class CloudAuthService {
  private currentUser: DoctorUserProfile | null = null;
  private listeners: Set<AuthCallback> = new Set();
  private isInitialized = false;

  /**
   * Dispara o fluxo de autenticação com a conta Google via Popup
   * (com fallback para Redirect caso popups estejam bloqueados pelo navegador).
   */
  async loginWithGoogle(): Promise<DoctorUserProfile | null> {
    // O clique explícito do médico em "Conectar Nuvem" registra o opt-in para cookies de autenticação Firebase (LGPD Art. 7º, I)
    lgpdConsentService.saveConsent({ cloudAuthCookies: true }, { markConsentedNow: true });

    const { auth } = await getFirebaseInstances();
    const { GoogleAuthProvider, signInWithPopup, signInWithRedirect } = await import(
      "firebase/auth"
    );

    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });

    try {
      const result = await signInWithPopup(auth, provider);
      const user = result.user;

      this.currentUser = {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        photoURL: user.photoURL,
      };

      storageService.saveRawString(CLOUD_AUTH_ACTIVE_KEY, "true");

      this.notifyListeners();
      return this.currentUser;
    } catch (error) {
      if (isBenignPopupAuthError(error)) {
        return null;
      }

      const code = (error as { code?: string })?.code;
      if (
        code === "auth/popup-blocked" ||
        code === "auth/operation-not-supported-in-this-environment"
      ) {
        storageService.saveRawString(CLOUD_AUTH_ACTIVE_KEY, "true");
        await signInWithRedirect(auth, provider);
        return null;
      }

      throw error;
    }
  }

  /**
   * Encerra a sessão ativa no Firebase.
   * Quando `options.clearLocalSession` for verdadeiro (ex.: encerramento de plantão em computador compartilhado),
   * higieniza também os dados de paciente, receita e rascunhos clínicos no `localStorage`.
   */
  async logout(options?: { clearLocalSession?: boolean }): Promise<void> {
    try {
      const { auth } = await getFirebaseInstances();
      const { signOut } = await import("firebase/auth");
      await signOut(auth);
    } catch (err) {
      console.warn("[CloudAuth] Falha ao desconectar sessão Firebase:", err);
    } finally {
      this.currentUser = null;
      storageService.removeItem(CLOUD_AUTH_ACTIVE_KEY);
      if (options?.clearLocalSession) {
        CLINICAL_SESSION_STORAGE_KEYS.forEach((key) => {
          storageService.removeItem(key);
        });
      }
      this.notifyListeners();
    }
  }

  /**
   * Inscreve a interface para escutar mudanças no estado do usuário.
   * Se o usuário nunca tiver logado ou tiver desativado cookies de nuvem na LGPD,
   * não baixa o chunk do Firebase no boot.
   */
  async subscribe(callback: AuthCallback): Promise<() => void> {
    this.listeners.add(callback);
    callback(this.currentUser);

    const consent = lgpdConsentService.loadConsent();
    const isCloudBlockedByLgpd = consent.consentedAt !== null && !consent.cloudAuthCookies;
    if (isCloudBlockedByLgpd) {
      storageService.removeItem(CLOUD_AUTH_ACTIVE_KEY);
      return () => {
        this.listeners.delete(callback);
      };
    }

    const hasPreviousSession =
      typeof window !== "undefined" && localStorage.getItem(CLOUD_AUTH_ACTIVE_KEY) === "true";

    if (!this.isInitialized && hasPreviousSession) {
      this.isInitialized = true;
      try {
        const { auth } = await getFirebaseInstances();
        const { onAuthStateChanged, getRedirectResult } = await import("firebase/auth");

        getRedirectResult(auth).catch(() => {});

        onAuthStateChanged(auth, (user: User | null) => {
          if (user) {
            this.currentUser = {
              uid: user.uid,
              email: user.email,
              displayName: user.displayName,
              photoURL: user.photoURL,
            };
          } else {
            this.currentUser = null;
            storageService.removeItem(CLOUD_AUTH_ACTIVE_KEY);
          }
          this.notifyListeners();
        });
      } catch (err) {
        console.warn("[CloudAuth] Modo local ativo ou offline. Firebase não carregado.");
      }
    }

    return () => {
      this.listeners.delete(callback);
    };
  }

  getCurrentUser(): DoctorUserProfile | null {
    return this.currentUser;
  }

  /**
   * Retorna o Firebase ID Token do usuário autenticado sem carregar o SDK Firebase
   * quando o médico está operando offline/sem login.
   */
  async getIdToken(forceRefresh = false): Promise<string | null> {
    if (!this.currentUser) {
      return null;
    }
    try {
      const { auth } = await getFirebaseInstances();
      if (!auth.currentUser) {
        return null;
      }
      return await auth.currentUser.getIdToken(forceRefresh);
    } catch {
      return null;
    }
  }

  private notifyListeners(): void {
    this.listeners.forEach((cb) => {
      cb(this.currentUser);
    });
  }
}

export const cloudAuthService = new CloudAuthService();
