// Crea en Stripe los productos y precios de los 3 planes de Salur e imprime
// las líneas STRIPE_PRICE_* para pegar en .env.local.
//
// Uso:  node scripts/stripe-setup.mjs
// Requiere STRIPE_SECRET_KEY en el entorno o en .env.local.

import Stripe from "stripe";
import fs from "node:fs";
import path from "node:path";

function readEnvLocal() {
  const p = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(p)) return {};
  const out = {};
  for (const line of fs.readFileSync(p, "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

const env = { ...readEnvLocal(), ...process.env };
const key = env.STRIPE_SECRET_KEY;
if (!key) {
  console.error("❌ Falta STRIPE_SECRET_KEY (en .env.local o en el entorno).");
  process.exit(1);
}
const stripe = new Stripe(key);

// Planes (MXN). Anual ≈ 2 meses gratis.
const PLANS = [
  { id: "BASICO", name: "Salur Básico", monthly: 399_00, annual: 3990_00 },
  { id: "PRO", name: "Salur Pro", monthly: 799_00, annual: 7990_00 },
  { id: "PREMIUM", name: "Salur Premium", monthly: 1499_00, annual: 14990_00 },
];

const lines = [];
for (const plan of PLANS) {
  const product = await stripe.products.create({ name: plan.name });
  const monthly = await stripe.prices.create({
    product: product.id, currency: "mxn", unit_amount: plan.monthly,
    recurring: { interval: "month" },
  });
  const annual = await stripe.prices.create({
    product: product.id, currency: "mxn", unit_amount: plan.annual,
    recurring: { interval: "year" },
  });
  console.log(`✓ ${plan.name}: ${monthly.id} / ${annual.id}`);
  lines.push(`STRIPE_PRICE_${plan.id}_MONTHLY=${monthly.id}`);
  lines.push(`STRIPE_PRICE_${plan.id}_ANNUAL=${annual.id}`);
}

console.log("\n# Pega estas líneas en .env.local:\n" + lines.join("\n"));
