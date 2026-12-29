import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { registerPwa } from "./pwa-register";
import { ocultarPantallaCarga, prepararPantallaApp } from "./lib/appNativa";


// Normaliza rutas con doble "//" (ej: "/" + "/auth") antes de que React Router inicialice.
// Esto evita 404 internos y, sobre todo, que se pierda el query param ?slug.
(() => {
  const { pathname, search, hash } = window.location;
  const normalizedPathname = pathname.replace(/\/{2,}/g, "/");
  if (normalizedPathname !== pathname) {
    window.history.replaceState(null, "", `${normalizedPathname}${search}${hash}`);
  }
})();

prepararPantallaApp();

createRoot(document.getElementById("root")!).render(<App />);
ocultarPantallaCarga();

registerPwa();


