import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type CategoriaNotificacion =
  | "predicacion_recordatorio"
  | "predicacion_capitan"
  | "predicacion_programa"
  | "vida_ministerio"
  | "servicio"
  | "eventos";

export const CATEGORIAS_NOTIFICACION: {
  value: CategoriaNotificacion;
  label: string;
  descripcion: string;
  /** En la app viene apagada: cada uno la activa si la quiere. */
  apagadaPorDefecto?: boolean;
}[] = [
  {
    value: "predicacion_recordatorio",
    label: "Predicación: salidas de mañana",
    descripcion: "A las 19:00 del día anterior, las salidas de mañana con hora, lugar, territorio y capitán",
    apagadaPorDefecto: true,
  },
  {
    value: "predicacion_capitan",
    label: "Predicación: cuando eres capitán",
    descripcion: "Aviso el día anterior a las 19:00 y 1 hora antes de tu salida",
  },
  {
    value: "predicacion_programa",
    label: "Predicación: nuevo programa",
    descripcion: "Cuando se publique el programa de predicación del mes",
  },
  {
    value: "vida_ministerio",
    label: "Vida y Ministerio",
    descripcion: "Recordatorio el día de tu parte y cuando se publique el programa",
  },
  {
    value: "servicio",
    label: "Servicio y Reunión Pública",
    descripcion: "Recordatorio el día de tu asignación y cuando se publique el programa",
  },
  {
    value: "eventos",
    label: "Eventos",
    descripcion: "Cuando se agregue un nuevo evento a la congregación",
  },
];

export function useNotificacionPreferencias(userId: string | undefined) {
  const queryClient = useQueryClient();

  const { data: preferencias, isLoading } = useQuery({
    queryKey: ["notificacion-preferencias", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notificacion_preferencias")
        .select("categoria, activo")
        .eq("user_id", userId as string);
      if (error) throw error;
      return data;
    },
    enabled: !!userId,
  });

  // Sin preferencia guardada, la categoría se considera desactivada (la app nativa
  // las crea activadas al registrar el teléfono).
  const activoPara = (categoria: CategoriaNotificacion) =>
    preferencias?.find((p) => p.categoria === categoria)?.activo ?? false;

  const setActivo = useMutation({
    mutationFn: async ({ categoria, activo }: { categoria: CategoriaNotificacion; activo: boolean }) => {
      const { error } = await supabase
        .from("notificacion_preferencias")
        .upsert({ user_id: userId as string, categoria, activo }, { onConflict: "user_id,categoria" });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notificacion-preferencias", userId] });
    },
  });

  // Activa o desactiva todas las categorías de una vez.
  const setTodas = useMutation({
    mutationFn: async (activo: boolean) => {
      const { error } = await supabase.from("notificacion_preferencias").upsert(
        CATEGORIAS_NOTIFICACION.map((c) => ({ user_id: userId as string, categoria: c.value, activo })),
        { onConflict: "user_id,categoria" }
      );
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notificacion-preferencias", userId] });
    },
  });

  const todasActivas = CATEGORIAS_NOTIFICACION.every((c) => activoPara(c.value));

  return { isLoading, activoPara, setActivo, setTodas, todasActivas };
}
