// Edge function: importar-vym-wol
// Descarga y parsea programas semanales oficiales de wol.jw.org
// y los guarda en plantillas_vida_ministerio_oficial.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { esUrlGuia, expandirUrlGuia, leerGuias, WOL_HEADERS } from "../_shared/guia-wol.ts";
import { DOMParser, Element } from "https://deno.land/x/deno_dom@v0.1.45/deno-dom-wasm.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const MESES: Record<string, number> = {
  enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6,
  julio: 7, agosto: 8, septiembre: 9, octubre: 10, noviembre: 11, diciembre: 12,
};

function toIsoDate(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function mondayOf(date: Date): Date {
  const day = date.getUTCDay(); // 0=dom
  const diff = (day === 0 ? -6 : 1) - day;
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + diff);
  return d;
}

function normMes(s: string): number | null {
  const k = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return MESES[k] ?? null;
}

// Intenta extraer un año desde múltiples fuentes auxiliares (URL, breadcrumb, title)
function inferYear(html: string, url: string): number | null {
  // mwbYY → 20YY
  const mwb = (html.match(/mwb(\d{2})\b/i) || url.match(/mwb(\d{2})\b/i));
  if (mwb) return 2000 + parseInt(mwb[1], 10);
  // /lp-s/2026... primeros 4 dígitos de un código largo
  const lp = url.match(/\/lp-s\/(\d{4})\d+/);
  if (lp) {
    const y = parseInt(lp[1], 10);
    if (y >= 2020 && y <= 2099) return y;
  }
  // <title> con "de 2026"
  const t = html.match(/de\s+(20\d{2})/);
  if (t) return parseInt(t[1], 10);
  return null;
}

// Parsea encabezado tipo "1-7 de junio de 2026", "29 de junio a 5 de julio" o
// "28 de diciembre de 2026 a 3 de enero de 2027" (semana que cruza de año).
function parseFechaSemana(headerText: string, fallbackYear: number | null): string | null {
  const t = headerText.toLowerCase().replace(/\s+/g, " ").trim();
  // patrón 1: "29 de junio [de 2026] a 5 de julio [de 2026]" — el año de la
  // fecha de INICIO (si viene explícito) siempre prevalece sobre el de cierre,
  // porque en semanas que cruzan de año (ej. dic 2026 → ene 2027) el año que
  // corresponde a la SEMANA es el de la fecha de inicio, no el de cierre.
  let m = t.match(/(\d{1,2})\s+de\s+([a-záéíóú]+)(?:\s+de\s+(\d{4}))?\s*(?:a|-|–|—|al)\s*(\d{1,2})\s+de\s+([a-záéíóú]+)(?:\s+de\s+(\d{4}))?/);
  if (m) {
    const day1 = parseInt(m[1], 10);
    const mes1 = normMes(m[2]);
    const year = m[3] ? parseInt(m[3], 10) : m[6] ? parseInt(m[6], 10) : fallbackYear;
    if (mes1 && year) {
      const d = new Date(Date.UTC(year, mes1 - 1, day1));
      return toIsoDate(mondayOf(d));
    }
  }
  // patrón 2: "1-7 de junio [de 2026]" o "1 a 7 de junio" (un solo mes).
  // El "(?<!\d)" evita que se confunda con los últimos dígitos de un año
  // (ej. el "26" final de "de 2026 a 3 de enero") cuando el patrón 1 no aplicó.
  m = t.match(/(?<!\d)(\d{1,2})\s*(?:-|–|—|a|al)\s*\d{1,2}\s+de\s+([a-záéíóú]+)(?:\s+de\s+(\d{4}))?/);
  if (m) {
    const day1 = parseInt(m[1], 10);
    const mes = normMes(m[2]);
    const year = m[3] ? parseInt(m[3], 10) : fallbackYear;
    if (mes && year) {
      const d = new Date(Date.UTC(year, mes - 1, day1));
      return toIsoDate(mondayOf(d));
    }
  }
  return null;
}

function textOf(el: Element | null): string {
  return (el?.textContent ?? "").replace(/\s+/g, " ").trim();
}

// Extrae el primer número entero de un string (para minutos / cántico)
function extractInt(s: string): number | null {
  const m = s.match(/\d+/);
  return m ? parseInt(m[0], 10) : null;
}

// Extrae duración (mins.) de cualquier texto: "(10 mins.)" → 10
function extractMins(s: string): number | null {
  const m = s.match(/\((\d+)\s*mins?\.?\)/i);
  return m ? parseInt(m[1], 10) : null;
}

// Limpia título quitando numeración inicial y "(X mins.)" final
function cleanTitulo(s: string): string {
  return s
    .replace(/^\s*\d+\.\s*/, "")
    .replace(/\s*\(\s*\d+\s*mins?\.?\s*\)\s*$/i, "")
    .trim();
}

