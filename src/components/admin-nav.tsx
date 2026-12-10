"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const groups = [
  {
    label: "Site",
    links: [
      { href: "/admin", label: "Overview" },
      { href: "/admin/pages", label: "Pages" },
      { href: "/admin/domain", label: "Domain" },
    ],
  },
  {
    label: "Content",
    links: [
      { href: "/admin/content", label: "Content" },
      { href: "/admin/contact", label: "Contact" },
      { href: "/admin/services", label: "Services" },
      { href: "/admin/portfolio", label: "Portfolio" },
      { href: "/admin/faqs", label: "FAQs" },
      { href: "/admin/testimonials", label: "Testimonials" },
    ],
  },
  {
    label: "Inbox",
    links: [{ href: "/admin/inquiries", label: "Inquiries" }],
  },
  {
    label: "Assistant",
    links: [{ href: "/admin/haider", label: "HAIDER" }],
  },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <aside className="border-b border-white/10 bg-panel md:sticky md:top-0 md:flex md:h-screen md:flex-col md:border-r md:border-b-0">
      <div className="px-5 pt-5 pb-3">
        <p className="font-display text-2xl tracking-[0.12em] text-white">ONE10</p>
        <p className="text-[0.68rem] tracking-[0.18em] text-mist uppercase">Admin</p>
      </div>
      <nav className="flex gap-6 overflow-x-auto px-3 pb-4 md:flex-1 md:flex-col md:gap-6 md:overflow-visible md:px-3" aria-label="Admin">
        {groups.map((group) => (
          <div key={group.label} className="min-w-max md:min-w-0">
            <p className="px-3 pb-1 text-[0.65rem] tracking-[0.16em] text-mist uppercase">{group.label}</p>
            <div className="flex gap-1 md:flex-col">
              {group.links.map((link) => {
                const active = link.href === "/admin" ? pathname === "/admin" : pathname.startsWith(link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={`rounded-lg px-3 py-2 text-sm whitespace-nowrap ${active ? "bg-white text-ink" : "text-mist hover:bg-white/5 hover:text-white"}`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    </aside>
  );
}
