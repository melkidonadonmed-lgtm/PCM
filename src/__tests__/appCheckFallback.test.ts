import { afterEach, describe, expect, it, vi } from "vitest";
import { createApiClient } from "../services/api/apiClient";

const mockInitializeApp = vi.fn(() => ({ name: "mock-app" }));
const mockGetAuth = vi.fn(() => ({}));
const mockGetFirestore = vi.fn(() => ({}));
const mockInitializeAppCheck = vi.fn();
const mockGetToken = vi.fn();

vi.mock("firebase/app", () => ({
  initializeApp: mockInitializeApp,
}));
vi.mock("firebase/auth", () => ({
  getAuth: mockGetAuth,
}));
vi.mock("firebase/firestore", () => ({
  getFirestore: mockGetFirestore,
}));
vi.mock("firebase/app-check", () => ({
  ReCaptchaV3Provider: class MockReCaptchaV3Provider {
    siteKey: string;
    constructor(siteKey: string) {
      this.siteKey = siteKey;
    }
  },
  initializeAppCheck: mockInitializeAppCheck,
  getToken: mockGetToken,
}));

describe("Item 11 — Firebase App Check opcional (happy path + fallback resiliente em falha de reCAPTCHA)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    mockInitializeApp.mockClear();
    mockInitializeAppCheck.mockReset();
    mockGetToken.mockReset();
  });

  it("retorna token e reutiliza instância App Check quando VITE_FIREBASE_APP_CHECK_SITE_KEY está configurada", async () => {
    vi.stubEnv("VITE_FIREBASE_APP_CHECK_SITE_KEY", "site-key-test-123");
    mockInitializeAppCheck.mockReturnValue({ appCheckId: "ac-1" });
    mockGetToken.mockResolvedValue({ token: "appcheck-live-token" });

    const { getOptionalAppCheckToken } = await import("../services/cloud/firebaseClient");
    const token1 = await getOptionalAppCheckToken();
    const token2 = await getOptionalAppCheckToken();

    expect(token1).toBe("appcheck-live-token");
    expect(token2).toBe("appcheck-live-token");
    expect(mockInitializeAppCheck).toHaveBeenCalledTimes(1);
    expect(mockGetToken).toHaveBeenCalledTimes(2);
  });

  it("retorna null sem rejeitar quando reCAPTCHA/getToken falha, reseta cache para retry e mantém apiClient funcional", async () => {
    vi.stubEnv("VITE_FIREBASE_APP_CHECK_SITE_KEY", "site-key-blocked");
    mockInitializeAppCheck
      .mockReturnValueOnce({ appCheckId: "ac-fail" })
      .mockReturnValueOnce({ appCheckId: "ac-recovered" });
    mockGetToken
      .mockRejectedValueOnce(new Error("reCAPTCHA blocked by extension"))
      .mockResolvedValueOnce({ token: "appcheck-recovered-token" });

    const { getOptionalAppCheckToken } = await import("../services/cloud/firebaseClient");

    // 1ª chamada: falha do reCAPTCHA retorna null limpo e reseta cache
    await expect(getOptionalAppCheckToken()).resolves.toBeNull();

    // 2ª chamada: após reset do cache, reinicializa e obtém token com sucesso
    await expect(getOptionalAppCheckToken()).resolves.toBe("appcheck-recovered-token");
    expect(mockInitializeAppCheck).toHaveBeenCalledTimes(2);

    // apiClient também sobrevive se getAppCheckToken customizado rejeitar
    const capturedHeaders: Headers[] = [];
    const client = createApiClient({
      baseUrl: "https://api.prescmed.test",
      fetchFn: async (_input, init) => {
        capturedHeaders.push(new Headers(init?.headers));
        return new Response(
          JSON.stringify({
            planTier: "free",
            monthlyRequestsUsed: 0,
            monthlyRequestLimit: 50,
            dailyGroundingUsed: 0,
            dailyGroundingLimit: 10,
            maxUploadBytes: 15 * 1024 * 1024,
            maxAudioSeconds: 120,
            resetAtIso: "2027-01-01T00:00:00.000Z",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      },
      getIdToken: async () => "id-token-ok",
      getAiConsentGranted: () => true,
      getAppCheckToken: async () => {
        throw new Error("Blocked reCAPTCHA");
      },
      isOnline: () => true,
    });

    const ent = await client.getEntitlements();
    expect(ent.planTier).toBe("free");
    expect(capturedHeaders[0]?.get("X-Firebase-AppCheck")).toBeNull();
    expect(capturedHeaders[0]?.get("Authorization")).toBe("Bearer id-token-ok");
  });
});
