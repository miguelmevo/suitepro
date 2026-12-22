import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.87.0";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type DeleteUserRequest = {
  userId: string;
  congregacionId: string;
};

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "not_authenticated" }), {
        status: 401,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const anonClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });

    const serviceClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });

    // Verificar autenticación usando getClaims
    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await anonClient.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "invalid_token" }), {
        status: 401,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const callerId = claimsData.claims.sub as string;
    const body: DeleteUserRequest = await req.json();
    const { userId, congregacionId } = body;

    if (!userId || !congregacionId) {
      return new Response(JSON.stringify({ error: "missing_params" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    // No permitir eliminarse a sí mismo
    if (userId === callerId) {
      return new Response(JSON.stringify({ error: "cannot_delete_self" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    // Verificar que el caller sea admin de la congregación o super_admin
    const { data: isSuper } = await serviceClient.rpc("is_super_admin", {
      _user_id: callerId,
    });

    const { data: isCongAdmin } = await serviceClient
      .from("usuarios_congregacion")
      .select("rol")
      .eq("user_id", callerId)
      .eq("congregacion_id", congregacionId)
      .eq("activo", true)
      .single();

    const canDelete = isSuper || isCongAdmin?.rol === "admin";
    if (!canDelete) {
      return new Response(JSON.stringify({ error: "not_authorized" }), {
        status: 403,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    // Verificar que el usuario target pertenezca a esa congregación
    const { data: targetMembership } = await serviceClient
      .from("usuarios_congregacion")
      .select("id, rol, activo")
      .eq("user_id", userId)
      .eq("congregacion_id", congregacionId)
      .single();

    if (!targetMembership) {
      return new Response(JSON.stringify({ error: "user_not_in_congregation" }), {
        status: 404,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    // Eliminar a un administrador quita su rol: mismas reglas que en la base de datos.
    if (targetMembership.rol === "admin") {
      const { data: esAnciano } = await serviceClient.rpc("es_anciano_con_acceso", {
        _user_id: callerId,
        _congregacion_id: congregacionId,
      });
      const { data: hayOtro } = await serviceClient.rpc("hay_otro_admin", {
        _congregacion_id: congregacionId,
        _user_id: userId,
      });
      const motivo = !isSuper && !esAnciano ? "solo_anciano" : targetMembership.activo && !hayOtro ? "sole_admin" : null;
      if (motivo) {
        return new Response(JSON.stringify({ error: motivo }), {
          status: 400,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }
    }

    console.log(`[delete-user-complete] Caller ${callerId} deleting user ${userId} from congregation ${congregacionId}`);

    // 1) Eliminar la membresía de esta congregación
    await serviceClient
      .from("usuarios_congregacion")
      .delete()
      .eq("user_id", userId)
      .eq("congregacion_id", congregacionId);

    // 2) Verificar si el usuario tiene otras membresías activas
    const { data: otherMemberships } = await serviceClient
      .from("usuarios_congregacion")
      .select("id")
      .eq("user_id", userId)
      .eq("activo", true);

    const hasOtherMemberships = otherMemberships && otherMemberships.length > 0;

    // 3) Si no tiene otras membresías, eliminar completamente
    if (!hasOtherMemberships) {
      console.log(`[delete-user-complete] User ${userId} has no other memberships, deleting completely`);

      // Limpiar sesiones, presencia, notificaciones y auditoría; desvincular referencias
      await serviceClient.rpc("limpiar_datos_usuario", { _user_id: userId });

      // Eliminar de user_roles
      await serviceClient.from("user_roles").delete().eq("user_id", userId);

      // Eliminar membresías inactivas si quedaran
      await serviceClient.from("usuarios_congregacion").delete().eq("user_id", userId);

      // Eliminar perfil
      await serviceClient.from("profiles").delete().eq("id", userId);

      // Eliminar de auth.users
      const { error: deleteAuthError } = await serviceClient.auth.admin.deleteUser(userId);
      if (deleteAuthError) {
        console.error("[delete-user-complete] Error deleting from auth:", deleteAuthError);
        // No lanzar error porque los datos públicos ya fueron eliminados
      } else {
        console.log(`[delete-user-complete] User ${userId} deleted from auth.users`);
      }

      return new Response(
        JSON.stringify({ success: true, userId, deletedCompletely: true }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    console.log(`[delete-user-complete] User ${userId} has other memberships, only removed from this congregation`);
    return new Response(
      JSON.stringify({ success: true, userId, deletedCompletely: false }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );

  } catch (error: any) {
    console.error("[delete-user-complete] Error:", error);
    return new Response(JSON.stringify({ error: error?.message ?? "unknown_error" }), {
      status: 500,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
});
