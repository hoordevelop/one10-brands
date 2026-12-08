import Link from "next/link";
import { AdminFrame } from "@/components/admin-shell";
import { catalog } from "@/content/catalog";
import { sql } from "@/lib/db";
import { getPublicContact } from "@/lib/content-store";
import { getSiteUrl } from "@/lib/site-url";

export const metadata = { title: "Admin" };

export default async function AdminHomePage() {
  const [inquiries, faqs, projects, contact, siteUrl] = await Promise.all([
    sql<{ count: number }>("select count(*)::int as count from inquiries"),
    sql<{ count: number }>("select count(*)::int as count from faqs where published = true"),
    sql<{ count: number }>("select count(*)::int as count from portfolio_items where published = true"),
    getPublicContact(),
    getSiteUrl(),
  ]);
  const cards = [
    { label: "Inquiries", value: String(Number(inquiries[0]?.count ?? 0)), href: "/admin/inquiries" },
    { label: "Services", value: String(catalog.length), href: "/admin/services" },
    { label: "Published FAQs", value: String(Number(faqs[0]?.count ?? 0)), href: "/admin/faqs" },
    { label: "Published projects", value: String(Number(projects[0]?.count ?? 0)), href: "/admin/portfolio" },
  ];
  return (
    <AdminFrame title="Home" lede="The public site, the content this panel can save, and where the site is being served.">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <Link key={card.label} href={card.href} className="border border-white/10 bg-panel p-4 hover:border-white/30">
            <p className="text-xs tracking-[0.16em] text-mist uppercase">{card.label}</p>
            <p className="mt-3 font-display text-4xl">{card.value}</p>
          </Link>
        ))}
      </div>
      <div className="mt-6 grid gap-3 lg:grid-cols-2">
        <section className="border border-white/10 p-4">
          <h2 className="text-sm tracking-[0.16em] text-mist uppercase">Public contact</h2>
          <p className="mt-3 text-sm">WhatsApp +{contact.whatsappE164}</p>
          <p className="mt-1 text-sm">{contact.email}</p>
          <Link href="/admin/contact" className="mt-4 inline-block text-sm text-white underline">
            Edit contact
          </Link>
        </section>
        <section className="border border-white/10 p-4">
          <h2 className="text-sm tracking-[0.16em] text-mist uppercase">Where the site is served</h2>
          <p className="mt-3 text-sm break-all">{siteUrl}</p>
          <p className="mt-2 text-sm text-mist">Custom domain tackle.fit, intended host Vercel.</p>
          <Link href="/admin/domain" className="mt-4 inline-block text-sm text-white underline">
            Live domain status
          </Link>
        </section>
      </div>
    </AdminFrame>
  );
}
