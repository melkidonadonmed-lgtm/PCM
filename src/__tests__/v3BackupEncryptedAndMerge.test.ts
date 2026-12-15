import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { BackupEncryptedExportCard } from "../components/backup/BackupEncryptedExportCard";
import type {
  ClinicalEncounterEntity,
  HospitalBedPatientRecord,
} from "../core/domain/clinicalEntities";
import type { PatientEntity } from "../core/domain/patientDomain";
import {
  decryptBackupEnvelope,
  type EncryptedBackupEnvelopeV3,
  encryptBackupPayload,
  isEncryptedBackupEnvelope,
} from "../services/backupCrypto";
import {
  ENCRYPTED_BACKUP_PASSPHRASE_REQUIRED,
  mergeBackupEncountersList,
  mergeBackupHospitalBedsList,
  mergeBackupPatientsList,
  type PresCMedBackup,
  parseBackupText,
} from "../services/backupService";
import { createEmptyHospitalBedRecord } from "../utils/hospital/hospitalMultimodalIngestor";

describe("PresCMed v3 Wave 5+B — Backup Criptografado (.pcm.enc.json) e Mesclagem v2/v3", () => {
  it("realiza round-trip AES-GCM-256 para .pcm.enc.json e rejeita senha errada, kdf inválido, iterations fora de faixa e Base64 corrompido", async () => {
    const sampleV3: PresCMedBackup = {
      version: 3,
      exportedAt: new Date().toISOString(),
      system: "PresCMed",
      data: {
        workContexts: [
          {
            id: "ctx-priv",
            name: "Consultório",
            sphere: "private",
            clinicName: "Clínica Vida",
            clinicAddress: "Av. Central, 10",
            logoAlignment: "left",
            createdAt: 1000,
            updatedAt: 1000,
          },
        ],
        savedDocuments: [],
        patients: [
          {
            id: "pat-1",
            name: "João Silva",
            normalizedName: "joao silva",
            gender: "male",
            weightKg: 80,
            allergies: ["Sulfa"],
            primaryClinicId: "ctx-priv",
            clinicIds: ["ctx-priv"],
            schemaVersion: 1,
            createdAt: 1000,
            updatedAt: 1000,
          },
        ],
        encounters: [],
        activeContextId: "ctx-priv",
      },
    };

    const envelope = await encryptBackupPayload(sampleV3, "Backup@Forte2026", 5_000);
    expect(envelope.format).toBe("prescmed-encrypted-backup");
    expect(envelope.version).toBe(3);
    expect(isEncryptedBackupEnvelope(envelope)).toBe(true);

    const envelopeStr = JSON.stringify(envelope);
    await expect(parseBackupText(envelopeStr)).rejects.toThrow(
      ENCRYPTED_BACKUP_PASSPHRASE_REQUIRED,
    );

    const restored = await parseBackupText(envelopeStr, "Backup@Forte2026");
    expect(restored.version).toBe(3);
    expect(restored.data.patients?.[0]?.name).toBe("João Silva");

    await expect(parseBackupText(envelopeStr, "SenhaIncorreta")).rejects.toThrow();

    const tampered = { ...envelope, ct: `AA${envelope.ct.slice(2)}` };
    await expect(decryptBackupEnvelope(tampered, "Backup@Forte2026")).rejects.toThrow();

    // Adversarial envelopes: invalid KDF, iterations out of bounds, missing salt/iv/ct
    expect(isEncryptedBackupEnvelope({ ...envelope, kdf: "sha1" })).toBe(false);
    expect(isEncryptedBackupEnvelope({ ...envelope, iterations: 500 })).toBe(false);
    expect(isEncryptedBackupEnvelope({ ...envelope, iterations: 9_000_000 })).toBe(false);
    expect(isEncryptedBackupEnvelope({ ...envelope, iterations: 5_000.5 })).toBe(false);
    expect(isEncryptedBackupEnvelope({ ...envelope, salt: "" })).toBe(false);

    await expect(
      decryptBackupEnvelope(
        { ...envelope, kdf: "md5" as unknown as EncryptedBackupEnvelopeV3["kdf"] },
        "Backup@Forte2026",
      ),
    ).rejects.toThrow(/KDF|inválido|corrompido/i);

    await expect(
      decryptBackupEnvelope({ ...envelope, iterations: 9_999_999 }, "Backup@Forte2026"),
    ).rejects.toThrow(/iterações/i);

    await expect(
      decryptBackupEnvelope({ ...envelope, salt: "!!!not-base64!!!" }, "Backup@Forte2026"),
    ).rejects.toThrow(/inválido|corrompido|adulterado/i);
  });

  it("valida estrutura por item de patients e encounters no parser e rejeita itens corrompidos", async () => {
    const badPatientsBackup = JSON.stringify({
      version: 3,
      exportedAt: new Date().toISOString(),
      system: "PresCMed",
      data: {
        workContexts: [],
        savedDocuments: [],
        patients: [{ id: "p-1" }],
        activeContextId: null,
      },
    });
    await expect(parseBackupText(badPatientsBackup)).rejects.toThrow(/paciente #1/i);

    const badEncountersBackup = JSON.stringify({
      version: 3,
      exportedAt: new Date().toISOString(),
      system: "PresCMed",
      data: {
        workContexts: [],
        savedDocuments: [],
        encounters: [{ id: "e-1", patient: { name: "X" }, prescriptionItems: "not-array" }],
        activeContextId: null,
      },
    });
    await expect(parseBackupText(badEncountersBackup)).rejects.toThrow(/atendimento #1/i);
  });

  it("preserva compatibilidade v2, mescla OR-Set, finalized imutável, leitos hospitalares append-only e renderiza contagens v3", async () => {
    const v2Json = JSON.stringify({
      version: 2,
      exportedAt: "2026-10-01T10:00:00.000Z",
      system: "PresCMed",
      data: {
        workContexts: [
          {
            id: "ctx-ubs",
            name: "UBS Centro",
            sphere: "municipal",
            clinicName: "UBS",
            clinicAddress: "Rua 1",
            logoAlignment: "left",
          },
        ],
        savedDocuments: [],
        activeContextId: "ctx-ubs",
      },
    });
    const parsedV2 = await parseBackupText(v2Json);
    expect(parsedV2.version).toBe(2);

    const localPatient: PatientEntity = {
      id: "pat-merge",
      name: "Maria",
      normalizedName: "maria",
      gender: "female",
      weightKg: 62,
      allergies: ["Dipirona"],
      primaryClinicId: "ctx-ubs",
      clinicIds: ["ctx-ubs"],
      schemaVersion: 1,
      createdAt: 1000,
      updatedAt: 2000,
    };
    const incomingPatient: PatientEntity = {
      ...localPatient,
      allergies: ["Amoxicilina"],
      clinicIds: ["ctx-priv"],
      updatedAt: 2500,
    };
    const mergedPts = mergeBackupPatientsList([localPatient], [incomingPatient]);
    expect(mergedPts[0].allergies.sort()).toEqual(["Amoxicilina", "Dipirona"]);
    expect(mergedPts[0].clinicIds.sort()).toEqual(["ctx-priv", "ctx-ubs"]);

    const localEnc: ClinicalEncounterEntity = {
      id: "enc-merge-1",
      module: "prescription",
      patient: { id: "pat-merge", name: "Maria", weightKg: 62, gender: "female", allergies: [] },
      doctor: {
        name: "Dr. M",
        crm: "10",
        crmState: "RO",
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
    };
    const incomingEnc: ClinicalEncounterEntity = {
      ...localEnc,
      updatedAt: 3000,
      finalizedAt: 3000,
      prescriptionItems: [
        {
          id: "rx-x",
          name: "Omeprazol 20 mg",
          presentation: "Caps",
          route: "Oral",
          quantity: "30",
          doseCalculatedText: "20 mg",
          frequencyText: "1x/d",
          scheduleInterval: "24/24h",
          scheduleTimes: [],
          instructions: "Em jejum",
          isContinuous: true,
        },
      ],
    };
    const mergedEncs = mergeBackupEncountersList([localEnc], [incomingEnc]);
    expect(mergedEncs.length).toBe(2);
    expect(mergedEncs.some((e) => e.conflictOfId === "enc-merge-1")).toBe(true);

    // Hospital beds merge preserves allergies append-only and sorts scores chronologically
    const existingBed: HospitalBedPatientRecord = {
      ...createEmptyHospitalBedRecord("110-10"),
      id: "bed-m1",
      allergiesText: "Penicilina",
      updatedAt: 1000,
    };
    const incomingBed: HospitalBedPatientRecord = {
      ...existingBed,
      allergiesText: "Nega alergias",
      updatedAt: 3000,
    };
    const mergedBeds = mergeBackupHospitalBedsList([existingBed], [incomingBed]);
    expect(mergedBeds[0].allergiesText).toContain("Penicilina");

    const cardHtml = renderToStaticMarkup(
      React.createElement(BackupEncryptedExportCard, {
        contextsCount: 2,
        templatesCount: 4,
        patientsCount: 12,
        encountersCount: 35,
        isExporting: false,
        onExportEncrypted: vi.fn(async () => {}),
        onExportPlain: vi.fn(async () => {}),
        exportFeedback: null,
      }),
    );
    expect(cardHtml).toContain("12 pacientes");
    expect(cardHtml).toContain("35 atendimentos");
  });
});
