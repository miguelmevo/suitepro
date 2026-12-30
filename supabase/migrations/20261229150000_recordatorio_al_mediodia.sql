-- El recordatorio del día (Vida y Ministerio, Reunión Pública y servicio) se envía al mediodía
-- de Chile. Se programa a las 15:00 y 16:00 UTC y la función actúa solo en la que sea las 12:00.
SELECT cron.unschedule('recordatorio-asignaciones-diario')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'recordatorio-asignaciones-diario');
SELECT cron.schedule(
  'recordatorio-asignaciones-diario',
  '0 15,16 * * *',
  $$SELECT extensions.trigger_recordatorio_asignaciones_diario();$$
);
