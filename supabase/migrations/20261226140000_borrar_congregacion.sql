-- Permite eliminar una congregación completa y libera las cuentas exclusivas de ella.
CREATE OR REPLACE FUNCTION public.proteger_rol_admin()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _actor uuid := auth.uid();  -- NULL en funciones del servidor, que hacen su propia validación
  _libre boolean := _actor IS NULL OR public.is_super_admin(auth.uid());
  _quita boolean := false;
  _da boolean := false;
  _cong uuid;
BEGIN
  IF TG_OP = 'INSERT' THEN
    _da := NEW.rol = 'admin'::app_role;
  ELSIF TG_OP = 'DELETE' THEN
    _quita := OLD.rol = 'admin'::app_role;
  ELSE
    _quita := OLD.rol = 'admin'::app_role AND (NEW.rol <> 'admin'::app_role OR (OLD.activo AND NOT NEW.activo));
    _da := NEW.rol = 'admin'::app_role AND (OLD.rol <> 'admin'::app_role OR (NEW.activo AND NOT OLD.activo));
  END IF;

  IF TG_OP <> 'DELETE' AND NOT _libre AND NEW.rol = 'super_admin'::app_role THEN
    RAISE EXCEPTION 'No se puede asignar ese rol';
  END IF;

  IF (_da OR _quita) AND NOT _libre THEN
    IF _da THEN _cong := NEW.congregacion_id; ELSE _cong := OLD.congregacion_id; END IF;
    IF NOT public.es_anciano_con_acceso(_actor, _cong)
       AND NOT EXISTS (SELECT 1 FROM public.usuarios_congregacion
                       WHERE user_id = _actor AND congregacion_id = _cong
                         AND activo = true AND rol = 'admin'::app_role) THEN
      RAISE EXCEPTION 'No tienes permiso para dar o quitar el rol de Administrador';
    END IF;
  END IF;

  IF _quita THEN
    -- (si se está borrando la congregación completa, no aplica)
    IF OLD.activo
       AND current_setting('app.borrando_congregacion', true) IS DISTINCT FROM OLD.congregacion_id::text
       AND NOT public.has_role(OLD.user_id, 'super_admin'::app_role)
       AND EXISTS (SELECT 1 FROM public.congregaciones WHERE id = OLD.congregacion_id)
       AND NOT public.hay_otro_admin(OLD.congregacion_id, OLD.user_id) THEN
      RAISE EXCEPTION 'Primero asigna el rol de Administrador a otro usuario para poder quitar este';
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.delete_congregation_cascade(_congregacion_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  orphan_user_ids uuid[];
  _uid uuid;
BEGIN
  IF NOT is_congregation_admin(_congregacion_id) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  SELECT ARRAY_AGG(uc.user_id) INTO orphan_user_ids
  FROM usuarios_congregacion uc
  WHERE uc.congregacion_id = _congregacion_id
    AND uc.activo = true
    AND NOT EXISTS (
      SELECT 1 FROM usuarios_congregacion uc2
      WHERE uc2.user_id = uc.user_id
        AND uc2.congregacion_id != _congregacion_id
    )
    AND NOT EXISTS (
      SELECT 1 FROM user_roles ur
      WHERE ur.user_id = uc.user_id
        AND ur.role = 'super_admin'
    );

  -- Al borrar la congregación completa no aplica "debe quedar un administrador".
  PERFORM set_config('app.borrando_congregacion', _congregacion_id::text, true);

  DELETE FROM manzanas_trabajadas WHERE congregacion_id = _congregacion_id;
  DELETE FROM ciclos_territorio WHERE congregacion_id = _congregacion_id;
  DELETE FROM configuracion_sistema WHERE congregacion_id = _congregacion_id;
  DELETE FROM disponibilidad_capitanes WHERE congregacion_id = _congregacion_id;
  DELETE FROM asignaciones_capitan_fijas WHERE congregacion_id = _congregacion_id;
  DELETE FROM miembros_grupo WHERE congregacion_id = _congregacion_id;
  DELETE FROM grupos_servicio WHERE congregacion_id = _congregacion_id;
  DELETE FROM programa_predicacion WHERE congregacion_id = _congregacion_id;
  DELETE FROM programas_publicados WHERE congregacion_id = _congregacion_id;
  DELETE FROM mensajes_adicionales WHERE congregacion_id = _congregacion_id;
  DELETE FROM dias_especiales WHERE congregacion_id = _congregacion_id;
  DELETE FROM puntos_encuentro WHERE congregacion_id = _congregacion_id;
  DELETE FROM horarios_salida WHERE congregacion_id = _congregacion_id;
  DELETE FROM direcciones_bloqueadas WHERE congregacion_id = _congregacion_id;
  DELETE FROM manzanas_territorio WHERE congregacion_id = _congregacion_id;
  DELETE FROM territorios WHERE congregacion_id = _congregacion_id;
  DELETE FROM indisponibilidad_participantes WHERE congregacion_id = _congregacion_id;
  DELETE FROM participantes WHERE congregacion_id = _congregacion_id;
  DELETE FROM grupos_predicacion WHERE congregacion_id = _congregacion_id;
  DELETE FROM usuarios_congregacion WHERE congregacion_id = _congregacion_id;
  DELETE FROM congregaciones WHERE id = _congregacion_id;
  PERFORM set_config('app.borrando_congregacion', '', true);

  IF orphan_user_ids IS NOT NULL AND array_length(orphan_user_ids, 1) > 0 THEN
    -- Quienes solo pertenecían a esta congregación se eliminan por completo,
    -- incluida su cuenta de acceso, para que el correo quede libre.
    FOREACH _uid IN ARRAY orphan_user_ids LOOP
      PERFORM public.limpiar_datos_usuario(_uid);
    END LOOP;
    DELETE FROM user_roles WHERE user_id = ANY(orphan_user_ids);
    DELETE FROM profiles WHERE id = ANY(orphan_user_ids);
    DELETE FROM auth.users WHERE id = ANY(orphan_user_ids);
  END IF;
END;
$function$;
