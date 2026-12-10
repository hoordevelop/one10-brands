import "server-only";
import type { HaiderLanguage } from "@/lib/haider/public";
import { openaiConfigured } from "@/lib/haider/settings";

export type ChatTurn = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type ChatProvider = {
  readonly id: string;
  complete(input: { model: string; messages: ChatTurn[] }): Promise<string>;
};

export class HaiderProviderError extends Error {
  readonly code: "provider" | "busy";

  constructor(message: string, code: "provider" | "busy" = "provider") {
    super(message);
    this.name = "HaiderProviderError";
    this.code = code;
  }
}

/** Anonymous Pollinations model. No API key. */
export const FREE_MODEL = "openai-fast";
const FREE_CHAT_URL = "https://text.pollinations.ai/openai/chat/completions";
const FREE_PROMPT_CHARS = 15_000;

function redact(value: string) {
  return value.replace(/sk-[A-Za-z0-9_-]{8,}/g, "[redacted]").replace(/Bearer\s+\S+/gi, "Bearer [redacted]").slice(0, 280);
}

function readText(content: unknown) {
  if (typeof content === "string") return content.trim();
  if (!Array.isArray(content)) return "";
  return content
    .map((part) => {
      if (typeof part === "string") return part;
      if (part && typeof part === "object" && "text" in part && typeof part.text === "string") return part.text;
      return "";
    })
    .join("")
    .trim();
}

export class OpenAIProvider implements ChatProvider {
  readonly id = "openai";

  constructor(private readonly apiKey: string) {}

  async complete(input: { model: string; messages: ChatTurn[] }) {
    const reasoning = /^gpt-5/i.test(input.model);
    const body: Record<string, unknown> = {
      model: input.model,
      messages: input.messages,
      max_completion_tokens: 900,
    };
    if (reasoning) body.reasoning_effort = "minimal";
    else body.temperature = 0.3;

    let payload = await this.post(body);
    const unsupported =
      payload.status === 400 &&
      /max_completion_tokens|reasoning_effort|temperature/i.test(JSON.stringify(payload.data).slice(0, 500));
    if (unsupported) {
      const fallback: Record<string, unknown> = {
        model: input.model,
        messages: input.messages,
        max_tokens: 700,
      };
      if (!reasoning) fallback.temperature = 0.3;
      payload = await this.post(fallback);
    }
    if (!payload.ok) {
      throw new HaiderProviderError(redact(payload.message || "The model could not reply."));
    }
    const text = readText(payload.content);
    if (!text) throw new HaiderProviderError("The model returned an empty reply.");
    return text;
  }

  private async post(body: Record<string, unknown>) {
    let response: Response;
    try {
      response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(28_000),
      });
    } catch {
      throw new HaiderProviderError("The model could not be reached.");
    }
    let data: unknown = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }
    const record = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
    const error = record.error && typeof record.error === "object" ? (record.error as Record<string, unknown>) : null;
    const message = typeof error?.message === "string" ? error.message : "";
    const choice = Array.isArray(record.choices) ? (record.choices[0] as Record<string, unknown> | undefined) : undefined;
    const messageBody = choice?.message && typeof choice.message === "object" ? (choice.message as Record<string, unknown>) : null;
    return {
      ok: response.ok,
      status: response.status,
      data,
      message,
      content: messageBody?.content,
    };
  }
}

function fitMessages(messages: ChatTurn[], max: number) {
  const clone = messages.map((message) => ({ ...message }));
  const size = () => clone.reduce((total, message) => total + message.content.length, 0);
  if (size() <= max) return clone;
  const system = clone.find((message) => message.role === "system");
  if (!system) return clone;
  const others = size() - system.content.length;
  const room = Math.max(800, max - others);
  if (system.content.length > room) system.content = system.content.slice(0, room);
  return clone;
}

/**
 * Free, anonymous chat. Pollinations Classic serves openai-fast with no key.
 * A 402 means the shared free slot is busy, not that HAIDER is unconfigured.
 */
export class PollinationsProvider implements ChatProvider {
  readonly id = "pollinations";

  async complete(input: { model: string; messages: ChatTurn[] }) {
    const messages = fitMessages(input.messages, FREE_PROMPT_CHARS);
    let response: Response;
    try {
      response = await fetch(FREE_CHAT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: FREE_MODEL,
          messages,
          max_tokens: 700,
        }),
        signal: AbortSignal.timeout(28_000),
      });
    } catch {
      throw new HaiderProviderError("The model could not be reached.");
    }
    if (response.status === 402 || response.status === 429) {
      throw new HaiderProviderError("HAIDER is busy. Wait a moment and try again.", "busy");
    }
    let data: unknown = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }
    if (!response.ok) {
      throw new HaiderProviderError("The model could not reply.");
    }
    const record = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
    const choice = Array.isArray(record.choices) ? (record.choices[0] as Record<string, unknown> | undefined) : undefined;
    const messageBody = choice?.message && typeof choice.message === "object" ? (choice.message as Record<string, unknown>) : null;
    const text = readText(messageBody?.content);
    if (!text) throw new HaiderProviderError("The model returned an empty reply.");
    return text;
  }
}

/** OpenAI is used only when OPENAI_API_KEY is set. Otherwise HAIDER calls Pollinations. */
export function createChatProvider(): ChatProvider {
  if (openaiConfigured()) return new OpenAIProvider(process.env.OPENAI_API_KEY?.trim() ?? "");
  return new PollinationsProvider();
}

export function languageRule(choice: HaiderLanguage | "auto", allowed: HaiderLanguage[]) {
  const names: Record<HaiderLanguage, string> = {
    en: "English",
    "roman-urdu": "Roman Urdu (Latin letters, not Urdu script)",
    ur: "Urdu in Urdu script",
    ar: "Arabic",
  };
  const allowedNames = allowed.map((language) => names[language]).join(", ");
  const selected =
    choice === "auto"
      ? "The visitor left the language on auto. Reply in the language of their latest message."
      : `The visitor selected ${names[choice]}. Use it unless their latest message is clearly in another allowed language.`;
  return [
    `Allowed reply languages: ${allowedNames}.`,
    selected,
    "English, Roman Urdu, Urdu, and Arabic may be mixed when the visitor mixes them.",
    "If the visitor writes Roman Urdu, reply in Roman Urdu. Do not convert Roman Urdu into Urdu script unless they ask for Urdu script.",
    "If they write Urdu script, reply in Urdu script. If they write Arabic, reply in Arabic.",
    "If they write a language that is not allowed, reply in the first allowed language and say which languages HAIDER can use.",
  ].join(" ");
}
