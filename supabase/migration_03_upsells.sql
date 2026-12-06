-- Combos / extras (upsell) por producto.
-- Guarda una lista de opciones: [{ id, name:{es,...}, price, productIds:[] }]
alter table products
  add column if not exists upsells jsonb not null default '[]'::jsonb;
