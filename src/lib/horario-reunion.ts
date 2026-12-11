import { addDays, format, parseISO, startOfWeek } from "date-fns";

/**
 * Días y horas de reunión con fecha de inicio. La configuración "dias_reunion" guarda el
 * horario original en la raíz y cada cambio posterior en `cambios`; nada se borra, para que
 * los programas antiguos sigan mostrando el horario que tenían.
 * Hay una copia de esta regla en supabase/functions/_shared/horario-reunion.ts y en la
 * función SQL fecha_reunion_vigente.
 */
export interface HorarioReunion {
  dia_entre_semana?: string;
  hora_entre_semana?: string;
  dia_fin_semana?: string;
  hora_fin_semana?: string;
  zoom_entre_semana?: string;
  zoom_fin_semana?: string;
}

export interface CambioHorario extends HorarioReunion {
  /** "yyyy-MM-dd": primer día en que rige. */
  desde: string;
}

export interface ConfigDiasReunion extends HorarioReunion {
  /** Inicio del horario original. Solo informativo: también rige para las fechas anteriores. */
  desde?: string;
  cambios?: CambioHorario[];
}

/** Desde el lunes de la semana. */
const OFFSET: Record<string, number> = {
  lunes: 0, martes: 1, miercoles: 2, jueves: 3, viernes: 4, sabado: 5, domingo: 6,
};

export const cambiosOrdenados = (cfg: ConfigDiasReunion | null | undefined): CambioHorario[] =>
  [...(cfg?.cambios ?? [])].sort((a, b) => a.desde.localeCompare(b.desde));

/** Horario que rige en una fecha "yyyy-MM-dd". */
export function horarioEnFecha(
  cfg: ConfigDiasReunion | null | undefined,
  fecha: string,
): HorarioReunion | undefined {
  if (!cfg) return undefined;
  const vigente = cambiosOrdenados(cfg).filter((c) => c.desde <= fecha).pop();
  // Los enlaces de Zoom son únicos: no cambian con el horario.
  return vigente ? { ...vigente, zoom_entre_semana: cfg.zoom_entre_semana, zoom_fin_semana: cfg.zoom_fin_semana } : cfg;
}

/** Reunión de la semana (lunes a domingo) que contiene `enSemana`, con el horario que le toca. */
export function reunionDeSemana(
  cfg: ConfigDiasReunion | null | undefined,
  enSemana: Date | string,
  tipo: "entre" | "fin",
): { fecha: Date; horario: HorarioReunion | undefined } {
  const lunes = startOfWeek(typeof enSemana === "string" ? parseISO(enSemana) : enSemana, { weekStartsOn: 1 });
  const fechaCon = (h: HorarioReunion | undefined) => {
    const dia = tipo === "entre" ? h?.dia_entre_semana : h?.dia_fin_semana;
    return addDays(lunes, OFFSET[dia ?? ""] ?? (tipo === "entre" ? 1 : 6));
  };
  for (const cambio of cambiosOrdenados(cfg).reverse()) {
    const fecha = fechaCon(cambio);
    if (format(fecha, "yyyy-MM-dd") >= cambio.desde) return { fecha, horario: cambio };
  }
  const base = cfg ?? undefined;
  return { fecha: fechaCon(base), horario: base };
}

/** Fila de la pantalla de Ajustes. */
export interface FilaHorario {
  desde: string;
  dia_entre_semana: string;
  hora_entre_semana: string;
  dia_fin_semana: string;
  hora_fin_semana: string;
}

export type FilaNueva = FilaHorario;

export interface EnlacesZoom {
  zoom_entre_semana: string;
  zoom_fin_semana: string;
}

const fila = (h: HorarioReunion, desde: string): FilaHorario => ({
  desde,
  dia_entre_semana: h.dia_entre_semana || "martes",
  hora_entre_semana: h.hora_entre_semana || "19:00",
  dia_fin_semana: h.dia_fin_semana || "domingo",
  hora_fin_semana: h.hora_fin_semana || "10:00",
});

/**
 * Líneas de Ajustes: todos los horarios guardados y, cuando no hay ninguno por empezar, una
 * en blanco que rige desde el 1 de enero del año siguiente.
 */
export function filasDeHorario(cfg: ConfigDiasReunion | null | undefined, hoy: string) {
  const cambios = cambiosOrdenados(cfg);
  // Si nunca se indicó, el original se muestra desde el año anterior al primer cambio.
  const anioBase = cambios.length ? Number(cambios[0].desde.slice(0, 4)) - 1 : Number(hoy.slice(0, 4));
  const filas = [fila(cfg ?? {}, cfg?.desde ?? `${anioBase}-01-01`), ...cambios.map((c) => fila(c, c.desde))];
  const ultimo = cambios[cambios.length - 1]?.desde;
  const pendiente = !!ultimo && ultimo > hoy;
  const nueva: FilaNueva | null = pendiente
    ? null
    : {
        desde: `${Number(hoy.slice(0, 4)) + 1}-01-01`,
        dia_entre_semana: "", hora_entre_semana: "", dia_fin_semana: "", hora_fin_semana: "",
      };
  const zoom: EnlacesZoom = {
    zoom_entre_semana: cfg?.zoom_entre_semana ?? "",
    zoom_fin_semana: cfg?.zoom_fin_semana ?? "",
  };
  return { filas, nueva, zoom };
}

const completos = (f: FilaHorario) =>
  [f.dia_entre_semana, f.hora_entre_semana, f.dia_fin_semana, f.hora_fin_semana].filter(Boolean).length;

/** Arma lo que se guarda a partir de las líneas de Ajustes. */
export function armarDiasReunion(
  filas: FilaHorario[],
  nueva: FilaNueva | null,
  zoom: EnlacesZoom,
  hoy: string,
): { valor: ConfigDiasReunion; error?: undefined } | { valor?: undefined; error: string } {
  const [base, ...cambios] = filas;
  if (filas.some((f) => completos(f) < 4)) return { error: "Completa los días y las horas de cada horario" };
  if (filas.some((f, i) => !f.desde || (i > 0 && f.desde <= filas[i - 1].desde))) {
    return { error: "Revisa las fechas de inicio: cada horario debe empezar después del anterior" };
  }

  if (nueva && completos(nueva) > 0) {
    if (completos(nueva) < 4) {
      return { error: "Completa los dos días y las dos horas del horario nuevo, o déjalo en blanco" };
    }
    const ultimo = filas[filas.length - 1].desde;
    if (!nueva.desde || nueva.desde <= hoy || nueva.desde <= ultimo) {
      return { error: "El horario nuevo debe regir desde una fecha futura, posterior al horario anterior" };
    }
    cambios.push(nueva);
  }

  return {
    valor: {
      ...base,
      zoom_entre_semana: zoom.zoom_entre_semana.trim(),
      zoom_fin_semana: zoom.zoom_fin_semana.trim(),
      ...(cambios.length ? { cambios: cambios as CambioHorario[] } : {}),
    },
  };
}
