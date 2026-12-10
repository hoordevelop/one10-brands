import { getHaiderClientConfig } from "@/lib/haider/settings";
import { jsonError, jsonOk, sameOrigin } from "@/lib/http";
import { logError } from "@/lib/log";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!sameOrigin(req)) return jsonError("Open the site to see HAIDER.", 403);
  try {
    return jsonOk({ config: await getHaiderClientConfig() });
  } catch (error) {
    logError("haider-config", error);
    return jsonError("HAIDER could not load.", 500);
  }
}
