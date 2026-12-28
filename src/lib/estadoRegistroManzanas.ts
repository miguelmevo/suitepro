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

export function mensajeManzanaEnviada(minutos: number | undefined, sujeto = "Esa manzana"): string {
  if (!minutos) return `${sujeto} ya se envió hace poco`;
  const hhmm = [Math.floor(minutos / 60), minutos % 60].map((n) => String(n).padStart(2, "0")).join(":");
  return `${sujeto} ya se envió hace menos de ${hhmm} horas`;
}

export async function obtenerEstadoRegistroManzanas(territorioId: string): Promise<EstadoRegistroManzanas> {
  const { data, error } = await (supabase.rpc as any)("get_estado_registro_manzanas", {
    _territorio_id: territorioId,
  });
  if (error) throw error;
  return data as EstadoRegistroManzanas;
}
