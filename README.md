# 🍽️ Mesa — Menú digital para restaurantes (SaaS)

Plataforma SaaS multi-tenant: menú digital mobile-first donde el comensal
explora, filtra, pregunta a un asistente de IA, ordena y paga desde su teléfono.
El restaurante gestiona menú, marca, pedidos y analítica desde su panel.

Implementa la **Fase 1** del PRD. **Corre sin configuración** (modo demo con datos
de ejemplo); al añadir llaves, cada integración pasa a modo real.

## Stack
- **Next.js 15** (App Router) · **TypeScript** · **Tailwind CSS** · PWA
- **Supabase** (PostgreSQL + RLS + Auth) — multi-tenant con aislamiento por fila
- **Claude** (Anthropic) — chatbot RAG sobre el menú + traducción automática
- **Stripe / Mercado Pago** — suscripciones y pagos (modelo Connect)
- API de tipos de cambio en vivo para el convertidor de moneda

## Arranque rápido

```bash
npm install
npm run dev
```

Abre http://localhost:3000

- **Landing / planes:** `/`
- **Menú del comensal (demo):** `/r/la-terraza?mesa=5`
- **Panel del restaurante:** `/admin` → login
- **Panel de la plataforma:** `/super-admin`

### Cuentas demo (cualquier contraseña)
| Email | Rol |
|---|---|
| `admin@laterraza.mx` | Dueño (RESTAURANT_ADMIN) |
| `mesero@laterraza.mx` | Staff |
| `super@mesa.app` | Plataforma (SUPER_ADMIN) |

## Modo demo vs. producción
Sin variables de entorno, la app usa datos semilla en memoria y respuestas
simuladas (IA heurística, FX de respaldo, pagos marcados como pagados). Cada
integración se activa al poner su llave en `.env.local` (ver `.env.example`).

## Conectar Supabase
1. Crea un proyecto en https://supabase.com
2. SQL Editor → ejecuta `supabase/schema.sql` y luego `supabase/seed.sql`
3. Copia `URL` y `anon key` (Project Settings → API) a `.env.local`
4. Añade `SUPABASE_SERVICE_ROLE_KEY` para operaciones de servidor
5. Crea un usuario en Authentication y enlázalo en `profiles` (ver seed.sql)

## Estructura
```
src/
  app/                 Rutas (App Router)
    page.tsx           Landing SaaS + planes
    r/[slug]/          Experiencia del comensal (menú, carrito, pedido)
    admin/             Panel del restaurante
    super-admin/       Panel de la plataforma
    api/               chat, translate, fx, orders, auth, admin/*
  components/diner/    UI del comensal (flip cards, chatbot, carrito)
  components/admin/    UI del panel (tablero de pedidos, menú)
  lib/                 types, data (demo + Supabase), i18n, currency, ai, plans
supabase/              schema.sql (RLS) + seed.sql
```

Ver `REPORTE.md` para el detalle de lo construido y las llaves necesarias.
