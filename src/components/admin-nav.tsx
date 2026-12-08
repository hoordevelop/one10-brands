"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignOut } from "@/components/studio";

const links = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/pages", label: "Pages" },
  { href: "/admin/content", label: "Content" },
  { href: "/admin/contact", label: "Contact" },
  { href: "/admin/services", label: "Services" },
  { href: "/admin/portfolio", label: "Portfolio" },
  { href: "/admin/faqs", label: "FAQs" },
  { href: "/admin/testimonials", label: "Testimonials" },
  { href: "/admin/inquiries", label: "Inquiries" },
  { href: "/admin/domain", label: "Domain" },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <aside className="border-b border-white/10 bg-black/40 md:min-h-screen md:w-56 md:shrink-0 md:border-r md:border-b-0">
      <div className="px-4 pt-5 pb-3">
        <p className="font-display text-2xl tracking-[0.14em]">ONE10</p>
        <p className="text-[0.68rem] tracking-[0.18em] text-mist uppercase">Admin</p>
      </div>
      <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible">
        {links.map((link) => {
          const active = link.href === "/admin" ? pathname === "/admin" : pathname.startsWith(link.href);
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`px-3 py-2 text-sm whitespace-nowrap ${active ? "bg-white text-ink" : "text-mist hover:text-white"}`}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>
      <div className="flex gap-4 px-4 py-4 md:flex-col">
        <Link href="/" className="text-sm text-mist hover:text-white">
          View site
        </Link>
        <SignOut />
      </div>
    </aside>
  );
}
