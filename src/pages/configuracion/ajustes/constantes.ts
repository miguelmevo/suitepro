import { format } from "date-fns";
import type { ProgramaAplicable } from "@/hooks/useDiasEspeciales";

export const BLOQUEO_OPTIONS = [
  { value: "completo", label: "Día completo" },
  { value: "manana", label: "Solo mañana" },
  { value: "tarde", label: "Solo tarde" },
];

export const hoyISO = () => format(new Date(), "yyyy-MM-dd");

export const GRUPOS_OPTIONS = Array.from({ length: 20 }, (_, i) => ({
  value: String(i + 1),
  label: `${i + 1} grupo${i + 1 > 1 ? "s" : ""}`,
}));

export const PROGRAMAS_OPTIONS: { value: ProgramaAplicable; label: string }[] = [
  { value: "reunion_publica", label: "Reunión Pública" },
  { value: "predicacion", label: "Predicación" },
  { value: "vida_ministerio", label: "Vida y Ministerio" },
  { value: "asignaciones_servicio", label: "Asignaciones de Servicio" },
];
