import "server-only";
import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "one10_studio";
export const OTP_COOKIE = "one10_studio_otp";
const MAX_AGE = 60 * 60 * 24 * 12;
const OTP_MAX_AGE = 60 * 10;
const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function adminPassword() {
  return process.env.ADMIN_PASSWORD?.trim() ?? "";
}

/** The only address that can sign in. Empty when ADMIN_EMAIL is missing or not an email. */
export function adminEmail() {
  const value = process.env.ADMIN_EMAIL?.trim() ?? "";
  return EMAIL_OK.test(value) ? value : "";
}

export function adminConfigured() {
  return adminEmail() !== "" && adminPassword().length >= 8;
}

export function passwordsMatch(input: string, expected: string) {
  const a = createHash("sha256").update(input).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export function emailsMatch(input: string, expected: string) {
  return passwordsMatch(input.trim().toLowerCase(), expected.trim().toLowerCase());
}

export function newLoginCode() {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function hashLoginCode(secret: string, code: string) {
  return createHash("sha256").update(`one10-otp-v1:${secret}:${code}`).digest("hex");
}

export function codesMatch(input: string, expectedHash: string, secret: string) {
  const digits = input.replace(/\s/g, "");
  if (!/^\d{6}$/.test(digits)) return false;
  const actual = hashLoginCode(secret, digits);
  const a = Buffer.from(actual);
  const b = Buffer.from(expectedHash);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function sign(secret: string, payload: string) {
  return createHash("sha256").update(`${secret}:${payload}`).digest("hex");
}

function signedEqual(sig: string, expected: string) {
  if (!/^[a-f0-9]+$/.test(sig) || sig.length !== expected.length) return false;
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function createSessionToken(secret: string) {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  const nonce = randomBytes(16).toString("hex");
  const payload = `v2.${exp}.${nonce}`;
  return `${payload}.${sign(secret, payload)}`;
}

function cookieBase(secure: boolean, maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure,
    path: "/",
    maxAge,
  };
}

export function sessionCookieOptions(secure: boolean) {
  return cookieBase(secure, MAX_AGE);
}

export function otpCookieOptions(secure: boolean) {
  return cookieBase(secure, OTP_MAX_AGE);
}

export function clearedCookie(secure: boolean) {
  return cookieBase(secure, 0);
}

export function cookieIsSecure(req: Request) {
  const forwarded = req.headers.get("x-forwarded-proto");
  if (forwarded) return forwarded.split(",")[0]?.trim() === "https";
  const host = req.headers.get("host") ?? "";
  if (host.startsWith("localhost") || host.startsWith("127.0.0.1")) return false;
  return process.env.NODE_ENV === "production";
}

export function verifySessionToken(token: string, secret: string) {
  const parts = token.split(".");
  if (parts.length !== 4) return false;
  const [version, expRaw, nonce, sig] = parts;
  if (version !== "v2" || !expRaw || !nonce || !sig) return false;
  if (!/^\d+$/.test(expRaw) || !/^[a-f0-9]+$/.test(nonce)) return false;
  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;
  return signedEqual(sig, sign(secret, `v2.${expRaw}.${nonce}`));
}

export function createPendingToken(secret: string, codeId: string) {
  const exp = Math.floor(Date.now() / 1000) + OTP_MAX_AGE;
  const payload = `otp.${codeId}.${exp}`;
  return `${payload}.${sign(secret, payload)}`;
}

export function readPendingToken(token: string, secret: string) {
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [kind, codeId, expRaw, sig] = parts;
  if (kind !== "otp" || !codeId || !expRaw || !sig) return null;
  if (!/^[a-zA-Z0-9-]{8,80}$/.test(codeId) || !/^\d+$/.test(expRaw)) return null;
  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return null;
  if (!signedEqual(sig, sign(secret, `otp.${codeId}.${expRaw}`))) return null;
  return codeId;
}

export async function readSession() {
  if (!adminConfigured()) return false;
  const secret = adminPassword();
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return false;
  return verifySessionToken(token, secret);
}

export function studioHeaderOk(req: Request) {
  return req.headers.get("x-one10-admin") === "1";
}
