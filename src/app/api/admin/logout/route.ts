import { NextResponse } from "next/server";
import { OTP_COOKIE, SESSION_COOKIE, clearedCookie, cookieIsSecure, readSession, studioHeaderOk } from "@/lib/auth";
import { jsonError, sameOrigin } from "@/lib/http";

export async function POST(req: Request) {
  if (!sameOrigin(req) || !studioHeaderOk(req)) return jsonError("Sign out from the studio page.", 403);
  if (!(await readSession())) return jsonError("Sign in required.", 401);
  const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  const cleared = clearedCookie(cookieIsSecure(req));
  response.cookies.set(SESSION_COOKIE, "", cleared);
  response.cookies.set(OTP_COOKIE, "", cleared);
  return response;
}
