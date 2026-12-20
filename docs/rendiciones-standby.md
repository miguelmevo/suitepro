# Rendiciones de gastos — EN STANDBY (solo DEV, 20-dic-2026)

**No pasar a PRD hasta que Miguel diga "pasar a PRD".** Pausado por una incidencia en PRD.

## Qué es y dónde está
- Commit único: **`45bd0175`** en `develop` (etiqueta git **`rendiciones-dev-standby`**). `main` no lo tiene.
- Estado de `develop` vs `main` al pausar: la **única** diferencia es este commit (los demás cambios ya están en PRD; último commit de `main`: `8f757816`).
- Página `/rendiciones` (menú "Rendiciones"), permiso nuevo `rendiciones`, interruptor por congregación (Congregaciones, solo super admin), archivos privados, lectura con IA, PDF y borrado al año.

## Si hay que reparar PRD mientras tanto
1. Trabajar el arreglo **directo sobre `main`** (o con un commit aparte) y llevarlo a `develop` con `cherry-pick`. **No** hacer merge de `develop` a `main` ni `git push origin develop:main`.
2. Para pasar otros commits de `develop` a PRD: `cherry-pick` de commits concretos y **excluir `45bd0175`**. Antes de empujar: `git diff --stat main origin/develop` solo debe mostrar archivos de Rendiciones.
3. **No ejecutar `supabase db push` contra PRD**: aplicaría la migración de Rendiciones.
4. Si el arreglo toca `get_my_permissions` o `has_permission` en PRD: la versión de DEV ya incluye `'rendiciones'` y la regla "solo administradores". No copiar la de DEV a PRD.

## Qué está aplicado solo en DEV (sfgnveuwitsaiflqjdsc)
- Migración `supabase/migrations/20261220120000_rendiciones.sql`: tablas `modulos_congregacion`, `rendiciones`, `rendicion_aportes`, `rendicion_gastos`, `rendicion_cartolas`, `rendicion_ia_uso`; funciones `puede_rendiciones` y `reservar_lectura_rendicion`; bucket privado `rendiciones`; políticas; `get_my_permissions` y `has_permission` actualizadas; perfil de sistema Administrador con el permiso; cron `purgar-rendiciones` (06:40 UTC) y `extensions.trigger_purgar_rendiciones`. En DEV, `modulos_congregacion` tiene activa VILLA REAL.
- Edge functions desplegadas solo en DEV: `leer-comprobante`, `purgar-rendiciones` (ambas `verify_jwt = false`, en `supabase/config.toml`).
- En PRD **no existe nada de esto** (no se tocó PRD).

## Pasos para el cutover a PRD (cuando Miguel lo autorice)
1. `supabase login` con la cuenta de SuitePro y `supabase projects list` (el CLI suele quedar en la cuenta de Dalytix).
2. Comparar `get_my_permissions` y `has_permission` de PRD con las de la migración (`pg_get_functiondef`): si PRD cambió por la reparación, **rehacer la migración partiendo de la versión viva de PRD** y agregar solo `'rendiciones'` y la regla de administradores.
3. Aplicar la migración en PRD (`supabase link --project-ref gjgudujupgbcuqfqncmw`; `supabase db query --linked -f ...`). La URL del cron se toma sola de `trigger_recordatorio_asignaciones_diario`; confirmar que existe en PRD y que `public.cron_secret_notificaciones()` también.
4. En PRD el interruptor parte activo solo en VILLA REAL (INSERT de la migración). Las demás congregaciones se activan después desde Congregaciones.
5. Verificar secretos en PRD: `ANTHROPIC_API_KEY` y `CRON_SECRET`.
6. Desplegar `leer-comprobante` y `purgar-rendiciones` en PRD (`supabase functions deploy <nombre> --project-ref gjgudujupgbcuqfqncmw`).
7. `cherry-pick 45bd0175` a `main`, `npx tsc --noEmit -p tsconfig.app.json`, `npm run build`, push; revisar Vercel y que www.suitepro.org responda 200.
8. Probar en PRD con una rendición de prueba (crear, aporte, boleta, PDF) y borrarla. Volver a enlazar el CLI a DEV.

## Pruebas hechas en DEV
- Tipos y build OK; PDF de prueba con datos inventados OK (formato como el ejemplo de diciembre).
- Reglas de acceso (con rollback): admin de VR crea; no activa otra congregación; no toca el cupo de IA; usuario común no ve nada.
- Borrado automático: rendición vencida de prueba eliminada por el cron (HTTP 200).
- **Sin probar:** pantallas con sesión de Miguel y lectura con IA (boletas y cartola); Safari.

## Decisiones tomadas
- Permiso nuevo "Rendiciones"; administradores incluidos por defecto; Editor/Visualizador no lo reciben.
- Se activa por congregación (inicio: Villa Real); construido para todas.
- Retención: se elimina a 1 año de la fecha del evento (y con al menos 30 días de creada); aviso 30 días antes.
- Lectura con IA: 30 lecturas al mes por congregación (cuentas de Miguel sin límite); imágenes van a Anthropic (anotado en `docs/proteccion-datos-inventario.md`); la cartola permite tapar datos antes de subirla.
- Diferencias con el ejemplo: referencias E02, E03… seguidas (sin E04.1).

## Pendiente aparte
- Tarea en sesión aparte: revisar por qué `get_my_permissions` no entrega `publicacion_*` (publicar/despublicar programa).
