import { useQuery } from "@tanstack/react-query";
import { useAuthContext } from "@/contexts/AuthProvider";
import { useCongregacion } from "@/contexts/CongregacionContext";
import { usePermisos } from "@/hooks/usePermisos";
import { db } from "@/lib/rendiciones";

/** Rendiciones: visible si la congregación la tiene activada y la persona tiene permiso (super admin siempre). */
export function useAccesoRendiciones() {
  const { roles } = useAuthContext();
  const { congregacionActual } = useCongregacion();
  const { can, loading } = usePermisos();
  const esSuperAdmin = roles.includes("super_admin");
  const id = congregacionActual?.id;

  const { data: activada, isLoading } = useQuery({
    queryKey: ["modulo-rendiciones", id],
    enabled: !!id,
    staleTime: 60_000,
    queryFn: async () => {
      const { data } = await db.from("modulos_congregacion").select("modulo").eq("congregacion_id", id).eq("modulo", "rendiciones").maybeSingle();
      return !!data;
    },
  });

  const habilitado = esSuperAdmin || !!activada;
  return {
    cargando: loading || (!!id && isLoading),
    puedeVer: !!id && habilitado && (esSuperAdmin || can("rendiciones", "ver")),
    puedeCrear: habilitado && (esSuperAdmin || can("rendiciones", "crear")),
    puedeEditar: habilitado && (esSuperAdmin || can("rendiciones", "editar")),
    puedeEliminar: habilitado && (esSuperAdmin || can("rendiciones", "eliminar")),
  };
}
