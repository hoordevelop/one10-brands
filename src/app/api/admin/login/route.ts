import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  adminConfigured,
  adminEmail,
  adminPassword,
  cookieIsSecure,
  createSessionToken,
  emailsMatch,
  passwordsMatch,
  sessionCookieOptions,
} from "@/lib/auth";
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
    const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
    response.cookies.set(SESSION_COOKIE, createSessionToken(password), sessionCookieOptions(cookieIsSecure(req)));
    return response;
  } catch (error) {
    logError("login", error);
    return jsonError("The panel could not sign you in.", 500);
  }
}
