import { useState } from "react";
import { Loader2, Plus, Sparkles, Trash2, Upload, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { TaparDatos } from "@/components/rendiciones/TaparDatos";
import {
  abrirArchivo, borrarArchivos, clp, db, fechaLarga, leerConIa, MEDIOS, prepararArchivo, subirArchivo,
  type Aporte, type Cartola, type Medio, type Rendicion,
} from "@/lib/rendiciones";

interface Propuesta { incluir: boolean; fecha: string; detalle: string; monto: number; grupo: string }

export function SeccionAportes({ rendicion, aportes, cartolas, puedeEditar, onCambio }: {
  rendicion: Rendicion;
  aportes: Aporte[];
  cartolas: Cartola[];
  puedeEditar: boolean;
  onCambio: () => void;
}) {
  const { toast } = useToast();
  const [n, setN] = useState({ grupo: "", fecha: "", monto: "", medio: "transferencia" as Medio, informado: "" });
  const [porTapar, setPorTapar] = useState<Blob | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  const [propuestas, setPropuestas] = useState<Propuesta[] | null>(null);
  const cartola = cartolas[0];

  const fallo = (titulo: string, e: any) => toast({ title: titulo, description: e?.message, variant: "destructive" });
  const ejecutar = async (consulta: PromiseLike<{ error: any }>) => {
    const { error } = await consulta;
    if (error) fallo("No se pudo guardar", error);
    else onCambio();
    return !error;
  };
  const base = { rendicion_id: rendicion.id, congregacion_id: rendicion.congregacion_id };

  const agregar = async () => {
    const monto = Math.round(Number(n.monto.replace(/[.$\s]/g, "")));
    if (!n.grupo.trim() || !(monto > 0)) {
      toast({ title: "Falta el grupo o el monto", variant: "destructive" });
      return;
    }
    const ok = await ejecutar(db.from("rendicion_aportes").insert({
      ...base, grupo: n.grupo.trim(), fecha: n.fecha || null, monto, medio: n.medio, informado_por: n.informado.trim() || null,
    }));
    if (ok) setN({ ...n, monto: "", informado: "" });
  };

  const elegirCartola = async (file?: File) => {
    if (!file) return;
    try {
      const { blob, ext } = await prepararArchivo(file);
      if (ext === "pdf") await guardarCartola(blob, "pdf");
      else setPorTapar(blob);
    } catch (e) {
      fallo("No se pudo abrir la cartola", e);
    }
  };

  const guardarCartola = async (blob: Blob, ext = "jpg") => {
    try {
      const path = await subirArchivo(rendicion.congregacion_id, rendicion.id, blob, ext);
      const anteriores = cartolas.map((c) => c.archivo_path);
      if (cartolas.length) await db.from("rendicion_cartolas").delete().eq("rendicion_id", rendicion.id);
      const { error } = await db.from("rendicion_cartolas").insert({ ...base, archivo_path: path });
      if (error) throw error;
      await borrarArchivos(anteriores).catch(() => {});
      setPorTapar(null);
      onCambio();
    } catch (e) {
      fallo("No se pudo guardar la cartola", e);
    }
  };

  const leer = async () => {
    if (!cartola) return;
    setLeyendo(true);
    try {
      const d = await leerConIa(rendicion.congregacion_id, "cartola", cartola.archivo_path, Number(rendicion.fecha_evento.slice(0, 4)));
      const abonos = (d.abonos ?? []).filter((a: any) => a.monto > 0);
      if (!abonos.length) toast({ title: "No se encontraron abonos" });
      else setPropuestas(abonos.map((a: any) => ({ incluir: true, fecha: a.fecha ?? "", detalle: a.detalle ?? "", monto: a.monto, grupo: a.grupo ?? "" })));
    } catch (e) {
      fallo("No se pudo leer", e);
    } finally {
      setLeyendo(false);
    }
  };

  const agregarPropuestas = async () => {
    const elegidas = propuestas!.filter((p) => p.incluir);
    if (elegidas.some((p) => !p.grupo.trim())) {
      toast({ title: "Indica el grupo de cada aporte marcado", variant: "destructive" });
      return;
    }
    const total = propuestas!.reduce((s, p) => s + p.monto, 0);
    const ok = await ejecutar(db.from("rendicion_aportes").insert(
      elegidas.map((p) => ({ ...base, grupo: p.grupo.trim(), fecha: p.fecha || null, monto: p.monto, medio: "transferencia" })),
    ));
    if (!ok) return;
    if (rendicion.total_cartola == null) await ejecutar(db.from("rendiciones").update({ total_cartola: total }).eq("id", rendicion.id));
    setPropuestas(null);
  };

  const cambiar = (i: number, c: Partial<Propuesta>) => setPropuestas((l) => l!.map((p, k) => (k === i ? { ...p, ...c } : p)));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">2. Aportes</CardTitle>
        <CardDescription>Transferencias, efectivo y la cartola que las respalda.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {puedeEditar && (
            <Button variant="outline" size="sm" asChild>
              <label className="cursor-pointer">
                <Upload className="h-4 w-4 mr-2" /> {cartola ? "Cambiar cartola" : "Subir cartola"}
                <input type="file" accept="image/*,application/pdf" className="hidden"
                  onChange={(e) => { elegirCartola(e.target.files?.[0]); e.target.value = ""; }} />
              </label>
            </Button>
          )}
          {cartola && (
            <>
              <Button variant="ghost" size="sm" onClick={() => abrirArchivo(cartola.archivo_path).catch((e) => fallo("No se pudo abrir", e))}>
                <Eye className="h-4 w-4 mr-2" /> Ver cartola
              </Button>
              {puedeEditar && (
                <Button size="sm" onClick={leer} disabled={leyendo}>
                  {leyendo ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Sparkles className="h-4 w-4 mr-2" />} Leer con IA
                </Button>
              )}
            </>
          )}
          <div className="flex items-center gap-2 sm:ml-auto">
            <Label className="text-sm">Total abonos en cartola</Label>
            <Input
              key={rendicion.total_cartola ?? "vacio"}
              className="w-32" inputMode="numeric" disabled={!puedeEditar} defaultValue={rendicion.total_cartola ?? ""}
              onBlur={(e) => {
                const v = e.target.value.trim() ? Math.round(Number(e.target.value.replace(/[.$\s]/g, ""))) : null;
                if (v !== rendicion.total_cartola && !Number.isNaN(v)) ejecutar(db.from("rendiciones").update({ total_cartola: v }).eq("id", rendicion.id));
              }}
            />
          </div>
        </div>
        {cartola && puedeEditar && <p className="text-xs text-muted-foreground">Al leer con IA, la cartola (con los nombres que no hayas tapado) se envía a Anthropic.</p>}

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Grupo</TableHead><TableHead>Fecha</TableHead><TableHead>Medio</TableHead><TableHead>Informado por</TableHead>
                <TableHead className="text-right">Monto</TableHead><TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {[...aportes].sort((a, b) => a.grupo.localeCompare(b.grupo, "es", { numeric: true })).map((a) => (
                <TableRow key={a.id}>
                  <TableCell>{a.grupo}</TableCell>
                  <TableCell>{fechaLarga(a.fecha) || "—"}</TableCell>
                  <TableCell>{MEDIOS[a.medio]}</TableCell>
                  <TableCell>{a.informado_por || "—"}</TableCell>
                  <TableCell className="text-right">{clp(a.monto)}</TableCell>
                  <TableCell>
                    {puedeEditar && (
                      <Button variant="ghost" size="icon" aria-label="Eliminar aporte"
                        onClick={() => window.confirm(`¿Eliminar el aporte de ${a.grupo} por ${clp(a.monto)}?`) && ejecutar(db.from("rendicion_aportes").delete().eq("id", a.id))}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {aportes.length === 0 && (
                <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">Sin aportes todavía</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        {puedeEditar && (
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end">
            <div className="space-y-1"><Label>Grupo</Label><Input value={n.grupo} onChange={(e) => setN({ ...n, grupo: e.target.value })} placeholder="Grupo 1" /></div>
            <div className="space-y-1"><Label>Fecha</Label><Input type="date" value={n.fecha} onChange={(e) => setN({ ...n, fecha: e.target.value })} /></div>
            <div className="space-y-1"><Label>Monto</Label><Input inputMode="numeric" value={n.monto} onChange={(e) => setN({ ...n, monto: e.target.value })} /></div>
            <div className="space-y-1">
              <Label>Medio</Label>
              <Select value={n.medio} onValueChange={(v) => setN({ ...n, medio: v as Medio })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{Object.entries(MEDIOS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1"><Label>Informado por</Label><Input value={n.informado} onChange={(e) => setN({ ...n, informado: e.target.value })} placeholder="Si no está en cartola" /></div>
            <Button onClick={agregar}><Plus className="h-4 w-4 mr-1" /> Agregar</Button>
          </div>
        )}
      </CardContent>

      <TaparDatos imagen={porTapar} onCancelar={() => setPorTapar(null)} onListo={(b) => guardarCartola(b)} />

      <Dialog open={!!propuestas} onOpenChange={(o) => !o && setPropuestas(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Abonos leídos de la cartola</DialogTitle>
            <DialogDescription>Revisa los montos, indica el grupo de cada uno y desmarca los que no correspondan.</DialogDescription>
          </DialogHeader>
          {aportes.some((a) => a.medio === "transferencia") && (
            <p className="text-sm text-amber-600">Ya hay transferencias anotadas: desmarca las repetidas.</p>
          )}
          <div className="space-y-2">
            {propuestas?.map((p, i) => (
              <div key={i} className="grid grid-cols-[24px_1fr_90px_110px] gap-2 items-center">
                <input type="checkbox" checked={p.incluir} onChange={(e) => cambiar(i, { incluir: e.target.checked })} aria-label="Incluir" />
                <div className="min-w-0">
                  <p className="text-sm truncate">{p.detalle}</p>
                  <p className="text-xs text-muted-foreground">{fechaLarga(p.fecha)}</p>
                </div>
                <span className="text-sm text-right">{clp(p.monto)}</span>
                <Input placeholder="Grupo" value={p.grupo} onChange={(e) => cambiar(i, { grupo: e.target.value })} />
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPropuestas(null)}>Cancelar</Button>
            <Button onClick={agregarPropuestas}>Agregar aportes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
