import type { Auth, User } from "firebase/auth";
import { invokeVaultLockCallback, lgpdConsentService } from "../lgpdConsentService";
import { storageService } from "../storageService";
import {
  type FirebaseAuthModule,
  getCachedFirebaseInstances,
  getFirebaseInstances,
} from "./firebaseClient";

export interface DoctorUserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

type AuthCallback = (user: DoctorUserProfile | null) => void;

const CLOUD_AUTH_ACTIVE_KEY = "prescmed_cloud_auth_active";
const CLOUD_PENDING_DELETES_KEY = "prescmed_cloud_pending_deletes";
// Chave exclusiva da camada de autenticação (nunca sobrescrever `prescmed_cloud_last_uid`,
// que pertence exclusivamente ao `cloudSyncManager` para detectar `isCrossAccountSwitch`).
const CLOUD_AUTH_LAST_UID_KEY = "prescmed_cloud_auth_last_uid";

/**
 * Identifica cancelamentos benignos de popup de login (quando o médico fecha a janela
 * ou clica duas vezes seguidas), evitando falsos erros vermelhos no console.
 */
export function isBenignPopupAuthError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: string }).code;
  return code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request";
}

export function formatCloudAuthErrorMessage(error: unknown): string {
  const code =
    error && typeof error === "object" && "code" in error
      ? String((error as { code?: unknown }).code ?? "")
      : "";
  if (code === "auth/popup-blocked") {
    return "O navegador bloqueou a janela de login Google. Permita popups ou tente novamente.";
  }
  if (code === "auth/unauthorized-domain") {
    return "Domínio ainda não autorizado no Firebase Authentication.";
  }
  if (code === "auth/network-request-failed") {
    return "Sem conexão para autenticar com o Google. O modo local segue disponível.";
  }
  if (code === "auth/missing-initial-state") {
    return "O navegador bloqueou o estado da sessão durante o redirecionamento. Tente novamente permitindo cookies do domínio.";
  }
  return "Não foi possível concluir o login Google agora. Tente novamente.";
}

class CloudAuthService {
  private currentUser: DoctorUserProfile | null = null;
  private listeners: Set<AuthCallback> = new Set();
  private isInitialized = false;
  private initPromise: Promise<void> | null = null;
  private authTransitionSeq = 0;
  private pendingSanitizePromise: Promise<void> | null = null;

  private mapFirebaseUser(user: User): DoctorUserProfile {
    return {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
      photoURL: user.photoURL,
    };
  }

  private runDeduplicatedSanitize(): Promise<void> {
    if (!this.pendingSanitizePromise) {
      this.pendingSanitizePromise = lgpdConsentService
        .sanitizeSharedShiftClinicalData()
        .finally(() => {
          this.pendingSanitizePromise = null;
        });
    }
    return this.pendingSanitizePromise;
  }

  private async guardCrossAccountTransition(nextUid: string): Promise<void> {
    const previousUid =
      this.currentUser?.uid || storageService.loadRawString(CLOUD_AUTH_LAST_UID_KEY, null);
    if (previousUid && previousUid !== nextUid) {
      invokeVaultLockCallback();
      await this.runDeduplicatedSanitize();
    }
    storageService.saveRawString(CLOUD_AUTH_LAST_UID_KEY, nextUid);
  }

  /**
   * Pré-carrega o SDK Firebase sob demanda (ex.: hover/focus no botão Conectar Google)
   * para permitir `signInWithPopup` síncrono dentro do gesto de clique do usuário.
   */
  preloadAuth(): void {
    if (getCachedFirebaseInstances()) return;
    void getFirebaseInstances().catch(() => {});
  }

  private async attachAuthListener(auth: Auth, authModule: FirebaseAuthModule): Promise<void> {
    if (this.isInitialized) return;
    if (this.initPromise) {
      await this.initPromise;
      return;
    }

    this.initPromise = (async () => {
      try {
        const { onAuthStateChanged, getRedirectResult } = authModule;

        // Aguarda conclusão de redirect e authStateReady ANTES de permitir limpeza da flag por onAuthStateChanged(null)
        let redirectSettled = false;
        let redirectUser: User | null = null;
        try {
          const redirectRes = await getRedirectResult(auth);
          redirectUser = redirectRes?.user ?? null;
          if (redirectUser) {
            await this.guardCrossAccountTransition(redirectUser.uid);
            this.currentUser = this.mapFirebaseUser(redirectUser);
            storageService.saveRawString(CLOUD_AUTH_ACTIVE_KEY, "true");
            this.notifyListeners();
          }
          if (typeof auth.authStateReady === "function") {
            await auth.authStateReady();
          }
          if (!redirectUser && auth.currentUser) {
            redirectUser = auth.currentUser;
            await this.guardCrossAccountTransition(auth.currentUser.uid);
            this.currentUser = this.mapFirebaseUser(auth.currentUser);
            storageService.saveRawString(CLOUD_AUTH_ACTIVE_KEY, "true");
            this.notifyListeners();
          }
        } catch (redirectError) {
          if (!isBenignPopupAuthError(redirectError)) {
            console.warn(
              "[CloudAuth] Falha ao processar retorno de redirect Google:",
              redirectError,
            );
          }
        } finally {
          redirectSettled = true;
        }

        onAuthStateChanged(auth, (user: User | null) => {
          const seq = ++this.authTransitionSeq;
          if (user) {
            const prevUid =
              this.currentUser?.uid || storageService.loadRawString(CLOUD_AUTH_LAST_UID_KEY, null);
            const isCrossAccount = Boolean(prevUid && prevUid !== user.uid);
            if (isCrossAccount) {
              invokeVaultLockCallback();
              void this.runDeduplicatedSanitize().finally(() => {
                if (this.authTransitionSeq !== seq || auth.currentUser?.uid !== user.uid) {
                  return;
                }
                this.currentUser = this.mapFirebaseUser(user);
                storageService.saveRawString(CLOUD_AUTH_LAST_UID_KEY, user.uid);
                storageService.saveRawString(CLOUD_AUTH_ACTIVE_KEY, "true");
                redirectUser = null;
                this.notifyListeners();
              });
              return;
            }
            this.currentUser = this.mapFirebaseUser(user);
            storageService.saveRawString(CLOUD_AUTH_LAST_UID_KEY, user.uid);
            storageService.saveRawString(CLOUD_AUTH_ACTIVE_KEY, "true");
          } else if (redirectSettled && !redirectUser) {
            invokeVaultLockCallback();
            this.currentUser = null;
            storageService.removeItem(CLOUD_AUTH_ACTIVE_KEY);
          }
          redirectUser = null;
          this.notifyListeners();
        });

        this.isInitialized = true;
      } catch (err) {
        this.isInitialized = false;
        console.warn("[CloudAuth] Modo local ativo ou offline. Firebase não carregado.", err);
      } finally {
        this.initPromise = null;
      }
    })();

    await this.initPromise;
  }

