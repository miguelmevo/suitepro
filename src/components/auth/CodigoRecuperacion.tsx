import { useEffect, useRef, useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";

const LARGO = 6;

interface Props {
  email: string;
  onReenviar: () => Promise<void>;
  onVolver: () => void;
  /** Código que ya viene en el enlace del correo. */
  codigoInicial?: string;
  /** Validarlo sin esperar a que se toque Continuar (al abrir la app desde el correo). */
  autoValidar?: boolean;
}

/**
 * Recuperación de contraseña sin salir de la app instalada: se escribe el código
 * recibido por correo. Al validarlo, Auth muestra el formulario de contraseña nueva.
 */
export function CodigoRecuperacion({ email, onReenviar, onVolver, codigoInicial = "", autoValidar }: Props) {
  const [codigo, setCodigo] = useState(codigoInicial);
  const [error, setError] = useState("");
  const [enfocado, setEnfocado] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  const validar = async (e?: FormEvent) => {
    e?.preventDefault();
    setError("");
    setOcupado(true);
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: codigo,
      type: "recovery",
    });
    if (error) {
      setError("El código no es correcto o ya venció. Revisa el correo más reciente o pide uno nuevo.");
      setOcupado(false);
    }
  };

  // Una sola vez: el código sirve para un único intento.
  const yaValidado = useRef(false);
  useEffect(() => {
    if (!autoValidar || codigoInicial.length < LARGO || yaValidado.current) return;
    yaValidado.current = true;
    void validar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reenviar = async () => {
    setError("");
    setCodigo("");
    setOcupado(true);
    await onReenviar();
    setOcupado(false);
    toast.success("Te enviamos un código nuevo");
  };

  return (
    <form onSubmit={validar} className="space-y-4">
      <p className="text-center text-sm text-muted-foreground">
        Si <span className="font-medium text-foreground">{email}</span> está registrado, te llegará un correo con un
        código. Escríbelo aquí.
      </p>
      {/* Seis casillas en dos grupos; el campo real va encima, invisible, y no lleva espacios. */}
      <div className="relative">
        <div aria-hidden className="flex justify-center gap-2">
          {Array.from({ length: LARGO }, (_, i) => (
            <span
              key={i}
              className={cn(
                "flex h-14 w-11 items-center justify-center rounded-xl border border-input bg-background text-2xl font-semibold",
                i === LARGO / 2 && "ml-4",
                enfocado && i === Math.min(codigo.length, LARGO - 1) && "border-primary ring-2 ring-primary/30",
              )}
            >
              {codigo[i]}
            </span>
          ))}
        </div>
        <input
          value={codigo}
          onChange={(e) => setCodigo(e.target.value.replace(/\D/g, "").slice(0, LARGO))}
          onFocus={() => setEnfocado(true)}
          onBlur={() => setEnfocado(false)}
          inputMode="numeric"
          autoComplete="one-time-code"
          aria-label="Código recibido por correo"
          className="absolute inset-0 h-full w-full text-base opacity-0"
        />
      </div>
      {error && <p className="text-center text-sm text-destructive">{error}</p>}
      <Button type="submit" className="w-full" disabled={ocupado || codigo.length < LARGO}>
        {ocupado && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Continuar
      </Button>
      <div className="flex justify-center gap-4">
        <Button type="button" variant="link" className="text-sm" onClick={reenviar} disabled={ocupado}>
          Enviar otro código
        </Button>
        <Button type="button" variant="link" className="text-sm" onClick={onVolver}>
          Volver
        </Button>
      </div>
    </form>
  );
}
