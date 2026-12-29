import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { TextoLegal } from "@/components/legal/TextoLegal";
import { esApp } from "@/lib/appNativa";
import politica from "@/content/legal/politica-privacidad.md?raw";
import terminos from "@/content/legal/terminos-de-uso.md?raw";

interface Props {
  tipo: "privacidad" | "terminos";
  className?: string;
  children: ReactNode;
}

/** Enlace a un texto legal: pestaña nueva en la web, ventana interna en la app instalada. */
export function EnlaceLegal({ tipo, className, children }: Props) {
  const [abierto, setAbierto] = useState(false);

  if (!esApp) {
    return (
      <Link to={`/${tipo}`} target="_blank" rel="noopener noreferrer" className={className}>
        {children}
      </Link>
    );
  }

  return (
    <>
      <button type="button" className={className} onClick={() => setAbierto(true)}>
        {children}
      </button>
      <Dialog open={abierto} onOpenChange={setAbierto}>
        <DialogContent className="flex h-[92vh] w-[95vw] max-w-[95vw] flex-col gap-3 p-4">
          <DialogHeader className="pr-8">
            <DialogTitle>{tipo === "privacidad" ? "Política de Privacidad" : "Términos de Uso"}</DialogTitle>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-auto text-left">
            <TextoLegal markdown={tipo === "privacidad" ? politica : terminos} />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
