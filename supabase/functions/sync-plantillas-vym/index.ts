// Edge function: sync-plantillas-vym
// Cron autónomo: lee las guías de actividades publicadas en wol.jw.org (cada guía trae
// todas las semanas de un bimestre con el enlace de cada una), toma la guía de hoy y las
// siguientes, y delega el scrapeo/guardado a la función importar-vym-wol existente, que
// crea las semanas que faltan y actualiza las que cambiaron.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { leerGuias, urlsDeGuias, WOL_HEADERS, type Guia } from "../_shared/guia-wol.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function toIsoDate(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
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
    const CRON_SYNC_SECRET = Deno.env.get("CRON_SYNC_SECRET") ?? "";

    // Dos formas de autenticarse: (1) el secreto del cron autónomo, o (2) un usuario
    // super_admin vía JWT (botón manual "Ejecutar ahora" en el admin).
    const secretRecibido = req.headers.get("x-cron-secret") ?? "";
    const autenticadoPorSecret = !!CRON_SYNC_SECRET && secretRecibido === CRON_SYNC_SECRET;

    if (!autenticadoPorSecret) {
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
      const serviceClientAuth = createClient(SUPABASE_URL, SERVICE_KEY);
      const { data: isSA, error: rpcErr } = await serviceClientAuth.rpc("is_super_admin", { _user_id: userData.user.id });
      if (rpcErr || !isSA) {
        return new Response(JSON.stringify({ error: "Solo super_admin puede ejecutar la sincronización" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }
    const serviceClient = createClient(SUPABASE_URL, SERVICE_KEY);
    const origen: "cron" | "manual" = autenticadoPorSecret ? "cron" : "manual";
    const ejecucionId = crypto.randomUUID();
    const inicioCorrida = Date.now();

    // Ventana: la guía de actividades de hoy (completa, incluidas sus semanas ya pasadas) y las
    // siguientes que WOL tenga publicadas. Si el caller manda "continuar_desde" (botón
    // "Sincronizar de nuevo" dentro de los 90s posteriores a una corrida), se parte desde esa
    // fecha: así una segunda corrida inmediata avanza a las guías siguientes.
    const body = await req.json().catch(() => ({} as Record<string, unknown>));
    const continuarDesde = typeof body?.continuar_desde === "string" ? body.continuar_desde : null;
    const referencia = continuarDesde ? new Date(`${continuarDesde}T00:00:00Z`) : new Date();
    const referenciaStr = toIsoDate(referencia);

    // importar-vym-wol acepta hasta 20 semanas por llamada: se agregan guías completas
    // (la primera siempre) mientras quepan; las demás quedan para la próxima corrida.
    const MAX_SEMANAS_POR_CORRIDA = 20;
    const todasLasGuias = await leerGuias(await urlsDeGuias(referencia.getUTCFullYear() - 1));
    const vigentes: Guia[] = todasLasGuias.filter((g) => {
      const ultima = new Date(`${g.semanas[g.semanas.length - 1].fecha_semana}T00:00:00Z`);
      return toIsoDate(new Date(ultima.getTime() + 6 * 86400000)) >= referenciaStr;
    });
    const items: Array<{ url: string; fecha_semana: string }> = [];
    let guiasUsadas = 0;
    for (const g of vigentes) {
      if (guiasUsadas > 0 && items.length + g.semanas.length > MAX_SEMANAS_POR_CORRIDA) break;
      items.push(...g.semanas.map((w) => ({ url: w.url, fecha_semana: w.fecha_semana })));
      guiasUsadas++;
    }
    const masPendiente = guiasUsadas < vigentes.length;
    // La guía puede listar semanas cuyo programa WOL todavía no publica (el documento da 404):
    // se saltan y se anota la primera como "detenido en".
    const disponible = await Promise.all(items.map(async (it) => {
      try {
        const r = await fetch(it.url, { headers: WOL_HEADERS });
        await r.body?.cancel();
        return r.ok;
      } catch {
        return false;
      }
    }));
    const primeraNoPublicada = items.find((_, i) => !disponible[i])?.fecha_semana ?? null;
    const publicados = items.filter((_, i) => disponible[i]);
    items.length = 0;
    items.push(...publicados);
    const detenidoEn: string | null = primeraNoPublicada ?? (items.length === 0 ? referenciaStr : null);
    const ultimaSemanaRevisada = items.length > 0 ? items[items.length - 1].fecha_semana : null;
    // Semana siguiente a la última revisada — es desde donde continuaría una
    // próxima corrida si el usuario usa el botón de continuación (90s).
    const proximaSemanaSugerida = items.length > 0
      ? toIsoDate(new Date(new Date(`${ultimaSemanaRevisada}T00:00:00Z`).getTime() + 7 * 86400000))
      : null;

    if (items.length === 0) {
      return new Response(
        JSON.stringify({ ok: true, mensaje: "WOL todavía no publica una guía de actividades para esas fechas", detenido_en: detenidoEn }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Se crea la fila de la ejecución ANTES de procesar las semanas: el log de
    // cada semana referencia esta fila por FK, así que si se creara después los
    // inserts del log fallarían silenciosamente por violar la llave foránea.
    await serviceClient.from("ejecucion_sync_plantillas_vym").insert({
      id: ejecucionId,
      origen,
      semanas_procesadas: items.length,
      detenido_en: detenidoEn,
      ultima_semana_revisada: ultimaSemanaRevisada,
    });

    // Delegar el scrapeo/guardado real a la función existente en una sola llamada
    // — importar-vym-wol ya procesa sus items con concurrencia interna (5 a la
    // vez), así que dividir en varios lotes secuenciales acá solo agregaba
    // round-trips innecesarios entre funciones.
    const resultadosTotales: Array<{ estado?: string }> = [];
    {
      const resp = await fetch(`${SUPABASE_URL}/functions/v1/importar-vym-wol`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-cron-secret": CRON_SYNC_SECRET,
        },
        body: JSON.stringify({
          items: items.map((it) => ({ url: it.url, fecha_semana: it.fecha_semana })),
          ejecucion_id: ejecucionId,
        }),
      });
      const data = await resp.json().catch(() => ({ error: "Respuesta inválida de importar-vym-wol" }));
      if (Array.isArray(data?.resultados)) resultadosTotales.push(...data.resultados);
      else resultadosTotales.push({ estado: "error" });
    }

    const contar = (estado: string) => resultadosTotales.filter((r) => r.estado === estado).length;
    const semanasCreadas = contar("creada");
    const semanasActualizadas = contar("actualizada");
    const semanasSinCambio = contar("sin_cambios");
    const semanasError = resultadosTotales.length - semanasCreadas - semanasActualizadas - semanasSinCambio;

    const duracionSegundos = Math.round((Date.now() - inicioCorrida) / 1000);

    await serviceClient
      .from("ejecucion_sync_plantillas_vym")
      .update({
        semanas_creadas: semanasCreadas,
        semanas_actualizadas: semanasActualizadas,
        semanas_sin_cambio: semanasSinCambio,
        semanas_error: semanasError,
        duracion_segundos: duracionSegundos,
      })
      .eq("id", ejecucionId);

    return new Response(
      JSON.stringify({
        ok: true,
        ejecucion_id: ejecucionId,
        semanas_procesadas: items.length,
        semanas_creadas: semanasCreadas,
        semanas_actualizadas: semanasActualizadas,
        semanas_sin_cambio: semanasSinCambio,
        semanas_error: semanasError,
        detenido_en: detenidoEn,
        mas_pendiente: masPendiente,
        ultima_semana_revisada: ultimaSemanaRevisada,
        proxima_semana_sugerida: proximaSemanaSugerida,
        resultados: resultadosTotales,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : String(e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