// Mapa de abreviaturas → nombre completo del libro bíblico (español)
const LIBROS_BIBLIA: Record<string, string> = {
  "gé": "Génesis", "gen": "Génesis", "génesis": "Génesis", "genesis": "Génesis",
  "éx": "Éxodo", "ex": "Éxodo", "éxodo": "Éxodo", "exodo": "Éxodo",
  "lv": "Levítico", "lev": "Levítico", "levítico": "Levítico", "levitico": "Levítico",
  "nú": "Números", "num": "Números", "núm": "Números", "números": "Números", "numeros": "Números",
  "dt": "Deuteronomio", "deu": "Deuteronomio", "deut": "Deuteronomio", "deuteronomio": "Deuteronomio",
  "jos": "Josué", "josué": "Josué", "josue": "Josué",
  "jue": "Jueces", "jueces": "Jueces",
  "rut": "Rut",
  "1sa": "1 Samuel", "1 sa": "1 Samuel", "1 sam": "1 Samuel", "1 samuel": "1 Samuel",
  "2sa": "2 Samuel", "2 sa": "2 Samuel", "2 sam": "2 Samuel", "2 samuel": "2 Samuel",
  "1re": "1 Reyes", "1 re": "1 Reyes", "1 rey": "1 Reyes", "1 reyes": "1 Reyes",
  "2re": "2 Reyes", "2 re": "2 Reyes", "2 rey": "2 Reyes", "2 reyes": "2 Reyes",
  "1cr": "1 Crónicas", "1 cr": "1 Crónicas", "1 cró": "1 Crónicas", "1 crónicas": "1 Crónicas", "1 cronicas": "1 Crónicas",
  "2cr": "2 Crónicas", "2 cr": "2 Crónicas", "2 cró": "2 Crónicas", "2 crónicas": "2 Crónicas", "2 cronicas": "2 Crónicas",
  "esd": "Esdras", "esdras": "Esdras",
  "ne": "Nehemías", "neh": "Nehemías", "nehemías": "Nehemías", "nehemias": "Nehemías",
  "est": "Ester", "ester": "Ester",
  "job": "Job",
  "sl": "Salmos", "sal": "Salmos", "salmo": "Salmos", "salmos": "Salmos",
  "pr": "Proverbios", "pro": "Proverbios", "prov": "Proverbios", "proverbios": "Proverbios",
  "ec": "Eclesiastés", "ecl": "Eclesiastés", "eclesiastés": "Eclesiastés", "eclesiastes": "Eclesiastés",
  "cnt": "Cantar de los Cantares", "cant": "Cantar de los Cantares", "cantar": "Cantar de los Cantares",
  "is": "Isaías", "isa": "Isaías", "isaías": "Isaías", "isaias": "Isaías",
  "jer": "Jeremías", "jeremías": "Jeremías", "jeremias": "Jeremías",
  "lam": "Lamentaciones", "lamentaciones": "Lamentaciones",
  "eze": "Ezequiel", "ez": "Ezequiel", "ezeq": "Ezequiel", "ezequiel": "Ezequiel",
  "da": "Daniel", "dan": "Daniel", "daniel": "Daniel",
  "os": "Oseas", "ose": "Oseas", "oseas": "Oseas",
  "jl": "Joel", "joel": "Joel",
  "am": "Amós", "amós": "Amós", "amos": "Amós",
  "abd": "Abdías", "abdías": "Abdías", "abdias": "Abdías",
  "jon": "Jonás", "jonás": "Jonás", "jonas": "Jonás",
  "miq": "Miqueas", "miqueas": "Miqueas",
  "nah": "Nahúm", "nahúm": "Nahúm", "nahum": "Nahúm",
  "hab": "Habacuc", "habacuc": "Habacuc",
  "sof": "Sofonías", "sofonías": "Sofonías", "sofonias": "Sofonías",
  "ag": "Ageo", "ageo": "Ageo",
  "zac": "Zacarías", "zacarías": "Zacarías", "zacarias": "Zacarías",
  "mal": "Malaquías", "malaquías": "Malaquías", "malaquias": "Malaquías",
  "mt": "Mateo", "mat": "Mateo", "mateo": "Mateo",
  "mr": "Marcos", "mar": "Marcos", "marcos": "Marcos",
  "lu": "Lucas", "luc": "Lucas", "lucas": "Lucas",
  "jn": "Juan", "juan": "Juan",
  "hch": "Hechos", "hech": "Hechos", "hechos": "Hechos",
  "ro": "Romanos", "rom": "Romanos", "romanos": "Romanos",
  "1co": "1 Corintios", "1 co": "1 Corintios", "1 cor": "1 Corintios", "1 corintios": "1 Corintios",
  "2co": "2 Corintios", "2 co": "2 Corintios", "2 cor": "2 Corintios", "2 corintios": "2 Corintios",
  "gál": "Gálatas", "gal": "Gálatas", "gálatas": "Gálatas", "galatas": "Gálatas",
  "ef": "Efesios", "efe": "Efesios", "efesios": "Efesios",
  "flp": "Filipenses", "fil": "Filipenses", "filipenses": "Filipenses",
  "col": "Colosenses", "colosenses": "Colosenses",
  "1te": "1 Tesalonicenses", "1 te": "1 Tesalonicenses", "1 tes": "1 Tesalonicenses", "1 tesalonicenses": "1 Tesalonicenses",
  "2te": "2 Tesalonicenses", "2 te": "2 Tesalonicenses", "2 tes": "2 Tesalonicenses", "2 tesalonicenses": "2 Tesalonicenses",
  "1ti": "1 Timoteo", "1 ti": "1 Timoteo", "1 tim": "1 Timoteo", "1 timoteo": "1 Timoteo",
  "2ti": "2 Timoteo", "2 ti": "2 Timoteo", "2 tim": "2 Timoteo", "2 timoteo": "2 Timoteo",
  "tit": "Tito", "tito": "Tito",
  "flm": "Filemón", "filem": "Filemón", "filemón": "Filemón", "filemon": "Filemón",
  "heb": "Hebreos", "hebreos": "Hebreos",
  "snt": "Santiago", "stg": "Santiago", "sant": "Santiago", "santiago": "Santiago",
  "1pe": "1 Pedro", "1 pe": "1 Pedro", "1 ped": "1 Pedro", "1 pedro": "1 Pedro",
  "2pe": "2 Pedro", "2 pe": "2 Pedro", "2 ped": "2 Pedro", "2 pedro": "2 Pedro",
  "1jn": "1 Juan", "1 jn": "1 Juan", "1 juan": "1 Juan",
  "2jn": "2 Juan", "2 jn": "2 Juan", "2 juan": "2 Juan",
  "3jn": "3 Juan", "3 jn": "3 Juan", "3 juan": "3 Juan",
  "jud": "Judas", "judas": "Judas",
  "ap": "Apocalipsis", "apo": "Apocalipsis", "apoc": "Apocalipsis", "apocalipsis": "Apocalipsis",
};

