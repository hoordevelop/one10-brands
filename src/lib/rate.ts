import "server-only";
import { randomUUID } from "node:crypto";
import { sql } from "@/lib/db";

const WINDOW = {
  contact: "1 hour",
  challenge: "1 hour",
  login: "15 minutes",
  haider: "10 minutes",
  haider_lead: "1 hour",
} as const;

const LIMIT = {
  contact: 5,
  challenge: 30,
  login: 8,
  haider: 24,
  haider_lead: 5,
} as const;

export async function rateLimited(ipHash: string, kind: keyof typeof WINDOW) {
  await sql("delete from rate_events where created_at < now() - interval '2 days'");
  const recent = WINDOW[kind];
  const query = `select count(*)::int as count from rate_events where ip_hash = $1 and kind = $2 and created_at > now() - interval '${recent}'`;
  const limit = LIMIT[kind];
  const rows = await sql<{ count: number }>(query, [ipHash, kind]);
  if (Number(rows[0]?.count ?? 0) >= limit) return true;
  await sql("insert into rate_events (id, ip_hash, kind) values ($1, $2, $3)", [
    randomUUID(),
    ipHash,
    kind,
  ]);
  return false;
}
