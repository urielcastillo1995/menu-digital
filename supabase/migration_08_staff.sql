-- Personal (staff) que puede iniciar sesión con permisos acotados.
create table if not exists staff (
  id             uuid primary key default gen_random_uuid(),
  restaurant_id  uuid not null references restaurants(id) on delete cascade,
  name           text not null,
  email          text not null,
  password       text not null,
  role           text not null default 'STAFF', -- STAFF | RESTAURANT_ADMIN
  created_at     timestamptz not null default now(),
  unique (email)
);

-- RLS activo sin políticas públicas: solo el service role (servidor) puede leer/escribir.
-- Así las contraseñas nunca quedan expuestas al cliente.
alter table staff enable row level security;
