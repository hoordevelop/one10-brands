import { ContactForm } from "@/components/contact-form";
import { QuoteForm } from "@/components/quote-form";
import { Eyebrow, Placeholder } from "@/components/ui";
import { pageMeta } from "@/lib/seo";
import { getSiteContent } from "@/lib/website-api";

export async function generateMetadata() {
  return pageMeta({
    title: "Contact",
    description:
      "Start a project with One10 Brands Marketing. Send your name, business, email, WhatsApp, service, and a short description.",
    path: "/contact",
  });
}

export default async function ContactPage() {
  const site = await getSiteContent();
  const contact = site.contact;
  const services = site.services.map((service) => ({ slug: service.slug, name: service.name }));
  return (
    <div>
    <div className="mx-auto grid max-w-6xl gap-14 px-5 py-20 lg:grid-cols-12">
      <div className="lg:col-span-5">
        <Eyebrow>Contact</Eyebrow>
        <h1 className="mt-4 font-display text-6xl leading-[0.9] text-white">Let’s talk about the work.</h1>
        <p className="mt-6 text-base leading-8 text-mist">
          Tell us the business, the service you need, and what a useful outcome looks like. We reply with questions or a proposal. Sending the form does not create a contract.
        </p>
        <div className="mt-10 space-y-6 rounded-xl border border-white/10 bg-ink p-5">
          <div>
            <p className="text-[0.72rem] tracking-[0.18em] text-mist uppercase">WhatsApp</p>
            <a className="mt-2 inline-flex text-white" href={`https://wa.me/${contact.whatsappE164}`}>
              {contact.whatsappIsPlaceholder ? "Placeholder number" : `+${contact.whatsappE164}`}
              {contact.whatsappIsPlaceholder ? <Placeholder>Not connected</Placeholder> : null}
            </a>
            {contact.whatsappIsPlaceholder ? (
              <p className="mt-2 text-sm leading-6 text-mist">
                The link uses 000000000000 so the button works. It is not One10’s number. Replace it in Studio or in the site config before you share it.
              </p>
            ) : null}
          </div>
          <div>
            <p className="text-[0.72rem] tracking-[0.18em] text-mist uppercase">Email</p>
            <a className="mt-2 inline-flex text-white" href={`mailto:${contact.email}`}>
              {contact.email}
              {contact.emailIsPlaceholder ? <Placeholder>Not connected</Placeholder> : null}
            </a>
          </div>
        </div>
      </div>
      <div className="h-full rounded-xl border border-white/10 bg-panel/40 p-6 lg:col-span-7">
        <ContactForm services={services} />
      </div>
    </div>
    {site.sections.showQuoteCta ? (
      <section id="quote" className="mx-auto max-w-6xl px-5 pb-20">
        <div className="rounded-xl border border-white/10 bg-panel/40 p-6">
          <Eyebrow>Quote</Eyebrow>
          <h2 className="mt-4 font-display text-5xl text-white">Request a quote</h2>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-mist">
            Tell us the services, the scope, and the timing. A request is not a price and not a contract. We reply with questions or a written proposal.
          </p>
          <div className="mt-8">
            <QuoteForm services={services} />
          </div>
        </div>
      </section>
    ) : null}
    </div>
  );
}
