// Cron diario: elimina las rendiciones (y sus archivos) que cumplieron 1 año desde la fecha del
// evento. Además deben llevar 30 días creadas, para que un año mal escrito no las borre enseguida.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

Deno.serve(async (req) => {
  const secreto = Deno.env.get("CRON_SECRET");
  if (!secreto || req.headers.get("x-cron-secret") !== secreto) return new Response("no autorizado", { status: 401 });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const haceUnAnio = new Date();
  haceUnAnio.setUTCFullYear(haceUnAnio.getUTCFullYear() - 1);
  const haceUnMes = new Date(Date.now() - 30 * 86400000);

  const { data: vencidas, error } = await db
    .from("rendiciones")
    .select("id, congregacion_id")
    .lt("fecha_evento", haceUnAnio.toISOString().slice(0, 10))
    .lt("created_at", haceUnMes.toISOString())
    .limit(100);
  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500 });

  let eliminadas = 0;
  for (const r of vencidas ?? []) {
    const carpeta = `${r.congregacion_id}/${r.id}`;
    const { data: archivos, error: errList } = await db.storage.from("rendiciones").list(carpeta, { limit: 1000 });
    if (errList) continue;
    if (archivos?.length) {
      const { error: errDel } = await db.storage.from("rendiciones").remove(archivos.map((a) => `${carpeta}/${a.name}`));
      if (errDel) continue; // se reintenta mañana
    }
    const { error: errRow } = await db.from("rendiciones").delete().eq("id", r.id);
    if (!errRow) eliminadas++;
  }
  return new Response(JSON.stringify({ eliminadas }), { headers: { "Content-Type": "application/json" } });
});
