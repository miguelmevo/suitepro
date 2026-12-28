import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuthContext } from "@/contexts/AuthProvider";
import { useCongregacion } from "@/contexts/CongregacionContext";
import { AppRole } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { usePerfilesPermisos } from "@/hooks/usePerfilesPermisos";
import { aplicarPerfilesAUsuario } from "@/lib/aplicarPerfiles";
import { SIN_PERFIL, type UserWithRoles } from "./comunes";

/** Estado y pasos para aprobar a un usuario pendiente. */
export function useAprobacion() {
  const { user: currentUser } = useAuthContext();
  const { congregacionActual } = useCongregacion();
  const congregacionId = congregacionActual?.id;
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { perfilesSistema, perfiles: perfilesPersonalizados } = usePerfilesPermisos(congregacionId ?? null);
  const [selectedUser, setSelectedUser] = useState<UserWithRoles | null>(null);
  const [selectedPerfilId, setSelectedPerfilId] = useState<string>(SIN_PERFIL);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [matchedParticipante, setMatchedParticipante] = useState<{ id: string; nombre: string; apellido: string } | null>(null);
  const [loadingMatch, setLoadingMatch] = useState(false);
  const [selectedParticipanteForApproval, setSelectedParticipanteForApproval] = useState<{ id: string; nombre: string; apellido: string } | null>(null);
  const [crearParticipanteOpen, setCrearParticipanteOpen] = useState(false);
  const [, setParticipanteSearch] = useState("");

  const approveUser = useMutation({
    mutationFn: async ({ userId, role, userEmail, userName, userApellido, participanteId, perfilId }: { 
      userId: string; 
      role: AppRole;
      userEmail: string;
      userName: string;
      userApellido: string;
      participanteId?: string | null;
      perfilId?: string;
    }) => {
      if (!congregacionId) throw new Error("No hay congregación seleccionada");
      
      // Aprobar usuario
      const { error: profileError } = await supabase
        .from("profiles")
        .update({
          aprobado: true,
          fecha_aprobacion: new Date().toISOString(),
          aprobado_por: currentUser?.id,
        })
        .eq("id", userId);

      if (profileError) throw profileError;

      // Actualizar rol en usuarios_congregacion (el registro ya existe).
      // El rol legacy se deja en "user"; los permisos efectivos vienen del
      // preset granular aplicado a continuación.
      const updateData: any = { rol: role, activo: true, pendiente: false };
      if (participanteId) {
        updateData.participante_id = participanteId;
      }
      
      const { error: roleError } = await supabase
        .from("usuarios_congregacion")
        .update(updateData)
        .eq("user_id", userId)
        .eq("congregacion_id", congregacionId);

      if (roleError) throw roleError;

      // Vincular participante con el user_id
      if (participanteId) {
        await supabase
          .from("participantes")
          .update({ user_id: userId })
          .eq("id", participanteId);
      }

      // Asignar el perfil elegido: calcula sus permisos, actualiza el rol
      // principal (Administrador => admin) y guarda la asignación, igual que
      // el modal de roles. Sin perfil, el usuario queda aprobado sin permisos.
      if (perfilId && perfilId !== SIN_PERFIL) {
        await aplicarPerfilesAUsuario({
          userId,
          congregacionId,
          perfilIds: [perfilId],
          perfilesDisponibles: [...perfilesSistema, ...perfilesPersonalizados],
        });
      }

      // Notificar al usuario por email. La aprobación ya quedó guardada: si el
      // correo falla, se avisa al administrador.
      const { error: notifyError } = await supabase.functions.invoke("notify-user-approved", {
        body: { userId, congregacionId, rolAsignado: role },
      });
      if (notifyError) console.error("Error sending approval notification:", notifyError);
      return { correoEnviado: !notifyError };
    },
    onSuccess: ({ correoEnviado }) => {
      queryClient.invalidateQueries({ queryKey: ["admin-users", congregacionId] });
      queryClient.invalidateQueries({ queryKey: ["participantes"] });
      queryClient.invalidateQueries({ queryKey: ["mis-permisos"] });
      queryClient.invalidateQueries({ queryKey: ["permisos-usuario"] });
      queryClient.invalidateQueries({ queryKey: ["perfiles-asignados-congregacion"] });
      const linked = selectedParticipanteForApproval != null;
      toast({
        title: "Usuario aprobado",
        description: linked
          ? `Usuario aprobado y vinculado con el participante ${selectedParticipanteForApproval?.nombre} ${selectedParticipanteForApproval?.apellido}.`
          : "El usuario ha sido aprobado sin participante vinculado.",
      });
      if (!correoEnviado) {
        toast({
          title: "No se envió el correo de aviso",
          description: "El usuario quedó aprobado. Avísale tú que ya puede ingresar.",
          variant: "destructive",
        });
      }
      setIsDialogOpen(false);
      setSelectedUser(null);
      setMatchedParticipante(null);
      setSelectedParticipanteForApproval(null);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleApproveUser = async (user: UserWithRoles) => {
    setSelectedUser(user);
    setSelectedPerfilId(SIN_PERFIL);
    setMatchedParticipante(null);
    setSelectedParticipanteForApproval(null);
    setParticipanteSearch("");
    setLoadingMatch(true);
    setIsDialogOpen(true);

    // Auto-pre-seleccionar si hay match exacto sin user_id
    if (congregacionId && user.nombre && user.apellido) {
      const { data } = await supabase
        .from("participantes")
        .select("id, nombre, apellido")
        .eq("congregacion_id", congregacionId)
        .eq("activo", true)
        .is("user_id", null)
        .ilike("nombre", user.nombre.trim())
        .ilike("apellido", user.apellido.trim())
        .limit(1);

      if (data && data.length > 0) {
        setMatchedParticipante(data[0]);
        setSelectedParticipanteForApproval(data[0]);
      }
    }
    setLoadingMatch(false);
  };

  const handleConfirmApproval = () => {
    if (selectedUser) {
      approveUser.mutate({
        userId: selectedUser.id,
        role: "user", // El rol legacy queda como "user"; el perfil elegido lo ajusta
        userEmail: selectedUser.email,
        userName: selectedUser.nombre || "",
        userApellido: selectedUser.apellido || "",
        participanteId: selectedParticipanteForApproval?.id,
        perfilId: selectedPerfilId,
      });
    }
  };

  return {
    selectedUser, selectedPerfilId, setSelectedPerfilId, isDialogOpen, setIsDialogOpen,
    matchedParticipante, loadingMatch, selectedParticipanteForApproval, setSelectedParticipanteForApproval,
    crearParticipanteOpen, setCrearParticipanteOpen, perfilesSistema, perfilesPersonalizados,
    approveUser, handleApproveUser, handleConfirmApproval,
  };
}
