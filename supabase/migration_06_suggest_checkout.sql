-- Sugerencia al pagar (upsell en caja): marca productos para ofrecer al pedir la cuenta.
alter table products
  add column if not exists suggest_at_checkout boolean not null default false;
