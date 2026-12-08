import { headers } from "next/headers";
import { AdminFrame } from "@/components/admin-shell";
import { CUSTOM_DOMAIN, INTENDED_HOST, probeHost, type HostProbe } from "@/lib/host-status";
import { getSiteUrl } from "@/lib/site-url";

export const metadata = { title: "Domain" };

function Status({ label, probe, note }: { label: string; probe: HostProbe; note?: string }) {
  const line = probe.error
    ? probe.error
    : `HTTP ${probe.status}${probe.looksLikeSite ? " · this looks like One10" : " · this does not look like One10"}`;
  return (
    <div className="border border-white/10 p-4">
      <p className="text-xs tracking-[0.16em] text-mist uppercase">{label}</p>
      <p className="mt-2 text-sm break-all">{probe.requested}</p>
      <p className="mt-2 text-sm">{line}</p>
      {note ? <p className="mt-2 text-sm text-mist">{note}</p> : null}
      {probe.finalUrl && probe.finalUrl !== probe.requested ? (
        <p className="mt-2 text-sm text-mist break-all">Ended at {probe.finalUrl}</p>
      ) : null}
    </div>
  );
}

export default async function DomainAdminPage() {
  const current = await getSiteUrl();
  const configured = process.env.SITE_URL?.trim().replace(/\/$/, "") ?? "";
  const domainUrl = `https://${CUSTOM_DOMAIN}/`;
  const headerList = await headers();
  const requestHost = (headerList.get("x-forwarded-host") ?? headerList.get("host") ?? "").split(",")[0]?.trim().toLowerCase() ?? "";
  const self = (url: string) => {
    try {
      return new URL(url).host.toLowerCase() === requestHost;
    } catch {
      return false;
    }
  };
  const here = (url: string): HostProbe => ({
    requested: url,
    ok: true,
    status: 200,
    finalUrl: url,
    looksLikeSite: true,
    error: "",
  });
  const domainIsSelf = self(domainUrl);
  const currentIsSelf = self(current);
  const sameTarget = self(domainUrl) && self(current);
  const domainProbe = domainIsSelf ? here(domainUrl) : await probeHost(domainUrl);
  const currentProbe = sameTarget ? null : currentIsSelf ? here(current.endsWith("/") ? current : `${current}/`) : await probeHost(current);
  const checked = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date());

  return (
    <AdminFrame
      title="Domain"
      lede="What this server can see right now. It does not call a domain registrar or a Vercel API."
    >
      <div className="grid gap-3 lg:grid-cols-2">
        <section className="border border-white/10 p-4">
          <h2 className="text-sm tracking-[0.16em] text-mist uppercase">Custom domain</h2>
          <p className="mt-3 text-lg">{CUSTOM_DOMAIN}</p>
          <p className="mt-2 text-sm text-mist">Intended host: {INTENDED_HOST}. Attach the domain in the Vercel project. This panel cannot change that.</p>
        </section>
        <section className="border border-white/10 p-4">
          <h2 className="text-sm tracking-[0.16em] text-mist uppercase">Current public URL</h2>
          <p className="mt-3 text-sm break-all">{current}</p>
          <p className="mt-2 text-sm text-mist">
            {configured ? `SITE_URL is set to ${configured}.` : "SITE_URL is not set. This URL is the host of the current request."}
          </p>
        </section>
      </div>
      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <Status
          label={`${CUSTOM_DOMAIN} on ${INTENDED_HOST}`}
          probe={domainProbe}
          note={domainIsSelf ? "Opened from this host, so this is the live response." : undefined}
        />
        {currentProbe ? (
          <Status
            label="Current public URL"
            probe={currentProbe}
            note={currentIsSelf ? "Opened from this host, so this is the live response." : undefined}
          />
        ) : null}
      </div>
      <p className="mt-4 text-xs text-mist">Checked {checked} UTC.</p>
    </AdminFrame>
  );
}
