-- "Revisa tus asignaciones": se envía el último día de cada mes (desde las 19:00 de Chile),
-- una sola vez por congregación y mes. La función avisar-programa-publicado decide la fecha.

CREATE TABLE IF NOT EXISTS public.avisos_asignaciones_mensuales (
  congregacion_id uuid NOT NULL REFERENCES public.congregaciones(id) ON DELETE CASCADE,
  mes text NOT NULL,
  enviado_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (congregacion_id, mes)
);
-- Solo la usa la función interna (service role): sin políticas ni acceso para las personas.
ALTER TABLE public.avisos_asignaciones_mensuales ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.avisos_asignaciones_mensuales FROM anon, authenticated;

CREATE OR REPLACE FUNCTION extensions.trigger_resumen_mensual_asignaciones()
RETURNS void
LANGUAGE sql
AS $$
  SELECT net.http_post(
    url := 'https://sfgnveuwitsaiflqjdsc.supabase.co/functions/v1/avisar-programa-publicado',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', public.cron_secret_notificaciones()
    ),
    body := jsonb_build_object('resumenMensual', true)
  );
$$;

SELECT cron.unschedule('resumen-mensual-asignaciones')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'resumen-mensual-asignaciones');
SELECT cron.schedule(
  'resumen-mensual-asignaciones',
  '0 * * * *',
  $$SELECT extensions.trigger_resumen_mensual_asignaciones();$$
);
