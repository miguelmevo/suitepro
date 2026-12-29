-- La lista de PDF de programas queda limitada a la propia congregación.
-- Los PDF siguen siendo públicos por enlace (decisión de Miguel).
-- Se compara como texto: hay archivos antiguos en la carpeta "predicacion/".
CREATE OR REPLACE FUNCTION public.puede_listar_programa_pdf(_name text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_super_admin(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.usuarios_congregacion uc
      WHERE uc.user_id = auth.uid() AND uc.activo
        AND (uc.congregacion_id::text = split_part(_name, '/', 1)
          OR EXISTS (SELECT 1 FROM public.programas_publicados p
                     WHERE p.pdf_path = _name AND p.congregacion_id = uc.congregacion_id))
    );
$$;
REVOKE ALL ON FUNCTION public.puede_listar_programa_pdf(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.puede_listar_programa_pdf(text) TO authenticated, service_role;

DROP POLICY IF EXISTS "Usuarios autenticados pueden ver PDFs de programas" ON storage.objects;
DROP POLICY IF EXISTS "Programas PDF: listar solo la propia congregación" ON storage.objects;
CREATE POLICY "Programas PDF: listar solo la propia congregación" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'programas-pdf' AND public.puede_listar_programa_pdf(name));
