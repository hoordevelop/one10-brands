import { CmsArticle } from "@/components/cms-article";
import { Eyebrow } from "@/components/ui";
import { pageMeta } from "@/lib/seo";
import { getPublishedPage } from "@/lib/website-api";

export async function generateMetadata() {
  const page = await getPublishedPage("privacy");
  return pageMeta({
    title: "Privacy Policy",
    description: page?.metaDescription || "Draft privacy notice for the One10 Brands Marketing website, including the contact form and optional analytics.",
    path: "/privacy",
  });
}

export default async function PrivacyPage() {
  const page = await getPublishedPage("privacy");
  if (page) return <CmsArticle page={page} />;
  return <PrivacyDraft />;
}

function PrivacyDraft() {
  return (
    <article className="mx-auto max-w-3xl px-5 py-20">
      <Eyebrow>Legal draft</Eyebrow>
      <h1 className="mt-4 font-display text-6xl text-white">Privacy Policy</h1>
      <p className="mt-6 text-sm leading-7 text-mist">
        Draft prepared 16 November 2026. This is a plain-language starting point for the website, not legal advice and not a claim of registration, a data-protection officer, or a registered office. Have it reviewed and replace the notes in brackets before you rely on it.
      </p>
      <div className="mt-10 space-y-8 text-sm leading-7 text-mist">
        <section>
          <h2 className="text-xl text-white">Who this notice is for</h2>
          <p className="mt-2">
            This notice describes the One10 Brands Marketing website. [Add the legal entity name, number, and contact address when they exist. They are intentionally omitted here.]
          </p>
        </section>
        <section>
          <h2 className="text-xl text-white">What the contact form stores</h2>
          <p className="mt-2">
            If you send the form, we store your name, business name, email, WhatsApp number, chosen service, optional budget note, and project description. We also store whether a notification email was sent. For spam control we store a one-way hash of the network address for a short time, not a profile of you. Inquiries are kept so a message is not lost when email is unavailable.
          </p>
        </section>
        <section>
          <h2 className="text-xl text-white">HAIDER</h2>
          <p className="mt-2">
            If you open the HAIDER assistant, the messages in that chat are stored so the conversation can continue. History is limited, and a new chat starts a separate conversation. HAIDER answers from the pages on this site. The default model is called with no API key. If an OpenAI key is set on the server, that key stays there and is not sent to the browser.
          </p>
          <p className="mt-2">
            If you agree to be contacted, HAIDER asks for your name, email, WhatsApp number, the service you need, and a message. That is saved in the same inquiry list as the contact form. Voice input and read-aloud use your browser’s speech features. Server voice is used only when its key is configured; until then the assistant says server voice is unavailable.
          </p>
        </section>
        <section>
          <h2 className="text-xl text-white">Email</h2>
          <p className="mt-2">
            When Resend is connected, the same inquiry is emailed to the studio inbox you configure. If it is not connected, the inquiry stays in the site database and the form says so. We do not sell the contents of the form.
          </p>
        </section>
        <section>
          <h2 className="text-xl text-white">Analytics</h2>
          <p className="mt-2">
            Google Analytics, Google Tag Manager, and the Meta Pixel are included in the page only when their IDs are set in the environment. If those IDs are empty, those tags are not loaded. A Google Search Console verification meta tag is added only when that value is set.
          </p>
        </section>
        <section>
          <h2 className="text-xl text-white">Studio</h2>
          <p className="mt-2">
            The admin area is for the site owner. It asks for the owner email and a password. Inquiry contents are visible there and are not published on the marketing pages.
          </p>
        </section>
        <section>
          <h2 className="text-xl text-white">How long, and your requests</h2>
          <p className="mt-2">
            [Set a retention period.] Until that decision is written down, treat inquiries as kept for as long as the conversation may continue. To ask about a submission, use the WhatsApp number and email on the contact page.
          </p>
        </section>
      </div>
    </article>
  );
}
