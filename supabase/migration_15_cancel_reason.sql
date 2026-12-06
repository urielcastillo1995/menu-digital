-- Reason Caja writes when rejecting an order, shown to the diner.
alter table orders
  add column if not exists cancel_reason text;
