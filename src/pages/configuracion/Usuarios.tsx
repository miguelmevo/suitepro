import { useRef, useState } from "react";
import { Link2, Link2Off, Check, X, ChevronsUpDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuthContext } from "@/contexts/AuthProvider";
import { useCongregacion } from "@/contexts/CongregacionContext";
import { AppRole } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  SortableTableHead,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useTableSort } from "@/hooks/useTableSort";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { FileSpreadsheet, Loader2, Search, Shield, UserCog, UserCheck, UserX, Clock, Trash2, AlertTriangle, KeyRound, Eye } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { PermisosModal } from "@/components/usuarios/PermisosModal";
import { CrearParticipanteRapidoModal } from "@/components/participantes/CrearParticipanteRapidoModal";
import { usePerfilesPermisos } from "@/hooks/usePerfilesPermisos";
import { aplicarPerfilesAUsuario } from "@/lib/aplicarPerfiles";
import { iniciarImpersonacion } from "@/lib/impersonacion";
import { PerfilesTab } from "@/components/usuarios/PerfilesTab";
import { DetalleUsuariosTab } from "@/components/usuarios/DetalleUsuariosTab";
import { usePerfilesAsignadosCongregacion } from "@/hooks/usePerfilesAsignados";
import { usePermisos } from "@/hooks/usePermisos";

const SIN_PERFIL = "__sin_perfil__";

interface UserWithRoles {
  id: string;
  email: string;
  nombre: string | null;
  apellido: string | null;
  aprobado: boolean;
  fecha_aprobacion: string | null;
  roles: AppRole[];
}

const ROLE_LABELS: Record<AppRole, string> = {
  super_admin: "Super Admin",
  admin: "Administrador",
  editor: "Editor",
  viewer: "Visualizador",
  user: "Usuario",
  sservicio: "S. Servicio",
  srpublica: "S.R. Pública",
  svministerio: "S.V. Ministerio",
  saservicio: "S.A. Servicio",
};

const ROLE_COLORS: Record<AppRole, string> = {
  super_admin: "bg-[#fa8072] text-white",
  admin: "bg-destructive text-destructive-foreground",
  editor: "bg-primary text-primary-foreground",
  viewer: "bg-blue-500 text-white",
  user: "bg-muted text-muted-foreground",
  sservicio: "bg-emerald-600 text-white",
  srpublica: "bg-violet-600 text-white",
  svministerio: "bg-orange-600 text-white",
  saservicio: "bg-teal-600 text-white",
};

const MENSAJES_ELIMINAR: Record<string, string> = {
  solo_anciano: "Solo un anciano con acceso a Usuarios puede eliminar a un administrador.",
  sole_admin: "Primero asigna el rol de Administrador a otro usuario para poder eliminar este.",
};

async function mensajeEliminar(error: any): Promise<string> {
  const cuerpo = await error?.context?.json?.().catch(() => null);
  return MENSAJES_ELIMINAR[cuerpo?.error] ?? cuerpo?.error ?? error.message;
}

