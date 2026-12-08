import { catalog } from "@/content/catalog";

export type AdminPage = {
  title: string;
  path: string;
  source: string;
  editHref: string | null;
};

export function publicPages(): AdminPage[] {
  return [
    {
      title: "Home",
      path: "/",
      source: "Services, work, FAQs, and the about story",
      editHref: "/admin/services",
    },
    {
      title: "About",
      path: "/about",
      source: "src/content/story.ts. This panel does not edit that file.",
      editHref: null,
    },
    {
      title: "Services",
      path: "/services",
      source: "Service catalog. Studio can override the summary, outcome, and opening.",
      editHref: "/admin/services",
    },
    ...catalog.map((item) => ({
      title: item.name,
      path: `/services/${item.slug}`,
      source: "src/content/services.ts, with studio overrides for the summary, outcome, and opening.",
      editHref: "/admin/services",
    })),
    {
      title: "Our Work",
      path: "/work",
      source: "Portfolio saved in the database, or the sample file until you save.",
      editHref: "/admin/portfolio",
    },
    {
      title: "FAQ",
      path: "/faq",
      source: "FAQs saved in the database, or the built-in file until you save.",
      editHref: "/admin/faqs",
    },
    {
      title: "Contact",
      path: "/contact",
      source: "Contact details saved in the database, or the defaults until you save.",
      editHref: "/admin/contact",
    },
    {
      title: "Privacy",
      path: "/privacy",
      source: "src/app/(site)/privacy/page.tsx. This panel does not edit that file.",
      editHref: null,
    },
    {
      title: "Terms",
      path: "/terms",
      source: "src/app/(site)/terms/page.tsx. This panel does not edit that file.",
      editHref: null,
    },
  ];
}
