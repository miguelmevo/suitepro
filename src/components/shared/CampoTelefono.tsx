import { forwardRef, useState } from "react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
} from "@/components/ui/select";
import { PAISES, PAISES_FAVORITOS, PAISES_OTROS, largoMaximo, separarTelefono, type PaisTelefono } from "@/lib/telefono";

/** 922223344 -> "9 2222 33 44". Solo Chile; los demás se muestran seguidos. */
const formatearChileno = (d: string) =>
  [d.slice(0, 1), d.slice(1, 5), d.slice(5, 7), d.slice(7)].filter(Boolean).join(" ");

interface Props {
  id?: string;
  /** Número completo ("+56922223344") o "" si no hay. */
  value: string;
  onChange: (valor: string) => void;
}

/** Celular con selector de país. Entrega el número con su código. */
export const CampoTelefono = forwardRef<HTMLInputElement, Props>(({ id, value, onChange, ...resto }, ref) => {
  const separado = separarTelefono(value);
  // El país elegido se recuerda aquí porque con el número vacío el valor no lo dice.
  const [elegido, setElegido] = useState<string | null>(null);

  const codigoDe = (iso: string) => PAISES.find((p) => p.iso === iso)?.codigo ?? "";
  const iso =
    elegido && (!value || codigoDe(elegido) === codigoDe(separado.iso)) ? elegido : separado.iso;
  const actual = PAISES.find((p) => p.iso === iso);
  const codigo = actual?.codigo ?? "";

  const emitir = (cod: string, numero: string) => onChange(numero ? `+${cod}${numero}` : "");

  const escribir = (texto: string) => {
    // Número pegado con su código ("+34 612…"): se reconoce el país.
    if (texto.trim().startsWith("+") && texto.replace(/\D/g, "").length > 7) {
      const pegado = separarTelefono(texto);
      const cod = codigoDe(pegado.iso);
      if (cod) {
        setElegido(pegado.iso);
        emitir(cod, pegado.numero.slice(0, largoMaximo(cod)));
        return;
      }
    }
    let digitos = texto.replace(/\D/g, "");
    if (!codigo) return onChange(digitos ? `+${digitos.slice(0, 15)}` : "");
    const max = largoMaximo(codigo);
    if (max === 9 && digitos.length > 9 && digitos.startsWith(codigo)) digitos = digitos.slice(codigo.length);
    emitir(codigo, digitos.slice(0, max));
  };

  const opcion = (p: PaisTelefono) => (
    <SelectItem key={p.iso} value={p.iso} textValue={p.nombre}>
      {p.bandera} {p.nombre} (+{p.codigo})
    </SelectItem>
  );

  return (
    <div className="flex items-center gap-2">
      <Select
        value={iso}
        onValueChange={(nuevo) => {
          setElegido(nuevo);
          const cod = codigoDe(nuevo);
          emitir(cod, separado.numero.slice(0, largoMaximo(cod)));
        }}
      >
        <SelectTrigger className="w-[6.75rem] shrink-0 px-2" aria-label="Código de país">
          <span className="truncate">{actual ? `${actual.bandera} +${actual.codigo}` : "+"}</span>
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>{PAISES_FAVORITOS.map(opcion)}</SelectGroup>
          <SelectSeparator />
          <SelectGroup>{PAISES_OTROS.map(opcion)}</SelectGroup>
        </SelectContent>
      </Select>
      <Input
        {...resto}
        ref={ref}
        id={id}
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        placeholder={iso === "CL" ? "9 2222 33 44" : "Número"}
        value={iso === "CL" ? formatearChileno(separado.numero) : separado.numero}
        onChange={(e) => escribir(e.target.value)}
      />
    </div>
  );
});
CampoTelefono.displayName = "CampoTelefono";
