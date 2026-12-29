import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { getColorTheme } from "@/lib/congregation-colors";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface Pedida {
  id: string;
  nombre: string;
  slug: string;
  url_oculta: boolean;
  color_primario: string | null;
  created_at: string;
}

interface Solicitud extends Pedida {
  nombres: string;
  apellidos: string;
  email: string;
  telefono: string;
}

const Dato = ({ etiqueta, valor }: { etiqueta: string; valor: string }) => (
  <div className="min-w-0">
    <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
    <dd className="text-sm break-words">{valor || "No indicado"}</dd>
  </div>
);

/** Congregaciones pedidas desde el registro, a la espera del super admin. */
export function SolicitudesPendientes({ ids }: { ids: Pedida[] }) {
  const queryClient = useQueryClient();
  const [aRechazar, setARechazar] = useState<Solicitud | null>(null);

  const { data: solicitudes = [] } = useQuery({
    queryKey: ["solicitudes-congregacion", ids.map((c) => c.id)],
    enabled: ids.length > 0,
    queryFn: async (): Promise<Solicitud[]> => {
      const { data: miembros, error } = await supabase
        .from("usuarios_congregacion")
        .select("congregacion_id, user_id")
        .in("congregacion_id", ids.map((c) => c.id));
      if (error) throw error;
      const { data: perfiles, error: errorPerfiles } = await supabase
        .from("profiles")
        .select("id, nombre, apellido, email, telefono")
        .in("id", (miembros ?? []).map((m) => m.user_id));
      if (errorPerfiles) throw errorPerfiles;
      return ids.map((c) => {
        const miembro = miembros?.find((m) => m.congregacion_id === c.id);
        const p = perfiles?.find((x) => x.id === miembro?.user_id);
        return {
          ...c,
          nombres: p?.nombre ?? "",
          apellidos: p?.apellido ?? "",
          email: p?.email ?? "",
          telefono: p?.telefono ?? "",
        };
      });
    },
  });

  const refrescar = () => {
    queryClient.invalidateQueries({ queryKey: ["congregaciones"] });
    queryClient.invalidateQueries({ queryKey: ["usuarios-por-congregacion"] });
  };

  const aprobar = useMutation({
    mutationFn: async (id: string) => {
      const { data: userId, error } = await supabase.rpc("aprobar_congregacion", { _congregacion_id: id });
      if (error) throw error;
      // El aviso por correo no debe deshacer la aprobación si falla.
      const { error: errorCorreo } = await supabase.functions.invoke("notify-user-approved", {
        body: { userId, congregacionId: id, rolAsignado: "admin" },
      });
      if (errorCorreo) toast.warning("Aprobada, pero no se pudo enviar el correo de aviso");
    },
    onSuccess: () => {
      toast.success("Congregación aprobada");
      refrescar();
    },
    onError: (e: Error) => toast.error("No se pudo aprobar: " + e.message),
  });

  const rechazar = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("rechazar_congregacion", { _congregacion_id: id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Solicitud rechazada");
      refrescar();
    },
    onError: (e: Error) => toast.error("No se pudo rechazar: " + e.message),
  });

  if (ids.length === 0) return null;
  const ocupado = aprobar.isPending || rechazar.isPending;

  return (
    <Card className="border-amber-500/50">
      <CardHeader>
        <CardTitle className="text-lg">Solicitudes por aprobar ({ids.length})</CardTitle>
        <CardDescription>Nadie puede usar estas congregaciones hasta que las apruebes.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {solicitudes.map((s) => (
          <div key={s.id} className="space-y-4 rounded-lg border p-4">
            <p className="font-medium">{s.nombre}</p>
            <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Dato etiqueta="Nombre" valor={s.nombres} />
              <Dato etiqueta="Apellido" valor={s.apellidos} />
              <Dato etiqueta="Correo" valor={s.email} />
              <Dato etiqueta="Celular" valor={s.telefono} />
              <Dato etiqueta="Enlace pedido" valor={`/auth?slug=${s.slug}`} />
              <Dato etiqueta="URL privada" valor={s.url_oculta ? "Sí" : "No"} />
              <Dato etiqueta="Color" valor={getColorTheme(s.color_primario ?? "blue").name} />
              <Dato etiqueta="Solicitada" valor={format(new Date(s.created_at), "d 'de' MMMM yyyy, HH:mm", { locale: es })} />
            </dl>
            <div className="flex justify-end gap-2">
              <Button size="sm" disabled={ocupado} onClick={() => aprobar.mutate(s.id)}>Aprobar</Button>
              <Button size="sm" variant="outline" disabled={ocupado} onClick={() => setARechazar(s)}>Rechazar</Button>
            </div>
          </div>
        ))}
      </CardContent>

      <AlertDialog open={!!aRechazar} onOpenChange={(open) => !open && setARechazar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Rechazar {aRechazar?.nombre}?</AlertDialogTitle>
            <AlertDialogDescription>
              Se borra la solicitud y la cuenta de {aRechazar?.nombres} {aRechazar?.apellidos} (si no pertenece a otra
              congregación). No se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => aRechazar && rechazar.mutate(aRechazar.id)}>Rechazar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
