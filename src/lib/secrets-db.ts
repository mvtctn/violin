import "server-only";
import { sql } from "./db";
import { decryptSecret, encryptSecret, getMasterKey } from "./secrets";

export type SecretLookup = {
  value: string | null;
  status: "ok" | "missing" | "master_key_missing" | "decrypt_failed";
  last4: string | null;
  createdAt: string | null;
  rotatedAt: string | null;
};

/**
 * Đọc và giải mã bí mật từ bảng `secrets` ở phía server.
 * KHÔNG BAO GIỜ trả plaintext về trình duyệt hoặc ghi ra log.
 */
export async function getSecret(name: string): Promise<SecretLookup> {
  const [row] = await sql()<{
    ciphertext: Buffer;
    iv: Buffer;
    tag: Buffer;
    last4: string;
    created_at: string;
    rotated_at: string | null;
    revoked_at: string | null;
  }[]>`
    SELECT ciphertext, iv, tag, last4, created_at::text, rotated_at::text, revoked_at::text
    FROM secrets
    WHERE name = ${name}`;

  if (!row || row.revoked_at) {
    return { value: null, status: "missing", last4: null, createdAt: null, rotatedAt: null };
  }

  if (!getMasterKey()) {
    return {
      value: null,
      status: "master_key_missing",
      last4: row.last4,
      createdAt: row.created_at,
      rotatedAt: row.rotated_at,
    };
  }

  try {
    const value = decryptSecret({
      ciphertext: Buffer.from(row.ciphertext),
      iv: Buffer.from(row.iv),
      tag: Buffer.from(row.tag),
    });
    return {
      value,
      status: "ok",
      last4: row.last4,
      createdAt: row.created_at,
      rotatedAt: row.rotated_at,
    };
  } catch {
    return {
      value: null,
      status: "decrypt_failed",
      last4: row.last4,
      createdAt: row.created_at,
      rotatedAt: row.rotated_at,
    };
  }
}

/** Mã hoá và lưu/xoay vòng bí mật trong bảng `secrets`. */
export async function setSecret(name: string, plaintext: string, actorId: string): Promise<{ last4: string }> {
  const enc = encryptSecret(plaintext);
  await sql()`
    INSERT INTO secrets (name, ciphertext, iv, tag, last4, created_by, rotated_at, revoked_at)
    VALUES (${name}, ${enc.ciphertext}, ${enc.iv}, ${enc.tag}, ${enc.last4}, ${actorId}, NULL, NULL)
    ON CONFLICT (name) DO UPDATE SET
      ciphertext = EXCLUDED.ciphertext,
      iv = EXCLUDED.iv,
      tag = EXCLUDED.tag,
      last4 = EXCLUDED.last4,
      created_by = EXCLUDED.created_by,
      rotated_at = now(),
      revoked_at = NULL`;
  return { last4: enc.last4 };
}

/** Thu hồi bí mật (đánh dấu revoked_at, không xoá cứng để giữ lịch sử audit). */
export async function revokeSecret(name: string): Promise<void> {
  await sql()`UPDATE secrets SET revoked_at = now() WHERE name = ${name}`;
}
