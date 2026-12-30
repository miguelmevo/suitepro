import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { supabase } from "@/integrations/supabase/client";
import { CATEGORIAS_NOTIFICACION } from "@/hooks/useNotificacionPreferencias";

const CLAVE_TOKEN = "push-token";

/** Al cerrar sesión: este teléfono deja de recibir los avisos de esa persona. */
export async function olvidarDispositivo() {
  const token = localStorage.getItem(CLAVE_TOKEN);
  if (!token) return;
  await supabase.from("device_tokens").delete().eq("token", token);
  localStorage.removeItem(CLAVE_TOKEN);
}

/**
 * Registra el dispositivo para notificaciones push (solo dentro de la app
 * nativa Capacitor; en navegador no hace nada). Pide permiso, obtiene el
 * token FCM/APNs y lo guarda en device_tokens ligado al usuario logueado.
 */
export function usePushNotifications(userId: string | undefined) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!userId || !Capacitor.isNativePlatform()) return;

    let cancelado = false;

    const registrar = async () => {
      const permiso = await PushNotifications.checkPermissions();
      let estado = permiso.receive;
      if (estado === "prompt") {
        const solicitado = await PushNotifications.requestPermissions();
        estado = solicitado.receive;
      }
      if (estado !== "granted" || cancelado) return;
      await PushNotifications.register();
    };

    const onRegistration = PushNotifications.addListener("registration", async (token) => {
      if (cancelado) return;
      localStorage.setItem(CLAVE_TOKEN, token.value);
      await supabase.from("device_tokens").upsert(
        {
          user_id: userId,
          token: token.value,
          plataforma: Capacitor.getPlatform() as "ios" | "android",
        },
        { onConflict: "token" }
      );
      // En la app los avisos vienen activados (salvo los marcados apagados). Solo se crean las categorías que la
      // persona nunca ha tocado: lo que haya apagado se respeta.
      const { error } = await supabase.from("notificacion_preferencias").upsert(
        CATEGORIAS_NOTIFICACION.filter((c) => !c.apagadaPorDefecto).map((c) => ({ user_id: userId, categoria: c.value, activo: true })),
        { onConflict: "user_id,categoria", ignoreDuplicates: true }
      );
      if (error) console.error("[push] No se activaron las categorías:", error);
      else queryClient.invalidateQueries({ queryKey: ["notificacion-preferencias", userId] });
    });

    const onError = PushNotifications.addListener("registrationError", (err) => {
      console.error("[push] Error de registro:", err);
    });

    registrar();

    return () => {
      cancelado = true;
      onRegistration.then((h) => h.remove());
      onError.then((h) => h.remove());
    };
  }, [userId, queryClient]);
}
