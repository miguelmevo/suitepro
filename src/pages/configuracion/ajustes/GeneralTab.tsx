import { HorariosReunion } from "@/components/configuracion/HorariosReunion";
import { armarDiasReunion, filasDeHorario, type ConfigDiasReunion } from "@/lib/horario-reunion";
import { useState, useEffect, useMemo } from "react";
import { Save, Info, Globe, Calendar, Plus, Pencil, Trash2, Building, Palette } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useConfiguracionSistema } from "@/hooks/useConfiguracionSistema";
import { useGruposPredicacion } from "@/hooks/useGruposPredicacion";
import { useDiasEspeciales, type DiaEspecial } from "@/hooks/useDiasEspeciales";
import { useCongregacion } from "@/contexts/CongregacionContext";
import { ColorSelector } from "@/components/congregaciones/ColorSelector";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { applyColorTheme } from "@/lib/congregation-colors";
import { usePermisos } from "@/hooks/usePermisos";
import { GRUPOS_OPTIONS, hoyISO } from "./constantes";
import { ModalFechaDiaEspecial } from "./ModalFechaDiaEspecial";
import { PROGRAMAS_OPTIONS, BLOQUEO_OPTIONS } from "./constantes";

/** Pestaña General: congregación, días de reunión, grupos, días especiales y privacidad. */
interface Props {
  // Compartido con la pestaña Asignaciones: vive en la página.
  numeroGrupos: string;
  setNumeroGrupos: (valor: string) => void;
}

