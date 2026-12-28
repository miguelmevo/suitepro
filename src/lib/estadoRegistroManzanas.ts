import { supabase } from "@/integrations/supabase/client";

/** Situación de un territorio antes de registrar manzanas. */
export interface EstadoRegistroManzanas {
  /** La congregación bloquea el reenvío durante las horas que eligió (Ajustes > Predicación). */
  bloqueo_activo: boolean;
  /** IDs enviadas dentro del tiempo de bloqueo (12 horas si está desactivado). */
  recientes: string[];
  /** Minutos desde el último envío de cada manzana (hasta 48 horas). */
  minutos: Record<string, number>;
}

/** Un solo aviso para las manzanas indicadas; vale el tiempo mayor. */
export function mensajeManzanasInformadas(letras: string[], minutos: (number | undefined)[]): string {
  const lista = letras.length > 1 ? `${letras.slice(0, -1).join(", ")} y ${letras[letras.length - 1]}` : letras[0];
  const inicio = letras.length > 1 ? `Las manzanas ${lista} fueron informadas` : `La manzana ${lista} fue informada`;
  const mayor = Math.max(0, ...minutos.map((m) => m ?? 0));
  if (!mayor) return `${inicio} hace poco`;
  const hhmm = [Math.floor(mayor / 60), mayor % 60].map((n) => String(n).padStart(2, "0")).join(":");
  return `${inicio} hace menos de ${hhmm} horas`;
}

export async function obtenerEstadoRegistroManzanas(territorioId: string): Promise<EstadoRegistroManzanas> {
  const { data, error } = await (supabase.rpc as any)("get_estado_registro_manzanas", {
    _territorio_id: territorioId,
  });
  if (error) throw error;
  return data as EstadoRegistroManzanas;
}
