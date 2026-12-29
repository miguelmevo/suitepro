// Envío de notificaciones a iPhone directo a Apple (APNs), sin intermediarios.
// No hace nada hasta que se carguen los secrets APNS_KEY_P8, APNS_KEY_ID y APNS_TEAM_ID.

const TOPIC = "org.suitepro.app";
// Las apps de la tienda y TestFlight usan producción; las instaladas desde Xcode, pruebas.
const SERVIDORES = ["https://api.push.apple.com", "https://api.sandbox.push.apple.com"];

function base64url(input: ArrayBuffer | string): string {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : new Uint8Array(input);
  let str = "";
  bytes.forEach((b) => (str += String.fromCharCode(b)));
  return btoa(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function firmarJwt(p8: string, keyId: string, teamId: string): Promise<string> {
  const unsigned = `${base64url(JSON.stringify({ alg: "ES256", kid: keyId }))}.${base64url(
    JSON.stringify({ iss: teamId, iat: Math.floor(Date.now() / 1000) }),
  )}`;
  const cuerpo = p8.replace(/-----(BEGIN|END) PRIVATE KEY-----/g, "").replace(/\s/g, "");
  const clave = await crypto.subtle.importKey(
    "pkcs8",
    Uint8Array.from(atob(cuerpo), (c) => c.charCodeAt(0)),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  const firma = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, clave, new TextEncoder().encode(unsigned));
  return `${unsigned}.${base64url(firma)}`;
}

export async function enviarPushApns(
  tokens: string[],
  notification: { title: string; body: string },
  data?: Record<string, string>,
): Promise<{ configured: boolean; enviados: number; fallidos: number }> {
  const p8 = Deno.env.get("APNS_KEY_P8");
  const keyId = Deno.env.get("APNS_KEY_ID");
  const teamId = Deno.env.get("APNS_TEAM_ID");
  const configured = !!(p8 && keyId && teamId);
  if (!p8 || !keyId || !teamId || tokens.length === 0) {
    console.log(`[apns] ${configured ? "sin tokens" : "sin configurar"}: se omite el envío (${tokens.length} tokens)`);
    return { configured, enviados: 0, fallidos: 0 };
  }

  const jwt = await firmarJwt(p8, keyId, teamId);
  const cuerpo = JSON.stringify({ ...(data ?? {}), aps: { alert: notification, sound: "default" } });
  let enviados = 0;
  let fallidos = 0;

  for (const token of tokens) {
    let error = "";
    for (const servidor of SERVIDORES) {
      const res = await fetch(`${servidor}/3/device/${token}`, {
        method: "POST",
        headers: {
          authorization: `bearer ${jwt}`,
          "apns-topic": TOPIC,
          "apns-push-type": "alert",
          "apns-priority": "10",
        },
        body: cuerpo,
      });
      if (res.ok) {
        error = "";
        break;
      }
      error = `${res.status} ${await res.text()}`;
      // Solo se reintenta en el otro servidor si el token es de ese otro ambiente.
      if (!error.includes("BadDeviceToken")) break;
    }
    if (error) {
      fallidos++;
      console.error(`[apns] Error enviando a ${token.slice(0, 12)}...: ${error}`);
    } else {
      enviados++;
    }
  }

  return { configured: true, enviados, fallidos };
}
