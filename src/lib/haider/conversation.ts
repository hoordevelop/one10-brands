import "server-only";
import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { sql } from "@/lib/db";

export const HAIDER_COOKIE = "haider_chat";
const KEEP = 24;
const CONTEXT = 12;
const ID_OK = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type StoredMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
};

type MessageRow = {
  id: string;
  role: string;
  content: string;
  created_at: string | Date;
};

export function validConversationId(value: string) {
  return ID_OK.test(value);
}

export async function readConversationCookie() {
  const jar = await cookies();
  const value = jar.get(HAIDER_COOKIE)?.value ?? "";
  return validConversationId(value) ? value : null;
}

export async function createConversation() {
  const id = randomUUID();
  await sql("insert into haider_conversations (id) values ($1)", [id]);
  return id;
}

export async function conversationExists(id: string) {
  const rows = await sql<{ id: string }>("select id from haider_conversations where id = $1", [id]);
  return rows.length > 0;
}

export async function ensureConversation(current: string | null) {
  if (current && (await conversationExists(current))) return current;
  return createConversation();
}

function present(row: MessageRow): StoredMessage | null {
  if (row.role !== "user" && row.role !== "assistant") return null;
  const date = new Date(row.created_at);
  return {
    id: row.id,
    role: row.role,
    content: row.content,
    createdAt: Number.isNaN(date.getTime()) ? new Date(0).toISOString() : date.toISOString(),
  };
}

export async function loadMessages(id: string, limit = KEEP) {
  const rows = await sql<MessageRow>(
    `select id, role, content, created_at
     from haider_messages
     where conversation_id = $1
     order by created_at desc, id desc
     limit $2`,
    [id, limit],
  );
  return rows.map(present).filter((item): item is StoredMessage => item !== null).reverse();
}

export async function contextMessages(id: string) {
  return loadMessages(id, CONTEXT);
}

export async function appendMessage(id: string, role: "user" | "assistant", content: string) {
  const text = content.trim().slice(0, 2000);
  if (!text) return;
  await sql(
    "insert into haider_messages (id, conversation_id, role, content) values ($1, $2, $3, $4)",
    [randomUUID(), id, role, text],
  );
  await sql("update haider_conversations set updated_at = now() where id = $1", [id]);
  await sql(
    `delete from haider_messages
     where conversation_id = $1
       and id not in (
         select id from haider_messages
         where conversation_id = $1
         order by created_at desc, id desc
         limit ${KEEP}
       )`,
    [id],
  );
}

export async function clearMessages(id: string) {
  await sql("delete from haider_messages where conversation_id = $1", [id]);
  await sql("update haider_conversations set updated_at = now() where id = $1", [id]);
}

export async function dropLastAssistant(id: string) {
  const rows = await sql<{ id: string; role: string }>(
    `select id, role from haider_messages
     where conversation_id = $1
     order by created_at desc, id desc
     limit 1`,
    [id],
  );
  const last = rows[0];
  if (!last || last.role !== "assistant") return false;
  await sql("delete from haider_messages where id = $1", [last.id]);
  return true;
}

export async function purgeOldConversations() {
  await sql(
    `delete from haider_conversations
     where updated_at < now() - interval '30 days'`,
  );
  await sql(
    `delete from haider_conversations
     where created_at < now() - interval '1 hour'
       and not exists (
         select 1 from haider_messages where haider_messages.conversation_id = haider_conversations.id
       )`,
  );
}

export type ConversationPreview = {
  id: string;
  updatedAt: string;
  messages: StoredMessage[];
};

export async function recentConversations(limit = 15): Promise<ConversationPreview[]> {
  const conversations = await sql<{ id: string; updated_at: string | Date }>(
    `select id, updated_at from haider_conversations
     where exists (
       select 1 from haider_messages where haider_messages.conversation_id = haider_conversations.id
     )
     order by updated_at desc
     limit $1`,
    [limit],
  );
  if (conversations.length === 0) return [];
  const placeholders = conversations.map((_, index) => `$${index + 1}`).join(", ");
  const rows = await sql<MessageRow & { conversation_id: string }>(
    `select id, conversation_id, role, content, created_at
     from haider_messages
     where conversation_id in (${placeholders})
     order by created_at asc, id asc`,
    conversations.map((item) => item.id),
  );
  const grouped = new Map<string, StoredMessage[]>();
  for (const row of rows) {
    const message = present(row);
    if (!message) continue;
    const list = grouped.get(row.conversation_id) ?? [];
    list.push(message);
    grouped.set(row.conversation_id, list);
  }
  return conversations.map((item) => {
    const date = new Date(item.updated_at);
    return {
      id: item.id,
      updatedAt: Number.isNaN(date.getTime()) ? "" : date.toISOString(),
      messages: (grouped.get(item.id) ?? []).slice(-30),
    };
  });
}
