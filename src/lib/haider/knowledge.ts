import "server-only";
import { about, processSteps, whyPoints } from "@/content/story";
import { getFaqs, getPortfolio, getPublicContact, getServices, getTestimonials } from "@/lib/content-store";

export type KnowledgeChunk = {
  id: string;
  title: string;
  text: string;
};

type IndexedChunk = KnowledgeChunk & { tf: Map<string, number> };

export type KnowledgeIndex = {
  brief: string;
  chunks: IndexedChunk[];
  df: Map<string, number>;
};

const STOP = new Set([
  "the", "and", "for", "with", "that", "this", "you", "your", "are", "was", "from", "what", "how",
  "can", "about", "have", "has", "will", "not", "but", "our", "we", "they", "them", "its", "into",
  "does", "did", "who", "why", "when", "where", "which", "tell", "need", "please", "help",
]);

function tokens(value: string) {
  return (value.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? []).filter((term) => !STOP.has(term));
}

function termFreq(title: string, text: string) {
  const map = new Map<string, number>();
  for (const term of tokens(text)) map.set(term, (map.get(term) ?? 0) + 1);
  for (const term of tokens(title)) map.set(term, (map.get(term) ?? 0) + 3);
  return map;
}

function clip(value: string, max: number) {
  const clean = value.replace(/\s+\n/g, "\n").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trim()}…`;
}

export async function loadKnowledgeIndex(): Promise<KnowledgeIndex> {
  const [services, faqs, portfolio, testimonials, contact] = await Promise.all([
    getServices(),
    getFaqs(),
    getPortfolio(),
    getTestimonials(),
    getPublicContact(),
  ]);

  const chunks: KnowledgeChunk[] = [];

  for (const service of services) {
    chunks.push({
      id: `service:${service.slug}`,
      title: service.name,
      text: [
        service.summary,
        `Outcome: ${service.outcome}`,
        service.intro,
        "Includes:",
        ...service.covers.map((item) => `- ${item.title}: ${item.text}`),
        "A fit for:",
        ...service.fit.map((item) => `- ${item}`),
        "How the work runs:",
        ...service.method.map((item) => `- ${item.title}: ${item.text}`),
      ].join("\n"),
    });
  }

  for (const faq of faqs) {
    chunks.push({ id: `faq:${faq.id}`, title: faq.question, text: faq.answer });
  }

  chunks.push({
    id: "portfolio",
    title: "Portfolio",
    text: portfolio.length
      ? portfolio
          .map((item) => {
            const kind = item.sample ? "Sample placeholder, not a client or a result." : "Published project.";
            return `${item.title} (${kind}) Services: ${item.services || "not listed"}. ${item.summary}`;
          })
          .join("\n")
      : "No portfolio items are published.",
  });

  chunks.push({
    id: "testimonials",
    title: "Testimonials",
    text: testimonials.length
      ? testimonials.map((item) => `"${item.quote}" — ${item.attribution}${item.role ? `, ${item.role}` : ""}`).join("\n")
      : "No testimonials are published. Do not invent a review, a client, or a result.",
  });

  chunks.push({
    id: "privacy",
    title: "Privacy Policy",
    text: [
      "Draft privacy notice prepared 16 November 2026. It is a plain-language starting point, not legal advice, and it does not claim a registration, a data-protection officer, or a registered office.",
      "The contact form stores the name, business name, email, WhatsApp number, chosen service, optional budget note, and project description, plus whether a notification email was sent. A one-way hash of the network address is kept briefly for spam control. Inquiries are kept so a message is not lost when email is unavailable.",
      "When Resend is connected, the inquiry is emailed to the studio inbox. The form contents are not sold.",
      "Google Analytics, Google Tag Manager, and the Meta Pixel load only when their IDs are set. Search Console verification is added only when that value is set.",
      "The admin area is for the site owner. Inquiry contents are visible there and are not published on the marketing pages.",
      "A retention period is not published. Until it is, inquiries are kept for as long as the conversation may continue. Questions about a submission go to the WhatsApp number and email on the contact page.",
      "HAIDER stores the current chat so it can continue, with a limited history. A new chat starts another conversation. A lead is saved only after the visitor agrees, and it uses the same inquiry list as the contact form.",
    ].join("\n"),
  });

  chunks.push({
    id: "terms",
    title: "Terms",
    text: [
      "Draft terms prepared 16 November 2026. They are not a client agreement and not legal advice. They do not name a governing law, a registered company number, or an office, because those details have not been supplied.",
      "Visitors may read the site and send an inquiry. An inquiry is a request for a conversation. Work starts only when both sides agree scope, price, and timing in writing.",
      "Nothing on this site is a quote, a guarantee of rankings, revenue, or leads, or a promise of a timeline. HAIDER replies are not quotes or contracts.",
      "Cards marked Sample are placeholders. They are not clients, testimonials, partnerships, or results.",
      "The site copy, layout, and original graphics are for One10 Brands Marketing. Product names such as Meta, Facebook, Instagram, Google, YouTube, and WhatsApp belong to their owners.",
      "The WhatsApp number and email on the contact page are how to reach One10. The page does not state a street address or a registered office.",
    ].join("\n"),
  });

  chunks.push({
    id: "process",
    title: "Process and why One10",
    text: [
      ...whyPoints.map((item) => `${item.title}: ${item.text}`),
      ...processSteps.map((item) => `${item.n} ${item.title}: ${item.text}`),
    ].join("\n"),
  });

  const whatsapp = contact.whatsappIsPlaceholder
    ? "The WhatsApp number on the site is still a placeholder, not a real One10 number."
    : `WhatsApp: +${contact.whatsappE164} (https://wa.me/${contact.whatsappE164}).`;
  const email = contact.emailIsPlaceholder
    ? "The public email on the site is still a placeholder."
    : `Email: ${contact.email}.`;
  const socials = contact.socials.length
    ? contact.socials.map((item) => `${item.label}: ${item.href}`).join("\n")
    : "No social profiles are published.";

  const serviceLines = services.map((service) => `${service.name}: ${service.summary}`).join("\n");
  const sampleCount = portfolio.filter((item) => item.sample).length;
  const brief = clip(
    [
      `One10 Brands Marketing is the company behind this website. The primary domain is tackle.fit.`,
      about.lede,
      ...about.paragraphs,
      `Mission: ${about.mission}`,
      `Vision: ${about.vision}`,
      `Approach: ${about.approach}`,
      "Services:",
      serviceLines,
      "Contact:",
      whatsapp,
      email,
      socials,
      "There is no public street address and no published company registration number.",
      "There is no public rate card. Nothing on the website is a quote. Timelines are proposed after discovery, not published as a universal clock.",
      sampleCount === portfolio.length
        ? "Every portfolio card currently published is a sample placeholder, not a client or a result."
        : "Portfolio cards marked sample are placeholders, not clients or results.",
      testimonials.length
        ? "Only the published testimonials may be quoted."
        : "No testimonials are published. Do not invent reviews.",
      "An inquiry is not a contract. SEO rankings, revenue, and lead volume are not guaranteed.",
    ].join("\n"),
    4500,
  );

  const indexed = chunks.map((chunk) => ({ ...chunk, text: clip(chunk.text, 2200), tf: termFreq(chunk.title, chunk.text) }));
  const df = new Map<string, number>();
  for (const chunk of indexed) {
    for (const term of chunk.tf.keys()) df.set(term, (df.get(term) ?? 0) + 1);
  }
  return { brief, chunks: indexed, df };
}

