// Dos avisos sobre los programas publicados:
//  1. Al hacerse visible un programa: "se acaba de publicar". Un programa del mes siguiente no
//     es visible hasta el día de "publicación anticipada" configurado, así que se avisa recién
//     ese día (la tarea diaria revisa los pendientes). Cada programa se avisa una sola vez
//     (programas_publicados.aviso_enviado_at).
//  2. El último día de cada mes ({ resumenMensual: true }): "revisa tus asignaciones" del mes
//     que comienza, una sola vez y solo a quien tenga alguna. Cuenta todo programa
//     publicado de ese mes, aunque la publicación anticipada no esté activada.
import { fechaReunion } from "../_shared/horario-reunion.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.87.0";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CRON_SECRET = Deno.env.get("CRON_SECRET");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

const CATEGORIA_POR_TIPO: Record<string, string> = {
  predicacion: "predicacion_programa",
  vida_ministerio: "vida_ministerio",
  asignaciones_servicio: "servicio",
  reunion_publica: "servicio",
};
const NOMBRE_PROGRAMA: Record<string, string> = {
  predicacion: "Predicación",
  vida_ministerio: "Vida y Ministerio",
  asignaciones_servicio: "Asignaciones de Servicio",
  reunion_publica: "Reunión Pública",
};
// programa_tipo con que se guarda "publicacion_anticipada" en configuracion_sistema
const CONFIG_POR_TIPO: Record<string, string> = {
  predicacion: "predicacion",
  vida_ministerio: "vida_ministerio",
  asignaciones_servicio: "asignaciones",
  reunion_publica: "reunion_publica",
};

const TIPOS_SERVICIO: Record<string, string> = {
  audio: "Audio", video: "Video", zoom: "Zoom", plataforma: "Plataforma",
  pasillo_1: "Mic. Pasillo #1", pasillo_2: "Mic. Pasillo #2", acomodador_auditorio: "Auditorio",
  acomodador_entrada_1: "Entrada #1", acomodador_entrada_2: "Entrada #2",
  aseo_1: "Aseo #1", aseo_2: "Aseo #2", aseo_3: "Aseo #3", aseo_4: "Aseo #4", aseo_5: "Aseo #5",
  hospitalidad: "Hospitalidad",
  hospitalidad_2: "Hospitalidad #2", hospitalidad_3: "Hospitalidad #3", hospitalidad_4: "Hospitalidad #4", hospitalidad_5: "Hospitalidad #5",
};

type Item = { fecha: string; tipo: string };

const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json", ...corsHeaders } });

// ¿Ya es visible? El mes en curso (o anterior) sí; el siguiente, desde el día configurado.
async function esVisible(sb: any, prog: any, hoy: string): Promise<boolean> {
  if ((prog.fecha_inicio as string).slice(0, 7) <= hoy.slice(0, 7)) return true;
  const { data: cfg } = await sb
    .from("configuracion_sistema")
    .select("valor")
    .eq("congregacion_id", prog.congregacion_id)
    .eq("programa_tipo", CONFIG_POR_TIPO[prog.tipo_programa as string])
    .eq("clave", "publicacion_anticipada")
    .maybeSingle();
  const v = cfg?.valor as { activo?: boolean; dia?: number } | undefined;
  return !!v?.activo && Number(hoy.slice(8, 10)) >= (v.dia ?? 99);
}

