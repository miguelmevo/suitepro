-- Rendiciones de gastos de eventos.
-- Permiso nuevo "rendiciones" (ver/crear/editar/eliminar); interruptor por congregación que solo
-- maneja el super admin; archivos privados; lectura con IA con límite mensual; y borrado
-- automático al año de la fecha del evento.

-- 1) Interruptor por congregación (solo super admin escribe)
CREATE TABLE IF NOT EXISTS public.modulos_congregacion (
  congregacion_id uuid NOT NULL REFERENCES public.congregaciones(id) ON DELETE CASCADE,
  modulo text NOT NULL,
  activado_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (congregacion_id, modulo)
);
ALTER TABLE public.modulos_congregacion ENABLE ROW LEVEL SECURITY;
CREATE POLICY "modulos_select" ON public.modulos_congregacion FOR SELECT TO authenticated
  USING (public.user_has_access_to_congregacion(congregacion_id) OR public.is_super_admin(auth.uid()));
CREATE POLICY "modulos_super_admin" ON public.modulos_congregacion FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid())) WITH CHECK (public.is_super_admin(auth.uid()));

-- Activado inicialmente solo en Villa Real.
INSERT INTO public.modulos_congregacion (congregacion_id, modulo)
SELECT id, 'rendiciones' FROM public.congregaciones WHERE upper(nombre) = 'VILLA REAL'
ON CONFLICT DO NOTHING;

-- 2) Quién puede
CREATE OR REPLACE FUNCTION public.puede_rendiciones(_congregacion_id uuid, _accion text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_super_admin(auth.uid()) OR (
    EXISTS (SELECT 1 FROM public.modulos_congregacion m
             WHERE m.congregacion_id = _congregacion_id AND m.modulo = 'rendiciones')
    AND public.user_has_access_to_congregacion(_congregacion_id)
    AND public.has_permission(auth.uid(), _congregacion_id, 'rendiciones', _accion)
  );
$$;

-- 3) Tablas
CREATE TABLE IF NOT EXISTS public.rendiciones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  congregacion_id uuid NOT NULL REFERENCES public.congregaciones(id) ON DELETE CASCADE,
  motivo text NOT NULL,
  fecha_evento date NOT NULL,
  responsable text,
  observaciones text,
  total_cartola integer,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, congregacion_id)
);

