import { Eyebrow } from "@/components/ui";
import type { PublicPage } from "@/lib/website-api";

export function CmsArticle({ page }: { page: PublicPage }) {
  return (
    <article className="mx-auto max-w-3xl px-5 py-20">
      {page.eyebrow ? <Eyebrow>{page.eyebrow}</Eyebrow> : null}
      <h1 className="mt-4 font-display text-6xl text-white">{page.title}</h1>
      {page.subtitle ? <p className="mt-6 text-lg leading-8 text-mist">{page.subtitle}</p> : null}
      <div className="mt-10 space-y-4 text-sm leading-7 text-mist">
        {page.paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
    </article>
  );
}
