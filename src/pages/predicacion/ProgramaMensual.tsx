import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { Eye } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { format, startOfMonth, endOfMonth, isBefore, addMonths } from "date-fns";
import { useAuthContext } from "@/contexts/AuthProvider";
import { usePermisos } from "@/hooks/usePermisos";
import { es } from "date-fns/locale";
import { Loader2, Printer, Download } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { descargarPdfDeElemento, descargarBlob, nombreArchivoPdf } from "@/lib/pdfDesdeElemento";
import { generarFilasPrograma } from "@/lib/programaPredicacionFilas";
import { generarPdfProgramaPredicacion, PDF_PREDICACION_VECTORIAL } from "@/lib/pdfProgramaPredicacion";

/**
 * Cómo se genera el PDF descargable del programa de Predicación:
 *  - true  → PDF DIBUJADO con texto y líneas reales (igual en todos los navegadores).
 *  - false → método anterior: captura de la pantalla (html2canvas), que en Safari
 *            desbordaba las columnas. Es la versión que quedó marcada en git como
 *            "pdf-predicacion-captura-v1".
 * Para volver al método anterior basta con poner false. Ver docs/pdf-programa-predicacion.md
 */
import { useReactToPrint } from "react-to-print";
import { ProgramaTable } from "@/components/programa/ProgramaTable";
import { PeriodoSelector } from "@/components/programa/PeriodoSelector";
import { ConfiguracionModal } from "@/components/programa/ConfiguracionModal";
import { ImpresionProgramaWrapper } from "@/components/programa/ImpresionProgramaWrapper";
import { useFormatoImpresion } from "@/hooks/useFormatoImpresion";
import { LimpiarProgramaModal } from "@/components/programa/LimpiarProgramaModal";
import { AsignacionCapitanesModal } from "@/components/programa/AsignacionCapitanesModal";
import { PublicarProgramaModal } from "@/components/programa/PublicarProgramaModal";
import { PdfVistaPreviaDialog } from "@/components/programa/PdfVistaPreviaDialog";
import { useIsMobile } from "@/hooks/use-mobile";
import { CierreProgramaModal } from "@/components/programa/CierreProgramaModal";
import { useProgramaPredicacion } from "@/hooks/useProgramaPredicacion";
import { useProgramasPublicados } from "@/hooks/useProgramasPublicados";
import { useCatalogos } from "@/hooks/useCatalogos";
import { useParticipantes } from "@/hooks/useParticipantes";
import { useDiasEspeciales } from "@/hooks/useDiasEspeciales";
import { useMensajesAdicionales } from "@/hooks/useMensajesAdicionales";
import { useConfiguracionSistema } from "@/hooks/useConfiguracionSistema";
import { useGruposPredicacion } from "@/hooks/useGruposPredicacion";
import { useCongregacion } from "@/contexts/CongregacionContext";
import { useCarritosActivos } from "@/hooks/useCarritos";
import { useProgramaBloqueado } from "@/hooks/useProgramaBloqueado";
import { PeriodoPrograma } from "@/types/programa-predicacion";
import { EstadisticasUso } from "@/components/predicacion/EstadisticasPredicacion";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Lock, BarChart3 } from "lucide-react";

