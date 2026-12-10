import { speechRequestResult, speechStatus } from "@/lib/haider/speech";
import { jsonError, jsonOk, sameOrigin } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!sameOrigin(req)) return jsonError("Open the site to check voice.", 403);
  return jsonOk(speechStatus());
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError("Open the site to use voice.", 403);
  const result = speechRequestResult();
  return jsonError(result.error, result.status, { code: "speech_unavailable" });
}
