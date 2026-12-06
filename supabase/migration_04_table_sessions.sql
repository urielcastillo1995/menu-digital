-- Mesa compartida: varias personas en una misma mesa arman un pedido en grupo.
-- Una sesión por mesa activa; participants guarda a cada persona con sus platillos.
create table if not exists table_sessions (
  id             uuid primary key default gen_random_uuid(),
  restaurant_id  uuid not null references restaurants(id) on delete cascade,
  mesa           text not null,                 -- identificador del QR (?mesa=)
  party_size     int  not null default 1,
  status         text not null default 'open',  -- open | ordered | closed
  participants   jsonb not null default '[]'::jsonb,
  order_id       text,                           -- pedido combinado al enviarse
  created_at     timestamptz not null default now()
);

create index if not exists table_sessions_lookup
  on table_sessions (restaurant_id, mesa, status);

alter table table_sessions enable row level security;

drop policy if exists ts_read on table_sessions;
create policy ts_read on table_sessions for select using (true);

drop policy if exists ts_write on table_sessions;
create policy ts_write on table_sessions for all using (true) with check (true);
