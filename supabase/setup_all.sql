-- ============================================================
-- Mesa — setup completo (schema + seed) en un solo archivo.
-- Pega TODO esto en Supabase → SQL Editor → New query → Run.
-- ============================================================

-- ===========================================================================
-- Mesa — Menú digital SaaS · Esquema PostgreSQL (Supabase)
-- Multi-tenant con aislamiento por fila (RLS). Ejecuta este archivo completo
-- en Supabase → SQL Editor. Luego corre seed.sql para datos de ejemplo.
-- ===========================================================================

create extension if not exists "pgcrypto";

-- --- Enums -----------------------------------------------------------------
do $$ begin
  create type plan_id as enum ('basico','pro','premium');
exception when duplicate_object then null; end $$;

do $$ begin
  create type sub_status as enum ('trialing','active','past_due','canceled','limited');
exception when duplicate_object then null; end $$;

do $$ begin
  create type billing_period as enum ('monthly','annual');
exception when duplicate_object then null; end $$;

do $$ begin
  create type user_role as enum ('SUPER_ADMIN','RESTAURANT_ADMIN','STAFF');
exception when duplicate_object then null; end $$;

do $$ begin
  create type order_type as enum ('dine_in','pickup','delivery');
exception when duplicate_object then null; end $$;

do $$ begin
  create type order_status as enum ('received','preparing','ready','delivered','canceled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type payment_method as enum ('card','transfer','cash','cod');
exception when duplicate_object then null; end $$;

do $$ begin
  create type payment_status as enum ('pending','paid','failed','refunded');
exception when duplicate_object then null; end $$;

do $$ begin
  create type payment_processor as enum ('stripe','mercadopago','manual');
exception when duplicate_object then null; end $$;

-- --- Tenants ---------------------------------------------------------------
create table if not exists restaurants (
  id              uuid primary key default gen_random_uuid(),
  slug            text unique not null,
  name            text not null,
  brand           jsonb not null default '{}'::jsonb,   -- {logoUrl,bannerUrl,primaryColor,...}
  base_currency   text not null default 'MXN',
  plan            plan_id not null default 'basico',
  processor       payment_processor,
  stripe_account_id text,                                -- Connect account (recibe el dinero)
  mp_user_id      text,                                  -- Mercado Pago seller id
  address         text,
  phone           text,
  socials         jsonb default '{}'::jsonb,
  hours           text,
  tip_presets     int[] not null default '{0,10,15,20}',
  tax_included    boolean not null default true,
  delivery_fee    numeric(10,2) not null default 0,
  delivery_eta_min int default 40,
  custom_domain   text,
  active          boolean not null default true,
  created_at      timestamptz not null default now()
);

-- Profiles: liga auth.users -> tenant + rol
create table if not exists profiles (
  id             uuid primary key references auth.users(id) on delete cascade,
  restaurant_id  uuid references restaurants(id) on delete cascade,
  email          text,
  name           text,
  role           user_role not null default 'STAFF',
  created_at     timestamptz not null default now()
);

create table if not exists subscriptions (
  restaurant_id  uuid primary key references restaurants(id) on delete cascade,
  plan           plan_id not null default 'pro',
  period         billing_period not null default 'monthly',
  status         sub_status not null default 'trialing',
  trial_start    date,
  trial_end      date,
  next_billing   date,
  stripe_customer_id     text,
  stripe_subscription_id text,
  created_at     timestamptz not null default now()
);

create table if not exists categories (
  id             uuid primary key default gen_random_uuid(),
  restaurant_id  uuid not null references restaurants(id) on delete cascade,
  name           jsonb not null,            -- {es,en,fr,de,pt}
  sort_order     int not null default 0
);

create table if not exists products (
  id             uuid primary key default gen_random_uuid(),
  restaurant_id  uuid not null references restaurants(id) on delete cascade,
  category_id    uuid not null references categories(id) on delete cascade,
  name           jsonb not null,            -- i18n
  description    jsonb not null default '{}'::jsonb,
  ingredients    jsonb not null default '{}'::jsonb,
  price          numeric(10,2) not null,
  image_url      text,
  video_url      text,
  allergens      text[] not null default '{}',
  diet_tags      text[] not null default '{}',
  badges         text[] not null default '{}',
  spice_level    int not null default 0,
  available      boolean not null default true,
  sort_order     int not null default 0,
  created_at     timestamptz not null default now()
);

create table if not exists tables (
  id             uuid primary key default gen_random_uuid(),
  restaurant_id  uuid not null references restaurants(id) on delete cascade,
  label          text not null,
  code           text not null,
  unique (restaurant_id, code)
);

create table if not exists orders (
  id               text primary key,         -- app genera id corto (o_xxx)
  restaurant_id    uuid not null references restaurants(id) on delete cascade,
  type             order_type not null,
  status           order_status not null default 'received',
  items            jsonb not null,           -- [{productId,name,qty,unitPrice,notes}]
  subtotal         numeric(10,2) not null,
  tip              numeric(10,2) not null default 0,
  delivery_fee     numeric(10,2) not null default 0,
  total            numeric(10,2) not null,
  currency         text not null default 'MXN',
  table_label      text,
  pickup_time      text,
  delivery_address text,
  customer_name    text,
  customer_phone   text,
  payment_method   payment_method not null,
  payment_status   payment_status not null default 'pending',
  processor        payment_processor not null default 'manual',
  created_at       timestamptz not null default now()
);

create table if not exists payments (
  id             uuid primary key default gen_random_uuid(),
  restaurant_id  uuid not null references restaurants(id) on delete cascade,
  order_id       text references orders(id) on delete cascade,
  processor      payment_processor not null,
  status         payment_status not null default 'pending',
  reference      text,
  amount         numeric(10,2) not null,
  created_at     timestamptz not null default now()
);

create table if not exists analytics_events (
  id             uuid primary key default gen_random_uuid(),
  restaurant_id  uuid not null references restaurants(id) on delete cascade,
  type           text not null,             -- view|filter|chat|add_to_cart|order
  product_id     uuid references products(id) on delete set null,
  payload        jsonb default '{}'::jsonb,
  created_at     timestamptz not null default now()
);

-- --- Índices ---------------------------------------------------------------
create index if not exists idx_products_restaurant on products(restaurant_id);
create index if not exists idx_categories_restaurant on categories(restaurant_id);
create index if not exists idx_orders_restaurant on orders(restaurant_id, created_at desc);
create index if not exists idx_events_restaurant on analytics_events(restaurant_id, created_at desc);

-- ===========================================================================
-- Row Level Security — aislamiento estricto por tenant
-- ===========================================================================
alter table restaurants      enable row level security;
alter table profiles         enable row level security;
alter table subscriptions    enable row level security;
alter table categories       enable row level security;
alter table products         enable row level security;
alter table tables           enable row level security;
alter table orders           enable row level security;
alter table payments         enable row level security;
alter table analytics_events enable row level security;

-- Helper: restaurante del usuario autenticado
create or replace function current_restaurant_id() returns uuid
language sql stable security definer as $$
  select restaurant_id from profiles where id = auth.uid()
$$;

create or replace function is_super_admin() returns boolean
language sql stable security definer as $$
  select exists(select 1 from profiles where id = auth.uid() and role = 'SUPER_ADMIN')
$$;

-- --- restaurants -----------------------------------------------------------
-- Lectura pública del menú (comensal, SEO). Escritura: admin del tenant o super.
drop policy if exists restaurants_read_public on restaurants;
create policy restaurants_read_public on restaurants
  for select using (active = true or id = current_restaurant_id() or is_super_admin());

drop policy if exists restaurants_write on restaurants;
create policy restaurants_write on restaurants
  for update using (id = current_restaurant_id() or is_super_admin());

-- --- profiles --------------------------------------------------------------
drop policy if exists profiles_self on profiles;
create policy profiles_self on profiles
  for select using (id = auth.uid() or restaurant_id = current_restaurant_id() or is_super_admin());

-- --- subscriptions ---------------------------------------------------------
drop policy if exists sub_read on subscriptions;
create policy sub_read on subscriptions
  for select using (restaurant_id = current_restaurant_id() or is_super_admin());

-- --- categories (público lee, tenant escribe) ------------------------------
drop policy if exists cat_read on categories;
create policy cat_read on categories for select using (true);
drop policy if exists cat_write on categories;
create policy cat_write on categories for all
  using (restaurant_id = current_restaurant_id() or is_super_admin())
  with check (restaurant_id = current_restaurant_id() or is_super_admin());

-- --- products --------------------------------------------------------------
drop policy if exists prod_read on products;
create policy prod_read on products for select using (true);
drop policy if exists prod_write on products;
create policy prod_write on products for all
  using (restaurant_id = current_restaurant_id() or is_super_admin())
  with check (restaurant_id = current_restaurant_id() or is_super_admin());

-- --- tables ----------------------------------------------------------------
drop policy if exists tbl_read on tables;
create policy tbl_read on tables for select using (true);
drop policy if exists tbl_write on tables;
create policy tbl_write on tables for all
  using (restaurant_id = current_restaurant_id() or is_super_admin())
  with check (restaurant_id = current_restaurant_id() or is_super_admin());

-- --- orders ----------------------------------------------------------------
-- El comensal (anon) puede crear pedidos; el staff del tenant lee y actualiza.
drop policy if exists order_insert_public on orders;
create policy order_insert_public on orders for insert with check (true);
drop policy if exists order_read_tenant on orders;
create policy order_read_tenant on orders for select
  using (restaurant_id = current_restaurant_id() or is_super_admin());
drop policy if exists order_update_tenant on orders;
create policy order_update_tenant on orders for update
  using (restaurant_id = current_restaurant_id() or is_super_admin());

-- --- payments --------------------------------------------------------------
drop policy if exists pay_read on payments;
create policy pay_read on payments for select
  using (restaurant_id = current_restaurant_id() or is_super_admin());

-- --- analytics (anon inserta eventos; tenant lee) --------------------------
drop policy if exists ev_insert on analytics_events;
create policy ev_insert on analytics_events for insert with check (true);
drop policy if exists ev_read on analytics_events;
create policy ev_read on analytics_events for select
  using (restaurant_id = current_restaurant_id() or is_super_admin());

-- Nota: operaciones de confianza del servidor (crear pedido con validación,
-- cambiar estado, registrar eventos) usan la service_role key, que ignora RLS.


-- ===========================================================================
-- Datos de ejemplo para Mesa. Ejecutar DESPUÉS de schema.sql.
-- Crea el restaurante demo "La Terraza" con menú, mesas y suscripción.
-- (Los pedidos y la analítica se generan con el uso real.)
-- ===========================================================================

insert into restaurants (id, slug, name, brand, base_currency, plan, processor,
  address, phone, socials, hours, tip_presets, tax_included, delivery_fee, delivery_eta_min, active)
values (
  '11111111-1111-1111-1111-111111111111',
  'la-terraza',
  'La Terraza · Cocina Mexicana',
  '{"bannerUrl":"https://images.unsplash.com/photo-1552566626-52f8b828add9?w=1200&q=70","primaryColor":"#E8552A","accentColor":"#1F6F54","description":{"es":"Sabores de casa, ingredientes frescos y la mejor terraza de la ciudad.","en":"Homemade flavors, fresh ingredients and the best terrace in town."}}',
  'MXN', 'premium', 'stripe',
  'Av. Juárez 123, Centro, CDMX', '+52 55 1234 5678',
  '{"instagram":"laterraza.mx","whatsapp":"+525512345678"}',
  'Lun–Dom 13:00–23:00', '{0,10,15,20}', true, 35, 40, true
) on conflict (slug) do nothing;

insert into subscriptions (restaurant_id, plan, period, status, trial_start, trial_end, next_billing)
values ('11111111-1111-1111-1111-111111111111','premium','monthly','active','2026-10-01','2026-10-11','2026-12-01')
on conflict (restaurant_id) do nothing;

-- Categorías
insert into categories (id, restaurant_id, name, sort_order) values
('aaaa0001-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','{"es":"Para compartir","en":"To share","fr":"À partager","de":"Zum Teilen","pt":"Para compartilhar"}',1),
('aaaa0002-0000-0000-0000-000000000002','11111111-1111-1111-1111-111111111111','{"es":"Platos fuertes","en":"Main dishes","fr":"Plats principaux","de":"Hauptgerichte","pt":"Pratos principais"}',2),
('aaaa0003-0000-0000-0000-000000000003','11111111-1111-1111-1111-111111111111','{"es":"Bebidas","en":"Drinks","fr":"Boissons","de":"Getränke","pt":"Bebidas"}',3),
('aaaa0004-0000-0000-0000-000000000004','11111111-1111-1111-1111-111111111111','{"es":"Postres","en":"Desserts","fr":"Desserts","de":"Desserts","pt":"Sobremesas"}',4)
on conflict (id) do nothing;

-- Productos (muestra representativa; añade el resto desde el panel o este archivo)
insert into products (restaurant_id, category_id, name, description, ingredients, price, image_url,
  allergens, diet_tags, badges, spice_level, available, sort_order) values
('11111111-1111-1111-1111-111111111111','aaaa0001-0000-0000-0000-000000000001',
 '{"es":"Guacamole de la casa","en":"House guacamole"}',
 '{"es":"Aguacate recién molido en molcajete con tomate, cilantro y totopos.","en":"Freshly mashed avocado with tomato, cilantro and chips."}',
 '{"es":"Aguacate, tomate, cebolla, cilantro, limón, chile serrano, totopos","en":"Avocado, tomato, onion, cilantro, lime, serrano chili, chips"}',
 145,'https://images.unsplash.com/photo-1600891964092-4316c288032e?w=800&q=70',
 '{}','{vegetarian,vegan,gluten_free}','{best_seller}',1,true,1),

('11111111-1111-1111-1111-111111111111','aaaa0002-0000-0000-0000-000000000002',
 '{"es":"Tacos al pastor","en":"Al pastor tacos"}',
 '{"es":"Cuatro tacos de cerdo marinado con piña, cebolla y cilantro.","en":"Four marinated pork tacos with pineapple, onion and cilantro."}',
 '{"es":"Tortilla de maíz, cerdo al pastor, piña, cebolla, cilantro, salsa roja","en":"Corn tortilla, al pastor pork, pineapple, onion, cilantro, red salsa"}',
 185,'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?w=800&q=70',
 '{}','{gluten_free}','{best_seller,chef_recommended}',2,true,1),

('11111111-1111-1111-1111-111111111111','aaaa0002-0000-0000-0000-000000000002',
 '{"es":"Bowl de la huerta","en":"Garden bowl"}',
 '{"es":"Arroz, frijol, nopales, aguacate, maíz y pico de gallo. 100% vegano.","en":"Rice, beans, cactus, avocado, corn and pico de gallo. 100% vegan."}',
 '{"es":"Arroz, frijol negro, nopal, aguacate, elote, jitomate, cebolla","en":"Rice, black beans, cactus, avocado, corn, tomato, onion"}',
 155,'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=800&q=70',
 '{}','{vegetarian,vegan,gluten_free,nut_free}','{new}',0,true,3),

('11111111-1111-1111-1111-111111111111','aaaa0003-0000-0000-0000-000000000003',
 '{"es":"Margarita clásica","en":"Classic margarita"}',
 '{"es":"Tequila, triple sec y limón con escarchado de sal.","en":"Tequila, triple sec and lime with a salt rim."}',
 '{"es":"Tequila, triple sec, limón, sal","en":"Tequila, triple sec, lime, salt"}',
 110,'https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=800&q=70',
 '{}','{vegan,gluten_free}','{best_seller}',0,true,1),

('11111111-1111-1111-1111-111111111111','aaaa0004-0000-0000-0000-000000000004',
 '{"es":"Churros con chocolate","en":"Churros with chocolate"}',
 '{"es":"Churros recién hechos con salsa de chocolate caliente.","en":"Freshly made churros with warm chocolate sauce."}',
 '{"es":"Harina de trigo, azúcar, canela, chocolate","en":"Wheat flour, sugar, cinnamon, chocolate"}',
 95,'https://images.unsplash.com/photo-1624471339379-2f0b72a4f8f0?w=800&q=70',
 '{gluten,dairy}','{vegetarian}','{new}',0,true,2);

-- Mesas (12)
insert into tables (restaurant_id, label, code)
select '11111111-1111-1111-1111-111111111111', 'Mesa '||g, 'T'||g
from generate_series(1,12) g
on conflict (restaurant_id, code) do nothing;

-- Para enlazar un usuario de Supabase Auth como admin del restaurante:
--   1) Crea el usuario en Authentication → Users (o por invitación).
--   2) insert into profiles (id, restaurant_id, email, name, role)
--      values ('<auth-user-uuid>', '11111111-1111-1111-1111-111111111111',
--              'admin@laterraza.mx', 'Dueño', 'RESTAURANT_ADMIN');
