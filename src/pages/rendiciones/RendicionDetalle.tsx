import { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, Download, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { useAccesoRendiciones } from "@/hooks/useAccesoRendiciones";
import { SeccionAportes } from "@/components/rendiciones/SeccionAportes";
import { DialogoGasto } from "@/components/rendiciones/DialogoGasto";
import {
  borrarArchivos, BUCKET, calcular, clp, db, diasParaEliminar, fechaLarga, itemsDescuadrados,
  type Aporte, type Cartola, type Gasto, type Rendicion,
} from "@/lib/rendiciones";
import { supabase } from "@/integrations/supabase/client";

export default function RendicionDetalle() {
  const { id } = useParams<{ id: string }>();
  const acceso = useAccesoRendiciones();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [gastoAbierto, setGastoAbierto] = useState<{ gasto: Gasto | null } | null>(null);
  const [generando, setGenerando] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["rendicion", id],
    enabled: !!id && acceso.puedeVer,
    queryFn: async () => {
      const [r, a, g, c] = await Promise.all([
        db.from("rendiciones").select("*").eq("id", id).maybeSingle(),
        db.from("rendicion_aportes").select("*").eq("rendicion_id", id).order("created_at"),
        db.from("rendicion_gastos").select("*").eq("rendicion_id", id).order("created_at"),
        db.from("rendicion_cartolas").select("*").eq("rendicion_id", id).order("created_at"),
      ]);
      const error = r.error || a.error || g.error || c.error;
      if (error) throw error;
      return { r: r.data as Rendicion | null, aportes: a.data as Aporte[], gastos: g.data as Gasto[], cartolas: c.data as Cartola[] };
    },
  });

  if (acceso.cargando || isLoading) return <Loader2 className="h-6 w-6 animate-spin mx-auto mt-10" />;
  if (!acceso.puedeVer || !data?.r) return <Navigate to="/rendiciones" replace />;

  const { r, aportes, gastos, cartolas } = data;
  const calc = calcular(aportes, gastos, r.total_cartola);
  const editar = acceso.puedeEditar;
  const refrescar = () => queryClient.invalidateQueries({ queryKey: ["rendicion", id] });
  const fallo = (titulo: string, e: any) => toast({ title: titulo, description: e?.message, variant: "destructive" });
  const dias = diasParaEliminar(r.fecha_evento);

  const guardarCampo = async (campo: "motivo" | "fecha_evento" | "responsable" | "observaciones", valor: string) => {
    const nuevo = valor.trim() || null;
    if (nuevo === (r[campo] ?? null)) return;
    if ((campo === "motivo" || campo === "fecha_evento") && !nuevo) return;
    if (campo === "fecha_evento" && diasParaEliminar(valor) <= 0) {
      fallo("Revisa la fecha", { message: "Con esa fecha la rendición ya habría cumplido un año." });
      return;
    }
    const { error } = await db.from("rendiciones").update({ [campo]: nuevo }).eq("id", r.id);
    if (error) fallo("No se pudo guardar", error);
    else refrescar();
  };

  const eliminarGasto = async (g: Gasto) => {
    if (!window.confirm(`¿Eliminar el gasto de ${g.comercio} por ${clp(g.total)}?`)) return;
    const { error } = await db.from("rendicion_gastos").delete().eq("id", g.id);
    if (error) return fallo("No se pudo eliminar", error);
    if (g.archivo_path) await borrarArchivos([g.archivo_path]).catch(() => {});
    refrescar();
  };

  const eliminarRendicion = async () => {
    if (!window.confirm(`¿Eliminar la rendición "${r.motivo}" con todos sus archivos? No se puede deshacer.`)) return;
    try {
      const carpeta = `${r.congregacion_id}/${r.id}`;
      const { data: archivos, error: errList } = await supabase.storage.from(BUCKET).list(carpeta, { limit: 1000 });
      if (errList) throw errList;
      await borrarArchivos((archivos ?? []).map((a) => `${carpeta}/${a.name}`));
      const { error } = await db.from("rendiciones").delete().eq("id", r.id);
      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: ["rendiciones"] });
      navigate("/rendiciones");
    } catch (e) {
      fallo("No se pudo eliminar", e);
    }
  };

  const descargar = async () => {
    setGenerando(true);
    try {
      const [{ generarPdfRendicion }, { prepararAnexos }] = await Promise.all([
        import("@/lib/pdfRendicion"),
        import("@/lib/anexosRendicion"),
      ]);
      const anexos = await prepararAnexos(cartolas, aportes, gastos);
      const nombre = r.motivo.replace(/[^\p{L}\p{N}]+/gu, "_").replace(/^_|_$/g, "");
      generarPdfRendicion(r, aportes, gastos, anexos).save(`Rendicion_${nombre}_${r.fecha_evento}.pdf`);
    } catch (e) {
      fallo("No se pudo generar el PDF", e);
    } finally {
      setGenerando(false);
    }
  };

  const resumen = [
    { t: "Aportes", v: calc.totalAportes },
    { t: "Gastos", v: calc.totalGastos },
    { t: "Saldo", v: calc.saldo },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" size="sm" onClick={() => navigate("/rendiciones")}><ArrowLeft className="h-4 w-4 mr-2" /> Rendiciones</Button>
        {acceso.puedeEliminar && (
          <Button variant="ghost" size="sm" className="text-destructive" onClick={eliminarRendicion}><Trash2 className="h-4 w-4 mr-2" /> Eliminar</Button>
        )}
      </div>

      {dias <= 30 && (
        <p className="flex items-center gap-2 text-sm text-destructive">
          <AlertTriangle className="h-4 w-4" /> Esta rendición se elimina sola en {Math.max(dias, 0)} días. Descarga el PDF para conservarla.
        </p>
      )}

      <div className="grid grid-cols-3 gap-2">
        {resumen.map((c) => (
          <Card key={c.t}>
            <CardContent className="py-3">
              <p className="text-xs text-muted-foreground uppercase">{c.t}</p>
              <p className={`text-lg sm:text-2xl font-bold ${c.v < 0 ? "text-destructive" : ""}`}>{clp(c.v)}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      {!!calc.diferenciaCartola && (
        <p className="flex items-center gap-2 text-sm text-amber-600">
          <AlertTriangle className="h-4 w-4" /> Las transferencias anotadas difieren en {clp(calc.diferenciaCartola)} del total de la cartola.
        </p>
      )}

      <Card key={`datos-${r.id}`}>
        <CardHeader><CardTitle className="text-lg">1. Evento</CardTitle></CardHeader>
        <CardContent className="grid sm:grid-cols-3 gap-3">
          <div className="space-y-1"><Label>Motivo</Label><Input disabled={!editar} defaultValue={r.motivo} onBlur={(e) => guardarCampo("motivo", e.target.value)} /></div>
          <div className="space-y-1"><Label>Fecha del evento</Label><Input type="date" disabled={!editar} defaultValue={r.fecha_evento} onBlur={(e) => guardarCampo("fecha_evento", e.target.value)} /></div>
          <div className="space-y-1"><Label>Responsable</Label><Input disabled={!editar} defaultValue={r.responsable ?? ""} onBlur={(e) => guardarCampo("responsable", e.target.value)} /></div>
        </CardContent>
      </Card>

      <SeccionAportes rendicion={r} aportes={aportes} cartolas={cartolas} puedeEditar={editar} onCambio={refrescar} />

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
          <div>
            <CardTitle className="text-lg">3. Gastos</CardTitle>
            <CardDescription>Boletas y comprobantes.</CardDescription>
          </div>
          {editar && <Button size="sm" onClick={() => setGastoAbierto({ gasto: null })}><Plus className="h-4 w-4 mr-1" /> Agregar</Button>}
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ref.</TableHead><TableHead>Fecha</TableHead><TableHead>Comercio / concepto</TableHead>
                <TableHead className="text-right">Total</TableHead><TableHead className="text-right">Saldo</TableHead><TableHead className="w-20" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {calc.egresos.map(({ gasto: g, ref, saldo }) => (
                <TableRow key={g.id}>
                  <TableCell>{ref}</TableCell>
                  <TableCell>{fechaLarga(g.fecha) || "—"}</TableCell>
                  <TableCell>
                    {g.comercio}{g.concepto ? ` - ${g.concepto}` : ""}
                    {!g.archivo_path && <span className="block text-xs text-amber-600">Sin boleta adjunta</span>}
                    {itemsDescuadrados(g) && <span className="block text-xs text-amber-600">Los productos no suman el total</span>}
                  </TableCell>
                  <TableCell className="text-right">{clp(g.total)}</TableCell>
                  <TableCell className="text-right">{clp(saldo)}</TableCell>
                  <TableCell>
                    {editar && (
                      <div className="flex justify-end">
                        <Button variant="ghost" size="icon" aria-label="Editar gasto" onClick={() => setGastoAbierto({ gasto: g })}><Pencil className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" aria-label="Eliminar gasto" onClick={() => eliminarGasto(g)}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {gastos.length === 0 && <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">Sin gastos todavía</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">4. Observaciones y descarga</CardTitle>
          <CardDescription>Cada línea sale como una observación en el PDF.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Textarea rows={4} disabled={!editar} defaultValue={r.observaciones ?? ""} onBlur={(e) => guardarCampo("observaciones", e.target.value)} />
          <Button onClick={descargar} disabled={generando} className="gap-2">
            {generando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Descargar PDF
          </Button>
        </CardContent>
      </Card>

      <DialogoGasto
        abierto={!!gastoAbierto}
        gasto={gastoAbierto?.gasto ?? null}
        congregacionId={r.congregacion_id}
        rendicionId={r.id}
        anio={Number(r.fecha_evento.slice(0, 4))}
        onCerrar={() => setGastoAbierto(null)}
        onGuardado={refrescar}
      />
    </div>
  );
}
