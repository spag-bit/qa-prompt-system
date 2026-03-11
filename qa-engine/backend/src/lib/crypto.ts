/**
 * AES-256-GCM encryption/decryption for sensitive values (API keys, tokens).
 *
 * Stored format: base64(iv + authTag + ciphertext)
 * Key is derived from APP_ENCRYPTION_SECRET environment variable.
 */

import { createCipheriv, createDecipheriv, randomBytes, createHash } from "node:crypto";
import { ENCRYPTION } from "./constants.js";

/**
 * Derive a 32-byte key from the encryption secret using SHA-256.
 *
 * @param secret - The APP_ENCRYPTION_SECRET environment variable value.
 * @returns A 32-byte Buffer suitable for AES-256.
 */
function deriveKey(secret: string): Buffer {
  return createHash("sha256").update(secret).digest();
}

/**
 * Encrypt a plaintext string using AES-256-GCM.
 *
 * @param plaintext - The value to encrypt.
 * @param secret    - The encryption secret (APP_ENCRYPTION_SECRET).
 * @returns Base64-encoded string containing iv + authTag + ciphertext.
 */
export function encrypt(plaintext: string, secret: string): string {
  const key = deriveKey(secret);
  const iv = randomBytes(ENCRYPTION.IV_LENGTH);
  const cipher = createCipheriv(ENCRYPTION.ALGORITHM, key, iv);

  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  // Pack: iv (16) + authTag (16) + ciphertext (variable)
  const packed = Buffer.concat([iv, authTag, encrypted]);
  return packed.toString("base64");
}

/**
 * Decrypt a base64-encoded AES-256-GCM ciphertext.
 *
 * @param encryptedBase64 - The base64 string from encrypt().
 * @param secret          - The encryption secret (APP_ENCRYPTION_SECRET).
 * @returns The original plaintext string.
 * @throws Error if decryption fails (wrong key, tampered data).
 */
export function decrypt(encryptedBase64: string, secret: string): string {
  const key = deriveKey(secret);
  const packed = Buffer.from(encryptedBase64, "base64");

  const iv = packed.subarray(0, ENCRYPTION.IV_LENGTH);
  const authTag = packed.subarray(
    ENCRYPTION.IV_LENGTH,
    ENCRYPTION.IV_LENGTH + ENCRYPTION.TAG_LENGTH
  );
  const ciphertext = packed.subarray(
    ENCRYPTION.IV_LENGTH + ENCRYPTION.TAG_LENGTH
  );

  const decipher = createDecipheriv(ENCRYPTION.ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
}
