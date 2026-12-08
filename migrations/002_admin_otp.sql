create table if not exists admin_login_codes (
  id text primary key,
  code_hash text not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  attempts integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists admin_login_codes_created_idx on admin_login_codes (created_at desc);
