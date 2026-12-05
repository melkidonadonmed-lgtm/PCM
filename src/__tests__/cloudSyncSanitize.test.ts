import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { isBenignPopupAuthError } from "../services/cloud/cloudAuthService";
import {
  buildSyncableDoctorProfilePayload,
  cloudSyncManager,
  sanitizeForFirestore,
} from "../services/cloud/cloudSyncManager";
import { PresCMedDatabase } from "../services/db";
import type { DoctorProfile } from "../types";

describe("sanitizeForFirestore - Blindagem de Persistência na Nuvem", () => {
  it("rastreia exclusões pendentes (anti-ressurreição / Zombie Records) por coleção (PCM-SYNC-02)", () => {
    cloudSyncManager.recordPendingDelete("prescription_models", "model-zombie-1");
    cloudSyncManager.recordPendingDelete("work_contexts", "ctx-zombie-1");

    expect(cloudSyncManager.getPendingDeletedIds("prescription_models")).toContain(
      "model-zombie-1",
    );
    expect(cloudSyncManager.getPendingDeletedIds("work_contexts")).toContain("ctx-zombie-1");
  });

  it("deve remover recursivamente campos com valor undefined em objetos complexos", () => {
    const rawData = {
      id: "ctx-ubs",
      name: "USF Osvaldo Piana",
      cnes: undefined,
      rqe: undefined,
      updatedAt: 123456789,
      documentFormatting: {
        headerType: "custom_logo",
        showCnesOnHeader: false,
        secondaryLogoDataUrl: undefined,
      },
      tags: ["ubs", undefined, "sus"],
    };

    const clean = sanitizeForFirestore(rawData);

    expect(clean).toHaveProperty("id", "ctx-ubs");
    expect(clean).toHaveProperty("name", "USF Osvaldo Piana");
    expect(clean).toHaveProperty("updatedAt", 123456789);
    expect(clean).not.toHaveProperty("cnes");
    expect(clean).not.toHaveProperty("rqe");
    expect(clean.documentFormatting).toHaveProperty("headerType", "custom_logo");
    expect(clean.documentFormatting).not.toHaveProperty("secondaryLogoDataUrl");
    expect(clean.tags).toEqual(["ubs", undefined, "sus"]);
  });

  it("deve preservar tipos primitivos, strings vazias, números zero e booleanos false", () => {
    const data = {
      emptyStr: "",
      zeroNum: 0,
      boolFalse: false,
      nullVal: null,
    };

    const clean = sanitizeForFirestore(data);
    expect(clean).toEqual(data);
  });

  it("preserva as 3 tabelas Dexie em PresCMedDatabase sob ES2022 class fields (Onda 2B)", () => {
    const testDb = new PresCMedDatabase();
    expect(testDb.workContexts).toBeDefined();
    expect(testDb.workContexts.name).toBe("workContexts");
    expect(testDb.savedDocuments).toBeDefined();
    expect(testDb.savedDocuments.name).toBe("savedDocuments");
    expect(testDb.hospitalBeds).toBeDefined();
    expect(testDb.hospitalBeds.name).toBe("hospitalBeds");
    testDb.close();
  });

  it("valida que o Firebase JS SDK v13 exporta toda a superfície modular dinâmica usada por Auth e Firestore", async () => {
    const pkgPath = path.resolve(__dirname, "../../package.json");
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
    expect(String(pkg.dependencies.firebase)).toMatch(/^\^?13\./);

    const [appMod, authMod, firestoreMod] = await Promise.all([
      import("firebase/app"),
      import("firebase/auth"),
      import("firebase/firestore"),
    ]);

    expect(typeof appMod.initializeApp).toBe("function");
    for (const fn of [
      "getAuth",
      "GoogleAuthProvider",
      "signInWithPopup",
      "signInWithRedirect",
      "getRedirectResult",
      "onAuthStateChanged",
      "signOut",
    ] as const) {
      expect(typeof authMod[fn], `firebase/auth.${fn}`).toBe("function");
    }
    for (const fn of [
      "getFirestore",
      "collection",
      "doc",
      "getDoc",
      "getDocs",
      "setDoc",
      "writeBatch",
    ] as const) {
      expect(typeof firestoreMod[fn], `firebase/firestore.${fn}`).toBe("function");
    }
  });

  it("classifica erros benignos de popup Auth e bloqueia vazamento de dados de paciente no perfil sincronizável (LGPD)", () => {
    expect(isBenignPopupAuthError({ code: "auth/popup-closed-by-user" })).toBe(true);
    expect(isBenignPopupAuthError({ code: "auth/cancelled-popup-request" })).toBe(true);
    expect(isBenignPopupAuthError({ code: "auth/popup-blocked" })).toBe(false);
    expect(isBenignPopupAuthError(null)).toBe(false);
    expect(isBenignPopupAuthError(undefined)).toBe(false);
    expect(isBenignPopupAuthError({})).toBe(false);

    const adversarialPayload = buildSyncableDoctorProfilePayload({
      name: "Dra. Ana",
      crm: "123456",
      crmState: "SP",
      patientName: "Paciente Confidencial",
      cid10: "F32.9",
    } as unknown as Partial<DoctorProfile>);

    expect(adversarialPayload).toHaveProperty("name", "Dra. Ana");
    expect(adversarialPayload).not.toHaveProperty("patientName");
    expect(adversarialPayload).not.toHaveProperty("cid10");
  });
});
