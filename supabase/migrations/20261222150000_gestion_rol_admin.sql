-- Quién puede dar o quitar el rol de Administrador:
--   dar:    administradores, ancianos (según su ficha) con acceso a Usuarios, super admin.
--   quitar: solo ancianos con acceso a Usuarios y super admin. Nadie el propio.
-- Una congregación nunca puede quedar sin administrador.

CREATE OR REPLACE FUNCTION public.es_anciano_con_acceso(_user_id uuid, _congregacion_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.participantes
    WHERE user_id = _user_id AND congregacion_id = _congregacion_id
      AND activo = true AND 'anciano' = ANY (responsabilidad::text[])
  ) AND public.has_permission(_user_id, _congregacion_id, 'configuracion_usuarios', 'editar');
$$;

CREATE OR REPLACE FUNCTION public.hay_otro_admin(_congregacion_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.usuarios_congregacion
    WHERE congregacion_id = _congregacion_id AND user_id <> _user_id
      AND activo = true AND rol = 'admin'::app_role
      AND NOT public.has_role(user_id, 'super_admin'::app_role)
  );
$$;

-- Para la pantalla de roles.
CREATE OR REPLACE FUNCTION public.atribuciones_admin(_congregacion_id uuid, _target_user_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT jsonb_build_object(
    'puede_dar', public.is_super_admin(auth.uid())
      OR public.es_anciano_con_acceso(auth.uid(), _congregacion_id)
      OR EXISTS (SELECT 1 FROM public.usuarios_congregacion
                 WHERE user_id = auth.uid() AND congregacion_id = _congregacion_id
                   AND activo = true AND rol = 'admin'::app_role),
    'puede_quitar', public.is_super_admin(auth.uid())
      OR (auth.uid() <> _target_user_id AND public.es_anciano_con_acceso(auth.uid(), _congregacion_id)),
    'hay_otro_admin', public.hay_otro_admin(_congregacion_id, _target_user_id)
  );
$$;
REVOKE ALL ON FUNCTION public.es_anciano_con_acceso(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.hay_otro_admin(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.atribuciones_admin(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.es_anciano_con_acceso(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.hay_otro_admin(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.atribuciones_admin(uuid, uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.proteger_rol_admin()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  _actor uuid := auth.uid();  -- NULL en funciones del servidor, que hacen su propia validación
  _libre boolean := _actor IS NULL OR public.is_super_admin(auth.uid());
  _quita boolean := false;
  _da boolean := false;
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

  IF _da AND NOT _libre
     AND NOT public.es_anciano_con_acceso(_actor, NEW.congregacion_id)
     AND NOT EXISTS (SELECT 1 FROM public.usuarios_congregacion
                     WHERE user_id = _actor AND congregacion_id = NEW.congregacion_id
                       AND activo = true AND rol = 'admin'::app_role) THEN
    RAISE EXCEPTION 'No tienes permiso para asignar el rol de Administrador';
  END IF;

  IF _quita THEN
    IF NOT _libre AND OLD.user_id = _actor THEN
      RAISE EXCEPTION 'No puedes quitarte tu propio rol de Administrador';
    END IF;
    IF NOT _libre AND NOT public.es_anciano_con_acceso(_actor, OLD.congregacion_id) THEN
      RAISE EXCEPTION 'Solo un anciano con acceso a Usuarios puede quitar el rol de Administrador';
    END IF;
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
DROP TRIGGER IF EXISTS proteger_rol_admin ON public.usuarios_congregacion;
CREATE TRIGGER proteger_rol_admin BEFORE INSERT OR UPDATE OF rol, activo OR DELETE ON public.usuarios_congregacion
  FOR EACH ROW EXECUTE FUNCTION public.proteger_rol_admin();

-- Un anciano con acceso a Usuarios puede ver y cambiar las membresías aunque no sea administrador.
DROP POLICY IF EXISTS "Anciano puede ver membresías" ON public.usuarios_congregacion;
CREATE POLICY "Anciano puede ver membresías" ON public.usuarios_congregacion
  FOR SELECT TO authenticated USING (public.es_anciano_con_acceso(auth.uid(), congregacion_id));
DROP POLICY IF EXISTS "Anciano puede actualizar membresías" ON public.usuarios_congregacion;
CREATE POLICY "Anciano puede actualizar membresías" ON public.usuarios_congregacion
  FOR UPDATE TO authenticated USING (public.es_anciano_con_acceso(auth.uid(), congregacion_id));

-- Un administrador no puede cambiar sus propios roles.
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

  IF _target_user_id = auth.uid() AND NOT public.is_super_admin(auth.uid())
     AND EXISTS (
       SELECT 1 FROM public.usuarios_congregacion
       WHERE user_id = auth.uid() AND congregacion_id = _congregacion_id
         AND activo = true AND rol = 'admin'::app_role
     ) THEN
    RAISE EXCEPTION 'No puedes cambiar tus propios roles de Administrador';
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
