import { useCallback, useRef, useState } from "react";

const MOBILE_BREAKPOINT = 768;

/**
 * Coordina un grupo de tarjetas colapsables como acordeón: al abrir una a mano se
 * cierran las demás, tanto en desktop como en móvil/tablet. Por defecto arranca abierta
 * la tarjeta indicada en desktop, y todas cerradas en móvil/tablet — salvo que se pase
 * `openOnMobileToo`, en cuyo caso también arranca abierta en móvil.
 *
 * `abrirPorDefecto` permite arrancar con varias abiertas (p. ej. Predicación y la
 * reunión de hoy); solo actúa si la persona todavía no abrió ni cerró ninguna.
 */
export function useAccordionCards(defaultOpenId: string | null = null, openOnMobileToo = false) {
  const [openIds, setOpenIds] = useState<string[]>(() => {
    if (!openOnMobileToo && typeof window !== "undefined" && window.innerWidth < MOBILE_BREAKPOINT) return [];
    return defaultOpenId ? [defaultOpenId] : [];
  });
  const tocadoPorUsuario = useRef(false);

  const toggle = useCallback((id: string) => {
    tocadoPorUsuario.current = true;
    setOpenIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [id]));
  }, []);

  const abrirPorDefecto = useCallback((ids: string[]) => {
    if (!tocadoPorUsuario.current) setOpenIds(ids);
  }, []);

  const isOpen = useCallback((id: string) => openIds.includes(id), [openIds]);

  return { isOpen, toggle, abrirPorDefecto };
}
