import "server-only";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";

export type StorageMode = "postgres" | "file" | "ephemeral";

function chooseLocalDir(): { dir: string; mode: StorageMode } {
  const onVercel = process.env.VERCEL === "1";
  const preferred = path.join(process.cwd(), "data", "pglite");
  if (!onVercel) {
    try {
      mkdirSync(preferred, { recursive: true });
      return { dir: preferred, mode: "file" };
    } catch {
      // The process cannot create the project data directory. Fall through.
    }
  }
  const tmp = path.join("/tmp", "one10-pglite");
  try {
    mkdirSync(tmp, { recursive: true });
    return { dir: tmp, mode: "ephemeral" };
  } catch {
    return { dir: "memory://one10", mode: "ephemeral" };
  }
}

const localChoice = databaseUrl === "" ? chooseLocalDir() : null;

export function storageMode(): StorageMode {
  if (databaseUrl !== "") return "postgres";
  return localChoice?.mode ?? "ephemeral";
}

export function storageDetail() {
  const mode = storageMode();
  if (mode === "postgres") {
    return "Portfolio, FAQs, inquiries, HAIDER chats, and image uploads are stored in Postgres.";
  }
  if (mode === "file") {
    return "DATABASE_URL is not set. Portfolio, FAQs, inquiries, HAIDER chats, and uploads are stored in a local database file and survive a restart of this server. The published Vercel app does not keep that file. Add Postgres and set DATABASE_URL there.";
  }
  return "DATABASE_URL is not set, and this host cannot keep the fallback database. Portfolio, FAQs, HAIDER chats, and uploads disappear when the process stops. Add Postgres and set DATABASE_URL.";
}

type DbGlobals = { one10Pool?: pg.Pool; one10Local?: Promise<PGlite> };
const globals = globalThis as unknown as DbGlobals;

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (databaseUrl !== "") {
    globals.one10Pool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    return (await globals.one10Pool.query(text, params)).rows as T[];
  }
  globals.one10Local ??= startLocal().catch((error: unknown) => {
    globals.one10Local = undefined;
    throw error;
  });
  return (await (await globals.one10Local).query<T>(text, params)).rows;
}

async function startLocal(): Promise<PGlite> {
  const chosen = localChoice ?? chooseLocalDir();
  const db = new PGlite(chosen.dir);
  await db.waitReady;
  const files = (await readdir("migrations").catch(() => []))
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const file of files) {
    await db.exec(await readFile(`migrations/${file}`, "utf8"));
  }
  return db;
}
