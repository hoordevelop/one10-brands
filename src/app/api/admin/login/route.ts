import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  OTP_COOKIE,
  SESSION_COOKIE,
  adminConfigured,
  adminEmail,
  adminPassword,
  clearedCookie,
  codesMatch,
  cookieIsSecure,
  createPendingToken,
  createSessionToken,
  emailsMatch,
  hashLoginCode,
  newLoginCode,
  otpCookieOptions,
  passwordsMatch,
  readPendingToken,
  sessionCookieOptions,
} from "@/lib/auth";
import { sql } from "@/lib/db";
import { adminCodeReady, sendAdminLoginCode } from "@/lib/email";
import { clientIp, hashIp, jsonError, readJson, sameOrigin } from "@/lib/http";
import { logError } from "@/lib/log";
import { rateLimited } from "@/lib/rate";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError("Sign in from the admin page.", 403);
  if (!adminConfigured()) return jsonError("This panel is not configured.", 503);
  const body = await readJson(req, 2_000);
  if (!body.ok) return jsonError(body.error, 400);
  const input =
    body.value && typeof body.value === "object" ? (body.value as Record<string, unknown>) : {};
  try {
    if (input.step === "code") return await verifyCode(req, input);
    return await startLogin(req, input);
  } catch (error) {
    logError("login", error);
    return jsonError("The panel could not sign you in.", 500);
  }
}

async function startLogin(req: Request, input: Record<string, unknown>) {
  if (await rateLimited(hashIp(clientIp(req)), "login")) {
    return jsonError("Too many sign-in attempts. Wait and try again.", 429);
  }
  const password = adminPassword();
  const email = adminEmail();
  const givenEmail = typeof input.email === "string" ? input.email : "";
  const givenPassword = typeof input.password === "string" ? input.password : "";
  const emailOk = givenEmail.length <= 200 && emailsMatch(givenEmail, email);
  const passwordOk =
    givenPassword.length >= 8 && givenPassword.length <= 200 && passwordsMatch(givenPassword, password);
  if (!emailOk || !passwordOk) return jsonError("That sign-in was not accepted.", 401);
  if (await rateLimited(hashIp(clientIp(req)), "otp")) {
    return jsonError("Too many sign-in attempts. Wait and try again.", 429);
  }
  if (!adminCodeReady().ready) {
    return jsonError("Email is not configured. The code was not sent.", 503);
  }

  const code = newLoginCode();
  const id = randomUUID();
  await sql("delete from admin_login_codes where used_at is null or expires_at < now()");
  await sql(
    "insert into admin_login_codes (id, code_hash, expires_at) values ($1, $2, now() + interval '10 minutes')",
    [id, hashLoginCode(password, code)],
  );
  const sent = await sendAdminLoginCode(code);
  if (sent !== "sent") {
    await sql("delete from admin_login_codes where id = $1", [id]);
    if (sent === "not_configured") {
      return jsonError("Email is not configured. The code was not sent.", 503);
    }
    return jsonError("The code could not be sent.", 502);
  }
  const response = NextResponse.json(
    { ok: true, step: "code" },
    { headers: { "Cache-Control": "no-store" } },
  );
  response.cookies.set(OTP_COOKIE, createPendingToken(password, id), otpCookieOptions(cookieIsSecure(req)));
  return response;
}

async function verifyCode(req: Request, input: Record<string, unknown>) {
  if (await rateLimited(hashIp(clientIp(req)), "otp")) {
    return jsonError("Too many sign-in attempts. Wait and try again.", 429);
  }
  const password = adminPassword();
  const jar = await cookies();
  const codeId = readPendingToken(jar.get(OTP_COOKIE)?.value ?? "", password);
  const given = typeof input.code === "string" ? input.code : "";
  if (!codeId) return rejectCode(req);
  const rows = await sql<{ code_hash: string; attempts: number }>(
    `update admin_login_codes
     set attempts = attempts + 1
     where id = $1 and used_at is null and expires_at > now()
     returning code_hash, attempts`,
    [codeId],
  );
  const row = rows[0];
  if (!row || Number(row.attempts) > 5) return rejectCode(req);
  if (!codesMatch(given, row.code_hash, password)) {
    return jsonError("That code was not accepted.", 401);
  }
  await sql("update admin_login_codes set used_at = now() where id = $1", [codeId]);
  const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  const secure = cookieIsSecure(req);
  response.cookies.set(SESSION_COOKIE, createSessionToken(password), sessionCookieOptions(secure));
  response.cookies.set(OTP_COOKIE, "", clearedCookie(secure));
  return response;
}

function rejectCode(req: Request) {
  const response = jsonError("That code was not accepted.", 401);
  response.cookies.set(OTP_COOKIE, "", clearedCookie(cookieIsSecure(req)));
  return response;
}
