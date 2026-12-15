import { deflateRawSync } from "node:zlib";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  AI_LIMITS,
  type AiImportDocumentResponse,
  type AiTranscribeResponse,
} from "../../shared/contracts/ai.js";

const mockInteractionsCreate = vi.fn();
const mockGoogleGenAICtor = vi.fn();

vi.mock("@google/genai", () => ({
  GoogleGenAI: class MockGoogleGenAI {
    public interactions = { create: mockInteractionsCreate };
    constructor(opts: unknown) {
      mockGoogleGenAICtor(opts);
    }
  },
}));

import { createApp } from "../src/app.js";
import { loadEnv } from "../src/config/env.js";
import { validateDocumentImportResult } from "../src/services/documentImportValidator.js";
import {
  createGeminiMultimodalService,
  GEMINI_CLINICAL_MODEL,
  GEMINI_TRANSCRIBE_MODEL,
  type MultimodalAiService,
} from "../src/services/geminiMultimodalService.js";
import { createStructuredLogger } from "../src/services/logger.js";
import { InMemoryQuotaService } from "../src/services/quotaService.js";

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipBuffer(
  entries: Array<{ name: string; content: Buffer; spoofUncompressedSize?: number }>,
): Buffer {
  const localParts: Buffer[] = [];
  const cdParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, "utf8");
    const compressed = deflateRawSync(entry.content);
    const crc = crc32(entry.content);
    const declaredSize = entry.spoofUncompressedSize ?? entry.content.length;

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(declaredSize >>> 0, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    nameBuf.copy(local, 30);

    localParts.push(local, compressed);

    const cd = Buffer.alloc(46 + nameBuf.length);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(8, 10);
    cd.writeUInt32LE(crc, 16);
    cd.writeUInt32LE(compressed.length, 20);
    cd.writeUInt32LE(declaredSize >>> 0, 24);
    cd.writeUInt16LE(nameBuf.length, 28);
    cd.writeUInt32LE(offset, 42);
    nameBuf.copy(cd, 46);
    cdParts.push(cd);

    offset += local.length + compressed.length;
  }

  const cdBuffer = Buffer.concat(cdParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuffer.length, 12);
  eocd.writeUInt32LE(offset, 16);

  return Buffer.concat([...localParts, cdBuffer, eocd]);
}

function buildValidDocx(paragraphText: string): Buffer {
  const escaped = paragraphText.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const contentTypes =
    '<?xml version="1.0" encoding="UTF-8"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
    "</Types>";
  const rels =
    '<?xml version="1.0" encoding="UTF-8"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
    "</Relationships>";
  const docXml =
    '<?xml version="1.0" encoding="UTF-8"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    `<w:body><w:p><w:r><w:t>${escaped}</w:t></w:r></w:p></w:body></w:document>`;

  return buildZipBuffer([
    { name: "[Content_Types].xml", content: Buffer.from(contentTypes, "utf8") },
    { name: "_rels/.rels", content: Buffer.from(rels, "utf8") },
    { name: "word/document.xml", content: Buffer.from(docXml, "utf8") },
  ]);
}