// Aviso del último día del mes (desde las 19:00 de Chile). En modo prueba no mira la fecha
// ni envía nada, y permite elegir el mes.
async function resumenMensual(sb: any, hoy: string, dryRun: boolean, mesPrueba?: string) {
  const manana = new Date(hoy + "T12:00:00Z");
  manana.setUTCDate(manana.getUTCDate() + 1);
  const hora = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "America/Santiago", hour: "2-digit", hourCycle: "h23" }).format(new Date()),
  );
  if (!dryRun && (manana.getUTCDate() !== 1 || hora < 19)) return { hoy, mes: null, enviados: 0 };

  const mes = dryRun && mesPrueba ? mesPrueba : manana.toISOString().slice(0, 7);
  const inicio = new Date(mes + "-01T12:00:00Z");
  const fin = new Date(inicio);
  fin.setUTCMonth(fin.getUTCMonth() + 1);
  const periodo = new Intl.DateTimeFormat("es-CL", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(inicio)
    .replace(" de ", " ");

  const { data: programas, error } = await sb
    .from("programas_publicados")
    .select("id, congregacion_id, tipo_programa, fecha_inicio, fecha_fin")
    .eq("activo", true)
    .gte("fecha_inicio", mes + "-01")
    .lt("fecha_inicio", fin.toISOString().slice(0, 10));
  if (error) throw error;

  const porCongregacion = new Map<string, any[]>();
  for (const prog of programas ?? []) {
    if (!CATEGORIA_POR_TIPO[prog.tipo_programa as string]) continue;
    porCongregacion.set(prog.congregacion_id, [...(porCongregacion.get(prog.congregacion_id) ?? []), prog]);
  }

  let enviados = 0;
  const plan: unknown[] = [];
  for (const [congregacionId, lista] of porCongregacion) {
    const [{ data: participantes }, { data: membresias }] = await Promise.all([
      sb.from("participantes").select("id, user_id").eq("congregacion_id", congregacionId).eq("activo", true).not("user_id", "is", null),
      sb.from("usuarios_congregacion").select("user_id").eq("congregacion_id", congregacionId).eq("activo", true),
    ]);
    const cuentasActivas = new Set((membresias ?? []).map((m: any) => m.user_id));
    const userDe = new Map<string, string>(
      (participantes ?? []).filter((p: any) => cuentasActivas.has(p.user_id)).map((p: any) => [p.id, p.user_id]),
    );

    // usuario -> tipos de aviso de los programas en los que tiene asignaciones
    const categoriasDe = new Map<string, Set<string>>();
    for (const prog of lista) {
      for (const pid of (await asignacionesDelPrograma(sb, prog)).keys()) {
        const uid = userDe.get(pid);
        if (!uid) continue;
        const cats = categoriasDe.get(uid) ?? new Set<string>();
        cats.add(CATEGORIA_POR_TIPO[prog.tipo_programa as string]);
        categoriasDe.set(uid, cats);
      }
    }
    if (categoriasDe.size === 0) continue;

    // Un solo aviso por persona: se envía con la primera de esas categorías que tenga activada.
    const { data: prefs } = await sb
      .from("notificacion_preferencias")
      .select("user_id, categoria")
      .eq("activo", true)
      .in("user_id", [...categoriasDe.keys()]);
    const porCategoria = new Map<string, string[]>();
    const elegidos = new Set<string>();
    for (const pref of prefs ?? []) {
      if (elegidos.has(pref.user_id) || !categoriasDe.get(pref.user_id)?.has(pref.categoria)) continue;
      elegidos.add(pref.user_id);
      porCategoria.set(pref.categoria, [...(porCategoria.get(pref.categoria) ?? []), pref.user_id]);
    }
    if (elegidos.size === 0) continue;

    const aviso = { title: "Tus asignaciones", body: `Revisa tus asignaciones para ${periodo}.` };
    if (dryRun) {
      plan.push({ congregacionId, cuentas: elegidos.size, ...aviso });
      continue;
    }

    // Se reserva antes de enviar: una sola vez por congregación y mes.
    const { error: yaEnviado } = await sb.from("avisos_asignaciones_mensuales").insert({ congregacion_id: congregacionId, mes });
    if (yaEnviado) {
      if (yaEnviado.code !== "23505") console.error("[resumen-mensual]", yaEnviado);
      continue;
    }
    for (const [categoria, userIds] of porCategoria) await notificar({ userIds, categoria, ...aviso });
    enviados += elegidos.size;
  }

  return { hoy, mes, enviados, ...(dryRun ? { plan } : {}) };
}