function expandirLibroBiblico(cita: string): string {
  // Captura: opcional dígito inicial (1/2/3), nombre/abreviatura del libro, resto (cap:vers)
  const m = cita.trim().match(/^(\d\s*)?([A-Za-zÁÉÍÓÚáéíóúñÑ]+)\.?\s*(.*)$/);
  if (!m) return cita;
  const prefijo = (m[1] ?? "").replace(/\s+/g, "").trim();
  const abrev = m[2].toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const resto = m[3].trim();
  const claves = prefijo ? [`${prefijo} ${abrev}`, `${prefijo}${abrev}`] : [abrev];
  for (const k of claves) {
    if (LIBROS_BIBLIA[k]) return `${LIBROS_BIBLIA[k]} ${resto}`.trim();
  }
  return cita;
}

// Extrae la referencia de fuente entre paréntesis (ej. "(lmd lección 4 punto 3)",
// "(th lección 2)") de un texto, devolviendo el contenido sin paréntesis y el resto
// del texto sin esa referencia. Best-effort: se basa en la palabra "lección"/"leccion".
function extraerLeccion(texto: string): { resto: string; leccion: string | null } {
  const matches = [...texto.matchAll(/\(([^()]*lecci[oó]n[^()]*)\)/gi)];
  if (matches.length === 0) return { resto: texto, leccion: null };
  const ultimo = matches[matches.length - 1];
  const idx = ultimo.index ?? 0;
  const resto = (texto.slice(0, idx) + texto.slice(idx + ultimo[0].length))
    .replace(/\s+/g, " ")
    .replace(/\s+\.$/, ".") // el punto final quedaba separado tras quitar la referencia
    .trim();
  return { resto, leccion: ultimo[1].trim() };
}

// Quita el marcador "(N mins.)" inicial de un fragmento de texto adicional (sibling).
function sinMarcadorMinutos(texto: string): string {
  return texto.replace(/^\s*\(\s*\d+\s*mins?\.?\s*\)\s*/i, "").trim();
}

// Detalle + lección de un punto tipo Maestros/Vida Cristiana: el texto que sigue al
// título y a "(N mins.)", con la referencia de lección (si existe) separada aparte.
function extraerDetalleYLeccion(extra: string): { detalle: string | null; leccion: string | null } {
  const sinMins = sinMarcadorMinutos(extra);
  const { resto, leccion } = extraerLeccion(sinMins);
  return { detalle: resto || null, leccion };
}

// Tesoros: solo en la semana que cambia de libro bíblico aparece una instrucción
// adicional entre corchetes (ej. "[Ponga el VIDEO Información sobre Jeremías]."),
// nunca marcada con la palabra "instrucción"/"detalle". Las demás semanas no traen nada.
function extraerCorcheteTesoros(extra: string): string | null {
  const m = extra.match(/\[[^\]]+\]\.?/);
  return m ? m[0].trim() : null;
}

// Perlas escondidas: los minutos vienen en un <p> aparte del texto de la cita/
// comentario (que suele estar dentro de una lista <ul><li>). Se recorren todos
// los <p> descendientes en orden y se toma el primero cuyo texto, al quitarle
// el marcador "(N mins.)", no quede vacío.
function primerContenidoTrasMinutos(siblings: Element[]): string {
  const parrafos: Element[] = [];
  for (const s of siblings) {
    if (s.tagName === "P") parrafos.push(s);
    else parrafos.push(...Array.from(s.querySelectorAll("p")));
  }
  for (const p of parrafos) {
    const sinMins = sinMarcadorMinutos(textOf(p));
    if (sinMins) return sinMins;
  }
  return "";
}

interface PlantillaParseada {
  fecha_semana: string | null;
  lectura_semana: string | null;
  cantico_inicial: number | null;
  cantico_intermedio: number | null;
  cantico_final: number | null;
  tesoros: { titulo: string; duracion: number | null; detalle: string | null };
  perlas: { titulo: string; duracion: number | null; cita: string | null };
  lectura_biblica: { cita: string; duracion: number | null; leccion: string | null };
  maestros: Array<{ titulo: string; tipo: "demostracion" | "discurso" | "analisis_con_auditorio"; duracion: number | null; leccion: string | null; detalle: string | null }>;
  vida_cristiana: Array<{ titulo: string; duracion: number | null; detalle: string | null }>;
  estudio_biblico: { duracion: number | null; tema: string | null };
  avisos: string[];
}

