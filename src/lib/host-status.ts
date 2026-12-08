import "server-only";

export const CUSTOM_DOMAIN = "tackle.fit";
export const INTENDED_HOST = "Vercel";

export type HostProbe = {
  requested: string;
  ok: boolean;
  status: number;
  finalUrl: string;
  looksLikeSite: boolean;
  error: string;
};

function safeOrigin(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return "";
    if (url.username || url.password) return "";
    const host = url.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1" || host === "[::1]") {
      return url.origin;
    }
    if (
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.|169\.254\.|0\.0\.0\.0)/.test(host)
    ) {
      return "";
    }
    return url.origin;
  } catch {
    return "";
  }
}

export function probeTarget(value: string) {
  const origin = safeOrigin(value);
  return origin ? `${origin}/` : "";
}

export async function probeHost(url: string): Promise<HostProbe> {
  const requested = probeTarget(url);
  if (!requested) {
    return {
      requested: url,
      ok: false,
      status: 0,
      finalUrl: "",
      looksLikeSite: false,
      error: "This address was not requested.",
    };
  }
  try {
    const response = await fetch(requested, {
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
      headers: { accept: "text/html", "user-agent": "One10AdminStatus/1.0" },
    });
    const text = (await response.text()).slice(0, 12_000);
    return {
      requested,
      ok: response.ok,
      status: response.status,
      finalUrl: response.url,
      looksLikeSite: /One10 Brands/i.test(text),
      error: "",
    };
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    return {
      requested,
      ok: false,
      status: 0,
      finalUrl: "",
      looksLikeSite: false,
      error: name === "TimeoutError" || name === "AbortError" ? "Timed out" : "Could not connect",
    };
  }
}
