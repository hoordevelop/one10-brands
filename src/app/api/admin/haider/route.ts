import { readSession, studioHeaderOk } from "@/lib/auth";
import {
  DEFAULT_INSTRUCTIONS,
  getHaiderSettings,
  MODEL_OK,
  saveHaiderSettings,
  type HaiderSettings,
} from "@/lib/haider/settings";
import { HAIDER_LANGUAGES, isHaiderLanguage, type HaiderLanguage } from "@/lib/haider/public";
import { jsonError, jsonOk, readJson, sameOrigin } from "@/lib/http";
import { logError } from "@/lib/log";

export const dynamic = "force-dynamic";

const SECRET_FIELDS = ["apiKey", "api_key", "openaiKey", "OPENAI_API_KEY", "HAIDER_SPEECH_API_KEY"];

function text(value: unknown, max: number) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

export async function POST(req: Request) {
  if (!sameOrigin(req) || !studioHeaderOk(req)) return jsonError("Open HAIDER settings to save.", 403);
  if (!(await readSession())) return jsonError("Sign in required.", 401);
  const body = await readJson(req, 20_000);
  if (!body.ok) return jsonError(body.error, 400);
  if (!body.value || typeof body.value !== "object") return jsonError("Nothing to save.", 400);
  const input = body.value as Record<string, unknown>;

  for (const field of SECRET_FIELDS) {
    if (typeof input[field] === "string" && input[field].trim() !== "") {
      return jsonError("API keys are not stored here. Set OPENAI_API_KEY on the server.", 400);
    }
  }

  const welcomeTitle = text(input.welcomeTitle, 120);
  const welcomeBody = text(input.welcomeBody, 240);
  const instructions = text(input.instructions, 4000);
  const model = text(input.model, 64);
  if (welcomeTitle.length < 2 || welcomeBody.length < 2) return jsonError("Add the welcome heading and the line under it.", 400);
  if (!MODEL_OK.test(model)) return jsonError("Use a model name such as gpt-5-nano.", 400);
  if (!Array.isArray(input.suggestions) || input.suggestions.length > 6) return jsonError("Send up to 6 suggested questions.", 400);
  const suggestions = input.suggestions.map((item) => text(item, 120)).filter((item) => item.length >= 2);
  if (suggestions.length !== input.suggestions.length) return jsonError("Each suggested question needs at least a couple of characters.", 400);

  if (!Array.isArray(input.languages) || input.languages.length === 0) return jsonError("Choose at least one language.", 400);
  const languages = input.languages.filter((item): item is HaiderLanguage => typeof item === "string" && isHaiderLanguage(item));
  if (languages.length !== input.languages.length || languages.length === 0) return jsonError("Choose a supported language.", 400);
  const uniqueLanguages = HAIDER_LANGUAGES.filter((language) => languages.includes(language));

  const next: HaiderSettings = {
    enabled: input.enabled === true,
    instructions: instructions || DEFAULT_INSTRUCTIONS,
    welcomeTitle,
    welcomeBody,
    suggestions,
    languages: [...uniqueLanguages],
    model,
  };

  try {
    await saveHaiderSettings(next);
    const saved = await getHaiderSettings();
    return jsonOk({
      saved: true,
      enabled: saved.enabled,
      model: saved.model,
      openaiConfigured: (process.env.OPENAI_API_KEY?.trim() ?? "") !== "",
    });
  } catch (error) {
    logError("haider-admin", error);
    return jsonError("HAIDER settings could not be saved.", 500);
  }
}
