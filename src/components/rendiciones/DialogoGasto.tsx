import { useEffect, useState } from "react";
import { AlertTriangle, Loader2, Plus, Sparkles, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  abrirArchivo, borrarArchivos, clp, db, itemsDescuadrados, leerConIa, prepararArchivo, subirArchivo,
  type Gasto, type ItemGasto,
} from "@/lib/rendiciones";

const VACIO = { fecha: "", comercio: "", concepto: "", documento: "", total: "" };
const numero = (v: string) => Math.round(Number(v.replace(/[.$\s]/g, ""))) || 0;

export function DialogoGasto({ abierto, gasto, congregacionId, rendicionId, anio, onCerrar, onGuardado }: {
  abierto: boolean;
  gasto: Gasto | null;
  congregacionId: string;
  rendicionId: string;
  anio: number;
  onCerrar: () => void;
  onGuardado: () => void;
}) {
  const { toast } = useToast();
  const [f, setF] = useState(VACIO);
  const [items, setItems] = useState<ItemGasto[]>([]);
  const [archivo, setArchivo] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<"" | "subiendo" | "leyendo" | "guardando">("");

  useEffect(() => {
    if (!abierto) return;
    setF(gasto
      ? { fecha: gasto.fecha ?? "", comercio: gasto.comercio, concepto: gasto.concepto ?? "", documento: gasto.documento ?? "", total: String(gasto.total) }
      : VACIO);
    setItems(gasto?.items ?? []);
    setArchivo(gasto?.archivo_path ?? null);
    setOcupado("");
  }, [abierto, gasto]);

  const fallo = (titulo: string, e: any) => toast({ title: titulo, description: e?.message, variant: "destructive" });
  const original = gasto?.archivo_path ?? null;

  const elegirArchivo = async (file?: File) => {
    if (!file) return;
    setOcupado("subiendo");
    try {
      const { blob, ext } = await prepararArchivo(file);
      const nuevo = await subirArchivo(congregacionId, rendicionId, blob, ext);
      if (archivo && archivo !== original) await borrarArchivos([archivo]);
      setArchivo(nuevo);
    } catch (e) {
      fallo("No se pudo subir", e);
    } finally {
      setOcupado("");
    }
  };

  const leer = async () => {
    if (!archivo) return;
    setOcupado("leyendo");
    try {
      const d = await leerConIa(congregacionId, "boleta", archivo, anio);
      setF((p) => ({
        fecha: d.fecha || p.fecha,
        comercio: d.comercio || p.comercio,
        concepto: d.concepto || p.concepto,
        documento: d.documento || p.documento,
        total: d.total ? String(d.total) : p.total,
      }));
      setItems((d.items ?? []).map((i: any) => ({
        descripcion: i.descripcion ?? "", cantidad: i.cantidad ?? "", importe: i.importe ?? null,
        descuento: i.descuento ?? null, total: i.total ?? 0,
      })));
      toast({ title: "Lectura lista", description: "Revisa los datos antes de guardar." });
    } catch (e) {
      fallo("No se pudo leer", e);
    } finally {
      setOcupado("");
    }
  };

  const cerrar = async () => {
    // Si se subió un archivo y no se guardó, se elimina.
    if (archivo && archivo !== original) await borrarArchivos([archivo]).catch(() => {});
    onCerrar();
  };

  const guardar = async () => {
    const total = numero(f.total);
    if (!f.comercio.trim() || total <= 0) {
      toast({ title: "Falta el comercio o el total", variant: "destructive" });
      return;
    }
    setOcupado("guardando");
    try {
      const fila = {
        rendicion_id: rendicionId,
        congregacion_id: congregacionId,
        fecha: f.fecha || null,
        comercio: f.comercio.trim(),
        concepto: f.concepto.trim() || null,
        documento: f.documento.trim() || null,
        total,
        items: items.filter((i) => i.descripcion.trim()),
        archivo_path: archivo,
      };
      const { error } = gasto
        ? await db.from("rendicion_gastos").update(fila).eq("id", gasto.id)
        : await db.from("rendicion_gastos").insert(fila);
      if (error) throw error;
      if (original && original !== archivo) await borrarArchivos([original]).catch(() => {});
      onGuardado();
      onCerrar();
    } catch (e) {
      fallo("No se pudo guardar", e);
    } finally {
      setOcupado("");
    }
  };

  const cambiarItem = (n: number, cambio: Partial<ItemGasto>) =>
    setItems((l) => l.map((i, k) => (k === n ? { ...i, ...cambio } : i)));

  const descuadre = itemsDescuadrados({ total: numero(f.total), items });
  const sumaItems = items.reduce((s, i) => s + (i.total || 0), 0);

  return (
    <Dialog open={abierto} onOpenChange={(o) => !o && !ocupado && cerrar()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{gasto ? "Editar gasto" : "Agregar gasto"}</DialogTitle>
          <DialogDescription>Sube la boleta y léela con IA, o escribe los datos a mano.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild disabled={!!ocupado}>
            <label className="cursor-pointer">
              {ocupado === "subiendo" ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Upload className="h-4 w-4 mr-2" />}
              {archivo ? "Cambiar boleta" : "Subir boleta (foto o PDF)"}
              <input type="file" accept="image/*,application/pdf" className="hidden" disabled={!!ocupado}
                onChange={(e) => { elegirArchivo(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
          </Button>
          {archivo && (
            <>
              <Button variant="ghost" size="sm" onClick={() => abrirArchivo(archivo).catch((e) => fallo("No se pudo abrir", e))}>Ver</Button>
              <Button size="sm" onClick={leer} disabled={!!ocupado}>
                {ocupado === "leyendo" ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Sparkles className="h-4 w-4 mr-2" />}
                Leer con IA
              </Button>
            </>
          )}
        </div>
        {archivo && <p className="text-xs text-muted-foreground">Al leer con IA, la imagen se envía a Anthropic (el proveedor de la IA).</p>}

        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2 sm:col-span-1 space-y-1">
            <Label>Comercio</Label>
            <Input value={f.comercio} onChange={(e) => setF({ ...f, comercio: e.target.value })} />
          </div>
          <div className="col-span-2 sm:col-span-1 space-y-1">
            <Label>Concepto</Label>
            <Input value={f.concepto} onChange={(e) => setF({ ...f, concepto: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>Fecha</Label>
            <Input type="date" value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>N° boleta u operación</Label>
            <Input value={f.documento} onChange={(e) => setF({ ...f, documento: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>Total pagado</Label>
            <Input inputMode="numeric" value={f.total} onChange={(e) => setF({ ...f, total: e.target.value })} />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>Detalle por producto (opcional)</Label>
            <Button variant="ghost" size="sm" onClick={() => setItems([...items, { descripcion: "", cantidad: "1", total: 0 }])}>
              <Plus className="h-4 w-4 mr-1" /> Producto
            </Button>
          </div>
          {items.length > 0 && (
            <div className="grid grid-cols-[1fr_56px_80px_80px_32px] gap-1 text-xs text-muted-foreground">
              <span>Producto</span><span>Cant.</span><span>Descuento</span><span>Total</span><span />
            </div>
          )}
          {items.map((i, n) => (
            <div key={n} className="grid grid-cols-[1fr_56px_80px_80px_32px] gap-1">
              <Input value={i.descripcion} onChange={(e) => cambiarItem(n, { descripcion: e.target.value })} />
              <Input value={i.cantidad ?? ""} onChange={(e) => cambiarItem(n, { cantidad: e.target.value })} />
              <Input inputMode="numeric" value={i.descuento || ""}
                onChange={(e) => {
                  const descuento = numero(e.target.value);
                  cambiarItem(n, { descuento, importe: (i.total || 0) + descuento });
                }} />
              <Input inputMode="numeric" value={i.total || ""}
                onChange={(e) => {
                  const total = numero(e.target.value.replace("-", ""));
                  const signo = e.target.value.trim().startsWith("-") ? -1 : 1;
                  cambiarItem(n, { total: signo * total, importe: signo * total + (i.descuento || 0) });
                }} />
              <Button variant="ghost" size="icon" onClick={() => setItems(items.filter((_, k) => k !== n))} aria-label="Quitar producto">
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
          {descuadre && (
            <p className="flex items-center gap-2 text-sm text-amber-600">
              <AlertTriangle className="h-4 w-4" /> Los productos suman {clp(sumaItems)} y el total es {clp(numero(f.total))}.
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={cerrar} disabled={!!ocupado}>Cancelar</Button>
          <Button onClick={guardar} disabled={!!ocupado}>
            {ocupado === "guardando" && <Loader2 className="h-4 w-4 animate-spin mr-2" />} Guardar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
