-- Seguridad: estas funciones solo las usan la propia base (triggers y tareas
-- programadas) o las funciones del servidor. Dejan de poder llamarse desde fuera.
-- 1) Claves internas.
REVOKE ALL ON FUNCTION public.cron_secret_notificaciones() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cron_sync_secret_vym() FROM PUBLIC, anon, authenticated;
-- 2) Funciones que modifican datos sin comprobar quién llama.
REVOKE ALL ON FUNCTION public.aplicar_sin_reunion_vym(uuid, date, text, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.aplicar_slot_dia_especial(text, uuid, date, text, text, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.despublicar_programas_mes_concluido() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_or_create_ciclo_activo(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.incrementar_ia_uso_mensual(uuid, text, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.trigger_sync_plantillas_vym() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.collect_uuid_names_from_jsonb(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.incrementar_ia_uso_mensual(uuid, text, integer) TO service_role;