CREATE TABLE IF NOT EXISTS public.rendicion_aportes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rendicion_id uuid NOT NULL,
  congregacion_id uuid NOT NULL,
  grupo text NOT NULL,
  fecha date,
  monto integer NOT NULL CHECK (monto > 0),
  medio text NOT NULL CHECK (medio IN ('transferencia','efectivo','otro')),
  informado_por text,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (rendicion_id, congregacion_id) REFERENCES public.rendiciones(id, congregacion_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.rendicion_gastos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rendicion_id uuid NOT NULL,
  congregacion_id uuid NOT NULL,
  fecha date,
  comercio text NOT NULL,
  concepto text,
  documento text,
  total integer NOT NULL CHECK (total > 0),
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  archivo_path text,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (rendicion_id, congregacion_id) REFERENCES public.rendiciones(id, congregacion_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.rendicion_cartolas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rendicion_id uuid NOT NULL,
  congregacion_id uuid NOT NULL,
  archivo_path text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (rendicion_id, congregacion_id) REFERENCES public.rendiciones(id, congregacion_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_rendiciones_cong ON public.rendiciones (congregacion_id, fecha_evento DESC);
CREATE INDEX IF NOT EXISTS idx_rend_aportes ON public.rendicion_aportes (rendicion_id);
CREATE INDEX IF NOT EXISTS idx_rend_gastos ON public.rendicion_gastos (rendicion_id);
CREATE INDEX IF NOT EXISTS idx_rend_cartolas ON public.rendicion_cartolas (rendicion_id);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['rendiciones','rendicion_aportes','rendicion_gastos','rendicion_cartolas'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (public.puede_rendiciones(congregacion_id, ''ver''))', t||'_select', t);
    IF t = 'rendiciones' THEN
      EXECUTE format('CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (public.puede_rendiciones(congregacion_id, ''crear''))', t||'_insert', t);
      EXECUTE format('CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING (public.puede_rendiciones(congregacion_id, ''eliminar''))', t||'_delete', t);
    ELSE
      -- El contenido (aportes, boletas, cartola) se corrige con el permiso de editar.
      EXECUTE format('CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (public.puede_rendiciones(congregacion_id, ''editar''))', t||'_insert', t);
      EXECUTE format('CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING (public.puede_rendiciones(congregacion_id, ''editar''))', t||'_delete', t);
    END IF;
    EXECUTE format('CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (public.puede_rendiciones(congregacion_id, ''editar'')) WITH CHECK (public.puede_rendiciones(congregacion_id, ''editar''))', t||'_update', t);
  END LOOP;
END $$;

-- 4) Archivos privados: <congregacion_id>/<rendicion_id>/<archivo>
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('rendiciones', 'rendiciones', false, 8388608, ARRAY['image/jpeg','image/png','image/webp','application/pdf'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "rendiciones_files_select" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'rendiciones' AND public.puede_rendiciones(((storage.foldername(name))[1])::uuid, 'ver'));
CREATE POLICY "rendiciones_files_insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'rendiciones' AND public.puede_rendiciones(((storage.foldername(name))[1])::uuid, 'editar'));
CREATE POLICY "rendiciones_files_delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'rendiciones' AND (
    public.puede_rendiciones(((storage.foldername(name))[1])::uuid, 'editar')
    OR public.puede_rendiciones(((storage.foldername(name))[1])::uuid, 'eliminar')));

-- 5) Uso mensual de la lectura con IA (lo escribe solo la función del servidor)
CREATE TABLE IF NOT EXISTS public.rendicion_ia_uso (
  congregacion_id uuid NOT NULL REFERENCES public.congregaciones(id) ON DELETE CASCADE,
  periodo text NOT NULL,
  usos integer NOT NULL DEFAULT 0,
  PRIMARY KEY (congregacion_id, periodo)
);
ALTER TABLE public.rendicion_ia_uso ENABLE ROW LEVEL SECURITY;
CREATE POLICY "rendicion_ia_uso_select" ON public.rendicion_ia_uso FOR SELECT TO authenticated
  USING (public.puede_rendiciones(congregacion_id, 'ver'));

-- Suma un uso solo si queda cupo; devuelve false si ya se agotó.
CREATE OR REPLACE FUNCTION public.reservar_lectura_rendicion(_congregacion_id uuid, _periodo text, _limite integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _ok integer;
BEGIN
  INSERT INTO public.rendicion_ia_uso (congregacion_id, periodo, usos) VALUES (_congregacion_id, _periodo, 1)
  ON CONFLICT (congregacion_id, periodo)
  DO UPDATE SET usos = public.rendicion_ia_uso.usos + 1 WHERE public.rendicion_ia_uso.usos < _limite;
  GET DIAGNOSTICS _ok = ROW_COUNT;
  RETURN _ok > 0;
END $$;
REVOKE ALL ON FUNCTION public.reservar_lectura_rendicion(uuid, text, integer) FROM PUBLIC, anon, authenticated;

-- 6) Permisos
CREATE OR REPLACE FUNCTION public.get_my_permissions(_congregacion_id uuid)
 RETURNS TABLE(modulo text, puede_ver boolean, puede_crear boolean, puede_editar boolean, puede_eliminar boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _uid uuid := auth.uid();
  _modulos text[] := ARRAY[
    'inicio','programas_del_mes','ui_forzar_desktop',
    'predicacion_programa','predicacion_capitanes','predicacion_capitanes_lista','predicacion_capitanes_movil','predicacion_puntos',
    'predicacion_carritos','predicacion_territorios',
    'predicacion_territorios_historial','predicacion_historial',
    'reunion_publica_programa','reunion_publica_historial','reunion_publica_lectores',
    'vym_programa','vym_lectores_ebc','vym_historial',
    'asignaciones_servicio',
    'configuracion_participantes','configuracion_grupos',
    'configuracion_dias_especiales',
    'ajustes_general','ajustes_asignaciones','ajustes_vida_ministerio',
    'ajustes_reunion_publica','ajustes_predicacion','ajustes_carritos',
    'configuracion_usuarios',
    'cierre_vym','cierre_reunion_publica','cierre_asignaciones_servicio','cierre_predicacion',
    'asignaciones_servicio_ajustes',
    'rendiciones'
  ];
  _m text;
BEGIN
  IF _uid IS NULL OR _congregacion_id IS NULL THEN
    RETURN;
  END IF;

  FOREACH _m IN ARRAY _modulos LOOP
    modulo := _m;
    puede_ver := public.has_permission(_uid, _congregacion_id, _m, 'ver');
    puede_crear := public.has_permission(_uid, _congregacion_id, _m, 'crear');
    puede_editar := public.has_permission(_uid, _congregacion_id, _m, 'editar');
    puede_eliminar := public.has_permission(_uid, _congregacion_id, _m, 'eliminar');
    RETURN NEXT;
  END LOOP;
END;
$function$;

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

  -- Rendiciones: sin permiso explícito, solo administradores.
  IF _modulo = 'rendiciones' THEN
    RETURN false;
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

UPDATE public.perfiles_permisos
SET permisos = permisos || jsonb_build_object('rendiciones', '{"ver":true,"crear":true,"editar":true,"eliminar":true}'::jsonb)
WHERE es_sistema = true AND app_role = 'admin';

-- Administradores que ya tienen permisos explícitos por usuario.
INSERT INTO public.permisos_usuario_congregacion
  (user_id, congregacion_id, modulo, puede_ver, puede_crear, puede_editar, puede_eliminar)
SELECT DISTINCT uc.user_id, uc.congregacion_id, 'rendiciones', true, true, true, true
FROM public.usuarios_congregacion uc
WHERE uc.rol = 'admin' AND uc.activo = true
  AND EXISTS (SELECT 1 FROM public.permisos_usuario_congregacion e
               WHERE e.user_id = uc.user_id AND e.congregacion_id = uc.congregacion_id)
  AND NOT EXISTS (SELECT 1 FROM public.permisos_usuario_congregacion x
               WHERE x.user_id = uc.user_id AND x.congregacion_id = uc.congregacion_id AND x.modulo = 'rendiciones');

-- 7) Borrado automático diario (la URL del proyecto se toma de un cron que ya existe)
DO $do$
DECLARE _url text;
BEGIN
  _url := substring(pg_get_functiondef('extensions.trigger_recordatorio_asignaciones_diario()'::regprocedure)
                    from 'https://[a-z0-9]+\.supabase\.co');
  IF _url IS NULL THEN RAISE EXCEPTION 'No se pudo obtener la URL del proyecto'; END IF;
  EXECUTE format($f$
    CREATE OR REPLACE FUNCTION extensions.trigger_purgar_rendiciones()
    RETURNS void LANGUAGE sql AS $body$
      SELECT net.http_post(
        url := %L,
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', public.cron_secret_notificaciones()),
        body := '{}'::jsonb
      );
    $body$
  $f$, _url || '/functions/v1/purgar-rendiciones');
END $do$;

SELECT cron.schedule('purgar-rendiciones', '40 6 * * *', $$SELECT extensions.trigger_purgar_rendiciones();$$);
