// Copia de src/lib/horario-reunion.ts: qué día y hora de reunión rigen en cada fecha.
const OFFSET: Record<string, number> = {
  lunes: 0, martes: 1, miercoles: 2, jueves: 3, viernes: 4, sabado: 5, domingo: 6,
};

const cambiosOrdenados = (cfg: any): any[] =>
  [...(cfg?.cambios ?? [])].sort((a, b) => a.desde.localeCompare(b.desde));

/** Horario que rige en una fecha "yyyy-MM-dd". */
export function horarioEnFecha(cfg: any, fecha: string): any {
  const vigentes = cambiosOrdenados(cfg).filter((c) => c.desde <= fecha);
  return vigentes.length ? vigentes[vigentes.length - 1] : cfg;
}

/** Fecha "yyyy-MM-dd" de la reunión en la semana que contiene `enSemana`. */
export function fechaReunion(cfg: any, enSemana: string, tipo: "entre" | "fin"): string {
  const lunes = new Date(enSemana + "T00:00:00Z");
  lunes.setUTCDate(lunes.getUTCDate() - ((lunes.getUTCDay() + 6) % 7));
  const fechaCon = (h: any) => {
    const dia = tipo === "entre" ? h?.dia_entre_semana : h?.dia_fin_semana;
    const d = new Date(lunes);
    d.setUTCDate(d.getUTCDate() + (OFFSET[dia ?? ""] ?? (tipo === "entre" ? 1 : 6)));
    return d.toISOString().slice(0, 10);
  };
  for (const cambio of cambiosOrdenados(cfg).reverse()) {
    const fecha = fechaCon(cambio);
    if (fecha >= cambio.desde) return fecha;
  }
  return fechaCon(cfg);
}
