-- Platform-wide configuration stored as key/value JSON rows.
-- Used to persist editable plan prices and features from the Super Admin UI.

create table if not exists platform_config (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- Allow super admin service role full access; block all public/anon access.
alter table platform_config enable row level security;
create policy "service role only" on platform_config
  using (false) with check (false);
