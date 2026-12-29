import { useEffect, useRef, useState } from "react";
import { Loader2, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";

const ZOOMS = [1, 1.5, 2, 3];
/** Ancho máximo de la hoja a zoom 100% (px de pantalla). */
const ANCHO_MAX = 950;
/** Tope de resolución por hoja: Safari en iPhone falla con lienzos muy grandes. */
const PIXELES_MAX = 8_000_000;

/** pdf.js se carga solo al abrir un programa (versión "legacy" para teléfonos antiguos). */
async function cargarPdfJs() {
  const [pdfjs, worker] = await Promise.all([
    import("pdfjs-dist/legacy/build/pdf.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfjs;
}

/**
 * Muestra las hojas de un PDF dibujándolas en pantalla. No se usa el visor del navegador
 * porque en el celular no muestra el archivo dentro de la página.
 */
export function VisorPdf({ blob, zooms = ZOOMS }: { blob: Blob; zooms?: number[] }) {
  const marcoRef = useRef<HTMLDivElement>(null);
  const hojasRef = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(0);
  const [zoom, setZoom] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const marco = marcoRef.current;
    if (!marco) return;
    const medir = () => setAncho(Math.min(ANCHO_MAX, Math.floor(marco.clientWidth - 16)));
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(marco);
    return () => obs.disconnect();
  }, []);

  const anchoHoja = Math.floor(ancho * zooms[zoom]);

  useEffect(() => {
    if (anchoHoja <= 0) return;
    let vivo = true;
    let tarea: { destroy: () => Promise<void> } | null = null;
    setCargando(true);
    setError(false);
    (async () => {
      try {
        const pdfjs = await cargarPdfJs();
        const data = new Uint8Array(await blob.arrayBuffer());
        if (!vivo) return;
        const carga = pdfjs.getDocument({
          data,
          standardFontDataUrl: "/pdfjs/standard_fonts/",
          useSystemFonts: false,
        });
        tarea = carga;
        const pdf = await carga.promise;
        const hojas: HTMLCanvasElement[] = [];
        for (let n = 1; n <= pdf.numPages; n++) {
          const pagina = await pdf.getPage(n);
          if (!vivo) return;
          const base = pagina.getViewport({ scale: 1 });
          const escala = anchoHoja / base.width;
          const densidad = Math.min(
            window.devicePixelRatio || 1,
            Math.sqrt(PIXELES_MAX / (anchoHoja * base.height * escala)),
          );
          const vista = pagina.getViewport({ scale: escala * densidad });
          const lienzo = document.createElement("canvas");
          lienzo.width = Math.floor(vista.width);
          lienzo.height = Math.floor(vista.height);
          lienzo.style.width = `${anchoHoja}px`;
          lienzo.style.height = `${Math.floor(base.height * escala)}px`;
          lienzo.className = "mx-auto mb-3 block bg-white shadow-md last:mb-0";
          lienzo.setAttribute("aria-label", `Hoja ${n} de ${pdf.numPages}`);
          await pagina.render({ canvasContext: lienzo.getContext("2d")!, viewport: vista }).promise;
          if (!vivo) return;
          hojas.push(lienzo);
        }
        hojasRef.current?.replaceChildren(...hojas);
        setCargando(false);
      } catch (e) {
        if (!vivo) return;
        console.error("No se pudo mostrar el PDF:", e);
        setError(true);
        setCargando(false);
      }
    })();
    return () => {
      vivo = false;
      void tarea?.destroy();
    };
  }, [blob, anchoHoja]);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div ref={marcoRef} className="min-h-0 flex-1 overflow-auto rounded-md border bg-muted/40 p-2">
        {error && (
          <p className="p-6 text-center text-sm text-destructive">
            No se pudo mostrar el PDF. Puedes descargarlo para verlo.
          </p>
        )}
        <div ref={hojasRef} className="w-max min-w-full" />
      </div>
      {cargando && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      )}
      <div className="absolute bottom-3 right-4 flex gap-1 rounded-md border bg-background/90 p-1 shadow">
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          aria-label="Alejar"
          disabled={zoom === 0}
          onClick={() => setZoom((z) => z - 1)}
        >
          <ZoomOut className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          aria-label="Acercar"
          disabled={zoom === zooms.length - 1}
          onClick={() => setZoom((z) => z + 1)}
        >
          <ZoomIn className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
