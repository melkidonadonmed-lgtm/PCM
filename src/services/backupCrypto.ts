import { base64ToBytes, bytesToBase64, VAULT_PBKDF2_ITERATIONS } from "./vault/vaultCrypto";

export const BACKUP_MIN_PBKDF2_ITERATIONS = 1_000;
export const BACKUP_MAX_PBKDF2_ITERATIONS = 5_000_000;

const TEXT_ENCODER = new TextEncoder();
const TEXT_DECODER = new TextDecoder();
const BACKUP_AAD = TEXT_ENCODER.encode("prescmed-encrypted-backup|v3|pbkdf2-sha256");
const STRICT_BASE64_RE = /^[A-Za-z0-9+/=]+$/;

export interface EncryptedBackupEnvelopeV3 {
  format: "prescmed-encrypted-backup";
  version: 3;
  kdf: "pbkdf2-sha256";
  iterations: number;
  salt: string;
  iv: string;
  ct: string;
}

function toArrayBufferView(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  return new Uint8Array(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  ) as Uint8Array<ArrayBuffer>;
}

function isValidIterationCount(val: unknown): val is number {
  return (
    typeof val === "number" &&
    Number.isInteger(val) &&
    val >= BACKUP_MIN_PBKDF2_ITERATIONS &&
    val <= BACKUP_MAX_PBKDF2_ITERATIONS
  );
}

function isNonEmptyString(val: unknown): val is string {
  return typeof val === "string" && val.trim().length > 0;
}

async function deriveBackupKey(
  passphrase: string,
  salt: Uint8Array,
  iterations: number,
  usage: KeyUsage,
): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey(
    "raw",
    TEXT_ENCODER.encode(passphrase.normalize("NFKC")),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: toArrayBufferView(salt),
      iterations,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    [usage],
  );
}

export function isEncryptedBackupEnvelope(parsed: unknown): parsed is EncryptedBackupEnvelopeV3 {
  if (!parsed || typeof parsed !== "object") return false;
  const obj = parsed as Record<string, unknown>;
  return (
    obj.format === "prescmed-encrypted-backup" &&
    obj.version === 3 &&
    obj.kdf === "pbkdf2-sha256" &&
    isValidIterationCount(obj.iterations) &&
    isNonEmptyString(obj.salt) &&
    isNonEmptyString(obj.iv) &&
    isNonEmptyString(obj.ct)
  );
}

export async function encryptBackupPayload<T>(
  payload: T,
  passphrase: string,
  iterations: number = VAULT_PBKDF2_ITERATIONS,
): Promise<EncryptedBackupEnvelopeV3> {
  if (!passphrase || passphrase.length < 8) {
    throw new Error("Defina uma senha de proteção com pelo menos 8 caracteres para o backup E2EE.");
  }
  if (!isValidIterationCount(iterations)) {
    throw new Error(
      `Número de iterações PBKDF2 inválido (${String(iterations)}). Use entre ${BACKUP_MIN_PBKDF2_ITERATIONS} e ${BACKUP_MAX_PBKDF2_ITERATIONS}.`,
    );
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveBackupKey(passphrase, salt, iterations, "encrypt");
  const plaintext = TEXT_ENCODER.encode(JSON.stringify(payload));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: BACKUP_AAD },
    key,
    plaintext,
  );
  return {
    format: "prescmed-encrypted-backup",
    version: 3,
    kdf: "pbkdf2-sha256",
    iterations,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(ciphertext)),
  };
}

export async function decryptBackupEnvelope<T>(
  envelope: EncryptedBackupEnvelopeV3,
  passphrase: string,
): Promise<T> {
  if (!passphrase) {
    throw new Error("Informe a senha do backup criptografado (.pcm.enc.json).");
  }
  if (!envelope || typeof envelope !== "object" || envelope.kdf !== "pbkdf2-sha256") {
    throw new Error("Envelope de backup criptografado com KDF inválido ou corrompido.");
  }
  if (!isValidIterationCount(envelope.iterations)) {
    throw new Error(
      `Número de iterações PBKDF2 fora dos limites seguros (${BACKUP_MIN_PBKDF2_ITERATIONS}–${BACKUP_MAX_PBKDF2_ITERATIONS}).`,
    );
  }
  if (
    !isNonEmptyString(envelope.salt) ||
    !isNonEmptyString(envelope.iv) ||
    !isNonEmptyString(envelope.ct)
  ) {
    throw new Error("Envelope de backup criptografado incompleto ou corrompido.");
  }

  let salt: Uint8Array;
  let iv: Uint8Array;
  let ct: Uint8Array;
  try {
    const cleanSalt = envelope.salt.trim();
    const cleanIv = envelope.iv.trim();
    const cleanCt = envelope.ct.trim();
    if (
      !STRICT_BASE64_RE.test(cleanSalt) ||
      !STRICT_BASE64_RE.test(cleanIv) ||
      !STRICT_BASE64_RE.test(cleanCt)
    ) {
      throw new Error("Base64 inválido");
    }
    salt = base64ToBytes(cleanSalt);
    iv = base64ToBytes(cleanIv);
    ct = base64ToBytes(cleanCt);
    if (salt.length < 8 || iv.length !== 12 || ct.length < 16) {
      throw new Error("Dimensão criptográfica inválida");
    }
  } catch {
    throw new Error("Envelope de backup criptografado inválido ou corrompido.");
  }

  const key = await deriveBackupKey(passphrase, salt, envelope.iterations, "decrypt");
  try {
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: toArrayBufferView(iv), additionalData: BACKUP_AAD },
      key,
      toArrayBufferView(ct),
    );
    return JSON.parse(TEXT_DECODER.decode(plain)) as T;
  } catch {
    throw new Error("Senha incorreta ou arquivo de backup criptografado adulterado.");
  }
}
