-- La cuenta super_admin no es visible para nadie más: ni su perfil (correo) ni
-- sus membresías. Políticas RESTRICTIVAS: se suman con AND a las ya existentes,
-- así que cubren todas las pantallas y consultas sin depender de filtros en la app.
DROP POLICY IF EXISTS profiles_oculta_super_admin ON public.profiles;
CREATE POLICY profiles_oculta_super_admin ON public.profiles
  AS RESTRICTIVE FOR SELECT TO authenticated, anon
  USING (id = auth.uid() OR public.is_super_admin(auth.uid()) OR NOT public.is_super_admin(id));

DROP POLICY IF EXISTS uc_oculta_super_admin ON public.usuarios_congregacion;
CREATE POLICY uc_oculta_super_admin ON public.usuarios_congregacion
  AS RESTRICTIVE FOR SELECT TO authenticated, anon
  USING (user_id = auth.uid() OR public.is_super_admin(auth.uid()) OR NOT public.is_super_admin(user_id));
