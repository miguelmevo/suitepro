import { horarioEnFecha, type ConfigDiasReunion } from "@/lib/horario-reunion";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useCongregacion } from "@/contexts/CongregacionContext";
import { format, eachDayOfInterval, startOfMonth, endOfMonth } from "date-fns";

export type TipoAsignacionServicio =
  | "audio"
  | "video"
  | "zoom"
  | "plataforma"
  | "pasillo_1"
  | "pasillo_2"
  | "acomodador_auditorio"
  | "acomodador_entrada_1"
  | "acomodador_entrada_2"
  | "aseo_1"
  | "aseo_2"
  | "aseo_3"
  | "aseo_4"
  | "aseo_5"
  | "hospitalidad"
  | "hospitalidad_2"
  | "hospitalidad_3"
  | "hospitalidad_4"
  | "hospitalidad_5";

export const TIPOS_ASIGNACION_SERVICIO: { value: TipoAsignacionServicio; label: string; tipoCampo: "individual" | "grupo"; soloFinSemana?: boolean; respParticipante?: string; soloAncianos?: boolean }[] = [
  { value: "audio", label: "Audio", tipoCampo: "individual", respParticipante: "audio" },
  { value: "video", label: "Video", tipoCampo: "individual", respParticipante: "video" },
  { value: "zoom", label: "Zoom", tipoCampo: "individual", respParticipante: "zoom" },
  { value: "plataforma", label: "Plataforma", tipoCampo: "individual", respParticipante: "plataforma" },
  { value: "pasillo_1", label: "Mic. Pasillo #1", tipoCampo: "individual", respParticipante: "microfono_pasillo_1" },
  { value: "pasillo_2", label: "Mic. Pasillo #2", tipoCampo: "individual", respParticipante: "microfono_pasillo_2" },
  { value: "acomodador_auditorio", label: "Auditorio", tipoCampo: "individual", respParticipante: "acomodador_auditorio", soloAncianos: true },
  { value: "acomodador_entrada_1", label: "Entrada #1", tipoCampo: "individual", respParticipante: "acomodador_entrada_1" },
  { value: "acomodador_entrada_2", label: "Entrada #2", tipoCampo: "individual", respParticipante: "acomodador_entrada_2" },
  { value: "aseo_1", label: "Aseo #1", tipoCampo: "grupo" },
  { value: "aseo_2", label: "Aseo #2", tipoCampo: "grupo" },
  { value: "aseo_3", label: "Aseo #3", tipoCampo: "grupo" },
  { value: "aseo_4", label: "Aseo #4", tipoCampo: "grupo" },
  { value: "aseo_5", label: "Aseo #5", tipoCampo: "grupo" },
  { value: "hospitalidad", label: "Hospitalidad", tipoCampo: "grupo", soloFinSemana: true },
  { value: "hospitalidad_2", label: "Hospitalidad #2", tipoCampo: "grupo", soloFinSemana: true },
  { value: "hospitalidad_3", label: "Hospitalidad #3", tipoCampo: "grupo", soloFinSemana: true },
  { value: "hospitalidad_4", label: "Hospitalidad #4", tipoCampo: "grupo", soloFinSemana: true },
  { value: "hospitalidad_5", label: "Hospitalidad #5", tipoCampo: "grupo", soloFinSemana: true },
];

/** Puestos de Aseo y de Hospitalidad (hasta 5 grupos cada uno; "hospitalidad" es el primero). */
export const ASEO_TIPOS: TipoAsignacionServicio[] = ["aseo_1", "aseo_2", "aseo_3", "aseo_4", "aseo_5"];
export const HOSPITALIDAD_TIPOS: TipoAsignacionServicio[] = ["hospitalidad", "hospitalidad_2", "hospitalidad_3", "hospitalidad_4", "hospitalidad_5"];
export const esTipoHospitalidad = (t: string) => t === "hospitalidad" || t.startsWith("hospitalidad_");

export interface AsignacionServicio {
  id: string;
  congregacion_id: string;
  fecha: string;
  dia_reunion: "entre_semana" | "fin_semana";
  tipo_asignacion: TipoAsignacionServicio;
  participante_id: string | null;
  grupo_predicacion_id: string | null;
  notas: string | null;
}

/** Valor centinela usado en los Select de aseo/hospitalidad para activar el modo texto libre. */
export const TEXTO_LIBRE_VALUE = "__texto_libre__";

/** Una asignación de aseo/hospitalidad está en modo texto libre cuando `notas` no es null. */
export function esTextoLibre(a?: Pick<AsignacionServicio, "notas"> | null): boolean {
  return a != null && a.notas != null;
}

const DIAS_MAP: Record<string, number> = {
  domingo: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6,
};

export function getMeetingDatesForMonth(
  year: number,
  monthIndex: number,
  diasReunion: ConfigDiasReunion | undefined
): { fecha: string; dia_reunion: "entre_semana" | "fin_semana" }[] {
  const start = startOfMonth(new Date(year, monthIndex, 1));
  const end = endOfMonth(start);
  return eachDayOfInterval({ start, end }).flatMap((d): { fecha: string; dia_reunion: "entre_semana" | "fin_semana" }[] => {
    const fecha = format(d, "yyyy-MM-dd");
    const horario = horarioEnFecha(diasReunion, fecha);
    if (d.getDay() === (DIAS_MAP[horario?.dia_fin_semana ?? ""] ?? 0)) return [{ fecha, dia_reunion: "fin_semana" as const }];
    if (d.getDay() === (DIAS_MAP[horario?.dia_entre_semana ?? ""] ?? 2)) return [{ fecha, dia_reunion: "entre_semana" as const }];
    return [];
  });
}