function parseHtml(html: string, url: string): PlantillaParseada {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const avisos: string[] = [];
  const out: PlantillaParseada = {
    fecha_semana: null,
    lectura_semana: null,
    cantico_inicial: null,
    cantico_intermedio: null,
    cantico_final: null,
    tesoros: { titulo: "", duracion: null, detalle: null },
    perlas: { titulo: "", duracion: null, cita: null },
    lectura_biblica: { cita: "", duracion: null, leccion: null },
    maestros: [],
    vida_cristiana: [],
    estudio_biblico: { duracion: null, tema: null },
    avisos,
  };
  if (!doc) {
    avisos.push("No se pudo parsear el HTML");
    return out;
  }

  // Fecha semana: SIEMPRE intentar parsearla desde el HTML (h1 + año inferido).
  // La fecha manual del usuario solo se usa como fallback en procesarUrl.
  const h1 = doc.querySelector("h1") as Element | null;
  const headerText = textOf(h1);
  const year = inferYear(html, url);
  out.fecha_semana = parseFechaSemana(headerText, year);



  // Lectura de la semana: suele estar en el sub-encabezado o "bandera" con cita bíblica
  const banderaSel = ["#p2", ".du-color--gold", "header p", ".lectura-semanal"];
  for (const sel of banderaSel) {
    const el = doc.querySelector(sel) as Element | null;
    const t = textOf(el);
    if (t && /[A-ZÁÉÍÓÚ]/.test(t) && t.length < 120 && /\d/.test(t)) {
      out.lectura_semana = t.replace(/(\d)\s*[-–—]\s*(\d)/g, "$1, $2");
      break;
    }
  }

  // Cánticos: enlaces con texto "Canción N" o "Cántico N"
  const cancionRegex = /(?:canción|cantico|cántico)\s*(\d{1,3})/i;
  const allText = doc.querySelectorAll("a, p, strong");
  const cancionesEncontradas: number[] = [];
  for (let i = 0; i < allText.length; i++) {
    const t = textOf(allText[i] as Element);
    const m = t.match(cancionRegex);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > 0 && n < 1000 && !cancionesEncontradas.includes(n)) {
        cancionesEncontradas.push(n);
      }
    }
    if (cancionesEncontradas.length >= 3) break;
  }
  if (cancionesEncontradas[0]) out.cantico_inicial = cancionesEncontradas[0];
  if (cancionesEncontradas[1]) out.cantico_intermedio = cancionesEncontradas[1];
  if (cancionesEncontradas[2]) out.cantico_final = cancionesEncontradas[2];

  // Recorrer h2 (secciones) y h3 (puntos numerados) en orden del documento
  // para asignar correctamente cada punto a su sección.
  type Seccion = "tesoros" | "maestros" | "vida_cristiana" | "desconocida";
  const detectarSeccion = (t: string): Seccion | null => {
    const s = t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (s.includes("tesoros de la biblia")) return "tesoros";
    if (s.includes("seamos mejores maestros")) return "maestros";
    if (s.includes("nuestra vida cristiana")) return "vida_cristiana";
    return null;
  };
  const headings = doc.querySelectorAll("h2, h3");
  const items: Array<{ num: number | null; titulo: string; duracion: number | null; raw: string; extra: string; primerParrafo: string; primerContenido: string; seccion: Seccion }> = [];
  let seccionActual: Seccion = "desconocida";
  for (let i = 0; i < headings.length; i++) {
    const h = headings[i] as Element;
    const headText = textOf(h);
    if (!headText) continue;
    if (h.tagName === "H2") {
      const s = detectarSeccion(headText);
      if (s) seccionActual = s;
      continue;
    }
    // h3: acumular hermanos hasta el próximo h2/h3. Los encabezados de sección
    // (h2) suelen venir envueltos en un <div> decorativo (icono/borde), así que
    // también se detiene si un hermano CONTIENE un h2/h3 en vez de serlo él mismo.
    const siblings: Element[] = [];
    let sib = h.nextElementSibling as Element | null;
    while (sib && sib.tagName !== "H3" && sib.tagName !== "H2") {
      if (sib.querySelector("h2, h3")) break;
      siblings.push(sib);
      sib = sib.nextElementSibling as Element | null;
    }
    const extra = siblings.map((s) => textOf(s)).join(" ").replace(/\s+/g, " ").trim();
    // Detalle/Lección solo deben salir del primer párrafo con "(N mins.)" —
    // el resto del contenedor puede traer preguntas/casillas interactivas
    // (ej. Vida Cristiana) que no son parte del detalle.
    let primerParrafo = "";
    for (const s of siblings) {
      const candidatos = s.tagName === "P" ? [s] : Array.from(s.querySelectorAll("p"));
      const p = candidatos.find((c) => /\(\s*\d+\s*mins?\.?\s*\)/i.test(textOf(c as Element)));
      if (p) { primerParrafo = textOf(p as Element); break; }
    }
    const primerContenido = primerContenidoTrasMinutos(siblings);
    const raw = (headText + " " + extra).replace(/\s+/g, " ").trim();
    const numMatch = headText.match(/^\s*(\d+)\./);
    const num = numMatch ? parseInt(numMatch[1], 10) : null;
    const dur = extractMins(raw);
    const titulo = cleanTitulo(headText);
    items.push({ num, titulo, duracion: dur, raw, extra, primerParrafo, primerContenido, seccion: seccionActual });
  }

  // Tesoros = punto 1; Perlas = punto 2; Lectura = punto 3
  const punto1 = items.find((x) => x.num === 1);
  const punto2 = items.find((x) => x.num === 2);
  const punto3 = items.find((x) => x.num === 3);
  if (punto1) {
    // Solo la semana que cambia de libro bíblico trae una instrucción entre corchetes.
    out.tesoros = { titulo: punto1.titulo, duracion: punto1.duracion, detalle: extraerCorcheteTesoros(punto1.extra) };
  }
  if (punto2) out.perlas = { titulo: punto2.titulo, duracion: punto2.duracion, cita: punto2.primerContenido || null };
  if (punto3) {
    // Buscar cita bíblica con patrón: [1/2/3] Libro cap:vers[-vers]
    let cita = "";
    const ref = punto3.raw.match(/((?:[123]\s*)?[A-Za-zÁÉÍÓÚáéíóúñÑ]+\.?)\s+(\d{1,3}:\d{1,3}(?:[-–]\d{1,3})?)/);
    if (ref) {
      cita = `${ref[1].replace(/\.$/, "")} ${ref[2]}`;
    } else {
      const matches = [...punto3.raw.matchAll(/\(([^)]+)\)/g)];
      for (const m of matches) {
        const t = m[1].trim();
        if (/mins?\.?/i.test(t)) continue;
        if (/\d/.test(t)) { cita = t.split(",")[0].trim(); break; }
      }
      if (!cita) cita = punto3.titulo.replace(/^lectura de la biblia\s*/i, "").trim();
    }
    cita = expandirLibroBiblico(cita);
    const { leccion } = extraerLeccion(sinMarcadorMinutos(punto3.primerParrafo));
    out.lectura_biblica = { cita, duracion: punto3.duracion, leccion };
  }

  // Maestros = puntos numerados cuya sección es "maestros"
  const maestros = items.filter((x) => x.num !== null && x.seccion === "maestros");
  const normalizarTexto = (s: string) =>
    s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[¿?¡!.]/g, "").toLowerCase().trim();
  for (const m of maestros) {
    const titLower = m.titulo.toLowerCase().trim();
    // Texto justo después de "(N mins.)" — formatos típicos: "Discurso.", "De casa en casa.", "Predicación informal.", etc.
    const afterMins = m.raw.match(/\(\s*\d+\s*mins?\.?\s*\)\s*([A-Za-zÁÉÍÓÚÑáéíóúñ]+)/);
    const primeraPalabra = (afterMins?.[1] ?? "").toLowerCase();
    const esDiscurso = titLower === "discurso" || titLower.startsWith("discurso ") || primeraPalabra === "discurso";
    const { detalle, leccion } = extraerDetalleYLeccion(m.primerParrafo);
    // "¿Qué diría?" / "¿Qué dirías?" con "Análisis con el auditorio" (o "Participación con
    // el auditorio") en el detalle: es una sola persona (como un discurso), pero solo
    // puede ser Anciano o SM — no cualquier varón inscrito en Seamos Mejores Maestros.
    const detalleNorm = normalizarTexto(detalle ?? "");
    const esAnalisisConAuditorio =
      /^que diri(a|as)$/.test(normalizarTexto(m.titulo)) &&
      (detalleNorm.startsWith("analisis con el auditorio") || detalleNorm.startsWith("participacion con el auditorio"));
    const tipo: "demostracion" | "discurso" | "analisis_con_auditorio" = esAnalisisConAuditorio
      ? "analisis_con_auditorio"
      : esDiscurso
        ? "discurso"
        : "demostracion";
    out.maestros.push({ titulo: m.titulo, tipo, duracion: m.duracion, leccion, detalle });
  }

  // Estudio bíblico = último punto numerado (siempre es el último de "vida_cristiana")
  const sortedNum = items.filter((x) => x.num !== null).sort((a, b) => (a.num! - b.num!));
  const ultimoPunto = sortedNum[sortedNum.length - 1];

  if (ultimoPunto && /estudio b[íi]blico/i.test(ultimoPunto.titulo)) {
    out.estudio_biblico = {
      duracion: ultimoPunto.duracion ?? 30,
      tema: sinMarcadorMinutos(ultimoPunto.primerParrafo) || null,
    };
    // Vida cristiana = puntos de la sección "vida_cristiana" excluyendo el estudio bíblico
    const vc = items.filter((x) => x.num !== null && x.seccion === "vida_cristiana" && x.num !== ultimoPunto.num);
    for (const p of vc) {
      const { detalle } = extraerDetalleYLeccion(p.primerParrafo);
      out.vida_cristiana.push({ titulo: p.titulo, duracion: p.duracion, detalle });
    }
  } else {
    out.estudio_biblico = { duracion: 30, tema: null };
    if (ultimoPunto) avisos.push("No se detectó claramente el Estudio bíblico de la congregación (se usó 30 min por defecto)");
    const vc = items.filter((x) => x.num !== null && x.seccion === "vida_cristiana");
    for (const p of vc) {
      const { detalle } = extraerDetalleYLeccion(p.primerParrafo);
      out.vida_cristiana.push({ titulo: p.titulo, duracion: p.duracion, detalle });
    }
  }


  // Validaciones blandas
  if (!out.fecha_semana) avisos.push("No se pudo detectar la fecha de la semana");
  if (out.cantico_inicial === null) avisos.push("No se detectó el cántico inicial");
  if (!out.tesoros.titulo) avisos.push("No se detectó el punto 1 (Tesoros)");

  return out;
}

