import { useState, useEffect } from "react";
import { Save, Plus, Trash2, Palette } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useConfiguracionSistema } from "@/hooks/useConfiguracionSistema";
import { useCongregacion } from "@/contexts/CongregacionContext";
import { ColorSelector } from "@/components/congregaciones/ColorSelector";
import { CierreAutomaticoConfig } from "@/components/configuracion/CierreAutomaticoConfig";
import { PublicacionAnticipadaConfig } from "@/components/configuracion/PublicacionAnticipadaConfig";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { usePermisos } from "@/hooks/usePermisos";

/** Pestaña Asignaciones de Servicio. */
export function AsignacionesTab({ numeroGrupos }: { numeroGrupos: string }) {
  const { configuraciones, actualizarConfiguracion } = useConfiguracionSistema();
  const { congregacionActual } = useCongregacion();
  const { toast } = useToast();
  const { canEdit } = usePermisos();
  const puedeEditarAsig = canEdit("ajustes_asignaciones");

  const [cierreAsigActivo, setCierreAsigActivo] = useState(true);
  const [cierreAsigDia, setCierreAsigDia] = useState("20");
  const [publAnticipadaAsigActivo, setPublAnticipadaAsigActivo] = useState(false);
  const [publAnticipadaAsigDia, setPublAnticipadaAsigDia] = useState("20");
  const [validacionConsecutiva, setValidacionConsecutiva] = useState(true);
  const [acomodadoresMaxMes, setAcomodadoresMaxMes] = useState("2");
  const [aseoUsarAreas, setAseoUsarAreas] = useState(true);
  const [aseoCantidad, setAseoCantidad] = useState("2");
  const [hospCantidad, setHospCantidad] = useState("1");
  const [hospHomologar, setHospHomologar] = useState(false);
  const [soloAncianosAcomodador, setSoloAncianosAcomodador] = useState(false);
  const [mostrarNota, setMostrarNota] = useState(true);
  const [textoNota, setTextoNota] = useState("");
  const [aseoAreas, setAseoAreas] = useState<{ label: string }[]>([
    { label: "Auditorio y plataforma" },
    { label: "Baños, hall de entrada y sala B" },
  ]);
  const [grupoInicialAseo, setGrupoInicialAseo] = useState("1");
  const [grupoInicialHospitalidad, setGrupoInicialHospitalidad] = useState("1");
  const [colorTemaAsig, setColorTemaAsig] = useState("blue");
  const [formatoImpresionAsig, setFormatoImpresionAsig] = useState("horizontal");

  // Cargar valores existentes
  useEffect(() => {
    if (configuraciones) {
      const cierreAsig = configuraciones.find(
        (c) => c.programa_tipo === "asignaciones" && c.clave === "cierre_automatico"
      );
      if (cierreAsig?.valor) {
        setCierreAsigActivo((cierreAsig.valor as any).activo ?? true);
        setCierreAsigDia(String((cierreAsig.valor as any).dia || 20));
      }

      const publAsig = configuraciones.find(
        (c) => c.programa_tipo === "asignaciones" && c.clave === "publicacion_anticipada"
      );
      if (publAsig?.valor) {
        setPublAnticipadaAsigActivo((publAsig.valor as any).activo ?? false);
        setPublAnticipadaAsigDia(String((publAsig.valor as any).dia || 20));
      }

      // Asignaciones
      const validacion = configuraciones.find(
        (c) => c.programa_tipo === "asignaciones" && c.clave === "validacion_consecutiva"
      );
      if (validacion?.valor) {
        setValidacionConsecutiva(validacion.valor.habilitado ?? true);
      }
      const acomMax = configuraciones.find(
        (c) => c.programa_tipo === "asignaciones" && c.clave === "acomodadores_max_mes"
      );
      setAcomodadoresMaxMes(String(acomMax?.valor?.maximo ?? 2));

      const soloAncianos = configuraciones.find(
        (c) => c.programa_tipo === "asignaciones" && c.clave === "solo_ancianos_acomodador_auditorio"
      );
      setSoloAncianosAcomodador(!!soloAncianos?.valor?.habilitado);

      const nota = configuraciones.find(
        (c) => c.programa_tipo === "asignaciones" && c.clave === "nota_asignaciones"
      );
      if (nota?.valor) {
        setMostrarNota(nota.valor.mostrar ?? true);
        setTextoNota(nota.valor.texto || "");
      }

      const aseoAreasCfg = configuraciones.find(
        (c) => c.programa_tipo === "asignaciones" && c.clave === "aseo_areas"
      );
      if (Array.isArray(aseoAreasCfg?.valor?.areas) && aseoAreasCfg!.valor.areas.length > 0) {
        setAseoAreas(
          aseoAreasCfg!.valor.areas
            .slice(0, 5)
            .map((a: any) => ({ label: String(a?.label ?? "") }))
        );
      } else {
        // Fallback a la cantidad legacy si existía
        const aseoGrupos = configuraciones.find(
          (c) => c.programa_tipo === "asignaciones" && c.clave === "aseo_grupos_por_reunion"
        );
        const cant = Number(aseoGrupos?.valor?.cantidad) || 2;
        setAseoAreas(
          Array.from({ length: Math.min(Math.max(cant, 1), 5) }, (_, i) => ({
            label: i === 0 ? "Auditorio y plataforma" : i === 1 ? "Baños, hall de entrada y sala B" : "",
          }))
        );
      }

      const aseoUsarAreasCfg = configuraciones.find(
        (c) => c.programa_tipo === "asignaciones" && c.clave === "aseo_usar_areas"
      );
      setAseoUsarAreas(aseoUsarAreasCfg?.valor?.habilitado ?? true);
      const aseoCantCfg = configuraciones.find(
        (c) => c.programa_tipo === "asignaciones" && c.clave === "aseo_grupos_por_reunion"
      );
      setAseoCantidad(String(Math.min(5, Math.max(1, Number(aseoCantCfg?.valor?.cantidad) || 2))));
      const hospCantCfg = configuraciones.find(
        (c) => c.programa_tipo === "asignaciones" && c.clave === "hospitalidad_grupos_por_reunion"
      );
      setHospCantidad(String(Math.min(5, Math.max(1, Number(hospCantCfg?.valor?.cantidad) || 1))));
      const hospHomCfg = configuraciones.find(
        (c) => c.programa_tipo === "asignaciones" && c.clave === "hospitalidad_homologar_aseo"
      );
      setHospHomologar(hospHomCfg?.valor?.habilitado === true);

      const rotAseo = configuraciones.find(
        (c) => c.programa_tipo === "asignaciones" && c.clave === "rotacion_grupo_inicial_aseo"
      );
      if (rotAseo?.valor?.numero) setGrupoInicialAseo(String(rotAseo.valor.numero));

      const rotHosp = configuraciones.find(
        (c) => c.programa_tipo === "asignaciones" && c.clave === "rotacion_grupo_inicial_hospitalidad"
      );
      if (rotHosp?.valor?.numero) setGrupoInicialHospitalidad(String(rotHosp.valor.numero));

      const formatoAsigConfig = configuraciones.find(
        (c) => c.programa_tipo === "asignaciones" && c.clave === "formato_impresion"
      );
      if (formatoAsigConfig?.valor) {
        setFormatoImpresionAsig(formatoAsigConfig.valor.formato || "horizontal");
      }

      const colorAsigConfig = configuraciones.find(
        (c) => c.programa_tipo === "asignaciones" && c.clave === "color_tema"
      );
      if (colorAsigConfig?.valor?.color) {
        setColorTemaAsig(colorAsigConfig.valor.color);
      }
    }
  }, [configuraciones]);

  const handleGuardarAsignaciones = async () => {
    // Estado previo del toggle (antes de guardar)
    const prevSoloAncianos = !!configuraciones?.find(
      (c) => c.programa_tipo === "asignaciones" && c.clave === "solo_ancianos_acomodador_auditorio"
    )?.valor?.habilitado;

    await actualizarConfiguracion.mutateAsync({
      programaTipo: "asignaciones",
      clave: "validacion_consecutiva",
      valor: { habilitado: validacionConsecutiva },
    });
    await actualizarConfiguracion.mutateAsync({
      programaTipo: "asignaciones",
      clave: "acomodadores_max_mes",
      valor: { maximo: Math.min(10, Math.max(1, parseInt(acomodadoresMaxMes) || 2)) },
    });
    await actualizarConfiguracion.mutateAsync({
      programaTipo: "asignaciones",
      clave: "solo_ancianos_acomodador_auditorio",
      valor: { habilitado: soloAncianosAcomodador },
    });

    // Si se activó el toggle: quitar 'acomodador_auditorio' de no-ancianos
    if (soloAncianosAcomodador && !prevSoloAncianos && congregacionActual) {
      try {
        const { data: rows, error: selErr } = await supabase
          .from("participantes")
          .select("id, responsabilidad")
          .eq("congregacion_id", congregacionActual.id);
        if (!selErr && rows) {
          const afectados = rows.filter((r: any) => {
            const arr: string[] = Array.isArray(r.responsabilidad) ? r.responsabilidad : [];
            return arr.includes("acomodador_auditorio") && !arr.includes("anciano");
          });
          await Promise.all(
            afectados.map((r: any) =>
              supabase
                .from("participantes")
                .update({
                  responsabilidad: (r.responsabilidad as string[]).filter(
                    (v) => v !== "acomodador_auditorio"
                  ),
                })
                .eq("id", r.id)
            )
          );
          if (afectados.length > 0) {
            toast({
              title: "Asignaciones actualizadas",
              description: `Se eliminó "Acomodador Auditorio" de ${afectados.length} participante(s) no ancianos.`,
            });
          }
        }
      } catch (e) {
        console.error("Error al limpiar acomodador_auditorio:", e);
      }
    }

    await actualizarConfiguracion.mutateAsync({
      programaTipo: "asignaciones",
      clave: "nota_asignaciones",
      valor: { mostrar: mostrarNota, texto: textoNota },
    });
    const areasLimpias = aseoAreas
      .map((a) => ({ label: (a.label || "").trim() }))
      .filter((a) => a.label.length > 0)
      .slice(0, 5);
    const areasParaGuardar = areasLimpias.length > 0 ? areasLimpias : [{ label: "Aseo" }];
    await actualizarConfiguracion.mutateAsync({
      programaTipo: "asignaciones",
      clave: "aseo_areas",
      valor: { areas: areasParaGuardar },
    });
    await actualizarConfiguracion.mutateAsync({
      programaTipo: "asignaciones",
      clave: "aseo_usar_areas",
      valor: { habilitado: aseoUsarAreas },
    });
    await actualizarConfiguracion.mutateAsync({
      programaTipo: "asignaciones",
      clave: "aseo_grupos_por_reunion",
      valor: { cantidad: aseoUsarAreas ? areasParaGuardar.length : Math.min(5, Math.max(1, parseInt(aseoCantidad) || 2)) },
    });
    await actualizarConfiguracion.mutateAsync({
      programaTipo: "asignaciones",
      clave: "hospitalidad_grupos_por_reunion",
      valor: { cantidad: Math.min(5, Math.max(1, parseInt(hospCantidad) || 1)) },
    });
    await actualizarConfiguracion.mutateAsync({
      programaTipo: "asignaciones",
      clave: "hospitalidad_homologar_aseo",
      valor: { habilitado: hospHomologar },
    });
    await actualizarConfiguracion.mutateAsync({
      programaTipo: "asignaciones",
      clave: "rotacion_grupo_inicial_aseo",
      valor: { numero: parseInt(grupoInicialAseo) || 1 },
    });
    await actualizarConfiguracion.mutateAsync({
      programaTipo: "asignaciones",
      clave: "rotacion_grupo_inicial_hospitalidad",
      valor: { numero: parseInt(grupoInicialHospitalidad) || 1 },
    });
    await actualizarConfiguracion.mutateAsync({
      programaTipo: "asignaciones",
      clave: "formato_impresion",
      valor: { formato: formatoImpresionAsig },
    });
    await actualizarConfiguracion.mutateAsync({
      programaTipo: "asignaciones",
      clave: "color_tema",
      valor: { color: colorTemaAsig },
    });
    await actualizarConfiguracion.mutateAsync({
      programaTipo: "asignaciones",
      clave: "cierre_automatico",
      valor: { activo: cierreAsigActivo, dia: Math.min(28, Math.max(1, parseInt(cierreAsigDia) || 20)) },
    });
    await actualizarConfiguracion.mutateAsync({
      programaTipo: "asignaciones",
      clave: "publicacion_anticipada",
      valor: { activo: publAnticipadaAsigActivo, dia: Math.min(28, Math.max(1, parseInt(publAnticipadaAsigDia) || 20)) },
    });
  };

  return (
    <>
          <Card>
            <CardHeader className="pb-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <CardTitle className="text-primary text-lg">Opciones de Validación</CardTitle>
                  <CardDescription>Reglas específicas para el programa de asignaciones</CardDescription>
                </div>
                <Button onClick={handleGuardarAsignaciones} disabled={actualizarConfiguracion.isPending || !puedeEditarAsig} className="shrink-0">
                  <Save className="h-4 w-4 mr-2" />
                  Guardar
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-start space-x-3">
                <Checkbox
                  id="validacion-consecutiva"
                  checked={validacionConsecutiva}
                  onCheckedChange={(checked) => setValidacionConsecutiva(checked === true)}
                />
                <div className="space-y-1">
                  <Label htmlFor="validacion-consecutiva" className="font-medium cursor-pointer">
                    No utilizar participantes en 2 reuniones seguidas
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Si está activada, un participante usado en martes no podrá ser usado en el domingo siguiente, y viceversa
                  </p>
                </div>
              </div>

              <div className="flex items-start justify-between gap-3 pt-2 border-t">
                <div className="space-y-1">
                  <Label htmlFor="acomodadores-max-mes" className="font-medium">
                    Máximo de veces por mes en Acomodación
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Cuántas veces puede acomodar un mismo participante en el mes (Auditorio y Entradas suman juntos). El programa
                    automático reparte primero sin repetir y solo repite si no alcanza la gente.
                  </p>
                </div>
                <Input
                  id="acomodadores-max-mes"
                  type="number"
                  min={1}
                  max={10}
                  value={acomodadoresMaxMes}
                  onChange={(e) => setAcomodadoresMaxMes(e.target.value)}
                  className="w-20 shrink-0"
                  disabled={!puedeEditarAsig}
                />
              </div>

              <div className="flex items-start justify-between gap-3 pt-2 border-t">
                <div className="space-y-1">
                  <Label htmlFor="solo-ancianos-acomodador" className="font-medium cursor-pointer">
                    Solo Ancianos pueden ser Acomodadores de Auditorio
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Si está activado, en la ficha del participante el checkbox "Acomodador Auditorio" solo se habilita para Ancianos.
                    Al activarlo se eliminará esta asignación de todos los participantes que no sean Ancianos.
                  </p>
                </div>
                <Switch
                  id="solo-ancianos-acomodador"
                  checked={soloAncianosAcomodador}
                  onCheckedChange={(checked) => setSoloAncianosAcomodador(checked === true)}
                  disabled={!puedeEditarAsig}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-primary text-lg">Nota en Asignaciones del Día</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-start space-x-3">
                <Checkbox
                  id="mostrar-nota"
                  checked={mostrarNota}
                  onCheckedChange={(checked) => setMostrarNota(checked === true)}
                />
                <div className="space-y-1">
                  <Label htmlFor="mostrar-nota" className="font-medium cursor-pointer">
                    Mostrar nota al final de asignaciones del día
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Si está activada, se mostrará una nota informativa en la página de inicio
                  </p>
                </div>
              </div>
              {mostrarNota && (
                <div className="space-y-2">
                  <Label>Texto de la nota</Label>
                  <Textarea
                    value={textoNota}
                    onChange={(e) => setTextoNota(e.target.value)}
                    placeholder="Escriba el texto de la nota..."
                    className="min-h-[100px]"
                  />
                  <p className="text-xs text-muted-foreground">
                    Este mensaje aparecerá al final del recuadro de asignaciones del día
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-primary text-lg">Asignaciones de Servicio (Aseo y Hospitalidad)</CardTitle>
              <CardDescription>Parámetros de rotación de grupos para las asignaciones del salón</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <Label className="font-medium">Usar áreas de limpieza</Label>
                  <p className="text-xs text-muted-foreground">
                    Activado: cada grupo de Aseo tiene un área asignada (por ejemplo "Auditorio y plataforma"). Desactivado: se asigna
                    la cantidad de grupos que indiques, sin áreas.
                  </p>
                </div>
                <Switch checked={aseoUsarAreas} onCheckedChange={setAseoUsarAreas} />
              </div>

              {aseoUsarAreas ? (
              <div className="space-y-2">
                <Label>Áreas de Aseo por reunión</Label>
                <p className="text-xs text-muted-foreground">
                  Define los espacios que se asignan a cada grupo en cada reunión (por ejemplo: "Auditorio y plataforma" o "Baños, hall de entrada y sala B"). Se permiten entre 1 y 5 áreas.
                </p>
                <div className="space-y-2">
                  {aseoAreas.map((area, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <Badge variant="secondary" className="shrink-0">{idx + 1}</Badge>
                      <Input
                        value={area.label}
                        onChange={(e) => {
                          const copy = [...aseoAreas];
                          copy[idx] = { label: e.target.value };
                          setAseoAreas(copy);
                        }}
                        placeholder={`Descripción del área ${idx + 1}`}
                        maxLength={120}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setAseoAreas(aseoAreas.filter((_, i) => i !== idx))}
                        disabled={aseoAreas.length <= 1}
                        title="Quitar área"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setAseoAreas([...aseoAreas, { label: "" }])}
                  disabled={aseoAreas.length >= 5}
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Agregar área
                </Button>
              </div>
              ) : (
                <div className="space-y-2">
                  <Label>Grupos de Aseo por reunión</Label>
                  <Select value={aseoCantidad} onValueChange={setAseoCantidad}>
                    <SelectTrigger className="w-full md:w-[220px]"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <SelectItem key={n} value={String(n)}>{n} {n === 1 ? "grupo" : "grupos"}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">Cuántos grupos tienen Aseo en cada reunión (entre 1 y 5).</p>
                </div>
              )}

              <div className="space-y-4 pt-2 border-t">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <Label className="font-medium">Homologar Hospitalidad con Aseo</Label>
                    <p className="text-xs text-muted-foreground">
                      Activado: Hospitalidad usa los mismos grupos que Aseo ese día. Desactivado: Hospitalidad tiene su propia rotación y
                      cantidad de grupos (pueden coincidir o no con los de Aseo).
                    </p>
                  </div>
                  <Switch checked={hospHomologar} onCheckedChange={setHospHomologar} />
                </div>
                {!hospHomologar && (
                  <div className="space-y-2">
                    <Label>Grupos de Hospitalidad por reunión</Label>
                    <Select value={hospCantidad} onValueChange={setHospCantidad}>
                      <SelectTrigger className="w-full md:w-[220px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <SelectItem key={n} value={String(n)}>{n} {n === 1 ? "grupo" : "grupos"}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">Cuántos grupos tienen Hospitalidad en cada reunión de fin de semana (entre 1 y 5).</p>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Grupo inicial - Aseo</Label>
                  <Select value={grupoInicialAseo} onValueChange={setGrupoInicialAseo}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Array.from({length: parseInt(numeroGrupos) || 10}, (_, i) => i+1).map(n => (
                        <SelectItem key={n} value={String(n)}>Grupo {n}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">Grupo con el que arranca la rotación de Aseo el primer mes</p>
                </div>
                <div className="space-y-2">
                  <Label>Grupo inicial - Hospitalidad</Label>
                  <Select value={grupoInicialHospitalidad} onValueChange={setGrupoInicialHospitalidad}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Array.from({length: parseInt(numeroGrupos) || 10}, (_, i) => i+1).map(n => (
                        <SelectItem key={n} value={String(n)}>Grupo {n}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">Grupo con el que arranca la rotación de Hospitalidad el primer mes</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-primary text-lg">Formato de Impresión / PDF</CardTitle>
              <CardDescription>Define el estilo visual del programa al imprimir o publicar</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <Label>Formato</Label>
              <Select value={formatoImpresionAsig} onValueChange={setFormatoImpresionAsig}>
                <SelectTrigger className="w-full md:w-[420px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="horizontal">
                    Horizontal (Asignaciones por filas, fechas en columnas)
                  </SelectItem>
                  <SelectItem value="vertical">
                    Vertical (Fechas por filas, asignaciones agrupadas en columnas)
                  </SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                "Horizontal" es el formato actual. "Vertical" usa el modelo con cabecera de categorías y la primera columna con el día.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-4">
              <div className="flex items-center gap-2">
                <Palette className="h-5 w-5 text-primary" />
                <CardTitle className="text-primary text-lg">Color del Programa</CardTitle>
              </div>
              <CardDescription>
                Color base del programa de Asignaciones de Servicio al imprimir o publicar (independiente del color del tema de la congregación)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ColorSelector
                value={colorTemaAsig}
                onChange={setColorTemaAsig}
                label=""
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-primary text-lg">Cierre de Programa</CardTitle>
              <CardDescription>Configura si el programa se cierra automáticamente por fecha</CardDescription>
            </CardHeader>
            <CardContent>
              <CierreAutomaticoConfig
                activo={cierreAsigActivo}
                dia={cierreAsigDia}
                onActivoChange={setCierreAsigActivo}
                onDiaChange={setCierreAsigDia}
                disabled={!puedeEditarAsig}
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
                activo={publAnticipadaAsigActivo}
                dia={publAnticipadaAsigDia}
                onActivoChange={setPublAnticipadaAsigActivo}
                onDiaChange={setPublAnticipadaAsigDia}
                disabled={!puedeEditarAsig}
              />
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button onClick={handleGuardarAsignaciones} disabled={actualizarConfiguracion.isPending || !puedeEditarAsig}>
              <Save className="h-4 w-4 mr-2" />
              Guardar
            </Button>
          </div>
    </>
  );
}
