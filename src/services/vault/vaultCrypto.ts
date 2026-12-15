import type { VaultEntityType } from "../../core/domain/patientDomain";

export const VAULT_PBKDF2_ITERATIONS = 600_000;
export const VAULT_MIN_PBKDF2_ITERATIONS = 600_000;
export const VAULT_MAX_PBKDF2_ITERATIONS = 5_000_000;
export const VAULT_SCHEMA_VERSION = 1;

const CROCKFORD_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const TEXT_ENCODER = new TextEncoder();
const TEXT_DECODER = new TextDecoder();
const HKDF_ZERO_SALT = new Uint8Array(32);
const KEYCHECK_PLAINTEXT = "prescmed-vault-v1-ok";

export interface VaultWrappedKeyPayload {
  iv: string;
  ct: string;
}

export interface VaultMetaConfigDoc {
  v: 1;
  kdf: "pbkdf2-sha256";
  iterations: number;
  salt: string;
  wrappedDekPass: VaultWrappedKeyPayload;
  wrappedDekRecovery: VaultWrappedKeyPayload;
  keyCheck: VaultWrappedKeyPayload;
  vaultOwnerUid: string;
  createdAt: number;
  updatedAt?: unknown;
}

export function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.trim();
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(clean, "base64"));
  }
  const binary = atob(clean);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function toArrayBufferView(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  return new Uint8Array(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  ) as Uint8Array<ArrayBuffer>;
}

function encodeCrockfordBase32(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let output = "";
  for (let i = 0; i < bytes.length; i += 1) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      output += CROCKFORD_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += CROCKFORD_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function decodeCrockfordBase32(raw: string): Uint8Array | null {
  const normalized = raw
    .toUpperCase()
    .replace(/[\s-]+/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
  if (!normalized || !/^[0-9A-HJKMNP-TV-Z]+$/.test(normalized)) {
    return null;
  }

  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (let i = 0; i < normalized.length; i += 1) {
    const idx = CROCKFORD_ALPHABET.indexOf(normalized[i]);
    if (idx < 0) return null;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  if (bits >= 5 || (bits > 0 && (value & ((1 << bits) - 1)) !== 0)) {
    return null;
  }
  return new Uint8Array(out);
}

export async function generateRecoveryKey(): Promise<{
  formatted: string;
  rawKeyBytes: Uint8Array;
}> {
  const keyBytes = crypto.getRandomValues(new Uint8Array(32));
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", toArrayBufferView(keyBytes)));
  const withChecksum = new Uint8Array(34);
  withChecksum.set(keyBytes, 0);
  withChecksum[32] = digest[0];
  withChecksum[33] = digest[1];

  const encoded = encodeCrockfordBase32(withChecksum);
  const groups = encoded.match(/.{1,5}/g) || [encoded];
  return {
    formatted: groups.join("-"),
    rawKeyBytes: keyBytes,
  };
}

export async function parseAndValidateRecoveryKey(formatted: string): Promise<Uint8Array | null> {
  const decoded = decodeCrockfordBase32(formatted);
  if (decoded?.length !== 34) {
    return null;
  }
  const keyBytes = decoded.slice(0, 32);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", toArrayBufferView(keyBytes)));
  if (digest[0] !== decoded[32] || digest[1] !== decoded[33]) {
    return null;
  }
  return keyBytes;
}

export async function derivePassphraseKek(
  passphrase: string,
  saltBytes: Uint8Array,
  iterations: number = VAULT_PBKDF2_ITERATIONS,
): Promise<CryptoKey> {
  const normalizedPass = passphrase.normalize("NFKC");
  const baseKey = await crypto.subtle.importKey(
    "raw",
    TEXT_ENCODER.encode(normalizedPass),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: toArrayBufferView(saltBytes),
      iterations,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["wrapKey", "unwrapKey"],
  );
}

export async function deriveRecoveryKek(formattedRecoveryKey: string): Promise<CryptoKey> {
  const rawBytes = await parseAndValidateRecoveryKey(formattedRecoveryKey);
  if (!rawBytes) {
    throw new Error("Chave de Recuperação inválida ou com dígito verificador incorreto.");
  }
  const baseKey = await crypto.subtle.importKey("raw", toArrayBufferView(rawBytes), "HKDF", false, [
    "deriveKey",
  ]);
  return crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: HKDF_ZERO_SALT,
      info: TEXT_ENCODER.encode("prescmed-vault-recovery-v1"),
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["wrapKey", "unwrapKey"],
  );
}

export async function wrapDekWithKek(
  dek: CryptoKey,
  kek: CryptoKey,
  uid: string,
  purpose: "wrap_passphrase" | "wrap_recovery",
): Promise<VaultWrappedKeyPayload> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const aad = TEXT_ENCODER.encode(`v1|${uid}|${purpose}`);
  const wrapped = await crypto.subtle.wrapKey("raw", dek, kek, {
    name: "AES-GCM",
    iv,
    additionalData: aad,
  });
  return {
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(wrapped)),
  };
}

