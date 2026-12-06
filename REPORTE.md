# 📋 Reporte de desarrollo — Mesa (Menú digital SaaS)

Fecha: 25 nov 2026 · Fase 1 (MVP comercial) del PRD.

## 1. Qué se construyó

Aplicación web **mobile-first** (Next.js 15 + TypeScript + Tailwind + PWA) con
tres superficies: comensal, panel del restaurante y panel de la plataforma.
Todo **funciona sin configuración** en *modo demo* (datos semilla + integraciones
simuladas); cada integración se vuelve real al añadir su llave.

### Experiencia del comensal (`/r/[slug]`)
- Home con **banner, logo y color de marca** aplicados por tenant (CSS var `--brand`).
- **Cards giratorias (flip)**: frente con foto/video, precio, badges y dieta; reverso con ingredientes y matriz de alérgenos.
- **Foto y video** por producto (video con autoplay silenciado, según plan).
- **Badges**: Más vendido, Recomendado del chef, Nuevo + nivel de picante.
- **Filtros dietéticos** (vegetariano, vegano, sin gluten, sin frutos secos, picante) y **buscador**.
- **5 idiomas** (es/en/fr/de/pt) con selector; contenido de producto traducible por idioma.
- **Convertidor de moneda** con tasas en vivo (muestra referencia; cobro en moneda base).
- **Favoritos**, estado **agotado** en tiempo real, **modo accesible** (texto grande / alto contraste).
- **Asistente de IA (chatbot RAG)** fundamentado en el menú real.
- **Carrito** con notas por platillo, **tipo de pedido** (mesa/pickup/delivery), **propina** configurable, **métodos de pago** por tipo de pedido.
- **Seguimiento del pedido** con línea de estado (recibido → en preparación → listo → entregado), que se actualiza solo.

### Panel del restaurante (`/admin`)
- Login por rol (RESTAURANT_ADMIN / STAFF) y **Resumen** con KPIs (pedidos, ingresos, ticket promedio, activos).
- **Tablero de pedidos en vivo** por columnas, con avance de estado (lo usa el staff).
- **Menú**: lista por categoría con marcar **disponible/agotado** en tiempo real y límite por plan.
- **Marca**, **Analítica** (más pedidos, mix por tipo, consultas IA), **Staff**, **Suscripción** (plan, prueba, cambio de plan).

### Panel de la plataforma (`/super-admin`)
- Lista de restaurantes (tenants), estado, plan; **MRR/ARR estimado**; tabla de planes y precios.

### Backend / datos
- **Esquema Supabase** completo con **RLS multi-tenant** (`supabase/schema.sql`) y datos semilla (`supabase/seed.sql`): restaurantes, perfiles/roles, suscripciones, categorías, productos (i18n en JSONB), mesas, pedidos, pagos y eventos de analítica.
- **Capa de pagos agnóstica** (Stripe / Mercado Pago) con modelo Connect documentado; el restaurante recibe el dinero, la plataforma cobra la suscripción.
- **API routes**: `chat`, `translate`, `fx`, `orders`, `auth`, `admin/*`.

### Verificado
- `npm run build` ✅ (21 rutas compilan sin errores).
- Probado en navegador (móvil): menú, chatbot fundamentado, creación de pedido, tablero admin en vivo con el pedido de prueba. ✅

## 2. Modo demo vs. producción

| Área | Sin llave (demo) | Con llave (producción) |
|---|---|---|
| Datos | Semilla en memoria | Supabase (Postgres + RLS) |
| Chatbot | Heurística sobre el menú | Claude (RAG) |
| Traducción | Texto base (editar a mano) | Claude traduce 5 idiomas |
| Tipos de cambio | Tasas de respaldo | API FX en vivo |
| Pagos/Suscripción | Simulado (marcado pagado) | Stripe / Mercado Pago |

## 3. 🔑 Llaves y configuración que necesito

