import jsPDF from "jspdf";
import {
  agruparAportes, calcular, clp, fechaCorta, fechaLarga, MEDIOS,
  type Aporte, type Gasto, type Rendicion,
} from "@/lib/rendiciones";

/** PDF de la rendición (A4): resumen, aportes, egresos, detalle, observaciones y anexos. */

export interface ImagenAnexo {
  dataUrl: string;
  w: number;
  h: number;
}

export interface Anexo {
  ref: string;
  titulo: string;
  subtitulo?: string;
  imagenes: ImagenAnexo[];
  /** Ocupa el ancho completo (cartola) en vez de media página */
  ancho?: boolean;
}

type RGB = [number, number, number];
const AZUL: RGB = [22, 51, 75];
const VERDE: RGB = [19, 124, 117];
const GRIS: RGB = [92, 107, 119];
const LINEA: RGB = [218, 226, 231];
const ZEBRA: RGB = [244, 247, 249];
const SUAVE: RGB = [235, 245, 243];

const W = 210;
const H = 297;
const M = 14;
const ANCHO = W - M * 2;
const FONDO = H - 18;

interface Col {
  t: string;
  w: number; // fracción del ancho
  der?: boolean;
}
interface Fila {
  c: string[];
  negrita?: boolean;
  total?: boolean;
}

