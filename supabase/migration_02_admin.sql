-- ===========================================================================
-- Migración 02 — Panel de admin: visibilidad de categorías y productos.
-- Ejecuta este archivo en Supabase → SQL Editor → Run (una sola vez).
-- (Los horarios de atención se guardan dentro de restaurants.brand, sin cambio
--  de esquema.)
-- ===========================================================================

alter table categories add column if not exists visible boolean not null default true;
alter table products   add column if not exists visible boolean not null default true;
