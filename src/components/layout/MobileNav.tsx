import { Receipt } from "lucide-react";
import { useAccesoRendiciones } from "@/hooks/useAccesoRendiciones";
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Menu,
  LogOut,
  CalendarDays,
  Home,
  FileText,
  Map,
  ArrowLeft,
  Megaphone,
  Calendar,
  MapPin,
  History,
  Settings,
  Users,
  UsersRound,
  UserCog,
  SlidersHorizontal,
  ChevronDown,
  BookOpen,
  BookUser,
  Building2,
  Radio,
  CalendarOff,
  UserCircle,
  ShoppingCart,
  Monitor,
  Smartphone
} from "lucide-react";
import { useAuthContext } from "@/contexts/AuthProvider";
import { usePermisos } from "@/hooks/usePermisos";
import { useCongregacion } from "@/contexts/CongregacionContext";
import { useIsMobile } from "@/hooks/use-mobile";
import { useIsTablet } from "@/hooks/use-tablet";
import { useForceDesktopView } from "@/contexts/ForceDesktopViewContext";
import { Button } from "@/components/ui/button";
import { useFontSize } from "@/hooks/useFontSize";
import { WhatsAppAyuda } from "@/components/shared/WhatsAppAyuda";
import { CampanaAvisos } from "@/components/layout/CampanaAvisos";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

interface MobileNavProps {
  nombreCongregacion?: string;
}

