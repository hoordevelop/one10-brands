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
  readonly code = "provider";

  constructor(message: string) {
    super(message);
    this.name = "HaiderProviderError";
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

const OVH_CHAT_URL = "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions";
const OVH_MODELS = ["gpt-oss-20b", "Meta-Llama-3_3-70B-Instruct"];

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Wait only for a short slot. A long free-tier window is handled by the next endpoint. */
function shortRetryMs(response: Response) {
  const header = response.headers.get("retry-after");
  const seconds = header ? Number(header) : 1.5;
  if (!Number.isFinite(seconds) || seconds <= 0) return 1500;
  if (seconds > 3) return 0;
  return Math.round(seconds * 1000);
}

async function completeAt(input: {
  url: string;
  model: string;
  messages: ChatTurn[];
  timeoutMs: number;
  headers?: Record<string, string>;
  maxTokens?: number;
}) {
  let response: Response;
  try {
    response = await fetch(input.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...input.headers },
      body: JSON.stringify({
        model: input.model,
        messages: input.messages,
        max_tokens: input.maxTokens ?? 700,
      }),
      signal: AbortSignal.timeout(input.timeoutMs),
    });
  } catch {
    return { text: "", retryMs: 0, failed: true };
  }
  if (response.status === 402 || response.status === 429 || response.status >= 500) {
    return { text: "", retryMs: shortRetryMs(response), failed: true };
  }
  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (!response.ok) return { text: "", retryMs: 0, failed: true };
  const record = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  const choice = Array.isArray(record.choices) ? (record.choices[0] as Record<string, unknown> | undefined) : undefined;
  const messageBody = choice?.message && typeof choice.message === "object" ? (choice.message as Record<string, unknown>) : null;
  return { text: readText(messageBody?.content), retryMs: 0, failed: false };
}

/**
 * Free chat with no API key. Pollinations is tried twice, quietly.
 * If that slot is full, OVH's anonymous models are tried. None of these failures are shown to the visitor.
 */
export class PollinationsProvider implements ChatProvider {
  readonly id = "pollinations";

  async complete(input: { model: string; messages: ChatTurn[] }) {
    const fitted = fitMessages(input.messages, FREE_PROMPT_CHARS);
    const first = await completeAt({
      url: FREE_CHAT_URL,
      model: FREE_MODEL,
      messages: fitted,
      timeoutMs: 22_000,
    });
    if (first.text) return first.text;
    if (first.retryMs > 0) {
      await sleep(first.retryMs);
      const second = await completeAt({
        url: FREE_CHAT_URL,
        model: FREE_MODEL,
        messages: fitted,
        timeoutMs: 22_000,
      });
      if (second.text) return second.text;
    }
    for (const model of OVH_MODELS) {
      const next = await completeAt({
        url: OVH_CHAT_URL,
        model,
        messages: input.messages,
        timeoutMs: 12_000,
        maxTokens: 500,
      });
      if (next.text) return next.text;
    }
    throw new HaiderProviderError("The model could not reply.");
  }
}

/**
 * OpenAI is used only when OPENAI_API_KEY is set.
 * If that call fails, HAIDER still tries the free endpoints before giving up.
 */
class FallbackProvider implements ChatProvider {
  readonly id: string;

  constructor(private readonly primary: ChatProvider | null, private readonly free: ChatProvider) {
    this.id = primary?.id ?? free.id;
  }

  async complete(input: { model: string; messages: ChatTurn[] }) {
    if (this.primary) {
      try {
        const text = await this.primary.complete(input);
        if (text.trim()) return text;
      } catch {
        // The free endpoints still get a turn.
      }
    }
    return this.free.complete(input);
  }
}

export function createChatProvider(): ChatProvider {
  const free = new PollinationsProvider();
  if (!openaiConfigured()) return free;
  return new FallbackProvider(new OpenAIProvider(process.env.OPENAI_API_KEY?.trim() ?? ""), free);
}

export function languageRule(choice: HaiderLanguage | "auto", allowed: HaiderLanguage[]) {
  void choice;
  void allowed;
  return [
    "Reply in the language of the visitor's latest message. There is no language menu.",
    "If they write Roman Urdu (Urdu in Latin letters), reply in Roman Urdu. Do not convert it into Urdu script unless they ask for Urdu script.",
    "If they write Urdu script, reply in Urdu script. If they write Arabic, reply in Arabic.",
    "If they mix languages, you may mix them the same way.",
  ].join(" ");
}
