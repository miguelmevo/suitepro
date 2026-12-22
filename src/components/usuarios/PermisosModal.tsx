import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCongregacion } from "@/contexts/CongregacionContext";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Loader2, Plus, ChevronRight, Save, Pencil, Shield, Users } from "lucide-react";
import { PerfilPermisoDialog } from "./PerfilPermisoDialog";
import { UsuariosDePerfilDialog } from "./UsuariosDePerfilDialog";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ACCIONES,
  AccionPermiso,
  MODULOS,
  MODULOS_SOLO_VER,
  ModuloPermiso,
  PermisoFila,
  ajustarPublicacion,
  esAccion,
} from "@/lib/permisos";
import { AppRole } from "@/hooks/useAuth";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { PerfilPermiso, usePerfilesPermisos } from "@/hooks/usePerfilesPermisos";
import { useAuthContext } from "@/contexts/AuthProvider";
import { usePerfilesAsignados } from "@/hooks/usePerfilesAsignados";

// Prioridad de app_role: define el rol principal cuando hay múltiples perfiles de sistema seleccionados
const ROLE_PRIORITY: AppRole[] = [
  "admin", "editor", "viewer", "sservicio", "srpublica", "svministerio", "saservicio", "user",
];

type Estado = Record<ModuloPermiso, Record<AccionPermiso, boolean>>;
const ACCIONES_IDS: AccionPermiso[] = ["ver", "crear", "editar", "eliminar"];

function emptyEstado(): Estado {
  const e = {} as Estado;
  for (const m of MODULOS) e[m.id] = { ver: false, crear: false, editar: false, eliminar: false };
  return e;
}

function mergeIntoEstado(
  base: Estado,
  permisos: Partial<Record<string, Partial<Record<AccionPermiso, boolean>>>>,
): Estado {
  const result = { ...base };
  for (const [mod, p] of Object.entries(permisos)) {
    const m = mod as ModuloPermiso;
    if (result[m] && p) {
      result[m] = {
        ver: result[m].ver || (p.ver ?? false),
        crear: result[m].crear || (p.crear ?? false),
        editar: result[m].editar || (p.editar ?? false),
        eliminar: result[m].eliminar || (p.eliminar ?? false),
      };
    }
  }
  return result;
}

function initials(label: string) {
  return label.split(/[\s,]+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
}

interface PermisosModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string | null;
  userLabel?: string;
  userEmail?: string;
  userRoles?: AppRole[];
}

