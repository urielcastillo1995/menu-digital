# 🗄️ Conectar Supabase (paso a paso)

El panel ya tiene editor completo de **menú** (crear/editar/eliminar productos y
categorías, traducir con IA) y **marca**, que escriben en Supabase cuando está
conectado. Sigue estos pasos.

## 1. Crear el proyecto
1. Entra a https://supabase.com → **New project**.
2. Elige nombre, contraseña de la base y región (más cercana a México: `East US` o `West US`).
3. Espera ~2 min a que se provisione.

## 2. Crear las tablas
1. En el proyecto → **SQL Editor** → **New query**.
2. Pega y ejecuta todo el contenido de `supabase/schema.sql` (tablas + RLS).
3. Nueva query → pega y ejecuta `supabase/seed.sql` (restaurante demo + menú).

## 3. Copiar las llaves
En **Project Settings → API**:
- **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
- **anon public** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- **service_role** (sección "Project API keys", clic en *Reveal*) → `SUPABASE_SERVICE_ROLE_KEY`

> ⚠️ La `service_role` es secreta: solo va en `.env.local` (servidor), nunca en el cliente ni en git.

## 4. Configurar la app
Crea el archivo `.env.local` en la raíz del proyecto:

```
NEXT_PUBLIC_SUPABASE_URL=https://TU-PROYECTO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
```

Reinicia el servidor (`npm run dev`). En el panel verás el badge cambiar de
**● Demo** (ámbar) a **● Supabase** (verde). Ya todo lee y escribe en tu base.

## 5. (Opcional) Login real con Supabase Auth
Hoy el login del panel usa cuentas demo. Para auth real:
1. Authentication → Users → crea tu usuario (email/contraseña).
2. SQL: enlázalo a un restaurante y rol (ejemplo al final de `supabase/seed.sql`):
   ```sql
   insert into profiles (id, restaurant_id, email, name, role)
   values ('<uuid-del-usuario>', '11111111-1111-1111-1111-111111111111',
           'admin@tudominio.com', 'Dueño', 'RESTAURANT_ADMIN');
   ```
3. Avísame y cambio el login para usar Supabase Auth (el punto de cambio está
   aislado en `src/lib/admin-auth.ts`).

---

### ¿Cómo me pasas las llaves?
- **Opción A (recomendada):** créalas tú en `.env.local` siguiendo el paso 4. No necesito verlas.
- **Opción B:** pégalas aquí y yo creo `.env.local`. Trato las llaves como privadas y
  no las comparto fuera de tu máquina. (Aun así, la opción A es más segura.)
