import { useState, useEffect, useMemo } from "react";
import { Save, Info, Plus, Trash2, Palette, Users } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useConfiguracionSistema } from "@/hooks/useConfiguracionSistema";
import { useReunionPublica } from "@/hooks/useReunionPublica";
import { useParticipantes } from "@/hooks/useParticipantes";
import { ColorSelector } from "@/components/congregaciones/ColorSelector";
import { CierreAutomaticoConfig } from "@/components/configuracion/CierreAutomaticoConfig";
import { PublicacionAnticipadaConfig } from "@/components/configuracion/PublicacionAnticipadaConfig";

// Componente separado para la configuración de Reunión Pública
export function ReunionPublicaSettings() {
  const { conductores, agregarConductor, eliminarConductor, isLoading } = useReunionPublica();
  const { participantes } = useParticipantes();
  const { configuraciones, actualizarConfiguracion, actualizarMultiples } = useConfiguracionSistema("reunion_publica");
  const [selectedConductor, setSelectedConductor] = useState<string>("");
  const [cierreRpActivo, setCierreRpActivo] = useState(true);
  const [cierreRpDia, setCierreRpDia] = useState("20");
  const [publAnticipadaRpActivo, setPublAnticipadaRpActivo] = useState(false);
  const [publAnticipadaRpDia, setPublAnticipadaRpDia] = useState("20");
  const [ventanaRotacionSemanas, setVentanaRotacionSemanas] = useState<string>("8");
  const [rotacionActiva, setRotacionActiva] = useState<boolean>(true);
  const [ventanaDescansoGlobal, setVentanaDescansoGlobal] = useState<string>("0");
  const [descansoActivo, setDescansoActivo] = useState<boolean>(true);
  const [umbralRelajacion, setUmbralRelajacion] = useState<string>("5");
  const [colorTemaRp, setColorTemaRp] = useState<string>("blue");

  useEffect(() => {
    if (!configuraciones) return;
    const cfgColor = configuraciones.find((c) => c.clave === "color_tema");
    if (cfgColor?.valor && (cfgColor.valor as any).color) setColorTemaRp((cfgColor.valor as any).color);
    const cfg = configuraciones.find((c) => c.clave === "cierre_automatico");
    if (cfg?.valor) {
      setCierreRpActivo((cfg.valor as any).activo ?? true);
      setCierreRpDia(String((cfg.valor as any).dia || 20));
    }
    const cfgPubl = configuraciones.find((c) => c.clave === "publicacion_anticipada");
    if (cfgPubl?.valor) {
      setPublAnticipadaRpActivo((cfgPubl.valor as any).activo ?? false);
      setPublAnticipadaRpDia(String((cfgPubl.valor as any).dia || 20));
    }
    const cfgVR = configuraciones.find((c) => c.clave === "ventana_rotacion_semanas");
    if (cfgVR?.valor && typeof (cfgVR.valor as any).semanas === "number") setVentanaRotacionSemanas(String((cfgVR.valor as any).semanas));
    if (cfgVR?.valor && typeof (cfgVR.valor as any).activo === "boolean") setRotacionActiva((cfgVR.valor as any).activo);
    const cfgVDG = configuraciones.find((c) => c.clave === "ventana_descanso_global_semanas");
    if (cfgVDG?.valor && typeof (cfgVDG.valor as any).semanas === "number") setVentanaDescansoGlobal(String((cfgVDG.valor as any).semanas));
    if (cfgVDG?.valor && typeof (cfgVDG.valor as any).activo === "boolean") setDescansoActivo((cfgVDG.valor as any).activo);
    const cfgUmb = configuraciones.find((c) => c.clave === "umbral_relajacion_seleccion");
    if (cfgUmb?.valor && typeof (cfgUmb.valor as any).cantidad === "number") setUmbralRelajacion(String((cfgUmb.valor as any).cantidad));
  }, [configuraciones]);

  const handleGuardarRotacion = () => {
    const semanas = (() => {
      const n = parseInt(ventanaRotacionSemanas, 10);
      return isNaN(n) || n < 1 || n > 52 ? 8 : n;
    })();
    const semanasDescanso = (() => {
      const n = parseInt(ventanaDescansoGlobal, 10);
      return isNaN(n) || n < 0 || n > 52 ? 0 : n;
    })();
    const umbral = (() => {
      const n = parseInt(umbralRelajacion, 10);
      return isNaN(n) || n < 1 || n > 50 ? 5 : n;
    })();
    actualizarMultiples.mutate([
      { programaTipo: "reunion_publica", clave: "ventana_rotacion_semanas", valor: { semanas, activo: rotacionActiva } },
      { programaTipo: "reunion_publica", clave: "ventana_descanso_global_semanas", valor: { semanas: semanasDescanso, activo: descansoActivo } },
      { programaTipo: "reunion_publica", clave: "umbral_relajacion_seleccion", valor: { cantidad: umbral } },
    ]);
    setVentanaRotacionSemanas(String(semanas));
    setVentanaDescansoGlobal(String(semanasDescanso));
    setUmbralRelajacion(String(umbral));
  };

  // Filtrar solo ancianos
  const ancianos = useMemo(() => {
    return participantes?.filter(p => 
      p.responsabilidad?.includes("anciano")
    ) || [];
  }, [participantes]);

  // IDs de conductores ya agregados
  const conductoresIds = conductores?.map(c => c.participante_id) || [];

  // Ancianos disponibles para agregar
  const ancianosDisponibles = ancianos.filter(a => !conductoresIds.includes(a.id));

  // Conductores con datos del participante
  const conductoresConDatos = useMemo(() => {
    return conductores?.map(conductor => {
      const participante = participantes?.find(p => p.id === conductor.participante_id);
      return {
        ...conductor,
        nombre: participante?.nombre || "Desconocido",
        apellido: participante?.apellido || "",
      };
    }) || [];
  }, [conductores, participantes]);

  const handleAgregar = async () => {
    if (!selectedConductor) return;
    await agregarConductor.mutateAsync(selectedConductor);
    setSelectedConductor("");
  };

  const handleGuardarRp = () =>
    actualizarMultiples.mutate([
      { programaTipo: "reunion_publica", clave: "cierre_automatico", valor: { activo: cierreRpActivo, dia: Math.min(28, Math.max(1, parseInt(cierreRpDia) || 20)) } },
      { programaTipo: "reunion_publica", clave: "publicacion_anticipada", valor: { activo: publAnticipadaRpActivo, dia: Math.min(28, Math.max(1, parseInt(publAnticipadaRpDia) || 20)) } },
      { programaTipo: "reunion_publica", clave: "color_tema", valor: { color: colorTemaRp } },
    ]);

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              <CardTitle className="text-primary text-lg">Conductores de La Atalaya</CardTitle>
            </div>
            <CardDescription>
              Selecciona los 3 ancianos que pueden ser asignados como conductores del Estudio de La Atalaya
            </CardDescription>
          </div>
          <Button onClick={handleGuardarRp} disabled={actualizarConfiguracion.isPending} className="shrink-0">
            <Save className="h-4 w-4 mr-2" />
            Guardar
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Agregar conductor */}
        {conductoresConDatos.length < 3 && (
          <div className="flex gap-2">
            <Select value={selectedConductor} onValueChange={setSelectedConductor}>
              <SelectTrigger className="w-[300px]">
                <SelectValue placeholder="Seleccionar anciano..." />
              </SelectTrigger>
              <SelectContent>
                {ancianosDisponibles.length > 0 ? (
                  ancianosDisponibles.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.nombre} {p.apellido}
                    </SelectItem>
                  ))
                ) : (
                  <SelectItem value="_none" disabled>
                    No hay más ancianos disponibles
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
            <Button 
              onClick={handleAgregar} 
              disabled={!selectedConductor || agregarConductor.isPending}
            >
              <Plus className="h-4 w-4 mr-2" />
              Agregar
            </Button>
          </div>
        )}

        {conductoresConDatos.length >= 3 && (
          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription>
              Ya tienes configurados los 3 conductores máximos permitidos
            </AlertDescription>
          </Alert>
        )}

        {/* Lista de conductores */}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[50px]">#</TableHead>
              <TableHead>Nombre</TableHead>
              <TableHead className="w-[100px]">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {conductoresConDatos.length > 0 ? (
              conductoresConDatos.map((conductor, index) => (
                <TableRow key={conductor.id}>
                  <TableCell className="font-medium">{index + 1}</TableCell>
                  <TableCell>{conductor.nombre} {conductor.apellido}</TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => eliminarConductor.mutate(conductor.id)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={3} className="text-center text-muted-foreground py-8">
                  No hay conductores configurados. Agregue hasta 3 ancianos.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="text-primary text-lg">Rotación de Privilegios</CardTitle>
            <CardDescription>
              Bloqueo por rotación para Presidencia y Lector de la Atalaya — independiente de la configuración de Vida y Ministerio
            </CardDescription>
          </div>
          <Button onClick={handleGuardarRotacion} disabled={actualizarMultiples.isPending} className="shrink-0">
            <Save className="h-4 w-4 mr-2" />
            Guardar
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-1 max-w-md">
          <div className="flex items-center justify-between gap-3">
            <Label className="text-xs">Ventana de rotación (semanas)</Label>
            <div className="flex items-center gap-2 shrink-0">
              <Switch
                id="rp-rotacion-activa"
                checked={rotacionActiva}
                onCheckedChange={setRotacionActiva}
              />
              <Label htmlFor="rp-rotacion-activa" className="text-xs cursor-pointer">
                {rotacionActiva ? "Activo" : "Desactivado"}
              </Label>
            </div>
          </div>
          <Input
            type="number"
            min={1}
            max={52}
            value={ventanaRotacionSemanas}
            onChange={(e) => setVentanaRotacionSemanas(e.target.value)}
            disabled={!rotacionActiva}
          />
          <p className="text-xs text-muted-foreground">
            Mínimo de semanas antes de repetir <strong>la misma asignación</strong> (Presidencia o Lector de la Atalaya, cada una con su propio conteo). Si lo desactivas, deja de bloquear pero se conservan los avisos.
          </p>
        </div>

        <div className="space-y-1 max-w-md">
          <div className="flex items-center justify-between gap-3">
            <Label className="text-xs">Descanso global entre asignaciones (semanas)</Label>
            <div className="flex items-center gap-2 shrink-0">
              <Switch
                id="rp-descanso-activo"
                checked={descansoActivo}
                onCheckedChange={setDescansoActivo}
              />
              <Label htmlFor="rp-descanso-activo" className="text-xs cursor-pointer">
                {descansoActivo ? "Activo" : "Desactivado"}
              </Label>
            </div>
          </div>
          <Input
            type="number"
            min={0}
            max={52}
            value={ventanaDescansoGlobal}
            onChange={(e) => setVentanaDescansoGlobal(e.target.value)}
            disabled={!descansoActivo}
          />
          <p className="text-xs text-muted-foreground">
            Mínimo de semanas entre <strong>cualquiera</strong> de las dos asignaciones (Presidencia o Lector), sin importar cuál fue. Si lo desactivas, deja de bloquear pero se conservan los avisos.
          </p>
        </div>

        <div className="space-y-1 max-w-md">
          <Label className="text-xs">Umbral de relajación del selector</Label>
          <Input
            type="number"
            min={1}
            max={50}
            value={umbralRelajacion}
            onChange={(e) => setUmbralRelajacion(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            Cuando hay al menos esta cantidad de participantes disponibles, los bloqueados quedan no seleccionables. Si hay menos, se permiten con un aviso visual.
          </p>
        </div>
      </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <CardTitle className="text-primary text-lg">Cierre de Programa</CardTitle>
        <CardDescription>Configura si el programa se cierra automáticamente por fecha</CardDescription>
      </CardHeader>
      <CardContent>
        <CierreAutomaticoConfig
          activo={cierreRpActivo}
          dia={cierreRpDia}
          onActivoChange={setCierreRpActivo}
          onDiaChange={setCierreRpDia}
        />
      </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <CardTitle className="text-primary text-lg">Publicación Anticipada</CardTitle>
        <CardDescription>Configura si el mes siguiente se disponibiliza antes de que termine el mes en curso</CardDescription>
      </CardHeader>
      <CardContent>
        <PublicacionAnticipadaConfig
          activo={publAnticipadaRpActivo}
          dia={publAnticipadaRpDia}
          onActivoChange={setPublAnticipadaRpActivo}
          onDiaChange={setPublAnticipadaRpDia}
        />
      </CardContent>
    </Card>

    <Card>
      <CardHeader className="pb-4">
        <div className="flex items-center gap-2">
          <Palette className="h-5 w-5 text-primary" />
          <CardTitle className="text-primary text-lg">Color del Programa</CardTitle>
        </div>
        <CardDescription>
          Color base del programa de Reunión Pública al imprimir o publicar (independiente del color del tema de la congregación)
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ColorSelector
          value={colorTemaRp}
          onChange={setColorTemaRp}
          label=""
        />
      </CardContent>
    </Card>

    <div className="flex justify-end">
      <Button
        onClick={handleGuardarRp}
        disabled={actualizarMultiples.isPending}
      >
        <Save className="h-4 w-4 mr-2" />
        Guardar
      </Button>
    </div>
    </>
  );
}