export default function Usuarios() {
  const { isAdmin, isSuperAdmin, user: currentUser, roles } = useAuthContext();
  const { congregacionActual } = useCongregacion();
  const congregacionId = congregacionActual?.id;
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [orphanEmail, setOrphanEmail] = useState("");
  const [selectedUser, setSelectedUser] = useState<UserWithRoles | null>(null);
  const [newRole, setNewRole] = useState<AppRole>("user");
  const [selectedPerfilId, setSelectedPerfilId] = useState<string>(SIN_PERFIL);
  const { perfilesSistema, perfiles: perfilesPersonalizados } = usePerfilesPermisos(congregacionId ?? null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  // Se recuerda la pestaña: al cambiar permisos la página puede volver a montarse
  // y no debe mandar al usuario de vuelta a "Aprobados".
  const [activeTab, setActiveTabState] = useState(() => {
    try { return sessionStorage.getItem("usuarios-tab") || "aprobados"; } catch { return "aprobados"; }
  });
  const setActiveTab = (tab: string) => {
    setActiveTabState(tab);
    try { sessionStorage.setItem("usuarios-tab", tab); } catch { /* sin almacenamiento */ }
  };
  const [matchedParticipante, setMatchedParticipante] = useState<{ id: string; nombre: string; apellido: string } | null>(null);
  const [loadingMatch, setLoadingMatch] = useState(false);
  const [userDetailOpen, setUserDetailOpen] = useState(false);
  const [detailUser, setDetailUser] = useState<UserWithRoles | null>(null);
  const [permisosUser, setPermisosUser] = useState<UserWithRoles | null>(null);
  const [adminPerfilesOpen, setAdminPerfilesOpen] = useState(false);
  const [linkParticipanteId, setLinkParticipanteId] = useState<string>("");
  const [selectedParticipanteForApproval, setSelectedParticipanteForApproval] = useState<{ id: string; nombre: string; apellido: string } | null>(null);
  const [participanteSearch, setParticipanteSearch] = useState("");
  const [crearParticipanteOpen, setCrearParticipanteOpen] = useState(false);

  const currentUserIsSuperAdmin = isSuperAdmin();
  const { canView: canViewGranular, loading: loadingPermisosGranulares } = usePermisos();
  const yaCargoPermisos = useRef(false);
  const puedeAdministrarUsuariosGranular = canViewGranular("configuracion_usuarios");

  // Verificar si es admin de esta congregación específica o super_admin
  const { data: esAdminLegacy = false, isLoading: loadingAdminCheck } = useQuery({
    queryKey: ["is-congregation-admin", congregacionId, currentUserIsSuperAdmin],
    queryFn: async () => {
      // super_admin tiene acceso a todo
      if (currentUserIsSuperAdmin) return true;

      if (!congregacionId || !currentUser?.id) return false;
      const { data } = await supabase
        .from("usuarios_congregacion")
        .select("rol")
        .eq("user_id", currentUser.id)
        .eq("congregacion_id", congregacionId)
        .eq("activo", true)
        .single();
      return data?.rol === "admin";
    },
    enabled: !!congregacionId && !!currentUser?.id,
  });
  // Acceso si tiene el rol legado de admin/super_admin, o el permiso granular
  // "configuracion_usuarios" asignado explícitamente (aunque su rol legado sea "user").
  const isCongregationAdmin = esAdminLegacy || puedeAdministrarUsuariosGranular;

  // Obtener usuarios de esta congregación específica (activos e inactivos)
  const { data: users = [], isLoading } = useQuery({
    queryKey: ["admin-users", congregacionId],
    queryFn: async (): Promise<UserWithRoles[]> => {
      if (!congregacionId) return [];

      // Obtener los user_ids de esta congregación (sin filtrar por activo)
      const { data: congUsers, error: congError } = await supabase
        .from("usuarios_congregacion")
        .select("user_id, rol, activo")
        .eq("congregacion_id", congregacionId);
      
      if (congError) throw congError;
      
      const userIds = congUsers?.map(u => u.user_id) || [];
      if (userIds.length === 0) return [];
      
      // Obtener perfiles de esos usuarios
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("*")
        .in("id", userIds)
        .order("nombre");

      if (profilesError) throw profilesError;

      // Emails que son super_admin — invisible para cualquier otro usuario.
      // No usamos user_roles porque RLS bloquea la lectura de roles ajenos.
      const SUPER_ADMIN_EMAILS = new Set(["miguelmevo@gmail.com"]);

      // Mapear con los roles de la congregación (no globales)
      const mappedUsers = profiles.map((profile) => {
        const congUser = congUsers?.find(u => u.user_id === profile.id);
        const isSA = SUPER_ADMIN_EMAILS.has((profile.email ?? "").toLowerCase());
        return {
          ...profile,
          roles: isSA
            ? ["super_admin" as AppRole]
            : [((congUser?.rol ?? "user") as AppRole)],
          activo_congregacion: congUser?.activo ?? true,
        };
      });

      // Super_admin es completamente invisible para cualquier otro usuario
      if (!currentUserIsSuperAdmin) {
        return mappedUsers.filter(u => !SUPER_ADMIN_EMAILS.has((u.email ?? "").toLowerCase()));
      }

      return mappedUsers;
    },
    enabled: isCongregationAdmin && !!congregacionId,
  });

  // Consentimiento de tratamiento de datos por usuario (último registro)
  const { data: consentimientoMap = new Map<string, { version: string; vigente: boolean; aceptadoAt: string; revocadoAt: string | null }>() } = useQuery({
    queryKey: ["consentimientos-congregacion", congregacionId],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("consentimientos")
        .select("user_id, version, aceptado_at, revocado_at")
        .eq("congregacion_id", congregacionId)
        .order("aceptado_at", { ascending: false });
      if (error) throw error;
      const mapa = new Map<string, { version: string; vigente: boolean; aceptadoAt: string; revocadoAt: string | null }>();
      for (const r of data ?? []) {
        if (!mapa.has(r.user_id)) mapa.set(r.user_id, { version: r.version, vigente: !r.revocado_at, aceptadoAt: r.aceptado_at, revocadoAt: r.revocado_at ?? null });
      }
      return mapa;
    },
    enabled: isCongregationAdmin && !!congregacionId,
  });

  // Query: perfiles asignados por usuario en la congregación (para mostrar múltiples badges)
  const { data: perfilesAsignadosMap = new Map() } = usePerfilesAsignadosCongregacion(
    isCongregationAdmin ? congregacionId : null
  );

  // Query: usuarios_congregacion con participante_id para saber quién está vinculado
  const { data: userParticipanteMap = new Map() } = useQuery({
    queryKey: ["user-participante-map", congregacionId],
    queryFn: async () => {
      if (!congregacionId) return new Map<string, string>();
      const { data } = await supabase
        .from("usuarios_congregacion")
        .select("user_id, participante_id")
        .eq("congregacion_id", congregacionId)
        .eq("activo", true);
      const map = new Map<string, string | null>();
      (data || []).forEach(d => map.set(d.user_id, d.participante_id));
      return map;
    },
    enabled: !!congregacionId,
  });

  // Query: participantes sin usuario vinculado (para el combo de asociación)
  const { data: participantesSinUsuario = [] } = useQuery({
    queryKey: ["participantes-sin-usuario", congregacionId],
    queryFn: async () => {
      if (!congregacionId) return [];
      const { data } = await supabase
        .from("participantes")
        .select("id, nombre, apellido")
        .eq("congregacion_id", congregacionId)
        .eq("activo", true)
        .is("user_id", null)
        .order("apellido");
      return data || [];
    },
    enabled: !!congregacionId,
  });

  // Query: todos los participantes para mostrar info del vinculado
  const { data: todosParticipantes = [] } = useQuery({
    queryKey: ["todos-participantes-usuarios", congregacionId],
    queryFn: async () => {
      if (!congregacionId) return [];
      const { data } = await supabase
        .rpc("get_participantes_seguros");
      return data || [];
    },
    enabled: !!congregacionId,
  });

  const getParticipanteVinculado = (userId: string) => {
    const participanteId = userParticipanteMap.get(userId);
    if (!participanteId) return null;
    return todosParticipantes.find((p: any) => p.id === participanteId) || null;
  };

  const vincularUsuarioParticipante = async (userId: string, participanteId: string) => {
    try {
      await supabase.from("participantes").update({ user_id: userId }).eq("id", participanteId);
      await supabase.from("usuarios_congregacion")
        .update({ participante_id: participanteId })
        .eq("user_id", userId)
        .eq("congregacion_id", congregacionId);
      queryClient.invalidateQueries({ queryKey: ["user-participante-map"] });
      queryClient.invalidateQueries({ queryKey: ["participantes-sin-usuario"] });
      queryClient.invalidateQueries({ queryKey: ["todos-participantes-usuarios"] });
      queryClient.invalidateQueries({ queryKey: ["participantes"] });
      toast({ title: "Participante vinculado exitosamente" });
      setLinkParticipanteId("");
    } catch (error: any) {
      toast({ title: "Error al vincular", description: error.message, variant: "destructive" });
    }
  };

  const handleOpenUserDetail = (user: UserWithRoles) => {
    setDetailUser(user);
    setLinkParticipanteId("");
    setUserDetailOpen(true);
  };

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
      const updateData: any = { rol: role, activo: true };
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

      // Notificar al usuario por email
      try {
        await supabase.functions.invoke("notify-user-approved", {
          body: {
            userEmail,
            userName,
            userApellido,
            rolAsignado: role,
            congregacionNombre: congregacionActual?.nombre || "SuitePro",
            colorPrimario: congregacionActual?.color_primario || "blue",
          },
        });
      } catch (notifyError) {
        console.error("Error sending approval notification:", notifyError);
      }
    },
    onSuccess: () => {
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

  const updateRole = useMutation({
    mutationFn: async ({
      userId,
      role,
    }: {
      userId: string;
      role: AppRole;
      action: "add" | "remove";
    }) => {
      if (!congregacionId) throw new Error("No hay congregación seleccionada");
      
      // Actualizar el rol en usuarios_congregacion
      const { error } = await supabase
        .from("usuarios_congregacion")
        .update({ rol: role })
        .eq("user_id", userId)
        .eq("congregacion_id", congregacionId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users", congregacionId] });
      toast({
        title: "Rol actualizado",
        description: "El rol ha sido actualizado exitosamente.",
      });
      setIsDialogOpen(false);
      setSelectedUser(null);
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

  // Query para usuarios huérfanos (solo super_admin)
  const { data: orphanUsers = [], isLoading: loadingOrphans, refetch: refetchOrphans } = useQuery({
    queryKey: ["orphan-users"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_orphan_users");
      if (error) throw error;
      return data || [];
    },
    enabled: currentUserIsSuperAdmin,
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
    mutationFn: async ({ userId, userEmail }: { userId: string; userEmail: string }) => {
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

  const pendingUsers = users.filter((user) => !user.aprobado && (user as any).activo_congregacion !== false);
  const approvedUsers = users.filter((user) => user.aprobado && (user as any).activo_congregacion !== false);
  const inactiveUsers = users.filter((user) => (user as any).activo_congregacion === false);

  const filteredPendingUsers = pendingUsers.filter(
    (user) =>
      user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.nombre?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.apellido?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredApprovedUsers = approvedUsers.filter(
    (user) =>
      user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.nombre?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.apellido?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredInactiveUsers = inactiveUsers.filter(
    (user) =>
      user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.nombre?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.apellido?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const { sortedData: sortedPending, sortConfig: pendingSortConfig, requestSort: pendingRequestSort } = useTableSort(filteredPendingUsers, { key: "apellido", direction: "asc" });
  const { sortedData: sortedApproved, sortConfig: approvedSortConfig, requestSort: approvedRequestSort } = useTableSort(
    filteredApprovedUsers,
    { key: "apellido", direction: "asc" },
    {
      vinculado: (user) => !!userParticipanteMap.get(user.id),
      // Ascendente: primero quienes no han aceptado (X); descendente: primero quienes sí (check).
      consentimiento: (user) => (consentimientoMap.get(user.id)?.vigente ? 1 : 0),
      roles: (user) => {
        const asignados = perfilesAsignadosMap.get(user.id);
        if (asignados && asignados.length > 0) {
          return asignados.map((p: { nombre: string }) => p.nombre).join(", ");
        }
        return user.roles.map((role) => ROLE_LABELS[role]).join(", ");
      },
    }
  );
  const { sortedData: sortedOrphans, sortConfig: orphanSortConfig, requestSort: orphanRequestSort } = useTableSort(orphanUsers, { key: "apellido", direction: "asc" });
  const { sortedData: sortedInactive, sortConfig: inactiveSortConfig, requestSort: inactiveRequestSort } = useTableSort(filteredInactiveUsers, { key: "apellido", direction: "asc" });

  const handleApproveUser = async (user: UserWithRoles) => {
    setSelectedUser(user);
    setNewRole("user");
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

  const [tabAlAbrirModal, setTabAlAbrirModal] = useState<string>("aprobados");

  const handleManageRoles = (user: UserWithRoles) => {
    setTabAlAbrirModal(activeTab);
    setPermisosUser(user);
  };

  const handleUpdateRole = () => {
    if (selectedUser && newRole) {
      updateRole.mutate({
        userId: selectedUser.id,
        role: newRole,
        action: "add", // kept for type compatibility
      });
    }
  };

  if (!loadingAdminCheck && !loadingPermisosGranulares) yaCargoPermisos.current = true;
  // Solo en la primera carga: si se recargan los permisos (p. ej. al agregar a
  // alguien a un perfil) la página no debe desmontarse ni cerrar los diálogos.
  if (!yaCargoPermisos.current && (loadingAdminCheck || loadingPermisosGranulares)) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (!isCongregationAdmin) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-muted-foreground">No tienes permisos para administrar usuarios de esta congregación.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <UserCog className="h-6 w-6" />
        <h1 className="text-2xl font-bold">Administración de Usuarios</h1>
      </div>

      <div className="flex items-center gap-2 mb-4">
        <Search className="h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Buscar por nombre o correo..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="max-w-sm"
        />
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="aprobados" className="gap-2">
            <UserCheck className="h-4 w-4" />
            Aprobados ({approvedUsers.length})
          </TabsTrigger>
          <TabsTrigger value="pendientes" className="gap-2">
            <Clock className="h-4 w-4" />
            Pendientes ({pendingUsers.length})
          </TabsTrigger>
          {inactiveUsers.length > 0 && (
            <TabsTrigger value="inactivos" className="gap-2">
              <UserX className="h-4 w-4" />
              Inactivos ({inactiveUsers.length})
            </TabsTrigger>
          )}
          {currentUserIsSuperAdmin && (
            <TabsTrigger value="huerfanos" className="gap-2">
              <AlertTriangle className="h-4 w-4" />
              Huérfanos ({orphanUsers.length})
            </TabsTrigger>
          )}
          <TabsTrigger value="perfiles" className="gap-2">
            <Shield className="h-4 w-4" />
            Perfiles
          </TabsTrigger>
          {esAdminLegacy && (
            <TabsTrigger value="detalle" className="gap-2">
              <FileSpreadsheet className="h-4 w-4" />
              Detalle Usuarios
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="pendientes">
          <Card>
            <CardHeader>
              <CardTitle>Usuarios Pendientes de Aprobación</CardTitle>
              <CardDescription>
                Aprueba o rechaza las solicitudes de nuevos usuarios
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : sortedPending.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No hay usuarios pendientes de aprobación
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <SortableTableHead sortKey="apellido" currentSort={pendingSortConfig} onSort={pendingRequestSort}>Nombre</SortableTableHead>
                      <SortableTableHead sortKey="email" currentSort={pendingSortConfig} onSort={pendingRequestSort}>Correo</SortableTableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sortedPending.map((user) => (
                      <TableRow key={user.id}>
                        <TableCell>
                          {user.apellido}, {user.nombre}
                        </TableCell>
                        <TableCell>{user.email}</TableCell>
                        <TableCell className="text-right space-x-2">
                          <Button
                            variant="default"
                            size="sm"
                            onClick={() => handleApproveUser(user)}
                            className="gap-1"
                          >
                            <UserCheck className="h-4 w-4" />
                            Aprobar
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => rejectUser.mutate(user.id)}
                            disabled={rejectUser.isPending}
                            className="gap-1"
                          >
                            <UserX className="h-4 w-4" />
                            Rechazar
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="aprobados">
          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
              <div>
                <CardTitle>Usuarios Aprobados</CardTitle>
                <CardDescription>Gestiona los roles y permisos de los usuarios</CardDescription>
              </div>
              {congregacionId && (
                <Button size="sm" variant="outline" className="gap-2 shrink-0" onClick={() => setAdminPerfilesOpen(true)}>
                  <Shield className="h-4 w-4" />
                  Perfiles
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <SortableTableHead sortKey="apellido" currentSort={approvedSortConfig} onSort={approvedRequestSort}>Nombre</SortableTableHead>
                      <SortableTableHead sortKey="email" currentSort={approvedSortConfig} onSort={approvedRequestSort}>Correo</SortableTableHead>
                      <SortableTableHead sortKey="vinculado" currentSort={approvedSortConfig} onSort={approvedRequestSort} className="text-center w-[60px]">Vinculado</SortableTableHead>
                      <SortableTableHead sortKey="roles" currentSort={approvedSortConfig} onSort={approvedRequestSort}>Roles</SortableTableHead>
                      <SortableTableHead sortKey="consentimiento" currentSort={approvedSortConfig} onSort={approvedRequestSort} className="text-center w-[110px]">Consentimiento</SortableTableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sortedApproved.map((user) => {
                      const hasParticipante = !!userParticipanteMap.get(user.id);
                      return (
                      <TableRow key={user.id} className="cursor-pointer" onClick={() => handleOpenUserDetail(user)}>
                        <TableCell>
                          {user.apellido}, {user.nombre}
                        </TableCell>
                        <TableCell>{user.email}</TableCell>
                        <TableCell className="text-center">
                          {hasParticipante ? (
                            <Check className="h-4 w-4 text-green-600 mx-auto" />
                          ) : (
                            <X className="h-4 w-4 text-destructive mx-auto" />
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1 flex-wrap">
                            {(() => {
                              const asignados = perfilesAsignadosMap.get(user.id);
                              if (asignados && asignados.length > 0) {
                                return asignados.map((p) => (
                                  <Badge
                                    key={p.perfil_id}
                                    style={{ background: p.color ?? undefined }}
                                    className="text-white"
                                  >
                                    {p.nombre}
                                  </Badge>
                                ));
                              }
                              // Fallback: rol principal
                              return user.roles.map((role) => (
                                <Badge key={role} className={ROLE_COLORS[role]}>
                                  {ROLE_LABELS[role]}
                                </Badge>
                              ));
                            })()}
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          {(() => {
                            const c = consentimientoMap.get(user.id);
                            return c?.vigente ? (
                              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                                <Check className="h-4 w-4 text-green-600" />v{c.version}
                              </span>
                            ) : (
                              <X className="h-4 w-4 text-destructive mx-auto" />
                            );
                          })()}
                        </TableCell>
                        <TableCell className="text-right space-x-2" onClick={(e) => e.stopPropagation()}>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleManageRoles(user)}
                          >
                            <Shield className="h-4 w-4 mr-1" />
                            Roles
                          </Button>
                          {user.id !== currentUser?.id && !user.roles.includes("admin") && !user.roles.includes("super_admin") && (
                            <Button
                              variant="ghost"
                              size="sm"
                              title="Ver la app como este usuario"
                              onClick={async () => {
                                try {
                                  await iniciarImpersonacion({
                                    targetUserId: user.id,
                                    congregacionId: congregacionId!,
                                    nombre: `${user.nombre} ${user.apellido}`.trim(),
                                  });
                                } catch (e: any) {
                                  toast({ title: "No se pudo entrar", description: e.message, variant: "destructive" });
                                }
                              }}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          )}
                          {user.id !== currentUser?.id && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => resetUserPassword.mutate({ userId: user.id, userEmail: user.email })}
                              disabled={resetUserPassword.isPending}
                              title="Enviar correo para restablecer contraseña"
                            >
                              <KeyRound className="h-4 w-4" />
                            </Button>
                          )}
                          {user.id !== currentUser?.id && (
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  title="Inactivar usuario"
                                  className="text-amber-500 hover:text-amber-600"
                                >
                                  <UserX className="h-4 w-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>¿Inactivar usuario?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    {user.apellido}, {user.nombre} ({user.email}) no podrá iniciar sesión ni restablecer su contraseña. Puedes reactivarlo desde la pestaña Inactivos.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => inactivarUsuario.mutate(user.id)}
                                    className="bg-amber-500 text-white hover:bg-amber-600"
                                  >
                                    Inactivar
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          )}
                          {user.id !== currentUser?.id && (
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-destructive hover:text-destructive"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>¿Eliminar usuario?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Esta acción eliminará permanentemente a {user.apellido}, {user.nombre} ({user.email}) del sistema.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => deleteUser.mutate(user.id)}
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                  >
                                    Eliminar
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          )}
                        </TableCell>
                      </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="inactivos">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserX className="h-5 w-5 text-amber-500" />
                Usuarios Inactivos ({inactiveUsers.length})
              </CardTitle>
              <CardDescription>
                Usuarios bloqueados que no pueden iniciar sesión. Puedes reactivarlos o eliminarlos.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {sortedInactive.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No hay usuarios inactivos.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <SortableTableHead sortKey="apellido" currentSort={inactiveSortConfig} onSort={inactiveRequestSort}>Nombre</SortableTableHead>
                      <SortableTableHead sortKey="email" currentSort={inactiveSortConfig} onSort={inactiveRequestSort}>Correo</SortableTableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sortedInactive.map((user) => (
                      <TableRow key={user.id} className="opacity-60">
                        <TableCell>
                          <div className="font-medium">{user.apellido}, {user.nombre || "-"}</div>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{user.email}</TableCell>
                        <TableCell className="text-right space-x-2" onClick={(e) => e.stopPropagation()}>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="ghost" size="sm" title="Reactivar usuario" className="text-green-500 hover:text-green-600">
                                <UserCheck className="h-4 w-4 mr-1" />
                                Activar
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>¿Reactivar usuario?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  {user.apellido}, {user.nombre} ({user.email}) podrá iniciar sesión nuevamente.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                <AlertDialogAction onClick={() => activarUsuario.mutate(user.id)}>
                                  Activar
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                          {user.id !== currentUser?.id && (
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive">
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>¿Eliminar usuario?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Esta acción eliminará permanentemente a {user.apellido}, {user.nombre} ({user.email}) del sistema.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => deleteUser.mutate(user.id)}
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                  >
                                    Eliminar
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {currentUserIsSuperAdmin && (
          <TabsContent value="huerfanos">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-amber-500" />
                  Usuarios Huérfanos
                </CardTitle>
                <CardDescription>
                  Usuarios que se registraron pero no quedaron asociados a ninguna congregación.
                  Puedes eliminarlos permanentemente del sistema.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {loadingOrphans ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin" />
                  </div>
                ) : sortedOrphans.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No hay usuarios huérfanos en el sistema
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <SortableTableHead sortKey="apellido" currentSort={orphanSortConfig} onSort={orphanRequestSort}>Nombre</SortableTableHead>
                        <SortableTableHead sortKey="email" currentSort={orphanSortConfig} onSort={orphanRequestSort}>Correo</SortableTableHead>
                        <SortableTableHead sortKey="created_at" currentSort={orphanSortConfig} onSort={orphanRequestSort}>Fecha de registro</SortableTableHead>
                        <TableHead className="text-right">Acciones</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sortedOrphans.map((user: any) => (
                        <TableRow key={user.id}>
                          <TableCell>
                            {user.apellido || ""}{user.apellido && user.nombre ? ", " : ""}{user.nombre || "—"}
                          </TableCell>
                          <TableCell>{user.email}</TableCell>
                          <TableCell>
                            {format(new Date(user.created_at), "dd MMM yyyy, HH:mm", { locale: es })}
                          </TableCell>
                          <TableCell className="text-right">
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="destructive"
                                  size="sm"
                                  className="gap-1"
                                >
                                  <Trash2 className="h-4 w-4" />
                                  Eliminar
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>¿Eliminar usuario huérfano?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Esta acción eliminará permanentemente a <strong>{user.email}</strong> del sistema.
                                    Esta acción no se puede deshacer.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => deleteOrphanUser.mutate(user.id)}
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                  >
                                    Eliminar permanentemente
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {esAdminLegacy && congregacionId && currentUser?.id && (
          <TabsContent value="detalle" className="mt-4">
            <DetalleUsuariosTab
              users={users as any}
              congregacionId={congregacionId}
              congregacionNombre={congregacionActual?.nombre ?? ""}
              currentUserId={currentUser.id}
              roleLabels={ROLE_LABELS}
              perfilesAsignadosMap={perfilesAsignadosMap}
              consentimientoMap={consentimientoMap}
              getParticipanteVinculado={getParticipanteVinculado}
            />
          </TabsContent>
        )}

        <TabsContent value="perfiles" className="mt-4">
          {congregacionId && <PerfilesTab congregacionId={congregacionId} isSuperAdmin={currentUserIsSuperAdmin} />}
        </TabsContent>
      </Tabs>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {selectedUser?.aprobado ? "Gestionar roles" : "Aprobar usuario"}
            </DialogTitle>
            <DialogDescription>
              {selectedUser?.apellido}, {selectedUser?.nombre} ({selectedUser?.email})
            </DialogDescription>
          </DialogHeader>

          {selectedUser?.aprobado ? (
            <div className="space-y-4 py-4">
              <div>
                <h4 className="text-sm font-medium mb-2">Rol actual</h4>
                <div className="flex gap-2 flex-wrap">
                  {selectedUser?.roles.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Sin rol asignado</p>
                  ) : (
                    selectedUser?.roles.map((role) => (
                      <Badge key={role} className={ROLE_COLORS[role]}>
                        {ROLE_LABELS[role]}
                      </Badge>
                    ))
                  )}
                </div>
              </div>

              <div>
                <h4 className="text-sm font-medium mb-2">Cambiar rol</h4>
                <div className="flex gap-2">
                  <Select value={newRole} onValueChange={(v) => setNewRole(v as AppRole)}>
                    <SelectTrigger className="w-[180px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(["admin", "editor", "viewer", "user", "sservicio", "srpublica", "svministerio", "saservicio"] as AppRole[]).map((role) => (
                        <SelectItem key={role} value={role}>
                          {ROLE_LABELS[role]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    onClick={handleUpdateRole}
                    disabled={!newRole || updateRole.isPending}
                  >
                    {updateRole.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      "Guardar"
                    )}
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium">Perfil</Label>
                <p className="text-xs text-muted-foreground">
                  Elige el perfil del usuario. Podrás agregar más perfiles o afinar los permisos luego desde el botón <strong>Permisos</strong>.
                </p>
                <Select value={selectedPerfilId} onValueChange={setSelectedPerfilId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecciona un perfil..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SIN_PERFIL}>
                      <div className="flex flex-col">
                        <span>Sin perfil (sin permisos)</span>
                        <span className="text-xs text-muted-foreground">Aprueba sin permisos. Los configurarás luego.</span>
                      </div>
                    </SelectItem>
                    {[...perfilesSistema, ...perfilesPersonalizados].map((perfil) => (
                      <SelectItem key={perfil.id} value={perfil.id}>
                        <div className="flex flex-col">
                          <span>{perfil.nombre}</span>
                          <span className="text-xs text-muted-foreground">
                            {perfil.descripcion ?? (perfil.es_sistema ? "Perfil del sistema" : "Perfil personalizado")}
                          </span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Selector de participante para vincular */}
              <div className="space-y-2 border-t pt-3">
                <Label className="text-sm font-medium">Vincular con participante</Label>
                {loadingMatch ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Buscando participantes...
                  </div>
                ) : (
                  <>
                    {matchedParticipante && selectedParticipanteForApproval?.id === matchedParticipante.id && (
                      <div className="flex items-center gap-2 p-2 rounded-md bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 text-xs">
                        <Link2 className="h-3.5 w-3.5 text-green-600 dark:text-green-400 shrink-0" />
                        <span className="text-green-700 dark:text-green-300">
                          Coincidencia automática por nombre.
                        </span>
                      </div>
                    )}

                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          role="combobox"
                          className="w-full justify-between h-9 font-normal"
                        >
                          <span className="truncate">
                            {selectedParticipanteForApproval
                              ? `${selectedParticipanteForApproval.apellido}, ${selectedParticipanteForApproval.nombre}`
                              : "Selecciona un participante sin usuario..."}
                          </span>
                          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent
                        className="p-0 w-[--radix-popover-trigger-width]"
                        align="start"
                      >
                        <Command>
                          <CommandInput placeholder="Buscar por nombre o apellido..." />
                          <CommandList>
                            <CommandEmpty>
                              No hay participantes disponibles sin usuario.
                            </CommandEmpty>
                            <CommandGroup>
                              {(participantesSinUsuario as any[]).map((p: any) => {
                                const isSelected = selectedParticipanteForApproval?.id === p.id;
                                return (
                                  <CommandItem
                                    key={p.id}
                                    value={`${p.apellido} ${p.nombre}`}
                                    onSelect={() =>
                                      setSelectedParticipanteForApproval({
                                        id: p.id,
                                        nombre: p.nombre,
                                        apellido: p.apellido,
                                      })
                                    }
                                  >
                                    <Check
                                      className={`mr-2 h-4 w-4 ${
                                        isSelected ? "opacity-100" : "opacity-0"
                                      }`}
                                    />
                                    {p.apellido}, {p.nombre}
                                  </CommandItem>
                                );
                              })}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>


                    <div className="flex items-center justify-between gap-2 pt-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setCrearParticipanteOpen(true)}
                      >
                        + Crear participante nuevo
                      </Button>
                      {selectedParticipanteForApproval ? (
                        <div className="text-xs text-muted-foreground text-right truncate">
                          Seleccionado:{" "}
                          <strong className="text-foreground">
                            {selectedParticipanteForApproval.apellido}, {selectedParticipanteForApproval.nombre}
                          </strong>
                          <button
                            type="button"
                            onClick={() => setSelectedParticipanteForApproval(null)}
                            className="ml-2 text-destructive hover:underline"
                          >
                            quitar
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Sin selección — se aprobará sin vincular
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancelar
            </Button>
            {!selectedUser?.aprobado && (
              <Button
                onClick={handleConfirmApproval}
                disabled={!newRole || approveUser.isPending}
              >
                {approveUser.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : null}
                Aprobar y Asignar Rol
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de detalle de usuario aprobado */}
      <Dialog open={userDetailOpen} onOpenChange={setUserDetailOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Detalle de Usuario</DialogTitle>
            <DialogDescription>
              {detailUser?.apellido}, {detailUser?.nombre}
            </DialogDescription>
          </DialogHeader>
          {detailUser && (() => {
            const participante = getParticipanteVinculado(detailUser.id);
            return (
              <div className="space-y-4 py-2">
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <Label className="text-muted-foreground">Correo</Label>
                    <p className="font-medium">{detailUser.email}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Roles</Label>
                    <div className="flex flex-wrap gap-1 mt-1 items-center">
                      {(() => {
                        const asignados = perfilesAsignadosMap.get(detailUser.id);
                        if (asignados && asignados.length > 0) {
                          return asignados.map((p) => (
                            <Badge
                              key={p.perfil_id}
                              style={{ background: p.color ?? undefined }}
                              className="text-white"
                            >
                              {p.nombre}
                            </Badge>
                          ));
                        }
                        // Fallback: rol principal
                        return detailUser.roles.map((role) => (
                          <Badge key={role} className={ROLE_COLORS[role]}>
                            {ROLE_LABELS[role]}
                          </Badge>
                        ));
                      })()}
                    </div>
                  </div>
                  {detailUser.fecha_aprobacion && (
                    <div>
                      <Label className="text-muted-foreground">Aprobado el</Label>
                      <p className="font-medium">
                        {format(new Date(detailUser.fecha_aprobacion), "dd MMM yyyy", { locale: es })}
                      </p>
                    </div>
                  )}
                  {isCongregationAdmin && (
                    <div>
                      <Label className="text-muted-foreground">Consentimiento de datos</Label>
                      {(() => {
                        const c = consentimientoMap.get(detailUser.id);
                        if (!c) return <p className="font-medium text-destructive">Pendiente</p>;
                        if (c.vigente) {
                          return (
                            <p className="font-medium">
                              Firmado el {format(new Date(c.aceptadoAt), "dd MMM yyyy, HH:mm", { locale: es })}
                              <span className="block text-xs font-normal text-muted-foreground">Versión {c.version}</span>
                            </p>
                          );
                        }
                        return (
                          <p className="font-medium text-destructive">
                            Retirado el {format(new Date(c.revocadoAt ?? c.aceptadoAt), "dd MMM yyyy, HH:mm", { locale: es })}
                            <span className="block text-xs font-normal text-muted-foreground">Versión {c.version}</span>
                          </p>
                        );
                      })()}
                    </div>
                  )}
                </div>

                <div className="border-t pt-4">
                  <Label className="text-muted-foreground mb-2 block">Participante vinculado</Label>
                  {participante ? (
                    <div className="flex items-center gap-2 p-3 rounded-md bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800">
                      <Link2 className="h-4 w-4 text-green-600 dark:text-green-400 shrink-0" />
                      <span className="text-sm font-medium">
                        {(participante as any).nombre} {(participante as any).apellido}
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 p-3 rounded-md bg-muted border">
                        <Link2Off className="h-4 w-4 text-muted-foreground shrink-0" />
                        <p className="text-sm text-muted-foreground">Sin participante vinculado</p>
                      </div>
                      {participantesSinUsuario.length > 0 ? (
                        <div className="flex gap-2">
                          <Select value={linkParticipanteId} onValueChange={setLinkParticipanteId}>
                            <SelectTrigger className="flex-1">
                              <SelectValue placeholder="Seleccionar participante..." />
                            </SelectTrigger>
                            <SelectContent>
                              {participantesSinUsuario.map((p: any) => (
                                <SelectItem key={p.id} value={p.id}>
                                  {p.apellido}, {p.nombre}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Button
                            size="sm"
                            disabled={!linkParticipanteId}
                            onClick={() => vincularUsuarioParticipante(detailUser.id, linkParticipanteId)}
                          >
                            <Link2 className="h-4 w-4 mr-1" />
                            Vincular
                          </Button>
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">No hay participantes disponibles para vincular.</p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
          {detailUser && (
            <DialogFooter className="pt-2">
              <Button
                onClick={() => {
                  setPermisosUser(detailUser);
                  setUserDetailOpen(false);
                }}
                className="border-2 border-primary bg-primary text-primary-foreground hover:bg-primary/90 shadow-md font-semibold"
              >
                <Shield className="h-4 w-4 mr-2" />
                Gestionar permisos
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      <PermisosModal
        open={!!permisosUser}
        onOpenChange={(o) => { if (!o) { setPermisosUser(null); setActiveTab(tabAlAbrirModal); } }}
        userId={permisosUser?.id ?? null}
        userLabel={
          permisosUser
            ? `${[permisosUser.apellido, permisosUser.nombre].filter(Boolean).join(", ")}`
            : undefined
        }
        userEmail={permisosUser?.email}
        userRoles={permisosUser?.roles ?? []}
      />

      {congregacionId && (
        <PermisosModal
          open={adminPerfilesOpen}
          onOpenChange={setAdminPerfilesOpen}
          userId={null}
        />
      )}

      <CrearParticipanteRapidoModal
        open={crearParticipanteOpen}
        onOpenChange={setCrearParticipanteOpen}
        initialNombre={selectedUser?.nombre ?? ""}
        initialApellido={selectedUser?.apellido ?? ""}
        onCreated={async (nuevoId) => {
          await queryClient.invalidateQueries({ queryKey: ["participantes"] });
          await queryClient.invalidateQueries({ queryKey: ["todos-participantes-usuarios"] });
          await queryClient.invalidateQueries({ queryKey: ["participantes-sin-usuario"] });
          setSelectedParticipanteForApproval({
            id: nuevoId,
            nombre: selectedUser?.nombre ?? "",
            apellido: selectedUser?.apellido ?? "",
          });
          setCrearParticipanteOpen(false);
        }}
      />
    </div>
  );
}