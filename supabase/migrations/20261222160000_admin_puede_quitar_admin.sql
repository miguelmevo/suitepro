-- Cualquier administrador (o anciano con acceso a Usuarios) puede dar y quitar el rol de
-- Administrador, también el propio. La congregación nunca queda sin administrador.

CREATE OR REPLACE FUNCTION public.atribuciones_admin(_congregacion_id uuid, _target_user_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT jsonb_build_object(
    'puede_dar', public.is_super_admin(auth.uid())
      OR public.es_anciano_con_acceso(auth.uid(), _congregacion_id)
      OR EXISTS (SELECT 1 FROM public.usuarios_congregacion
                 WHERE user_id = auth.uid() AND congregacion_id = _congregacion_id
                   AND activo = true AND rol = 'admin'::app_role),
    'puede_quitar', public.is_super_admin(auth.uid())
      OR public.es_anciano_con_acceso(auth.uid(), _congregacion_id)
      OR EXISTS (SELECT 1 FROM public.usuarios_congregacion
                 WHERE user_id = auth.uid() AND congregacion_id = _congregacion_id
                   AND activo = true AND rol = 'admin'::app_role),
    'hay_otro_admin', public.hay_otro_admin(_congregacion_id, _target_user_id)
  );
$$;

CREATE OR REPLACE FUNCTION public.proteger_rol_admin()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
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
       AND NOT public.has_role(OLD.user_id, 'super_admin'::app_role)
       AND EXISTS (SELECT 1 FROM public.congregaciones WHERE id = OLD.congregacion_id)
       AND NOT public.hay_otro_admin(OLD.congregacion_id, OLD.user_id) THEN
      RAISE EXCEPTION 'Primero asigna el rol de Administrador a otro usuario para poder quitar este';
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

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
     AND jsonb_array_length(COALESCE(_rows, '[]'::jsonb)) = 0
     AND NOT (
       EXISTS (SELECT 1 FROM public.usuarios_congregacion
               WHERE user_id = auth.uid() AND congregacion_id = _congregacion_id
                 AND activo = true AND rol = 'admin'::app_role)
       AND public.hay_otro_admin(_congregacion_id, auth.uid())
     ) THEN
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
