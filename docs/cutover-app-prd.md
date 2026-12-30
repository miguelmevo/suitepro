# Cutover: app iOS a PRD

**Estado:** web, base de datos y funciones pasadas a PRD el 29-dic-2026 (commits a437eb4a..9a13e0a5). Pendiente: probar en PRD y la versión para la tienda.

## 1. Código
- Cherry-pick a `main` de los commits desde `a437eb4a` hasta la punta de `develop` (`git log --oneline a437eb4a~1..develop`).
- No incluir lo anterior a ese rango sin revisarlo (ver `proteccion-datos-standby.md`).
- `npm install`, `npx tsc --noEmit -p tsconfig.app.json`, `npm run build`, push y verificar el despliegue.
- También cambia la web de PRD: ícono nuevo, avisos del inicio de sesión, rojo más claro en modo oscuro y página `/recuperar`.

## 2. Supabase PRD (`gjgudujupgbcuqfqncmw`)
- [x] **Authentication → Providers → Email → Email OTP Length = 6** (lo cambia Miguel). La app dibuja 6 casillas: con otro largo el código no cabe.
- [x] Secrets de notificaciones (los carga Miguel):
  `supabase secrets set --project-ref gjgudujupgbcuqfqncmw APNS_TEAM_ID=BQ9L944WP5 APNS_KEY_ID=DDPJ32GJ2Z APNS_KEY_P8="$(cat ~/.suitepro-keys/AuthKey_DDPJ32GJ2Z.p8)"`
- [x] Desplegar `forgot-password`, `notificar-categoria` y `avisar-programa-publicado` (aviso corto de programa publicado).
- [x] Aplicar `20261229140000_aviso_mensual_asignaciones.sql` cambiando la URL de la función a la de PRD (`gjgudujupgbcuqfqncmw`).
- [x] Aplicar `20261229150000_recordatorio_al_mediodia.sql` y desplegar `recordatorio-predicacion` y `recordatorio-asignaciones-diario`.
- [x] Aplicar `20261229160000_aviso_capitan_aparte.sql` (antes de desplegar `recordatorio-predicacion`).
- [x] Confirmar que existen `device_tokens`, `notificacion_preferencias` y el secreto `cron_secret_notificaciones`.

## 3. Verificar después
- [x] `https://www.suitepro.org/.well-known/apple-app-site-association` responde 200 en JSON.
- [ ] Recuperar contraseña con un correo real: código de 6, botón desde Mail y desde Gmail.
- [ ] Una notificación de prueba llega al iPhone.

## 4. Versión para la tienda
- Compilar con `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` de PRD: el `.env` del repo apunta a un proyecto antiguo.
- `npx cap sync ios` y **Archive** en Xcode (configuración Release, ícono azul). El botón ▶ usa Debug y muestra el ícono naranja.
- Cuenta de prueba para Apple con datos ficticios (ya aprobada y que no sea administrador único).
- Capturas, descripción, ficha de privacidad, clasificación por edad y correo de soporte.

## Android
- `public/.well-known/assetlinks.json` tiene la firma de PRUEBA (debug) del Mac. Antes de pasar a PRD, poner la firma de Google Play (y la de subida).
- `google-services.json` va en `android/app/` y no se sube al repo (es público).
- Secret `FIREBASE_SERVICE_ACCOUNT_JSON` ya cargado en DEV y PRD (30-dic-2026).
