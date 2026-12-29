import { useEffect, useRef, useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";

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
    if (!autoValidar || codigoInicial.length < 6 || yaValidado.current) return;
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
      <Input
        value={codigo}
        onChange={(e) => setCodigo(e.target.value.replace(/\D/g, "").slice(0, 10))}
        inputMode="numeric"
        autoComplete="one-time-code"
        aria-label="Código recibido por correo"
        placeholder="Código"
        className="h-14 text-center text-2xl tracking-[0.3em]"
      />
      {error && <p className="text-center text-sm text-destructive">{error}</p>}
      <Button type="submit" className="w-full" disabled={ocupado || codigo.length < 6}>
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
