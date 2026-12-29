-- Las congregaciones creadas desde el registro quedan en espera hasta que el
-- super admin las apruebe.
ALTER TABLE public.congregaciones
  ADD COLUMN IF NOT EXISTS solicitud_pendiente boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.aprobar_congregacion(_congregacion_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _uid uuid;
BEGIN
  IF NOT public.is_super_admin(auth.uid()) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  UPDATE public.congregaciones SET activo = true, solicitud_pendiente = false
   WHERE id = _congregacion_id AND solicitud_pendiente;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'solicitud_no_encontrada';
  END IF;

  UPDATE public.usuarios_congregacion SET activo = true, pendiente = false
   WHERE congregacion_id = _congregacion_id AND pendiente AND rol = 'admin'::app_role
  RETURNING user_id INTO _uid;

  IF _uid IS NOT NULL THEN
    UPDATE public.profiles SET aprobado = true, fecha_aprobacion = now() WHERE id = _uid;
    DELETE FROM public.user_roles WHERE user_id = _uid AND role = 'user'::app_role;
    INSERT INTO public.user_roles (user_id, role)
    SELECT _uid, 'admin'::app_role
     WHERE NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _uid AND role = 'admin'::app_role);
  END IF;

  RETURN _uid;
END $function$;

CREATE OR REPLACE FUNCTION public.rechazar_congregacion(_congregacion_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.is_super_admin(auth.uid()) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.congregaciones WHERE id = _congregacion_id AND solicitud_pendiente) THEN
    RAISE EXCEPTION 'solicitud_no_encontrada';
  END IF;
  -- Con la membresía activa, el borrado en cascada también elimina la cuenta
  -- de quien no pertenece a ninguna otra congregación.
  UPDATE public.usuarios_congregacion SET activo = true, pendiente = false
   WHERE congregacion_id = _congregacion_id;
  PERFORM public.delete_congregation_cascade(_congregacion_id);
END $function$;

REVOKE EXECUTE ON FUNCTION public.aprobar_congregacion(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.rechazar_congregacion(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.aprobar_congregacion(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.rechazar_congregacion(uuid) TO authenticated, service_role;
