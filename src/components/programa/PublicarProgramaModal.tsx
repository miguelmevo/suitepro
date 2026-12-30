import { useState, useRef } from "react";
import { ConfirmarPublicacionDialog } from "@/components/programa/ConfirmarPublicacionDialog";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { CloudUpload, CloudOff, Upload, Loader2, FileText } from "lucide-react";
import html2canvas from "html2canvas";
import { generarFilasPrograma } from "@/lib/programaPredicacionFilas";
import { generarPdfProgramaPredicacion, PDF_PREDICACION_VECTORIAL } from "@/lib/pdfProgramaPredicacion";
import { useCongregacion } from "@/contexts/CongregacionContext";
import jsPDF from "jspdf";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { PeriodoSelector } from "@/components/programa/PeriodoSelector";
import { ImpresionProgramaWrapper } from "@/components/programa/ImpresionProgramaWrapper";
import { useFormatoImpresion } from "@/hooks/useFormatoImpresion";
import { useProgramaPredicacion } from "@/hooks/useProgramaPredicacion";
import { useParticipantes } from "@/hooks/useParticipantes";
import { useDiasEspeciales } from "@/hooks/useDiasEspeciales";
import { useMensajesAdicionales } from "@/hooks/useMensajesAdicionales";
import { useConfiguracionSistema } from "@/hooks/useConfiguracionSistema";
import { useGruposPredicacion } from "@/hooks/useGruposPredicacion";
import { useCarritosActivos } from "@/hooks/useCarritos";
import { useProgramasPublicados, ProgramaPublicado } from "@/hooks/useProgramasPublicados";
import { PeriodoPrograma } from "@/types/programa-predicacion";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface PublicarProgramaModalProps {
  tipoProgramaId: string;
  tipoProgramaNombre: string;
  programaPublicado?: ProgramaPublicado | null;
  /** Período que se está viendo en la pantalla: la ventana se abre en él. */
  periodoPantalla: PeriodoPrograma;
  inicioPantalla: Date;
  finPantalla: Date;
}

