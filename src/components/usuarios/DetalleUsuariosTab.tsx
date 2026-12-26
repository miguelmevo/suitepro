import { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { format } from "date-fns";
import { Check, Download, Loader2, Search, ShieldAlert, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * Pestaña "Detalle Usuarios" (Configuración → Usuarios): tabla con todos los datos del
 * registro de los usuarios de la congregación y descarga en Excel de lo seleccionado.
 *
 * Datos personales (Ley 21.719): solo la ve y descarga quien administra la congregación;
 * cada descarga pide elegir las columnas (por defecto lo mínimo) y queda anotada en
 * `exportaciones_datos` (quién, cuándo, qué columnas, cuántas filas).
 */

export interface UsuarioDetalle {
  id: string;
  email: string;
  nombre: string | null;
  apellido: string | null;
  telefono?: string | null;
  aprobado: boolean;
  fecha_aprobacion: string | null;
  created_at?: string | null;
  roles: string[];
  activo_congregacion?: boolean;
  solicitud_pendiente?: boolean;
}

interface Consentimiento {
  version: string;
  vigente: boolean;
  aceptadoAt: string;
  revocadoAt: string | null;
}

interface Props {
  users: UsuarioDetalle[];
  congregacionId: string;
  congregacionNombre: string;
  currentUserId: string;
  roleLabels: Record<string, string>;
  perfilesAsignadosMap: Map<string, { nombre: string }[]>;
  consentimientoMap: Map<string, Consentimiento>;
  getParticipanteVinculado: (userId: string) => { nombre?: string; apellido?: string } | null;
}

type Estado = "Aprobado" | "Pendiente" | "Inactivo";

const estadoDe = (u: UsuarioDetalle): Estado =>
  u.solicitud_pendiente ? "Pendiente" : u.activo_congregacion === false ? "Inactivo" : u.aprobado ? "Aprobado" : "Pendiente";

const fecha = (iso?: string | null) => {
  if (!iso) return "";
  try {
    return format(new Date(iso), "dd-MM-yyyy");
  } catch {
    return "";
  }
};

interface Columna {
  key: string;
  label: string;
  /** Marcada por defecto al descargar (lo mínimo necesario) */
  porDefecto: boolean;
}

const COLUMNAS: Columna[] = [
  { key: "nombre", label: "Nombre", porDefecto: true },
  { key: "apellido", label: "Apellido", porDefecto: true },
  { key: "email", label: "Correo", porDefecto: true },
  { key: "telefono", label: "Teléfono", porDefecto: true },
  { key: "congregacion", label: "Congregación", porDefecto: false },
  { key: "rol", label: "Rol", porDefecto: false },
  { key: "perfiles", label: "Perfiles", porDefecto: false },
  { key: "estado", label: "Estado", porDefecto: false },
  { key: "registro", label: "Fecha de registro", porDefecto: false },
  { key: "aprobacion", label: "Fecha de aprobación", porDefecto: false },
  { key: "participante", label: "Participante vinculado", porDefecto: false },
  { key: "consentimiento", label: "Consentimiento", porDefecto: false },
  { key: "consentimientoVersion", label: "Versión", porDefecto: false },
  { key: "consentimientoFecha", label: "Fecha del consentimiento", porDefecto: false },
];

export function DetalleUsuariosTab({
  users,
  congregacionId,
  congregacionNombre,
  currentUserId,
  roleLabels,
  perfilesAsignadosMap,
  consentimientoMap,
  getParticipanteVinculado,
}: Props) {
  const { toast } = useToast();
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<"Aprobado" | "Pendiente" | "Inactivo" | "todos">("Aprobado");
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set());
  const [dialogoAbierto, setDialogoAbierto] = useState(false);
  const [columnasElegidas, setColumnasElegidas] = useState<Set<string>>(
    () => new Set(COLUMNAS.filter((c) => c.porDefecto).map((c) => c.key)),
  );
  const [descargando, setDescargando] = useState(false);

  const valorDe = (u: UsuarioDetalle, key: string): string => {
    const cons = consentimientoMap.get(u.id);
    switch (key) {
      case "nombre": return u.nombre ?? "";
      case "apellido": return u.apellido ?? "";
      case "email": return u.email ?? "";
      case "telefono": return u.telefono ?? "";
      case "congregacion": return congregacionNombre;
      case "rol": return u.roles.map((r) => roleLabels[r] ?? r).join(", ");
      case "perfiles": return (perfilesAsignadosMap.get(u.id) ?? []).map((p) => p.nombre).join(", ");
      case "estado": return estadoDe(u);
      case "registro": return fecha(u.created_at);
      case "aprobacion": return fecha(u.fecha_aprobacion);
      case "participante": {
        const p = getParticipanteVinculado(u.id);
        return p ? `${p.apellido ?? ""}, ${p.nombre ?? ""}` : "";
      }
      case "consentimiento": return !cons ? "Sin consentimiento" : cons.vigente ? "Aceptado" : "Retirado";
      case "consentimientoVersion": return cons?.version ? (/^v/i.test(cons.version) ? cons.version : `v${cons.version}`) : "";
      case "consentimientoFecha": return fecha(cons?.vigente ? cons.aceptadoAt : cons?.revocadoAt ?? cons?.aceptadoAt);
      default: return "";
    }
  };

  const filas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return users
      .filter((u) => filtroEstado === "todos" || estadoDe(u) === filtroEstado)
      .filter((u) => !q || `${u.nombre ?? ""} ${u.apellido ?? ""} ${u.email ?? ""} ${u.telefono ?? ""}`.toLowerCase().includes(q))
      .sort((a, b) => `${a.apellido ?? ""} ${a.nombre ?? ""}`.localeCompare(`${b.apellido ?? ""} ${b.nombre ?? ""}`, "es"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [users, busqueda, filtroEstado]);

  const idsVisibles = filas.map((u) => u.id);
  const todosMarcados = idsVisibles.length > 0 && idsVisibles.every((id) => seleccion.has(id));
  const algunoMarcado = idsVisibles.some((id) => seleccion.has(id));

  const alternarTodos = (marcar: boolean) => {
    setSeleccion((prev) => {
      const next = new Set(prev);
      idsVisibles.forEach((id) => (marcar ? next.add(id) : next.delete(id)));
      return next;
    });
  };

  const alternarFila = (id: string, marcar: boolean) => {
    setSeleccion((prev) => {
      const next = new Set(prev);
      if (marcar) next.add(id); else next.delete(id);
      return next;
    });
  };

  // Si hay filas marcadas se descargan esas; si no, todas las que muestra el filtro.
  const filasADescargar = filas.filter((u) => seleccion.has(u.id));
  const filasExport = filasADescargar.length > 0 ? filasADescargar : filas;
  const columnasExport = COLUMNAS.filter((c) => columnasElegidas.has(c.key));

  const descargar = async () => {
    if (columnasExport.length === 0 || filasExport.length === 0) return;
    setDescargando(true);
    try {
      // Primero se anota la descarga; si no se puede anotar, no se entrega el archivo.
      const { error } = await (supabase as any).from("exportaciones_datos").insert({
        user_id: currentUserId,
        congregacion_id: congregacionId,
        tipo: "detalle_usuarios",
        columnas: columnasExport.map((c) => c.key),
        filas: filasExport.length,
      });
      if (error) throw error;

      const datos = filasExport.map((u) => {
        const fila: Record<string, string> = {};
        columnasExport.forEach((c) => {
          fila[c.label] = valorDe(u, c.key);
        });
        return fila;
      });
      const ws = XLSX.utils.json_to_sheet(datos, { header: columnasExport.map((c) => c.label) });
      ws["!cols"] = columnasExport.map((c) => ({
        wch: Math.min(40, Math.max(c.label.length, ...datos.map((d) => (d[c.label] ?? "").length)) + 2),
      }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Detalle Usuarios");
      const nombreCong = congregacionNombre.replace(/[^\p{L}\p{N}]+/gu, "_").replace(/^_|_$/g, "");
      XLSX.writeFile(wb, `detalle_usuarios_${nombreCong}_${format(new Date(), "yyyy-MM-dd")}.xlsx`);
      toast({ title: "Excel descargado", description: `${filasExport.length} usuarios, ${columnasExport.length} columnas.` });
      setDialogoAbierto(false);
    } catch (e: any) {
      toast({ title: "No se pudo descargar", description: e?.message ?? "Intenta de nuevo", variant: "destructive" });
    } finally {
      setDescargando(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
        <div>
          <CardTitle>Detalle Usuarios</CardTitle>
          <CardDescription>
            Todos los datos del registro de {congregacionNombre}. Solo lo ven los administradores.
          </CardDescription>
        </div>
        <Button size="sm" className="gap-2 shrink-0" onClick={() => setDialogoAbierto(true)} disabled={filas.length === 0}>
          <Download className="h-4 w-4" />
          Descargar Excel{filasADescargar.length > 0 ? ` (${filasADescargar.length})` : ""}
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por nombre, correo o teléfono"
              className="pl-9"
            />
          </div>
          <Select value={filtroEstado} onValueChange={(v) => setFiltroEstado(v as typeof filtroEstado)}>
            <SelectTrigger className="sm:w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Aprobado">Aprobados</SelectItem>
              <SelectItem value="Pendiente">Pendientes</SelectItem>
              <SelectItem value="Inactivo">Inactivos</SelectItem>
              <SelectItem value="todos">Todos</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[40px]">
                  <Checkbox
                    checked={todosMarcados ? true : algunoMarcado ? "indeterminate" : false}
                    onCheckedChange={(v) => alternarTodos(v === true)}
                    aria-label="Marcar todos"
                  />
                </TableHead>
                {COLUMNAS.map((c) => (
                  <TableHead key={c.key} className="whitespace-nowrap">{c.label}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filas.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={COLUMNAS.length + 1} className="text-center text-muted-foreground py-8">
                    No hay usuarios para mostrar
                  </TableCell>
                </TableRow>
              ) : (
                filas.map((u) => (
                  <TableRow key={u.id} data-state={seleccion.has(u.id) ? "selected" : undefined}>
                    <TableCell>
                      <Checkbox
                        checked={seleccion.has(u.id)}
                        onCheckedChange={(v) => alternarFila(u.id, v === true)}
                        aria-label={`Marcar a ${u.nombre ?? ""} ${u.apellido ?? ""}`}
                      />
                    </TableCell>
                    {COLUMNAS.map((c) => (
                      <TableCell key={c.key} className="whitespace-nowrap">
                        {c.key === "consentimiento" ? (
                          consentimientoMap.get(u.id)?.vigente ? (
                            <Check className="h-4 w-4 text-green-600" aria-label="Aceptado" />
                          ) : (
                            <X className="h-4 w-4 text-destructive" aria-label="Sin consentimiento" />
                          )
                        ) : (
                          valorDe(u, c.key) || "—"
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
        <p className="text-xs text-muted-foreground">
          {filas.length} usuarios{seleccion.size > 0 ? ` · ${filasADescargar.length} marcados` : ""}. Si no marcas ninguno, se descargan todos los que muestra el filtro.
        </p>
      </CardContent>

      <Dialog open={dialogoAbierto} onOpenChange={setDialogoAbierto}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Descargar Excel</DialogTitle>
            <DialogDescription>
              Se descargarán {filasExport.length} usuarios. Elige solo las columnas que necesitas.
            </DialogDescription>
          </DialogHeader>

          <div className="flex justify-end">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() =>
                setColumnasElegidas(
                  columnasElegidas.size === COLUMNAS.length ? new Set() : new Set(COLUMNAS.map((c) => c.key)),
                )
              }
            >
              {columnasElegidas.size === COLUMNAS.length ? "Desmarcar todas" : "Marcar todas"}
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {COLUMNAS.map((c) => (
              <Label key={c.key} className="flex items-center gap-2 font-normal cursor-pointer">
                <Checkbox
                  checked={columnasElegidas.has(c.key)}
                  onCheckedChange={(v) =>
                    setColumnasElegidas((prev) => {
                      const next = new Set(prev);
                      if (v === true) next.add(c.key); else next.delete(c.key);
                      return next;
                    })
                  }
                />
                {c.label}
              </Label>
            ))}
          </div>

          <div className="flex gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <ShieldAlert className="h-4 w-4 mt-0.5 shrink-0" />
            <p>
              El archivo contiene datos personales. Úsalo solo para administrar la congregación, guárdalo en un lugar seguro y bórralo cuando ya no lo necesites. La descarga queda registrada.
            </p>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogoAbierto(false)}>Cancelar</Button>
            <Button onClick={descargar} disabled={descargando || columnasExport.length === 0}>
              {descargando ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Download className="h-4 w-4 mr-2" />}
              Descargar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
