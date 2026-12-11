import argon2 from "argon2";
import crypto from "crypto";
import { env } from "../config/env";

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

export function generateRandomToken(byteLength = 32): string {
  return crypto.randomBytes(byteLength).toString("hex");
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function generateFourDigitCode(): string {
  return crypto.randomInt(0, 10000).toString().padStart(4, "0");
}

export function hashScopedCode(code: string, userId: string, purpose: "password_reset" | "email_verify"): string {
  return crypto
    .createHmac("sha256", env.SESSION_SECRET)
    .update(`${purpose}:${userId}:${code}`)
    .digest("hex");
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  const hexRegex = /^[0-9a-fA-F]+$/;
  if (a.length === 0 || a.length !== b.length || a.length % 2 !== 0) {
    return false;
  }
  if (!hexRegex.test(a) || !hexRegex.test(b)) {
    return false;
  }
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function signValue(value: string): string {
  const sig = crypto.createHmac("sha256", env.SESSION_SECRET).update(value).digest("hex");
  return `${value}.${sig}`;
}

export function verifySignedValue(signed: string): string | null {
  const idx = signed.lastIndexOf(".");
  if (idx <= 0) return null;
  const value = signed.slice(0, idx);
  const sig = signed.slice(idx + 1);
  const expected = crypto.createHmac("sha256", env.SESSION_SECRET).update(value).digest("hex");
  return timingSafeEqualHex(sig, expected) ? value : null;
}
