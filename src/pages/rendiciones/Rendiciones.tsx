import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Plus, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useCongregacion } from "@/contexts/CongregacionContext";
import { useAccesoRendiciones } from "@/hooks/useAccesoRendiciones";
import { db, diasParaEliminar, fechaLarga, type Rendicion } from "@/lib/rendiciones";

export default function Rendiciones() {
  const { congregacionActual } = useCongregacion();
  const acceso = useAccesoRendiciones();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [fecha, setFecha] = useState("");
  const [responsable, setResponsable] = useState("");
  const [guardando, setGuardando] = useState(false);
  const congregacionId = congregacionActual?.id;

  const { data: lista = [], isLoading } = useQuery({
    queryKey: ["rendiciones", congregacionId],
    enabled: !!congregacionId && acceso.puedeVer,
    queryFn: async (): Promise<Rendicion[]> => {
      const { data, error } = await db.from("rendiciones").select("*").eq("congregacion_id", congregacionId).order("fecha_evento", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  if (acceso.cargando) return <Loader2 className="h-6 w-6 animate-spin mx-auto mt-10" />;
  if (!acceso.puedeVer) return <Navigate to="/" replace />;

  const crear = async () => {
    if (!motivo.trim() || !fecha) {
      toast({ title: "Falta el motivo o la fecha", variant: "destructive" });
      return;
    }
    if (diasParaEliminar(fecha) <= 30) {
      toast({ title: "Revisa la fecha", description: "Las rendiciones se eliminan al año de la fecha del evento.", variant: "destructive" });
      return;
    }
    setGuardando(true);
    const { data, error } = await db
      .from("rendiciones")
      .insert({ congregacion_id: congregacionId, motivo: motivo.trim(), fecha_evento: fecha, responsable: responsable.trim() || null })
      .select("id")
      .single();
    setGuardando(false);
    if (error) {
      toast({ title: "No se pudo crear", description: error.message, variant: "destructive" });
      return;
    }
    navigate(`/rendiciones/${data.id}`);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-primary">Rendiciones</h1>
          <p className="text-sm text-muted-foreground">Gastos de eventos. Se eliminan solas al año de la fecha del evento.</p>
        </div>
        {acceso.puedeCrear && (
          <Button onClick={() => setAbierto(true)} className="gap-2 shrink-0"><Plus className="h-4 w-4" /> Nueva</Button>
        )}
      </div>

      {isLoading ? (
        <Loader2 className="h-6 w-6 animate-spin mx-auto" />
      ) : lista.length === 0 ? (
        <Card><CardContent className="py-10 text-center text-muted-foreground">Todavía no hay rendiciones.</CardContent></Card>
      ) : (
        lista.map((r) => {
          const dias = diasParaEliminar(r.fecha_evento);
          return (
            <Card key={r.id} className="cursor-pointer hover:border-primary" onClick={() => navigate(`/rendiciones/${r.id}`)}>
              <CardContent className="py-4 flex items-center gap-3">
                <Receipt className="h-5 w-5 text-primary shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{r.motivo}</p>
                  <p className="text-sm text-muted-foreground">
                    {fechaLarga(r.fecha_evento)}{r.responsable ? ` · ${r.responsable}` : ""}
                  </p>
                </div>
                {dias <= 30 && <Badge variant="destructive">Se elimina en {Math.max(dias, 0)} días</Badge>}
              </CardContent>
            </Card>
          );
        })
      )}

      <Dialog open={abierto} onOpenChange={setAbierto}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Nueva rendición</DialogTitle>
            <DialogDescription>Datos del evento.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Motivo</Label>
              <Input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: Almuerzo curso de ancianos" />
            </div>
            <div className="space-y-1">
              <Label>Fecha del evento</Label>
              <Input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Responsable (opcional)</Label>
              <Input value={responsable} onChange={(e) => setResponsable(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAbierto(false)}>Cancelar</Button>
            <Button onClick={crear} disabled={guardando}>{guardando && <Loader2 className="h-4 w-4 animate-spin mr-2" />} Crear</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
