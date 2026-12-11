-- Días de reunión con fecha de inicio: dias_reunion.valor.cambios = [{desde, dia_..., hora_...}].
-- Misma regla que src/lib/horario-reunion.ts.

CREATE OR REPLACE FUNCTION public.fecha_reunion_vigente(_cfg jsonb, _fecha date, _clave text, _defecto text)
RETURNS date LANGUAGE plpgsql STABLE SET search_path = public AS $$
DECLARE
  _cambio jsonb;
  _resultado date;
BEGIN
  FOR _cambio IN
    SELECT c FROM jsonb_array_elements(COALESCE(_cfg -> 'cambios', '[]'::jsonb)) c ORDER BY c ->> 'desde' DESC
  LOOP
    _resultado := public.fecha_reunion_en_semana(_fecha, COALESCE(_cambio ->> _clave, _defecto));
    IF _resultado >= (_cambio ->> 'desde')::date THEN RETURN _resultado; END IF;
  END LOOP;
  RETURN public.fecha_reunion_en_semana(_fecha, COALESCE(_cfg ->> _clave, _defecto));
END $$;

CREATE OR REPLACE FUNCTION public.aplicar_dia_especial_a_programas()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _id uuid := COALESCE(NEW.id, OLD.id);
  _cfg jsonb;
  _fecha_fin date;
  _dia date;
  _fecha_rp date;
  _fecha_asig_entre date;
  _fecha_asig_fin date;
  _lunes_semana_vym date;
  _es_conmemoracion boolean;
  _es_finde boolean;
  _rp_hechas date[] := '{}';
  _asig_hechas date[] := '{}';
  _vym_hechas date[] := '{}';
