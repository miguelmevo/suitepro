import { useEffect, useRef, useState } from "react";
import { Loader2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { aBlob, cargarImagen } from "@/lib/rendiciones";

interface Caja { x: number; y: number; w: number; h: number }

/**
 * Antes de subir la cartola: se pueden tapar datos arrastrando sobre la imagen. Lo tapado queda
 * negro en el archivo que se guarda (y que leería la IA); el original no se sube.
 */
export function TaparDatos({ imagen, onListo, onCancelar }: {
  imagen: Blob | null;
  onListo: (blob: Blob) => Promise<void> | void;
  onCancelar: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const inicio = useRef<{ x: number; y: number } | null>(null);
  const [cajas, setCajas] = useState<Caja[]>([]);
  const [actual, setActual] = useState<Caja | null>(null);
  const [lista, setLista] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setCajas([]);
    setLista(false);
    if (!imagen) return;
    const url = URL.createObjectURL(imagen);
    cargarImagen(url).then((img) => {
      imgRef.current = img;
      setLista(true);
    });
    return () => URL.revokeObjectURL(url);
  }, [imagen]);

  useEffect(() => {
    const img = imgRef.current;
    if (!canvas || !img || !lista) return;
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    ctx.fillStyle = "#000";
    [...cajas, ...(actual ? [actual] : [])].forEach((c) => ctx.fillRect(c.x, c.y, c.w, c.h));
  }, [canvas, lista, cajas, actual]);

  const punto = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * e.currentTarget.width) / r.width,
      y: ((e.clientY - r.top) * e.currentTarget.height) / r.height,
    };
  };

  return (
    <Dialog open={!!imagen} onOpenChange={(o) => !o && !guardando && onCancelar()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Cartola: tapar datos (opcional)</DialogTitle>
          <DialogDescription>Arrastra sobre lo que quieras ocultar. Lo tapado no se guarda ni se envía.</DialogDescription>
        </DialogHeader>
        {!lista && <Loader2 className="h-6 w-6 animate-spin mx-auto" />}
        <canvas
          ref={(el) => {
            canvasRef.current = el;
            setCanvas(el);
          }}
          className="w-full h-auto border rounded-md touch-none cursor-crosshair"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            inicio.current = punto(e);
          }}
          onPointerMove={(e) => {
            if (!inicio.current) return;
            const p = punto(e);
            const i = inicio.current;
            setActual({ x: Math.min(i.x, p.x), y: Math.min(i.y, p.y), w: Math.abs(p.x - i.x), h: Math.abs(p.y - i.y) });
          }}
          onPointerUp={() => {
            if (actual && actual.w > 3 && actual.h > 3) setCajas((c) => [...c, actual]);
            setActual(null);
            inicio.current = null;
          }}
        />
        <DialogFooter className="gap-2">
          <Button variant="ghost" disabled={cajas.length === 0} onClick={() => setCajas((c) => c.slice(0, -1))}>
            <Undo2 className="h-4 w-4 mr-2" /> Deshacer
          </Button>
          <Button variant="outline" onClick={onCancelar} disabled={guardando}>Cancelar</Button>
          <Button
            disabled={!lista || guardando}
            onClick={async () => {
              setGuardando(true);
              try {
                await onListo(await aBlob(canvasRef.current!));
              } finally {
                setGuardando(false);
              }
            }}
          >
            {guardando && <Loader2 className="h-4 w-4 animate-spin mr-2" />} Guardar cartola
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
