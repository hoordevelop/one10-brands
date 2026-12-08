alter table portfolio_items add column if not exists image_id text;

create table if not exists media (
  id text primary key,
  filename text not null,
  content_type text not null,
  bytes bytea not null,
  created_at timestamptz not null default now()
);
