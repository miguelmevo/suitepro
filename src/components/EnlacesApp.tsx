import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { App } from "@capacitor/app";
import { esApp, origenPublico } from "@/lib/appNativa";

/** En la app instalada, abre la pantalla que corresponde al enlace que se tocó (p. ej. en un correo). */
export function EnlacesApp() {
  const navigate = useNavigate();

  useEffect(() => {
    if (!esApp) return;
    const escucha = App.addListener("appUrlOpen", ({ url }) => {
      const enlace = new URL(url);
      // Solo enlaces del mismo ambiente que la app (pruebas o real).
      if (enlace.origin !== origenPublico() || enlace.pathname !== "/recuperar") return;
      navigate(`/recuperar${enlace.hash}`, { replace: true });
    });
    return () => {
      void escucha.then((h) => h.remove());
    };
  }, [navigate]);

  return null;
}
