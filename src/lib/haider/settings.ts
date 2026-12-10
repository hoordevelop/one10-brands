import "server-only";
import { sql } from "@/lib/db";
import { logError } from "@/lib/log";
import {
  DEFAULT_MODEL,
  DEFAULT_SUGGESTIONS,
  DEFAULT_WELCOME_BODY,
  DEFAULT_WELCOME_TITLE,
  HAIDER_LANGUAGES,
  type HaiderClientConfig,
  type HaiderLanguage,
  isHaiderLanguage,
} from "@/lib/haider/public";

const KEYS = [
  "haider_enabled",
  "haider_instructions",
  "haider_welcome_title",
  "haider_welcome_body",
  "haider_suggestions",
  "haider_languages",
  "haider_model",
] as const;

export type HaiderSettings = {
  enabled: boolean;
  instructions: string;
  welcomeTitle: string;
  welcomeBody: string;
  suggestions: string[];
  languages: HaiderLanguage[];
  model: string;
};

const DEFAULT_INSTRUCTIONS =
  "Speak as HAIDER for One10 Brands Marketing. Be professional, warm, and brief. Do not add facts that are not in the site knowledge.";

const MODEL_OK = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/;

function clip(value: string, max: number) {
  return value.trim().slice(0, max);
}

function parseSuggestions(raw: string | undefined) {
  if (raw === undefined) return [...DEFAULT_SUGGESTIONS];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [...DEFAULT_SUGGESTIONS];
    return parsed
      .filter((item): item is string => typeof item === "string")
      .map((item) => clip(item, 120))
      .filter((item) => item.length >= 2)
      .slice(0, 6);
  } catch {
    return [...DEFAULT_SUGGESTIONS];
  }
}

function parseLanguages(raw: string | undefined): HaiderLanguage[] {
  if (raw === undefined) return [...HAIDER_LANGUAGES];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [...HAIDER_LANGUAGES];
    const languages = parsed.filter((item): item is HaiderLanguage => typeof item === "string" && isHaiderLanguage(item));
    return languages.length > 0 ? languages : [...HAIDER_LANGUAGES];
  } catch {
    return [...HAIDER_LANGUAGES];
  }
}

export function openaiConfigured() {
  return (process.env.OPENAI_API_KEY?.trim() ?? "") !== "";
}

export function speechServerConfigured() {
  return (process.env.HAIDER_SPEECH_API_KEY?.trim() ?? "") !== "";
}

export async function getHaiderSettings(): Promise<HaiderSettings> {
  const rows = await sql<{ key: string; value: string }>(
    `select key, value from site_settings where key in (${KEYS.map((_, index) => `$${index + 1}`).join(", ")})`,
    [...KEYS],
  );
  const map = new Map(rows.map((row) => [row.key, row.value]));
  const model = clip(map.get("haider_model") ?? "", 64);
  return {
    enabled: map.get("haider_enabled") !== "false",
    instructions: clip(map.get("haider_instructions") ?? "", 4000) || DEFAULT_INSTRUCTIONS,
    welcomeTitle: clip(map.get("haider_welcome_title") ?? "", 120) || DEFAULT_WELCOME_TITLE,
    welcomeBody: clip(map.get("haider_welcome_body") ?? "", 240) || DEFAULT_WELCOME_BODY,
    suggestions: parseSuggestions(map.get("haider_suggestions")),
    languages: parseLanguages(map.get("haider_languages")),
    model: MODEL_OK.test(model) ? model : DEFAULT_MODEL,
  };
}

export function toClientConfig(settings: HaiderSettings): HaiderClientConfig {
  return {
    enabled: settings.enabled,
    welcomeTitle: settings.welcomeTitle,
    welcomeBody: settings.welcomeBody,
    suggestions: settings.suggestions,
    languages: settings.languages,
    configured: openaiConfigured(),
    speechServer: speechServerConfigured(),
  };
}

export async function getHaiderClientConfig(): Promise<HaiderClientConfig> {
  try {
    return toClientConfig(await getHaiderSettings());
  } catch (error) {
    logError("haider-settings", error);
    return {
      enabled: false,
      welcomeTitle: DEFAULT_WELCOME_TITLE,
      welcomeBody: DEFAULT_WELCOME_BODY,
      suggestions: [...DEFAULT_SUGGESTIONS],
      languages: [...HAIDER_LANGUAGES],
      configured: openaiConfigured(),
      speechServer: speechServerConfigured(),
    };
  }
}

export async function saveHaiderSettings(input: HaiderSettings) {
  const pairs: [string, string][] = [
    ["haider_enabled", input.enabled ? "true" : "false"],
    ["haider_instructions", clip(input.instructions, 4000) || DEFAULT_INSTRUCTIONS],
    ["haider_welcome_title", clip(input.welcomeTitle, 120) || DEFAULT_WELCOME_TITLE],
    ["haider_welcome_body", clip(input.welcomeBody, 240) || DEFAULT_WELCOME_BODY],
    ["haider_suggestions", JSON.stringify(input.suggestions.slice(0, 6))],
    ["haider_languages", JSON.stringify(input.languages)],
    ["haider_model", MODEL_OK.test(input.model) ? input.model : DEFAULT_MODEL],
  ];
  for (const [key, value] of pairs) {
    await sql(
      `insert into site_settings (key, value, updated_at)
       values ($1, $2, now())
       on conflict (key) do update set value = excluded.value, updated_at = now()`,
      [key, value],
    );
  }
}

export { DEFAULT_INSTRUCTIONS, MODEL_OK };
