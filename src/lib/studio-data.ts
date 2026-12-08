import "server-only";
import { defaultFaqs } from "@/content/faq";
import { samplePortfolio } from "@/content/portfolio";
import { getServices } from "@/lib/content-store";
import { sql } from "@/lib/db";

export async function loadStudioEditor() {
  const [settings, faqs, projects, quotes, services] = await Promise.all([
    sql<{ key: string; value: string }>("select key, value from site_settings"),
    sql<{ id: string; question: string; answer: string; published: boolean }>(
      "select id, question, answer, published from faqs order by sort_order asc",
    ),
    sql<{ id: string; title: string; summary: string; services: string; sample: boolean; published: boolean; image_id: string | null }>(
      "select id, title, summary, services, sample, published, image_id from portfolio_items order by sort_order asc",
    ),
    sql<{ id: string; quote: string; attribution: string; role: string; published: boolean }>(
      "select id, quote, attribution, role, published from testimonials order by sort_order asc",
    ),
    getServices(),
  ]);
  const map = new Map(settings.map((row) => [row.key, row.value]));
  return {
    contact: {
      whatsapp: map.get("whatsapp_e164") ?? "",
      email: map.get("public_email") ?? "",
      instagram: map.get("social_instagram") ?? "",
      linkedin: map.get("social_linkedin") ?? "",
      facebook: map.get("social_facebook") ?? "",
      x: map.get("social_x") ?? "",
      youtube: map.get("social_youtube") ?? "",
    },
    faqs:
      faqs.length > 0
        ? faqs.map((item) => ({ ...item, published: Boolean(item.published) }))
        : defaultFaqs.map((item) => ({ ...item, published: true })),
    projects:
      projects.length > 0
        ? projects.map((item) => ({
            id: item.id,
            title: item.title,
            summary: item.summary,
            services: item.services,
            sample: Boolean(item.sample),
            published: Boolean(item.published),
            imageId: item.image_id ?? "",
          }))
        : samplePortfolio.map((item) => ({ ...item, published: true, imageId: "" })),
    quotes: quotes.map((item) => ({ ...item, published: Boolean(item.published) })),
    services: services.map((service) => ({
      slug: service.slug,
      name: service.name,
      summary: service.summary,
      outcome: service.outcome,
      intro: service.intro,
    })),
  };
}