BEGIN
  DELETE FROM public.reunion_publica_dias_especiales WHERE origen_dia_especial_id = _id;
  DELETE FROM public.asignaciones_servicio_dias_especiales WHERE origen_dia_especial_id = _id;

  BEGIN
    UPDATE public.programa_vida_ministerio
    SET sin_reunion_motivo = CASE WHEN sin_reunion_origen_1_id = _id THEN NULL ELSE sin_reunion_motivo END,
        sin_reunion_origen_1_id = CASE WHEN sin_reunion_origen_1_id = _id THEN NULL ELSE sin_reunion_origen_1_id END,
        sin_reunion_motivo_2 = CASE WHEN sin_reunion_origen_2_id = _id THEN NULL ELSE sin_reunion_motivo_2 END,
        sin_reunion_origen_2_id = CASE WHEN sin_reunion_origen_2_id = _id THEN NULL ELSE sin_reunion_origen_2_id END
    WHERE sin_reunion_origen_1_id = _id OR sin_reunion_origen_2_id = _id;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'No se pudo limpiar Vida y Ministerio (origen %): %', _id, SQLERRM;
  END;

  BEGIN
    UPDATE public.programa_vida_ministerio
    SET sin_reunion = false
    WHERE sin_reunion = true AND sin_reunion_motivo IS NULL AND sin_reunion_motivo_2 IS NULL
      AND sin_reunion_origen_1_id IS NULL AND sin_reunion_origen_2_id IS NULL;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'No se pudo apagar Sin reunión huérfano: %', SQLERRM;
  END;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  IF NEW.fecha IS NULL OR NEW.activo IS NOT TRUE THEN
    RETURN NEW;
  END IF;

  SELECT valor INTO _cfg
  FROM public.configuracion_sistema
  WHERE congregacion_id = NEW.congregacion_id AND programa_tipo = 'general' AND clave = 'dias_reunion'
  LIMIT 1;

  _es_conmemoracion := lower(NEW.nombre) LIKE '%conmemora%';
  _fecha_fin := COALESCE(NEW.fecha_fin, NEW.fecha);

  _dia := NEW.fecha;
  WHILE _dia <= _fecha_fin LOOP
    _es_finde := EXTRACT(DOW FROM _dia)::int IN (0, 6);

    IF _es_conmemoracion THEN
      IF NOT _es_finde THEN
        IF 'vida_ministerio' = ANY(NEW.programas) THEN
          _lunes_semana_vym := _dia - ((EXTRACT(DOW FROM _dia)::int + 6) % 7);
          IF NOT (_lunes_semana_vym = ANY(_vym_hechas)) THEN
            PERFORM public.aplicar_sin_reunion_vym(NEW.congregacion_id, _lunes_semana_vym, NEW.nombre, NEW.id);
            _vym_hechas := array_append(_vym_hechas, _lunes_semana_vym);
          END IF;
        END IF;
        IF 'asignaciones_servicio' = ANY(NEW.programas) THEN
          _fecha_asig_entre := public.fecha_reunion_vigente(_cfg, _dia, 'dia_entre_semana', 'martes');
          IF NOT (_fecha_asig_entre = ANY(_asig_hechas)) THEN
            PERFORM public.aplicar_slot_dia_especial('asignaciones_servicio_dias_especiales', NEW.congregacion_id, _fecha_asig_entre, NEW.nombre, NEW.color, NEW.id);
            _asig_hechas := array_append(_asig_hechas, _fecha_asig_entre);
          END IF;
        END IF;
      ELSE
        IF 'reunion_publica' = ANY(NEW.programas) THEN
          _fecha_rp := public.fecha_reunion_vigente(_cfg, _dia, 'dia_fin_semana', 'domingo');
          IF NOT (_fecha_rp = ANY(_rp_hechas)) THEN
            PERFORM public.aplicar_slot_dia_especial('reunion_publica_dias_especiales', NEW.congregacion_id, _fecha_rp, NEW.nombre, NEW.color, NEW.id);
            _rp_hechas := array_append(_rp_hechas, _fecha_rp);
          END IF;
        END IF;
        IF 'asignaciones_servicio' = ANY(NEW.programas) THEN
          _fecha_asig_fin := public.fecha_reunion_vigente(_cfg, _dia, 'dia_fin_semana', 'domingo');
          IF NOT (_fecha_asig_fin = ANY(_asig_hechas)) THEN
            PERFORM public.aplicar_slot_dia_especial('asignaciones_servicio_dias_especiales', NEW.congregacion_id, _fecha_asig_fin, NEW.nombre, NEW.color, NEW.id);
            _asig_hechas := array_append(_asig_hechas, _fecha_asig_fin);
          END IF;
        END IF;
      END IF;
    ELSE
      IF 'reunion_publica' = ANY(NEW.programas) THEN
        _fecha_rp := public.fecha_reunion_vigente(_cfg, _dia, 'dia_fin_semana', 'domingo');
        IF NOT (_fecha_rp = ANY(_rp_hechas)) THEN
          PERFORM public.aplicar_slot_dia_especial('reunion_publica_dias_especiales', NEW.congregacion_id, _fecha_rp, NEW.nombre, NEW.color, NEW.id);
          _rp_hechas := array_append(_rp_hechas, _fecha_rp);
        END IF;
      END IF;

      IF 'asignaciones_servicio' = ANY(NEW.programas) THEN
        _fecha_asig_entre := public.fecha_reunion_vigente(_cfg, _dia, 'dia_entre_semana', 'martes');
        _fecha_asig_fin := public.fecha_reunion_vigente(_cfg, _dia, 'dia_fin_semana', 'domingo');
        IF NOT (_fecha_asig_entre = ANY(_asig_hechas)) THEN
          PERFORM public.aplicar_slot_dia_especial('asignaciones_servicio_dias_especiales', NEW.congregacion_id, _fecha_asig_entre, NEW.nombre, NEW.color, NEW.id);
          _asig_hechas := array_append(_asig_hechas, _fecha_asig_entre);
        END IF;
        IF NOT (_fecha_asig_fin = ANY(_asig_hechas)) THEN
          PERFORM public.aplicar_slot_dia_especial('asignaciones_servicio_dias_especiales', NEW.congregacion_id, _fecha_asig_fin, NEW.nombre, NEW.color, NEW.id);
          _asig_hechas := array_append(_asig_hechas, _fecha_asig_fin);
        END IF;
      END IF;

      IF 'vida_ministerio' = ANY(NEW.programas) THEN
        _lunes_semana_vym := _dia - ((EXTRACT(DOW FROM _dia)::int + 6) % 7);
        IF NOT (_lunes_semana_vym = ANY(_vym_hechas)) THEN
          PERFORM public.aplicar_sin_reunion_vym(NEW.congregacion_id, _lunes_semana_vym, NEW.nombre, NEW.id);
          _vym_hechas := array_append(_vym_hechas, _lunes_semana_vym);
        END IF;
      END IF;
    END IF;

    _dia := _dia + 1;
  END LOOP;

  RETURN NEW;
END;
$function$;

-- Al cambiar los días, los días especiales que aún no pasan se vuelven a aplicar en las fechas nuevas.
CREATE OR REPLACE FUNCTION public.reaplicar_dias_especiales_por_horario()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  BEGIN
    UPDATE public.dias_especiales SET fecha = fecha
     WHERE congregacion_id = NEW.congregacion_id AND activo IS TRUE
       AND COALESCE(fecha_fin, fecha) >= CURRENT_DATE;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'No se pudieron reaplicar los días especiales: %', SQLERRM;
  END;
  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS trg_reaplicar_dias_especiales ON public.configuracion_sistema;
CREATE TRIGGER trg_reaplicar_dias_especiales
AFTER UPDATE OF valor ON public.configuracion_sistema
FOR EACH ROW
WHEN (NEW.programa_tipo = 'general' AND NEW.clave = 'dias_reunion'
      AND (OLD.valor - 'zoom_entre_semana' - 'zoom_fin_semana') IS DISTINCT FROM (NEW.valor - 'zoom_entre_semana' - 'zoom_fin_semana'))
EXECUTE FUNCTION public.reaplicar_dias_especiales_por_horario();
