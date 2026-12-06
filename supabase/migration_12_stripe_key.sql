-- Per-restaurant Stripe secret key for diner card payments (second processor).
-- Server-only: never selected into the client-facing restaurant object
-- (only a boolean "stripeConfigured" is exposed; the publishable key lives in brand).

alter table restaurants
  add column if not exists stripe_secret_key text;
