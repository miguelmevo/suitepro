-- Los avisos del capitán pasan a tener su propio interruptor ("predicacion_capitan"), para que
-- el resumen general de salidas pueda venir apagado sin que el capitán se quede sin aviso.
ALTER TABLE public.notificacion_preferencias DROP CONSTRAINT notificacion_preferencias_categoria_check;
ALTER TABLE public.notificacion_preferencias ADD CONSTRAINT notificacion_preferencias_categoria_check
  CHECK (categoria IN (
    'predicacion_recordatorio', 'predicacion_capitan', 'predicacion_punto_encuentro',
    'predicacion_programa', 'vida_ministerio', 'servicio', 'eventos'
  ));

-- Quien ya tenía activado el recordatorio conserva el aviso de capitán.
INSERT INTO public.notificacion_preferencias (user_id, categoria, activo)
SELECT user_id, 'predicacion_capitan', true
FROM public.notificacion_preferencias
WHERE categoria = 'predicacion_recordatorio' AND activo
ON CONFLICT (user_id, categoria) DO NOTHING;