async function unwrapDekInternal(
  wrapped: VaultWrappedKeyPayload,
  kek: CryptoKey,
  uid: string,
  purpose: "wrap_passphrase" | "wrap_recovery",
  extractable: boolean,
): Promise<CryptoKey> {
  const iv = toArrayBufferView(base64ToBytes(wrapped.iv));
  const ct = toArrayBufferView(base64ToBytes(wrapped.ct));
  const aad = TEXT_ENCODER.encode(`v1|${uid}|${purpose}`);
  return crypto.subtle.unwrapKey(
    "raw",
    ct,
    kek,
    {
      name: "AES-GCM",
      iv,
      additionalData: aad,
    },
    { name: "AES-GCM", length: 256 },
    extractable,
    ["encrypt", "decrypt"],
  );
}

export async function unwrapDekWithKek(
  wrapped: VaultWrappedKeyPayload,
  kek: CryptoKey,
  uid: string,
  purpose: "wrap_passphrase" | "wrap_recovery",
): Promise<CryptoKey> {
  return unwrapDekInternal(wrapped, kek, uid, purpose, false);
}

export async function createVaultKeyCheck(
  dek: CryptoKey,
  uid: string,
): Promise<VaultWrappedKeyPayload> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const aad = TEXT_ENCODER.encode(`v1|${uid}|keycheck`);
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: aad },
    dek,
    TEXT_ENCODER.encode(KEYCHECK_PLAINTEXT),
  );
  return {
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(ciphertext)),
  };
}

export async function verifyVaultKeyCheck(
  dek: CryptoKey,
  uid: string,
  check: VaultWrappedKeyPayload,
): Promise<boolean> {
  try {
    const iv = toArrayBufferView(base64ToBytes(check.iv));
    const ct = toArrayBufferView(base64ToBytes(check.ct));
    const aad = TEXT_ENCODER.encode(`v1|${uid}|keycheck`);
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv, additionalData: aad },
      dek,
      ct,
    );
    return TEXT_DECODER.decode(plain) === KEYCHECK_PLAINTEXT;
  } catch {
    return false;
  }
}

export async function initializeNewVaultEnvelope(params: {
  uid: string;
  passphrase: string;
  iterations?: number;
}): Promise<{
  metaConfig: VaultMetaConfigDoc;
  recoveryKeyFormatted: string;
  nonExtractableDek: CryptoKey;
}> {
  const { uid, passphrase, iterations = VAULT_PBKDF2_ITERATIONS } = params;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const extractableDek = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, [
    "encrypt",
    "decrypt",
  ]);
  const { formatted: recoveryKeyFormatted } = await generateRecoveryKey();

  const [passKek, recoveryKek] = await Promise.all([
    derivePassphraseKek(passphrase, salt, iterations),
    deriveRecoveryKek(recoveryKeyFormatted),
  ]);

  const [wrappedDekPass, wrappedDekRecovery, keyCheck] = await Promise.all([
    wrapDekWithKek(extractableDek, passKek, uid, "wrap_passphrase"),
    wrapDekWithKek(extractableDek, recoveryKek, uid, "wrap_recovery"),
    createVaultKeyCheck(extractableDek, uid),
  ]);

  // Desembrulha imediatamente em cópia non-extractable para uso exclusivo em RAM
  const nonExtractableDek = await unwrapDekWithKek(wrappedDekPass, passKek, uid, "wrap_passphrase");
  const now = Date.now();

  return {
    metaConfig: {
      v: 1,
      kdf: "pbkdf2-sha256",
      iterations,
      salt: bytesToBase64(salt),
      wrappedDekPass,
      wrappedDekRecovery,
      keyCheck,
      vaultOwnerUid: uid,
      createdAt: now,
    },
    recoveryKeyFormatted,
    nonExtractableDek,
  };
}

function assertValidMetaIterations(iterations: unknown): number {
  if (
    typeof iterations !== "number" ||
    !Number.isInteger(iterations) ||
    iterations < VAULT_MIN_PBKDF2_ITERATIONS ||
    iterations > VAULT_MAX_PBKDF2_ITERATIONS
  ) {
    throw new Error(
      `Parâmetro de iterações PBKDF2 inválido (${String(iterations)}). Exige inteiro entre ${VAULT_MIN_PBKDF2_ITERATIONS} e ${VAULT_MAX_PBKDF2_ITERATIONS}.`,
    );
  }
  return iterations;
}

export async function unlockVaultWithPassphrase(
  meta: VaultMetaConfigDoc,
  uid: string,
  passphrase: string,
): Promise<CryptoKey> {
  if (meta.vaultOwnerUid !== uid) {
    throw new Error("Cofre pertence a outro UID autenticado (bloqueio de conta cruzada).");
  }
  if (meta.kdf !== "pbkdf2-sha256" || meta.v !== 1) {
    throw new Error("Metadados do Cofre E2EE incompatíveis ou corrompidos.");
  }
  const iterations = assertValidMetaIterations(meta.iterations);
  const salt = base64ToBytes(meta.salt);
  const kek = await derivePassphraseKek(passphrase, salt, iterations);
  let dek: CryptoKey;
  try {
    dek = await unwrapDekWithKek(meta.wrappedDekPass, kek, uid, "wrap_passphrase");
  } catch {
    throw new Error("Senha-mestra incorreta para este Cofre E2EE.");
  }
  const valid = await verifyVaultKeyCheck(dek, uid, meta.keyCheck);
  if (!valid) {
    throw new Error("Senha-mestra incorreta para este Cofre E2EE.");
  }
  return dek;
}