interface Resultado {
  url: string;
  fecha_semana: string | null;
  estado: "creada" | "actualizada" | "sin_cambios" | "parcial" | "error" | "conflicto_fecha";
  mensaje: string;
  fecha_manual?: string | null;
  fecha_jw?: string | null;
}

// Campos de contenido que nos interesa diffear cuando una plantilla ya existente se sobrescribe.
const CAMPOS_DIFF = [
  "lectura_semana",
  "cantico_inicial",
  "cantico_intermedio",
  "cantico_final",
  "tesoros",
  "perlas",
  "lectura_biblica",
  "maestros",
  "vida_cristiana",
  "estudio_biblico",
] as const;

const CAMPO_LABEL: Record<string, string> = {
  lectura_semana: "Lectura semanal",
  cantico_inicial: "Cántico inicial",
  cantico_intermedio: "Cántico intermedio",
  cantico_final: "Cántico final",
  tesoros: "Tesoros de la Biblia",
  perlas: "Perlas escondidas",
  lectura_biblica: "Lectura bíblica",
  maestros: "Seamos mejores maestros",
  vida_cristiana: "Nuestra vida cristiana",
  estudio_biblico: "Estudio bíblico de la congregación",
};

const SUBCAMPO_LABEL: Record<string, string> = {
  titulo: "Título",
  duracion: "Duración",
  detalle: "Detalle",
  cita: "Cita",
  leccion: "Lección",
  tipo: "Tipo",
  tema: "Tema",
};

