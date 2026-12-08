import "server-only";

const TEAM_SLUG = "one10-b8d2";
const PROJECT = "one10-deploy";

export type VercelDomainRow = { name: string; verified: boolean };

function token() {
  return process.env.VERCEL_TOKEN?.trim() || process.env.VERCEL_API_TOKEN?.trim() || "";
}

export function vercelTokenConfigured() {
  return token() !== "";
}

export async function readProjectDomains(): Promise<
  | { configured: false }
  | { configured: true; ok: true; domains: VercelDomainRow[] }
  | { configured: true; ok: false; message: string }
> {
  const key = token();
  if (!key) return { configured: false };
  const headers = { Authorization: `Bearer ${key}`, Accept: "application/json" };
  try {
    const teamRes = await fetch("https://api.vercel.com/v2/teams?limit=100", {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!teamRes.ok) {
      return { configured: true, ok: false, message: "The Vercel token could not read the team. No domain was changed." };
    }
    const teamBody = (await teamRes.json()) as { teams?: { id?: string; slug?: string }[] };
    const team = (teamBody.teams ?? []).find((item) => item.slug === TEAM_SLUG && item.id);
    if (!team?.id) {
      return { configured: true, ok: false, message: "The token cannot see team one10-b8d2. No domain was changed." };
    }
    const domainRes = await fetch(
      `https://api.vercel.com/v9/projects/${PROJECT}/domains?teamId=${encodeURIComponent(team.id)}&limit=50`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(5000) },
    );
    if (!domainRes.ok) {
      return { configured: true, ok: false, message: "Project domains could not be read. No domain was changed." };
    }
    const domainBody = (await domainRes.json()) as { domains?: { name?: string; verified?: boolean }[] };
    const domains = (domainBody.domains ?? [])
      .map((item) => ({
        name: typeof item.name === "string" ? item.name : "",
        verified: item.verified === true,
      }))
      .filter((item) => item.name !== "");
    return { configured: true, ok: true, domains };
  } catch {
    return { configured: true, ok: false, message: "The Vercel API did not respond. No domain was changed." };
  }
}
