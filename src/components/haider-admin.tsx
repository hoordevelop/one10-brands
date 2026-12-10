"use client";

import { useState } from "react";
import { HAIDER_LANGUAGES, LANGUAGE_LABELS, type HaiderLanguage } from "@/lib/haider/public";

type HaiderFormSettings = {
  enabled: boolean;
  instructions: string;
  welcomeTitle: string;
  welcomeBody: string;
  suggestions: string[];
  languages: HaiderLanguage[];
  model: string;
};

export function HaiderAdminForm({
  settings,
  configured,
  speechReason,
}: {
  settings: HaiderFormSettings;
  configured: boolean;
  speechReason: string;
}) {
  const [enabled, setEnabled] = useState(settings.enabled);
  const [instructions, setInstructions] = useState(settings.instructions);
  const [welcomeTitle, setWelcomeTitle] = useState(settings.welcomeTitle);
  const [welcomeBody, setWelcomeBody] = useState(settings.welcomeBody);
  const [suggestions, setSuggestions] = useState(settings.suggestions.join("\n"));
  const [languages, setLanguages] = useState<HaiderLanguage[]>(settings.languages);
  const [model, setModel] = useState(settings.model);
  const [apiKey, setApiKey] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const field = "mt-2 w-full rounded-lg border border-white/15 bg-ink px-3 py-3 text-sm text-white normal-case outline-none focus:border-red";

  return (
    <form
      className="max-w-3xl space-y-5"
      onSubmit={async (event) => {
        event.preventDefault();
        if (apiKey.trim()) {
          setApiKey("");
          setMessage("API keys are not saved here. Set OPENAI_API_KEY on the server. Nothing was stored.");
          return;
        }
        setBusy(true);
        setMessage("");
        try {
          const response = await fetch("/api/admin/haider", {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-one10-admin": "1" },
            body: JSON.stringify({
              enabled,
              instructions,
              welcomeTitle,
              welcomeBody,
              suggestions: suggestions.split("\n").map((item) => item.trim()).filter(Boolean),
              languages,
              model,
            }),
          });
          const data = (await response.json()) as { ok?: boolean; error?: string };
          setMessage(response.ok && data.ok ? "Saved." : data.error || "Save failed.");
        } catch {
          setMessage("Save failed.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} />
        HAIDER is visible on the site
      </label>

      <label className="block text-xs tracking-[0.16em] text-mist uppercase">
        Welcome message
        <input className={field} value={welcomeTitle} maxLength={120} onChange={(event) => setWelcomeTitle(event.target.value)} />
        <textarea className={`${field} mt-2`} rows={2} maxLength={240} value={welcomeBody} onChange={(event) => setWelcomeBody(event.target.value)} />
      </label>

      <label className="block text-xs tracking-[0.16em] text-mist uppercase">
        Suggested questions
        <textarea className={field} rows={5} value={suggestions} onChange={(event) => setSuggestions(event.target.value)} />
        <span className="mt-2 block text-xs tracking-normal normal-case text-mist">One question per line, up to six.</span>
      </label>

      <fieldset>
        <legend className="text-xs tracking-[0.16em] text-mist uppercase">Languages</legend>
        <div className="mt-3 flex flex-wrap gap-4">
          {HAIDER_LANGUAGES.map((language) => (
            <label key={language} className="flex items-center gap-2 text-sm normal-case">
              <input
                type="checkbox"
                checked={languages.includes(language)}
                onChange={(event) => {
                  setLanguages((current) => {
                    if (event.target.checked) return HAIDER_LANGUAGES.filter((item) => current.includes(item) || item === language);
                    return current.filter((item) => item !== language);
                  });
                }}
              />
              {LANGUAGE_LABELS[language]}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="block text-xs tracking-[0.16em] text-mist uppercase">
        System instructions
        <textarea className={field} rows={6} maxLength={4000} value={instructions} onChange={(event) => setInstructions(event.target.value)} />
        <span className="mt-2 block text-xs tracking-normal normal-case text-mist">
          These notes are added to HAIDER. Answers still have to come from the site, and a cleared box returns to the built-in note.
        </span>
      </label>

      <label className="block text-xs tracking-[0.16em] text-mist uppercase">
        Model name
        <input className={field} value={model} maxLength={64} onChange={(event) => setModel(event.target.value)} autoComplete="off" />
        <span className="mt-2 block text-xs tracking-normal normal-case text-mist">
          HAIDER answers with the free Pollinations model and does not need a key. This name is used only when OPENAI_API_KEY is set.
        </span>
      </label>

      <label className="block text-xs tracking-[0.16em] text-mist uppercase">
        API key
        <input
          type="password"
          className={field}
          value={apiKey}
          autoComplete="new-password"
          placeholder={configured ? "Set on the server" : "Not set"}
          onChange={(event) => setApiKey(event.target.value)}
        />
        <span className="mt-2 block text-xs tracking-normal normal-case text-mist">
          OPENAI_API_KEY is {configured ? "set, so HAIDER uses OpenAI" : "not set. HAIDER uses the free model"}. This field starts empty and is never saved.
        </span>
      </label>

      <p className="rounded-xl border border-white/10 bg-ink px-4 py-3 text-sm leading-6 text-mist">{speechReason}</p>

      {message ? <p className="text-sm text-white">{message}</p> : null}
      <button type="submit" className="rounded-lg bg-white px-4 py-3 text-sm text-ink disabled:opacity-60" disabled={busy}>
        Save HAIDER
      </button>
    </form>
  );
}
