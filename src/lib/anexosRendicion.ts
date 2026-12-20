import { supabase } from "@/integrations/supabase/client";
import { BUCKET, calcular, cargarImagen, clp, fechaLarga, type Aporte, type Cartola, type Gasto } from "@/lib/rendiciones";
import type { Anexo, ImagenAnexo } from "@/lib/pdfRendicion";

/** Descarga los archivos de una rendición y los deja como imágenes para el PDF. */

async function descargar(path: string) {
  const { data, error } = await supabase.storage.from(BUCKET).download(path);
  if (error || !data) throw error ?? new Error("No se pudo descargar un archivo");
  return data;
}

async function deImagen(blob: Blob): Promise<ImagenAnexo> {
  const url = URL.createObjectURL(blob);
  try {
    const img = await cargarImagen(url);
    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    canvas.height = img.height;
    canvas.getContext("2d")!.drawImage(img, 0, 0);
    return { dataUrl: canvas.toDataURL("image/jpeg", 0.85), w: img.width, h: img.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function dePdf(blob: Blob): Promise<ImagenAnexo[]> {
  const [pdfjs, worker] = await Promise.all([
    import("pdfjs-dist/legacy/build/pdf.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const doc = await pdfjs.getDocument({
    data: new Uint8Array(await blob.arrayBuffer()),
    standardFontDataUrl: "/pdfjs/standard_fonts/",
  }).promise;
  const salida: ImagenAnexo[] = [];
  for (let n = 1; n <= Math.min(doc.numPages, 4); n++) {
    const pagina = await doc.getPage(n);
    const base = pagina.getViewport({ scale: 1 });
    const viewport = pagina.getViewport({ scale: 1400 / Math.max(base.width, base.height) });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await pagina.render({ canvasContext: ctx, viewport }).promise;
    salida.push({ dataUrl: canvas.toDataURL("image/jpeg", 0.85), w: canvas.width, h: canvas.height });
  }
  return salida;
}

const imagenesDe = async (path: string) => {
  const blob = await descargar(path);
  return path.toLowerCase().endsWith(".pdf") ? dePdf(blob) : [await deImagen(blob)];
};

export async function prepararAnexos(cartolas: Cartola[], aportes: Aporte[], gastos: Gasto[]): Promise<Anexo[]> {
  const anexos: Anexo[] = [];
  for (const c of cartolas) {
    anexos.push({ ref: "E01", titulo: "Cartola de aportes", imagenes: await imagenesDe(c.archivo_path), ancho: true });
  }
  for (const { gasto: g, ref } of calcular(aportes, gastos, null).egresos) {
    if (!g.archivo_path) continue;
    anexos.push({
      ref,
      titulo: g.comercio,
      subtitulo: [fechaLarga(g.fecha), clp(g.total)].filter(Boolean).join(" | "),
      imagenes: await imagenesDe(g.archivo_path),
    });
  }
  return anexos;
}
