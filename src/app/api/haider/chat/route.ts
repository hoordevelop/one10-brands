import { cookieIsSecure } from "@/lib/auth";
import {
  appendMessage,
  clearMessages,
  contextMessages,
  conversationExists,
  createConversation,
  dropLastAssistant,
  ensureConversation,
  HAIDER_COOKIE,
  loadMessages,
  purgeOldConversations,
  readConversationCookie,
  type StoredMessage,
} from "@/lib/haider/conversation";
import { loadKnowledgeIndex, searchKnowledge } from "@/lib/haider/knowledge";
import { buildPrompt, takeLeadMark } from "@/lib/haider/prompt";
import { createChatProvider, HaiderProviderError } from "@/lib/haider/provider";
import { isHaiderLanguage, type HaiderLanguage } from "@/lib/haider/public";
import { getHaiderSettings } from "@/lib/haider/settings";
import { clientIp, hashIp, jsonError, jsonOk, readJson, sameOrigin } from "@/lib/http";
import { logError } from "@/lib/log";
import { rateLimited } from "@/lib/rate";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const ACTIONS = new Set(["send", "regenerate", "retry", "new", "clear"]);

function cleanMessage(value: unknown) {
  if (typeof value !== "string") return null;
  const text = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim();
  if (text.length < 1 || text.length > 2000) return null;
  return text;
}

function languageOf(value: unknown, allowed: HaiderLanguage[]): HaiderLanguage | "auto" {
  if (typeof value !== "string" || value === "auto") return "auto";
  if (isHaiderLanguage(value) && allowed.includes(value)) return value;
  return "auto";
}

function withCookie(response: NextResponse, id: string, req: Request) {
  response.cookies.set(HAIDER_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieIsSecure(req),
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
  return response;
}

function reply(body: Record<string, unknown>, status: number, id: string, req: Request) {
  const response = status >= 400 ? jsonError(String(body.error ?? "HAIDER could not reply."), status, body) : jsonOk(body);
  return withCookie(response, id, req);
}

export async function GET(req: Request) {
  if (!sameOrigin(req)) return jsonError("Open the site to see this chat.", 403);
  try {
    const settings = await getHaiderSettings();
    if (!settings.enabled) return jsonError("HAIDER is turned off.", 403);
    const id = await readConversationCookie();
    if (!id) return jsonOk({ messages: [] satisfies StoredMessage[] });
    const messages = await loadMessages(id);
    return jsonOk({ messages });
  } catch (error) {
    logError("haider-history", error);
    return jsonError("HAIDER could not load this chat.", 500);
  }
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError("Open the site to talk to HAIDER.", 403);
  const body = await readJson(req, 8_000);
  if (!body.ok) return jsonError(body.error, 400);
  const input = body.value && typeof body.value === "object" ? (body.value as Record<string, unknown>) : {};
  const action = typeof input.action === "string" ? input.action : "send";
  if (!ACTIONS.has(action)) return jsonError("Unknown action.", 400);

  try {
    const settings = await getHaiderSettings();
    if (!settings.enabled) return jsonError("HAIDER is turned off.", 403);
    await purgeOldConversations();

    const existing = await readConversationCookie();
    const language = languageOf(input.language, settings.languages);

    if (action === "new") {
      if (existing && (await conversationExists(existing))) {
        const prior = await loadMessages(existing, 1);
        if (prior.length === 0) return withCookie(jsonOk({ messages: [] }), existing, req);
      }
      const id = await createConversation();
      return withCookie(jsonOk({ messages: [] }), id, req);
    }

    if (action === "clear") {
      if (existing && (await conversationExists(existing))) await clearMessages(existing);
      const response = jsonOk({ messages: [] });
      return existing ? withCookie(response, existing, req) : response;
    }

    if (await rateLimited(hashIp(clientIp(req)), "haider")) {
      return jsonError("Too many messages. Try again later.", 429, { code: "rate_limited" });
    }

    let id = existing;
    if (action === "send") {
      const message = cleanMessage(input.message);
      if (!message) return jsonError("Write a message.", 400);
      id = await ensureConversation(existing);
      await appendMessage(id, "user", message);
    } else {
      if (!id || !(await conversationExists(id))) return jsonError("There is no message to answer.", 400);
      if (action === "regenerate") {
        const removed = await dropLastAssistant(id);
        if (!removed) {
          return reply({ error: "There is no reply to regenerate.", messages: await loadMessages(id) }, 400, id, req);
        }
      }
    }

    const history = await contextMessages(id);
    const latestUser = [...history].reverse().find((item) => item.role === "user");
    if (!latestUser) {
      return reply({ error: "There is no message to answer.", messages: history }, 400, id, req);
    }

    const provider = createChatProvider();
    if (!provider) {
      return reply(
        {
          error: "HAIDER is not configured. Set OPENAI_API_KEY on the server.",
          code: "not_configured",
          messages: await loadMessages(id),
        },
        503,
        id,
        req,
      );
    }

    const index = await loadKnowledgeIndex();
    const retrieved = searchKnowledge(index, latestUser.content);
    const prompt = buildPrompt({
      instructions: settings.instructions,
      language,
      allowed: settings.languages,
      brief: index.brief,
      retrieved,
      history,
    });

    let raw: string;
    try {
      raw = await provider.complete({ model: settings.model, messages: prompt });
    } catch (error) {
      logError("haider-model", error);
      const safe = error instanceof HaiderProviderError ? error.message : "The model could not reply.";
      return reply({ error: safe, code: "provider", messages: await loadMessages(id) }, 502, id, req);
    }

    const { text, openLead } = takeLeadMark(raw);
    if (!text && !openLead) {
      return reply({ error: "The model returned an empty reply.", code: "provider", messages: await loadMessages(id) }, 502, id, req);
    }
    if (text) await appendMessage(id, "assistant", text);
    return reply({ messages: await loadMessages(id), openLead }, 200, id, req);
  } catch (error) {
    logError("haider-chat", error);
    return jsonError("HAIDER could not reply. Try again.", 500);
  }
}