async function notificar(payload: Record<string, unknown>) {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/notificar-categoria`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-cron-secret": CRON_SECRET ?? "" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) console.error("[avisar-programa-publicado] notificar-categoria:", await res.text());
}

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    if (CRON_SECRET && req.headers.get("x-cron-secret") !== CRON_SECRET) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const sb = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
    const body = await req.json().catch(() => ({}));
    const programaId: string | undefined = body?.programaId;
    // Prueba: calcula qué se avisaría y a quién, sin enviar nada ni marcar el programa.
    const dryRun: boolean = body?.dryRun === true;
    const plan: unknown[] = [];

    // Fecha de hoy en horario de Chile.
    const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago" }).format(new Date());

    if (body?.resumenMensual === true) return json(await resumenMensual(sb, hoy, dryRun, body?.mes));

    let consulta = sb
      .from("programas_publicados")
      .select("id, congregacion_id, tipo_programa, periodo, fecha_inicio, fecha_fin")
      .eq("activo", true)
      .is("aviso_enviado_at", null);
    if (programaId) consulta = consulta.eq("id", programaId);
    if (dryRun && programaId) consulta = sb
      .from("programas_publicados")
      .select("id, congregacion_id, tipo_programa, periodo, fecha_inicio, fecha_fin")
      .eq("id", programaId);
    const { data: pendientes, error } = await consulta;
    if (error) throw error;

    let avisados = 0;
    for (const prog of pendientes ?? []) {
      const categoria = CATEGORIA_POR_TIPO[prog.tipo_programa as string];
      if (!categoria) continue;

      if (!(await esVisible(sb, prog, hoy))) continue;

      // Se reserva el aviso antes de enviar, para que dos ejecuciones simultáneas no lo dupliquen.
      const { data: reservado } = dryRun ? { data: [{ id: prog.id }] } : await sb
        .from("programas_publicados")
        .update({ aviso_enviado_at: new Date().toISOString() })
        .eq("id", prog.id)
        .is("aviso_enviado_at", null)
        .select("id");
      if (!reservado || reservado.length === 0) continue;

      const general = {
        congregacionId: prog.congregacion_id,
        categoria,
        title: "Nuevo programa publicado",
        body: `Se acaba de publicar el programa de ${NOMBRE_PROGRAMA[prog.tipo_programa as string]} (${prog.periodo}).`,
      };
      if (dryRun) plan.push({ categoria, title: general.title, body: general.body });
      else await notificar(general);
      avisados++;
    }

    return new Response(JSON.stringify({ hoy, pendientes: pendientes?.length ?? 0, avisados, ...(dryRun ? { plan } : {}) }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (e: any) {
    console.error("[avisar-programa-publicado] Error:", e);
    return new Response(JSON.stringify({ error: e?.message ?? "unknown_error" }), {
      status: 500,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
});

// Asignaciones de cada participante dentro del periodo del programa publicado.
// Mismas reglas que "Mis asignaciones" en la aplicación.
async function asignacionesDelPrograma(sb: any, prog: any): Promise<Map<string, Item[]>> {
  const out = new Map<string, Item[]>();
  const add = (pid: string | null | undefined, fecha: string, tipo: string) => {
    if (!pid) return;
    const lista = out.get(pid) ?? [];
    lista.push({ fecha, tipo });
    out.set(pid, lista);
  };
  const cong = prog.congregacion_id as string;
  const ini = prog.fecha_inicio as string;
  const fin = prog.fecha_fin as string;

  if (prog.tipo_programa === "predicacion") {
    const { data } = await sb
      .from("programa_predicacion")
      .select("id, fecha, capitan_id, asignaciones_grupos, horarios_salida(hora)")
      .eq("congregacion_id", cong)
      .eq("activo", true)
      .gte("fecha", ini)
      .lte("fecha", fin);
    for (const p of data ?? []) {
      const hora = (p.horarios_salida?.hora as string | undefined)?.slice(0, 5);
      const tipo = hora ? `Capitán Predi. ${hora}` : "Capitán Predi.";
      const ids = new Set<string>();
      if (p.capitan_id) ids.add(p.capitan_id);
      if (Array.isArray(p.asignaciones_grupos)) {
        for (const g of p.asignaciones_grupos) if (g?.capitan_id && !g.disabled) ids.add(g.capitan_id);
      }
      ids.forEach((id) => add(id, p.fecha, tipo));
    }
  } else if (prog.tipo_programa === "reunion_publica") {
    const roles: [string, string][] = [
      ["presidente_id", "Presidente"],
      ["orador_id", "Orador"],
      ["orador_suplente_id", "Orador Suplente"],
      ["orador_saliente_id", "Orador Saliente"],
      ["conductor_atalaya_id", "Conductor Atalaya"],
      ["lector_atalaya_id", "Lector Atalaya"],
    ];
    const { data } = await sb.from("programa_reunion_publica").select("*").eq("congregacion_id", cong).gte("fecha", ini).lte("fecha", fin);
    for (const e of data ?? []) for (const [campo, label] of roles) add(e[campo], e.fecha, label);
  } else if (prog.tipo_programa === "vida_ministerio") {
    const { data: cfg } = await sb
      .from("configuracion_sistema")
      .select("valor")
      .eq("congregacion_id", cong)
      .eq("programa_tipo", "general")
      .eq("clave", "dias_reunion")
      .maybeSingle();
    const desde = new Date(ini + "T00:00:00Z");
    desde.setUTCDate(desde.getUTCDate() - 7);
    const { data } = await sb
      .from("programa_vida_ministerio")
      .select("*")
      .eq("congregacion_id", cong)
      .eq("activo", true)
      .gte("fecha_semana", desde.toISOString().slice(0, 10))
      .lte("fecha_semana", fin);
    for (const p of data ?? []) {
      if (!p.fecha_semana) continue;
      const f = fechaReunion(cfg?.valor, p.fecha_semana, "entre");
      if (f < ini || f > fin) continue;
      add(p.presidente_id, f, "Presidente");
      add(p.oracion_inicial_id, f, "Oración Inicial");
      add(p.oracion_final_id, f, "Oración Final");
      add(p.perlas_id, f, "Perlas");
      add(p.tesoros?.participante_id, f, "Tesoros");
      add(p.lectura_biblica?.participante_id, f, "Lectura");
      add(p.encargado_sala_b_id, f, "Sala B");
      add(p.encargado_sala_c_id, f, "Sala C");
      add(p.estudio_biblico?.conductor_id, f, "Estudio BC");
      add(p.estudio_biblico?.lector_id, f, "Lectura EBC");
      for (const m of p.maestros ?? []) {
        add(m.titular_id, f, "Maestros");
        add(m.ayudante_id, f, "Maestros");
        add(m.titular_sala_b_id, f, "Maestros (Sala B)");
        add(m.ayudante_sala_b_id, f, "Maestros (Sala B)");
        add(m.titular_sala_c_id, f, "Maestros (Sala C)");
        add(m.ayudante_sala_c_id, f, "Maestros (Sala C)");
      }
      for (const v of p.vida_cristiana ?? []) add(v.participante_id, f, v.titulo || "Vida Cristiana");
    }
  } else if (prog.tipo_programa === "asignaciones_servicio") {
    const [{ data }, { data: miembros }] = await Promise.all([
      sb.from("programa_asignaciones_servicio").select("*").eq("congregacion_id", cong).eq("activo", true).gte("fecha", ini).lte("fecha", fin),
      sb.from("participantes").select("id, grupo_predicacion_id").eq("congregacion_id", cong).eq("activo", true).not("grupo_predicacion_id", "is", null),
    ]);
    const porGrupo = new Map<string, string[]>();
    for (const m of miembros ?? []) {
      const l = porGrupo.get(m.grupo_predicacion_id) ?? [];
      l.push(m.id);
      porGrupo.set(m.grupo_predicacion_id, l);
    }
    for (const a of data ?? []) {
      let label = TIPOS_SERVICIO[a.tipo_asignacion] ?? a.tipo_asignacion;
      if (String(a.tipo_asignacion).startsWith("aseo_")) label = "Aseo Salón";
      if (String(a.tipo_asignacion).startsWith("hospitalidad")) label = "Hospitalidad";
      if (String(a.tipo_asignacion).startsWith("acomodador_entrada_")) label = "A. Entrada";
      if (a.participante_id) add(a.participante_id, a.fecha, label);
      else if (a.grupo_predicacion_id) for (const pid of porGrupo.get(a.grupo_predicacion_id) ?? []) add(pid, a.fecha, label);
    }
  }
  return out;
}
