# One10 Brands Marketing

Production site for One10 Brands Marketing. Next.js, React, TypeScript, Tailwind CSS, and Framer Motion.

## Run locally

```bash
npm install
npm run dev
```

Do not set `DATABASE_URL` on this machine. With it unset, inquiries, Studio edits, and image uploads are stored in a local database file at `data/pglite`. That file survives a restart of this server and is not committed.

The published Vercel app has no durable disk. Portfolio, FAQ, and upload changes there disappear when the process stops unless `DATABASE_URL` points at Postgres. This project does not add another storage service. Set Postgres on Vercel when those edits need to last in production.

## Edit the public site without code

Open `/admin` after `ADMIN_EMAIL` and `ADMIN_PASSWORD` are both set. If either is missing, the panel says it is not configured.

Sign-in asks for that email and the password. It does not send a code.

- Overview, pages, contact, services, portfolio, FAQs, testimonials, inquiries, and HAIDER.

## HAIDER

The assistant is the chat button on the public site. It answers from the site’s services, FAQs, contact details, policies, and portfolio. It does not invent a price, a client, or a timeline.

Replies use Pollinations (`openai-fast`) with no API key. Set `OPENAI_API_KEY` only if you want OpenAI instead. The admin page at `/admin/haider` can turn HAIDER off, edit the welcome and suggested questions, choose languages, and set the OpenAI model name. The API key field on that page is always empty and is never saved.

`HAIDER_SPEECH_API_KEY` is optional. Microphone and read-aloud use the browser when it supports them. Server voice stays unavailable until that key is set and a provider is connected.

Leads collected in the chat are saved with the other inquiries. The business column says Via HAIDER.

- Domain: tackle.fit is the primary domain. The page shows the live response. It does not call the Vercel API unless a token is already configured, and it cannot remove or replace tackle.fit. Without a token, it lists the Vercel dashboard steps for adding another domain later.

Leave contact fields blank to keep the WhatsApp number and email in `src/content/site.ts`. Testimonials stay off the public site until you publish a real, approved quote. Portfolio cards should stay marked Sample until they are real projects. Do not invent clients or results.

## Edit in the repository

| File | What it controls |
| --- | --- |
| `src/content/site.ts` | Default WhatsApp number and public email |
| `src/content/services.ts` | Full service pages. Studio can override the summary, outcome, and opening only |
| `src/content/story.ts` | About copy, why One10, and the five process stages |
| `src/content/faq.ts` | Built-in FAQs, used until Studio saves its own |
| `src/content/portfolio.ts` | Built-in sample slots, used until Studio saves projects |

Changes in those files need a new publish.

## Contact form

The form checks fields in the browser and again on the server. It rejects a hidden honeypot, a submission faster than three seconds, a reused token, and too many attempts from one network. The inquiry is stored before email is attempted.

Inquiry email sends only when `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, and `INQUIRY_NOTIFY_EMAIL` are all set.
