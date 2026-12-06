-- Party size for "comer aquí" (dine-in) reservations placed from the menu.
alter table orders
  add column if not exists party_size int;
