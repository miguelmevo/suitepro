import { Capacitor } from "@capacitor/core";
import { SplashScreen } from "@capacitor/splash-screen";

/** true solo en la app instalada (iOS / Android); en la web siempre false. */
export const esApp = Capacitor.isNativePlatform();

/**
 * Dirección web para enlaces que otra persona va a abrir. Dentro de la app,
 * window.location.origin es interna (capacitor://localhost) y no sirve.
 */
export function origenPublico(): string {
  if (!esApp) return typeof window === "undefined" ? "" : window.location.origin;
  const esDev = String(import.meta.env.VITE_SUPABASE_URL ?? "").includes("sfgnveuwitsaiflqjdsc");
  return esDev ? "https://dev.suitepro.org" : "https://www.suitepro.org";
}

/** Permite dibujar bajo el reloj y reservar ese espacio (ver index.css). */
export function prepararPantallaApp() {
  if (!esApp) return;
  // El viewport-fit=cover lo agrega ForceDesktopViewContext, que escribe esa etiqueta.
  document.documentElement.classList.add("app-nativa");
}

/** Quita la pantalla de carga cuando la app ya dibujó su primera pantalla. */
export function ocultarPantallaCarga() {
  if (!esApp) return;
  requestAnimationFrame(() => setTimeout(() => void SplashScreen.hide(), 300));
}
