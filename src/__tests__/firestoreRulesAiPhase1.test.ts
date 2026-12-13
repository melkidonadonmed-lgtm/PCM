import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  AI_LIMITS,
  CERTIFICATE_PERIOD_OPTIONS,
  type ReferralDraftData,
} from "../../shared/contracts/ai";
import {
  isIgnoredFromPwaPrecache,
  PWA_WORKBOX_GLOB_IGNORES,
  resolvePwaManualChunk,
} from "../../vite.config";

describe("Etapa 0 — Firestore Rules, Contratos A2UI & Isolamento PWA", () => {
  it("fecha escrita no documento raiz /users/{userId}, protege ai_usage e entitlements e separa get/list em coleções listadas", () => {
    const rules = fs.readFileSync(path.resolve(process.cwd(), "firestore.rules"), "utf8");

    // Invariantes preservados para sync de configurações e perfil médico
    expect(rules).toContain("isValidDoctorProfileDoc");
    expect(rules).toContain("profileId == 'doctor'");
    expect(rules).toContain("isValidWorkContextDoc");
    expect(rules).toContain("isValidPrescriptionModelDoc");
    expect(rules).toContain("data.isTemplate == true || data._deleted == true");
    expect(rules).toContain("hasOnly([");

    // Documento raiz /users/{userId} nunca pode aceitar escrita do cliente
    expect(rules).not.toMatch(/match\s+\/users\/\{userId\}\s*\{\s*allow\s+read,\s*write/);
    expect(rules).toMatch(
      /match\s+\/users\/\{userId\}\s*\{[\s\S]*allow\s+read:\s*if\s+isAuthenticatedOwner\(userId\);[\s\S]*allow\s+write:\s*if\s+false;/,
    );

    // work_contexts e prescription_models: list separado de get/delete para compatibilidade com getDocs()
    expect(rules).toMatch(
      /match\s+\/work_contexts\/\{contextId\}\s*\{[\s\S]*allow\s+get,\s*delete:\s*if\s+isAuthenticatedOwner\(userId\)\s*&&\s*isValidId\(contextId\);[\s\S]*allow\s+list:\s*if\s+isAuthenticatedOwner\(userId\);/,
    );
    expect(rules).toMatch(
      /match\s+\/prescription_models\/\{modelId\}\s*\{[\s\S]*allow\s+get,\s*delete:\s*if\s+isAuthenticatedOwner\(userId\)\s*&&\s*isValidId\(modelId\);[\s\S]*allow\s+list:\s*if\s+isAuthenticatedOwner\(userId\);/,
    );

    // ai_usage e entitlements: leitura restrita ao dono e escrita proibida (somente Admin SDK)
    expect(rules).toMatch(
      /match\s+\/ai_usage\/\{periodKey\}\s*\{[\s\S]*allow\s+get:\s*if\s+isAuthenticatedOwner\(userId\)\s*&&\s*periodKey\.matches\('\^\[0-9\]\{4\}-\[0-9\]\{2\}\$'\)[\s\S]*allow\s+list:\s*if\s+isAuthenticatedOwner\(userId\);[\s\S]*allow\s+write:\s*if\s+false;/,
    );
    expect(rules).toMatch(
      /match\s+\/entitlements\/\{docId\}\s*\{[\s\S]*docId\s*==\s*'current'[\s\S]*allow\s+write:\s*if\s+false;/,
    );

    // Zero PHI em nuvem na Fase 1: não existem blocos allow para sessões de chat ou leitos
    expect(rules).not.toMatch(/match\s+\/ai_sessions\b/);
    expect(rules).not.toMatch(/match\s+\/hospital_beds\b/);
  });

  it("mantém limites seguros, enum canônico em shared/contracts/ai.ts e isola chunk ai-assistant fora do precache PWA", () => {
    expect(AI_LIMITS.MAX_UPLOAD_BYTES).toBeLessThanOrEqual(15 * 1024 * 1024);
    expect(AI_LIMITS.MAX_DOCX_UNCOMPRESSED_BYTES).toBeLessThanOrEqual(20 * 1024 * 1024);
    expect(AI_LIMITS.MAX_AUDIO_BYTES).toBeLessThanOrEqual(10 * 1024 * 1024);
    expect(AI_LIMITS.MAX_HISTORY_TURNS).toBeLessThanOrEqual(10);
    expect(CERTIFICATE_PERIOD_OPTIONS).toHaveLength(6);

    const refPriority: ReferralDraftData["priority"] = "eletivo";
    expect(refPriority).toBe("eletivo");

    expect(PWA_WORKBOX_GLOB_IGNORES).toContain("**/ai-assistant-*.js");
    expect(PWA_WORKBOX_GLOB_IGNORES).toContain("**/ai-assistant-*.css");
    expect(isIgnoredFromPwaPrecache("assets/ai-assistant-xyz123.js")).toBe(true);
    expect(isIgnoredFromPwaPrecache("assets/ai-assistant-xyz123.css")).toBe(true);
    expect(isIgnoredFromPwaPrecache("../ai-assistant-xyz123.js")).toBe(false);
    expect(isIgnoredFromPwaPrecache("assets/vendor-pdf-canvas-xyz123.js")).toBe(false);

    expect(resolvePwaManualChunk("/app/src/components/ai/AiDrawer.tsx")).toBe("ai-assistant");
    expect(resolvePwaManualChunk("C:\\repo\\src\\utils\\ai\\a2uiClinicalValidator.ts")).toBe(
      "ai-assistant",
    );
    expect(resolvePwaManualChunk("/app/src/services/api/apiClient.ts")).toBe("ai-assistant");
    expect(resolvePwaManualChunk("/app/src/styles/ai-acrylic.css")).toBe("ai-assistant");
    expect(resolvePwaManualChunk("/app/src/components/ai_legacy/Foo.tsx")).toBeUndefined();
  });
});
