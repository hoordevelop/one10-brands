import dynamic from "next/dynamic";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { Intro } from "@/components/motion";
import { getPublicContact } from "@/lib/content-store";
import { getHaiderClientConfig } from "@/lib/haider/settings";

const HaiderChat = dynamic(() => import("@/components/haider-chat").then((mod) => mod.HaiderChat));

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [contact, haider] = await Promise.all([getPublicContact(), getHaiderClientConfig()]);
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-[90] focus:bg-red focus:px-3 focus:py-2">
        Skip to content
      </a>
      <Intro />
      <div className="grain" aria-hidden />
      <div className="relative z-10 flex min-h-screen flex-col">
        <Header />
        <main id="main" className="flex-1">
          {children}
        </main>
        <Footer contact={contact} />
      </div>
      {haider.enabled ? <HaiderChat config={haider} /> : null}
    </>
  );
}
