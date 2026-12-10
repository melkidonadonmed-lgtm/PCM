import { type App, getApps, initializeApp } from "firebase-admin/app";
import { getAppCheck } from "firebase-admin/app-check";
import { getAuth } from "firebase-admin/auth";
import { type Firestore, getFirestore } from "firebase-admin/firestore";

export interface DecodedAuthUser {
  uid: string;
  email_verified?: boolean;
}

export interface AuthVerifier {
  verifyIdToken(token: string, checkRevoked: boolean): Promise<DecodedAuthUser>;
}

export interface AppCheckVerifier {
  verifyToken(token: string): Promise<{ appId: string }>;
}

export interface FirebaseAdminServices {
  app: App;
  authVerifier: AuthVerifier;
  appCheckVerifier: AppCheckVerifier;
  firestore: Firestore;
}

let cachedServices: FirebaseAdminServices | null = null;

/**
 * Inicializa o Firebase Admin SDK sob demanda para validação de Auth, App Check e Firestore.
 */
export function getFirebaseAdminServices(projectId: string): FirebaseAdminServices {
  if (cachedServices) {
    return cachedServices;
  }

  const existing = getApps();
  const app = existing.length > 0 ? existing[0] : initializeApp({ projectId });
  const auth = getAuth(app);
  const appCheck = getAppCheck(app);
  const firestore = getFirestore(app);

  cachedServices = {
    app,
    authVerifier: {
      verifyIdToken: async (token: string, checkRevoked: boolean) => {
        const decoded = await auth.verifyIdToken(token, checkRevoked);
        return {
          uid: decoded.uid,
          email_verified: decoded.email_verified,
        };
      },
    },
    appCheckVerifier: {
      verifyToken: async (token: string) => {
        const res = await appCheck.verifyToken(token);
        return { appId: res.appId };
      },
    },
    firestore,
  };

  return cachedServices;
}
