-- El super admin ve los perfiles y sus asignaciones de todas las congregaciones,
-- aunque no sea miembro de ellas.
ALTER POLICY perfiles_permisos_select ON public.perfiles_permisos
  USING (
    public.is_super_admin(auth.uid())
    OR es_sistema = true
    OR (congregacion_id IS NOT NULL AND congregacion_id IN (
      SELECT congregacion_id FROM public.usuarios_congregacion WHERE user_id = auth.uid()))
  );

ALTER POLICY upa_select ON public.usuario_perfiles_asignados
  USING (
    public.is_super_admin(auth.uid())
    OR congregacion_id IN (
      SELECT congregacion_id FROM public.usuarios_congregacion WHERE user_id = auth.uid())
  );
