import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/** Đọc khóa chủ AES-256-GCM 32 byte từ biến môi trường APP_SECRETS_KEY (base64). */
export function getMasterKey(overrideKeyB64?: string): Buffer | null {
  const b64 = overrideKeyB64 ?? process.env.APP_SECRETS_KEY;
  if (!b64) return null;
  try {
    const buf = Buffer.from(b64, "base64");
    return buf.length === 32 ? buf : null;
  } catch {
    return null;
  }
}

export type EncryptedSecret = {
  ciphertext: Buffer;
  iv: Buffer;
  tag: Buffer;
  last4: string;
};

/** Mã hoá bí mật bằng AES-256-GCM. Không bao giờ in plaintext ra log. */
export function encryptSecret(plaintext: string, overrideKeyB64?: string): EncryptedSecret {
  const key = getMasterKey(overrideKeyB64);
  if (!key) throw new Error("master_key_missing");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  const last4 = plaintext.length >= 4 ? plaintext.slice(-4) : "****";
  return { ciphertext, iv, tag, last4 };
}

/** Giải mã AES-256-GCM. Ném lỗi nếu sai khóa chủ hoặc dữ liệu bị sửa đổi (tag sai). */
export function decryptSecret(enc: { ciphertext: Buffer; iv: Buffer; tag: Buffer }, overrideKeyB64?: string): string {
  const key = getMasterKey(overrideKeyB64);
  if (!key) throw new Error("master_key_missing");
  const decipher = createDecipheriv("aes-256-gcm", key, enc.iv);
  decipher.setAuthTag(enc.tag);
  const plain = Buffer.concat([decipher.update(enc.ciphertext), decipher.final()]);
  return plain.toString("utf8");
}

/** Che giá trị bí mật trong object log kiểm toán. */
export function redactSecrets<T>(input: T): T {
  if (!input || typeof input !== "object") return input;
  const out: Record<string, unknown> = Array.isArray(input) ? {} : {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (/key|secret|token|password|ciphertext|vapid|authorization/i.test(k)) {
      out[k] = "[REDACTED]";
    } else if (v && typeof v === "object") {
      out[k] = redactSecrets(v);
    } else {
      out[k] = v;
    }
  }
  return (Array.isArray(input) ? Object.values(out) : out) as T;
}
