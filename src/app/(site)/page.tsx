import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { HeroScene } from "@/components/hero-scene";
import { Counters, HeroGlow, Reveal, Tilt } from "@/components/motion";
import { ButtonLink, Eyebrow } from "@/components/ui";
import { PortfolioImage } from "@/components/portfolio-image";
import { getSiteUrl } from "@/lib/site-url";
import { getPublishedPage, getSiteContent } from "@/lib/website-api";

export default async function HomePage() {
  const [site, siteUrl, aboutPage] = await Promise.all([getSiteContent(), getSiteUrl(), getPublishedPage("about")]);
  const { services, featured, homeFaqs, portfolio, testimonials, contact, hero, why, process, sections } = site;
  const companyParagraphs = aboutPage?.paragraphs ?? [];
  const [headlineLead, ...headlineRest] = hero.headline.split(/(?<=\.)\s+/);
  const headlineTail = headlineRest.join(" ");

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ProfessionalService",
          name: "One10 Brands Marketing",
          url: siteUrl,
          description: hero.subtitle,
          areaServed: "Worldwide",
          knowsAbout: services.map((item) => item.name),
          ...(contact.emailIsPlaceholder ? {} : { email: contact.email }),
          ...(contact.whatsappIsPlaceholder ? {} : { telephone: `+${contact.whatsappE164}` }),
        }}
      />
      {sections.showHero ? <section className="relative overflow-hidden">
        <HeroGlow />
        <HeroScene />
        <div
          className="pointer-events-none absolute inset-0 z-[1] bg-[linear-gradient(100deg,rgba(9,9,9,0.94)_0%,rgba(9,9,9,0.78)_46%,rgba(9,9,9,0.28)_100%)]"
          aria-hidden
        />
        <div className="relative z-10 mx-auto grid min-h-[calc(100svh-4.5rem)] max-w-6xl items-end gap-12 px-5 pt-16 pb-20 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <Eyebrow>{hero.eyebrow}</Eyebrow>
            <h1 className="mt-6 max-w-4xl font-display text-[clamp(2.7rem,8vw,6.4rem)] leading-[0.88] tracking-tight text-white">
              {headlineLead}
              {headlineTail ? <span className="block text-white">{headlineTail}</span> : null}
            </h1>
            <p className="mt-8 max-w-xl text-lg leading-8 text-mist">{hero.subtitle}</p>
            <div className="mt-10 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href={hero.primaryCtaHref}>{hero.primaryCtaLabel}</ButtonLink>
              <ButtonLink href={hero.secondaryCtaHref} variant="ghost">
                {hero.secondaryCtaLabel}
              </ButtonLink>
            </div>
          </div>
          <div className="relative lg:col-span-4">
            <Tilt>
              <div className="relative border border-white/10 bg-panel/70 p-6">
                <span className="absolute top-0 left-0 h-8 w-8 border-t border-l border-red" />
                <span className="absolute right-0 bottom-0 h-8 w-8 border-r border-b border-red" />
                <p className="type-3d font-display text-[7rem] leading-none text-white/90">10</p>
                <p className="mt-2 text-sm leading-6 text-mist">
                  A full-service agency for companies that want the brand, the campaigns, and the systems behind them handled together.
                </p>
              </div>
            </Tilt>
          </div>
        </div>
      </section> : null}

      <div className="border-y border-white/10 bg-panel">
        <div className="mx-auto flex max-w-6xl flex-wrap gap-x-5 gap-y-2 px-5 py-4">
          {services.map((item) => (
            <span key={item.slug} className="text-[0.72rem] tracking-[0.16em] text-white/70 uppercase">
              {item.name}
            </span>
          ))}
        </div>
      </div>

      <section className="mx-auto grid max-w-6xl gap-12 px-5 py-16 sm:py-24 lg:grid-cols-12">
        <Reveal className="lg:col-span-7">
          <Eyebrow>The company</Eyebrow>
          <h2 className="mt-4 font-display text-5xl leading-none text-white sm:text-6xl">
            Marketing with a point of view, and the discipline to ship it.
          </h2>
          <div className="mt-6 space-y-4 text-base leading-8 text-mist">
            {(companyParagraphs.length ? companyParagraphs : [hero.subtitle]).map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          <Link href="/about" className="mt-8 inline-flex text-sm tracking-[0.16em] text-white uppercase">
            About One10
          </Link>
        </Reveal>
        <Reveal className="lg:col-span-5" delay={0.1}>
          <Counters />
          <p className="mt-6 text-sm leading-6 text-mist">
            These figures describe the offer: twelve service lines and five stages of work. They are not client counts or performance claims.
          </p>
        </Reveal>
      </section>

      {sections.showServices ? <section className="border-t border-white/10 bg-panel/30">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:py-24">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <Eyebrow>Services</Eyebrow>
              <h2 className="mt-4 font-display text-5xl text-white sm:text-6xl">What we take on</h2>
            </div>
            <ButtonLink href="/services" variant="ghost">
              All services
            </ButtonLink>
          </div>
          <div className="mt-12 grid gap-4 md:grid-cols-2">
            {featured.map((service, index) => (
              <Tilt key={service.slug}>
                  <Link href={`/services/${service.slug}`} className="group block h-full border border-white/10 bg-ink p-6 transition hover:border-red/80">
                  <p className="type-3d font-display text-3xl text-red">{String(index + 1).padStart(2, "0")}</p>
                  <h3 className="type-3d mt-4 font-display text-4xl text-white">{service.name}</h3>
                  <p className="mt-3 text-sm leading-7 text-mist">{service.summary}</p>
                  <span className="mt-6 inline-flex text-xs tracking-[0.18em] text-white uppercase">View service</span>
                </Link>
              </Tilt>
            ))}
          </div>
        </div>
      </section> : null}

      {sections.showWhyOne10 ? <section id="why" className="mx-auto max-w-6xl px-5 py-16 sm:py-24">
        <Eyebrow>Why One10</Eyebrow>
        <h2 className="mt-4 max-w-3xl font-display text-5xl text-white sm:text-6xl">A team you can brief once.</h2>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {why.map((point) => (
            <Tilt key={point.title}>
              <article className="h-full border border-white/10 bg-ink p-6">
                <h3 className="type-3d font-display text-3xl text-white">{point.title}</h3>
                <p className="mt-3 text-sm leading-7 text-mist">{point.text}</p>
              </article>
            </Tilt>
          ))}
        </div>
      </section> : null}

      {sections.showProcess ? <section id="process" className="border-t border-white/10">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:py-24">
          <Eyebrow>Our process</Eyebrow>
          <h2 className="mt-4 font-display text-5xl text-white sm:text-6xl">Five stages. No mystery middle.</h2>
          <ol className="mt-12 grid gap-6 lg:grid-cols-5">
            {process.map((step) => (
              <li key={step.n}>
                <Tilt>
                  <div className="h-full border border-white/10 bg-ink p-5">
                    <p className="type-3d font-display text-4xl text-white">{step.n}</p>
                    <h3 className="type-3d mt-3 text-lg text-white">{step.title}</h3>
                    <p className="mt-3 text-sm leading-6 text-mist">{step.text}</p>
                  </div>
                </Tilt>
              </li>
            ))}
          </ol>
        </div>
      </section> : null}

      {sections.showPortfolio ? <section className="bg-panel/40">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:py-24">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <Eyebrow>Portfolio</Eyebrow>
              <h2 className="mt-4 font-display text-5xl text-white">{portfolio.length ? "Selected work" : "Room for the work"}</h2>
            </div>
            <Link href="/work" className="text-sm tracking-[0.16em] text-white uppercase">
              Our work
            </Link>
          </div>
          {portfolio.length ? (
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {portfolio.slice(0, 3).map((item) => (
              <Tilt key={item.id}>
                <article className="h-full overflow-hidden border border-white/10 bg-ink">
                  <PortfolioImage id={item.imageId} src={item.imageUrl} alt={item.title} />
                  <div className="p-6">
                    <h3 className="mt-3 font-display text-3xl text-white">{item.title}</h3>
                    <p className="mt-3 text-sm leading-6 text-mist">{item.summary}</p>
                  </div>
                </article>
              </Tilt>
            ))}
          </div>
          ) : (
            <p className="mt-8 max-w-2xl text-sm leading-7 text-mist">Published projects will show here. Nothing on this page is a sample client or a result.</p>
          )}
        </div>
      </section> : null}

      {sections.showTestimonials && testimonials.length > 0 ? (
        <section className="mx-auto max-w-6xl px-5 py-16 sm:py-24">
          <Eyebrow>Client words</Eyebrow>
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {testimonials.map((item) => (
              <Tilt key={item.id}>
                <blockquote className="h-full border border-white/10 bg-ink p-6">
                  <p className="type-3d text-lg leading-8 text-white">“{item.quote}”</p>
                  <footer className="mt-4 text-sm text-mist">
                    {item.attribution}
                    {item.role ? ` — ${item.role}` : ""}
                  </footer>
                </blockquote>
              </Tilt>
            ))}
          </div>
        </section>
      ) : null}

      {sections.showFaq ? <section className="border-t border-white/10">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:py-24 lg:grid-cols-2">
          <div>
            <Eyebrow>FAQ</Eyebrow>
            <h2 className="mt-4 font-display text-5xl text-white">Before you write.</h2>
            <Link href="/faq" className="mt-6 inline-flex text-sm tracking-[0.16em] uppercase">
              All questions
            </Link>
          </div>
          <div className="grid gap-3">
            {homeFaqs.slice(0, 4).map((item) => (
              <details key={item.id} className="rounded-xl border border-white/10 bg-ink px-5 py-4">
                <summary className="cursor-pointer text-lg text-white">{item.question}</summary>
                <p className="pt-3 text-sm leading-7 text-mist">{item.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section> : null}

      <section className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-8 px-5 py-16 sm:flex-row sm:items-center sm:py-20">
          <h2 className="max-w-xl font-display text-5xl leading-none text-white sm:text-6xl">
            Tell us what the business needs next.
          </h2>
          <div className="flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/contact">Get Started</ButtonLink>
            {sections.showQuoteCta ? (
              <ButtonLink href="/contact#quote" variant="ghost">
                Request a quote
              </ButtonLink>
            ) : null}
          </div>
        </div>
      </section>
    </>
  );
}