// Compara dos valores en profundidad, ignorando el orden de las llaves de los
// objetos (jsonb en Postgres NO preserva el orden de inserción al guardarse,
// así que comparar JSON.stringify(a) === JSON.stringify(b) da falsos positivos).
function valoresIguales(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  const an = a ?? null;
  const bn = b ?? null;
  if (an === bn) return true;
  if (Array.isArray(an) || Array.isArray(bn)) {
    const arrA = Array.isArray(an) ? an : [];
    const arrB = Array.isArray(bn) ? bn : [];
    if (arrA.length !== arrB.length) return false;
    return arrA.every((v, i) => valoresIguales(v, arrB[i]));
  }
  if (typeof an === "object" && an !== null && typeof bn === "object" && bn !== null) {
    const keys = new Set([...Object.keys(an as object), ...Object.keys(bn as object)]);
    for (const k of keys) {
      if (!valoresIguales((an as any)[k], (bn as any)[k])) return false;
    }
    return true;
  }
  return an === bn;
}

// Recorre en profundidad y devuelve solo las diferencias puntuales (hoja),
// con una ruta legible (ej. "Seamos mejores maestros → Parte 2 → Duración").
function diffValor(
  path: string[],
  a: unknown,
  b: unknown,
  out: Array<{ campo: string; anterior: unknown; nuevo: unknown }>,
): void {
  if (valoresIguales(a, b)) return;
  const an = a ?? null;
  const bn = b ?? null;
  if (Array.isArray(an) || Array.isArray(bn)) {
    const arrA = Array.isArray(an) ? an : [];
    const arrB = Array.isArray(bn) ? bn : [];
    const len = Math.max(arrA.length, arrB.length);
    for (let i = 0; i < len; i++) {
      diffValor([...path, `Parte ${i + 1}`], arrA[i], arrB[i], out);
    }
    return;
  }
  if (typeof an === "object" && an !== null && typeof bn === "object" && bn !== null) {
    const keys = new Set([...Object.keys(an as object), ...Object.keys(bn as object)]);
    for (const k of keys) {
      diffValor([...path, SUBCAMPO_LABEL[k] ?? k], (an as any)[k], (bn as any)[k], out);
    }
    return;
  }
  out.push({ campo: path.join(" → "), anterior: an, nuevo: bn });
}

function calcularDiff(anterior: Record<string, unknown>, nuevo: Record<string, unknown>): Array<{ campo: string; anterior: unknown; nuevo: unknown }> {
  const cambios: Array<{ campo: string; anterior: unknown; nuevo: unknown }> = [];
  for (const campo of CAMPOS_DIFF) {
    diffValor([CAMPO_LABEL[campo] ?? campo], anterior[campo] ?? null, nuevo[campo] ?? null, cambios);
  }
  return cambios;
}

