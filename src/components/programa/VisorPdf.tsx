import { useEffect, useRef, useState, type RefObject } from "react";
import { Loader2, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { esApp } from "@/lib/appNativa";

const ZOOMS = [1, 1.5, 2, 3];
/** En la app instalada se puede acercar más. */
const ZOOMS_APP = [1, 1.5, 2, 3, 5];
/** Ancho máximo de la hoja a zoom 100% (px de pantalla). */
const ANCHO_MAX = 950;
/** Tope de resolución por hoja: Safari en iPhone falla con lienzos muy grandes. */
const PIXELES_MAX = 8_000_000;

/**
 * Gestos de la app instalada: pellizcar para acercar o alejar y doble toque.
 * Mientras se pellizca solo se estira la imagen; al soltar se vuelve a dibujar nítida.
 */
function useGestosZoom(
  marcoRef: RefObject<HTMLDivElement>,
  hojasRef: RefObject<HTMLDivElement>,
  escala: number,
  zooms: number[],
  cambiarEscala: (nueva: number, x: number, y: number, xFin?: number, yFin?: number) => void,
) {
  const actual = useRef({ escala, zooms, cambiarEscala });
  actual.current = { escala, zooms, cambiarEscala };

  useEffect(() => {
    const marco = marcoRef.current;
    const hojas = hojasRef.current;
    if (!esApp || !marco || !hojas) return;

    let pellizco: { dist: number; x: number; y: number; xFin: number; yFin: number; r: number } | null = null;
    let toque: { x: number; y: number; t: number } | null = null;
    let anterior: { x: number; y: number; t: number } | null = null;

    const punto = (t: Touch) => {
      const caja = marco.getBoundingClientRect();
      return { x: t.clientX - caja.left, y: t.clientY - caja.top };
    };
    const dosDedos = (e: TouchEvent) => {
      const a = punto(e.touches[0]);
      const b = punto(e.touches[1]);
      return { dist: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    };

    const inicio = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        const d = dosDedos(e);
        pellizco = { ...d, xFin: d.x, yFin: d.y, r: 1 };
        toque = anterior = null;
        hojas.style.transformOrigin = `${marco.scrollLeft + d.x - hojas.offsetLeft}px ${marco.scrollTop + d.y - hojas.offsetTop}px`;
      } else {
        toque = { ...punto(e.touches[0]), t: Date.now() };
      }
    };

    const mover = (e: TouchEvent) => {
      if (!pellizco || e.touches.length < 2) return;
      e.preventDefault();
      const { escala, zooms } = actual.current;
      const d = dosDedos(e);
      const maximo = zooms[zooms.length - 1];
      const nueva = Math.min(maximo, Math.max(1, (escala * d.dist) / pellizco.dist));
      pellizco.r = nueva / escala;
      pellizco.xFin = d.x;
      pellizco.yFin = d.y;
      hojas.style.transform = `translate(${d.x - pellizco.x}px, ${d.y - pellizco.y}px) scale(${pellizco.r})`;
    };

    const fin = (e: TouchEvent) => {
      const { escala, zooms, cambiarEscala } = actual.current;
      if (pellizco) {
        if (e.touches.length >= 2) return;
        const p = pellizco;
        pellizco = null;
        hojas.style.transform = "";
        cambiarEscala(escala * p.r, p.x, p.y, p.xFin, p.yFin);
        return;
      }
      if (!toque || e.changedTouches.length !== 1) return;
      const p = punto(e.changedTouches[0]);
      const ahora = Date.now();
      const fueToque = ahora - toque.t < 250 && Math.hypot(p.x - toque.x, p.y - toque.y) < 10;
      toque = null;
      if (!fueToque) return;
      if (anterior && ahora - anterior.t < 300 && Math.hypot(p.x - anterior.x, p.y - anterior.y) < 30) {
        anterior = null;
        e.preventDefault();
        cambiarEscala(escala > 1.05 ? 1 : zooms[Math.min(2, zooms.length - 1)], p.x, p.y);
      } else {
        anterior = { ...p, t: ahora };
      }
    };

    marco.addEventListener("touchstart", inicio, { passive: true });
    marco.addEventListener("touchmove", mover, { passive: false });
    marco.addEventListener("touchend", fin);
    marco.addEventListener("touchcancel", fin);
    return () => {
      marco.removeEventListener("touchstart", inicio);
      marco.removeEventListener("touchmove", mover);
      marco.removeEventListener("touchend", fin);
      marco.removeEventListener("touchcancel", fin);
    };
  }, [marcoRef, hojasRef]);
}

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
export function VisorPdf({ blob, zooms = esApp ? ZOOMS_APP : ZOOMS }: { blob: Blob; zooms?: number[] }) {
  const marcoRef = useRef<HTMLDivElement>(null);
  const hojasRef = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(0);
  const [escalaVista, setEscalaVista] = useState(1);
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

  const anchoHoja = Math.floor(ancho * escalaVista);

  /** Cambia el acercamiento dejando quieto el punto (x, y) de la ventana. */
  const cambiarEscala = (nueva: number, x?: number, y?: number, xFin = x, yFin = y) => {
    const marco = marcoRef.current;
    const hojas = hojasRef.current;
    if (!marco || !hojas) return;
    const final = Math.min(zooms[zooms.length - 1], Math.max(1, nueva));
    const r = final / escalaVista;
    const px = x ?? marco.clientWidth / 2;
    const py = y ?? marco.clientHeight / 2;
    const contenidoX = marco.scrollLeft + px;
    const contenidoY = marco.scrollTop + py;
    // Se estira de inmediato lo que ya está dibujado; enseguida se redibuja nítido.
    hojas.querySelectorAll("canvas").forEach((c) => {
      c.style.width = `${parseFloat(c.style.width) * r}px`;
      c.style.height = `${parseFloat(c.style.height) * r}px`;
    });
    marco.scrollLeft = contenidoX * r - (xFin ?? px);
    marco.scrollTop = contenidoY * r - (yFin ?? py);
    setEscalaVista(final);
  };

  useGestosZoom(marcoRef, hojasRef, escalaVista, zooms, cambiarEscala);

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
      <div
        ref={marcoRef}
        className="min-h-0 flex-1 overflow-auto rounded-md border bg-muted/40 p-2"
        style={esApp ? { touchAction: "pan-x pan-y" } : undefined}
      >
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
          disabled={escalaVista <= 1}
          onClick={() => cambiarEscala([...zooms].reverse().find((z) => z < escalaVista - 0.01) ?? 1)}
        >
          <ZoomOut className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          aria-label="Acercar"
          disabled={escalaVista >= zooms[zooms.length - 1] - 0.01}
          onClick={() => cambiarEscala(zooms.find((z) => z > escalaVista + 0.01) ?? zooms[zooms.length - 1])}
        >
          <ZoomIn className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
