"use client";

import { useEffect, useState } from "react";
import { tackleFitApi } from "@/lib/tackle-fit-client";

type ServiceOption = { slug: string; name: string };

const empty = {
  fullName: "",
  businessName: "",
  email: "",
  whatsapp: "",
  websiteUrl: "",
  projectScope: "",
  budgetRange: "",
  timeline: "",
  additionalNotes: "",
  website: "",
};

export function QuoteForm({ services }: { services: ServiceOption[] }) {
  const [values, setValues] = useState(empty);
  const [selected, setSelected] = useState<string[]>([]);
  const [challengeId, setChallengeId] = useState("");
  const [message, setMessage] = useState("");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);

  async function prepare() {
    setReady(false);
    setChallengeId("");
    try {
      const data = await tackleFitApi.createContactChallenge("quote");
      setChallengeId(data.challengeId);
      setReady(true);
    } catch {
      setMessage("The quote form could not be prepared. Refresh and try again.");
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void prepare();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function update(key: keyof typeof empty, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function toggle(slug: string) {
    setSelected((current) => (current.includes(slug) ? current.filter((item) => item !== slug) : [...current, slug]));
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setMessage("");
    if (!challengeId) {
      setMessage("The form is still preparing. Wait a moment.");
      void prepare();
      return;
    }
    if (selected.length === 0) {
      setMessage("Select at least one service.");
      return;
    }
    setBusy(true);
    try {
      const data = await tackleFitApi.submitQuoteRequest({
        ...values,
        websiteUrl: values.websiteUrl || undefined,
        budgetRange: values.budgetRange || undefined,
        timeline: values.timeline || undefined,
        additionalNotes: values.additionalNotes || undefined,
        serviceSlugs: selected,
        challengeId,
      });
      setReference(data.referenceCode);
      if (data.email === "sent") {
        setMessage("Your quote request is saved and the studio has been notified.");
      } else if (data.email === "failed") {
        setMessage("Your quote request is saved, but the notification email did not send.");
      } else {
        setMessage("Your quote request is saved. Email notification is not connected yet, so it is kept on file.");
      }
    } catch (error) {
      const fieldErrors = (error as { fieldErrors?: Record<string, string> }).fieldErrors;
      const first = fieldErrors ? Object.values(fieldErrors)[0] : "";
      setMessage(first || (error instanceof Error ? error.message : "We couldn't send that. Try again."));
      void prepare();
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    "mt-2 w-full rounded-lg border border-white/15 bg-ink px-3 py-3 text-sm text-white outline-none placeholder:text-white/30 focus:border-red";

  return (
    <form onSubmit={onSubmit} className="relative space-y-5" noValidate>
      <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden>
        <label htmlFor="quote-website">Website</label>
        <input id="quote-website" tabIndex={-1} autoComplete="off" value={values.website} onChange={(event) => update("website", event.target.value)} />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block text-[0.72rem] tracking-[0.18em] text-mist uppercase">
          Full name
          <input required className={inputClass} value={values.fullName} onChange={(event) => update("fullName", event.target.value)} />
        </label>
        <label className="block text-[0.72rem] tracking-[0.18em] text-mist uppercase">
          Business name
          <input required className={inputClass} value={values.businessName} onChange={(event) => update("businessName", event.target.value)} />
        </label>
        <label className="block text-[0.72rem] tracking-[0.18em] text-mist uppercase">
          Email
          <input required type="email" className={inputClass} value={values.email} onChange={(event) => update("email", event.target.value)} />
        </label>
        <label className="block text-[0.72rem] tracking-[0.18em] text-mist uppercase">
          WhatsApp number
          <input required className={inputClass} placeholder="Country code and number" value={values.whatsapp} onChange={(event) => update("whatsapp", event.target.value)} />
        </label>
      </div>
      <fieldset>
        <legend className="text-[0.72rem] tracking-[0.18em] text-mist uppercase">Services</legend>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {services.map((service) => (
            <label key={service.slug} className="flex items-center gap-3 rounded-lg border border-white/10 bg-ink px-3 py-3 text-sm text-white">
              <input
                type="checkbox"
                className="accent-red"
                checked={selected.includes(service.slug)}
                onChange={() => toggle(service.slug)}
              />
              {service.name}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block text-[0.72rem] tracking-[0.18em] text-mist uppercase">
        Website URL (optional)
        <input className={inputClass} placeholder="https://" value={values.websiteUrl} onChange={(event) => update("websiteUrl", event.target.value)} />
      </label>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block text-[0.72rem] tracking-[0.18em] text-mist uppercase">
          Budget range (optional)
          <input className={inputClass} value={values.budgetRange} onChange={(event) => update("budgetRange", event.target.value)} />
        </label>
        <label className="block text-[0.72rem] tracking-[0.18em] text-mist uppercase">
          Timeline (optional)
          <input className={inputClass} value={values.timeline} onChange={(event) => update("timeline", event.target.value)} />
        </label>
      </div>
      <label className="block text-[0.72rem] tracking-[0.18em] text-mist uppercase">
        Project scope
        <textarea required minLength={15} rows={5} className={inputClass} value={values.projectScope} onChange={(event) => update("projectScope", event.target.value)} />
      </label>
      <label className="block text-[0.72rem] tracking-[0.18em] text-mist uppercase">
        Additional notes (optional)
        <textarea rows={3} className={inputClass} value={values.additionalNotes} onChange={(event) => update("additionalNotes", event.target.value)} />
      </label>
      <button
        type="submit"
        disabled={busy || Boolean(reference) || (!ready && !message)}
        className="hover-lift inline-flex min-h-12 items-center rounded-lg bg-red px-6 text-[0.78rem] font-semibold tracking-[0.14em] text-white uppercase disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy ? "Sending" : reference ? "Quote saved" : ready ? "Request a quote" : "Preparing form"}
      </button>
      <div role="status" aria-live="polite" className="min-h-6 text-sm text-white">
        {message}
        {reference ? <span className="mt-2 block text-mist">Reference {reference}</span> : null}
      </div>
    </form>
  );
}
