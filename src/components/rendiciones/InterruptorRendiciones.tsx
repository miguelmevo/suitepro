import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/rendiciones";

/** Enciende o apaga Rendiciones en una congregación (solo super admin; lo protege la base de datos). */
export function InterruptorRendiciones({ congregacionId }: { congregacionId: string }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: activada = false } = useQuery({
    queryKey: ["modulo-rendiciones", congregacionId],
    queryFn: async () => {
      const { data } = await db.from("modulos_congregacion").select("modulo").eq("congregacion_id", congregacionId).eq("modulo", "rendiciones").maybeSingle();
      return !!data;
    },
  });

  const cambiar = async (activar: boolean) => {
    const { error } = activar
      ? await db.from("modulos_congregacion").insert({ congregacion_id: congregacionId, modulo: "rendiciones" })
      : await db.from("modulos_congregacion").delete().eq("congregacion_id", congregacionId).eq("modulo", "rendiciones");
    if (error) toast({ title: "No se pudo cambiar", description: error.message, variant: "destructive" });
    queryClient.invalidateQueries({ queryKey: ["modulo-rendiciones", congregacionId] });
  };

  return (
    <div className="flex items-center justify-between">
      <Label htmlFor={`rend-${congregacionId}`} className="text-sm font-normal">Rendiciones de gastos</Label>
      <Switch id={`rend-${congregacionId}`} checked={activada} onCheckedChange={cambiar} />
    </div>
  );
}