export function useAsignacionesServicio(year?: number, monthIndex?: number) {
  const queryClient = useQueryClient();
  const { congregacionActual } = useCongregacion();
  const congregacionId = congregacionActual?.id || null;

  const fechaInicio = year !== undefined && monthIndex !== undefined ? format(startOfMonth(new Date(year, monthIndex, 1)), "yyyy-MM-dd") : null;
  const fechaFin = year !== undefined && monthIndex !== undefined ? format(endOfMonth(new Date(year, monthIndex, 1)), "yyyy-MM-dd") : null;

  const { data: asignaciones = [], isLoading } = useQuery({
    queryKey: ["asignaciones-servicio", congregacionId, fechaInicio, fechaFin],
    queryFn: async () => {
      if (!congregacionId || !fechaInicio || !fechaFin) return [];
      const { data, error } = await supabase
        .from("programa_asignaciones_servicio")
        .select("*")
        .eq("congregacion_id", congregacionId)
        .eq("activo", true)
        .gte("fecha", fechaInicio)
        .lte("fecha", fechaFin);
      if (error) throw error;
      return (data ?? []) as AsignacionServicio[];
    },
    enabled: !!congregacionId && !!fechaInicio,
  });

  const upsert = useMutation({
    mutationFn: async (input: {
      fecha: string;
      dia_reunion: "entre_semana" | "fin_semana";
      tipo_asignacion: TipoAsignacionServicio;
      participante_id?: string | null;
      grupo_predicacion_id?: string | null;
      notas?: string | null;
    }) => {
      if (!congregacionId) throw new Error("Sin congregación");
      const { data, error } = await supabase
        .from("programa_asignaciones_servicio")
        .upsert(
          {
            congregacion_id: congregacionId,
            fecha: input.fecha,
            dia_reunion: input.dia_reunion,
            tipo_asignacion: input.tipo_asignacion,
            participante_id: input.participante_id ?? null,
            grupo_predicacion_id: input.grupo_predicacion_id ?? null,
            notas: input.notas ?? null,
          },
          { onConflict: "congregacion_id,fecha,tipo_asignacion" }
        )
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["asignaciones-servicio"] });
    },
    onError: (e: any) => toast.error(e.message || "Error al guardar"),
  });

  // Upsert masivo: una sola llamada para N filas. Mucho más rápido que N mutateAsync.
  const bulkUpsert = useMutation({
    mutationFn: async (
      rows: {
        fecha: string;
        dia_reunion: "entre_semana" | "fin_semana";
        tipo_asignacion: TipoAsignacionServicio;
        participante_id?: string | null;
        grupo_predicacion_id?: string | null;
      }[]
    ) => {
      if (!congregacionId) throw new Error("Sin congregación");
      if (rows.length === 0) return [];
      const payload = rows.map((r) => ({
        congregacion_id: congregacionId,
        fecha: r.fecha,
        dia_reunion: r.dia_reunion,
        tipo_asignacion: r.tipo_asignacion,
        participante_id: r.participante_id ?? null,
        grupo_predicacion_id: r.grupo_predicacion_id ?? null,
        // La auto-generación escribe grupos y limpia cualquier texto libre previo
        notas: null,
      }));
      const { data, error } = await supabase
        .from("programa_asignaciones_servicio")
        .upsert(payload, { onConflict: "congregacion_id,fecha,tipo_asignacion" })
        .select();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["asignaciones-servicio"] });
    },
    onError: (e: any) => toast.error(e.message || "Error al guardar masivo"),
  });

  const eliminar = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("programa_asignaciones_servicio").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["asignaciones-servicio"] }),
  });

  // Elimina asignaciones de una fecha para tipos específicos (usado al activar texto libre en aseo:
  // se borran las áreas de aseo 2..N de esa fecha).
  const eliminarTiposEnFecha = useMutation({
    mutationFn: async (input: { fecha: string; tipos: TipoAsignacionServicio[] }) => {
      if (!congregacionId || input.tipos.length === 0) return;
      const { error } = await supabase
        .from("programa_asignaciones_servicio")
        .delete()
        .eq("congregacion_id", congregacionId)
        .eq("fecha", input.fecha)
        .in("tipo_asignacion", input.tipos);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["asignaciones-servicio"] }),
    onError: (e: any) => toast.error(e.message || "Error al limpiar áreas de aseo"),
  });

  const limpiarMes = useMutation({
    mutationFn: async () => {
      if (!congregacionId || !fechaInicio || !fechaFin) throw new Error("Sin rango");
      const { error } = await supabase
        .from("programa_asignaciones_servicio")
        .delete()
        .eq("congregacion_id", congregacionId)
        .gte("fecha", fechaInicio)
        .lte("fecha", fechaFin);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["asignaciones-servicio"] }),
    onError: (e: any) => toast.error(e.message || "Error al limpiar"),
  });

  return { asignaciones, isLoading, upsert, bulkUpsert, eliminar, eliminarTiposEnFecha, limpiarMes };
}
