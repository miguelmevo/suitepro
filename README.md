# SuitePro.org

App web de gestión de congregaciones de Testigos de Jehová: reemplaza las planillas
manuales para organizar las reuniones y la predicación.

Para el detalle de qué gestiona cada módulo, el modelo multi-tenant y la convención
de entornos, ver **[SUITEPRO.md](SUITEPRO.md)**.

## Stack

React 19 + Vite + TypeScript + Tailwind + shadcn/ui en el frontend, Supabase
(Postgres, Auth, RLS y Edge Functions) en el backend, y apps móviles iOS/Android
empaquetadas con Capacitor. La web se despliega como PWA.

## Puesta en marcha

```sh
npm install
npm run dev
```

Hace falta un `.env` con las variables del proyecto Supabase que corresponda
(`VITE_SUPABASE_URL`, `VITE_SUPABASE_PROJECT_ID`, `VITE_SUPABASE_PUBLISHABLE_KEY`).
Las tres se compilan dentro del bundle del cliente: no pongas secretos ahí.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo de Vite |
| `npm run build` | Build de producción |
| `npm run build:dev` | Build en modo development |
| `npm run preview` | Sirve el build ya hecho |
| `npm run typecheck` | `tsc --noEmit` sobre `tsconfig.app.json` |
| `npm run lint` | ESLint |

## Entornos

| Entorno | URL | Rama | Supabase |
|---|---|---|---|
| DEV | `dev.suitepro.org` | `develop` | proyecto propio |
| PRD | `suitepro.org` | `main` | proyecto propio |

**Siempre se implementa y se prueba en DEV primero.** A PRD solo se promueve cuando
se pide explícitamente.

## Apps móviles

```sh
npm run build
npx cap sync
```

Luego se abre `ios/` en Xcode o `android/` en Android Studio. Ambas carpetas son
proyectos nativos generados por Capacitor y están versionadas.

## Estructura

```
src/
  components/    componentes por dominio + ui/ (shadcn)
  pages/         rutas de la app
  hooks/         hooks de datos (React Query sobre Supabase)
  lib/           lógica de negocio, generación de PDF, reglas de bloqueo
  integrations/  cliente y tipos generados de Supabase
  types/         tipos de dominio
supabase/
  functions/     Edge Functions (Deno)
  migrations/    migraciones SQL
docs/            documentación de PDF, legal y protección de datos
```