function createMultimodalTestContext(overrides?: {
  extractClinicalDocument?: MultimodalAiService["extractClinicalDocument"];
  transcribeClinicalAudio?: MultimodalAiService["transcribeClinicalAudio"];
}) {
  const logs: string[] = [];
  const env = loadEnv({
    NODE_ENV: "test",
    FIREBASE_PROJECT_ID: "agent-md-506215",
    CORS_ALLOWED_ORIGINS: "https://precmed.web.app,http://localhost:3001",
    APP_CHECK_ENFORCE: "false",
  });
  const quotaService = new InMemoryQuotaService(env.founderUids);
  const logger = createStructuredLogger((line) => logs.push(line));
  const authVerifier = {
    verifyIdToken: async (token: string) => {
      if (token === "valid-token") return { uid: "doctor-1", email_verified: true };
      throw new Error("Invalid token");
    },
  };
  const appCheckVerifier = {
    verifyToken: async () => ({ appId: "app-1" }),
  };

  const extractSpy = vi.fn<MultimodalAiService["extractClinicalDocument"]>(
    overrides?.extractClinicalDocument ??
      (async () => ({
        rawJson: {
          extractedPatient: {
            name: "Paciente Teste",
            weightKg: 12.5,
            allergyStatement: "none_reported",
          },
          extractedMedications: [
            {
              name: "Amoxicilina 500 mg",
              activeIngredient: "amoxicilina",
              presentation: "Cápsula 500 mg",
              doseCalculatedText: "7.5 mg",
              instructions: "Tomar 1.000 mg ao dia",
            },
          ],
          extractedExams: [{ name: "Potássio", resultSummary: "5,8 mEq/L" }],
          verifiedExcerpts: [
            { field: "patient.name", value: "Paciente Teste", sourceQuote: "Paciente Teste" },
            { field: "patient.weightKg", value: "12,5 kg", sourceQuote: "Peso: 12,5 kg" },
            { field: "patient.allergies", value: "Nega", sourceQuote: "Nega alergias prévias" },
            { field: "medication.Amoxicilina", value: "500 mg", sourceQuote: "Amoxicilina 500 mg" },
            { field: "exam.Potássio", value: "5,8 mEq/L", sourceQuote: "Potássio K+ 5,8 mEq/L" },
          ],
        },
        usage: { inputTokens: 120, outputTokens: 80 },
      })),
  );

  const transcribeSpy = vi.fn<MultimodalAiService["transcribeClinicalAudio"]>(
    overrides?.transcribeClinicalAudio ??
      (async () => ({
        text: "Paciente refere dor abdominal há 2 dias, sem febre.",
        usage: { inputTokens: 50, outputTokens: 25 },
      })),
  );

  const app = createApp({
    env,
    authVerifier,
    appCheckVerifier,
    quotaService,
    logger,
    multimodalService: {
      extractClinicalDocument: extractSpy,
      transcribeClinicalAudio: transcribeSpy,
    },
  });

  return { app, quotaService, logs, extractSpy, transcribeSpy };
}

function makeFileRequest(
  path: string,
  fileBytes: Buffer,
  filename: string,
  mimeType: string,
  opts?: { consent?: boolean; token?: string; extraFields?: Record<string, string> },
): Request {
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(fileBytes)], { type: mimeType }), filename);
  for (const [k, v] of Object.entries(opts?.extraFields ?? {})) {
    form.append(k, v);
  }
  const headers: Record<string, string> = {
    Origin: "http://localhost:3001",
    Authorization: `Bearer ${opts?.token ?? "valid-token"}`,
  };
  if (opts?.consent !== false) {
    headers["X-Prescmed-Ai-Consent"] = "granted";
  }
  return new Request(`http://localhost:8080${path}`, {
    method: "POST",
    headers,
    body: form,
  });
}

