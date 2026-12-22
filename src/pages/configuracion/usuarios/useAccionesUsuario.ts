import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { mensajeEliminar } from "./comunes";

/** Acciones sobre un usuario: rechazar, eliminar, inactivar, activar y restablecer contraseña. */
export function useAccionesUsuario(congregacionId: string | undefined, refetchOrphans: () => void) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const rejectUser = useMutation({
    mutationFn: async (userId: string) => {
      if (!congregacionId) throw new Error("No hay congregación seleccionada");
      
      // Usar edge function que elimina la membresía y, si queda huérfano, borra de auth.users
      const { data, error } = await supabase.functions.invoke("delete-user-complete", {
        body: { userId, congregacionId },
      });
      
      if (error) throw new Error(await mensajeEliminar(error));
      if ((data as any)?.error) throw new Error((data as any).error);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      toast({
        title: "Usuario rechazado",
        description: "El usuario ha sido eliminado del sistema.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const deleteUser = useMutation({
    mutationFn: async (userId: string) => {
      if (!congregacionId) throw new Error("No hay congregación seleccionada");
      
      // Usar edge function que elimina la membresía y, si queda huérfano, borra de auth.users
      const { data, error } = await supabase.functions.invoke("delete-user-complete", {
        body: { userId, congregacionId },
      });
      
      if (error) throw new Error(await mensajeEliminar(error));
      if ((data as any)?.error) throw new Error((data as any).error);
      
      return data;
    },
    onSuccess: (_data) => {
      queryClient.invalidateQueries({ queryKey: ["admin-users", congregacionId] });
      const wasDeletedCompletely = (_data as any)?.deletedCompletely;
      toast({
        title: "Usuario removido",
        description: wasDeletedCompletely 
          ? "El usuario ha sido eliminado completamente del sistema."
          : "El usuario ha sido removido de esta congregación.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const inactivarUsuario = useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await supabase.rpc("inactivar_usuario", { p_user_id: userId });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users", congregacionId] });
      toast({ title: "Usuario inactivado", description: "El usuario no podrá iniciar sesión." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const activarUsuario = useMutation({
    mutationFn: async (userId: string) => {
      if (!congregacionId) throw new Error("No hay congregación seleccionada");
      const { error } = await supabase.rpc("activar_usuario", { p_user_id: userId, p_congregacion_id: congregacionId });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users", congregacionId] });
      toast({ title: "Usuario activado", description: "El usuario puede iniciar sesión nuevamente." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deleteOrphanUser = useMutation({
    mutationFn: async (payload: { userId?: string; email?: string }) => {
      const { data, error } = await supabase.functions.invoke("delete-orphan-user", {
        body: payload,
      });
      if (error) throw new Error(await mensajeEliminar(error));
      if ((data as any)?.error) throw new Error((data as any).error);
    },
    onSuccess: () => {
      refetchOrphans();
      toast({
        title: "Usuario eliminado",
        description: "El usuario huérfano ha sido eliminado del sistema.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const resetUserPassword = useMutation({
    mutationFn: async ({ userId }: { userId: string; userEmail: string }) => {
      if (!congregacionId) throw new Error("No hay congregación seleccionada");
      const { data, error } = await supabase.functions.invoke("reset-user-password", {
        body: { userId, congregacionId },
      });
      if (error) throw new Error(await mensajeEliminar(error));
      if ((data as any)?.error) throw new Error((data as any).error);
      return data;
    },
    onSuccess: (_data, variables) => {
      toast({
        title: "Correo enviado",
        description: `Se envió un enlace de restablecimiento de contraseña a ${variables.userEmail}.`,
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return { rejectUser, deleteUser, inactivarUsuario, activarUsuario, deleteOrphanUser, resetUserPassword };
}

export type AccionesUsuario = ReturnType<typeof useAccionesUsuario>;