export function PublicarProgramaModal({
  tipoProgramaId,
  tipoProgramaNombre,
  programaPublicado,
  periodoPantalla,
  inicioPantalla,
  finPantalla,
}: PublicarProgramaModalProps) {
  const [open, setOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [confirmarPublicar, setConfirmarPublicar] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);

  const [periodo, setPeriodo] = useState<PeriodoPrograma>(periodoPantalla);
  const [fechaInicio, setFechaInicio] = useState<Date>(inicioPantalla);
  const [fechaFin, setFechaFin] = useState<Date>(finPantalla);

  const abrir = () => {
    setPeriodo(periodoPantalla);
    setFechaInicio(inicioPantalla);
    setFechaFin(finPantalla);
    setOpen(true);
  };

  const fechaInicioStr = format(fechaInicio, "yyyy-MM-dd");
  const fechaFinStr = format(fechaFin, "yyyy-MM-dd");
  const mesAnio = format(fechaInicio, "MMMM yyyy", { locale: es });

  const { programa, horarios, puntos, territorios, isLoading: loadingPrograma } = 
    useProgramaPredicacion(fechaInicioStr, fechaFinStr);
  const { participantes, isLoading: loadingParticipantes } = useParticipantes();
  const { diasEspeciales } = useDiasEspeciales();
  const { mensajesAdicionales } = useMensajesAdicionales();
  const { configuraciones, isLoading: loadingConfig } = useConfiguracionSistema("general");
  const { grupos: gruposPredicacion, isLoading: loadingGrupos } = useGruposPredicacion();
  const { publicarPrograma, eliminarPrograma } = useProgramasPublicados();
  const formatoImpresion = useFormatoImpresion();
  const { congregacionActual } = useCongregacion();
  const carritos = useCarritosActivos();

  const diasReunionConfig = configuraciones?.find(
    (c) => c.programa_tipo === "general" && c.clave === "dias_reunion"
  )?.valor as { dia_entre_semana?: string; hora_entre_semana?: string; dia_fin_semana?: string; hora_fin_semana?: string } | undefined;

  const isLoading = loadingPrograma || loadingParticipantes || loadingConfig || loadingGrupos;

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

  const handlePublicar = async () => {
    // Predicación en formato tabla: se publica el mismo PDF dibujado que se descarga (con enlaces).
    const usarPdfDibujado = PDF_PREDICACION_VECTORIAL && tipoProgramaId === "predicacion" && formatoImpresion === "tabla";
    if (!usarPdfDibujado && !printRef.current) return;

    setIsGenerating(true);
    try {
      let pdfBlob: Blob;
      if (usarPdfDibujado) {
        const filas = generarFilasPrograma({
          programa,
          horarios,
          fechas,
          puntos,
          territorios,
          participantes,
          gruposPredicacion: gruposPredicacion || [],
          mensajesAdicionales,
          diasReunionConfig,
        });
        pdfBlob = generarPdfProgramaPredicacion({
          filas,
          fechas,
          mesAnio,
          territorios,
          colorTema: congregacionActual?.color_primario || "blue",
        }).output("blob");
      } else {
      // Generar canvas del componente de impresión
      const canvas = await html2canvas(printRef.current!, {
        scale: 3, // Mayor resolución para mejor calidad
        useCORS: true,
        logging: false,
        backgroundColor: "#ffffff",
      });

      // Crear PDF tamaño carta con márgenes
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "letter",
      });

      // Dimensiones de carta en mm: 215.9 x 279.4
      const pageWidth = 215.9;
      const pageHeight = 279.4;
      const margin = 8; // 8mm de margen por cada lado
      
      // Área disponible para el contenido
      const contentWidth = pageWidth - (margin * 2); // 199.9mm
      const contentHeight = pageHeight - (margin * 2); // 263.4mm
      
      // Calcular altura proporcional de la imagen
      const imgHeight = (canvas.height * contentWidth) / canvas.width;

      pdf.addImage(
        canvas.toDataURL("image/jpeg", 0.98),
        "JPEG",
        margin, // X: margen izquierdo
        margin, // Y: margen superior
        contentWidth,
        Math.min(imgHeight, contentHeight)
      );

      // Convertir a Blob
      pdfBlob = pdf.output("blob");
      }

      // Publicar
      await publicarPrograma.mutateAsync({
        tipoProgramaId,
        periodo: mesAnio,
        fechaInicio: fechaInicioStr,
        fechaFin: fechaFinStr,
        pdfBlob,
      });

      setOpen(false);
    } catch (error) {
      console.error("Error generando PDF:", error);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleEliminar = async () => {
    if (programaPublicado) {
      await eliminarPrograma.mutateAsync(programaPublicado);
    }
  };

  return (
    <div className="flex gap-2">
      <Dialog open={open} onOpenChange={setOpen}>
        {!programaPublicado && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              className="bg-green-600 border-green-600 hover:bg-green-700 hover:text-white text-white md:w-auto md:px-3 md:gap-2"
              onClick={abrir}
              aria-label={programaPublicado ? "Actualizar publicación" : "Publicar programa"}
            >
              <CloudUpload className="h-4 w-4" />
              <span className="hidden md:inline">Publicar</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            {programaPublicado ? "Actualizar Publicación" : "Publicar Programa"}
          </TooltipContent>
        </Tooltip>
        )}
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Publicar {tipoProgramaNombre}</DialogTitle>
            <DialogDescription>
              Selecciona el período y genera el PDF para publicar
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <PeriodoSelector
              periodo={periodo}
              onPeriodoChange={setPeriodo}
              fechaInicio={fechaInicio}
              fechaFin={fechaFin}
              onFechasChange={handleFechasChange}
            />

            {isLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : programa.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <FileText className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p>No hay entradas en el programa para este período</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-muted/50 p-4 rounded-lg">
                  <p className="text-sm">
                    <strong>Período:</strong> {mesAnio}
                  </p>
                  <p className="text-sm">
                    <strong>Entradas:</strong> {programa.length}
                  </p>
                </div>

                <Button
                  onClick={() => setConfirmarPublicar(true)}
                  disabled={isGenerating || publicarPrograma.isPending}
                  className="w-full"
                >
                  {isGenerating || publicarPrograma.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Generando PDF...
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4 mr-2" />
                      Generar y Publicar PDF
                    </>
                  )}
                </Button>
              </div>
            )}
          </div>

          {/* Componente oculto para generar PDF */}
          <div 
            style={{ 
              position: "fixed", 
              left: 0, 
              top: 0, 
              width: "800px",
              opacity: 0,
              pointerEvents: "none",
              zIndex: -9999,
              overflow: "hidden"
            }}
          >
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
              mesAnio={mesAnio}
              carritos={carritos}
            />
          </div>
        </DialogContent>
      </Dialog>

      {programaPublicado && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              className="bg-red-500/10 border-red-500/40 hover:bg-red-500/20 text-red-600 md:w-auto md:px-3 md:gap-2"
              aria-label="Despublicar"
            >
              <CloudOff className="h-4 w-4" />
              <span className="hidden md:inline">Despublicar</span>
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>¿Eliminar programa publicado?</AlertDialogTitle>
              <AlertDialogDescription>
                Esta acción eliminará el PDF publicado. Los usuarios ya no podrán descargarlo.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleEliminar}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                Eliminar
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
      <ConfirmarPublicacionDialog open={confirmarPublicar} onOpenChange={setConfirmarPublicar} onConfirm={handlePublicar} />
    </div>
  );
}
