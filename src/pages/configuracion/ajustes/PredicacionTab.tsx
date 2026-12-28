import { esSuperAdminEmail } from "@/lib/superAdmin";
import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Save, Link2, FileText } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useConfiguracionSistema } from "@/hooks/useConfiguracionSistema";
import { useCongregacion } from "@/contexts/CongregacionContext";
import { CierreAutomaticoConfig } from "@/components/configuracion/CierreAutomaticoConfig";
import { PublicacionAnticipadaConfig } from "@/components/configuracion/PublicacionAnticipadaConfig";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { usePermisos } from "@/hooks/usePermisos";

/** Pestaña Predicación. */
export function PredicacionTab() {
  const { configuraciones, actualizarConfiguracion } = useConfiguracionSistema();
  const { congregacionActual } = useCongregacion();
  const { toast } = useToast();
  const { canEdit } = usePermisos();
  // Usuarios de la congregación (para elegir destinatarios de la
  // notificación de manzanas trabajadas).
  const { data: usuariosCongregacion = [] } = useQuery({
    queryKey: ["usuarios-congregacion-notificaciones", congregacionActual?.id],
    queryFn: async () => {
      const { data: vinculos, error: errVinculos } = await supabase
        .from("usuarios_congregacion")
        .select("user_id")
        .eq("congregacion_id", congregacionActual!.id)
        .eq("activo", true);
      if (errVinculos) throw errVinculos;
      const userIds = (vinculos || []).map((v) => v.user_id);
      if (userIds.length === 0) return [];
      const { data: perfiles, error: errPerfiles } = await supabase
        .from("profiles")
        .select("id, nombre, apellido, email")
        .in("id", userIds);
      if (errPerfiles) throw errPerfiles;
      return (perfiles || []).filter((p) => !esSuperAdminEmail(p.email)).sort((a, b) => (a.nombre || "").localeCompare(b.nombre || ""));
    },
    enabled: !!congregacionActual?.id,
  });
  const puedeEditarPred = canEdit("ajustes_predicacion");

  const [cierrePredActivo, setCierrePredActivo] = useState(true);
  const [cierrePredDia, setCierrePredDia] = useState("20");
  const [publAnticipadaPredActivo, setPublAnticipadaPredActivo] = useState(false);
  const [publAnticipadaPredDia, setPublAnticipadaPredDia] = useState("20");
  const [cantidadHistorial, setCantidadHistorial] = useState("6");
  const [linkRegistroManzanas, setLinkRegistroManzanas] = useState("");
  const [planoGeneralUrl, setPlanoGeneralUrl] = useState("");
  const [subiendoPlanoGeneral, setSubiendoPlanoGeneral] = useState(false);
  const [letraMaximaManzanas, setLetraMaximaManzanas] = useState("P");
  const [notificarManzanasActivo, setNotificarManzanasActivo] = useState(false);
  const [notificarManzanasDestinatarios, setNotificarManzanasDestinatarios] = useState<string[]>([]);
  const [formatoImpresion, setFormatoImpresion] = useState("tabla");
  const [asociacionGrupos, setAsociacionGrupos] = useState(false);
  const [horarioLibreActivo, setHorarioLibreActivo] = useState(false);
  const [bloqueoManzanasActivo, setBloqueoManzanasActivo] = useState(false);
  const [horasBloqueo, setHorasBloqueo] = useState("12");

  // Cargar valores existentes
  useEffect(() => {
    if (configuraciones) {
      setHorarioLibreActivo(
        configuraciones.find((c) => c.programa_tipo === "predicacion" && c.clave === "horario_libre")?.valor?.activo === true
      );
      setHorasBloqueo(String(
        configuraciones.find((c) => c.programa_tipo === "predicacion" && c.clave === "bloqueo_manzanas")?.valor?.horas ?? 12
      ));
      setBloqueoManzanasActivo(
        configuraciones.find((c) => c.programa_tipo === "predicacion" && c.clave === "bloqueo_manzanas")?.valor?.activo === true
      );

      const cierrePred = configuraciones.find(
        (c) => c.programa_tipo === "predicacion" && c.clave === "cierre_automatico"
      );
      if (cierrePred?.valor) {
        setCierrePredActivo((cierrePred.valor as any).activo ?? true);
        setCierrePredDia(String((cierrePred.valor as any).dia || 20));
      }

      const publPred = configuraciones.find(
        (c) => c.programa_tipo === "predicacion" && c.clave === "publicacion_anticipada"
      );
      if (publPred?.valor) {
        setPublAnticipadaPredActivo((publPred.valor as any).activo ?? false);
        setPublAnticipadaPredDia(String((publPred.valor as any).dia || 20));
      }

      // Predicación
      const historialConfig = configuraciones.find(
        (c) => c.programa_tipo === "predicacion" && c.clave === "cantidad_historial"
      );
      if (historialConfig?.valor) {
        setCantidadHistorial(String(historialConfig.valor.cantidad) || "6");
      }

      const linkManzanasConfig = configuraciones.find(
        (c) => c.programa_tipo === "predicacion" && c.clave === "link_registro_manzanas"
      );
      if (linkManzanasConfig?.valor) {
        setLinkRegistroManzanas(linkManzanasConfig.valor.url || "");
      }

      const planoGeneralConfig = configuraciones.find(
        (c) => c.programa_tipo === "predicacion" && c.clave === "plano_general_url"
      );
      if (planoGeneralConfig?.valor) {
        setPlanoGeneralUrl(planoGeneralConfig.valor.url || "");
      }

      const letraManzanasConfig = configuraciones.find(
        (c) => c.programa_tipo === "predicacion" && c.clave === "letra_maxima_manzanas"
      );
      if (letraManzanasConfig?.valor) {
        setLetraMaximaManzanas(letraManzanasConfig.valor.letra || "P");
      }

      const formatoConfig = configuraciones.find(
        (c) => c.programa_tipo === "predicacion" && c.clave === "formato_impresion"
      );
      if (formatoConfig?.valor) {
        setFormatoImpresion(formatoConfig.valor.formato || "tabla");
      }

      const asociacionConfig = configuraciones.find(
        (c) => c.programa_tipo === "predicacion" && c.clave === "asociacion_grupos"
      );
      if (asociacionConfig?.valor) {
        setAsociacionGrupos(asociacionConfig.valor.habilitado ?? false);
      }

      const notificarManzanasConfig = configuraciones.find(
        (c) => c.programa_tipo === "predicacion" && c.clave === "notificar_manzanas"
      );
      if (notificarManzanasConfig?.valor) {
        setNotificarManzanasActivo(notificarManzanasConfig.valor.activo ?? false);
        setNotificarManzanasDestinatarios(notificarManzanasConfig.valor.destinatarios ?? []);
      }
    }
  }, [configuraciones]);

  const handleUploadPlanoGeneral = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !congregacionActual?.id) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"];
    if (!allowedTypes.includes(file.type)) {
      toast({ title: "Tipo de archivo no permitido", description: "Solo JPG, PNG, WebP, GIF o PDF", variant: "destructive" });
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      toast({ title: "Archivo muy grande", description: "Máximo 20MB", variant: "destructive" });
      return;
    }

    setSubiendoPlanoGeneral(true);
    try {
      // Si ya había un plano subido con otra extensión (ej. reemplazar un PNG
      // por un PDF), borrarlo para no dejar archivos huérfanos en el bucket.
      if (planoGeneralUrl) {
        const extAnterior = planoGeneralUrl.split(".").pop()?.split("?")[0]?.toLowerCase();
        if (extAnterior && extAnterior !== file.name.split(".").pop()?.toLowerCase()) {
          await supabase.storage
            .from("planos-generales")
            .remove([`imagenes/${congregacionActual.id}_plano.${extAnterior}`]);
        }
      }

      const fileExt = file.name.split(".").pop()?.toLowerCase() || "png";
      const filePath = `imagenes/${congregacionActual.id}_plano.${fileExt}`;
      const { error: uploadError } = await supabase.storage
        .from("planos-generales")
        .upload(filePath, file, { upsert: true });
      if (uploadError) throw uploadError;
      const { data: urlData } = supabase.storage.from("planos-generales").getPublicUrl(filePath);
      setPlanoGeneralUrl(urlData.publicUrl);
      toast({ title: "Plano subido", description: "Recuerda hacer clic en Guardar para aplicar el cambio." });
    } catch (error: any) {
      toast({ title: "Error al subir el plano", description: error.message, variant: "destructive" });
    } finally {
      setSubiendoPlanoGeneral(false);
    }
  };

  const handleGuardarPredicacion = async () => {
    await actualizarConfiguracion.mutateAsync({
      programaTipo: "predicacion",
      clave: "horario_libre",
      valor: { activo: horarioLibreActivo },
    });
    await actualizarConfiguracion.mutateAsync({
      programaTipo: "predicacion",
      clave: "bloqueo_manzanas",
      valor: { activo: bloqueoManzanasActivo, horas: Number(horasBloqueo) },
    });
    await actualizarConfiguracion.mutateAsync({
      programaTipo: "predicacion",
      clave: "formato_impresion",
      valor: { formato: formatoImpresion },
    });
    await actualizarConfiguracion.mutateAsync({
      programaTipo: "predicacion",
      clave: "cantidad_historial",
      valor: { cantidad: parseInt(cantidadHistorial) },
    });
    await actualizarConfiguracion.mutateAsync({
      programaTipo: "predicacion",
      clave: "link_registro_manzanas",
      valor: { url: linkRegistroManzanas },
    });
    await actualizarConfiguracion.mutateAsync({
      programaTipo: "predicacion",
      clave: "plano_general_url",
      valor: { url: planoGeneralUrl },
    });
    await actualizarConfiguracion.mutateAsync({
      programaTipo: "predicacion",
      clave: "letra_maxima_manzanas",
      valor: { letra: letraMaximaManzanas },
    });
    await actualizarConfiguracion.mutateAsync({
      programaTipo: "predicacion",
      clave: "asociacion_grupos",
      valor: { habilitado: asociacionGrupos },
    });
    await actualizarConfiguracion.mutateAsync({
      programaTipo: "predicacion",
      clave: "cierre_automatico",
      valor: { activo: cierrePredActivo, dia: Math.min(28, Math.max(1, parseInt(cierrePredDia) || 20)) },
    });
    await actualizarConfiguracion.mutateAsync({
      programaTipo: "predicacion",
      clave: "publicacion_anticipada",
      valor: { activo: publAnticipadaPredActivo, dia: Math.min(28, Math.max(1, parseInt(publAnticipadaPredDia) || 20)) },
    });
    await actualizarConfiguracion.mutateAsync({
      programaTipo: "predicacion",
      clave: "notificar_manzanas",
      valor: { activo: notificarManzanasActivo, destinatarios: notificarManzanasDestinatarios },
    });
  };

  return (
    <>
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <CardTitle className="text-primary text-lg">Programa de Predicación</CardTitle>
                  <CardDescription>Configuración específica para este programa</CardDescription>
                </div>
                <Button onClick={handleGuardarPredicacion} disabled={actualizarConfiguracion.isPending || !puedeEditarPred} className="shrink-0">
                  <Save className="h-4 w-4 mr-2" />
                  Guardar
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Formato de Impresión / PDF</Label>
                <Select value={formatoImpresion} onValueChange={setFormatoImpresion}>
                  <SelectTrigger className="w-[300px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="tabla">
                      Tabla (Formato por filas con horarios Mañana/Tarde)
                    </SelectItem>
                    <SelectItem value="calendario">
                      Calendario (Vista mensual tipo cuadrícula semanal)
                    </SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Define el estilo visual del programa al imprimir o generar el PDF para publicar
                </p>
              </div>

              <div className="space-y-2">
                <Label>Cantidad de programas en Historial</Label>
                <Select value={cantidadHistorial} onValueChange={setCantidadHistorial}>
                  <SelectTrigger className="w-[200px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((num) => (
                      <SelectItem key={num} value={String(num)}>
                        {num} {num === 1 ? "programa" : "programas"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Define cuántos programas se mostrarán en la página de Historial
                </p>
              </div>

              <div className="space-y-2">
                <Label>Link de Registro de Manzanas</Label>
                <Input
                  type="url"
                  placeholder="https://forms.google.com/..."
                  value={linkRegistroManzanas}
                  onChange={(e) => setLinkRegistroManzanas(e.target.value)}
                  className="max-w-xl"
                />
                <p className="text-xs text-muted-foreground">
                  Este link (formulario de Google, etc.) aparecerá en la página de detalle de cada territorio para que el capitán registre las manzanas trabajadas
                </p>
              </div>

              <div className="space-y-2">
                <Label>Plano General de Territorios</Label>
                {planoGeneralUrl ? (
                  <div className="space-y-2 max-w-xl">
                    {planoGeneralUrl.toLowerCase().endsWith(".pdf") ? (
                      <a
                        href={planoGeneralUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 rounded-lg border p-3 text-sm hover:bg-muted/50"
                      >
                        <FileText className="h-5 w-5 text-primary shrink-0" />
                        Ver PDF actual
                      </a>
                    ) : (
                      <img
                        src={`${planoGeneralUrl}?t=${Date.now()}`}
                        alt="Plano general de territorios"
                        className="w-full max-h-64 object-contain rounded-lg border"
                      />
                    )}
                    <div className="flex gap-2">
                      <Button type="button" variant="outline" size="sm" disabled={subiendoPlanoGeneral} onClick={() => document.getElementById("plano-general-input")?.click()}>
                        Reemplazar
                      </Button>
                      <Button type="button" variant="ghost" size="sm" onClick={() => setPlanoGeneralUrl("")}>
                        Quitar
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button type="button" variant="outline" size="sm" disabled={subiendoPlanoGeneral} onClick={() => document.getElementById("plano-general-input")?.click()}>
                    {subiendoPlanoGeneral ? "Subiendo..." : "Subir plano (imagen o PDF)"}
                  </Button>
                )}
                <input id="plano-general-input" type="file" accept="image/*,application/pdf" className="hidden" onChange={handleUploadPlanoGeneral} />
                <p className="text-xs text-muted-foreground">
                  Plano completo de todos los territorios (imagen o PDF — el PDF mantiene mejor calidad al hacer zoom). Aparecerá como botón "Ver plano completo" en la ficha de cada territorio.
                </p>
              </div>

              <div className="rounded-lg border p-3 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <Label htmlFor="notificar-manzanas" className="cursor-pointer">
                      Avisar por correo al registrar manzanas trabajadas
                    </Label>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Envía un correo a los destinatarios elegidos cada vez que un capitán marca una manzana como trabajada.
                    </p>
                  </div>
                  <Switch
                    id="notificar-manzanas"
                    checked={notificarManzanasActivo}
                    onCheckedChange={setNotificarManzanasActivo}
                  />
                </div>
                {notificarManzanasActivo && (
                  <div className="space-y-1.5 pt-1">
                    <Label className="text-sm">Destinatarios</Label>
                    <div className="rounded-lg border bg-muted/30 p-2 max-h-48 overflow-y-auto">
                      {usuariosCongregacion.length === 0 ? (
                        <p className="text-xs text-muted-foreground px-1 py-2">No hay usuarios disponibles</p>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {usuariosCongregacion.map((u) => {
                            const isSelected = notificarManzanasDestinatarios.includes(u.id);
                            return (
                              <label
                                key={u.id}
                                className={`flex items-center gap-1.5 px-2 h-7 rounded border cursor-pointer transition-colors text-xs font-medium ${
                                  isSelected
                                    ? "bg-primary text-primary-foreground border-primary"
                                    : "bg-background hover:bg-accent border-input"
                                }`}
                              >
                                <Checkbox
                                  checked={isSelected}
                                  onCheckedChange={(checked) =>
                                    setNotificarManzanasDestinatarios(
                                      checked
                                        ? [...notificarManzanasDestinatarios, u.id]
                                        : notificarManzanasDestinatarios.filter((id) => id !== u.id)
                                    )
                                  }
                                  className="sr-only"
                                />
                                {u.nombre} {u.apellido}
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label>Manzanas disponibles</Label>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">Desde la A hasta la</span>
                  <Select value={letraMaximaManzanas} onValueChange={setLetraMaximaManzanas}>
                    <SelectTrigger className="w-[80px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 25 }, (_, i) => String.fromCharCode(66 + i)).map((letra) => (
                        <SelectItem key={letra} value={letra}>
                          {letra}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <p className="text-xs text-muted-foreground">
                  Define hasta qué letra estarán disponibles las manzanas al crear/editar territorios
                </p>
              </div>

              <div className="space-y-2 pt-4 border-t">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Link2 className="h-4 w-4 text-muted-foreground" />
                      <Label>Asociar grupos con territorios y capitanes</Label>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Cuando está activo, al crear salidas por grupo solo se muestran los territorios y capitanes asociados a los grupos seleccionados
                    </p>
                  </div>
                  <Switch
                    checked={asociacionGrupos}
                    onCheckedChange={setAsociacionGrupos}
                  />
                </div>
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
                activo={cierrePredActivo}
                dia={cierrePredDia}
                onActivoChange={setCierrePredActivo}
                onDiaChange={setCierrePredDia}
                disabled={!puedeEditarPred}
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
                activo={publAnticipadaPredActivo}
                dia={publAnticipadaPredDia}
                onActivoChange={setPublAnticipadaPredActivo}
                onDiaChange={setPublAnticipadaPredDia}
                disabled={!puedeEditarPred}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-primary text-lg">Horario libre</CardTitle>
              <CardDescription>Para salidas en las que cada grupo decide a qué hora sale</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <Label>Horario libre en Predicación</Label>
                  <p className="text-xs text-muted-foreground">
                    Permite marcar un horario como "Libre" en Configuración del programa. Por defecto está desactivado.
                  </p>
                </div>
                <Switch checked={horarioLibreActivo} onCheckedChange={setHorarioLibreActivo} disabled={!puedeEditarPred} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-primary text-lg">Registro de manzanas</CardTitle>
              <CardDescription>Evita que las mismas manzanas se envíen más de una vez por error</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <Label>Bloquear manzanas enviadas</Label>
                  <p className="text-xs text-muted-foreground">
                    Activado: en la ficha del territorio no se pueden volver a enviar hasta que pase el tiempo elegido.
                    Desactivado: se pueden enviar, previa confirmación. El Historial de territorios nunca se bloquea.
                  </p>
                </div>
                <Switch checked={bloqueoManzanasActivo} onCheckedChange={setBloqueoManzanasActivo} disabled={!puedeEditarPred} />
              </div>
              {bloqueoManzanasActivo && (
                <div className="mt-4 space-y-2">
                  <Label>Tiempo de bloqueo</Label>
                  <Select value={horasBloqueo} onValueChange={setHorasBloqueo} disabled={!puedeEditarPred}>
                    <SelectTrigger className="w-40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[...Array.from({ length: 24 }, (_, i) => i + 1), 48].map((h) => (
                        <SelectItem key={h} value={String(h)}>
                          {h} {h === 1 ? "hora" : "horas"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button
              onClick={handleGuardarPredicacion}
              disabled={actualizarConfiguracion.isPending || !puedeEditarPred}
            >
              <Save className="h-4 w-4 mr-2" />
              Guardar
            </Button>
          </div>
    </>
  );
}