// Si la URL es la página-índice de una semana (.../wol/meetings/r4/lp-s/2027/07), devuelve la
// URL del documento de Vida y Ministerio que enlaza; cualquier otra URL se devuelve igual.
async function resolverIndiceSemana(url: string): Promise<string> {
  if (!/\/wol\/meetings\/[^/]+\/[^/]+\/\d{4}\/\d{1,2}\/?(?:[?#].*)?$/i.test(url)) return url;
  const resp = await fetch(url, { headers: WOL_HEADERS });
  if (!resp.ok) return url;
  const html = await resp.text();
  const bloque = html.match(/<li[^>]*class="[^"]*\bpub-mwb\b[^"]*"[\s\S]*?<\/li>/i);
  const m = (bloque ? bloque[0] : html).match(/href="(\/es\/wol\/d\/r4\/lp-s\/\d+)"/);
  return m ? `https://wol.jw.org${m[1]}` : url;
}

async function procesarUrl(
  item: { url: string; fecha_semana?: string | null; forzar_fecha_url?: boolean },
  importadoPor: string | null,
  serviceClient: ReturnType<typeof createClient>,
  ejecucionId?: string | null,
): Promise<Resultado> {
  const fechaManual = item.fecha_semana || null;
  const forzarFechaUrl = !!item.forzar_fecha_url;

  // Deja registro en el log (siempre que la llamada venga de una ejecución del
  // sync) aunque el resultado sea un error/conflicto, para que quede visible el
  // detalle en el panel de "Actualizaciones automáticas".
  const logSiEjecucion = async (fecha: string | null, estado: Resultado["estado"], mensaje: string) => {
    if (!ejecucionId) return;
    await serviceClient.from("log_actualizacion_plantillas_vym").insert({
      fecha_semana: fecha ?? fechaManual,
      url_origen: url,
      cambios: [],
      estado,
      mensaje,
      ejecucion_id: ejecucionId,
    });
  };

  let url = item.url;
  try {
    // Las páginas "meetings/.../AÑO/SEMANA" son solo un índice de la semana: el programa
    // está en el documento que enlazan. Se resuelve igual que el cron automático.
    url = await resolverIndiceSemana(url);
    const resp = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; SuiteProBot/1.0; +https://suitepro.org)",
        "Accept-Language": "es",
      },
    });
    if (!resp.ok) {
      await logSiEjecucion(null, "error", `HTTP ${resp.status}`);
      return { url, fecha_semana: null, estado: "error", mensaje: `HTTP ${resp.status}` };
    }
    const html = await resp.text();
    const parsed = parseHtml(html, url);
    const fechaJw = parsed.fecha_semana;

    // Detección de conflicto: el usuario dio fecha manual y JW.ORG reporta otra distinta.
    if (!forzarFechaUrl && fechaManual && fechaJw && fechaManual !== fechaJw) {
      const mensaje = `La fecha ingresada (${fechaManual}) no coincide con la del programa en JW.ORG (${fechaJw}).`;
      await logSiEjecucion(fechaManual, "conflicto_fecha", mensaje);
      return {
        url,
        fecha_semana: fechaJw,
        fecha_manual: fechaManual,
        fecha_jw: fechaJw,
        estado: "conflicto_fecha",
        mensaje,
      };
    }

    // Fecha final: siempre prevalece la de JW.ORG; fallback a manual si no se pudo detectar.
    const fechaFinal = fechaJw ?? fechaManual;
    if (!fechaFinal) {
      const mensaje = "No se detectó la fecha. Indica la fecha manualmente.";
      await logSiEjecucion(null, "error", mensaje);
      return { url, fecha_semana: null, estado: "error", mensaje };
    }
    parsed.fecha_semana = fechaFinal;


    const payload = {
      fecha_semana: parsed.fecha_semana,
      idioma: "es",
      url_origen: url,
      lectura_semana: parsed.lectura_semana,
      cantico_inicial: parsed.cantico_inicial,
      cantico_intermedio: parsed.cantico_intermedio,
      cantico_final: parsed.cantico_final,
      tesoros: parsed.tesoros,
      perlas: parsed.perlas,
      lectura_biblica: parsed.lectura_biblica,
      maestros: parsed.maestros,
      vida_cristiana: parsed.vida_cristiana,
      estudio_biblico: parsed.estudio_biblico,
      importado_por: importadoPor,
      updated_at: new Date().toISOString(),
    };
    // Saber si ya existía (traemos la fila completa para poder diffear el contenido)
    const { data: existente } = await serviceClient
      .from("plantillas_vida_ministerio_oficial")
      .select("*")
      .eq("fecha_semana", parsed.fecha_semana)
      .eq("idioma", "es")
      .maybeSingle();

    // Calculamos el diff ANTES de escribir: si la semana ya existía y no cambió
    // nada, nos ahorramos el upsert y la actualización de borradores más abajo
    // (evita escrituras innecesarias en corridas que solo verifican cambios).
    const cambios = existente
      ? calcularDiff(existente as Record<string, unknown>, payload as Record<string, unknown>)
      : [];
    const huboCambio = !existente || cambios.length > 0;

    if (huboCambio) {
      const { error } = await serviceClient
        .from("plantillas_vida_ministerio_oficial")
        .upsert(payload, { onConflict: "fecha_semana,idioma" });

      if (error) {
        await logSiEjecucion(parsed.fecha_semana, "error", error.message);
        return { url, fecha_semana: parsed.fecha_semana, estado: "error", mensaje: error.message };
      }
    }

    // Reemplazar también el contenido de los borradores existentes en las
    // congregaciones para esa semana (preservando asignaciones de participantes
    // cuando es posible), aplicando la misma lógica del botón "Cargar". Solo si
    // hubo un cambio real — si la plantilla oficial no cambió, los borradores
    // tampoco tienen nada nuevo que reflejar.
    try {
      if (huboCambio) {
      const { data: borradores } = await serviceClient
        .from("programa_vida_ministerio")
        .select("id, tesoros, lectura_biblica, maestros, vida_cristiana, estudio_biblico")
        .eq("fecha_semana", parsed.fecha_semana)
        .eq("estado", "borrador");

      if (Array.isArray(borradores) && borradores.length > 0) {
        for (const b of borradores) {
          const tesorosPrev = (b.tesoros ?? {}) as any;
          const lecturaPrev = (b.lectura_biblica ?? {}) as any;
          const estudioPrev = (b.estudio_biblico ?? {}) as any;
          const maestrosPrev = Array.isArray(b.maestros) ? (b.maestros as any[]) : [];
          const vidaPrev = Array.isArray(b.vida_cristiana) ? (b.vida_cristiana as any[]) : [];

          const updatePayload: Record<string, unknown> = {
            cantico_inicial: parsed.cantico_inicial ?? null,
            cantico_intermedio: parsed.cantico_intermedio ?? null,
            cantico_final: parsed.cantico_final ?? null,
            lectura_semana: parsed.lectura_semana
              ? parsed.lectura_semana.replace(/(\d)\s*[-–—]\s*(\d)/g, "$1, $2")
              : parsed.lectura_semana,
            tesoros: {
              ...tesorosPrev,
              titulo: parsed.tesoros?.titulo ?? tesorosPrev.titulo ?? "",
              duracion: parsed.tesoros?.duracion ?? tesorosPrev.duracion ?? null,
              perlas_duracion: parsed.perlas?.duracion ?? tesorosPrev.perlas_duracion ?? null,
              perlas_titulo: parsed.perlas?.titulo ?? tesorosPrev.perlas_titulo ?? null,
              perlas_cita: parsed.perlas?.cita ?? tesorosPrev.perlas_cita ?? null,
              detalle: parsed.tesoros?.detalle ?? null,
            },
            lectura_biblica: {
              ...lecturaPrev,
              cita: parsed.lectura_biblica?.cita ?? lecturaPrev.cita ?? "",
              duracion: parsed.lectura_biblica?.duracion ?? lecturaPrev.duracion ?? null,
              leccion: parsed.lectura_biblica?.leccion ?? lecturaPrev.leccion ?? null,
            },
            estudio_biblico: {
              ...estudioPrev,
              duracion: parsed.estudio_biblico?.duracion ?? estudioPrev.duracion ?? null,
              tema: parsed.estudio_biblico?.tema ?? estudioPrev.tema ?? null,
            },
            updated_at: new Date().toISOString(),
          };

          if (Array.isArray(parsed.maestros) && parsed.maestros.length > 0) {
            updatePayload.maestros = parsed.maestros.map((m: any, idx: number) => {
              const prev = maestrosPrev[idx] ?? {};
              return {
                ...prev,
                titulo: m.titulo ?? "",
                tipo: m.tipo === "discurso" ? "discurso" : "demostracion",
                duracion: m.duracion ?? null,
                leccion: m.leccion ?? null,
                detalle: m.detalle ?? null,
                titular_id: prev.titular_id ?? null,
                ayudante_id: prev.ayudante_id ?? null,
              };
            });
          }
          if (Array.isArray(parsed.vida_cristiana) && parsed.vida_cristiana.length > 0) {
            updatePayload.vida_cristiana = parsed.vida_cristiana.map((v: any, idx: number) => {
              const prev = vidaPrev[idx] ?? {};
              return {
                ...prev,
                titulo: v.titulo ?? "",
                duracion: v.duracion ?? null,
                detalle: v.detalle ?? null,
                participante_id: prev.participante_id ?? null,
              };
            });
          }

          await serviceClient
            .from("programa_vida_ministerio")
            .update(updatePayload)
            .eq("id", b.id);
        }
      }
      }
    } catch (_e) {
      // No bloqueamos el resultado por errores al actualizar borradores
    }

    const estado: Resultado["estado"] = parsed.avisos.length > 0
      ? "parcial"
      : !existente
        ? "creada"
        : cambios.length > 0
          ? "actualizada"
          : "sin_cambios";
    const mensaje = parsed.avisos.length > 0
      ? `Guardada con avisos: ${parsed.avisos.join("; ")}`
      : !existente
        ? "Plantilla creada"
        : cambios.length > 0
          ? "Plantilla actualizada"
          : "Sin cambios";

    // Registrar en el log SOLO cuando hubo un cambio real de contenido — el resumen
    // de la corrida (semanas procesadas/creadas/sin cambio) ya se guarda aparte en
    // ejecucion_sync_plantillas_vym, así que no hace falta una fila por cada semana
    // "sin cambios" para poder contarlas.
    if (cambios.length > 0) {
      await serviceClient.from("log_actualizacion_plantillas_vym").insert({
        fecha_semana: parsed.fecha_semana,
        url_origen: url,
        cambios,
        estado,
        mensaje,
        ejecucion_id: ejecucionId ?? null,
      });
    }

    return { url, fecha_semana: parsed.fecha_semana, estado, mensaje };
  } catch (e) {
    const mensaje = e instanceof Error ? e.message : String(e);
    await logSiEjecucion(null, "error", mensaje);
    return { url, fecha_semana: null, estado: "error", mensaje };
  }
}

