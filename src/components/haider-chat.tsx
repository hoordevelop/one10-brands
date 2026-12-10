"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { catalog } from "@/content/catalog";
import {
  chromeLanguage,
  isContactPrompt,
  speechLocale,
  textDirection,
  UI_COPY,
  type HaiderChoice,
  type HaiderClientConfig,
  type UiCopy,
} from "@/lib/haider/public";

type SpeechRec = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRec;
  webkitSpeechRecognition?: new () => SpeechRec;
};

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
};

type ChatResponse = {
  ok?: boolean;
  error?: string;
  code?: string;
  messages?: ChatMessage[];
  openLead?: boolean;
};

const inputClass =
  "mt-1 w-full rounded-lg border border-white/15 bg-ink px-3 py-2 text-sm text-white outline-none placeholder:text-white/30 focus:border-red";

let clientSpeech: { mic: boolean; speaker: boolean } | null = null;

function readSpeech() {
  if (clientSpeech) return clientSpeech;
  const win = window as SpeechWindow;
  clientSpeech = {
    mic: typeof (win.SpeechRecognition ?? win.webkitSpeechRecognition) === "function",
    speaker: "speechSynthesis" in window,
  };
  return clientSpeech;
}

function useSpeechSupport() {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  return mounted ? readSpeech() : null;
}

function stamp(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(date);
}

