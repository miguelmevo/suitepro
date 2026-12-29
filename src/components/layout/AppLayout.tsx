import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "./AppSidebar";
import { MobileNav } from "./MobileNav";
import { ScrollToTopButton } from "./ScrollToTopButton";
import { BannerImpersonacion } from "./BannerImpersonacion";
import { useConfiguracionSistema } from "@/hooks/useConfiguracionSistema";
import { useIsMobile } from "@/hooks/use-mobile";
import { useIsTablet } from "@/hooks/use-tablet";
import { useForceDesktopView } from "@/contexts/ForceDesktopViewContext";
import { useCongregacion } from "@/contexts/CongregacionContext";
import { useUserPresenceTracker } from "@/hooks/useUserPresence";
import { CampanaAvisos } from "./CampanaAvisos";
import { ConsentimientoDialog } from "@/components/legal/ConsentimientoDialog";
import { WhatsAppAyuda } from "@/components/shared/WhatsAppAyuda";
import { Copy, Check, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { origenPublico } from "@/lib/appNativa";

interface AppLayoutProps {
  children: React.ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const { getConfigValue, isLoading } = useConfiguracionSistema("general");
  const { congregacionActual } = useCongregacion();
  useUserPresenceTracker();
  const isMobile = useIsMobile();
  const isTablet = useIsTablet();
  const { forced: forzandoDesktop, toggle: toggleForzarDesktop } = useForceDesktopView();
  const [copied, setCopied] = useState(false);
  const mobileScrollRef = useRef<HTMLElement>(null);
  const desktopScrollRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    if (!sessionStorage.getItem("roles-cambiaron")) return;
    sessionStorage.removeItem("roles-cambiaron");
    toast.success("Tus roles cambiaron");
  }, []);

  const nombreCongregacionValue = getConfigValue("nombre_congregacion");
  const nombreCongregacion = nombreCongregacionValue && typeof nombreCongregacionValue === 'object' && nombreCongregacionValue.nombre 
    ? nombreCongregacionValue.nombre 
    : (typeof nombreCongregacionValue === 'string' ? nombreCongregacionValue : undefined);

  const congregacionUrl = congregacionActual?.codigo_publico
    ? `${origenPublico()}/?c=${congregacionActual.codigo_publico}`
    : null;

  const handleCopyUrl = async () => {
    if (!congregacionUrl) return;
    try {
      await navigator.clipboard.writeText(congregacionUrl);
      setCopied(true);
      toast.success("URL copiada al portapapeles");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Error al copiar la URL");
    }
  };

  if (isMobile || isTablet) {
    return (
      <div
        className="h-screen flex flex-col w-full"
        style={{ paddingBottom: "calc(4rem + env(safe-area-inset-bottom))" }}
      >
        <MobileNav nombreCongregacion={nombreCongregacion} />
        <main ref={mobileScrollRef} className="flex-1 min-h-0 p-4 overflow-auto">
          {children}
        </main>
        <ScrollToTopButton targetRef={mobileScrollRef} mobileOffset />
        <BannerImpersonacion />
        <ConsentimientoDialog />
      </div>
    );
  }

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full overflow-hidden">
        <AppSidebar />
        <main className="flex-1 min-w-0 flex flex-col">
          <header className="h-auto min-h-12 flex items-center justify-end gap-3 border-b bg-background px-4 py-2">
            {forzandoDesktop && (
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 h-7 text-xs shrink-0"
                onClick={toggleForzarDesktop}
              >
                <Smartphone className="h-3.5 w-3.5" />
                Volver a vista móvil
              </Button>
            )}
            {!isLoading && (nombreCongregacion || congregacionUrl) && (
              <div className="flex flex-col items-end gap-0.5">
                {nombreCongregacion && (
                  <span className="text-base font-bold text-primary">{nombreCongregacion}</span>
                )}
                {congregacionUrl && (
                  <button
                    onClick={handleCopyUrl}
                    className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                    title={congregacionUrl}
                  >
                    <span>Compartir URL</span>
                    {copied ? (
                      <Check className="h-3.5 w-3.5 text-green-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
              </div>
            )}
            <CampanaAvisos />
          </header>
          <div ref={desktopScrollRef} className="flex-1 min-w-0 p-6 overflow-auto">
            {children}
          </div>
        </main>
        <ScrollToTopButton targetRef={desktopScrollRef} />
        <WhatsAppAyuda />
        <BannerImpersonacion />
        <ConsentimientoDialog />
      </div>
    </SidebarProvider>
  );
}