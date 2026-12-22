import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuthContext } from "@/contexts/AuthProvider";
import { useCongregacion } from "@/contexts/CongregacionContext";
import { AppRole } from "@/hooks/useAuth";
import { Input } from "@/components/ui/input";
import { useTableSort } from "@/hooks/useTableSort";
import { useToast } from "@/hooks/use-toast";
import { FileSpreadsheet, Loader2, Search, Shield, UserCog, UserCheck, UserX, Clock, AlertTriangle } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PermisosModal } from "@/components/usuarios/PermisosModal";
import { CrearParticipanteRapidoModal } from "@/components/participantes/CrearParticipanteRapidoModal";
import { PerfilesTab } from "@/components/usuarios/PerfilesTab";
import { DetalleUsuariosTab } from "@/components/usuarios/DetalleUsuariosTab";
import { usePerfilesAsignadosCongregacion } from "@/hooks/usePerfilesAsignados";
import { usePermisos } from "@/hooks/usePermisos";
import { ROLE_LABELS, type UserWithRoles } from "./usuarios/comunes";
import { PendientesTab } from "./usuarios/PendientesTab";
import { AprobadosTab } from "./usuarios/AprobadosTab";
import { InactivosTab } from "./usuarios/InactivosTab";
import { HuerfanosTab } from "./usuarios/HuerfanosTab";
import { AprobarUsuarioDialog } from "./usuarios/AprobarUsuarioDialog";
import { DetalleUsuarioDialog } from "./usuarios/DetalleUsuarioDialog";
import { useAccionesUsuario } from "./usuarios/useAccionesUsuario";
import { useAprobacion } from "./usuarios/useAprobacion";

export default function Usuarios() {
  const { isSuperAdmin, user: currentUser } = useAuthContext();
  const { congregacionActual } = useCongregacion();
  const congregacionId = congregacionActual?.id;
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  // Se recuerda la pestaña: al cambiar permisos la página puede volver a montarse
  // y no debe mandar al usuario de vuelta a "Aprobados".
  const [activeTab, setActiveTabState] = useState(() => {
    try { return sessionStorage.getItem("usuarios-tab") || "aprobados"; } catch { return "aprobados"; }
  });
  const setActiveTab = (tab: string) => {
    setActiveTabState(tab);
    try { sessionStorage.setItem("usuarios-tab", tab); } catch { /* sin almacenamiento */ }
  };
  const [userDetailOpen, setUserDetailOpen] = useState(false);
  const [detailUser, setDetailUser] = useState<UserWithRoles | null>(null);
  const [permisosUser, setPermisosUser] = useState<UserWithRoles | null>(null);
  const [adminPerfilesOpen, setAdminPerfilesOpen] = useState(false);
  const [linkParticipanteId, setLinkParticipanteId] = useState<string>("");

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
  const { rejectUser, deleteUser, inactivarUsuario, activarUsuario, deleteOrphanUser, resetUserPassword } =
    useAccionesUsuario(congregacionId, refetchOrphans);
  const aprobacion = useAprobacion();
  const { selectedUser, crearParticipanteOpen, setCrearParticipanteOpen, setSelectedParticipanteForApproval, handleApproveUser } = aprobacion;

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
  const [tabAlAbrirModal, setTabAlAbrirModal] = useState<string>("aprobados");

  const handleManageRoles = (user: UserWithRoles) => {
    setTabAlAbrirModal(activeTab);
    setPermisosUser(user);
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
        <PendientesTab
          isLoading={isLoading}
          sortedPending={sortedPending}
          pendingSortConfig={pendingSortConfig}
          pendingRequestSort={pendingRequestSort}
          handleApproveUser={handleApproveUser}
          rejectUser={rejectUser}
        />

        <AprobadosTab
          isLoading={isLoading}
          sortedApproved={sortedApproved}
          approvedSortConfig={approvedSortConfig}
          approvedRequestSort={approvedRequestSort}
          congregacionId={congregacionId}
          currentUserId={currentUser?.id}
          userParticipanteMap={userParticipanteMap}
          perfilesAsignadosMap={perfilesAsignadosMap}
          consentimientoMap={consentimientoMap}
          setAdminPerfilesOpen={setAdminPerfilesOpen}
          handleOpenUserDetail={handleOpenUserDetail}
          handleManageRoles={handleManageRoles}
          resetUserPassword={resetUserPassword}
          inactivarUsuario={inactivarUsuario}
          deleteUser={deleteUser}
        />

        <InactivosTab
          inactiveUsers={inactiveUsers}
          sortedInactive={sortedInactive}
          inactiveSortConfig={inactiveSortConfig}
          inactiveRequestSort={inactiveRequestSort}
          currentUserId={currentUser?.id}
          activarUsuario={activarUsuario}
          deleteUser={deleteUser}
        />

        {currentUserIsSuperAdmin && (
          <HuerfanosTab
            loadingOrphans={loadingOrphans}
            sortedOrphans={sortedOrphans}
            orphanSortConfig={orphanSortConfig}
            orphanRequestSort={orphanRequestSort}
            deleteOrphanUser={deleteOrphanUser}
          />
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

      <AprobarUsuarioDialog aprobacion={aprobacion} participantesSinUsuario={participantesSinUsuario} />

      {/* Modal de detalle de usuario aprobado */}
      <DetalleUsuarioDialog
        userDetailOpen={userDetailOpen}
        setUserDetailOpen={setUserDetailOpen}
        detailUser={detailUser}
        getParticipanteVinculado={getParticipanteVinculado}
        perfilesAsignadosMap={perfilesAsignadosMap}
        consentimientoMap={consentimientoMap}
        isCongregationAdmin={isCongregationAdmin}
        participantesSinUsuario={participantesSinUsuario}
        linkParticipanteId={linkParticipanteId}
        setLinkParticipanteId={setLinkParticipanteId}
        vincularUsuarioParticipante={vincularUsuarioParticipante}
        setPermisosUser={setPermisosUser}
      />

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
