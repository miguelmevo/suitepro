-- Registro de descargas de datos personales (Excel de "Detalle Usuarios").
-- Guarda quién descargó, cuándo y qué columnas, para poder demostrar buen uso (Ley 21.719).
CREATE TABLE IF NOT EXISTS public.exportaciones_datos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  congregacion_id uuid NOT NULL REFERENCES public.congregaciones(id) ON DELETE CASCADE,
  tipo text NOT NULL,
  columnas text[] NOT NULL DEFAULT '{}',
  filas integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.exportaciones_datos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins registran sus descargas"
  ON public.exportaciones_datos FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_congregation_admin(congregacion_id));

CREATE POLICY "Admins ven las descargas de su congregación"
  ON public.exportaciones_datos FOR SELECT TO authenticated
  USING (public.is_congregation_admin(congregacion_id));

CREATE INDEX IF NOT EXISTS idx_exportaciones_datos_congregacion
  ON public.exportaciones_datos (congregacion_id, created_at DESC);
