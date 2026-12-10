import Link from "next/link";
import { AdminFrame } from "@/components/admin-shell";
import { catalog } from "@/content/catalog";
import { sql, storageDetail, storageMode } from "@/lib/db";
import { getPublicContact } from "@/lib/content-store";
import { getHaiderSettings, openaiConfigured } from "@/lib/haider/settings";
import { getSiteUrl } from "@/lib/site-url";

export const metadata = { title: "Admin" };

export default async function AdminHomePage() {
  const [inquiries, faqs, projects, contact, siteUrl, haider] = await Promise.all([
    sql<{ count: number }>("select count(*)::int as count from inquiries"),
    sql<{ count: number }>("select count(*)::int as count from faqs where published = true"),
    sql<{ count: number }>("select count(*)::int as count from portfolio_items where published = true"),
    getPublicContact(),
    getSiteUrl(),
    getHaiderSettings(),
  ]);
  const mode = storageMode();
  const storageLabel = mode === "postgres" ? "Postgres" : mode === "file" ? "Local file" : "Temporary";
  const cards = [
    { label: "Inquiries", value: String(Number(inquiries[0]?.count ?? 0)), href: "/admin/inquiries" },
    { label: "Services", value: String(catalog.length), href: "/admin/services" },
    { label: "Published FAQs", value: String(Number(faqs[0]?.count ?? 0)), href: "/admin/faqs" },
    { label: "Published projects", value: String(Number(projects[0]?.count ?? 0)), href: "/admin/portfolio" },
  ];
  return (
    <AdminFrame title="Overview" lede="The public site, the content this panel can save, and where those saves are stored.">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <Link
            key={card.label}
            href={card.href}
            className="hover-lift rounded-xl border border-white/10 bg-panel p-5"
          >
            <p className="text-xs tracking-[0.16em] text-mist uppercase">{card.label}</p>
            <p className="mt-3 font-display text-4xl text-white">{card.value}</p>
          </Link>
        ))}
      </div>
      <div className="mt-6 grid gap-3 lg:grid-cols-2 xl:grid-cols-4">
        <section className="rounded-xl border border-white/10 bg-panel p-5">
          <h2 className="text-xs tracking-[0.16em] text-mist uppercase">Public contact</h2>
          <p className="mt-3 text-sm">WhatsApp +{contact.whatsappE164}</p>
          <p className="mt-1 text-sm">{contact.email}</p>
          <Link href="/admin/contact" className="mt-4 inline-block text-sm text-white underline decoration-white/30 underline-offset-4">
            Edit contact
          </Link>
        </section>
        <section className="rounded-xl border border-white/10 bg-panel p-5">
          <h2 className="text-xs tracking-[0.16em] text-mist uppercase">Primary domain</h2>
          <p className="mt-3 text-sm">tackle.fit</p>
          <p className="mt-2 text-sm break-all text-mist">{siteUrl}</p>
          <Link href="/admin/domain" className="mt-4 inline-block text-sm text-white underline decoration-white/30 underline-offset-4">
            Live domain status
          </Link>
        </section>
        <section className="rounded-xl border border-white/10 bg-panel p-5">
          <h2 className="text-xs tracking-[0.16em] text-mist uppercase">HAIDER</h2>
          <p className="mt-3 font-display text-3xl text-white">{haider.enabled ? "On" : "Off"}</p>
          <p className="mt-2 text-sm text-mist">
            {openaiConfigured() ? "OPENAI_API_KEY is set, so replies use OpenAI." : "Replies use the free model. No API key is required."}
          </p>
          <Link href="/admin/haider" className="mt-4 inline-block text-sm text-white underline decoration-white/30 underline-offset-4">
            Edit HAIDER
          </Link>
        </section>
        <section className="rounded-xl border border-white/10 bg-panel p-5">
          <h2 className="text-xs tracking-[0.16em] text-mist uppercase">Storage</h2>
          <p className="mt-3 font-display text-3xl text-white">{storageLabel}</p>
          <p className="mt-3 text-sm leading-6 text-mist">{storageDetail()}</p>
        </section>
      </div>
    </AdminFrame>
  );
}
