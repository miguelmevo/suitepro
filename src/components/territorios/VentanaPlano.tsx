import { compartirEnAndroid, esAppAndroid } from "@/lib/compartirAndroid";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PinchZoomImage } from "@/components/ui/pinch-zoom-image";
import { VisorPdf } from "@/components/programa/VisorPdf";

/** El plano tiene letra chica: permite acercar más que en los programas. */
const ZOOMS_PLANO = [1, 2, 3, 5, 8];

interface Props {
  url: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Plano completo de territorios dentro de la app instalada, sin salir al navegador. */
export function VentanaPlano({ url, open, onOpenChange }: Props) {
  const extension = url.split("?")[0].split(".").pop()?.toLowerCase() || "pdf";
  const esPdf = extension === "pdf";

  const { data: blob, isError, refetch } = useQuery({
    queryKey: ["plano-archivo", url],
    enabled: open,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`No se pudo cargar el plano (${res.status})`);
      return res.blob();
    },
  });

  const compartir = async () => {
    if (!blob) return;
    const archivo = new File([blob], `Mapa_de_territorios.${extension}`, { type: blob.type });
    try {
      if (esAppAndroid) await compartirEnAndroid(blob, archivo.name, { titulo: "Mapa de territorios" });
      else await navigator.share({ files: [archivo], title: "Mapa de territorios" });
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast.error("No se pudo compartir el mapa");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[92vh] w-[95vw] max-w-[95vw] flex-col gap-3 p-3 sm:max-w-[1100px]">
        <DialogHeader className="pr-8">
          <DialogTitle>Mapa de territorios</DialogTitle>
        </DialogHeader>
        {!blob ? (
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-md border bg-muted/40 p-4 text-sm text-muted-foreground">
            {isError ? (
              <>
                <p className="text-center text-destructive">No se pudo cargar el mapa.</p>
                <Button variant="outline" onClick={() => refetch()}>
                  Reintentar
                </Button>
              </>
            ) : (
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            )}
          </div>
        ) : esPdf ? (
          <VisorPdf blob={blob} zooms={ZOOMS_PLANO} />
        ) : (
          <div className="min-h-0 flex-1">
            <PinchZoomImage src={url} alt="Plano completo de territorios" className="h-full w-full" />
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            className="border-destructive text-destructive hover:bg-destructive/10"
            onClick={() => onOpenChange(false)}
          >
            Cerrar
          </Button>
          <Button onClick={compartir} disabled={!blob} className="gap-2">
            <Share2 className="h-4 w-4" />
            Compartir
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
