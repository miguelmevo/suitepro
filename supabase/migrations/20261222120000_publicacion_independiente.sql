-- "Publicar/despublicar" pasa a ser independiente de ver/crear/editar/eliminar:
-- solo publica quien tiene ese permiso (los administradores sin permisos propios
-- lo tienen por su rol, y el super admin siempre).

-- 1) Antes de cambiar la regla: quienes tienen permisos propios y hoy publican
--    porque pueden crear/editar el programa reciben el permiso marcado, para que
--    nadie pierda el botón. Desde ahí se quita o se pone a mano.
WITH prog(pub, modulo) AS (
  VALUES ('publicacion_predicacion', 'predicacion_programa'),
         ('publicacion_reunion_publica', 'reunion_publica_programa'),
         ('publicacion_vym', 'vym_programa'),
         ('publicacion_asignaciones_servicio', 'asignaciones_servicio')
)
INSERT INTO public.permisos_usuario_congregacion
  (user_id, congregacion_id, modulo, puede_ver, puede_crear, puede_editar, puede_eliminar)
SELECT uc.user_id, uc.congregacion_id, prog.pub, true, false, false, false
FROM public.usuarios_congregacion uc
CROSS JOIN prog
WHERE uc.activo
  AND EXISTS (SELECT 1 FROM public.permisos_usuario_congregacion x
              WHERE x.user_id = uc.user_id AND x.congregacion_id = uc.congregacion_id)
  AND (public.has_permission(uc.user_id, uc.congregacion_id, prog.modulo, 'crear')
    OR public.has_permission(uc.user_id, uc.congregacion_id, prog.modulo, 'editar')
    OR (prog.pub = 'publicacion_predicacion' AND uc.rol::text IN ('admin', 'editor', 'sservicio')))
ON CONFLICT (user_id, congregacion_id, modulo) DO UPDATE SET puede_ver = true;

-- 2) La base de datos exige el permiso de publicación.
CREATE OR REPLACE FUNCTION public.can_publicar_programa(_congregacion_id uuid, _tipo_programa text)
RETURNS boolean
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF public.is_super_admin(auth.uid()) THEN
    RETURN true;
  END IF;

  IF _tipo_programa IN ('predicacion', 'reunion_publica', 'asignaciones_servicio') THEN
    RETURN public.has_permission(auth.uid(), _congregacion_id, 'publicacion_' || _tipo_programa, 'ver');
  END IF;

  IF _tipo_programa = 'vida_ministerio' THEN
    RETURN public.has_permission(auth.uid(), _congregacion_id, 'publicacion_vym', 'ver');
  END IF;

  RETURN public.is_admin_or_editor_in_congregacion(_congregacion_id);
END;
$function$;
