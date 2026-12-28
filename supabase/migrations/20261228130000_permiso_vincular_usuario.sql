-- Permiso propio para vincular una cuenta aprobada con un participante.
-- Lo tiene el administrador; a otras personas solo si él se lo da.

CREATE OR REPLACE FUNCTION public.has_permission(_user_id uuid, _congregacion_id uuid, _modulo text, _accion text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _has_explicit boolean;
  _row record;
  _user_rol public.app_role;
BEGIN
  IF _user_id IS NULL OR _congregacion_id IS NULL OR _modulo IS NULL OR _accion IS NULL THEN
    RETURN false;
  END IF;

  IF public.has_role(_user_id, 'super_admin'::app_role) THEN
    RETURN true;
  END IF;

  -- El administrador de la congregación tiene siempre todo, incluido lo que se
  -- agregue después, aunque tenga permisos propios guardados.
  IF EXISTS (
    SELECT 1 FROM public.usuarios_congregacion
    WHERE user_id = _user_id AND congregacion_id = _congregacion_id
      AND activo = true AND rol = 'admin'::app_role
  ) THEN
    RETURN true;
  END IF;

  SELECT EXISTS(
    SELECT 1 FROM public.permisos_usuario_congregacion
    WHERE user_id = _user_id AND congregacion_id = _congregacion_id
  ) INTO _has_explicit;

  IF _has_explicit THEN
    SELECT * INTO _row
    FROM public.permisos_usuario_congregacion
    WHERE user_id = _user_id
      AND congregacion_id = _congregacion_id
      AND modulo = _modulo
    LIMIT 1;

    IF NOT FOUND THEN
      RETURN false;
    END IF;

    RETURN CASE _accion
      WHEN 'ver' THEN _row.puede_ver
      WHEN 'crear' THEN _row.puede_crear
      WHEN 'editar' THEN _row.puede_editar
      WHEN 'eliminar' THEN _row.puede_eliminar
      ELSE false
    END;
  END IF;

  -- Vincular usuarios no viene con ningún rol: solo si el administrador lo da.
  IF _modulo = 'vincular_usuario' THEN
    RETURN false;
  END IF;

  SELECT rol INTO _user_rol
  FROM public.usuarios_congregacion
  WHERE user_id = _user_id
    AND congregacion_id = _congregacion_id
    AND activo = true
  LIMIT 1;

  IF _user_rol IS NULL THEN
    RETURN false;
  END IF;

  IF _user_rol = 'admin'::app_role THEN
    RETURN true;
  END IF;

  IF _user_rol = 'editor'::app_role THEN
    IF _modulo IN (
      'cierre_vym','cierre_reunion_publica','cierre_asignaciones_servicio','cierre_predicacion',
      'publicacion_reunion_publica','publicacion_vym','publicacion_asignaciones_servicio','publicacion_predicacion'
    ) THEN
      RETURN false;
    END IF;
    RETURN true;
  END IF;

  IF _user_rol = 'viewer'::app_role AND _accion = 'ver' THEN
    RETURN _modulo NOT IN (
      'configuracion_usuarios',
      'configuracion_participantes',
      'cierre_vym','cierre_reunion_publica','cierre_asignaciones_servicio','cierre_predicacion',
      'publicacion_reunion_publica','publicacion_vym','publicacion_asignaciones_servicio','publicacion_predicacion'
    );
  END IF;

  IF _user_rol = 'sservicio'::app_role AND _accion = 'ver' THEN
    RETURN _modulo IN (
      'inicio','programas_del_mes',
      'predicacion_programa','predicacion_capitanes','predicacion_puntos',
      'predicacion_carritos','predicacion_territorios',
      'predicacion_territorios_historial','predicacion_historial'
    );
  END IF;

  IF _user_rol = 'srpublica'::app_role THEN
    IF _accion = 'ver' THEN
      RETURN _modulo IN (
        'inicio','programas_del_mes',
        'reunion_publica_programa','reunion_publica_lectores','reunion_publica_historial'
      );
    ELSE
      RETURN _modulo IN ('reunion_publica_programa','reunion_publica_lectores','reunion_publica_historial');
    END IF;
  END IF;

  IF _user_rol = 'svministerio'::app_role THEN
    IF _modulo = 'configuracion_participantes' THEN
      RETURN _accion IN ('ver','editar');
    END IF;
    IF _accion = 'ver' THEN
      RETURN _modulo IN (
        'inicio','programas_del_mes',
        'vym_programa','vym_lectores_ebc','vym_historial'
      );
    ELSE
      RETURN _modulo IN ('vym_programa','vym_lectores_ebc','vym_historial');
    END IF;
  END IF;

  IF _user_rol = 'saservicio'::app_role THEN
    IF _accion = 'ver' THEN
      RETURN _modulo IN ('inicio','programas_del_mes','asignaciones_servicio');
    ELSE
      RETURN _modulo IN ('asignaciones_servicio');
    END IF;
  END IF;

  RETURN false;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_my_permissions(_congregacion_id uuid)
 RETURNS TABLE(modulo text, puede_ver boolean, puede_crear boolean, puede_editar boolean, puede_eliminar boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _uid uuid := auth.uid();
  _modulos text[] := ARRAY[
    'inicio','programas_del_mes','ui_forzar_desktop',
    'predicacion_programa','predicacion_capitanes','predicacion_capitanes_lista','predicacion_capitanes_movil','predicacion_puntos',
    'predicacion_carritos','predicacion_territorios',
    'predicacion_territorios_historial','predicacion_historial',
    'reunion_publica_programa','reunion_publica_historial','reunion_publica_lectores',
    'vym_programa','vym_lectores_ebc','vym_historial',
    'asignaciones_servicio',
    'configuracion_participantes','configuracion_grupos',
    'configuracion_dias_especiales',
    'ajustes_general','ajustes_asignaciones','ajustes_vida_ministerio',
    'ajustes_reunion_publica','ajustes_predicacion','ajustes_carritos',
    'configuracion_usuarios','vincular_usuario',
    'cierre_vym','cierre_reunion_publica','cierre_asignaciones_servicio','cierre_predicacion',
    'asignaciones_servicio_ajustes',
    'publicacion_reunion_publica','publicacion_vym','publicacion_asignaciones_servicio','publicacion_predicacion'
  ];
  _m text;
BEGIN
  IF _uid IS NULL OR _congregacion_id IS NULL THEN
    RETURN;
  END IF;

  FOREACH _m IN ARRAY _modulos LOOP
    modulo := _m;
    puede_ver := public.has_permission(_uid, _congregacion_id, _m, 'ver');
    puede_crear := public.has_permission(_uid, _congregacion_id, _m, 'crear');
    puede_editar := public.has_permission(_uid, _congregacion_id, _m, 'editar');
    puede_eliminar := public.has_permission(_uid, _congregacion_id, _m, 'eliminar');
    RETURN NEXT;
  END LOOP;
END;
$function$;

-- Quién puede tocar el vínculo: quien tiene el permiso o quien aprueba cuentas.
CREATE OR REPLACE FUNCTION public.puede_vincular_usuario(_congregacion_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(
    public.has_permission(auth.uid(), _congregacion_id, 'vincular_usuario', 'ver')
    OR public.is_super_admin(auth.uid())
    OR public.is_congregation_admin(_congregacion_id)
    OR public.es_anciano_con_acceso(auth.uid(), _congregacion_id), false);
$$;

-- Cuentas aprobadas que todavía no tienen participante.
CREATE OR REPLACE FUNCTION public.usuarios_sin_participante(_congregacion_id uuid)
RETURNS TABLE(user_id uuid, email text, nombre text, apellido text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.puede_vincular_usuario(_congregacion_id) THEN
    RAISE EXCEPTION 'No tienes permiso para vincular usuarios';
  END IF;
  RETURN QUERY
    SELECT uc.user_id, p.email::text, p.nombre::text, p.apellido::text
    FROM public.usuarios_congregacion uc
    JOIN public.profiles p ON p.id = uc.user_id
    WHERE uc.congregacion_id = _congregacion_id
      AND uc.activo AND NOT uc.pendiente AND uc.participante_id IS NULL
      AND NOT public.is_super_admin(uc.user_id)
      AND NOT EXISTS (SELECT 1 FROM public.participantes pa
                      WHERE pa.congregacion_id = _congregacion_id AND pa.user_id = uc.user_id)
    ORDER BY p.apellido, p.nombre;
END;
$$;

-- Vincula las dos partes de una vez (ficha y cuenta).
CREATE OR REPLACE FUNCTION public.vincular_usuario_participante(_participante_id uuid, _user_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _cong uuid; _actual uuid;
BEGIN
  SELECT congregacion_id, user_id INTO _cong, _actual
    FROM public.participantes WHERE id = _participante_id FOR UPDATE;
  IF _cong IS NULL OR NOT public.puede_vincular_usuario(_cong) THEN
    RAISE EXCEPTION 'No tienes permiso para vincular usuarios';
  END IF;
  IF _actual IS NOT NULL THEN
    RAISE EXCEPTION 'El participante ya tiene un usuario vinculado';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.usuarios_congregacion
                 WHERE user_id = _user_id AND congregacion_id = _cong
                   AND activo AND NOT pendiente AND participante_id IS NULL) THEN
    RAISE EXCEPTION 'La cuenta no está aprobada en esta congregación o ya está vinculada';
  END IF;
  IF EXISTS (SELECT 1 FROM public.participantes WHERE congregacion_id = _cong AND user_id = _user_id) THEN
    RAISE EXCEPTION 'La cuenta ya está vinculada a otro participante';
  END IF;

  UPDATE public.participantes SET user_id = _user_id WHERE id = _participante_id;
  UPDATE public.usuarios_congregacion SET participante_id = _participante_id
    WHERE user_id = _user_id AND congregacion_id = _cong;
END;
$$;

-- Nadie cambia el vínculo por fuera sin autorización.
CREATE OR REPLACE FUNCTION public.proteger_vinculo_participante()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- Funciones del servidor (sin sesión).
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' AND NEW.user_id IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND NEW.user_id IS NOT DISTINCT FROM OLD.user_id THEN RETURN NEW; END IF;
  IF NOT public.puede_vincular_usuario(NEW.congregacion_id) THEN
    RAISE EXCEPTION 'No tienes permiso para vincular usuarios';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_proteger_vinculo_participante ON public.participantes;
CREATE TRIGGER trg_proteger_vinculo_participante
  BEFORE INSERT OR UPDATE OF user_id ON public.participantes
  FOR EACH ROW EXECUTE FUNCTION public.proteger_vinculo_participante();

REVOKE ALL ON FUNCTION public.puede_vincular_usuario(uuid), public.usuarios_sin_participante(uuid),
  public.vincular_usuario_participante(uuid, uuid), public.proteger_vinculo_participante() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.puede_vincular_usuario(uuid), public.usuarios_sin_participante(uuid),
  public.vincular_usuario_participante(uuid, uuid) TO authenticated, service_role;
