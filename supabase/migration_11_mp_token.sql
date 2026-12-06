-- Per-restaurant Mercado Pago access token for diner card payments.
-- Server-only: this column is never selected into the client-facing restaurant
-- object (only a boolean "mpConfigured" is exposed).

alter table restaurants
  add column if not exists mp_access_token text;