// Procesa en lotes de N en paralelo
async function procesarBatch<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += n) {
    const slice = items.slice(i, i + n);
    const res = await Promise.allSettled(slice.map(fn));
    for (const r of res) {
      if (r.status === "fulfilled") out.push(r.value);
      else out.push({ url: "", fecha_semana: null, estado: "error", mensaje: String(r.reason) } as unknown as R);
    }
  }
  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const serviceClient = createClient(SUPABASE_URL, SERVICE_KEY);

    // Dos formas de autenticarse: (1) usuario super_admin vía JWT (uso manual desde el
    // admin), o (2) secreto compartido del cron autónomo (uso automatizado, sin usuario).
    const cronSecret = req.headers.get("x-cron-secret") ?? "";
    const CRON_SYNC_SECRET = Deno.env.get("CRON_SYNC_SECRET") ?? "";
    let importadoPor: string | null = null;

    if (CRON_SYNC_SECRET && cronSecret && cronSecret === CRON_SYNC_SECRET) {
      importadoPor = null; // origen: cron automático
    } else {
      const authHeader = req.headers.get("Authorization") ?? "";
      const token = authHeader.replace("Bearer ", "").trim();
      if (!token) {
        return new Response(JSON.stringify({ error: "No autenticado" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const userClient = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_ANON_KEY")!, {
        global: { headers: { Authorization: `Bearer ${token}` } },
      });
      const { data: userData, error: userErr } = await userClient.auth.getUser();
      if (userErr || !userData?.user) {
        return new Response(JSON.stringify({ error: "Sesión inválida" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const userId = userData.user.id;
      const { data: isSA, error: rpcErr } = await serviceClient.rpc("is_super_admin", { _user_id: userId });
      if (rpcErr || !isSA) {
        return new Response(JSON.stringify({ error: "Solo super_admin puede importar plantillas" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      importadoPor = userId;
    }

    const body = await req.json().catch(() => ({}));
    // Acepta `items: [{url, fecha_semana?, forzar_fecha_url?}]` o legacy `urls: string[]`
    let items: Array<{ url: string; fecha_semana?: string | null; forzar_fecha_url?: boolean }> = [];
    if (Array.isArray(body.items)) {
      items = body.items
        .filter((it: any) => it && typeof it.url === "string" && it.url.startsWith("http"))
        .map((it: any) => ({
          url: it.url.trim(),
          fecha_semana: typeof it.fecha_semana === "string" && /^\d{4}-\d{2}-\d{2}$/.test(it.fecha_semana) ? it.fecha_semana : null,
          forzar_fecha_url: it.forzar_fecha_url === true,
        }));
    } else if (Array.isArray(body.urls)) {
      items = body.urls
        .filter((u: unknown) => typeof u === "string" && (u as string).startsWith("http"))
        .map((u: string) => ({ url: u.trim(), fecha_semana: null }));
    }

    // Una URL de guía de actividades (bimestre completo, o todo un año) se reemplaza por una
    // entrada por cada semana que lista, con su fecha.
    if (items.some((it) => esUrlGuia(it.url))) {
      const expandido: typeof items = [];
      for (const it of items) {
        if (!esUrlGuia(it.url)) { expandido.push(it); continue; }
        const guias = await leerGuias(await expandirUrlGuia(it.url));
        for (const g of guias) for (const w of g.semanas) expandido.push({ url: w.url, fecha_semana: w.fecha_semana });
      }
      items = expandido;
    }

    if (items.length === 0) {
      return new Response(JSON.stringify({ error: "Debe enviar al menos una URL válida" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (items.length > 20) {
      return new Response(JSON.stringify({ error: "Máximo 20 URLs por importación" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const ejecucionId = typeof body.ejecucion_id === "string" ? body.ejecucion_id : null;
    const resultados = await procesarBatch(items, 5, (it) => procesarUrl(it, importadoPor, serviceClient, ejecucionId));

    return new Response(JSON.stringify({ ok: true, resultados }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : String(e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