export function GeneralTab({ numeroGrupos, setNumeroGrupos }: Props) {
  const { configuraciones, actualizarConfiguracion } = useConfiguracionSistema();
  const { congregacionActual } = useCongregacion();
  const { toast } = useToast();
  const { canEdit, canCreate, canDelete } = usePermisos();
  const { sincronizarGrupos } = useGruposPredicacion();
  const { diasEspeciales, crearDiaEspecial, actualizarDiaEspecial, eliminarDiaEspecial, isLoading: loadingFechas } = useDiasEspeciales();
  const fechasEspeciales = useMemo(() => diasEspeciales.filter((d) => !!d.fecha), [diasEspeciales]);
  const [modalFechasOpen, setModalFechasOpen] = useState(false);
  const [editandoFecha, setEditandoFecha] = useState<DiaEspecial | null>(null);
  const puedeEditarGeneral = canEdit("ajustes_general");
  const puedeCrearDias = canCreate("configuracion_dias_especiales");
  const puedeEditarDias = canEdit("configuracion_dias_especiales");
  const puedeEliminarDias = canDelete("configuracion_dias_especiales");

  const [nombreCongregacion, setNombreCongregacion] = useState("");
  const [colorPrimario, setColorPrimario] = useState("blue");
  const [horarios, setHorarios] = useState(() => filasDeHorario(undefined, hoyISO()));
  const [diaCierreProgramas, setDiaCierreProgramas] = useState("20");
  const [consentimientoObligatorio, setConsentimientoObligatorio] = useState(false);

  // Cargar valores existentes
  useEffect(() => {
    if (configuraciones) {
      // Nombre de la congregación
      const nombreConfig = configuraciones.find(
        (c) => c.programa_tipo === "general" && c.clave === "nombre_congregacion"
      );
      if (nombreConfig?.valor) {
        const valor = nombreConfig.valor;
        setNombreCongregacion(typeof valor === 'object' && valor.nombre ? valor.nombre : (typeof valor === 'string' ? valor : ""));
      }

      // Cargar color de la congregación actual
      if (congregacionActual?.color_primario) {
        setColorPrimario(congregacionActual.color_primario);
      }

      // General (transversal)
      const diasReunion = configuraciones.find(
        (c) => c.programa_tipo === "general" && c.clave === "dias_reunion"
      );
      setHorarios(filasDeHorario(diasReunion?.valor as ConfigDiasReunion | undefined, hoyISO()));

      const gruposConfig = configuraciones.find(
        (c) => c.programa_tipo === "general" && c.clave === "numero_grupos"
      );
      if (gruposConfig?.valor) {
        setNumeroGrupos(String(gruposConfig.valor.cantidad) || "10");
      }

      const cierreConfig = configuraciones.find(
        (c) => c.programa_tipo === "general" && c.clave === "dia_cierre_programas"
      );
      if (cierreConfig?.valor?.dia) {
        setDiaCierreProgramas(String(cierreConfig.valor.dia));
      }

      const consentimientoConfig = configuraciones.find(
        (c) => c.programa_tipo === "general" && c.clave === "consentimiento"
      );
      setConsentimientoObligatorio(consentimientoConfig?.valor?.obligatorio === true);
    }
  }, [configuraciones]);

  const handleGuardarGeneral = async () => {
    // Se valida antes de guardar nada.
    const dias = armarDiasReunion(horarios.filas, horarios.nueva, horarios.zoom, hoyISO());
    if (dias.error !== undefined) {
      toast({ title: dias.error, variant: "destructive" });
      return;
    }

    // Guardar nombre de la congregación (siempre en mayúsculas)
    await actualizarConfiguracion.mutateAsync({
      programaTipo: "general",
      clave: "nombre_congregacion",
      valor: { nombre: nombreCongregacion.toUpperCase() },
    });

    // Guardar color de la congregación en la tabla congregaciones
    if (congregacionActual) {
      const { error } = await supabase
        .from("congregaciones")
        .update({ color_primario: colorPrimario })
        .eq("id", congregacionActual.id);
      
      if (error) {
        toast({
          title: "Error",
          description: "No se pudo guardar el color",
          variant: "destructive",
        });
      } else {
        // Aplicar el nuevo color inmediatamente
        applyColorTheme(colorPrimario);
      }
    }

    await actualizarConfiguracion.mutateAsync({
      programaTipo: "general",
      clave: "dias_reunion",
      valor: dias.valor,
    });
    await actualizarConfiguracion.mutateAsync({
      programaTipo: "general",
      clave: "numero_grupos",
      valor: { cantidad: parseInt(numeroGrupos) },
    });
    await actualizarConfiguracion.mutateAsync({
      programaTipo: "general",
      clave: "dia_cierre_programas",
      valor: { dia: Math.min(28, Math.max(1, parseInt(diaCierreProgramas) || 20)) },
    });
    await actualizarConfiguracion.mutateAsync({
      programaTipo: "general",
      clave: "consentimiento",
      valor: { obligatorio: consentimientoObligatorio },
    });
    // Sincronizar grupos después de guardar
    sincronizarGrupos.mutate(parseInt(numeroGrupos));
  };
  const handleAgregarFecha = () => {
    setEditandoFecha(null);
    setModalFechasOpen(true);
  };

  const handleEditarFecha = (f: DiaEspecial) => {
    setEditandoFecha(f);
    setModalFechasOpen(true);
  };

  return (
    <>
          <Card>
            <CardHeader className="pb-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Building className="h-5 w-5 text-primary" />
                    <CardTitle className="text-primary text-lg">Información de la Congregación</CardTitle>
                  </div>
                  <CardDescription>
                    Configura el nombre de la congregación que se mostrará en el sistema
                  </CardDescription>
                </div>
                <Button onClick={handleGuardarGeneral} disabled={actualizarConfiguracion.isPending || !puedeEditarGeneral} className="shrink-0">
                  <Save className="h-4 w-4 mr-2" />
                  Guardar
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label>Nombre de la Congregación</Label>
                <Input
                  placeholder="Ej: VILLA REAL"
                  value={nombreCongregacion}
                  onChange={(e) => setNombreCongregacion(e.target.value.toUpperCase())}
                  className="max-w-md uppercase"
                />
                <p className="text-xs text-muted-foreground">
                  Este nombre se mostrará en el encabezado del sistema
                </p>
              </div>
              
              <div className="space-y-2">
                <div className="flex items-center gap-2 mb-2">
                  <Palette className="h-4 w-4 text-muted-foreground" />
                  <Label>Color del Tema</Label>
                </div>
                <ColorSelector
                  value={colorPrimario}
                  onChange={setColorPrimario}
                  label=""
                />
                <p className="text-xs text-muted-foreground">
                  Define el color principal de la interfaz para esta congregación
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-4">
              <div className="flex items-center gap-2">
                <Globe className="h-5 w-5 text-primary" />
                <CardTitle className="text-primary text-lg">Días de Reunión</CardTitle>
              </div>
              <CardDescription>
                Configuración transversal que aplica a todos los programas
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <HorariosReunion
                {...horarios}
                onChange={(cambio) => setHorarios((h) => ({ ...h, ...cambio }))}
                disabled={!puedeEditarGeneral}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-primary text-lg">Configuración de Grupos de Predicación</CardTitle>
              <CardDescription>Define cuántos grupos de predicación tiene la congregación</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Número de Grupos</Label>
                <Select value={numeroGrupos} onValueChange={setNumeroGrupos}>
                  <SelectTrigger className="w-[200px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {GRUPOS_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Los grupos de predicación se mostrarán dinámicamente en la página de Grupos de Predicación
                </p>
              </div>

              <div className="space-y-2 pt-4 border-t">
                <Label>Día de cierre mensual de programas</Label>
                <Input
                  type="number"
                  min={1}
                  max={28}
                  value={diaCierreProgramas}
                  onChange={(e) => setDiaCierreProgramas(e.target.value)}
                  className="w-[200px]"
                />
                <p className="text-xs text-muted-foreground">
                  Desde ese día del mes, los programas del mes en curso y meses anteriores quedan cerrados.
                  Solo un super administrador puede modificar programas cerrados. Default: 20.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Calendar className="h-5 w-5 text-primary" />
                  <CardTitle className="text-primary text-lg">Días Especiales</CardTitle>
                </div>
                {puedeCrearDias && (
                  <Button variant="outline" size="sm" onClick={handleAgregarFecha}>
                    <Plus className="h-4 w-4 mr-1.5" />
                    Agregar
                  </Button>
                )}
              </div>
              <CardDescription>
                Asigna una fecha a un motivo (asamblea, conmemoración, etc.) y en qué programas debe
                bloquearse automáticamente al abrir el mes correspondiente.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loadingFechas ? (
                <div className="text-center py-4">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary mx-auto"></div>
                </div>
              ) : fechasEspeciales.length === 0 ? (
                <p className="text-muted-foreground text-sm text-center py-4">
                  No hay días especiales configurados
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Fecha</TableHead>
                        <TableHead>Motivo</TableHead>
                        <TableHead>Bloqueo</TableHead>
                        <TableHead>Aplica a</TableHead>
                        <TableHead className="text-right">Acciones</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {fechasEspeciales.map((f) => (
                        <TableRow key={f.id}>
                          <TableCell className="whitespace-nowrap">
                            {format(new Date(f.fecha + "T00:00:00"), "d MMM yyyy", { locale: es })}
                            {f.fecha_fin && ` – ${format(new Date(f.fecha_fin + "T00:00:00"), "d MMM", { locale: es })}`}
                          </TableCell>
                          <TableCell className="max-w-[220px] truncate" title={f.nombre}>
                            {f.nombre}
                            {f.mostrar_en_inicio && (
                              <Badge variant="secondary" className="text-[10px] ml-1.5 align-middle">Inicio</Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary" className="text-xs">
                              {BLOQUEO_OPTIONS.find((o) => o.value === f.bloqueo_tipo)?.label}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {f.programas.map((p) => (
                                <Badge key={p} variant="outline" className="text-xs">
                                  {PROGRAMAS_OPTIONS.find((o) => o.value === p)?.label}
                                </Badge>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex gap-1 justify-end">
                              {puedeEditarDias && (
                                <Button size="icon" variant="ghost" onClick={() => handleEditarFecha(f)}>
                                  <Pencil className="h-4 w-4" />
                                </Button>
                              )}
                              {puedeEliminarDias && (
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="text-destructive hover:text-destructive"
                                  onClick={() => eliminarDiaEspecial.mutate(f.id)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          <ModalFechaDiaEspecial
            open={modalFechasOpen}
            onOpenChange={setModalFechasOpen}
            editando={editandoFecha}
            onCrear={(d) => crearDiaEspecial.mutate(d)}
            onActualizar={(d) => actualizarDiaEspecial.mutate(d)}
            puedeGuardar={editandoFecha ? puedeEditarDias : puedeCrearDias}
          />

          <Card>
            <CardHeader>
              <CardTitle className="text-primary text-lg">Privacidad y consentimiento</CardTitle>
              <CardDescription>Aceptación del tratamiento de datos personales al iniciar sesión</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <Label>Consentimiento obligatorio</Label>
                  <p className="text-xs text-muted-foreground">
                    Activado: quien no acepte no puede seguir usando la plataforma. Desactivado: el mensaje aparece al abrir la app cada 3 días
                    pero se puede dejar para después. Por defecto está desactivado.
                  </p>
                </div>
                <Switch
                  checked={consentimientoObligatorio}
                  onCheckedChange={setConsentimientoObligatorio}
                  disabled={!puedeEditarGeneral}
                />
              </div>
            </CardContent>
          </Card>

          <Alert className="bg-amber-50 border-amber-200 dark:bg-amber-950/40 dark:border-amber-800">
            <Info className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <AlertDescription className="text-amber-800 dark:text-amber-300">
              <ul className="list-disc ml-4 space-y-1 text-sm">
                <li>Los días de reunión configurados aquí se utilizan en todos los programas</li>
                <li>Al cambiar el número de grupos, se crearán o desactivarán grupos automáticamente</li>
                <li>Los cambios afectarán los nuevos programas que se generen</li>
              </ul>
            </AlertDescription>
          </Alert>

          <div className="flex justify-end">
            <Button onClick={handleGuardarGeneral} disabled={actualizarConfiguracion.isPending || !puedeEditarGeneral}>
              <Save className="h-4 w-4 mr-2" />
              Guardar
            </Button>
          </div>
    </>
  );
}
