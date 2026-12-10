"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { HaiderClientConfig } from "@/lib/haider/public";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
};

type ChatResponse = {
  ok?: boolean;
  code?: string;
  messages?: ChatMessage[];
};

const OPENING = "Hi, I’m HAIDER. How can I help you?";

function isRtl(text: string) {
  return /[\u0590-\u08FF]/.test(text);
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

function IconClose() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none">
      <path d="M3 3l8 8M11 3 3 11" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

export function HaiderChat({ config }: { config: HaiderClientConfig }) {
  const titleId = useId();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [typing, setTyping] = useState(false);
  const [rateNote, setRateNote] = useState("");

  const lastUser = [...messages].reverse().find((item) => item.role === "user")?.content ?? "";
  const dir = isRtl(lastUser) ? "rtl" : "ltr";

  useEffect(() => {
    if (!open || loaded) return;
    let cancel = false;
    void (async () => {
      try {
        const response = await fetch("/api/haider/chat");
        const data = (await response.json()) as ChatResponse;
        if (!cancel && response.ok && Array.isArray(data.messages)) setMessages(data.messages);
      } catch {
        // The panel still opens. The next send asks the server again.
      } finally {
        if (!cancel) setLoaded(true);
      }
    })();
    return () => {
      cancel = true;
    };
  }, [open, loaded]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const narrow = window.matchMedia("(max-width: 639px)").matches;
    if (!narrow) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  useEffect(() => {
    const node = scrollerRef.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
  }, [messages, typing, rateNote, open]);

  async function send(text: string) {
    const message = text.trim();
    if (!message || typing) return;
    setDraft("");
    setRateNote("");
    setMessages((current) => [
      ...current,
      { id: `local-${Date.now()}`, role: "user", content: message, createdAt: new Date().toISOString() },
    ]);
    setTyping(true);
    try {
      const response = await fetch("/api/haider/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send", message, language: "auto" }),
      });
      const data = (await response.json()) as ChatResponse;
      if (Array.isArray(data.messages) && data.messages.length > 0) setMessages(data.messages);
      if (data.code === "rate_limited") setRateNote("Too many messages. Please wait a few minutes.");
    } catch {
      // A dropped connection leaves the question in the thread. The server already retries a model call.
    } finally {
      setTyping(false);
    }
  }

  if (!config.enabled) return null;

  if (!open) {
    return (
      <button
        type="button"
        className="fixed right-5 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-[70] flex h-14 w-14 items-center justify-center rounded-full bg-red text-white shadow-[0_12px_40px_rgba(215,25,32,0.35)] motion-safe:transition-transform motion-safe:duration-200 motion-safe:hover:scale-[1.03]"
        aria-label="Open HAIDER"
        aria-expanded={false}
        onClick={() => setOpen(true)}
      >
        <IconChat />
      </button>
    );
  }

  return (
    <div
      role="dialog"
      aria-labelledby={titleId}
      dir={dir}
      className="haider-in fixed z-[70] flex flex-col overflow-hidden border border-white/10 bg-panel text-white shadow-[0_24px_80px_rgba(0,0,0,0.45)] inset-0 h-[100dvh] w-full sm:inset-auto sm:right-5 sm:bottom-24 sm:h-[min(40rem,calc(100dvh-7.5rem))] sm:w-[24rem] sm:rounded-2xl"
    >
      <div className="h-0.5 bg-red" />
      <header className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
        <h2 id={titleId} className="font-display text-2xl tracking-[0.14em] text-white">
          HAIDER
        </h2>
        <button
          type="button"
          className="grid h-8 w-8 place-items-center rounded-full text-mist hover:bg-white/5 hover:text-white"
          aria-label="Close"
          onClick={() => setOpen(false)}
        >
          <IconClose />
        </button>
      </header>

      <div ref={scrollerRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-4" aria-live="polite">
        {messages.length === 0 ? <p className="text-sm leading-6 text-white">{OPENING}</p> : null}

        {messages.map((message) => {
          const mine = message.role === "user";
          return (
            <article key={message.id} className={mine ? "ms-auto max-w-[85%]" : "me-auto max-w-[85%]"} dir={isRtl(message.content) ? "rtl" : "ltr"}>
              <div className={mine ? "rounded-2xl bg-red px-3 py-2 text-sm leading-6 whitespace-pre-wrap text-white" : "rounded-2xl border border-white/10 bg-ink px-3 py-2 text-sm leading-6 whitespace-pre-wrap text-white"}>
                {message.content}
              </div>
              <time className="mt-1 block px-1 text-[0.65rem] text-mist" dateTime={message.createdAt}>
                {stamp(message.createdAt)}
              </time>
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
            HAIDER is typing
          </p>
        ) : null}

        {rateNote ? <p className="text-sm text-mist">{rateNote}</p> : null}
      </div>

      <form
        className="border-t border-white/10 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        onSubmit={(event) => {
          event.preventDefault();
          void send(draft);
        }}
      >
        <div className="flex items-end gap-2">
          <label className="sr-only" htmlFor="haider-message">
            Message
          </label>
          <textarea
            id="haider-message"
            ref={inputRef}
            rows={1}
            value={draft}
            maxLength={2000}
            placeholder="Message"
            className="max-h-28 min-h-11 flex-1 resize-none rounded-xl border border-white/15 bg-ink px-3 py-3 text-sm text-white outline-none placeholder:text-white/30 focus:border-red"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void send(draft);
              }
            }}
          />
          <button type="submit" className="rounded-xl bg-red px-3 py-3 text-sm text-white disabled:opacity-60" disabled={typing || draft.trim() === ""}>
            Send
          </button>
        </div>
      </form>
    </div>
  );
}
