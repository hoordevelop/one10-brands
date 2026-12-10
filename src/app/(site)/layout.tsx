import dynamic from "next/dynamic";
import Link from "next/link";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { Intro } from "@/components/motion";
import { adminPanelUrl } from "@/lib/api-origin";
import { getHaiderClientConfig } from "@/lib/haider/settings";
import { getSiteContent } from "@/lib/website-api";

const HaiderChat = dynamic(() => import("@/components/haider-chat").then((mod) => mod.HaiderChat));

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [site, haider] = await Promise.all([getSiteContent(), getHaiderClientConfig()]);
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-[90] focus:bg-red focus:px-3 focus:py-2">
        Skip to content
      </a>
      <Intro />
      <div className="grain" aria-hidden />
      <div className="relative z-10 flex min-h-screen flex-col">
        {site.announcement.enabled ? (
          <div className="border-b border-white/10 bg-red px-5 py-2 text-center text-sm text-white">
            <span>{site.announcement.text}</span>
            {site.announcement.ctaLabel ? (
              <Link href={site.announcement.ctaHref} className="ml-3 underline underline-offset-4">
                {site.announcement.ctaLabel}
              </Link>
            ) : null}
          </div>
        ) : null}
        <Header />
        <main id="main" className="flex-1">
          {site.maintenance.on ? (
            <div className="mx-auto max-w-3xl px-5 py-24">
              <h1 className="font-display text-5xl text-white">We’ll be back shortly.</h1>
              <p className="mt-6 text-base leading-8 text-mist">{site.maintenance.message}</p>
            </div>
          ) : (
            children
          )}
        </main>
        <Footer contact={site.contact} services={site.services} adminHref={adminPanelUrl()} />
      </div>
      {haider.enabled ? <HaiderChat config={haider} /> : null}
    </>
  );
}