export async function unlockVaultWithRecoveryKey(
  meta: VaultMetaConfigDoc,
  uid: string,
  recoveryKeyFormatted: string,
): Promise<CryptoKey> {
  if (meta.vaultOwnerUid !== uid) {
    throw new Error("Cofre pertence a outro UID autenticado.");
  }
  const kek = await deriveRecoveryKek(recoveryKeyFormatted);
  let dek: CryptoKey;
  try {
    dek = await unwrapDekWithKek(meta.wrappedDekRecovery, kek, uid, "wrap_recovery");
  } catch {
    throw new Error("Chave de Recuperação incorreta ou incompatível com este Cofre E2EE.");
  }
  const valid = await verifyVaultKeyCheck(dek, uid, meta.keyCheck);
  if (!valid) {
    throw new Error("Chave de Recuperação incorreta ou incompatível com este Cofre E2EE.");
  }
  return dek;
}

export async function rotateVaultPassphrase(
  meta: VaultMetaConfigDoc,
  uid: string,
  recoveryKeyFormatted: string,
  newPassphrase: string,
): Promise<{
  metaConfig: VaultMetaConfigDoc;
  nonExtractableDek: CryptoKey;
}> {
  if (meta.vaultOwnerUid !== uid) {
    throw new Error("Cofre pertence a outro UID autenticado (bloqueio de conta cruzada).");
  }
  if (!newPassphrase || newPassphrase.length < 10) {
    throw new Error("Use uma nova senha-mestra com pelo menos 10 caracteres.");
  }
  const recoveryKek = await deriveRecoveryKek(recoveryKeyFormatted);
  let extractableDek: CryptoKey;
  try {
    extractableDek = await unwrapDekInternal(
      meta.wrappedDekRecovery,
      recoveryKek,
      uid,
      "wrap_recovery",
      true,
    );
  } catch {
    throw new Error("Chave de Recuperação incorreta ou incompatível com este Cofre E2EE.");
  }
  const valid = await verifyVaultKeyCheck(extractableDek, uid, meta.keyCheck);
  if (!valid) {
    throw new Error("Chave de Recuperação incorreta ou incompatível com este Cofre E2EE.");
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iterations = VAULT_PBKDF2_ITERATIONS;
  const newPassKek = await derivePassphraseKek(newPassphrase, salt, iterations);
  const wrappedDekPass = await wrapDekWithKek(extractableDek, newPassKek, uid, "wrap_passphrase");
  const nonExtractableDek = await unwrapDekWithKek(
    wrappedDekPass,
    newPassKek,
    uid,
    "wrap_passphrase",
  );

  return {
    metaConfig: {
      v: 1,
      kdf: "pbkdf2-sha256",
      iterations,
      salt: bytesToBase64(salt),
      wrappedDekPass,
      wrappedDekRecovery: meta.wrappedDekRecovery,
      keyCheck: meta.keyCheck,
      vaultOwnerUid: uid,
      createdAt: meta.createdAt,
    },
    nonExtractableDek,
  };
}

export function buildRecordAad(
  uid: string,
  entityType: VaultEntityType,
  entityId: string,
  schemaVersion: number,
): Uint8Array<ArrayBuffer> {
  return toArrayBufferView(
    TEXT_ENCODER.encode(`v1|${uid}|${entityType}|${entityId}|${schemaVersion}`),
  );
}

export async function encryptVaultRecord<T>(params: {
  dek: CryptoKey;
  uid: string;
  entityType: VaultEntityType;
  entityId: string;
  schemaVersion: number;
  payload: T;
}): Promise<{ iv: string; ct: string }> {
  const { dek, uid, entityType, entityId, schemaVersion, payload } = params;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const aad = buildRecordAad(uid, entityType, entityId, schemaVersion);
  const plainBytes = TEXT_ENCODER.encode(JSON.stringify(payload));
  const ctBuf = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: aad },
    dek,
    plainBytes,
  );
  return {
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(ctBuf)),
  };
}

export async function decryptVaultRecord<T>(params: {
  dek: CryptoKey;
  uid: string;
  entityType: VaultEntityType;
  entityId: string;
  schemaVersion: number;
  iv: string;
  ct: string;
}): Promise<T> {
  const { dek, uid, entityType, entityId, schemaVersion, iv, ct } = params;
  const aad = buildRecordAad(uid, entityType, entityId, schemaVersion);
  const plainBuf = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: toArrayBufferView(base64ToBytes(iv)), additionalData: aad },
    dek,
    toArrayBufferView(base64ToBytes(ct)),
  );
  return JSON.parse(TEXT_DECODER.decode(plainBuf)) as T;
}