export function generarPdfRendicion(
  r: Rendicion,
  aportes: Aporte[],
  gastos: Gasto[],
  anexos: Anexo[],
): jsPDF {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const calc = calcular(aportes, gastos, r.total_cartola);
  const grupos = agruparAportes(aportes);
  const mes = new Date(`${r.fecha_evento}T12:00:00`).toLocaleDateString("es-CL", { month: "long", year: "numeric" });
  const periodo = mes.charAt(0).toUpperCase() + mes.slice(1).replace(" de ", " ");
  let y = 0;

  const fuente = (tam: number, color: RGB = AZUL, negrita = false) => {
    doc.setFont("helvetica", negrita ? "bold" : "normal");
    doc.setFontSize(tam);
    doc.setTextColor(...color);
  };

  const encabezado = (sobre: string, titulo: string, sub: string) => {
    doc.setFillColor(...AZUL);
    doc.rect(0, 0, W, 3, "F");
    fuente(8.5, VERDE, true);
    doc.text(sobre, M, 13);
    fuente(20, AZUL, true);
    doc.text(titulo, M, 22);
    fuente(9.5, GRIS);
    const lineas = doc.splitTextToSize(sub, ANCHO) as string[];
    doc.text(lineas, M, 28);
    const fin = 28 + (lineas.length - 1) * 4 + 4;
    doc.setDrawColor(...LINEA);
    doc.setLineWidth(0.2);
    doc.line(M, fin, W - M, fin);
    y = fin + 8;
  };

  const paginaNueva = (sobre = "RENDICIÓN DE GASTOS", titulo = "Continuación", sub = r.motivo) => {
    doc.addPage();
    encabezado(sobre, titulo, sub);
  };
  const asegurar = (alto: number) => {
    if (y + alto > FONDO) paginaNueva();
  };

  const seccion = (titulo: string, sub?: string) => {
    asegurar(26);
    fuente(12.5, AZUL, true);
    doc.text(titulo, M, y);
    y += 5;
    if (sub) {
      fuente(8, GRIS);
      doc.text(sub, M, y);
      y += 4;
    }
  };

  const nota = (texto: string) => {
    fuente(8, GRIS);
    const lineas = doc.splitTextToSize(texto, ANCHO) as string[];
    asegurar(lineas.length * 3.8 + 3);
    fuente(8, GRIS);
    doc.text(lineas, M, y + 1);
    y += lineas.length * 3.8 + 4;
  };

  const tabla = (cols: Col[], filas: Fila[]) => {
    const xs: number[] = [];
    cols.reduce((x, c, i) => ((xs[i] = x), x + c.w * ANCHO), M);
    const celda = (texto: string, i: number, base: number) => {
      const x = cols[i].der ? xs[i] + cols[i].w * ANCHO - 2.5 : xs[i] + 2.5;
      doc.text(texto, x, base, { align: cols[i].der ? "right" : "left" });
    };
    const cabecera = () => {
      doc.setFillColor(...AZUL);
      doc.rect(M, y, ANCHO, 6.5, "F");
      fuente(8, [255, 255, 255], true);
      cols.forEach((c, i) => celda(c.t, i, y + 4.3));
      y += 6.5;
    };
    asegurar(20);
    cabecera();
    filas.forEach((f, n) => {
      fuente(8.2, AZUL, f.negrita || f.total);
      const partes = f.c.map((t, i) => doc.splitTextToSize(t, cols[i].w * ANCHO - 4) as string[]);
      const alto = Math.max(...partes.map((p) => p.length), 1) * 3.6 + 2.8;
      if (y + alto > FONDO) {
        paginaNueva();
        cabecera();
        fuente(8.2, AZUL, f.negrita || f.total);
      }
      if (f.total || n % 2 === 1) {
        doc.setFillColor(...(f.total ? SUAVE : ZEBRA));
        doc.rect(M, y, ANCHO, alto, "F");
      }
      partes.forEach((p, i) => p.forEach((t, k) => celda(t, i, y + 4.2 + k * 3.6)));
      doc.setDrawColor(...(f.total ? VERDE : LINEA));
      doc.setLineWidth(f.total ? 0.35 : 0.2);
      doc.line(M, f.total ? y : y + alto, W - M, f.total ? y : y + alto);
      y += alto;
    });
    y += 8;
  };

  // ---------- Portada: resumen, aportes y egresos ----------
  encabezado("RENDICIÓN DE GASTOS", "Rendición de aportes y gastos", `Motivo: ${r.motivo} | ${periodo}${r.responsable ? ` | Responsable: ${r.responsable}` : ""}`);

  const caja = (i: number, titulo: string, valor: string, pie: string, color: RGB) => {
    const w = (ANCHO - 8) / 3;
    const x = M + i * (w + 4);
    doc.setFillColor(...(i === 1 ? ZEBRA : SUAVE));
    doc.roundedRect(x, y, w, 22, 2, 2, "F");
    fuente(7.5, color, true);
    doc.text(titulo, x + 4, y + 6);
    fuente(17, color, true);
    doc.text(valor, x + 4, y + 14);
    fuente(7.5, GRIS);
    doc.text(pie, x + 4, y + 19);
  };
  caja(0, "APORTES RECIBIDOS", clp(calc.totalAportes), `${grupos.length} grupos / ${aportes.length} aportes`, VERDE);
  caja(1, "GASTOS RESPALDADOS", clp(calc.totalGastos), `${gastos.length} comprobantes`, AZUL);
  caja(2, "SALDO DE RENDICIÓN", clp(calc.saldo), calc.saldo === 0 ? "Rendición conciliada" : calc.saldo > 0 ? "Saldo disponible" : "Gastos sobre lo aportado", VERDE);
  y += 30;

  seccion("1. Aportes recibidos por grupo", anexos.some((a) => a.ref === "E01") ? "Fuente: E01 - cartola bancaria y aportes informados." : undefined);
  tabla(
    [{ t: "Grupo", w: 0.15 }, { t: "Fecha(s)", w: 0.14 }, { t: "Aportes", w: 0.1, der: true }, { t: "Detalle de aportes", w: 0.45 }, { t: "Total grupo", w: 0.16, der: true }],
    [
      ...grupos.map((g) => ({
        c: [
          g.grupo,
          g.fechas.join(", "),
          String(g.aportes.length),
          g.aportes.map((a) => `${clp(a.monto)}${a.medio === "transferencia" ? "" : ` (${MEDIOS[a.medio].toLowerCase()})*`}`).join(" + "),
          clp(g.total),
        ],
      })),
      { c: ["TOTAL APORTES", "", String(aportes.length), "", clp(calc.totalAportes)], total: true },
    ],
  );
  if (calc.fueraDeCartola.length) {
    nota(`* Aportes que no figuran en la cartola bancaria: ${calc.fueraDeCartola
      .map((a) => `${a.grupo}, ${clp(a.monto)} en ${MEDIOS[a.medio].toLowerCase()}${a.informado_por ? `, informado por ${a.informado_por}` : ""}`)
      .join("; ")}.`);
  }
  if (calc.diferenciaCartola) {
    nota(`Atención: las transferencias anotadas difieren en ${clp(calc.diferenciaCartola)} respecto del total de la cartola (${clp(r.total_cartola!)}).`);
  }

  seccion("2. Egresos por comprobante");
  tabla(
    [{ t: "Ref.", w: 0.09 }, { t: "Fecha", w: 0.1 }, { t: "Comprobante / concepto", w: 0.49 }, { t: "Total gasto", w: 0.16, der: true }, { t: "Saldo", w: 0.16, der: true }],
    [
      { c: ["", "", "Saldo inicial - aporte general (punto 1)", "", clp(calc.totalAportes)], negrita: true },
      ...calc.egresos.map(({ gasto: g, ref, saldo }) => ({
        c: [ref, fechaCorta(g.fecha), `${g.comercio}${g.concepto ? ` - ${g.concepto}` : ""}`, clp(g.total), clp(saldo)],
      })),
      { c: ["", "", "TOTAL GASTOS / SALDO FINAL", clp(calc.totalGastos), clp(calc.saldo)], total: true },
    ],
  );
  nota("El saldo final corresponde a aportes menos gastos respaldados, no al saldo bancario.");

  // ---------- Detalle por producto ----------
  if (calc.egresos.some((e) => e.gasto.items.length > 0)) {
    paginaNueva("RENDICIÓN DE GASTOS", "Detalle de compras", "Registro por producto, descuentos aplicados y saldo acumulado");
    for (const { gasto: g, ref, saldo } of calc.egresos) {
      if (!g.items.length) continue;
      seccion(`${ref} | ${g.comercio}`, [fechaLarga(g.fecha), g.documento ? `N° ${g.documento}` : ""].filter(Boolean).join(" | ") || undefined);
      let acumulado = saldo + g.total;
      const filas: Fila[] = [{ c: ["Saldo anterior", "", "", "", "", clp(acumulado)], negrita: true }];
      for (const i of g.items) {
        acumulado -= i.total;
        filas.push({
          c: [i.descripcion, i.cantidad || "", i.importe != null ? clp(i.importe) : "", i.descuento ? `-${clp(i.descuento)}` : "—", clp(i.total), clp(acumulado)],
        });
      }
      const suma = g.items.reduce((s, i) => s + i.total, 0);
      // Si los productos no suman el total pagado, se muestra la diferencia en vez de esconderla.
      if (suma !== g.total) {
        acumulado -= g.total - suma;
        filas.push({ c: ["Diferencia entre productos y total pagado", "", "", "", clp(g.total - suma), clp(acumulado)] });
      }
      filas.push({ c: [`TOTAL ${ref}`, "", "", "", clp(g.total), clp(saldo)], total: true });
      tabla(
        [{ t: "Producto / concepto", w: 0.4 }, { t: "Cant.", w: 0.08, der: true }, { t: "Importe", w: 0.13, der: true }, { t: "Descuento", w: 0.13, der: true }, { t: "Total", w: 0.12, der: true }, { t: "Saldo", w: 0.14, der: true }],
        filas,
      );
    }
  }

  // ---------- Resultado y observaciones ----------
  seccion("Resultado de la rendición");
  tabla(
    [{ t: "Concepto", w: 0.75 }, { t: "Importe", w: 0.25, der: true }],
    [
      { c: [`Aportes de ${grupos.length} grupos`, clp(calc.totalAportes)] },
      { c: [`Gastos respaldados por ${gastos.length} comprobantes`, clp(calc.totalGastos)] },
      { c: ["SALDO FINAL (APORTES MENOS GASTOS)", clp(calc.saldo)], total: true },
    ],
  );
  if (r.observaciones?.trim()) {
    seccion("Observaciones de respaldo");
    for (const parrafo of r.observaciones.split("\n").filter((p) => p.trim())) nota(`• ${parrafo.trim()}`);
  }

  // ---------- Anexos ----------
  const ubicar = (img: ImagenAnexo, x: number, yy: number, w: number, h: number) => {
    const k = Math.min(w / img.w, h / img.h);
    doc.addImage(img.dataUrl, "JPEG", x + (w - img.w * k) / 2, yy, img.w * k, img.h * k);
  };
  const rotulo = (a: Anexo, x: number, yy: number, w: number) => {
    fuente(9, AZUL, true);
    doc.text((doc.splitTextToSize(`${a.ref} | ${a.titulo}`, w) as string[])[0], x, yy);
    if (a.subtitulo) {
      fuente(8, GRIS);
      doc.text(a.subtitulo, x, yy + 4);
    }
  };
  const anexoNuevo = () => paginaNueva("ANEXO DE EVIDENCIAS ORIGINALES", "Comprobantes", r.motivo);

  for (const a of anexos.filter((x) => x.ancho)) {
    for (const img of a.imagenes) {
      anexoNuevo();
      rotulo(a, M, y, ANCHO);
      ubicar(img, M, y + 8, ANCHO, FONDO - y - 8);
    }
  }
  const medios = anexos.filter((x) => !x.ancho).flatMap((a) => a.imagenes.map((img) => ({ a, img })));
  const wMedio = (ANCHO - 6) / 2;
  medios.forEach(({ a, img }, i) => {
    if (i % 4 === 0) anexoNuevo();
    const alto = (FONDO - 44) / 2;
    const x = M + (i % 2) * (wMedio + 6);
    const yy = 44 + Math.floor((i % 4) / 2) * alto;
    rotulo(a, x, yy, wMedio);
    ubicar(img, x, yy + 7, wMedio, alto - 12);
  });

  // ---------- Pie de página ----------
  const total = doc.getNumberOfPages();
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    doc.setDrawColor(...LINEA);
    doc.setLineWidth(0.2);
    doc.line(M, H - 13, W - M, H - 13);
    fuente(7.5, GRIS);
    doc.text(`${periodo}  |  Valores en pesos chilenos (CLP)`, M, H - 8);
    doc.text(`${p} / ${total}`, W - M, H - 8, { align: "right" });
  }
  return doc;
}