describe("Etapa 3 — Pipeline Multimodal (busboy, magic bytes, ZIP bomb, validator YMYL & transcrição)", () => {
  beforeEach(() => {
    mockInteractionsCreate.mockReset();
    mockGoogleGenAICtor.mockReset();
  });

  it("bloqueia 403 sem consentimento IA, 413 acima de 15 MB e 415 em spoofing de PDF/TXT/ZIP sem DOCX", async () => {
    const { app, extractSpy } = createMultimodalTestContext();
    const validPdf = Buffer.from("%PDF-1.7\n1 0 obj\n<<>>\nendobj\n", "utf8");

    const noConsentRes = await app.fetch(
      makeFileRequest("/api/v1/ai/import-document", validPdf, "laudo.pdf", "application/pdf", {
        consent: false,
      }),
    );
    expect(noConsentRes.status).toBe(403);

    const spoofedPdf = Buffer.from("<html><script>alert(1)</script></html>", "utf8");
    const res415Pdf = await app.fetch(
      makeFileRequest("/api/v1/ai/import-document", spoofedPdf, "falso.pdf", "application/pdf"),
    );
    expect(res415Pdf.status).toBe(415);

    const res415ScriptTxt = await app.fetch(
      makeFileRequest("/api/v1/ai/import-document", spoofedPdf, "nota.txt", "text/plain"),
    );
    expect(res415ScriptTxt.status).toBe(415);

    const plainZipNotDocx = buildZipBuffer([{ name: "evil.txt", content: Buffer.from("hello") }]);
    const res415Zip = await app.fetch(
      makeFileRequest(
        "/api/v1/ai/import-document",
        plainZipNotDocx,
        "falso.docx",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ),
    );
    expect(res415Zip.status).toBe(415);

    const oversized = Buffer.alloc(AI_LIMITS.MAX_UPLOAD_BYTES + 1024, 0x25);
    const res413 = await app.fetch(
      makeFileRequest("/api/v1/ai/import-document", oversized, "grande.pdf", "application/pdf"),
    );
    expect(res413.status).toBe(413);
    expect(extractSpy).not.toHaveBeenCalled();
  });

  it("rejeita com 422 ZIP_BOMB_REJECTED tanto DOCX declarado > 20 MB quanto cabeçalho forjado com inflate > 20 MB", async () => {
    const { app, extractSpy, quotaService } = createMultimodalTestContext();

    // 1. Entrada gigante > 20 MB (declarado legítimo)
    const hugeContent = Buffer.alloc(AI_LIMITS.MAX_DOCX_UNCOMPRESSED_BYTES + 4096, 0x41);
    const declaredBomb = buildZipBuffer([
      { name: "[Content_Types].xml", content: Buffer.from("<Types/>") },
      { name: "word/document.xml", content: hugeContent },
    ]);
    const resDeclared = await app.fetch(
      makeFileRequest(
        "/api/v1/ai/import-document",
        declaredBomb,
        "bomb1.docx",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ),
    );
    expect(resDeclared.status).toBe(422);
    expect(await resDeclared.json()).toMatchObject({ error: { code: "ZIP_BOMB_REJECTED" } });

    // 2. Cabeçalho FORJADO: declara apenas 100 bytes, mas inflate real expande > 20 MB
    const forgedBomb = buildZipBuffer([
      { name: "[Content_Types].xml", content: Buffer.from("<Types/>") },
      { name: "word/document.xml", content: hugeContent, spoofUncompressedSize: 100 },
    ]);
    const resForged = await app.fetch(
      makeFileRequest(
        "/api/v1/ai/import-document",
        forgedBomb,
        "bomb2.docx",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ),
    );
    expect(resForged.status).toBe(422);
    expect(await resForged.json()).toMatchObject({ error: { code: "ZIP_BOMB_REJECTED" } });
    expect(extractSpy).not.toHaveBeenCalled();
    expect((await quotaService.getEntitlements("doctor-1")).monthlyRequestsUsed).toBe(0);
  });

  it("processa DOCX válido com mammoth, PDF/PNG inline, mantém logs zero-PHI e valida sourceQuote + decimal YMYL", async () => {
    const note =
      "Paciente Teste, Peso: 12,5 kg. Nega alergias prévias. Amoxicilina 500 mg (7.5 mg, tomar 1.000 mg ao dia). Digoxina 0.125 mg. Vitamina D 10.000 UI. Penicilina 1.200.000 UI. K+ 4 mEq/L.";
    const validDocx = buildValidDocx(note);
    const { app, logs, extractSpy, quotaService } = createMultimodalTestContext({
      extractClinicalDocument: async () => ({
        rawJson: {
          extractedPatient: {
            name: "Paciente Teste",
            weightKg: 12.5,
            allergyStatement: "none_reported",
          },
          extractedMedications: [
            {
              name: "Amoxicilina 500 mg",
              activeIngredient: "amoxicilina",
              presentation: "Cápsula 500 mg",
              doseCalculatedText: "7.5 mg",
              instructions: "Tomar 1.000 mg ao dia",
            },
            {
              name: "Digoxina 0.125 mg",
              activeIngredient: "digoxina",
              doseCalculatedText: "0.125 mg",
            },
            {
              name: "Vitamina D 10.000 UI",
              activeIngredient: "colecalciferol",
              doseCalculatedText: "10.000 UI",
            },
            {
              name: "Penicilina 1.200.000 UI",
              activeIngredient: "benzilpenicilina",
              doseCalculatedText: "1.200.000 UI",
            },
          ],
          extractedExams: [{ name: "Potássio", resultSummary: "4 mEq/L" }],
          verifiedExcerpts: [
            { field: "patient.name", value: "Paciente Teste", sourceQuote: "Paciente Teste" },
            { field: "patient.weightKg", value: "12,5 kg", sourceQuote: "Peso: 12,5 kg" },
            { field: "patient.allergies", value: "Nega", sourceQuote: "Nega alergias prévias" },
            {
              field: "medication.Amoxicilina",
              value: "Amoxicilina 1.000 mg",
              sourceQuote: "Amoxicilina 500 mg (7.5 mg, tomar 1.000 mg ao dia)",
            },
            {
              field: "medication.Digoxina",
              value: "0.125 mg",
              sourceQuote: "Digoxina 0.125 mg",
            },
            {
              field: "medication.Vitamina D",
              value: "10.000 UI",
              sourceQuote: "Vitamina D 10.000 UI",
            },
            {
              field: "medication.Penicilina",
              value: "1.200.000 UI",
              sourceQuote: "Penicilina 1.200.000 UI",
            },
            { field: "exam.Potássio", value: "4 mEq/L", sourceQuote: "K+ 4 mEq/L" },
          ],
        },
        usage: { inputTokens: 120, outputTokens: 80 },
      }),
    });

    const docxRes = await app.fetch(
      makeFileRequest(
        "/api/v1/ai/import-document",
        validDocx,
        "C:\\fakepath\\Maria_Clara_Evolucao.docx",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ),
    );
    expect(docxRes.status).toBe(200);
    const docxBody = (await docxRes.json()) as AiImportDocumentResponse;
    expect(docxBody.card.sourceLabel).toBe("Maria_Clara_Evolucao.docx");
    expect(docxBody.card.extractedPatient?.weightKg).toBe(12.5);
    expect(docxBody.card.extractedPatient?.allergyStatement).toBe("none_reported");
    expect(docxBody.card.extractedMedications?.[0]?.doseCalculatedText).toBe("7,5 mg");
    expect(docxBody.card.extractedMedications?.[0]?.instructions).toBe("Tomar 1000 mg ao dia");
    expect(docxBody.card.extractedMedications?.[1]?.doseCalculatedText).toBe("0,125 mg");
    expect(docxBody.card.extractedMedications?.[2]?.doseCalculatedText).toBe("10000 UI");
    expect(docxBody.card.extractedMedications?.[3]?.doseCalculatedText).toBe("1200000 UI");
    expect(
      docxBody.card.verifiedExcerpts.find((e) => e.field === "patient.weightKg")?.isCriticalNumeric,
    ).toBe(true);
    expect(
      docxBody.card.verifiedExcerpts.find((e) => e.field === "medication.Amoxicilina")
        ?.isCriticalNumeric,
    ).toBe(true);
    expect(
      docxBody.card.verifiedExcerpts.find((e) => e.field === "exam.Potássio")?.isCriticalNumeric,
    ).toBe(true);
    expect(
      docxBody.card.verifiedExcerpts.find((e) => e.field === "patient.name")?.isCriticalNumeric,
    ).toBe(false);
    expect(extractSpy).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "docx", plainText: note }),
    );

    // Multipart sem boundary -> 400 VALIDATION_ERROR (nunca 500)
    const noBoundaryRes = await app.fetch(
      new Request("http://localhost:8080/api/v1/ai/import-document", {
        method: "POST",
        headers: {
          Origin: "http://localhost:3001",
          Authorization: "Bearer valid-token",
          "X-Prescmed-Ai-Consent": "granted",
          "Content-Type": "multipart/form-data",
        },
        body: "corrupted",
      }),
    );
    expect(noBoundaryRes.status).toBe(400);

    // DOCX ZIP com XML malformado interno -> 415 UNSUPPORTED_MEDIA_TYPE
    const badXmlDocx = buildZipBuffer([
      { name: "[Content_Types].xml", content: Buffer.from("<Types/>") },
      { name: "word/document.xml", content: Buffer.from("<w:document><w:broken>") },
    ]);
    const badXmlRes = await app.fetch(
      makeFileRequest(
        "/api/v1/ai/import-document",
        badXmlDocx,
        "broken.docx",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ),
    );
    expect(badXmlRes.status).toBe(415);

    // Zero PHI nos logs estruturados
    const serializedLogs = logs.join("\n");
    expect(serializedLogs).not.toContain("Paciente Teste");
    expect(serializedLogs).not.toContain("Maria_Clara");
    expect(serializedLogs).not.toContain("Amoxicilina");
    expect(serializedLogs).not.toContain("5,8");
    expect(serializedLogs).toContain('"event":"ai_import_document"');
    expect((await quotaService.getEntitlements("doctor-1")).monthlyRequestsUsed).toBe(1);

    // PDF e PNG devem enviar buffer inline para gemini
    const pdfRes = await app.fetch(
      makeFileRequest(
        "/api/v1/ai/import-document",
        Buffer.from("%PDF-1.7\n"),
        "receita.pdf",
        "application/pdf",
      ),
    );
    expect(pdfRes.status).toBe(200);
    expect(extractSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: "pdf", mimeType: "application/pdf" }),
    );

    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const pngRes = await app.fetch(
      makeFileRequest("/api/v1/ai/import-document", pngMagic, "foto.png", "image/png"),
    );
    expect(pngRes.status).toBe(200);
    expect(extractSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: "image", mimeType: "image/png" }),
    );
  });

  it("validateDocumentImportResult bloqueia 10x/1000x, troca mcg->mg, inversão de sexo, peso/duração inválidos e pediatria sem peso", () => {
    const card = validateDocumentImportResult(
      {
        extractedPatient: {
          name: "João Inventado",
          weightKg: 450,
          sex: "M",
          allergyStatement: "none_reported",
        },
        extractedMedications: [
          { name: "Dipirona 500 mg", doseCalculatedText: "500 mg", durationDays: 0 },
          { name: "Levotiroxina 50 mg", doseCalculatedText: "50 mg" },
          { name: "Digoxina 125 mg", doseCalculatedText: "125 mg" },
          { name: "Insulina 50 UI", doseCalculatedText: "50 UI" },
          { name: "Microdose 0,02 mg", doseCalculatedText: "0,02 mg" },
          {
            name: "Paracetamol gotas",
            doseCalculatedText: "20 mg/kg",
            pediatricMedId: "inventado-id",
            requiresWeightVerification: false,
          },
          { name: "Fármaco Sem Evidência", doseCalculatedText: "10 mg" },
        ],
        extractedExams: [
          { name: "Potássio", resultSummary: "58 mEq/L" },
          { name: "Creatinina", resultSummary: "1,1 mg/dL" },
        ],
        extractedSummary: "Paciente em uso de 80 mg de furosemida.",
        verifiedExcerpts: [
          {
            field: "patient.name",
            value: "João Inventado",
            sourceQuote: "Texto inexistente no doc",
          },
          { field: "patient.weightKg", value: "70", sourceQuote: "Peso: 70 lbs" },
          { field: "patient.sex", value: "M", sourceQuote: "Sexo: Feminino" },
          { field: "medication.Dipirona", value: "500 mg", sourceQuote: "Dipirona 500 mg" },
          { field: "medication.Levotiroxina", value: "50 mcg", sourceQuote: "Levotiroxina 50 mcg" },
          { field: "medication.Digoxina", value: "0,125 mg", sourceQuote: "Digoxina 0,125 mg" },
          { field: "medication.Insulina", value: "5 UI", sourceQuote: "Insulina 5 UI" },
          { field: "medication.Microdose", value: "0,01 mg", sourceQuote: "Microdose 0,01 mg" },
          {
            field: "medication.Paracetamol",
            value: "Paracetamol gotas 20 mg/kg",
            sourceQuote: "Paracetamol gotas 20 mg/kg",
          },
          { field: "exam.Potássio", value: "5,8 mEq/L", sourceQuote: "K+ 5,8 mEq/L" },
          { field: "exam.Creatinina", value: "1,1 mg/dL", sourceQuote: "Cr 1,1 mg/dL" },
        ],
      },
      {
        sourceLabel: "evolucao.txt",
        sourcePlainText:
          "Sexo: Feminino. Peso: 70 lbs. Dipirona 500 mg. Levotiroxina 50 mcg. Digoxina 0,125 mg. " +
          "Insulina 5 UI. Microdose 0,01 mg. Paracetamol gotas 20 mg/kg. K+ 5,8 mEq/L. Cr 1,1 mg/dL.",
      },
    );

    // Peso > 400 ou em lbs descartado; sexo M com quote "Sexo: Feminino" descartado; allergyStatement -> unknown
    expect(card.extractedPatient?.name).toBeUndefined();
    expect(card.extractedPatient?.weightKg).toBeUndefined();
    expect(card.extractedPatient?.sex).toBeUndefined();
    expect(card.extractedPatient?.allergyStatement).toBe("unknown");

    // Dipirona e Paracetamol gotas sobrevivem; mcg->mg, 0,125->125 (1000x), 5->50, 0,01->0,02 e sem evidência rejeitados
    expect(card.extractedMedications?.map((m) => m.name)).toEqual([
      "Dipirona 500 mg",
      "Paracetamol gotas",
    ]);
    const pedItem = card.extractedMedications?.[1];
    expect(pedItem?.requiresWeightVerification).toBe(true);
    expect(pedItem?.pediatricMedId).toBeUndefined();

    // Potássio 58 vs 5,8 rejeitado por completo; Creatinina mantida
    expect(card.extractedExams).toHaveLength(1);
    expect(card.extractedExams?.[0]?.name).toBe("Creatinina");
    expect(
      card.verifiedExcerpts.find((e) => e.field === "exam.Creatinina")?.isCriticalNumeric,
    ).toBe(true);

    // Summary com dose inventada "80 mg" descartada; sourcePlainText vazio exige quote inexistente
    expect(card.extractedSummary).toBeUndefined();
    const emptySource = validateDocumentImportResult(
      { verifiedExcerpts: [{ field: "a", value: "b", sourceQuote: "algo" }] },
      { sourceLabel: "vazio.txt", sourcePlainText: "" },
    );
    expect(emptySource.verifiedExcerpts).toHaveLength(0);
    expect(() =>
      validateDocumentImportResult({ verifiedExcerpts: "invalid" }, { sourceLabel: "bad.txt" }),
    ).toThrow(/Estrutura clínica/);
  });

  it("POST /api/v1/ai/transcribe normaliza audio/mp4 Safari para audio/m4a, bloqueia > 120s e faz refund se IA falhar", async () => {
    const safariM4a = Buffer.concat([
      Buffer.from([0x00, 0x00, 0x00, 0x18]),
      Buffer.from("ftypM4A \x00\x00\x00\x00isom", "latin1"),
    ]);

    const { app, transcribeSpy, quotaService } = createMultimodalTestContext();
    const okRes = await app.fetch(
      makeFileRequest("/api/v1/ai/transcribe", safariM4a, "ditado.mp4", "audio/mp4", {
        extraFields: { durationSec: "14.5" },
      }),
    );
    expect(okRes.status).toBe(200);
    const body = (await okRes.json()) as AiTranscribeResponse;
    expect(body.languageCode).toBe("pt-BR");
    expect(body.durationSec).toBe(14.5);
    expect(transcribeSpy).toHaveBeenCalledWith(expect.objectContaining({ mimeType: "audio/m4a" }));

    const tooLongRes = await app.fetch(
      makeFileRequest("/api/v1/ai/transcribe", safariM4a, "ditado.mp4", "audio/mp4", {
        extraFields: { durationSec: "121" },
      }),
    );
    expect(tooLongRes.status).toBe(400);

    const fakeAudioRes = await app.fetch(
      makeFileRequest(
        "/api/v1/ai/transcribe",
        Buffer.from("<html>audio</html>"),
        "bad.webm",
        "audio/webm",
      ),
    );
    expect(fakeAudioRes.status).toBe(415);

    const tinyFakeMp3 = await app.fetch(
      makeFileRequest("/api/v1/ai/transcribe", Buffer.from([0xff, 0xfb]), "tiny.mp3", "audio/mpeg"),
    );
    expect(tinyFakeMp3.status).toBe(415);

    const bigAudio = Buffer.alloc(AI_LIMITS.MAX_AUDIO_BYTES + 1024, 0x00);
    const tooBigRes = await app.fetch(
      makeFileRequest("/api/v1/ai/transcribe", bigAudio, "big.webm", "audio/webm"),
    );
    expect(tooBigRes.status).toBe(413);

    // Refund em falha upstream da Gemini API
    const failing = createMultimodalTestContext({
      transcribeClinicalAudio: async () => {
        throw new Error("Gemini timeout");
      },
    });
    const errRes = await failing.app.fetch(
      makeFileRequest("/api/v1/ai/transcribe", safariM4a, "ditado.mp4", "audio/mp4"),
    );
    expect(errRes.status).toBe(500);
    expect((await failing.quotaService.getEntitlements("doctor-1")).monthlyRequestsUsed).toBe(0);
    expect((await quotaService.getEntitlements("doctor-1")).monthlyRequestsUsed).toBe(1);
  });

  it("createGeminiMultimodalService envia store: false e apiVersion v1beta no gemini-3.5-transcribe", async () => {
    mockInteractionsCreate
      .mockResolvedValueOnce({
        output_text: '{"verifiedExcerpts":[]}',
        usage: { total_input_tokens: 10, total_output_tokens: 5 },
      })
      .mockResolvedValueOnce({
        output_text: "Evolução clínica transcrita.",
        usage: { total_input_tokens: 20, total_output_tokens: 10 },
      });

    const service = createGeminiMultimodalService("test-api-key");
    await service.extractClinicalDocument({
      kind: "pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.7"),
    });
    await service.transcribeClinicalAudio({
      mimeType: "audio/m4a",
      buffer: Buffer.from("audio"),
    });

    expect(mockGoogleGenAICtor).toHaveBeenNthCalledWith(1, { apiKey: "test-api-key" });
    expect(mockGoogleGenAICtor).toHaveBeenNthCalledWith(2, {
      apiKey: "test-api-key",
      apiVersion: "v1beta",
    });
    expect(mockInteractionsCreate).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        model: GEMINI_CLINICAL_MODEL,
        store: false,
      }),
      { timeout_ms: 90_000 },
    );
    expect(mockInteractionsCreate).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        model: GEMINI_TRANSCRIBE_MODEL,
        store: false,
        generation_config: expect.objectContaining({
          transcription_config: expect.objectContaining({
            language_codes: ["pt-BR"],
            mode: "smart",
            custom_vocabulary: expect.arrayContaining(["PresCMed", "amoxicilina"]),
          }),
        }),
      }),
      { timeout_ms: 90_000 },
    );
  });

  it("C1 — validateDocumentImportResult marca requiresWeightVerification para criança 1-11 anos (ageText ou birthDate) sem palavra líquida e sem peso", () => {
    const childByAge = validateDocumentImportResult(
      {
        extractedPatient: { name: "Pedro", ageText: "4 anos" },
        extractedMedications: [
          {
            name: "Prednisolona 20 mg",
            activeIngredient: "prednisolona",
            presentation: "Comprimido 20 mg",
            doseCalculatedText: "20 mg",
            instructions: "Tomar 1 comprimido ao dia",
          },
        ],
        verifiedExcerpts: [
          { field: "patient.name", value: "Pedro", sourceQuote: "Paciente Pedro, 4 anos" },
          { field: "patient.ageText", value: "4 anos", sourceQuote: "Paciente Pedro, 4 anos" },
          {
            field: "medication.Prednisolona",
            value: "Prednisolona 20 mg",
            sourceQuote: "Prednisolona 20 mg — tomar 1 comprimido ao dia",
          },
        ],
      },
      { sourceLabel: "receita-ped.pdf" },
    );
    expect(childByAge.extractedMedications).toHaveLength(1);
    expect(childByAge.extractedMedications?.[0]?.requiresWeightVerification).toBe(true);

    const recentBirthYear = new Date().getFullYear() - 5;
    const childByBirthDate = validateDocumentImportResult(
      {
        extractedPatient: { name: "Sofia", birthDate: `10/05/${recentBirthYear}` },
        extractedMedications: [
          {
            name: "Azitromicina 500 mg",
            activeIngredient: "azitromicina",
            presentation: "Comprimido 500 mg",
            doseCalculatedText: "500 mg",
            instructions: "Tomar 1 comprimido ao dia",
          },
        ],
        verifiedExcerpts: [
          {
            field: "patient.birthDate",
            value: `10/05/${recentBirthYear}`,
            sourceQuote: `DN: 10/05/${recentBirthYear}`,
          },
          {
            field: "medication.Azitromicina",
            value: "Azitromicina 500 mg",
            sourceQuote: "Azitromicina 500 mg — tomar 1 comprimido ao dia",
          },
        ],
      },
      { sourceLabel: "laudo-ped.pdf" },
    );
    expect(childByBirthDate.extractedMedications).toHaveLength(1);
    expect(childByBirthDate.extractedMedications?.[0]?.requiresWeightVerification).toBe(true);

    const adultWithoutWeight = validateDocumentImportResult(
      {
        extractedPatient: { name: "Carlos", ageText: "45 anos" },
        extractedMedications: [
          {
            name: "Losartana 50 mg",
            activeIngredient: "losartana",
            presentation: "Comprimido 50 mg",
            doseCalculatedText: "50 mg",
            instructions: "Tomar 1 comprimido ao dia",
          },
        ],
        verifiedExcerpts: [
          { field: "patient.ageText", value: "45 anos", sourceQuote: "Idade: 45 anos" },
          {
            field: "medication.Losartana",
            value: "Losartana 50 mg",
            sourceQuote: "Losartana 50 mg — tomar 1 comprimido ao dia",
          },
        ],
      },
      { sourceLabel: "receita-adulto.pdf" },
    );
    expect(adultWithoutWeight.extractedMedications).toHaveLength(1);
    expect(adultWithoutWeight.extractedMedications?.[0]?.requiresWeightVerification).toBe(false);
  });
});