export function MobileNav({ nombreCongregacion }: MobileNavProps) {
  const [open, setOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const { label: fontLabel, cycle: cycleFontSize } = useFontSize();
  const [predicacionOpen, setPredicacionOpen] = useState(false);
  const [reunionOpen, setReunionOpen] = useState(false);
  const [configOpen, setConfigOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const currentPath = location.pathname;
  const isMobile = useIsMobile();
  const isTablet = useIsTablet();
  const { profile, signOut, roles } = useAuthContext();
  const { congregacionActual } = useCongregacion();
  const { canView } = usePermisos();
  const { forced: forzandoDesktop, toggle: toggleForzarDesktop } = useForceDesktopView();

  // Detección independiente del forzado (para no ocultar el propio botón al activarlo)
  const [esTactil, setEsTactil] = useState(false);
  useEffect(() => {
    setEsTactil(window.matchMedia?.("(pointer: coarse)").matches ?? false);
  }, []);
  const puedeForzarDesktop = esTactil && canView("ui_forzar_desktop");

  const isSuperAdmin = roles.includes("super_admin");
  const { puedeVer: puedeVerRendiciones } = useAccesoRendiciones();
  
  // Permission checks (granular + legacy fallback)
  const canViewPredicacion = canView("predicacion_programa") || canView("predicacion_puntos") || canView("predicacion_capitanes_lista") || canView("predicacion_carritos") || canView("predicacion_territorios") || canView("predicacion_historial");
  const canViewReunionPublica = canView("reunion_publica_programa") || canView("reunion_publica_lectores") || canView("reunion_publica_historial");
  const canViewConfig = canView("ajustes_general") || canView("ajustes_asignaciones") || canView("ajustes_vida_ministerio") || canView("ajustes_reunion_publica") || canView("ajustes_predicacion") || canView("ajustes_carritos") || canView("configuracion_grupos") || canView("configuracion_participantes") || canView("configuracion_dias_especiales") || canView("configuracion_usuarios");
  const canViewUsuarios = canView("configuracion_usuarios");
  const canViewTerritories = canView("predicacion_territorios");
  const canViewCongregaciones = isSuperAdmin;

  // Show back button logic
  const showBackButton = (() => {
    if (isMobile) {
      // Mobile: only on Territorios (if has access) and Programas del Mes
      if (currentPath === "/programas-del-mes") return true;
      if (currentPath === "/predicacion/territorios" && canViewTerritories) return true;
      return false;
    }
    if (isTablet) {
      if (currentPath === "/programas-del-mes") return true;
      if (currentPath === "/predicacion/territorios" && canViewTerritories) return true;
      return false;
    }
    return false;
  })();

  const handleSignOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    const codigo = congregacionActual?.codigo_publico;
    await signOut();
    setOpen(false);
    if (codigo) {
      navigate(`/?c=${encodeURIComponent(codigo)}`, { replace: true });
    }
    setIsSigningOut(false);
  };

  const handleNavigate = (url: string) => {
    navigate(url);
    setOpen(false);
  };

  const navButtonClass = (path: string) =>
    `w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors ${
      currentPath === path ? "bg-primary/10 text-primary font-medium" : "hover:bg-muted"
    }`;

  const subNavButtonClass = (path: string) =>
    `w-full flex items-center gap-3 px-3 py-2 pl-8 rounded-md text-sm transition-colors ${
      currentPath === path ? "bg-primary/10 text-primary font-medium" : "text-muted-foreground hover:bg-muted"
    }`;

  // Determine if we show expanded menus (tablet always, mobile only for privileged roles)
  const showFullMenus = isTablet && (canViewPredicacion || canViewReunionPublica);

  return (
    <header className="h-14 flex items-center justify-between border-b bg-background px-4 sticky top-0 z-50">
      <div className="flex items-center gap-2">
        {showBackButton && (
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 -ml-2"
            onClick={() => navigate("/")}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
        )}
        <CalendarDays className="h-5 w-5 text-primary" />
        <span className="font-display font-bold text-primary">
          {nombreCongregacion || "SUITEPRO"}
        </span>
      </div>

      <div className="flex items-center gap-1">
        <WhatsAppAyuda compacto />
        <CampanaAvisos />
        <Button
          variant="ghost"
          size="sm"
          className="h-8 px-2 text-xs font-bold text-muted-foreground"
          onClick={cycleFontSize}
          title="Cambiar tamaño de letra"
        >
          {fontLabel}
        </Button>

        <ThemeToggle className="h-8 w-8 text-muted-foreground" />

        {puedeForzarDesktop && (
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-foreground"
            onClick={toggleForzarDesktop}
            title={forzandoDesktop ? "Volver a vista móvil" : "Ver versión escritorio"}
            aria-label={forzandoDesktop ? "Volver a vista móvil" : "Ver versión escritorio"}
          >
            {forzandoDesktop ? <Smartphone className="h-4 w-4" /> : <Monitor className="h-4 w-4" />}
          </Button>
        )}

        {isMobile && profile && (
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
            onClick={handleSignOut}
            disabled={isSigningOut}
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        )}

        {/* En móvil ya no se muestra el menú hamburguesa: la navegación es vía BottomNav */}
        {isTablet && (
        <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon">
            <Menu className="h-5 w-5" />
          </Button>
        </SheetTrigger>
        <SheetContent side="right" className="w-[280px] p-0">
          <SheetHeader className="border-b p-4">
            <SheetTitle className="flex items-center gap-2 text-left">
              <CalendarDays className="h-5 w-5 text-primary" />
              <span>{nombreCongregacion || "SUITEPRO"}</span>
            </SheetTitle>
          </SheetHeader>
          
          <div className="flex flex-col h-[calc(100vh-80px)]">
            <nav className="flex-1 overflow-y-auto p-4 space-y-1">
              {/* Inicio - always visible */}
              <button onClick={() => handleNavigate("/")} className={navButtonClass("/")}>
                <Home className="h-4 w-4" />
                <span>Inicio</span>
              </button>
              
              {/* Programas del Mes - always visible */}
              <button onClick={() => handleNavigate("/programas-del-mes")} className={navButtonClass("/programas-del-mes")}>
                <FileText className="h-4 w-4" />
                <span>Programas del Mes</span>
              </button>

              {puedeVerRendiciones && (
                <button onClick={() => handleNavigate("/rendiciones")} className={navButtonClass("/rendiciones")}>
                  <Receipt className="h-4 w-4" />
                  <span>Rendiciones</span>
                </button>
              )}

              {/* Tablet: full menu hierarchy */}
              {showFullMenus && (
                <>
                  {/* Predicación */}
                  {canViewPredicacion && (
                  <div>
                    <button
                      onClick={() => setPredicacionOpen(!predicacionOpen)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm transition-colors ${
                        currentPath.startsWith("/predicacion") ? "bg-primary/10 text-primary font-medium" : "hover:bg-muted"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Megaphone className="h-4 w-4" />
                        <span>Predicación</span>
                      </div>
                      <ChevronDown className={`h-4 w-4 transition-transform ${predicacionOpen ? "rotate-180" : ""}`} />
                    </button>
                    {predicacionOpen && (
                      <div className="space-y-0.5 mt-0.5">
                        <button onClick={() => handleNavigate("/predicacion/programa")} className={subNavButtonClass("/predicacion/programa")}>
                          <Calendar className="h-4 w-4" />
                          <span>Programa Mensual PR</span>
                        </button>
                        <button onClick={() => handleNavigate("/predicacion/puntos")} className={subNavButtonClass("/predicacion/puntos")}>
                          <MapPin className="h-4 w-4" />
                          <span>Puntos de Encuentro</span>
                        </button>
                        {canView("predicacion_capitanes_lista") && (
                          <button onClick={() => handleNavigate("/predicacion/capitanes")} className={subNavButtonClass("/predicacion/capitanes")}>
                            <UserCog className="h-4 w-4" />
                            <span>Capitanes</span>
                          </button>
                        )}
                        <button onClick={() => handleNavigate("/predicacion/territorios")} className={subNavButtonClass("/predicacion/territorios")}>
                          <Map className="h-4 w-4" />
                          <span>Administrar Territorios</span>
                        </button>
                        <button onClick={() => handleNavigate("/predicacion/carritos")} className={subNavButtonClass("/predicacion/carritos")}>
                          <ShoppingCart className="h-4 w-4" />
                          <span>Carritos</span>
                        </button>
                        <button onClick={() => handleNavigate("/predicacion/historial")} className={subNavButtonClass("/predicacion/historial")}>
                          <History className="h-4 w-4" />
                          <span>Historial PR</span>
                        </button>
                      </div>
                    )}
                  </div>
                  )}

                  {/* Reunión Pública */}
                  {canViewReunionPublica && (
                  <div>
                    <button
                      onClick={() => setReunionOpen(!reunionOpen)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm transition-colors ${
                        currentPath.startsWith("/reunion-publica") ? "bg-primary/10 text-primary font-medium" : "hover:bg-muted"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <BookOpen className="h-4 w-4" />
                        <span>Reunión Pública</span>
                      </div>
                      <ChevronDown className={`h-4 w-4 transition-transform ${reunionOpen ? "rotate-180" : ""}`} />
                    </button>
                    {reunionOpen && (
                      <div className="space-y-0.5 mt-0.5">
                        <button onClick={() => handleNavigate("/reunion-publica/programa")} className={subNavButtonClass("/reunion-publica/programa")}>
                          <Calendar className="h-4 w-4" />
                          <span>Programa Mensual RP</span>
                        </button>
                        <button onClick={() => handleNavigate("/reunion-publica/lectores")} className={subNavButtonClass("/reunion-publica/lectores")}>
                          <BookUser className="h-4 w-4" />
                          <span>Lectores de Atalaya</span>
                        </button>
                      </div>
                    )}
                  </div>
                  )}

                  {/* Configuración */}
                  {canViewConfig && (
                    <div>
                      <button
                        onClick={() => setConfigOpen(!configOpen)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm transition-colors ${
                          currentPath.startsWith("/configuracion") ? "bg-primary/10 text-primary font-medium" : "hover:bg-muted"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <Settings className="h-4 w-4" />
                          <span>Configuración</span>
                        </div>
                        <ChevronDown className={`h-4 w-4 transition-transform ${configOpen ? "rotate-180" : ""}`} />
                      </button>
                      {configOpen && (
                        <div className="space-y-0.5 mt-0.5">
                          <button onClick={() => handleNavigate("/configuracion/ajustes")} className={subNavButtonClass("/configuracion/ajustes")}>
                            <SlidersHorizontal className="h-4 w-4" />
                            <span>Ajustes del Sistema</span>
                          </button>
                          <button onClick={() => handleNavigate("/configuracion/grupos-predicacion")} className={subNavButtonClass("/configuracion/grupos-predicacion")}>
                            <UsersRound className="h-4 w-4" />
                            <span>Grupos de Predicación</span>
                          </button>
                          <button onClick={() => handleNavigate("/configuracion/participantes")} className={subNavButtonClass("/configuracion/participantes")}>
                            <Users className="h-4 w-4" />
                            <span>Participantes</span>
                          </button>
                          <button onClick={() => handleNavigate("/configuracion/indisponibilidad")} className={subNavButtonClass("/configuracion/indisponibilidad")}>
                            <CalendarOff className="h-4 w-4" />
                            <span>Indisponibilidad</span>
                          </button>
                          {canViewUsuarios && (
                            <button onClick={() => handleNavigate("/configuracion/usuarios")} className={subNavButtonClass("/configuracion/usuarios")}>
                              <UserCog className="h-4 w-4" />
                              <span>Usuarios</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Congregaciones - super_admin only */}
                  {canViewCongregaciones && (
                    <button onClick={() => handleNavigate("/admin/congregaciones")} className={navButtonClass("/admin/congregaciones")}>
                      <Building2 className="h-4 w-4" />
                      <span>Congregaciones</span>
                    </button>
                  )}

                  {/* Sesiones - super_admin only */}
                  {canViewCongregaciones && (
                    <button onClick={() => handleNavigate("/admin/sesiones")} className={navButtonClass("/admin/sesiones")}>
                      <Radio className="h-4 w-4" />
                      <span>Sesiones</span>
                    </button>
                  )}
                </>
              )}
            </nav>

            <div className="border-t p-4 space-y-3">
              {profile && (
                <div className="text-sm">
                  <p className="font-medium truncate">
                    {profile.nombre} {profile.apellido}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">{profile.email}</p>
                </div>
              )}
              <div className="flex gap-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="flex-1"
                  onClick={() => handleNavigate("/configuracion/mi-cuenta")}
                >
                  <UserCircle className="h-4 w-4 mr-2" />
                  Mi Cuenta
                </Button>
                <ThemeToggle className="h-8 w-8 border rounded-md" />
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8 text-destructive border-destructive/40 hover:text-destructive hover:bg-destructive/10"
                  onClick={handleSignOut}
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>
        )}
      </div>
    </header>
  );
}
