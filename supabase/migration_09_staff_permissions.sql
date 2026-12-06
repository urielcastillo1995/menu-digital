-- Per-section access control for staff members.
-- `permissions` holds the section keys a STAFF member may enter
-- (summary, orders, menu, tags, preview, qr, brand, analytics, staff, subscription).
-- Existing staff keep the old behavior (orders + menu) until re-saved.

alter table staff
  add column if not exists permissions text[] not null default '{}';

-- Backfill existing STAFF rows with the previous default (pedidos + menú).
update staff
  set permissions = array['orders','menu']
  where role = 'STAFF' and (permissions is null or permissions = '{}');
