-- Administradores: acceso total siempre y protegidos.
-- 1) has_permission: el administrador tiene todo, antes de mirar permisos propios.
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
  -- ('ui_forzar_desktop' no es un permiso sino una preferencia de vista: no se fuerza.)
  IF _modulo <> 'ui_forzar_desktop' AND EXISTS (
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

-- 2) Nadie (salvo el super admin) puede quitar el rol de administrador.
CREATE OR REPLACE FUNCTION public.proteger_rol_admin()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF OLD.rol = 'admin'::app_role AND NEW.rol <> 'admin'::app_role
     AND auth.uid() IS NOT NULL AND NOT public.is_super_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Solo el super administrador puede quitar el rol de Administrador';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS proteger_rol_admin ON public.usuarios_congregacion;
CREATE TRIGGER proteger_rol_admin BEFORE UPDATE OF rol ON public.usuarios_congregacion
  FOR EACH ROW EXECUTE FUNCTION public.proteger_rol_admin();

-- 3) Nadie puede guardarse a sí mismo sin ningún permiso.
CREATE OR REPLACE FUNCTION public.guardar_permisos_usuario(
  _target_user_id uuid,
  _congregacion_id uuid,
  _rows jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT (
    public.is_super_admin(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.usuarios_congregacion uc
      WHERE uc.user_id = auth.uid()
        AND uc.congregacion_id = _congregacion_id
        AND uc.rol IN ('admin'::app_role, 'super_admin'::app_role)
        AND uc.activo = true
    )
    OR public.has_permission(auth.uid(), _congregacion_id, 'configuracion_usuarios', 'editar')
  ) THEN
    RAISE EXCEPTION 'No tienes permiso para modificar los permisos de esta congregación';
  END IF;

  IF _target_user_id = auth.uid() AND NOT public.is_super_admin(auth.uid())
     AND jsonb_array_length(COALESCE(_rows, '[]'::jsonb)) = 0 THEN
    RAISE EXCEPTION 'No puedes quitarte todos tus roles';
  END IF;

  DELETE FROM public.permisos_usuario_congregacion
  WHERE user_id = _target_user_id AND congregacion_id = _congregacion_id;

  INSERT INTO public.permisos_usuario_congregacion
    (user_id, congregacion_id, modulo, puede_ver, puede_crear, puede_editar, puede_eliminar)
  SELECT
    _target_user_id,
    _congregacion_id,
    r->>'modulo',
    COALESCE((r->>'puede_ver')::boolean, false),
    COALESCE((r->>'puede_crear')::boolean, false),
    COALESCE((r->>'puede_editar')::boolean, false),
    COALESCE((r->>'puede_eliminar')::boolean, false)
  FROM jsonb_array_elements(_rows) AS r;
END;
$function$;
