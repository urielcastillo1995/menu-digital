-- Rondas de pedido por mesa + historial para la cuenta final.
alter table table_sessions
  add column if not exists order_ids jsonb not null default '[]'::jsonb,
  add column if not exists history   jsonb not null default '[]'::jsonb;
