-- Cierra accesos que no exigían sesión ni pertenencia.

-- 1. Lista de participantes: solo para la propia congregación.
CREATE OR REPLACE FUNCTION public.get_participantes_seguros(_congregacion_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(id uuid, nombre text, apellido text, telefono text, estado_aprobado boolean, responsabilidad text[], responsabilidad_adicional text, grupo_predicacion_id uuid, restriccion_disponibilidad text, es_capitan_grupo boolean, es_publicador_inactivo boolean, activo boolean, created_at timestamp with time zone, updated_at timestamp with time zone, user_id uuid, genero text, es_casado boolean, tiene_hijos boolean, inscrito_emc boolean, alias text, conyuge_id uuid, cargo_comite text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT
    p.id, p.nombre, p.apellido,
    CASE
      WHEN public.has_permission(auth.uid(), p.congregacion_id, 'configuracion_participantes', 'ver') THEN p.telefono
      ELSE NULL
    END as telefono,
    p.estado_aprobado, p.responsabilidad, p.responsabilidad_adicional, p.grupo_predicacion_id,
    p.restriccion_disponibilidad, p.es_capitan_grupo, p.es_publicador_inactivo,
    p.activo, p.created_at, p.updated_at, p.user_id, p.genero,
    p.es_casado, p.tiene_hijos, p.inscrito_emc, p.alias, p.conyuge_id, p.cargo_comite
  FROM public.participantes p
  WHERE p.congregacion_id = COALESCE(_congregacion_id, get_user_congregacion_id())
    -- Solo miembros activos de la congregación (o el servidor).
    AND (auth.role() = 'service_role'
         OR public.user_has_access_to_congregacion(p.congregacion_id))
$function$;

REVOKE EXECUTE ON FUNCTION public.get_participantes_seguros(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_participantes_seguros(uuid) TO authenticated, service_role;

-- 2. Borrado de huérfanos: la versión que recibe _caller_id es solo del servidor.
REVOKE EXECUTE ON FUNCTION public.delete_orphan_user(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_orphan_user(uuid, uuid) TO service_role;
REVOKE EXECUTE ON FUNCTION public.delete_orphan_user(uuid) FROM PUBLIC, anon;

-- 3. Inactivar usuario: un administrador solo afecta a su congregación.
CREATE OR REPLACE FUNCTION public.inactivar_usuario(p_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF public.is_super_admin(auth.uid()) THEN
    UPDATE public.usuarios_congregacion SET activo = false WHERE user_id = p_user_id;
  ELSE
    IF public.is_super_admin(p_user_id) THEN
      RAISE EXCEPTION 'not_authorized';
    END IF;
    UPDATE public.usuarios_congregacion el SET activo = false
     WHERE el.user_id = p_user_id AND el.activo
       AND EXISTS (SELECT 1 FROM public.usuarios_congregacion yo
                    WHERE yo.user_id = auth.uid() AND yo.congregacion_id = el.congregacion_id
                      AND yo.rol IN ('admin','super_admin') AND yo.activo);
    IF NOT FOUND THEN
      RAISE EXCEPTION 'not_authorized';
    END IF;
  END IF;
  -- La cuenta se bloquea solo si ya no está activa en ninguna congregación.
  IF NOT EXISTS (SELECT 1 FROM public.usuarios_congregacion WHERE user_id = p_user_id AND activo) THEN
    UPDATE auth.users SET banned_until = '2099-12-31T23:59:59Z' WHERE id = p_user_id;
  END IF;
END $function$;

REVOKE EXECUTE ON FUNCTION public.inactivar_usuario(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.inactivar_usuario(uuid) TO authenticated, service_role;

-- 4. Crear congregaciones: solo super admin (el registro usa el servidor).
CREATE OR REPLACE FUNCTION public.can_create_congregation()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ SELECT public.is_super_admin(auth.uid()) $function$;

REVOKE EXECUTE ON FUNCTION public.create_congregation_and_admin(text, text, boolean) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.approve_congregation_creator(uuid) FROM PUBLIC, anon, authenticated;
