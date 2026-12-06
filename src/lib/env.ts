// Central place to read integration config and know whether each is "live".
// Everything is optional: when a key is missing, the app runs in demo/mock mode.

export const env = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  supabaseServiceKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  anthropicKey: process.env.ANTHROPIC_API_KEY,
  stripeSecret: process.env.STRIPE_SECRET_KEY,
  stripePublic: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
  stripePrices: {
    basico: { monthly: process.env.STRIPE_PRICE_BASICO_MONTHLY, annual: process.env.STRIPE_PRICE_BASICO_ANNUAL },
    pro: { monthly: process.env.STRIPE_PRICE_PRO_MONTHLY, annual: process.env.STRIPE_PRICE_PRO_ANNUAL },
    premium: { monthly: process.env.STRIPE_PRICE_PREMIUM_MONTHLY, annual: process.env.STRIPE_PRICE_PREMIUM_ANNUAL },
  },
  mercadopagoToken: process.env.MERCADOPAGO_ACCESS_TOKEN,
  fxApiKey: process.env.FX_API_KEY,
  appUrl: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
};

export const flags = {
  get supabase() {
    return Boolean(env.supabaseUrl && env.supabaseAnonKey);
  },
  get anthropic() {
    return Boolean(env.anthropicKey);
  },
  get stripe() {
    return Boolean(env.stripeSecret);
  },
  get mercadopago() {
    return Boolean(env.mercadopagoToken);
  },
  get fx() {
    return Boolean(env.fxApiKey);
  },
};

export const isDemoMode = !flags.supabase;
