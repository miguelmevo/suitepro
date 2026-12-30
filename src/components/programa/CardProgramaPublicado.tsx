import { compartirEnAndroid, esAppAndroid } from "@/lib/compartirAndroid";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { Calendar, Download, Eye, FileText, Loader2, Printer, Share2, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { VisorPdf } from "@/components/programa/VisorPdf";
import { supabase } from "@/integrations/supabase/client";
import { descargarBlob } from "@/lib/pdfDesdeElemento";
import { imprimirPdfBlob } from "@/lib/imprimirPdf";
import { esApp } from "@/lib/appNativa";
import type { ProgramaPublicado } from "@/hooks/useProgramasPublicados";

interface BloqueProps {
  titulo: string;
  programa: ProgramaPublicado;
  /** Mes siguiente: botón secundario con el nombre corto del mes. */
  siguiente?: boolean;
}

function BloquePrograma({ titulo, programa, siguiente }: BloqueProps) {
  const [open, setOpen] = useState(false);

  // El mismo archivo que se publicó. Al volver a publicar cambia la ruta y se descarga de nuevo.
  const { data: blob, isError, refetch } = useQuery({
    queryKey: ["programa-pdf", programa.pdf_path],
    enabled: open,
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from("programas-pdf").download(programa.pdf_path);
      if (error) throw error;
      return data;
    },
  });

  const nombreArchivo = `${titulo} ${programa.periodo}`.trim().replace(/[\\/:*?"<>|]/g, "").replace(/\s+/g, "_") + ".pdf";
  const mesCorto = format(parseISO(programa.fecha_inicio), "MMM yyyy", { locale: es }).replace(".", "");

  // Se comparte el archivo (no un enlace: los PDF son privados).
  const compartir = async () => {
    if (!blob) return;
    if (esAppAndroid) {
      try {
        await compartirEnAndroid(blob, nombreArchivo, { titulo: `${titulo} - ${programa.periodo}` });
      } catch {
        toast.error("No se pudo compartir el programa");
      }
      return;
    }
    const archivo = new File([blob], nombreArchivo, { type: "application/pdf" });
    if (navigator.canShare?.({ files: [archivo] })) {
      try {
        await navigator.share({ files: [archivo], title: `${titulo} - ${programa.periodo}` });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    descargarBlob(blob, nombreArchivo);
    toast.info("Este navegador no permite compartir el archivo: se descargó para que lo envíes.");
  };

  return (
    <div className="bg-muted/50 p-3 rounded-lg space-y-2">
      <div className="flex items-center gap-2 text-sm">
        <Calendar className="h-4 w-4 text-muted-foreground" />
        <span className="font-medium capitalize">{programa.periodo}</span>
      </div>
      <p className="text-[10px] text-muted-foreground">
        Actualizado: {format(new Date(programa.updated_at || programa.created_at), "dd/MM/yyyy, HH:mm")}
      </p>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          {siguiente ? (
            <Button
              variant="ghost"
              className="w-full px-2 bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20"
            >
              Ver programa {mesCorto}
            </Button>
          ) : (
            <Button className="w-full gap-2">
              <Eye className="h-4 w-4" />
              Ver Programa
            </Button>
          )}
        </DialogTrigger>
        <DialogContent className="flex h-[92vh] max-w-[95vw] w-[95vw] flex-col gap-3 p-3 sm:max-w-[1100px]">
          <DialogHeader className="pr-8">
            <DialogTitle className="capitalize">
              {titulo} - {programa.periodo}
            </DialogTitle>
          </DialogHeader>
          {blob ? (
            <VisorPdf blob={blob} />
          ) : (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-md border bg-muted/40 p-4 text-sm text-muted-foreground">
              {isError ? (
                <>
                  <p className="text-center text-destructive">No se pudo cargar el programa publicado.</p>
                  <Button variant="outline" onClick={() => refetch()}>
                    Reintentar
                  </Button>
                </>
              ) : (
                <>
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  Cargando el programa...
                </>
              )}
            </div>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="outline"
              className="border-destructive text-destructive hover:bg-destructive/10"
              onClick={() => setOpen(false)}
            >
              Cerrar
            </Button>
            <Button variant={esApp ? "default" : "outline"} onClick={compartir} disabled={!blob} className="gap-2">
              <Share2 className="h-4 w-4" />
              Compartir
            </Button>
            {/* En la app, el menú Compartir ya permite guardar e imprimir. */}
            {!esApp && (
              <>
                <Button
                  variant="outline"
                  onClick={() => blob && descargarBlob(blob, nombreArchivo)}
                  disabled={!blob}
                  className="gap-2"
                >
                  <Download className="h-4 w-4" />
                  Descargar
                </Button>
                <Button onClick={() => blob && imprimirPdfBlob(blob)} disabled={!blob} className="gap-2">
                  <Printer className="h-4 w-4" />
                  Imprimir
                </Button>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

interface Props {
  titulo: string;
  /** Nombre en la ventana y en el archivo; por defecto, el título de la tarjeta. */
  tituloArchivo: string;
  icono: LucideIcon;
  programa: ProgramaPublicado | undefined;
  programaSiguiente?: ProgramaPublicado;
  cargando?: boolean;
}

export function CardProgramaPublicado({ titulo, tituloArchivo, icono: Icono, programa, programaSiguiente, cargando }: Props) {
  return (
    <Card className="hover:shadow-lg transition-shadow">
      <CardHeader>
        <div className="flex items-center gap-3 mb-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Icono className="h-4 w-4" />
          </div>
          <div>
            <CardTitle className="text-lg leading-snug">{titulo}</CardTitle>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {programa ? (
            <BloquePrograma titulo={tituloArchivo} programa={programa} />
          ) : (
            <div className="bg-muted/30 p-3 rounded-lg text-center">
              <FileText className="h-8 w-8 mx-auto mb-2 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">
                {cargando ? "Cargando..." : "No hay programa publicado"}
              </p>
            </div>
          )}

          {programaSiguiente && <BloquePrograma titulo={tituloArchivo} programa={programaSiguiente} siguiente />}
        </div>
      </CardHeader>
    </Card>
  );
}