export function PermisosModal({
  open,
  onOpenChange,
  userId,
  userLabel,
  userEmail,
}: PermisosModalProps) {
  const { congregacionActual } = useCongregacion();
  const congregacionId = congregacionActual?.id ?? null;
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { perfilesSistema, perfiles, crear: crearPerfil, isLoading: loadingPerfiles } = usePerfilesPermisos(congregacionId);
  const { perfilesAsignados, isFetching: cargandoAsignados, guardar: guardarPerfilesAsignados } = usePerfilesAsignados(userId, congregacionId);

  const { user: usuarioActual, roles: misRoles } = useAuthContext();
  const soySuperAdmin = misRoles.includes("super_admin");
  const [estado, setEstado] = useState<Estado>(() => emptyEstado());
  const [rolPrincipal, setRolPrincipal] = useState<AppRole>("user");
  // IDs unificados: puede ser un perfil de sistema o uno personalizado
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeTab, setActiveTab] = useState("roles");
  // La ventana se rellena UNA sola vez al abrirse: después manda lo que marque el usuario
  // (así se puede dejar sin ningún perfil y "Aplicar" no reinicia la pantalla).
  const [listo, setListo] = useState(false);
  const [showSavePerfil, setShowSavePerfil] = useState(false);
  const [nombreNuevoPerfil, setNombreNuevoPerfil] = useState("");
  const [savingPerfil, setSavingPerfil] = useState(false);
  // Perfil personalizado que se está editando (nombre + permisos) desde el
  // lápiz de su tarjeta. Los perfiles de sistema (es_sistema) no lo tienen.
  const [editandoPerfil, setEditandoPerfil] = useState<PerfilPermiso | null>(null);
  const [verUsuariosDe, setVerUsuariosDe] = useState<PerfilPermiso | null>(null);
  const [creandoPerfilOpen, setCreandoPerfilOpen] = useState(false);

  // Sin userId es "administración de perfiles" general (botón "Perfiles" en
  // Usuarios): sólo se listan/crean/editan perfiles, no se asigna nada a
  // nadie, así que se ocultan la selección, "Roles activos" y Guardar.
  const modoAdmin = !userId;

  const { data: rolActual, isFetching: cargandoRol } = useQuery({
    queryKey: ["rol-usuario-congregacion", userId, congregacionId],
    enabled: open && !!userId && !!congregacionId,
    queryFn: async (): Promise<AppRole> => {
      const { data } = await supabase
        .from("usuarios_congregacion")
        .select("rol")
        .eq("user_id", userId!)
        .eq("congregacion_id", congregacionId!)
        .eq("activo", true)
        .maybeSingle();
      return (data?.rol ?? "user") as AppRole;
    },
  });

  const { data: atribuciones } = useQuery({
    queryKey: ["atribuciones-admin", userId, congregacionId],
    enabled: open && !!userId && !!congregacionId,
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("atribuciones_admin", {
        _congregacion_id: congregacionId,
        _target_user_id: userId,
      });
      if (error) throw error;
      return data as { puede_dar: boolean; puede_quitar: boolean; hay_otro_admin: boolean };
    },
  });

  const { data: filas, isLoading, isFetching: cargandoFilas } = useQuery({
    queryKey: ["permisos-usuario", userId, congregacionId],
    enabled: open && !!userId && !!congregacionId,
    queryFn: async (): Promise<PermisoFila[]> => {
      const { data, error } = await supabase
        .from("permisos_usuario_congregacion" as any)
        .select("modulo, puede_ver, puede_crear, puede_editar, puede_eliminar")
        .eq("user_id", userId!)
        .eq("congregacion_id", congregacionId!);
      if (error) throw error;
      return (data ?? []) as unknown as PermisoFila[];
    },
  });

  useEffect(() => {
    if (!open) {
      setListo(false);
      setActiveTab("roles");
      setShowSavePerfil(false);
      setNombreNuevoPerfil("");
      return;
    }
    if (listo || !userId || !filas || !rolActual || loadingPerfiles) return;
    if (cargandoFilas || cargandoRol || cargandoAsignados) return;

    const e = emptyEstado();
    for (const f of filas) {
      if (e[f.modulo as ModuloPermiso]) {
        e[f.modulo as ModuloPermiso] = {
          ver: f.puede_ver,
          crear: f.puede_crear,
          editar: f.puede_editar,
          eliminar: f.puede_eliminar,
        };
      }
    }
    setEstado(e);
    setRolPrincipal(rolActual);
    // Perfiles asignados; si no tiene ninguno guardado, el que corresponde a su rol principal.
    const delRol = perfilesSistema.find((p) => p.app_role === rolActual);
    setSelectedIds(new Set(
      perfilesAsignados.length > 0 ? perfilesAsignados.map((p) => p.perfil_id) : delRol ? [delRol.id] : [],
    ));
    setListo(true);
  }, [open, listo, userId, filas, rolActual, loadingPerfiles, cargandoFilas, cargandoRol, cargandoAsignados, perfilesAsignados, perfilesSistema]);

  const derivarRolDesdeSeleccion = (ids: Set<string>): AppRole => {
    // Busca el perfil de sistema de mayor prioridad en la selección
    for (const role of ROLE_PRIORITY) {
      const found = perfilesSistema.find((p) => ids.has(p.id) && p.app_role === role);
      if (found) return role as AppRole;
    }
    return "user";
  };

  /** Permisos que dan juntos los perfiles indicados. */
  const estadoDePerfiles = (ids: Set<string>) => {
    let e = emptyEstado();
    for (const p of [...perfilesSistema, ...perfiles]) {
      if (ids.has(p.id)) e = mergeIntoEstado(e, p.permisos);
    }
    return e;
  };

  const togglePerfil = (perfil: PerfilPermiso) => {
    const quitando = selectedIds.has(perfil.id);
    const esPerfilAdmin = perfil.app_role === "admin";
    if (quitando && esPerfilAdmin && rolActual === "admin" && !atribuciones?.hay_otro_admin) {
      toast({
        title: "No se puede quitar",
        description: "Primero asigna el rol de Administrador a otro usuario para poder quitar este.",
        variant: "destructive",
        duration: 3000,
      });
      return;
    }
    const next = new Set(selectedIds);
    if (quitando) next.delete(perfil.id);
    else next.add(perfil.id);

    // Lo marcado a mano (fuera de todo rol) se conserva; al quitar Administrador no.
    const antes = estadoDePerfiles(selectedIds);
    const nuevo = estadoDePerfiles(next);
    if (!(quitando && esPerfilAdmin)) {
      for (const m of MODULOS) {
        for (const a of ACCIONES_IDS) {
          if (estado[m.id][a] && !antes[m.id][a]) nuevo[m.id] = { ...nuevo[m.id], [a]: true, ver: true };
        }
      }
    }
    setSelectedIds(next);
    setEstado(nuevo);
    setRolPrincipal(derivarRolDesdeSeleccion(next));
  };

  // Al editar granularmente, activar solo el perfil "Usuario" (personalizable)
  const activarModoUsuario = () => {
    const usuarioPerfil = perfilesSistema.find((p) => p.app_role === "user");
    if (usuarioPerfil) {
      setSelectedIds(new Set([usuarioPerfil.id]));
      setRolPrincipal("user");
    }
  };

  const toggle = (m: ModuloPermiso, a: AccionPermiso, value: boolean) => {
    setEstado((prev) => {
      const next = { ...prev, [m]: { ...prev[m], [a]: value } };
      if (a !== "ver" && value) next[m].ver = true;
      if (a === "ver" && !value) next[m] = { ver: false, crear: false, editar: false, eliminar: false };
      return ajustarPublicacion(prev, next);
    });
    activarModoUsuario();
  };

  const grupos = useMemo(() => {
    const map = new Map<string, typeof MODULOS>();
    for (const m of MODULOS) {
      const arr = map.get(m.grupo) ?? [];
      arr.push(m);
      map.set(m.grupo, arr);
    }
    return Array.from(map.entries());
  }, []);

  const handleSavePerfil = async () => {
    if (!nombreNuevoPerfil.trim() || !congregacionId) return;
    setSavingPerfil(true);
    try {
      const permisos: Record<string, Record<string, boolean>> = {};
      for (const m of MODULOS) {
        const s = estado[m.id];
        if (s.ver || s.crear || s.editar || s.eliminar) permisos[m.id] = s;
      }
      await crearPerfil.mutateAsync({ nombre: nombreNuevoPerfil.trim(), descripcion: null, icono: "users", permisos });
      toast({ title: "Perfil guardado" });
      setShowSavePerfil(false);
      setNombreNuevoPerfil("");
    } catch (e: any) {
      toast({ title: "Error al guardar perfil", description: e.message, variant: "destructive" });
    } finally {
      setSavingPerfil(false);
    }
  };

  // Un administrador tiene siempre todos los roles (también los que se creen después):
  // se muestran marcados y en gris. Solo el super admin puede quitar el rol de Administrador.
  const perfilAdmin = perfilesSistema.find((p) => p.app_role === "admin");
  const esAdmin = !modoAdmin && !!perfilAdmin && selectedIds.has(perfilAdmin.id);
  const esPropio = !!userId && userId === usuarioActual?.id;
  const estadoVisible = useMemo(() => {
    if (!esAdmin) return estado;
    const e = emptyEstado();
    for (const m of MODULOS) {
      e[m.id] = MODULOS_SOLO_VER.has(m.id)
        ? { ver: true, crear: false, editar: false, eliminar: false }
        : { ver: true, crear: true, editar: true, eliminar: true };
    }
    return e;
  }, [esAdmin, estado]);
  // Nadie puede quitarse a sí mismo todos sus roles.
  const sinRolesPropios =
    !soySuperAdmin && esPropio && !esAdmin &&
    !(rolActual === "admin" && !!atribuciones?.hay_otro_admin) &&
    MODULOS.every((m) => !Object.values(estado[m.id]).some(Boolean));

  // Administrador que cambia su propio rol: al guardar vuelve a Inicio con sus nuevos roles.
  const cambiaMiRol = !soySuperAdmin && esPropio && !!rolActual && (rolActual === "admin") !== esAdmin;
  const [confirmar, setConfirmar] = useState<{ cerrar: boolean } | null>(null);
  const pedirGuardar = (cerrar: boolean) => {
    if (cambiaMiRol && rolActual === "admin") setConfirmar({ cerrar });
    else guardar.mutate({ cerrar });
  };

  const guardar = useMutation({
    mutationFn: async (_opciones: { cerrar: boolean }) => {
      if (!userId || !congregacionId) throw new Error("Datos incompletos");

      const rows = MODULOS.filter((m) => {
        const s = estadoVisible[m.id];
        return s.ver || s.crear || s.editar || s.eliminar;
      }).map((m) => ({
        modulo: m.id,
        puede_ver: estadoVisible[m.id].ver,
        puede_crear: estadoVisible[m.id].crear,
        puede_editar: estadoVisible[m.id].editar,
        puede_eliminar: estadoVisible[m.id].eliminar,
      }));

      // Borra las filas anteriores e inserta las nuevas en una sola
      // transacción (RPC atómica): si algo falla, no se pierde nada.
      const { error: permisosError } = await (supabase.rpc as any)("guardar_permisos_usuario", {
        _target_user_id: userId,
        _congregacion_id: congregacionId,
        _rows: rows,
      });
      if (permisosError) throw permisosError;

      // Guardar perfiles asignados
      await guardarPerfilesAsignados.mutateAsync(Array.from(selectedIds));

      // El rol principal va al final: quien se asigna Administrador ya no podría guardar lo anterior.
      const { error: rolError } = await supabase
        .from("usuarios_congregacion")
        .update({ rol: rolPrincipal })
        .eq("user_id", userId)
        .eq("congregacion_id", congregacionId);
      if (rolError) throw rolError;
    },
    onSuccess: (_data, { cerrar }) => {
      if (cambiaMiRol) {
        // Se recarga toda la aplicación para que no quede nada con los permisos anteriores.
        sessionStorage.setItem("roles-cambiaron", "1");
        window.location.assign("/" + window.location.search);
        return;
      }
      toast({ title: "Permisos guardados" });
      queryClient.invalidateQueries({ queryKey: ["permisos-usuario", userId, congregacionId] });
      queryClient.invalidateQueries({ queryKey: ["rol-usuario-congregacion", userId, congregacionId] });
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["mis-permisos"] });
      queryClient.invalidateQueries({ queryKey: ["atribuciones-admin"] });
      if (cerrar) onOpenChange(false);
    },
    onError: (e: Error) => {
      toast({ title: "Error al guardar", description: e.message, variant: "destructive" });
    },
  });

  // Con Administrador basta mostrar ese rol: ya incluye todo lo demás.
  const activePerfiles = esAdmin && perfilAdmin
    ? [perfilAdmin]
    : [
        ...perfilesSistema.filter((p) => selectedIds.has(p.id)),
        ...perfiles.filter((p) => selectedIds.has(p.id)),
      ];

  const COLOR_ADICIONAL = "#9ca3af";
  const concede = (p: PerfilPermiso, m: ModuloPermiso, a: AccionPermiso) => !!p.permisos?.[m]?.[a];
  const origen = (m: ModuloPermiso, a: AccionPermiso) => activePerfiles.filter((p) => concede(p, m, a));
  // Casillas marcadas que ningún rol activo incluye.
  const adicionales = esAdmin
    ? 0
    : MODULOS.reduce((n, m) => n + ACCIONES_IDS.filter((a) => estadoVisible[m.id][a] && origen(m.id, a).length === 0).length, 0);
  // El rol incluye algo que está desmarcado.
  const modificado = (p: PerfilPermiso) =>
    !esAdmin && MODULOS.some((m) => ACCIONES_IDS.some((a) => concede(p, m.id, a) && !estadoVisible[m.id][a]));

  const renderPerfilCard = (p: PerfilPermiso) => {
    const selected = esAdmin || selectedIds.has(p.id);
    const esPerfilAdmin = p.app_role === "admin";
    const bloqueado = !modoAdmin && (esPerfilAdmin
      ? !(selected ? atribuciones?.puede_quitar : atribuciones?.puede_dar)
      : esAdmin);
    const motivo = esPerfilAdmin
        ? "No tienes permiso para cambiar el rol de Administrador"
        : "El Administrador tiene siempre todos los roles";
    return (
      <button
        key={p.id}
        type="button"
        onClick={modoAdmin || bloqueado ? undefined : () => togglePerfil(p)}
        aria-disabled={bloqueado}
        title={bloqueado ? motivo : undefined}
        className={`flex items-center gap-2.5 border rounded-lg px-3 py-2 text-left transition-colors w-full ${
          bloqueado ? "opacity-50 grayscale cursor-not-allowed" : modoAdmin ? "cursor-default" : ""
        } ${
          selected
            ? "border-primary/40 bg-primary/5"
            : "border-border hover:border-muted-foreground/30 hover:bg-muted/30"
        }`}
      >
        <div
          className="w-2 h-2 rounded-full shrink-0"
          style={{ background: p.color ?? "#94a3b8" }}
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1">
            <p className="text-xs font-medium leading-tight truncate">{p.nombre}</p>
            {/* Solo en la administración de perfiles: quién tiene este perfil. */}
            {modoAdmin && (
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  setVerUsuariosDe(p);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.stopPropagation();
                    setVerUsuariosDe(p);
                  }
                }}
                className="shrink-0 text-muted-foreground/50 hover:text-muted-foreground transition-colors"
                title="Ver usuarios con este perfil"
              >
                <Users className="h-3 w-3" />
              </span>
            )}
            {/* Solo los perfiles personalizados se pueden editar; Administrador
                y el resto de los de sistema quedan protegidos. */}
            {!p.es_sistema && (
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  setEditandoPerfil(p);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.stopPropagation();
                    setEditandoPerfil(p);
                  }
                }}
                className="shrink-0 text-muted-foreground/50 hover:text-muted-foreground transition-colors"
                title="Editar perfil"
              >
                <Pencil className="h-3 w-3" />
              </span>
            )}
          </div>
          <p className="text-[10px] text-muted-foreground truncate">
            {p.descripcion ?? (p.es_sistema ? "Perfil del sistema" : "Perfil personalizado")}
          </p>
        </div>
        {!modoAdmin && (
          <div
            className={`w-3.5 h-3.5 rounded border shrink-0 flex items-center justify-center ${
              selected ? "bg-primary border-primary" : "border-muted-foreground/30"
            }`}
          >
            {selected && <span className="text-[8px] text-white font-bold leading-none">✓</span>}
          </div>
        )}
      </button>
    );
  };

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl h-[80vh] flex flex-col p-0 gap-0 overflow-hidden">
        {/* Header */}
        <DialogHeader className="px-5 pt-4 pb-3 border-b shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center text-sm font-semibold shrink-0">
              {modoAdmin ? <Shield className="h-4 w-4" /> : initials(userLabel ?? "U")}
            </div>
            <div className="flex-1 min-w-0">
              {modoAdmin ? (
                <DialogTitle className="text-sm leading-tight">Administración de roles y perfiles</DialogTitle>
              ) : (
                <>
                  <DialogTitle className="text-sm leading-tight">{userLabel}</DialogTitle>
                  <p className="text-xs text-muted-foreground">{userEmail}</p>
                </>
              )}
            </div>
          </div>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col overflow-hidden">
          {/* En modo admin sólo existe la lista de perfiles: no hay a quién
              asignarle permisos granulares. */}
          {!modoAdmin && (
          <TabsList className="w-full rounded-none border-b bg-muted/20 h-9 shrink-0 px-0 justify-start gap-0 p-0">
            <TabsTrigger
              value="roles"
              className="rounded-none h-full border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-5 text-xs"
            >
              Roles
            </TabsTrigger>
            <TabsTrigger
              value="individual"
              className="rounded-none h-full border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-5 text-xs"
            >
              Permisos granulares
            </TabsTrigger>
          </TabsList>
          )}

          {/* Roles activos: fijos arriba para verlos sin hacer scroll. */}
          {!modoAdmin && listo && (
            <div className="shrink-0 border-b bg-muted/20 px-5 py-2 flex flex-wrap items-center gap-1.5 max-h-20 overflow-y-auto">
              <span className="text-[10px] font-medium text-muted-foreground">Roles activos:</span>
              {activePerfiles.length === 0 ? (
                <span className="text-[10px] text-muted-foreground italic">Sin roles asignados</span>
              ) : (
                activePerfiles.map((p) => (
                  <Badge key={p.id} style={{ background: p.color ?? undefined }} className="text-[10px] py-0 px-2 text-white">
                    {p.nombre}{modificado(p) && " (modificado)"}
                  </Badge>
                ))
              )}
              {adicionales > 0 && (
                <Badge style={{ background: COLOR_ADICIONAL }} className="text-[10px] py-0 px-2 text-white">
                  Adicional ({adicionales})
                </Badge>
              )}
            </div>
          )}

          {/* TAB: Roles */}
          <TabsContent value="roles" className="flex-1 overflow-y-auto px-5 py-4 mt-0 space-y-4">
            {/* Roles predefinidos del sistema */}
            <div>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                Roles predefinidos
              </p>
              {loadingPerfiles ? (
                <p className="text-xs text-muted-foreground">Cargando roles...</p>
              ) : perfilesSistema.length === 0 ? (
                <p className="text-xs text-muted-foreground">No hay roles predefinidos.</p>
              ) : (
                <div className="grid grid-cols-2 gap-1.5">
                  {perfilesSistema.map(renderPerfilCard)}
                </div>
              )}
            </div>

            {/* Perfiles personalizados de la congregación */}
            <div>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                Perfiles personalizados
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {perfiles.map(renderPerfilCard)}
                <button
                  type="button"
                  onClick={() => (modoAdmin ? setCreandoPerfilOpen(true) : setActiveTab("individual"))}
                  className="flex items-center gap-2 border border-dashed rounded-lg px-3 py-2 text-muted-foreground hover:border-muted-foreground/40 hover:bg-muted/20 transition-colors"
                >
                  <Plus className="h-3 w-3" />
                  <span className="text-xs">Nuevo perfil</span>
                </button>
              </div>
            </div>
          </TabsContent>

          {/* TAB: Permisos granulares */}
          <TabsContent value="individual" className="flex-1 overflow-y-auto px-5 py-3 mt-0">
            {isLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              </div>
            ) : (
              <>
                {/* Barra de acciones rápidas + guardar como perfil */}
                <div className="flex flex-wrap items-center gap-1.5 mb-3">
                  <Button
                    type="button"
                    disabled={esAdmin}
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => {
                      const e = emptyEstado();
                      for (const m of MODULOS) e[m.id] = { ver: !esAccion(m.id), crear: false, editar: false, eliminar: false };
                      setEstado(e);
                      activarModoUsuario();
                    }}
                  >
                    Solo lectura
                  </Button>
                  <Button
                    type="button"
                    disabled={esAdmin}
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => {
                      const e = emptyEstado();
                      for (const m of MODULOS) {
                        e[m.id] = MODULOS_SOLO_VER.has(m.id)
                          ? { ver: true, crear: false, editar: false, eliminar: false }
                          : { ver: true, crear: true, editar: true, eliminar: true };
                      }
                      setEstado(e);
                      activarModoUsuario();
                    }}
                  >
                    Acceso total
                  </Button>
                  <Button
                    type="button"
                    disabled={esAdmin}
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => { setEstado(emptyEstado()); activarModoUsuario(); }}
                  >
                    Limpiar
                  </Button>

                  <div className="ml-auto flex items-center gap-1.5">
                    {showSavePerfil ? (
                      <>
                        <Input
                          value={nombreNuevoPerfil}
                          onChange={(e) => setNombreNuevoPerfil(e.target.value)}
                          placeholder="Nombre del perfil"
                          className="h-7 text-xs w-36"
                          onKeyDown={(e) => e.key === "Enter" && handleSavePerfil()}
                          autoFocus
                        />
                        <Button
                          size="sm"
                          className="h-7 text-xs"
                          onClick={handleSavePerfil}
                          disabled={!nombreNuevoPerfil.trim() || savingPerfil}
                        >
                          {savingPerfil ? <Loader2 className="h-3 w-3 animate-spin" /> : "Guardar"}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 text-xs px-2"
                          onClick={() => { setShowSavePerfil(false); setNombreNuevoPerfil(""); }}
                        >
                          ✕
                        </Button>
                      </>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs gap-1"
                        onClick={() => setShowSavePerfil(true)}
                      >
                        <Save className="h-3 w-3" />
                        Guardar como perfil
                      </Button>
                    )}
                  </div>
                </div>

                {/* Matriz de permisos */}
                <div className="space-y-3">
                  {grupos.map(([grupo, modulos]) => {
                    const getGroupState = (a: AccionPermiso): boolean | "indeterminate" => {
                      const applicable = modulos.filter(
                        (m) => !(MODULOS_SOLO_VER.has(m.id) && a !== "ver"),
                      );
                      if (applicable.length === 0) return false;
                      const count = applicable.filter((m) => estadoVisible[m.id][a]).length;
                      if (count === 0) return false;
                      if (count === applicable.length) return true;
                      return "indeterminate";
                    };
                    const toggleGroup = (a: AccionPermiso, value: boolean) => {
                      setEstado((prev) => {
                        const next = { ...prev };
                        for (const m of modulos) {
                          if (MODULOS_SOLO_VER.has(m.id) && a !== "ver") continue;
                          const row = { ...next[m.id], [a]: value };
                          if (a !== "ver" && value) row.ver = true;
                          if (a === "ver" && !value) {
                            row.crear = false;
                            row.editar = false;
                            row.eliminar = false;
                          }
                          next[m.id] = row;
                        }
                        return ajustarPublicacion(prev, next);
                      });
                    };
                    return (
                      <div key={grupo} className="border rounded-md overflow-hidden">
                        <div className="bg-muted px-3 py-1.5 text-xs font-semibold">{grupo}</div>
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="border-b text-muted-foreground">
                              <th className="text-left px-3 py-1 font-medium">Módulo</th>
                              {ACCIONES.map((a) => (
                                <th key={a.id} className="px-2 py-1 font-medium w-14 text-center">
                                  <div className="flex flex-col items-center gap-0.5">
                                    <span>{a.label}</span>
                                    <Checkbox
                                      checked={getGroupState(a.id)}
                                      onCheckedChange={(v) => toggleGroup(a.id, v === true)}
                                      disabled={esAdmin}
                                      className="h-3 w-3"
                                    />
                                  </div>
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {modulos.map((m) => {
                              const soloVer = MODULOS_SOLO_VER.has(m.id);
                              return (
                                <tr key={m.id} className="border-b last:border-b-0">
                                  <td className="px-3 py-1.5">{m.label}</td>
                                  {ACCIONES_IDS.map((a) => {
                                    const disabled = soloVer && a !== "ver";
                                    return (
                                      <td key={a} className="px-2 py-1.5 text-center">
                                        {disabled ? (
                                          <span className="text-muted-foreground/40">—</span>
                                        ) : (
                                          <Checkbox
                                            checked={estadoVisible[m.id][a]}
                                            disabled={esAdmin}
                                            title={estadoVisible[m.id][a] ? origen(m.id, a).map((p) => p.nombre).join(", ") || "Adicional" : undefined}
                                            style={estadoVisible[m.id][a] ? {
                                              backgroundColor: origen(m.id, a)[0]?.color ?? COLOR_ADICIONAL,
                                              borderColor: origen(m.id, a)[0]?.color ?? COLOR_ADICIONAL,
                                            } : undefined}
                                            onCheckedChange={(v) => toggle(m.id, a, v === true)}
                                            className="h-3 w-3"
                                          />
                                        )}
                                      </td>
                                    );
                                  })}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </TabsContent>
        </Tabs>

        {sinRolesPropios && listo && (
          <p className="px-5 pt-2 text-xs text-destructive shrink-0">No puedes quitarte todos tus roles.</p>
        )}

        <DialogFooter className="px-5 py-3 border-t shrink-0">
          {modoAdmin ? (
            <Button size="sm" onClick={() => onOpenChange(false)}>
              Cerrar
            </Button>
          ) : (
            <>
              {activeTab === "roles" && (
                <button
                  type="button"
                  onClick={() => setActiveTab("individual")}
                  className="text-xs text-primary flex items-center gap-1 mr-auto hover:underline"
                >
                  Ver permisos combinados <ChevronRight className="h-3 w-3" />
                </button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => onOpenChange(false)}
                disabled={guardar.isPending}
              >
                Cancelar
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => pedirGuardar(false)}
                disabled={guardar.isPending || !listo || sinRolesPropios}
              >
                Aplicar
              </Button>
              <Button
                size="sm"
                onClick={() => pedirGuardar(true)}
                disabled={guardar.isPending || !listo || sinRolesPropios}
              >
                {guardar.isPending && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
                OK
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <AlertDialog open={!!confirmar} onOpenChange={(o) => { if (!o) setConfirmar(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Vas a perder el rol de Administrador</AlertDialogTitle>
          <AlertDialogDescription>
            Se aplicarán tus nuevos roles y volverás a la pantalla de inicio. Para recuperarlo,
            otro administrador tendrá que dártelo.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={() => confirmar && guardar.mutate(confirmar)}>Continuar</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>

    {congregacionId && (
      <UsuariosDePerfilDialog
        perfil={verUsuariosDe}
        congregacionId={congregacionId}
        onClose={() => setVerUsuariosDe(null)}
      />
    )}

    {congregacionId && (
      <PerfilPermisoDialog
        open={!!editandoPerfil}
        onOpenChange={(o) => { if (!o) setEditandoPerfil(null); }}
        congregacionId={congregacionId}
        perfil={editandoPerfil}
      />
    )}

    {congregacionId && (
      <PerfilPermisoDialog
        open={creandoPerfilOpen}
        onOpenChange={setCreandoPerfilOpen}
        congregacionId={congregacionId}
        perfil={null}
      />
    )}
    </>
  );
}
