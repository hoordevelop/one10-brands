import type { MetadataRoute } from "next";
import { catalog } from "@/content/catalog";
import { getSiteUrl } from "@/lib/site-url";
import { getPublicServices } from "@/lib/website-api";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [base, services] = await Promise.all([getSiteUrl(), getPublicServices()]);
  const slugs = services.length ? services.map((item) => item.slug) : catalog.map((item) => item.slug);
  const paths = [
    "/",
    "/about",
    "/services",
    "/work",
    "/contact",
    "/faq",
    "/privacy",
    "/terms",
    ...slugs.map((slug) => `/services/${slug}`),
  ];
  return paths.map((path) => ({
    url: path === "/" ? `${base}/` : `${base}${path}`,
    lastModified: new Date(),
    changeFrequency: path === "/" ? "weekly" : "monthly",
    priority: path === "/" ? 1 : 0.7,
  }));
}
