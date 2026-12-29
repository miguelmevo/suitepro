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
      // Dos formas de llegar: el enlace web (solo del mismo ambiente que la app) o
      // "suitepro://", que usa el botón de la página cuando el correo abrió un navegador.
      const [base, datos] = url.split("#");
      if (base !== `${origenPublico()}/recuperar` && base !== "suitepro://recuperar") return;
      navigate(`/recuperar#${datos ?? ""}`, { replace: true });
    });
    return () => {
      void escucha.then((h) => h.remove());
    };
  }, [navigate]);

  return null;
}
