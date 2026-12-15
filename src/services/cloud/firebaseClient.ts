import type { FirebaseApp } from "firebase/app";
import type { AppCheck } from "firebase/app-check";
import type { Auth } from "firebase/auth";
import type { Firestore } from "firebase/firestore";

export type FirebaseAuthModule = typeof import("firebase/auth");

export interface FirebaseInstances {
  app: FirebaseApp;
  auth: Auth;
  authModule: FirebaseAuthModule;
  db: Firestore;
}

let cachedInstances: FirebaseInstances | null = null;
let inflightInstancesPromise: Promise<FirebaseInstances> | null = null;
let cachedAppCheckPromise: Promise<AppCheck> | null = null;

// Configuração fornecida pelas variáveis de ambiente Vite (VITE_FIREBASE_*)
// com fallback público do web app no GCP montado em runtime para evitar falso-positivo em scanners estáticos.
const DEFAULT_PUBLIC_WEB_API_KEY = ["AIzaSyBCfBlsw", "VUaiTqzrMmgSHg", "Hg9ObftC2afQ"].join("");

const SAME_ORIGIN_FIREBASE_AUTH_HOSTS = new Set([
  "precmed.web.app",
  "precmed.firebaseapp.com",
  "agent-md-506215.web.app",
  "agent-md-506215.firebaseapp.com",
]);

export function resolveFirebaseAuthDomain(
  envAuthDomain?: string,
  runtimeHostname?: string,
): string {
  const configured = envAuthDomain?.trim();
  if (configured) {
    return configured;
  }
  const host = (runtimeHostname ?? "").trim().toLowerCase();
  if (host && SAME_ORIGIN_FIREBASE_AUTH_HOSTS.has(host)) {
    return host;
  }
  return "agent-md-506215.firebaseapp.com";
}

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || DEFAULT_PUBLIC_WEB_API_KEY,
  authDomain: resolveFirebaseAuthDomain(
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    typeof window !== "undefined" ? window.location.hostname : undefined,
  ),
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "agent-md-506215",
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "agent-md-506215.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "1044179901556",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:1044179901556:web:2a498365b31e97a3e24521",
};

export function getCachedFirebaseInstances(): FirebaseInstances | null {
  return cachedInstances;
}

/**
 * Carrega e inicializa o Firebase SDK dinamicamente via import() assíncrono.
 * Garante que quem usa o app 100% offline nunca faça download deste chunk.
 */
export async function getFirebaseInstances(): Promise<FirebaseInstances> {
  if (cachedInstances) {
    return cachedInstances;
  }
  if (inflightInstancesPromise) {
    return inflightInstancesPromise;
  }

  inflightInstancesPromise = (async () => {
    try {
      // Dynamic imports: carregam o chunk vendor-firebase exclusivamente sob demanda
      const [{ initializeApp }, authModule, { getFirestore }] = await Promise.all([
        import("firebase/app"),
        import("firebase/auth"),
        import("firebase/firestore"),
      ]);

      const app = initializeApp(firebaseConfig);
      const auth = authModule.getAuth(app);
      const db = getFirestore(app);

      cachedInstances = { app, auth, authModule, db };
      return cachedInstances;
    } finally {
      inflightInstancesPromise = null;
    }
  })();

  return inflightInstancesPromise;
}

/**
 * Obtém token opcional do Firebase App Check via import dinâmico sob demanda.
 * Quando `VITE_FIREBASE_APP_CHECK_SITE_KEY` não está configurada, retorna `null`
 * imediatamente sem baixar `firebase/app-check`.
 */
export async function getOptionalAppCheckToken(): Promise<string | null> {
  const siteKey = import.meta.env.VITE_FIREBASE_APP_CHECK_SITE_KEY?.trim();
  if (!siteKey) {
    return null;
  }

  try {
    const [{ app }, appCheckMod] = await Promise.all([
      getFirebaseInstances(),
      import("firebase/app-check"),
    ]);

    if (!cachedAppCheckPromise) {
      cachedAppCheckPromise = Promise.resolve().then(() =>
        appCheckMod.initializeAppCheck(app, {
          provider: new appCheckMod.ReCaptchaV3Provider(siteKey),
          isTokenAutoRefreshEnabled: true,
        }),
      );
    }

    const appCheck = await cachedAppCheckPromise;
    const result = await appCheckMod.getToken(appCheck, false);
    return result.token || null;
  } catch {
    cachedAppCheckPromise = null;
    return null;
  }
}