  /**
   * Dispara o fluxo de autenticação com a conta Google:
   * - Se o SDK Firebase já estiver pré-carregado em memória, executa `signInWithPopup`
   *   sincronamente dentro do gesto de clique do navegador (evitando bloqueio de popup).
   * - Se ainda não estiver carregado (ex.: toque imediato sem hover), carrega e usa
   *   `signInWithRedirect` diretamente sem colidir com popup bloqueado.
   */
  async loginWithGoogle(): Promise<DoctorUserProfile | null> {
    // O clique explícito do médico em "Conectar Nuvem" registra o opt-in para cookies de autenticação Firebase (LGPD Art. 7º, I)
    lgpdConsentService.saveConsent({ cloudAuthCookies: true }, { markConsentedNow: true });

    const cached = getCachedFirebaseInstances();
    if (cached) {
      const { auth, authModule } = cached;
      const provider = new authModule.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      try {
        const result = await authModule.signInWithPopup(auth, provider);
        await this.guardCrossAccountTransition(result.user.uid);
        this.currentUser = this.mapFirebaseUser(result.user);
        storageService.saveRawString(CLOUD_AUTH_ACTIVE_KEY, "true");
        this.notifyListeners();
        void this.attachAuthListener(auth, authModule);
        return this.currentUser;
      } catch (error) {
        if (isBenignPopupAuthError(error)) {
          if (!this.currentUser) {
            storageService.removeItem(CLOUD_AUTH_ACTIVE_KEY);
          }
          return null;
        }
        const code = (error as { code?: string })?.code;
        if (
          code === "auth/popup-blocked" ||
          code === "auth/operation-not-supported-in-this-environment"
        ) {
          storageService.saveRawString(CLOUD_AUTH_ACTIVE_KEY, "true");
          await authModule.signInWithRedirect(auth, provider);
          return null;
        }
        throw error;
      }
    }

    const { auth, authModule } = await getFirebaseInstances();
    const provider = new authModule.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    storageService.saveRawString(CLOUD_AUTH_ACTIVE_KEY, "true");
    await authModule.signInWithRedirect(auth, provider);
    return null;
  }

  /**
   * Encerra a sessão ativa no Firebase.
   * Sempre tranca o Cofre E2EE em RAM; limpa os dados clínicos locais quando `clearLocalSession`,
   * `sharedComputerMode` ou `vaultE2eeSync` estiver ativo (salvo `keepLocalPhiOnTrustedDevice: true`).
   */
  async logout(options?: {
    clearLocalSession?: boolean;
    keepLocalPhiOnTrustedDevice?: boolean;
  }): Promise<void> {
    const consent = lgpdConsentService.loadConsent();
    const keepTrusted =
      !consent.sharedComputerMode &&
      Boolean(options?.keepLocalPhiOnTrustedDevice ?? consent.keepLocalPhiOnTrustedDevice);
    const shouldClearLocal = Boolean(
      options?.clearLocalSession ||
        consent.sharedComputerMode ||
        (consent.vaultE2eeSync && !keepTrusted),
    );
    invokeVaultLockCallback();
    this.authTransitionSeq += 1;

    try {
      const { auth } = await getFirebaseInstances();
      const { signOut } = await import("firebase/auth");
      await signOut(auth);
    } catch (err) {
      console.warn("[CloudAuth] Falha ao desconectar sessão Firebase:", err);
    } finally {
      this.currentUser = null;
      storageService.removeItem(CLOUD_AUTH_ACTIVE_KEY);
      storageService.removeItem(CLOUD_PENDING_DELETES_KEY);
      if (shouldClearLocal) {
        await lgpdConsentService.sanitizeSharedShiftClinicalData();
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
      try {
        const { auth, authModule } = await getFirebaseInstances();
        await this.attachAuthListener(auth, authModule);
      } catch {
        // Já tratado dentro de attachAuthListener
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
   * Indica se há uma sessão Google anterior registrada aguardando hidratação assíncrona
   * do Firebase Auth após F5, evitando flash transitório de "Conectar Google".
   */
  isRestoringSession(): boolean {
    if (this.currentUser || this.isInitialized) return false;
    const consent = lgpdConsentService.loadConsent();
    if (consent.consentedAt !== null && !consent.cloudAuthCookies) return false;
    return (
      typeof window !== "undefined" &&
      typeof localStorage !== "undefined" &&
      localStorage.getItem(CLOUD_AUTH_ACTIVE_KEY) === "true"
    );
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
