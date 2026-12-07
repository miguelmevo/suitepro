-- El celular de la cuenta (profiles) y el de la ficha (participantes) deben ser el mismo.
-- Al vincular manda el de la cuenta (registro); después, un cambio en un lado se copia al otro.
-- Las fichas inactivas no participan.

-- 1) Al vincular (o reactivar), la ficha toma el número de la cuenta si ésta tiene uno.
CREATE OR REPLACE FUNCTION public.telefono_ficha_al_vincular()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  tel_cuenta text;
BEGIN
  IF NEW.user_id IS NULL OR NEW.activo IS NOT TRUE THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' THEN
    IF OLD.user_id IS NOT DISTINCT FROM NEW.user_id AND OLD.activo IS TRUE THEN RETURN NEW; END IF;
  END IF;
  SELECT NULLIF(btrim(telefono), '') INTO tel_cuenta FROM public.profiles WHERE id = NEW.user_id;
  IF tel_cuenta IS NOT NULL THEN NEW.telefono := tel_cuenta; END IF;
  RETURN NEW;
END $$;

-- 2) Ficha -> cuenta. Va DESPUÉS de guardar para que el reflejo de vuelta no toque la misma fila.
CREATE OR REPLACE FUNCTION public.telefono_ficha_a_cuenta()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  vincula boolean := true;
BEGIN
  IF NEW.user_id IS NULL OR NEW.activo IS NOT TRUE THEN RETURN NULL; END IF;
  IF TG_OP = 'UPDATE' THEN
    vincula := OLD.user_id IS DISTINCT FROM NEW.user_id OR OLD.activo IS NOT TRUE;
    IF NOT vincula AND OLD.telefono IS NOT DISTINCT FROM NEW.telefono THEN RETURN NULL; END IF;
  END IF;
  -- Una ficha sin número recién vinculada no borra nada; borrarlo al editar sí se refleja.
  IF vincula AND NULLIF(btrim(NEW.telefono), '') IS NULL THEN RETURN NULL; END IF;
  UPDATE public.profiles SET telefono = NEW.telefono
   WHERE id = NEW.user_id AND telefono IS DISTINCT FROM NEW.telefono;
  RETURN NULL;
END $$;

-- 3) Cuenta -> fichas vinculadas.
CREATE OR REPLACE FUNCTION public.telefono_cuenta_a_fichas()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.participantes SET telefono = NEW.telefono
   WHERE user_id = NEW.id AND activo IS TRUE AND telefono IS DISTINCT FROM NEW.telefono;
  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS trg_telefono_ficha_al_vincular ON public.participantes;
CREATE TRIGGER trg_telefono_ficha_al_vincular
BEFORE INSERT OR UPDATE OF user_id, activo ON public.participantes
FOR EACH ROW EXECUTE FUNCTION public.telefono_ficha_al_vincular();

DROP TRIGGER IF EXISTS trg_telefono_ficha_a_cuenta ON public.participantes;
CREATE TRIGGER trg_telefono_ficha_a_cuenta
AFTER INSERT OR UPDATE OF user_id, activo, telefono ON public.participantes
FOR EACH ROW EXECUTE FUNCTION public.telefono_ficha_a_cuenta();

DROP TRIGGER IF EXISTS trg_telefono_cuenta_a_fichas ON public.profiles;
CREATE TRIGGER trg_telefono_cuenta_a_fichas
AFTER UPDATE OF telefono ON public.profiles
FOR EACH ROW WHEN (OLD.telefono IS DISTINCT FROM NEW.telefono)
EXECUTE FUNCTION public.telefono_cuenta_a_fichas();

-- 4) Igualar lo que ya existe: primero manda la cuenta; si está vacía, se llena desde la ficha.
UPDATE public.participantes pa SET telefono = pr.telefono
  FROM public.profiles pr
 WHERE pr.id = pa.user_id AND pa.activo IS TRUE
   AND NULLIF(btrim(pr.telefono), '') IS NOT NULL
   AND pa.telefono IS DISTINCT FROM pr.telefono;

UPDATE public.profiles pr SET telefono = f.telefono
  FROM (
    SELECT DISTINCT ON (user_id) user_id, telefono
      FROM public.participantes
     WHERE user_id IS NOT NULL AND activo IS TRUE AND NULLIF(btrim(telefono), '') IS NOT NULL
     ORDER BY user_id, id
  ) f
 WHERE pr.id = f.user_id AND NULLIF(btrim(pr.telefono), '') IS NULL;
