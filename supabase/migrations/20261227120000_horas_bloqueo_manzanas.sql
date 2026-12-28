-- El tiempo de bloqueo de manzanas lo elige cada congregación (1 a 24, o 48 horas).
-- Se guarda en configuracion_sistema: predicacion / bloqueo_manzanas -> {activo, horas}.
-- Sin valor elegido, o con el bloqueo apagado, se usan 12 horas.
CREATE OR REPLACE FUNCTION public.horas_bloqueo_manzanas(_congregacion_id uuid)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT COALESCE((
    SELECT LEAST(GREATEST(COALESCE((valor->>'horas')::int, 12), 1), 48)
      FROM configuracion_sistema
     WHERE congregacion_id = _congregacion_id AND programa_tipo = 'predicacion'
       AND clave = 'bloqueo_manzanas' AND (valor->>'activo')::boolean
     LIMIT 1), 12);
$$;
REVOKE ALL ON FUNCTION public.horas_bloqueo_manzanas(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.manzanas_enviadas_recientes(_territorio_id uuid)
RETURNS TABLE (manzana_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT DISTINCT mt.manzana_id
  FROM manzanas_trabajadas mt
  JOIN territorios t ON t.id = mt.territorio_id
  WHERE mt.territorio_id = _territorio_id
    AND mt.created_at > now() - make_interval(hours => public.horas_bloqueo_manzanas(t.congregacion_id))
    AND mt.fecha_trabajada >= (mt.created_at AT TIME ZONE 'America/Santiago')::date;
$$;

CREATE OR REPLACE FUNCTION public.get_estado_registro_manzanas(_territorio_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  _cong uuid;
BEGIN
  SELECT congregacion_id INTO _cong FROM territorios WHERE id = _territorio_id;

  IF _cong IS NULL OR NOT COALESCE(
    is_capitan_in_congregacion(_cong)
    OR is_admin_or_editor_in_congregacion(_cong)
    OR public.has_permission(auth.uid(), _cong, 'predicacion_territorios_historial', 'crear')
    OR public.has_permission(auth.uid(), _cong, 'predicacion_territorios_historial', 'editar'), false) THEN
    RETURN jsonb_build_object('bloqueo_activo', false, 'recientes', '[]'::jsonb, 'minutos', '{}'::jsonb);
  END IF;

  RETURN jsonb_build_object(
    'bloqueo_activo', public.bloqueo_manzanas_activo(_cong),
    'recientes', COALESCE((SELECT jsonb_agg(r.manzana_id) FROM public.manzanas_enviadas_recientes(_territorio_id) r), '[]'::jsonb),
    -- Minutos desde el último envío de cada manzana (hasta 48 horas).
    'minutos', COALESCE((
      SELECT jsonb_object_agg(x.manzana_id, x.minutos) FROM (
        SELECT mt.manzana_id, GREATEST(CEIL(EXTRACT(EPOCH FROM now() - MAX(mt.created_at)) / 60), 1)::int AS minutos
          FROM manzanas_trabajadas mt
         WHERE mt.territorio_id = _territorio_id
           AND mt.created_at > now() - interval '48 hours'
           AND mt.fecha_trabajada >= (mt.created_at AT TIME ZONE 'America/Santiago')::date
         GROUP BY mt.manzana_id) x), '{}'::jsonb)
  );
END;
$$;
