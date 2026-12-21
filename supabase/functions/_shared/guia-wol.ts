// Lectura de la "Guía de actividades para la reunión Vida y Ministerio Cristianos" de wol.jw.org.
// WOL publica la guía por bimestres (enero y febrero, marzo y abril...). Cada página de guía
// lista todas sus semanas con el enlace directo al programa de cada una.
//   índice:  .../biblioteca/guía-de-actividades
//   año:     .../biblioteca/guía-de-actividades/guía-de-actividades-2027
//   guía:    .../biblioteca/guía-de-actividades/guía-de-actividades-2027/enero
export const WOL_HEADERS = {
  "User-Agent": "Mozilla/5.0 (compatible; SuiteProBot/1.0; +https://suitepro.org)",
  "Accept-Language": "es",
};

const ORIGEN = "https://wol.jw.org";
const INDICE_GUIAS = `${ORIGEN}/es/wol/library/r4/lp-s/biblioteca/gu%C3%ADa-de-actividades`;

const MESES: Record<string, number> = {
  enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6,
  julio: 7, agosto: 8, septiembre: 9, octubre: 10, noviembre: 11, diciembre: 12,
};

export interface SemanaGuia {
  url: string;
  fecha_semana: string; // lunes de la semana, YYYY-MM-DD
  titulo: string;
}

export interface Guia {
  url: string;
  semanas: SemanaGuia[];
}

function iso(d: Date): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

function lunesDe(d: Date): Date {
  const dia = d.getUTCDay();
  const r = new Date(d);
  r.setUTCDate(r.getUTCDate() + (dia === 0 ? -6 : 1) - dia);
  return r;
}

function mes(s: string): number | null {
  return MESES[s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()] ?? null;
}

function limpiar(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&mdash;/g, "—").replace(/\s+/g, " ").trim();
}

/** "4-10 de enero", "26 de abril a 2 de mayo", "28 de diciembre de 2026 a 3 de enero de 2027" → lunes (ISO) o null. */
export function inicioDeSemana(titulo: string, anioGuia: number): string | null {
  const t = titulo.toLowerCase().replace(/\s+/g, " ").trim();
  const m = t.match(/^(\d{1,2})(?:\s+de\s+([a-záéíóú]+)(?:\s+de\s+(\d{4}))?)?\s*(?:-|–|—|a|al)\s*\d{1,2}\s+de\s+([a-záéíóú]+)/);
  if (!m) return null;
  const dia = parseInt(m[1], 10);
  const mesInicio = mes(m[2] ?? m[4]);
  if (!mesInicio) return null;
  const anio = m[3] ? parseInt(m[3], 10) : anioGuia;
  return iso(lunesDe(new Date(Date.UTC(anio, mesInicio - 1, dia))));
}

/** ¿La URL es una página de guía (o de todo un año de guías)? Devuelve el año si lo es. */
export function esUrlGuia(url: string): boolean {
  let u = url;
  try { u = decodeURIComponent(url); } catch { /* se usa tal cual */ }
  return /\/wol\/library\/[^/]+\/[^/]+\/biblioteca\/gu[ií]a-de-actividades\/gu[ií]a-de-actividades-\d{4}(?:\/[a-záéíóú]+)?\/?(?:[?#].*)?$/i.test(u);
}

async function bajar(url: string): Promise<string | null> {
  const resp = await fetch(url, { headers: WOL_HEADERS });
  return resp.ok ? await resp.text() : null;
}

function absoluta(href: string): string {
  return href.startsWith("http") ? href : `${ORIGEN}${href}`;
}

/** Semanas de una página de guía (ignora la introducción de la guía y cualquier otro enlace). */
export async function semanasDeGuia(urlGuia: string): Promise<SemanaGuia[]> {
  let dec = urlGuia;
  try { dec = decodeURIComponent(urlGuia); } catch { /* igual */ }
  const anioGuia = parseInt(dec.match(/gu[ií]a-de-actividades-(\d{4})/i)?.[1] ?? "0", 10);
  const html = await bajar(urlGuia);
  if (!html || !anioGuia) return [];
  const semanas: SemanaGuia[] = [];
  const vistas = new Set<string>();
  for (const [, href, interior] of html.matchAll(/<a[^>]+href="(\/es\/wol\/d\/r4\/lp-s\/\d+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
    const titulo = limpiar(interior);
    const fecha = inicioDeSemana(titulo, anioGuia);
    if (!fecha || vistas.has(href)) continue;
    vistas.add(href);
    semanas.push({ url: absoluta(href), fecha_semana: fecha, titulo });
  }
  return semanas.sort((a, b) => a.fecha_semana.localeCompare(b.fecha_semana));
}

/** URLs de las guías publicadas de los años desde `desdeAnio`, leyendo el índice de WOL. */
export async function urlsDeGuias(desdeAnio: number): Promise<string[]> {
  const indice = await bajar(INDICE_GUIAS);
  if (!indice) return [];
  const anios = new Map<number, string>();
  for (const [, href] of indice.matchAll(/href="([^"]*gu[ií%][^"]*gu[ií%][^"]*-(\d{4}))"/gi)) {
    const anio = parseInt(href.slice(-4), 10);
    if (anio >= desdeAnio) anios.set(anio, absoluta(href));
  }
  const paginas = await Promise.all([...anios.values()].map((u) => bajar(u)));
  const guias = new Set<string>();
  for (const html of paginas) {
    if (!html) continue;
    for (const [, href] of html.matchAll(/href="([^"]*gu[ií]a-de-actividades-\d{4}\/[^"/?#]+)"/gi)) guias.add(absoluta(href));
  }
  return [...guias];
}

/** Guías con sus semanas, ordenadas por fecha. Una página de año se expande a todas sus guías. */
export async function leerGuias(urls: string[]): Promise<Guia[]> {
  const guias = await Promise.all(urls.map(async (url) => ({ url, semanas: await semanasDeGuia(url) })));
  return guias.filter((g) => g.semanas.length > 0).sort((a, b) => a.semanas[0].fecha_semana.localeCompare(b.semanas[0].fecha_semana));
}

/** Para la importación manual: una URL de año se convierte en las URLs de sus guías; una de guía queda igual. */
export async function expandirUrlGuia(url: string): Promise<string[]> {
  let dec = url;
  try { dec = decodeURIComponent(url); } catch { /* igual */ }
  const anio = dec.match(/gu[ií]a-de-actividades-(\d{4})\/?(?:[?#].*)?$/i)?.[1];
  if (!anio) return [url];
  const todas = await urlsDeGuias(parseInt(anio, 10));
  return todas.filter((g) => decodeURIComponent(g).includes(`gu\u00eda-de-actividades-${anio}/`));
}
