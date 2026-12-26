-- Nadie entra a una congregación sin que un administrador DE ESA congregación lo apruebe.
-- La solicitud queda con activo=false y pendiente=true: como todas las reglas de acceso
-- exigen activo=true, mientras no se apruebe no puede leer ni modificar nada de ella.

ALTER TABLE public.usuarios_congregacion ADD COLUMN IF NOT EXISTS pendiente boolean NOT NULL DEFAULT false;

-- Cuentas que hoy esperan aprobación: pasan a solicitud pendiente.
UPDATE public.usuarios_congregacion uc SET pendiente = true, activo = false
  FROM public.profiles p
 WHERE p.id = uc.user_id AND p.aprobado IS NOT TRUE AND uc.activo AND uc.rol = 'user';

CREATE OR REPLACE FUNCTION public.exigir_aprobacion_membresia()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE autorizado boolean;
BEGIN
  -- Sin usuario (funciones del servidor) se respeta lo que envían.
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;

  autorizado := public.is_super_admin(auth.uid())
    OR public.is_congregation_admin(NEW.congregacion_id)
    OR public.es_anciano_con_acceso(auth.uid(), NEW.congregacion_id);

  IF TG_OP = 'INSERT' THEN
    -- Excepción: quien crea una congregación nueva queda como su administrador.
    IF NOT autorizado AND NOT (NEW.rol = 'admin' AND NOT EXISTS (
         SELECT 1 FROM public.usuarios_congregacion WHERE congregacion_id = NEW.congregacion_id)) THEN
      NEW.rol := 'user';
      NEW.activo := false;
      NEW.pendiente := true;
    END IF;
  ELSIF OLD.pendiente AND (NEW.activo OR NOT NEW.pendiente) THEN
    IF NOT autorizado THEN RAISE EXCEPTION 'solo_un_administrador_puede_aprobar'; END IF;
    NEW.pendiente := NOT NEW.activo;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS aprobacion_membresia ON public.usuarios_congregacion;
CREATE TRIGGER aprobacion_membresia BEFORE INSERT OR UPDATE ON public.usuarios_congregacion
  FOR EACH ROW EXECUTE FUNCTION public.exigir_aprobacion_membresia();

-- La app no la usa y permitía inscribirse activo en cualquier congregación.
DROP POLICY IF EXISTS "Usuario puede auto-registrarse en congregación" ON public.usuarios_congregacion;

-- Nadie puede marcarse a sí mismo como aprobado (salvo quien ya administra una congregación).
CREATE OR REPLACE FUNCTION public.proteger_aprobacion_propia()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NEW.id <> auth.uid() OR NEW.aprobado IS NOT TRUE THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.aprobado IS TRUE THEN RETURN NEW; END IF;
  IF public.is_super_admin(auth.uid()) OR EXISTS (
       SELECT 1 FROM public.usuarios_congregacion
        WHERE user_id = auth.uid() AND rol = 'admin' AND activo) THEN
    RETURN NEW;
  END IF;
  NEW.aprobado := false;
  NEW.fecha_aprobacion := NULL;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS proteger_aprobacion_propia ON public.profiles;
CREATE TRIGGER proteger_aprobacion_propia BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.proteger_aprobacion_propia();

-- Reactivar e inactivar: solo sobre la propia congregación.
CREATE OR REPLACE FUNCTION public.activar_usuario(p_user_id uuid, p_congregacion_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT (public.is_super_admin(auth.uid())
          OR public.is_congregation_admin(p_congregacion_id)
          OR public.es_anciano_con_acceso(auth.uid(), p_congregacion_id)) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;
  UPDATE public.usuarios_congregacion SET activo = true
   WHERE user_id = p_user_id AND congregacion_id = p_congregacion_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_member'; END IF;
  UPDATE auth.users SET banned_until = NULL WHERE id = p_user_id;
END $$;

CREATE OR REPLACE FUNCTION public.inactivar_usuario(p_user_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT (public.is_super_admin(auth.uid()) OR EXISTS (
       SELECT 1 FROM public.usuarios_congregacion yo
         JOIN public.usuarios_congregacion el ON el.congregacion_id = yo.congregacion_id
        WHERE yo.user_id = auth.uid() AND yo.rol IN ('admin','super_admin') AND yo.activo
          AND el.user_id = p_user_id AND el.activo)) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;
  UPDATE public.usuarios_congregacion SET activo = false WHERE user_id = p_user_id;
  UPDATE auth.users SET banned_until = '2099-12-31T23:59:59Z' WHERE id = p_user_id;
END $$;

-- Las membresías no activas tampoco dan acceso a perfiles de permisos.
ALTER POLICY perfiles_permisos_select ON public.perfiles_permisos USING (
  is_super_admin(auth.uid()) OR es_sistema = true OR (congregacion_id IS NOT NULL AND congregacion_id IN (
    SELECT congregacion_id FROM usuarios_congregacion WHERE user_id = auth.uid() AND activo)));
ALTER POLICY upa_select ON public.usuario_perfiles_asignados USING (
  is_super_admin(auth.uid()) OR congregacion_id IN (
    SELECT congregacion_id FROM usuarios_congregacion WHERE user_id = auth.uid() AND activo));

-- El administrador debe poder ver y aprobar a quienes solicitan entrar.
DO $$
DECLARE p record;
BEGIN
  FOR p IN SELECT policyname, qual FROM pg_policies WHERE schemaname='public' AND tablename='profiles'
    AND policyname IN ('Congregation admins can view member profiles','Congregation admins can update member profiles')
    AND qual NOT LIKE '%uc_member.pendiente%'
  LOOP
    EXECUTE format('ALTER POLICY %I ON public.profiles USING (%s)', p.policyname,
      replace(p.qual, '(uc_member.activo = true)', '((uc_member.activo = true) OR uc_member.pendiente)'));
  END LOOP;
END $$;