Crea `.env.local` (plantilla en `.env.example`). **Todo es opcional** — dime cuáles
quieres activar y las voy conectando. Prioridad sugerida: **Supabase → Claude → Stripe**.

### A) Supabase (datos reales multi-tenant) — *recomendado primero*
1. Crea proyecto en https://supabase.com
2. SQL Editor → corre `supabase/schema.sql`, luego `supabase/seed.sql`
3. Project Settings → API, copia:
```
NEXT_PUBLIC_SUPABASE_URL=            # URL del proyecto
NEXT_PUBLIC_SUPABASE_ANON_KEY=       # anon public key
SUPABASE_SERVICE_ROLE_KEY=           # service_role (solo servidor)
```

### B) Claude / Anthropic (chatbot IA + traducción automática)
https://console.anthropic.com → API Keys
```
ANTHROPIC_API_KEY=sk-ant-...
ANTHROPIC_CHAT_MODEL=claude-haiku-5-5   # barato para chat/traducción (opcional)
```

### C) Stripe (suscripciones de la plataforma + cobro de pedidos vía Connect)
https://dashboard.stripe.com/apikeys
```
STRIPE_SECRET_KEY=sk_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PRICE_BASICO_MONTHLY=price_...   # crea un Price por plan en Stripe Billing
STRIPE_PRICE_PRO_MONTHLY=price_...
STRIPE_PRICE_PREMIUM_MONTHLY=price_...
```

### D) Mercado Pago (alternativa de pago para México)
https://www.mercadopago.com.mx/developers/panel
```
MERCADOPAGO_ACCESS_TOKEN=APP_USR-...
NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY=APP_USR-...
```

### E) Tipos de cambio en vivo (convertidor de moneda)
p.ej. https://exchangerate.host (o el proveedor FX que prefieras)
```
FX_API_KEY=...
```

### F) App
```
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## 4. Cómo correrlo
```bash
npm install
npm run dev     # http://localhost:3000
```
Menú demo: `/r/la-terraza?mesa=5` · Panel: `/admin` (admin@laterraza.mx, cualquier contraseña) · Plataforma: `/super-admin` (super@mesa.app).

> Nota: en esta máquina no había Node instalado; lo coloqué en
> `~/.local/node-v22.12.0-darwin-arm64/`. Para tu entorno, instala Node 20+ (p.ej.
> con `nvm`) y ya corre `npm install` normal.

## 5. Decisiones tomadas (del apartado "preguntas abiertas" del PRD)
- **Procesadores:** Stripe + Mercado Pago ambos, con adaptador agnóstico (como recomendaba el PRD).
- **Precios tentativos (MXN):** Básico $399, Pro $799, Premium $1,499 (anual ≈ 2 meses gratis). Editables en `src/lib/plans.ts`.
- **IVA:** incluido en precios (configurable por restaurante).
- **Propina:** 0/10/15/20% sugeridos (configurable).
- **Chatbot:** modelo barato (Haiku) para control de costo; alcance por plan (none/básico/avanzado).
- **Cuenta del comensal:** no requerida; favoritos e idioma se guardan en el dispositivo.

## 6. Pendiente para completar la Fase 1 en producción
Priorizado para cuando tengas las llaves:
1. **Editor de menú/marca** que escriba en Supabase (hoy el panel lee datos y togglea disponibilidad; el CRUD completo de productos/precios/media está listo para enchufarse a las tablas).
2. **Subida de media** (foto/video) a Storage/CDN con optimización.
3. **Checkout real** de Stripe/Mercado Pago (Checkout Session / Preference) + **webhooks** para marcar `paid` y alimentar `payments`.
4. **Stripe Billing** para suscripción + prueba de 10 días + portal del cliente.
5. **Supabase Auth** real (hoy el login admin usa cuentas demo; el punto de cambio está aislado en `src/lib/admin-auth.ts`).
6. **Generación de QR** por mesa y **realtime** de pedidos (Supabase Realtime en vez de polling).
7. **Facturación CFDI** (quedó como decisión abierta en el PRD).
