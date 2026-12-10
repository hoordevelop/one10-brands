create table if not exists haider_conversations (
  id text primary key,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists haider_messages (
  id text primary key,
  conversation_id text not null references haider_conversations (id) on delete cascade,
  role text not null,
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists haider_messages_conversation_idx
  on haider_messages (conversation_id, created_at);

create index if not exists haider_conversations_updated_idx
  on haider_conversations (updated_at desc);
