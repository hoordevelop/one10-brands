import { headers } from "next/headers";
import { AdminFrame } from "@/components/admin-shell";
import { CUSTOM_DOMAIN, INTENDED_HOST, probeHost, type HostProbe } from "@/lib/host-status";
import { getSiteUrl } from "@/lib/site-url";
import { readProjectDomains, vercelTokenConfigured } from "@/lib/vercel-read";

export const metadata = { title: "Domain" };

const DASHBOARD = "https://vercel.com/one10-b8d2/one10-deploy/settings/domains";

const STEPS = [
  "Sign in to Vercel and open the one10-deploy project for team one10-b8d2: Settings, then Domains.",
  "Confirm tackle.fit is the primary domain. Do not remove it. Do not replace it with another hostname.",
  "To add another domain later, choose Add Domain, enter only the new hostname, and save.",
  "At Namecheap, add only the DNS records Vercel shows for that new hostname. Leave the existing tackle.fit records as they are.",
  "Come back to this page for the live check. This page never detaches or replaces tackle.fit.",
];

function Status({ label, probe, note }: { label: string; probe: HostProbe; note?: string }) {
  const line = probe.error
    ? probe.error
    : `HTTP ${probe.status}${probe.looksLikeSite ? " · this looks like One10" : " · this does not look like One10"}`;
  return (
    <div className="rounded-xl border border-white/10 bg-panel p-5">
      <p className="text-xs tracking-[0.16em] text-mist uppercase">{label}</p>
      <p className="mt-2 text-sm break-all">{probe.requested}</p>
      <p className="mt-2 text-sm">{line}</p>
      {note ? <p className="mt-2 text-sm text-mist">{note}</p> : null}
      {probe.finalUrl && probe.finalUrl !== probe.requested ? (
        <p className="mt-2 text-sm break-all text-mist">Ended at {probe.finalUrl}</p>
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
  const tokenSet = vercelTokenConfigured();
  const [domainProbe, currentProbe, vercelDomains] = await Promise.all([
    domainIsSelf ? here(domainUrl) : probeHost(domainUrl),
    sameTarget ? null : currentIsSelf ? here(current.endsWith("/") ? current : `${current}/`) : probeHost(current),
    tokenSet ? readProjectDomains() : Promise.resolve({ configured: false as const }),
  ]);
  const live =
    domainProbe.ok && domainProbe.looksLikeSite && !domainProbe.error
      ? "Connected. The live response is One10."
      : "The live check did not confirm the site. tackle.fit stays the primary domain. This page will not replace it.";
  const checked = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date());

  return (
    <AdminFrame
      title="Domain"
      lede="tackle.fit is the primary domain. This page shows the live response. It cannot attach, detach, or replace that domain."
    >
      <section className="rounded-xl border border-white/10 bg-panel p-5">
        <p className="text-xs tracking-[0.16em] text-mist uppercase">Primary domain</p>
        <p className="mt-3 font-display text-4xl text-white">{CUSTOM_DOMAIN}</p>
        <p className="mt-3 text-sm text-white">{live}</p>
        <p className="mt-2 text-sm text-mist">
          Hosted on {INTENDED_HOST}, team one10-b8d2, project one10-deploy. DNS for this hostname is already set at Namecheap.
        </p>
      </section>

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <section className="rounded-xl border border-white/10 p-5">
          <h2 className="text-xs tracking-[0.16em] text-mist uppercase">Current public URL</h2>
          <p className="mt-3 text-sm break-all">{current}</p>
          <p className="mt-2 text-sm text-mist">
            {configured ? `SITE_URL is set to ${configured}.` : "SITE_URL is not set. This URL is the host of the current request."}
          </p>
        </section>
        <Status
          label={`${CUSTOM_DOMAIN} live check`}
          probe={domainProbe}
          note={domainIsSelf ? "Opened from this host, so this is the live response." : undefined}
        />
      </div>
      {currentProbe ? (
        <div className="mt-4">
          <Status
            label="Current public URL"
            probe={currentProbe}
            note={currentIsSelf ? "Opened from this host, so this is the live response." : undefined}
          />
        </div>
      ) : null}

      <section className="mt-6 rounded-xl border border-white/10 p-5">
        <h2 className="text-xs tracking-[0.16em] text-mist uppercase">Another domain later</h2>
        {vercelDomains.configured === false ? (
          <>
            <p className="mt-3 text-sm leading-6 text-mist">
              No Vercel token is configured, so this page does not call the Vercel API. Add another domain from the dashboard:
            </p>
            <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-6 text-white/90">
              {STEPS.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <p className="mt-4 text-sm break-all">
              <a className="text-white underline decoration-white/30 underline-offset-4" href={DASHBOARD}>
                {DASHBOARD}
              </a>
            </p>
          </>
        ) : vercelDomains.ok ? (
          <>
            <p className="mt-3 text-sm leading-6 text-mist">
              A Vercel token is set. This list is a read of project domains. Nothing here can add, remove, or replace tackle.fit.
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[24rem] text-left text-sm">
                <thead className="border-b border-white/10 text-xs tracking-[0.14em] text-mist uppercase">
                  <tr>
                    <th className="py-2 pr-4 font-medium">Domain</th>
                    <th className="py-2 pr-4 font-medium">Role</th>
                    <th className="py-2 font-medium">Verified</th>
                  </tr>
                </thead>
                <tbody>
                  {vercelDomains.domains.map((item) => (
                    <tr key={item.name} className="border-b border-white/10 last:border-0">
                      <td className="py-3 pr-4">{item.name}</td>
                      <td className="py-3 pr-4">{item.name === CUSTOM_DOMAIN ? "Primary" : "Additional"}</td>
                      <td className="py-3">{item.verified ? "Yes" : "No"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {vercelDomains.domains.some((item) => item.name === CUSTOM_DOMAIN) ? null : (
              <p className="mt-3 text-sm text-mist">
                That read did not list tackle.fit. The live check above is the status of the primary domain. This page will not add or remove it.
              </p>
            )}
          </>
        ) : (
          <>
            <p className="mt-3 text-sm leading-6 text-white">{vercelDomains.message}</p>
            <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-6 text-mist">
              {STEPS.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </>
        )}
      </section>
      <p className="mt-4 text-xs text-mist">Checked {checked} UTC.</p>
    </AdminFrame>
  );
}
