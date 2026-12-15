import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { VaultSyncStatusPill } from "../components/vault/VaultSyncStatusPill";
import type {
  ClinicalEncounterEntity,
  HospitalBedPatientRecord,
} from "../core/domain/clinicalEntities";
import { dispatchVaultOutboxChangedEvent } from "../hooks/patientEncounterEventBus";
import {
  invokeVaultLockCallback,
  lgpdConsentService,
  VAULT_STATE_STORAGE_KEY,
} from "../services/lgpdConsentService";
import { startVaultAutoSyncController } from "../services/vault/vaultAutoSyncController";
import {
  decryptVaultRecord,
  encryptVaultRecord,
  initializeNewVaultEnvelope,
  parseAndValidateRecoveryKey,
  rotateVaultPassphrase,
  unlockVaultWithPassphrase,
  unlockVaultWithRecoveryKey,
  VAULT_PBKDF2_ITERATIONS,
} from "../services/vault/vaultCrypto";
import {
  mergeRemoteHospitalBed,
  reconcileRemoteEncounter,
} from "../services/vault/vaultMergeHelpers";
import { vaultSessionManager } from "../services/vault/vaultSessionManager";
import { createEmptyHospitalBedRecord } from "../utils/hospital/hospitalMultimodalIngestor";

describe("PresCMed v3 Wave 4 — Vault Crypto E2EE Zero-Knowledge & Firestore Rules", () => {
  it("exige PBKDF2-SHA-256 >= 600.000 iterações e gera DEK non-extractable em RAM", async () => {
    expect(VAULT_PBKDF2_ITERATIONS).toBe(600_000);

    const env = await initializeNewVaultEnvelope({
      uid: "doc-uid-1",
      passphrase: "SenhaSuperForte@2026!",
      iterations: VAULT_PBKDF2_ITERATIONS,
    });

    await expect(crypto.subtle.exportKey("raw", env.nonExtractableDek)).rejects.toThrow();

    const samplePayload = { id: "pat-1", name: "Paciente Teste", allergies: ["Dipirona"] };
    const encrypted = await encryptVaultRecord({
      dek: env.nonExtractableDek,
      uid: "doc-uid-1",
      entityType: "patient",
      entityId: "pat-1",
      schemaVersion: 1,
      payload: samplePayload,
    });
    expect(encrypted.ct).toMatch(/^[A-Za-z0-9+/=]+$/);
    expect(encrypted.ct).not.toContain("Paciente Teste");

    const decrypted = await decryptVaultRecord<typeof samplePayload>({
      dek: env.nonExtractableDek,
      uid: "doc-uid-1",
      entityType: "patient",
      entityId: "pat-1",
      schemaVersion: 1,
      iv: encrypted.iv,
      ct: encrypted.ct,
    });
    expect(decrypted).toEqual(samplePayload);

    // Tamper AAD (outro entityId) deve falhar autenticação AES-GCM
    await expect(
      decryptVaultRecord({
        dek: env.nonExtractableDek,
        uid: "doc-uid-1",
        entityType: "patient",
        entityId: "pat-2",
        schemaVersion: 1,
        iv: encrypted.iv,
        ct: encrypted.ct,
      }),
    ).rejects.toThrow();
  });

  it("rejeita senha errada com mensagem amigável PT-BR, bloqueia UID cruzado, valida bounds de iterations e trailing bits Crockford", async () => {
    const env = await initializeNewVaultEnvelope({
      uid: "doc-uid-1",
      passphrase: "SenhaCorreta@2026!",
      iterations: VAULT_PBKDF2_ITERATIONS,
    });

    // Senha errada deve lançar mensagem clara PT-BR (nunca OperationError vazio)
    await expect(
      unlockVaultWithPassphrase(env.metaConfig, "doc-uid-1", "SenhaErrada!"),
    ).rejects.toThrow(/Senha-mestra incorreta/);

    // Iterations fora dos limites [600_000, 5_000_000] ou não-inteiro devem ser rejeitados
    await expect(
      unlockVaultWithPassphrase(
        { ...env.metaConfig, iterations: 5_000 },
        "doc-uid-1",
        "SenhaCorreta@2026!",
      ),
    ).rejects.toThrow(/iterações PBKDF2/i);
    await expect(
      unlockVaultWithPassphrase(
        { ...env.metaConfig, iterations: 10_000_000 },
        "doc-uid-1",
        "SenhaCorreta@2026!",
      ),
    ).rejects.toThrow(/iterações PBKDF2/i);
    await expect(
      unlockVaultWithPassphrase(
        { ...env.metaConfig, iterations: 600_000.5 },
        "doc-uid-1",
        "SenhaCorreta@2026!",
      ),
    ).rejects.toThrow(/iterações PBKDF2/i);

    await expect(
      unlockVaultWithPassphrase(env.metaConfig, "doc-uid-outro", "SenhaCorreta@2026!"),
    ).rejects.toThrow(/UID/);

    const recoveredDek = await unlockVaultWithRecoveryKey(
      env.metaConfig,
      "doc-uid-1",
      env.recoveryKeyFormatted,
    );
    await expect(crypto.subtle.exportKey("raw", recoveredDek)).rejects.toThrow();

    // Outra Recovery Key válida (checksum válido, mas de outro cofre) deve retornar erro PT-BR claro
    const otherEnv = await initializeNewVaultEnvelope({
      uid: "doc-uid-1",
      passphrase: "OutraSenha@2026!",
      iterations: VAULT_PBKDF2_ITERATIONS,
    });
    await expect(
      unlockVaultWithRecoveryKey(env.metaConfig, "doc-uid-1", otherEnv.recoveryKeyFormatted),
    ).rejects.toThrow(/Chave de Recuperação incorreta ou incompatível/);

    // Alterar 1 caractere inicial da Recovery Key invalida checksum deterministicamente
    const mutatedChar = env.recoveryKeyFormatted[0] === "A" ? "B" : "A";
    const badRecoveryKey = `${mutatedChar}${env.recoveryKeyFormatted.slice(1)}`;
    expect(await parseAndValidateRecoveryKey(badRecoveryKey)).toBeNull();
    await expect(
      unlockVaultWithRecoveryKey(env.metaConfig, "doc-uid-1", badRecoveryKey),
    ).rejects.toThrow();

    // Alterar trailing bits não-canônicos no 55º caractere Crockford (mesmos 34 bytes, mas 3 bits finais != 0) deve ser rejeitado
    const alphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
    const clean = env.recoveryKeyFormatted.replace(/-/g, "");
    expect(clean.length).toBe(55);
    const lastIdx = alphabet.indexOf(clean[54]);
    expect(lastIdx % 8).toBe(0);
    const nonCanonicalLastChar = alphabet[lastIdx + 1];
    const nonCanonicalKey = `${clean.slice(0, 54)}${nonCanonicalLastChar}`;
    expect(await parseAndValidateRecoveryKey(nonCanonicalKey)).toBeNull();
  });

  it("permite rotacionar senha-mestra via Chave de Recuperação preservando DEK, createdAt e wrappedDekRecovery", async () => {
    const uid = "doc-rotate-1";
    const env = await initializeNewVaultEnvelope({
      uid,
      passphrase: "SenhaAntiga@2026!",
      iterations: VAULT_PBKDF2_ITERATIONS,
    });

    const record = await encryptVaultRecord({
      dek: env.nonExtractableDek,
      uid,
      entityType: "patient",
      entityId: "pat-rot",
      schemaVersion: 1,
      payload: { id: "pat-rot", name: "Carlos Rotação" },
    });

    const rotated = await rotateVaultPassphrase(
      env.metaConfig,
      uid,
      env.recoveryKeyFormatted,
      "NovaSenhaForte@2027!",
    );

    expect(rotated.metaConfig.createdAt).toBe(env.metaConfig.createdAt);
    expect(rotated.metaConfig.wrappedDekRecovery).toEqual(env.metaConfig.wrappedDekRecovery);
    expect(rotated.metaConfig.salt).not.toBe(env.metaConfig.salt);
    expect(rotated.metaConfig.iterations).toBe(VAULT_PBKDF2_ITERATIONS);
    await expect(crypto.subtle.exportKey("raw", rotated.nonExtractableDek)).rejects.toThrow();

    // Senha antiga não funciona mais; nova senha desbloqueia e decifra blobs anteriores
    await expect(
      unlockVaultWithPassphrase(rotated.metaConfig, uid, "SenhaAntiga@2026!"),
    ).rejects.toThrow(/Senha-mestra incorreta/);

    const unlockedNew = await unlockVaultWithPassphrase(
      rotated.metaConfig,
      uid,
      "NovaSenhaForte@2027!",
    );
    const decrypted = await decryptVaultRecord<{ id: string; name: string }>({
      dek: unlockedNew,
      uid,
      entityType: "patient",
      entityId: "pat-rot",
      schemaVersion: 1,
      iv: record.iv,
      ct: record.ct,
    });
    expect(decrypted.name).toBe("Carlos Rotação");
  });

  it("impõe regras estritas zero-knowledge, Base64 em iv/salt, ct >= 24, prefixo blobId e imutabilidade em firestore.rules", () => {
    const rulesPath = path.resolve(process.cwd(), "firestore.rules");
    const rules = fs.readFileSync(rulesPath, "utf8");

    expect(rules).toContain("match /vault_meta/{docId}");
    expect(rules).toContain("match /vault_blobs/{blobId}");
    expect(rules).toContain("data.iterations >= 600000");
    expect(rules).toContain("data.kdf == 'pbkdf2-sha256'");
    expect(rules).toContain("data.vaultOwnerUid == uid");
    expect(rules).toContain("data.serverUpdatedAt == request.time");
    expect(rules).toContain("data.entityType in ['patient', 'encounter', 'hospital_bed']");
    expect(rules).toContain("data.ct.matches('^[A-Za-z0-9+/=]+$')");
    expect(rules).toContain("data.ct.size() >= 24");
    expect(rules).toContain("data.ct.size() <= 900000");
    expect(rules).toContain("obj.iv.matches('^[A-Za-z0-9+/=]+$')");
    expect(rules).toContain("data.salt.matches('^[A-Za-z0-9+/=]+$')");
    expect(rules).toContain("data.iv.matches('^[A-Za-z0-9+/=]+$')");
    expect(rules).toContain("^pat_.+");
    expect(rules).toContain("^enc_.+");
    expect(rules).toContain("^bed_.+");
    expect(rules).toContain("incoming().createdAt == resource.data.createdAt");
    expect(rules).toContain("incoming().entityType == resource.data.entityType");
    expect(rules).toContain("scopeMode");
  });

  it("controla Auto-Sync ON/OFF sem loop infinito, renderiza VaultSyncStatusPill girando e limpa identidade no lock de logout", async () => {
    vi.useFakeTimers();
    const store = new Map<string, string>();
    const listeners = new Map<string, Set<EventListener>>();
    const mockStorage: Storage = {
      get length() {
        return store.size;
      },
      clear: () => store.clear(),
      getItem: (k) => store.get(k) ?? null,
      key: (i) => Array.from(store.keys())[i] ?? null,
      removeItem: (k) => {
        store.delete(k);
      },
      setItem: (k, v) => {
        store.set(k, String(v));
      },
    };
    const origLs = globalThis.localStorage;
    const origWin = globalThis.window;
    Object.defineProperty(globalThis, "localStorage", {
      value: mockStorage,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "window", {
      value: {
        localStorage: mockStorage,
        addEventListener: (type: string, fn: EventListener) => {
          const set = listeners.get(type) ?? new Set<EventListener>();
          set.add(fn);
          listeners.set(type, set);
        },
        removeEventListener: (type: string, fn: EventListener) => {
          listeners.get(type)?.delete(fn);
        },
        dispatchEvent: (ev: Event) => {
          listeners.get(ev.type)?.forEach((fn) => {
            fn(ev);
          });
          return true;
        },
      },
      configurable: true,
      writable: true,
    });

    try {
      vaultSessionManager.setUnconfigured();
      const dummyKey = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, [
        "encrypt",
        "decrypt",
      ]);
      const syncRunner = vi.fn(async () => {
        vaultSessionManager.setSyncing(true);
        vaultSessionManager.markSynced(Date.now());
        return { pushed: 1, pulled: 0, warnings: [] };
      });
      const onSyncCompleted = vi.fn();

      lgpdConsentService.saveConsent({ vaultE2eeSync: true, vaultAutoSync: false });
      const stop = startVaultAutoSyncController({ debounceMs: 100, syncRunner, onSyncCompleted });

      vaultSessionManager.unlockWithKey("uid-auto", dummyKey);
      dispatchVaultOutboxChangedEvent();
      await vi.advanceTimersByTimeAsync(500);
      expect(syncRunner).not.toHaveBeenCalled();

      lgpdConsentService.saveConsent({ vaultE2eeSync: true, vaultAutoSync: true });
      await vi.advanceTimersByTimeAsync(500);
      expect(syncRunner).toHaveBeenCalledTimes(1);
      expect(onSyncCompleted).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(1000);
      expect(syncRunner).toHaveBeenCalledTimes(1);

      dispatchVaultOutboxChangedEvent();
      await vi.advanceTimersByTimeAsync(300);
      expect(syncRunner).toHaveBeenCalledTimes(2);

      vaultSessionManager.setSyncing(true);
      const pillHtml = renderToStaticMarkup(React.createElement(VaultSyncStatusPill));
      expect(pillHtml).toContain("Sincronizando cofre");
      expect(pillHtml).toContain("animate-spin");
      expect(pillHtml).toContain("sync");
      expect(pillHtml).toContain("no-print");

      store.set(VAULT_STATE_STORAGE_KEY, JSON.stringify({ vaultOwnerUid: "uid-auto" }));
      invokeVaultLockCallback();
      expect(vaultSessionManager.getSnapshot().uid).toBeNull();
      expect(vaultSessionManager.getSnapshot().lastSyncAt).toBeNull();

      stop();
    } finally {
      vi.useRealTimers();
      Object.defineProperty(globalThis, "localStorage", {
        value: origLs,
        configurable: true,
        writable: true,
      });
      Object.defineProperty(globalThis, "window", {
        value: origWin,
        configurable: true,
        writable: true,
      });
    }
  });

  it("mescla alergias de leito append-only, ordena escores e detecta divergência clínica em SUS/Editor/Indicação", () => {
    const baseScore = {
      calculatorId: "qsofa",
      acronym: "qSOFA",
      calculatorName: "qSOFA",
      minPossibleScore: 0,
      maxPossibleScore: 3,
    };
    const localBed: HospitalBedPatientRecord = {
      ...createEmptyHospitalBedRecord("110-01"),
      id: "bed-1",
      allergiesText: "Dipirona",
      updatedAt: 1000,
      scoreEntries: [
        {
          ...baseScore,
          id: "sc-2",
          dateBr: "15/12/2026",
          dateIso: "2026-12-15",
          recordedAtIso: "2026-12-15T14:00:00.000Z",
          scoreNumeric: 2,
          scoreFormatted: "2",
          severityLevel: "high",
          riskLabel: "Alto",
        },
      ],
    };
    const remoteBed: HospitalBedPatientRecord = {
      ...localBed,
      allergiesText: "Nega alergias",
      updatedAt: 2000,
      scoreEntries: [
        {
          ...baseScore,
          id: "sc-1",
          dateBr: "14/12/2026",
          dateIso: "2026-12-14",
          recordedAtIso: "2026-12-14T08:00:00.000Z",
          scoreNumeric: 1,
          scoreFormatted: "1",
          severityLevel: "low",
          riskLabel: "Baixo",
        },
      ],
    };
    const mergedBed = mergeRemoteHospitalBed(localBed, remoteBed);
    expect(mergedBed.allergiesText).toContain("Dipirona");
    expect(mergedBed.allergiesText.toLowerCase()).not.toContain("nega");
    expect(mergedBed.scoreEntries?.map((s) => s.id)).toEqual(["sc-1", "sc-2"]);

    const baseEnc: ClinicalEncounterEntity = {
      id: "enc-sus",
      module: "prescription",
      patient: { id: "p1", name: "Ana", weightKg: 60, gender: "female", allergies: [] },
      doctor: {
        name: "Dr. A",
        crm: "1",
        crmState: "SP",
        specialty: "",
        clinicName: "",
        address: "",
        cityState: "",
        phone: "",
        email: "",
        showSignature: true,
      },
      startedAt: 1000,
      updatedAt: 2000,
      finalizedAt: 2000,
      status: "finalized",
      prescriptionItems: [],
      selectedExams: [],
      examIndication: "Suspeita A",
    };
    expect(
      reconcileRemoteEncounter(baseEnc, {
        ...baseEnc,
        updatedAt: 3000,
        examIndication: "Suspeita B",
      }).conflictSibling,
    ).toBeDefined();
  });
});