export default function ProgramaMensual() {
  const hoy = new Date();
  const mesSiguiente = addMonths(hoy, 1);
  const [periodo, setPeriodo] = useState<PeriodoPrograma>("mensual");
  const [fechaInicio, setFechaInicio] = useState<Date>(startOfMonth(mesSiguiente));
  const [fechaFin, setFechaFin] = useState<Date>(endOfMonth(mesSiguiente));
  
  const printRef = useRef<HTMLDivElement>(null);
  const pdfRef = useRef<HTMLDivElement>(null);
  const [descargandoPdf, setDescargandoPdf] = useState(false);
  const { toast } = useToast();
  const [previewOpen, setPreviewOpen] = useState(false);
  const [mainTab, setMainTab] = useState("programa");
  const [dimensionEstadistica, setDimensionEstadistica] = useState<"territorio" | "punto" | "capitan">("territorio");
  const tituloEstadistica =
    dimensionEstadistica === "punto"
      ? "Puntos de encuentro utilizados"
      : dimensionEstadistica === "capitan"
      ? "Capitanes utilizados"
      : "Territorios utilizados";

  const fechaInicioStr = format(fechaInicio, "yyyy-MM-dd");
  const fechaFinStr = format(fechaFin, "yyyy-MM-dd");
  const mesAnio = format(fechaInicio, "MMMM yyyy", { locale: es });

  // Verificar si el mes seleccionado es anterior al mes actual
  const mesActual = startOfMonth(hoy);
  const esMesAnterior = isBefore(fechaFin, mesActual);

  

  const { 
    programa, 
    horarios,
    puntos,
    territorios,
    direccionesBloqueadas,
    isLoading: loadingPrograma, 
    crearEntrada,
    actualizarEntrada,
    eliminarEntrada,
    limpiarPrograma,
  } = useProgramaPredicacion(fechaInicioStr, fechaFinStr);

  const { 
    crearHorario,
    actualizarHorario,
    eliminarHorario,
    crearPuntoEncuentro,
    crearTerritorio,
    isLoading: loadingCatalogos 
  } = useCatalogos();

  const { participantes, isLoading: loadingParticipantes } = useParticipantes();
  const { diasEspeciales, crearDiaEspecial, eliminarDiaEspecial } = useDiasEspeciales();
  const { mensajesAdicionales, crearMensaje, actualizarMensaje, eliminarMensaje } = useMensajesAdicionales();
  const { configuraciones, isLoading: loadingConfig } = useConfiguracionSistema("general");
  const { configuraciones: configsPredicacion } = useConfiguracionSistema("predicacion");
  const { isSuperAdmin } = useAuthContext();
  const { bloqueadoPorFecha: bloqueadoPorDia20, diaCierre } = useProgramaBloqueado(fechaInicio, "predicacion", isSuperAdmin, configsPredicacion);
  const { grupos: gruposPredicacion, isLoading: loadingGrupos } = useGruposPredicacion();
  const { programas, cerrarPrograma, reabrirPrograma } = useProgramasPublicados();
  const { congregacionActual } = useCongregacion();
  const formatoImpresion = useFormatoImpresion();
  const carritos = useCarritosActivos();

  // Permisos granulares (fallback automático a roles legacy vía has_permission)
  const { canEdit, canCreate, canDelete, canView: _canView } = usePermisos();
  const puedeCerrarPredicacion = _canView("cierre_predicacion");
  const puedePublicarPredicacion = _canView("publicacion_predicacion");
  const puedeEditar = canEdit("predicacion_programa");
  const puedeCrear = canCreate("predicacion_programa");
  const puedeEliminar = canDelete("predicacion_programa");
  const puedeGestionarHorarios = canEdit("ajustes_predicacion") || canCreate("ajustes_predicacion") || canDelete("ajustes_predicacion");
  const puedeGestionarPuntos = canEdit("predicacion_puntos") || canCreate("predicacion_puntos") || canDelete("predicacion_puntos");
  const puedeGestionarTerritorios = canEdit("predicacion_territorios") || canCreate("predicacion_territorios") || canDelete("predicacion_territorios");
  const puedeGestionarDiasEspeciales = canEdit("configuracion_dias_especiales") || canCreate("configuracion_dias_especiales") || canDelete("configuracion_dias_especiales");
  const puedeGestionarCapitanes = canEdit("predicacion_capitanes") || canCreate("predicacion_capitanes") || canDelete("predicacion_capitanes") || puedeEditar || puedeCrear;
  const isRoleReadOnly = !puedeEditar;

  const esReadOnly = esMesAnterior || bloqueadoPorDia20 || isRoleReadOnly;
  
  // Obtener el programa publicado para el mes seleccionado
  const programaPublicado = programas.find(
    (p) => p.tipo_programa === "predicacion" && 
           p.fecha_inicio === fechaInicioStr && 
           p.fecha_fin === fechaFinStr
  );

  // Verificar si el programa está cerrado
  const estaCerrado = programaPublicado?.cerrado ?? false;

  // Obtener configuración de días de reunión
  const diasReunionConfig = configuraciones?.find(
    (c) => c.programa_tipo === "general" && c.clave === "dias_reunion"
  )?.valor as { dia_entre_semana?: string; hora_entre_semana?: string; dia_fin_semana?: string; hora_fin_semana?: string } | undefined;

  const isLoading = loadingPrograma || loadingCatalogos || loadingParticipantes || loadingConfig || loadingGrupos;

  // Imprimir usando react-to-print
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Programa_Predicacion_${mesAnio.replace(" ", "_")}`,
  });

  // Descargar: con el PDF dibujado se muestra primero su vista previa (el mismo archivo que se
  // descarga) y se confirma ahí; en el celular, o con el método anterior, se descarga directo.
  const isMobile = useIsMobile();
  const [pdfPreviewOpen, setPdfPreviewOpen] = useState(false);
  const nombrePdf = `${nombreArchivoPdf("Predicacion", mesAnio, congregacionActual?.nombre || "")}.pdf`;
  const crearBlobPredicacion = () => {
    const filasPdf = generarFilasPrograma({ programa, horarios, fechas, puntos, territorios, participantes, gruposPredicacion: gruposPredicacion || [], mensajesAdicionales, diasReunionConfig });
    return generarPdfProgramaPredicacion({ territorios, filas: filasPdf, fechas, mesAnio, colorTema: congregacionActual?.color_primario || "blue" }).output("blob");
  };
  const handleDescargarClick = () => {
    if (PDF_PREDICACION_VECTORIAL && !isMobile) setPdfPreviewOpen(true);
    else setDescargandoPdf(true);
  };

  // Descargar como PDF: se monta una copia del programa fuera de pantalla,
  // se captura (igual que al publicar) y se desmonta.
  useEffect(() => {
    if (!descargandoPdf) return;
    (async () => {
      try {
        const nombre = nombreArchivoPdf("Predicacion", mesAnio, congregacionActual?.nombre || "");
        let archivo: string;
        if (PDF_PREDICACION_VECTORIAL) {
          const filasPdf = generarFilasPrograma({ programa, horarios, fechas, puntos, territorios, participantes, gruposPredicacion: gruposPredicacion || [], mensajesAdicionales, diasReunionConfig });
          const doc = generarPdfProgramaPredicacion({ territorios, filas: filasPdf, fechas, mesAnio, colorTema: congregacionActual?.color_primario || "blue" });
          archivo = `${nombre}.pdf`;
          descargarBlob(doc.output("blob"), archivo);
        } else {
          await new Promise((r) => setTimeout(r, 200)); // deja montar y pintar la copia
          if (!pdfRef.current) throw new Error("sin contenido");
          archivo = await descargarPdfDeElemento(pdfRef.current, { nombre });
        }
        toast({ title: "PDF generado", description: archivo });
      } catch (e) {
        console.error(e);
        toast({ title: "No se pudo generar el PDF", variant: "destructive" });
      } finally {
        setDescargandoPdf(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [descargandoPdf]);

  // Generar las fechas del período seleccionado
  const generarFechas = (): string[] => {
    const fechas: string[] = [];
    const current = new Date(fechaInicio);
    const end = new Date(fechaFin);
    
    while (current <= end) {
      fechas.push(format(current, "yyyy-MM-dd"));
      current.setDate(current.getDate() + 1);
    }
    
    return fechas;
  };

  const fechas = generarFechas();

  const handleFechasChange = (inicio: Date, fin: Date) => {
    setFechaInicio(inicio);
    setFechaFin(fin);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Programa Mensual</h1>
          <p className="text-muted-foreground">
            Gestiona el programa de predicación
          </p>
        </div>
        <div className="flex items-center gap-4 flex-wrap">
        <TooltipProvider>
          <div className="flex gap-2 flex-wrap">
            {!esReadOnly && !estaCerrado && puedeEliminar && (
              <LimpiarProgramaModal
                onLimpiar={(tipo) => limpiarPrograma.mutate({ tipo, ids: programa.map((p) => p.id) })}
                isPending={limpiarPrograma.isPending}
                cantidadEntradas={programa.length}
              />
            )}
            {puedeGestionarCapitanes && !estaCerrado && !bloqueadoPorDia20 && !esMesAnterior && (
              <AsignacionCapitanesModal
                horarios={horarios}
                programa={programa}
                fechas={fechas}
                diasEspeciales={diasEspeciales}
                diasReunionConfig={diasReunionConfig}
                canManageCapitanes={true}
                congregacionId={congregacionActual?.id || null}
                anio={fechaInicio.getFullYear()}
                mes={fechaInicio.getMonth()}
                onActualizarEntrada={(id, data) => actualizarEntrada.mutate({ id, ...data })}
                onCrearEntrada={(data) => crearEntrada.mutate(data)}
              />
            )}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setPreviewOpen(true)}
                  disabled={isLoading}
                  className="bg-purple-500/10 border-purple-500/30 hover:bg-purple-500/20 text-purple-600"
                  aria-label="Vista previa"
                >
                  <Eye className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Vista previa</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button 
                  variant="outline" 
                  size="icon"
                  onClick={() => handlePrint()}
                  disabled={isLoading}
                  className="bg-blue-500/10 border-blue-500/30 hover:bg-blue-500/20 text-blue-600"
                >
                  <Printer className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Imprimir PDF</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={handleDescargarClick}
                  disabled={isLoading || descargandoPdf}
                  className="bg-teal-500/10 border-teal-500/30 hover:bg-teal-500/20 text-teal-600 md:w-auto md:px-3 md:gap-2"
                  aria-label="Descargar PDF"
                >
                  {descargandoPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                  <span className="hidden md:inline">Descargar</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>Descargar PDF</TooltipContent>
            </Tooltip>
            {puedePublicarPredicacion && !estaCerrado && !bloqueadoPorDia20 && (
              <PublicarProgramaModal
                tipoProgramaId="predicacion"
                tipoProgramaNombre="Programa de Predicación"
                programaPublicado={programaPublicado}
                periodoPantalla={periodo}
                inicioPantalla={fechaInicio}
                finPantalla={fechaFin}
              />
            )}
            {puedeCerrarPredicacion && !bloqueadoPorDia20 && (
              <CierreProgramaModal
                conEtiqueta
                programaPublicado={programaPublicado}
                onCerrar={() => programaPublicado && cerrarPrograma.mutate(programaPublicado.id)}
                onReabrir={() => programaPublicado && reabrirPrograma.mutate(programaPublicado.id)}
                isPendingCerrar={cerrarPrograma.isPending}
                isPendingReabrir={reabrirPrograma.isPending}
                onPublicarPrimero={() => toast({ title: "Primero publica el programa para poder cerrarlo", variant: "destructive" })}
                canReopen={puedeCerrarPredicacion}
              />
            )}
            {/* El engranaje es de la Configuración del Programa de Predicación: debe
                depender solo de permisos propios de Predicación, no del permiso
                general "Días e indisponibilidad" (compartido con otra sección). */}
            {(puedeGestionarHorarios || puedeGestionarPuntos || puedeGestionarTerritorios) && !bloqueadoPorDia20 && (
              <ConfiguracionModal 
                horarios={horarios}
                puntos={puntos}
                territorios={territorios}
                diasEspeciales={diasEspeciales}
                canManageHorarios={puedeGestionarHorarios}
                canManagePuntos={puedeGestionarPuntos}
                canManageTerritorios={puedeGestionarTerritorios}
                canManageDiasEspeciales={puedeGestionarDiasEspeciales}
                onCrearHorario={(data) => crearHorario.mutate(data)}
                onActualizarHorario={(data) => actualizarHorario.mutate(data)}
                onEliminarHorario={(id) => eliminarHorario.mutate(id)}
                onCrearPunto={(data) => crearPuntoEncuentro.mutate(data)}
                onCrearTerritorio={(data) => crearTerritorio.mutate(data)}
                onCrearDiaEspecial={(data) => crearDiaEspecial.mutate(data)}
                onEliminarDiaEspecial={(id) => eliminarDiaEspecial.mutate(id)}
                isLoading={crearHorario.isPending || crearPuntoEncuentro.isPending || crearTerritorio.isPending}
              />
            )}
          </div>
        </TooltipProvider>
        </div>
      </div>

      {/* Copia fuera de pantalla para generar el PDF (solo mientras se descarga) */}
      {!PDF_PREDICACION_VECTORIAL && descargandoPdf && createPortal(
        <div style={{ position: "fixed", left: 0, top: 0, width: "800px", opacity: 0, pointerEvents: "none", zIndex: -9999, overflow: "hidden" }}>
          <ImpresionProgramaWrapper
            ref={pdfRef}
            formato={formatoImpresion}
            programa={programa}
            horarios={horarios}
            fechas={fechas}
            puntos={puntos}
            territorios={territorios}
            participantes={participantes}
            gruposPredicacion={gruposPredicacion || []}
            diasEspeciales={diasEspeciales}
            mensajesAdicionales={mensajesAdicionales}
            diasReunionConfig={diasReunionConfig}
            direccionesBloqueadas={direccionesBloqueadas}
            mesAnio={mesAnio}
            carritos={carritos}
            colorTema={congregacionActual?.color_primario || "blue"}
          />
        </div>,
        document.body
      )}

      {/* Componente oculto para impresión */}
      <div style={{ display: "none" }}>
        <ImpresionProgramaWrapper
          ref={printRef}
          formato={formatoImpresion}
          programa={programa}
          horarios={horarios}
          fechas={fechas}
          puntos={puntos}
          territorios={territorios}
          participantes={participantes}
          gruposPredicacion={gruposPredicacion || []}
          diasEspeciales={diasEspeciales}
          mensajesAdicionales={mensajesAdicionales}
          diasReunionConfig={diasReunionConfig}
          direccionesBloqueadas={direccionesBloqueadas}
          mesAnio={mesAnio}
          carritos={carritos}
          colorTema={congregacionActual?.color_primario || "blue"}
        />
      </div>

      {isRoleReadOnly && !esMesAnterior && !bloqueadoPorDia20 && (
        <Alert className="bg-amber-50 border-amber-200 dark:bg-amber-950/40 dark:border-amber-800">
          <Lock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          <AlertDescription className="text-amber-800/70 dark:text-amber-300/70">
            Solo puedes consultar la información.
          </AlertDescription>
        </Alert>
      )}

      {bloqueadoPorDia20 && !esMesAnterior && (
        <Alert className="bg-amber-50 border-amber-200 dark:bg-amber-950/40 dark:border-amber-800">
          <Lock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          <AlertDescription className="text-amber-800 dark:text-amber-300">
            El programa de <span className="font-semibold capitalize">{mesAnio}</span> está bloqueado desde el día {diaCierre} del mes. Solo se puede imprimir.
          </AlertDescription>
        </Alert>
      )}

      {esMesAnterior && !bloqueadoPorDia20 && (
        <Alert className="bg-amber-50 border-amber-200 dark:bg-amber-950/40 dark:border-amber-800">
          <Lock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          <AlertDescription className="text-amber-800 dark:text-amber-300">
            Este programa es de un mes anterior y no puede ser modificado.
          </AlertDescription>
        </Alert>
      )}

      {estaCerrado && !esMesAnterior && !bloqueadoPorDia20 && (
        <Alert className="bg-blue-50 border-blue-200 dark:bg-blue-950/40 dark:border-blue-800">
          <Lock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <AlertDescription className="text-blue-800 dark:text-blue-300">
            El programa de <span className="font-semibold capitalize">{mesAnio}</span> ha sido publicado y cerrado. No se pueden realizar modificaciones.
          </AlertDescription>
        </Alert>
      )}

      <Tabs value={mainTab} onValueChange={setMainTab}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <TabsList>
            <TabsTrigger value="programa">Programa</TabsTrigger>
            {(puedeEditar || isSuperAdmin) && (
              <TabsTrigger value="estadisticas">Estadísticas</TabsTrigger>
            )}
          </TabsList>

          {/* Cuando Estadísticas está activo: toggle Territorios/Puntos + título en la misma fila */}
          {mainTab === "estadisticas" && (puedeEditar || isSuperAdmin) && (
            <>
              <Tabs
                value={dimensionEstadistica}
                onValueChange={(v) => setDimensionEstadistica(v as "territorio" | "punto" | "capitan")}
              >
                <TabsList>
                  <TabsTrigger value="territorio">Territorios</TabsTrigger>
                  <TabsTrigger value="punto">Puntos de Encuentro</TabsTrigger>
                  <TabsTrigger value="capitan">Capitanes</TabsTrigger>
                </TabsList>
              </Tabs>
              <div className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-primary" />
                <h2 className="text-base font-semibold">{tituloEstadistica}</h2>
              </div>
            </>
          )}

          {/* Periodicidad y fechas del programa: en esta fila para dejar espacio a los botones de arriba. */}
          <div className="ml-auto">
            <PeriodoSelector
              periodo={periodo}
              onPeriodoChange={setPeriodo}
              fechaInicio={fechaInicio}
              fechaFin={fechaFin}
              onFechasChange={handleFechasChange}
            />
          </div>
        </div>

        <TabsContent value="programa">
          {isLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : (
            <ProgramaTable
              programa={programa}
              horarios={horarios}
              fechas={fechas}
              puntos={puntos}
              territorios={territorios}
              participantes={participantes}
              gruposPredicacion={gruposPredicacion || []}
              diasEspeciales={diasEspeciales}
              mensajesAdicionales={mensajesAdicionales}
              onCrearEntrada={(data) => crearEntrada.mutate(data)}
              onActualizarEntrada={(id, data) => actualizarEntrada.mutate({ id, ...data })}
              onEliminarEntrada={(id) => eliminarEntrada.mutate(id)}
              onCrearMensajeAdicional={(data) => crearMensaje.mutate(data)}
              onActualizarMensajeAdicional={(data) => actualizarMensaje.mutate(data)}
              onEliminarMensajeAdicional={(id) => eliminarMensaje.mutate(id)}
              isCreating={crearEntrada.isPending}
              diasReunionConfig={diasReunionConfig}
              readOnly={esReadOnly || estaCerrado}
            />
          )}
        </TabsContent>

        {(puedeEditar || isSuperAdmin) && (
          <TabsContent value="estadisticas">
            <EstadisticasUso
              dimension={dimensionEstadistica}
              territorios={territorios}
              puntos={puntos}
              capitanes={participantes.filter((p) => p.es_capitan_grupo && p.activo && !p.es_publicador_inactivo)}
              horarios={horarios}
              diasReunionConfig={diasReunionConfig}
            />
          </TabsContent>
        )}
      </Tabs>

      <PdfVistaPreviaDialog
        open={pdfPreviewOpen}
        onOpenChange={setPdfPreviewOpen}
        titulo={`Programa de Predicación - ${mesAnio}`}
        nombreArchivo={nombrePdf}
        crearBlob={crearBlobPredicacion}
        onDescargado={(archivo) => toast({ title: "PDF generado", description: archivo })}
      />

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-[95vw] w-[95vw] max-h-[90vh] flex flex-col overflow-hidden">
          <DialogHeader>
            <DialogTitle className="capitalize">Vista previa - Programa de Predicación - {mesAnio}</DialogTitle>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-auto">
            <ImpresionProgramaWrapper
              formato={formatoImpresion}
              programa={programa}
              horarios={horarios}
              fechas={fechas}
              puntos={puntos}
              territorios={territorios}
              participantes={participantes}
              gruposPredicacion={gruposPredicacion || []}
              diasEspeciales={diasEspeciales}
              mensajesAdicionales={mensajesAdicionales}
              diasReunionConfig={diasReunionConfig}
              direccionesBloqueadas={direccionesBloqueadas}
              mesAnio={mesAnio}
              carritos={carritos}
              colorTema={congregacionActual?.color_primario || "blue"}
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
