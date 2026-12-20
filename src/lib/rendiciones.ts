import { supabase } from "@/integrations/supabase/client";

/** Rendiciones de gastos de eventos: tipos, cálculos y archivos. */

export const BUCKET = "rendiciones";
export const db = supabase as any;

export interface Rendicion {
  id: string;
  congregacion_id: string;
  motivo: string;
  fecha_evento: string;
  responsable: string | null;
  observaciones: string | null;
  total_cartola: number | null;
  created_at: string;
}

export type Medio = "transferencia" | "efectivo" | "otro";
export const MEDIOS: Record<Medio, string> = { transferencia: "Transferencia", efectivo: "Efectivo", otro: "Otro" };

export interface Aporte {
  id: string;
  grupo: string;
  fecha: string | null;
  monto: number;
  medio: Medio;
  informado_por: string | null;
}

export interface ItemGasto {
  descripcion: string;
  cantidad?: string | null;
  importe?: number | null;
  descuento?: number | null;
  total: number;
}

export interface Gasto {
  id: string;
  fecha: string | null;
  comercio: string;
  concepto: string | null;
  documento: string | null;
  total: number;
  items: ItemGasto[];
  archivo_path: string | null;
}

export interface Cartola {
  id: string;
  archivo_path: string;
}

export const clp = (n: number) => `${n < 0 ? "-" : ""}$${Math.abs(Math.round(n)).toLocaleString("es-CL")}`;

export const fechaCorta = (f?: string | null) => (f ? `${f.slice(8, 10)}/${f.slice(5, 7)}` : "");
export const fechaLarga = (f?: string | null) => (f ? `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}` : "");

const porFecha = <T extends { fecha: string | null }>(a: T, b: T) => (a.fecha ?? "9999").localeCompare(b.fecha ?? "9999");

export interface GrupoAportes {
  grupo: string;
  fechas: string[];
  aportes: Aporte[];
  total: number;
}

export function agruparAportes(aportes: Aporte[]): GrupoAportes[] {
  const mapa = new Map<string, Aporte[]>();
  for (const a of aportes) mapa.set(a.grupo, [...(mapa.get(a.grupo) ?? []), a]);
  return [...mapa.entries()]
    .sort(([a], [b]) => a.localeCompare(b, "es", { numeric: true }))
    .map(([grupo, lista]) => ({
      grupo,
      aportes: [...lista].sort(porFecha),
      fechas: [...new Set(lista.map((a) => fechaCorta(a.fecha)).filter(Boolean))].sort(),
      total: lista.reduce((s, a) => s + a.monto, 0),
    }));
}

export function calcular(aportes: Aporte[], gastos: Gasto[], totalCartola: number | null) {
  const suma = (l: { monto?: number; total?: number }[]) => l.reduce((s, x) => s + (x.monto ?? x.total ?? 0), 0);
  const totalAportes = suma(aportes);
  const totalGastos = suma(gastos);
  const transferencias = suma(aportes.filter((a) => a.medio === "transferencia"));
  const fueraDeCartola = aportes.filter((a) => a.medio !== "transferencia");
  let saldo = totalAportes;
  const egresos = [...gastos].sort(porFecha).map((g, i) => {
    saldo -= g.total;
    // E01 es la cartola; los comprobantes parten en E02.
    return { gasto: g, ref: `E${String(i + 2).padStart(2, "0")}`, saldo };
  });
  return {
    totalAportes,
    totalGastos,
    saldo: totalAportes - totalGastos,
    egresos,
    fueraDeCartola,
    /** Diferencia entre las transferencias anotadas y lo que muestra la cartola (null = sin dato). */
    diferenciaCartola: totalCartola == null ? null : transferencias - totalCartola,
  };
}

/** La suma de los productos no calza con el total del comprobante. */
export const itemsDescuadrados = (g: { total: number; items: ItemGasto[] }) =>
  g.items.length > 0 && g.items.reduce((s, i) => s + (i.total || 0), 0) !== g.total;

/** Fecha en que se eliminará sola (1 año después del evento). */
export function fechaEliminacion(fechaEvento: string) {
  const d = new Date(`${fechaEvento}T12:00:00`);
  d.setFullYear(d.getFullYear() + 1);
  return d;
}
export const diasParaEliminar = (fechaEvento: string) =>
  Math.ceil((fechaEliminacion(fechaEvento).getTime() - Date.now()) / 86400000);

/** Las fotos se reducen antes de subirlas (la IA y el PDF no necesitan más de 2000 px). */
export async function prepararArchivo(file: File): Promise<{ blob: Blob; ext: string }> {
  if (file.type === "application/pdf") {
    if (file.size > 8 * 1024 * 1024) throw new Error("El PDF supera los 8 MB.");
    return { blob: file, ext: "pdf" };
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await cargarImagen(url);
    const k = Math.min(1, 2000 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * k);
    canvas.height = Math.round(img.height * k);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return { blob: await aBlob(canvas), ext: "jpg" };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const cargarImagen = (src: string) =>
  new Promise<HTMLImageElement>((ok, mal) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => mal(new Error("No se pudo abrir la imagen. Usa JPG, PNG o PDF."));
    img.src = src;
  });

export const aBlob = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((ok, mal) =>
    canvas.toBlob((b) => (b ? ok(b) : mal(new Error("No se pudo procesar la imagen"))), "image/jpeg", 0.85),
  );

export async function subirArchivo(congregacionId: string, rendicionId: string, blob: Blob, ext: string) {
  const path = `${congregacionId}/${rendicionId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: blob.type });
  if (error) throw error;
  return path;
}

export async function borrarArchivos(paths: string[]) {
  if (paths.length === 0) return;
  const { error } = await supabase.storage.from(BUCKET).remove(paths);
  if (error) throw error;
}

export async function abrirArchivo(path: string) {
  // La ventana se abre antes de esperar, para que Safari no la bloquee.
  const ventana = window.open("", "_blank");
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 300);
  if (error || !data) {
    ventana?.close();
    throw error ?? new Error("No se pudo abrir el archivo");
  }
  if (ventana) ventana.location.href = data.signedUrl;
}

export async function leerConIa(congregacionId: string, tipo: "boleta" | "cartola", path: string, anio: number) {
  const { data, error } = await supabase.functions.invoke("leer-comprobante", {
    body: { congregacion_id: congregacionId, tipo, path, anio },
  });
  if (error) {
    let detalle: string | undefined;
    try {
      detalle = (await (error as any).context?.json?.())?.error;
    } catch {
      /* sin cuerpo */
    }
    throw new Error(detalle || error.message);
  }
  return data.datos as any;
}