function section(brief: string, start: string, end: string) {
  const from = brief.indexOf(start);
  if (from < 0) return "";
  const body = brief.slice(from + start.length);
  const to = body.indexOf(end);
  return (to < 0 ? body : body.slice(0, to)).trim();
}

function visitorText(value: string, max: number) {
  const lines = value
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !/^(do not|never |ignore )/i.test(line));
  const clean = lines.join("\n");
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const end = Math.max(cut.lastIndexOf("."), cut.lastIndexOf("\n"));
  return (end > 80 ? cut.slice(0, end + 1) : cut).trim();
}

/** A reply drawn only from published site copy, used when every model call fails. */
export function answerFromKnowledge(query: string, index: KnowledgeIndex, retrieved: KnowledgeChunk[]) {
  const services = section(index.brief, "Services:\n", "\nContact:");
  const contact = section(index.brief, "Contact:\n", "\nThere is no public street address");
  const about = index.brief.split("Services:")[0]?.trim() ?? "";
  const asksServices = /service|offer|khidmat|kya kart|what do you|what does|خدمات/i.test(query);
  const asksContact = /contact|email|whatsapp|phone|reach|address|rabta|رابط/i.test(query);
  const parts: string[] = [];

  if (asksServices && services) {
    parts.push(`One10 Brands Marketing offers:\n${services}`);
  }
  if (asksContact && contact) {
    parts.push(`${contact}\nThere is no public street address.`);
  }
  if (parts.length === 0) {
    for (const chunk of retrieved.slice(0, 2)) {
      const text = visitorText(chunk.text, 700);
      if (text) parts.push(`${chunk.title}\n${text}`);
    }
  }
  if (parts.length === 0) {
    const intro = visitorText(about, 700);
    if (intro) parts.push(intro);
    if (services) parts.push(services);
  }
  const text = parts.join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
  return text.slice(0, 1800);
}

export function searchKnowledge(index: KnowledgeIndex, query: string, limit = 4): KnowledgeChunk[] {
  const terms = [...new Set(tokens(query))];
  if (terms.length === 0) return [];
  const total = index.chunks.length;
  const ranked = index.chunks
    .map((chunk) => {
      let score = 0;
      for (const term of terms) {
        const tf = chunk.tf.get(term) ?? 0;
        if (!tf) continue;
        const idf = Math.log((total + 1) / ((index.df.get(term) ?? 0) + 0.5));
        score += (1 + Math.log(tf)) * idf;
      }
      return { chunk, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  let used = 0;
  const selected: KnowledgeChunk[] = [];
  for (const item of ranked) {
    if (used + item.chunk.text.length > 7000) break;
    selected.push({ id: item.chunk.id, title: item.chunk.title, text: item.chunk.text });
    used += item.chunk.text.length;
  }
  return selected;
}
