-- El permiso "Vincular / Inactivar participante" (vincular_usuario) también
-- controla inactivar y reactivar. El administrador lo tiene siempre.
CREATE OR REPLACE FUNCTION public.proteger_estado_participante()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NEW.activo IS NOT DISTINCT FROM OLD.activo THEN RETURN NEW; END IF;
  IF NOT COALESCE(public.has_permission(auth.uid(), NEW.congregacion_id, 'vincular_usuario', 'ver'), false) THEN
    RAISE EXCEPTION 'No tienes permiso para inactivar o reactivar participantes';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_proteger_estado_participante ON public.participantes;
CREATE TRIGGER trg_proteger_estado_participante
  BEFORE UPDATE OF activo ON public.participantes
  FOR EACH ROW EXECUTE FUNCTION public.proteger_estado_participante();

-- Para que el permiso funcione aunque la persona no tenga "editar participantes".
CREATE OR REPLACE FUNCTION public.cambiar_activo_participantes(_ids uuid[], _activo boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR EXISTS (
    SELECT 1 FROM public.participantes p WHERE p.id = ANY(_ids)
      AND NOT COALESCE(public.has_permission(auth.uid(), p.congregacion_id, 'vincular_usuario', 'ver'), false)
  ) THEN
    RAISE EXCEPTION 'No tienes permiso para inactivar o reactivar participantes';
  END IF;
  UPDATE public.participantes SET activo = _activo WHERE id = ANY(_ids);
END;
$$;

REVOKE ALL ON FUNCTION public.proteger_estado_participante(), public.cambiar_activo_participantes(uuid[], boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cambiar_activo_participantes(uuid[], boolean) TO authenticated, service_role;
