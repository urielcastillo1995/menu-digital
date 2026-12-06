-- Order confirmation flow for online (pickup / delivery) orders.
-- New status 'pending_confirmation': the order waits for staff to confirm it in
-- Caja before it reaches the kitchen. Also stores an optional Google Maps link
-- the customer shared for delivery.

-- 1) New order status. (Run this statement on its own — Postgres does not allow
--    ALTER TYPE ... ADD VALUE inside a transaction with other statements.)
alter type order_status add value if not exists 'pending_confirmation';

-- 2) Shared-location link for delivery orders.
alter table orders
  add column if not exists delivery_maps_url text;