function IconChat() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" fill="none">
      <path d="M5 16.5 3.5 20.5 8 18.5A8.5 8.5 0 1 0 5 16.5Z" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function HaiderChat({ config }: { config: HaiderClientConfig }) {
  const titleId = useId();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRec | null>(null);
  const voiceFollow = useRef(false);
  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [language, setLanguage] = useState<HaiderChoice>("auto");
  const [typing, setTyping] = useState(false);
  const [noticeCode, setNoticeCode] = useState<"" | "not_configured">("");
  const [errorCode, setErrorCode] = useState<"" | "failed" | "tooMany" | "busy">("");
  const [canRetry, setCanRetry] = useState(false);
  const [copiedId, setCopiedId] = useState("");
  const [lead, setLead] = useState<null | "ask" | "form" | "done">(null);
  const [leadCode, setLeadCode] = useState<"" | "sent" | "skipped" | "failed">("");
  const [leadError, setLeadError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [leadBusy, setLeadBusy] = useState(false);
  const [leadFields, setLeadFields] = useState({ fullName: "", email: "", whatsapp: "", service: "", message: "", website: "" });
  const speech = useSpeechSupport();
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const [voiceNote, setVoiceNote] = useState("");

  const lastUser = [...messages].reverse().find((item) => item.role === "user")?.content ?? "";
  const copy = UI_COPY[chromeLanguage(language, lastUser)];
  const dir = textDirection(language, lastUser);
  const lastAssistant = [...messages].reverse().find((item) => item.role === "assistant");

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      window.speechSynthesis?.cancel();
    };
  }, []);

  useEffect(() => {
    if (!open || loaded) return;
    let cancel = false;
    void (async () => {
      try {
        const response = await fetch("/api/haider/chat");
        const data = (await response.json()) as ChatResponse;
        if (!cancel && response.ok && Array.isArray(data.messages)) setMessages(data.messages);
      } catch {
        // The panel still opens. The next send will try again.
      } finally {
        if (!cancel) setLoaded(true);
      }
    })();
    return () => {
      cancel = true;
    };
  }, [open, loaded]);

  useEffect(() => {
    if (!open || minimized) return;
    inputRef.current?.focus();
  }, [open, minimized]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setMinimized(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (!open || minimized) return;
    const narrow = window.matchMedia("(max-width: 639px)").matches;
    if (!narrow) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open, minimized]);

  useEffect(() => {
    const node = scrollerRef.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
  }, [messages, typing, lead, noticeCode, errorCode, open, minimized]);

  function stopVoice() {
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    setListening(false);
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  }

  function speak(text: string) {
    if (muted || !speech?.speaker || !text.trim()) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = speechLocale(language, text);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  async function post(action: "send" | "regenerate" | "retry" | "new" | "clear", message?: string) {
    setTyping(action === "send" || action === "regenerate" || action === "retry");
    setErrorCode("");
    setCanRetry(false);
    try {
      const response = await fetch("/api/haider/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, message, language }),
      });
      const data = (await response.json()) as ChatResponse;
      if (Array.isArray(data.messages)) setMessages(data.messages);
      if (data.code === "not_configured") {
        setNoticeCode("not_configured");
        setCanRetry(true);
        return;
      }
      if (data.code === "rate_limited") {
        setErrorCode("tooMany");
        return;
      }
      if (data.code === "busy") {
        setErrorCode("busy");
        setCanRetry(true);
        return;
      }
      if (!response.ok || !data.ok) {
        setErrorCode("failed");
        setCanRetry(action !== "new" && action !== "clear");
        return;
      }
      setNoticeCode("");
      if (data.openLead) setLead((current) => (current === "done" ? current : "form"));
      if ((action === "send" || action === "retry" || action === "regenerate") && voiceFollow.current) {
        const spoken = [...(data.messages ?? [])].reverse().find((item) => item.role === "assistant");
        if (spoken) speak(spoken.content);
        voiceFollow.current = false;
      }
      if (action === "new" || action === "clear") {
        setLead(null);
        setLeadCode("");
        setNoticeCode("");
      }
    } catch {
      setErrorCode("failed");
      setCanRetry(true);
    } finally {
      setTyping(false);
    }
  }

  function send(text: string, fromVoice = false) {
    const message = text.trim();
    if (!message || typing) return;
    setDraft("");
    setNoticeCode("");
    voiceFollow.current = fromVoice;
    setMessages((current) => [
      ...current,
      { id: `local-${Date.now()}`, role: "user", content: message, createdAt: new Date().toISOString() },
    ]);
    void post("send", message);
  }

  function startMic() {
    const win = window as SpeechWindow;
    const Ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!Ctor) {
      setVoiceNote(copy.micUnavailable);
      return;
    }
    stopVoice();
    const recognition = new Ctor();
    recognition.lang = speechLocale(language, draft);
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript?.trim() ?? "";
      if (transcript) send(transcript, true);
    };
    recognition.onerror = (event) => {
      setListening(false);
      if (event.error === "aborted" || event.error === "no-speech") return;
      setVoiceNote(event.error === "not-allowed" ? copy.micUnavailable : copy.micUnavailable);
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
      setVoiceNote("");
    } catch {
      setVoiceNote(copy.micUnavailable);
    }
  }

  async function submitLead(event: React.FormEvent) {
    event.preventDefault();
    setLeadBusy(true);
    setLeadError("");
    setFieldErrors({});
    try {
      const response = await fetch("/api/haider/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ consent: true, ...leadFields }),
      });
      const data = (await response.json()) as { ok?: boolean; error?: string; email?: string; fieldErrors?: Record<string, string> };
      if (!response.ok || !data.ok) {
        setFieldErrors(data.fieldErrors ?? {});
        setLeadError(data.fieldErrors ? copy.leadInvalid : copy.failed);
        return;
      }
      setLead("done");
      setLeadCode(data.email === "sent" ? "sent" : data.email === "failed" ? "failed" : "skipped");
    } catch {
      setLeadError(copy.failed);
    } finally {
      setLeadBusy(false);
    }
  }

  async function copyText(message: ChatMessage) {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopiedId(message.id);
      window.setTimeout(() => setCopiedId((current) => (current === message.id ? "" : current)), 1600);
    } catch {
      setCopiedId("");
    }
  }

  const launcher = (
    <button
      type="button"
      className="fixed right-5 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-[70] flex h-14 w-14 items-center justify-center rounded-full bg-red text-white shadow-[0_12px_40px_rgba(215,25,32,0.35)] motion-safe:transition-transform motion-safe:duration-200 motion-safe:hover:scale-[1.03]"
      aria-label={copy.open}
      aria-expanded={open}
      onClick={() => {
        setOpen(true);
        setMinimized(false);
      }}
    >
      <IconChat />
    </button>
  );

  if (!open) return launcher;

  if (minimized) {
    return (
      <div className="haider-in fixed right-5 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-[70] flex items-center gap-3 rounded-full border border-white/10 bg-panel py-2 pr-2 pl-4 text-white shadow-[0_12px_40px_rgba(0,0,0,0.35)]">
        <Status configured={config.configured} copy={copy} />
        <span className="font-display text-xl tracking-[0.14em]">HAIDER</span>
        <button type="button" className="rounded-full px-3 py-1 text-xs text-mist hover:text-white" onClick={() => setMinimized(false)}>
          {copy.expand}
        </button>
        <button type="button" className="rounded-full px-3 py-1 text-xs text-mist hover:text-white" onClick={() => { setOpen(false); setMinimized(false); stopVoice(); }}>
          {copy.close}
        </button>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-labelledby={titleId}
      dir={dir}
      lang={dir === "rtl" ? (chromeLanguage(language, lastUser) === "ur" ? "ur" : "ar") : language === "roman-urdu" ? "ur-Latn" : "en"}
      className="haider-in fixed z-[70] flex flex-col overflow-hidden border border-white/10 bg-panel text-white shadow-[0_24px_80px_rgba(0,0,0,0.45)] inset-0 h-[100dvh] w-full sm:inset-auto sm:right-5 sm:bottom-24 sm:h-[min(40rem,calc(100dvh-7.5rem))] sm:w-[24rem] sm:rounded-2xl"
    >
      <div className="h-0.5 bg-red" />
      <header className="border-b border-white/10 px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id={titleId} className="font-display text-2xl tracking-[0.14em] text-white">HAIDER</h2>
          <Status configured={config.configured} copy={copy} />
        </div>
        <div className="mt-2 flex gap-1 overflow-x-auto">
          <HeaderButton label={copy.newChat} onClick={() => { stopVoice(); void post("new"); }} />
          <HeaderButton label={copy.clear} onClick={() => { stopVoice(); void post("clear"); }} />
          <HeaderButton label={copy.minimize} onClick={() => setMinimized(true)} />
          <HeaderButton label={copy.close} onClick={() => { setOpen(false); stopVoice(); }} />
        </div>
      </header>

      <div ref={scrollerRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-4" aria-live="polite">
        {messages.length === 0 ? (
          <div>
            <p className="font-display text-3xl leading-none text-white">{config.welcomeTitle}</p>
            <p className="mt-3 text-sm leading-6 text-mist">{config.welcomeBody}</p>
            {config.suggestions.length > 0 ? (
              <div className="mt-5 flex flex-col gap-2">
                {config.suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    className="rounded-xl border border-white/10 bg-ink px-3 py-2 text-start text-sm text-white hover:border-red/70"
                    onClick={() => {
                      if (isContactPrompt(suggestion)) setLead("ask");
                      else send(suggestion);
                    }}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {messages.map((message) => {
          const mine = message.role === "user";
          return (
            <article key={message.id} className={mine ? "ms-auto max-w-[85%]" : "me-auto max-w-[85%]"} dir={textDirection("auto", message.content)}>
              <div className={mine ? "rounded-2xl bg-red px-3 py-2 text-sm leading-6 text-white" : "rounded-2xl border border-white/10 bg-ink px-3 py-2 text-sm leading-6 text-white"}>
                {message.content}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 px-1">
                <time className="text-[0.65rem] text-mist" dateTime={message.createdAt}>{stamp(message.createdAt)}</time>
                {mine ? null : (
                  <>
                    <button type="button" className="text-[0.65rem] text-mist hover:text-white" onClick={() => void copyText(message)}>
                      {copiedId === message.id ? copy.copied : copy.copy}
                    </button>
                    {message.id === lastAssistant?.id ? (
                      <button type="button" className="text-[0.65rem] text-mist hover:text-white" disabled={typing} onClick={() => void post("regenerate")}>
                        {copy.regenerate}
                      </button>
                    ) : null}
                    {speech?.speaker ? (
                      <button type="button" className="text-[0.65rem] text-mist hover:text-white" onClick={() => speak(message.content)}>
                        {copy.read}
                      </button>
                    ) : null}
                  </>
                )}
              </div>
            </article>
          );
        })}

        {typing ? (
          <p className="flex items-center gap-2 text-xs text-mist">
            <span className="flex gap-1" aria-hidden>
              <span className="h-1.5 w-1.5 rounded-full bg-mist motion-safe:animate-pulse" />
              <span className="h-1.5 w-1.5 rounded-full bg-mist motion-safe:animate-pulse motion-safe:[animation-delay:120ms]" />
              <span className="h-1.5 w-1.5 rounded-full bg-mist motion-safe:animate-pulse motion-safe:[animation-delay:240ms]" />
            </span>
            {copy.typing}
          </p>
        ) : null}

        {noticeCode === "not_configured" ? <p className="rounded-xl border border-white/10 bg-ink px-3 py-2 text-sm leading-6 text-mist" dir="auto">{copy.notConfiguredNotice}</p> : null}
        {errorCode === "tooMany" ? <p className="text-sm text-mist" dir="auto">{copy.tooMany}</p> : null}
        {errorCode === "busy" ? <p className="text-sm text-mist" dir="auto">{copy.busy}</p> : null}
        {errorCode === "failed" ? <p className="text-sm text-mist" dir="auto">{copy.failed}</p> : null}
        {canRetry ? (
          <button type="button" className="text-sm text-white underline decoration-white/30 underline-offset-4" onClick={() => void post("retry")}>
            {copy.retry}
          </button>
        ) : null}

        {lead === "ask" ? (
          <div className="rounded-xl border border-white/10 bg-ink p-3">
            <p className="text-sm leading-6">{copy.permission}</p>
            <div className="mt-3 flex gap-2">
              <button type="button" className="rounded-lg bg-red px-3 py-2 text-sm text-white" onClick={() => setLead("form")}>{copy.yes}</button>
              <button type="button" className="rounded-lg border border-white/15 px-3 py-2 text-sm" onClick={() => setLead(null)}>{copy.no}</button>
            </div>
          </div>
        ) : null}

        {lead === "form" ? (
          <form className="relative space-y-3 rounded-xl border border-white/10 bg-ink p-3" onSubmit={(event) => void submitLead(event)}>
            <p className="text-sm leading-6">{copy.permission}</p>
            <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden>
              <label htmlFor="haider-website">Website</label>
              <input id="haider-website" tabIndex={-1} autoComplete="off" value={leadFields.website} onChange={(event) => setLeadFields((current) => ({ ...current, website: event.target.value }))} />
            </div>
            <LeadField label={copy.name} error={fieldErrors.fullName}>
              <input className={inputClass} autoComplete="name" required value={leadFields.fullName} onChange={(event) => setLeadFields((current) => ({ ...current, fullName: event.target.value }))} />
            </LeadField>
            <LeadField label={copy.email} error={fieldErrors.email}>
              <input type="email" className={inputClass} autoComplete="email" required value={leadFields.email} onChange={(event) => setLeadFields((current) => ({ ...current, email: event.target.value }))} />
            </LeadField>
            <LeadField label={copy.whatsapp} error={fieldErrors.whatsapp}>
              <input className={inputClass} autoComplete="tel" inputMode="tel" required value={leadFields.whatsapp} onChange={(event) => setLeadFields((current) => ({ ...current, whatsapp: event.target.value }))} />
            </LeadField>
            <LeadField label={copy.service} error={fieldErrors.service}>
              <select className={inputClass} required value={leadFields.service} onChange={(event) => setLeadFields((current) => ({ ...current, service: event.target.value }))}>
                <option value="">{copy.service}</option>
                {catalog.map((item) => (
                  <option key={item.slug} value={item.slug}>{item.name}</option>
                ))}
              </select>
            </LeadField>
            <LeadField label={copy.message} error={fieldErrors.message}>
              <textarea className={inputClass} required rows={3} value={leadFields.message} onChange={(event) => setLeadFields((current) => ({ ...current, message: event.target.value }))} />
            </LeadField>
            {leadError ? <p className="text-sm text-mist">{leadError}</p> : null}
            <div className="flex gap-2">
              <button type="submit" className="rounded-lg bg-red px-3 py-2 text-sm text-white disabled:opacity-60" disabled={leadBusy}>{copy.submit}</button>
              <button type="button" className="rounded-lg border border-white/15 px-3 py-2 text-sm" onClick={() => setLead(null)}>{copy.no}</button>
            </div>
          </form>
        ) : null}

        {lead === "done" ? (
          <p className="rounded-xl border border-white/10 bg-ink px-3 py-2 text-sm leading-6 text-mist" dir="auto">
            {leadCode === "sent" ? copy.emailSent : leadCode === "failed" ? copy.emailFailed : copy.emailSkipped}
          </p>
        ) : null}
      </div>

      <form
        className="border-t border-white/10 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        onSubmit={(event) => {
          event.preventDefault();
          send(draft);
        }}
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <label className="text-[0.65rem] tracking-[0.14em] text-mist uppercase" htmlFor="haider-language">
            {copy.language}
            <select
              id="haider-language"
              className="ms-2 rounded-md border border-white/15 bg-ink px-2 py-1 text-xs tracking-normal text-white normal-case"
              value={language}
              onChange={(event) => setLanguage(event.target.value as HaiderChoice)}
            >
              <option value="auto">{copy.auto}</option>
              {config.languages.map((item) => (
                <option key={item} value={item}>{item === "en" ? "English" : item === "roman-urdu" ? "Roman Urdu" : item === "ur" ? "اردو" : "العربية"}</option>
              ))}
            </select>
          </label>
          <button type="button" className="text-xs text-mist hover:text-white" onClick={() => setLead("ask")}>{copy.contactTeam}</button>
        </div>
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            rows={1}
            value={draft}
            maxLength={2000}
            placeholder={copy.placeholder}
            className="max-h-28 min-h-11 flex-1 resize-none rounded-xl border border-white/15 bg-ink px-3 py-3 text-sm text-white outline-none placeholder:text-white/30 focus:border-red"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                send(draft);
              }
            }}
          />
          <button type="submit" className="rounded-xl bg-red px-3 py-3 text-sm text-white disabled:opacity-60" disabled={typing || draft.trim() === ""}>
            {copy.send}
          </button>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {speech?.mic ? (
            <button type="button" className="rounded-lg border border-white/15 px-3 py-1.5 text-xs hover:border-red" onClick={startMic} disabled={listening}>
              {listening ? copy.stop : copy.speak}
            </button>
          ) : speech ? (
            <p className="text-xs leading-5 text-mist">{copy.micUnavailable}</p>
          ) : null}
          {speech?.speaker ? (
            <button type="button" className="rounded-lg border border-white/15 px-3 py-1.5 text-xs hover:border-red" onClick={() => setMuted((current) => { if (!current) window.speechSynthesis?.cancel(); return !current; })}>
              {muted ? copy.unmute : copy.mute}
            </button>
          ) : speech ? (
            <p className="text-xs leading-5 text-mist">{copy.speakerUnavailable}</p>
          ) : null}
          {listening || speaking ? (
            <button type="button" className="rounded-lg border border-white/15 px-3 py-1.5 text-xs hover:border-red" onClick={stopVoice}>
              {copy.stop}
            </button>
          ) : null}
        </div>
        {voiceNote ? <p className="mt-2 text-xs leading-5 text-mist">{voiceNote}</p> : null}
        {speech && !speech.mic && !config.speechServer ? <p className="mt-2 text-xs leading-5 text-mist">{copy.serverSpeech}</p> : null}
      </form>
    </div>
  );
}

function Status({ configured, copy }: { configured: boolean; copy: UiCopy }) {
  return (
    <p className="flex shrink-0 items-center gap-2 text-xs whitespace-nowrap text-mist">
      <span className={`h-2 w-2 rounded-full ${configured ? "bg-[#3DDC97]" : "bg-mist"}`} aria-hidden />
      {configured ? copy.online : copy.notConfigured}
    </p>
  );
}

function HeaderButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="shrink-0 rounded-lg px-2 py-1 text-xs whitespace-nowrap text-mist hover:bg-white/5 hover:text-white" onClick={onClick}>
      {label}
    </button>
  );
}

function LeadField({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block text-[0.68rem] tracking-[0.14em] text-mist uppercase">
      {label}
      {children}
      {error ? <span className="mt-1 block text-xs tracking-normal text-red normal-case">{error}</span> : null}
    </label>
  );
}
