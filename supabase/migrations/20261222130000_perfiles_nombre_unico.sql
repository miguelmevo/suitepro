-- Dos perfiles personalizados de una congregación no pueden llamarse igual
-- (sin distinguir mayúsculas, tildes ni espacios).

-- Los repetidos que ya existan se numeran ("Anciano", "Anciano 2"...), sin borrar ninguno.
WITH r AS (
  SELECT id, row_number() OVER (
    PARTITION BY congregacion_id,
      translate(lower(btrim(regexp_replace(nombre, '\s+', ' ', 'g'))), 'áéíóúü', 'aeiouu')
    ORDER BY created_at, id) AS n
  FROM public.perfiles_permisos
  WHERE NOT es_sistema
)
UPDATE public.perfiles_permisos p
SET nombre = btrim(p.nombre) || ' ' || r.n
FROM r
WHERE p.id = r.id AND r.n > 1;

CREATE UNIQUE INDEX IF NOT EXISTS perfiles_permisos_nombre_unico
  ON public.perfiles_permisos (
    congregacion_id,
    (translate(lower(btrim(regexp_replace(nombre, '\s+', ' ', 'g'))), 'áéíóúü', 'aeiouu'))
  )
  WHERE NOT es_sistema;
