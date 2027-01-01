import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { Capacitor } from "@capacitor/core";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuthContext } from "@/contexts/AuthProvider";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { CongregacionProvider, useCongregacion } from "@/contexts/CongregacionContext";
import { ForceDesktopViewProvider } from "@/contexts/ForceDesktopViewContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppLayout } from "@/components/layout/AppLayout";
import { Loader2 } from "lucide-react";

import Inicio from "./pages/Inicio";
import InicioPublico from "./pages/InicioPublico";
import InicioPublicoVarones from "./pages/InicioPublicoVarones";
import ProgramasDelMes from "./pages/ProgramasDelMes";
import Auth from "./pages/Auth";
import ProgramaMensual from "./pages/predicacion/ProgramaMensual";
import PuntosEncuentro from "./pages/predicacion/PuntosEncuentro";

import Territorios from "./pages/predicacion/Territorios";
import Historial from "./pages/predicacion/Historial";
import Carritos from "./pages/predicacion/Carritos";
import Capitanes from "./pages/predicacion/Capitanes";

import Participantes from "./pages/configuracion/Participantes";
import { PaginaLegal } from "./pages/legal/PaginaLegal";
import { EliminarCuenta } from "./pages/legal/EliminarCuenta";
import Usuarios from "./pages/configuracion/Usuarios";
import AjustesSistema from "./pages/configuracion/AjustesSistema";
import GruposPredicacion from "./pages/configuracion/GruposPredicacion";
import MiCuenta from "./pages/configuracion/MiCuenta";
import IndisponibilidadGeneral from "./pages/configuracion/IndisponibilidadGeneral";

import Congregaciones from "./pages/admin/Congregaciones";
import Sesiones from "./pages/admin/Sesiones";
import PlantillasVidaMinisterio from "./pages/admin/PlantillasVidaMinisterio";
import LectoresEbc from "./pages/vida-y-ministerio/LectoresEbc";
import HistorialVidaMinisterioPage from "./pages/vida-y-ministerio/Historial";
import TerritorioDetalle from "./pages/TerritorioDetalle";
import TerritorioCorto from "./pages/TerritorioCorto";
import SeleccionCongregacion from "./pages/SeleccionCongregacion";
import NotFound from "./pages/NotFound";
import RegistroExitoso from "./pages/RegistroExitoso";
import ProgramaReunionPublica from "./pages/reunion-publica/ProgramaReunionPublica";
import HistorialReunionPublicaPage from "./pages/reunion-publica/HistorialReunionPublicaPage";
import LectoresAtalaya from "./pages/reunion-publica/LectoresAtalaya";
import InstalarApp from "./pages/InstalarApp";
import { esApp } from "@/lib/appNativa";
import { EnlacesApp } from "@/components/EnlacesApp";
import ListaVidaMinisterio from "./pages/vida-y-ministerio/Lista";
import EditorVidaMinisterio from "./pages/vida-y-ministerio/Editor";
import TodasLasSemanasVidaMinisterio from "./pages/vida-y-ministerio/TodasLasSemanas";
import ProgramaAsignacionesServicio from "./pages/asignaciones-servicio/ProgramaAsignacionesServicio";
import Onboarding from "./pages/Onboarding";
import TerritoriosPublico from "./pages/TerritoriosPublico";
import { BottomNav } from "@/components/layout/BottomNav";

const queryClient = new QueryClient();

// Gate para la ruta "/" — si no hay sesión, muestra Inicio público (con ?c=).
function HomeGate() {
  const { user, loading } = useAuthContext();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // Sin sesión → vista pública (validará el ?c=). La app instalada se abre sin
  // enlace de congregación, así que va directo al inicio de sesión.
  if (!user) {
    if (Capacitor.isNativePlatform() && !new URLSearchParams(window.location.search).get("c")) {
      return <Navigate to="/auth" replace />;
    }
    return <InicioPublico />;
  }

  // Con sesión → app normal
  return (
    <ProtectedRoute>
      <AppLayout>
        <Inicio />
      </AppLayout>
    </ProtectedRoute>
  );
}

/**
 * Territorios sigue siendo público (enlaces compartidos, acceso con ?c=), pero
 * con sesión se muestra dentro del layout para no perder el menú lateral: es
 * una opción fija del menú, no una pantalla suelta.
 */
function TerritoriosGate() {
  const { user, loading } = useAuthContext();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return <TerritoriosPublico />;
  }

  return (
    <ProtectedRoute>
      <AppLayout>
        <TerritoriosPublico embedded />
      </AppLayout>
    </ProtectedRoute>
  );
}

// Wrapper component to handle super_admin congregation selection
function AppRoutes() {
  const { requiresSelection, cambiarCongregacion, isLoading } = useCongregacion();
  const { user } = useAuthContext();
  usePushNotifications(user?.id);

  // If super_admin needs to select a congregation, show selection screen
  if (requiresSelection && !isLoading) {
    return <SeleccionCongregacion onSelect={cambiarCongregacion} />;
  }

  return (
    <>
    <Routes>
      {/* Página pública: listado de territorios. Con :territorioId abre además
          la ficha al lado (escritorio), manteniendo el enlace compartible. */}
      <Route path="/territorios" element={<TerritoriosGate />} />
      <Route path="/territorios/:territorioId" element={<TerritoriosGate />} />

      {/* Página pública para varones: incluye Asignación de Departamentos */}
      <Route path="/varones" element={<InicioPublicoVarones />} />

      {/* Página pública de territorio */}
      <Route path="/territorio/:territorioId" element={<TerritorioDetalle />} />
      {/* Enlace corto del mensaje de WhatsApp: /t/<código>/<número> */}
      <Route path="/t/:codigo/:numero" element={<TerritorioCorto />} />
      
      {/* Página de instalación PWA */}
      {/* En la app instalada no existe: menciona otras plataformas (norma 2.3.10 de Apple). */}
      <Route path="/install" element={esApp ? <Navigate to="/" replace /> : <InstalarApp />} />
      <Route path="/privacidad" element={<PaginaLegal tipo="privacidad" />} />
      <Route path="/terminos" element={<PaginaLegal tipo="terminos" />} />
      <Route path="/eliminar-cuenta" element={<EliminarCuenta />} />
      
      <Route path="/auth" element={<Auth />} />
      {/* Enlace del correo de recuperación; en el teléfono abre la app. */}
      <Route path="/recuperar" element={<Auth key="recuperar" />} />
      <Route path="/registro-exitoso" element={<RegistroExitoso />} />

      {/* Onboarding (sin AppLayout, sin redirect loop) */}
      <Route
        path="/onboarding"
        element={
          <ProtectedRoute skipOnboardingRedirect>
            <Onboarding />
          </ProtectedRoute>
        }
      />

      {/* Home: pública sin sesión, app con sesión */}
      <Route path="/" element={<HomeGate />} />

      {/* App protegida */}
      <Route
        path="/*"
        element={
          <ProtectedRoute>
            <AppLayout>
              <Routes>
                <Route path="/programas-del-mes" element={<ProgramasDelMes />} />

                {/* Predicación */}
                <Route
                  path="/predicacion/programa"
                  element={
                    <ProtectedRoute requiredPermission={{ modulo: "predicacion_programa" }}>
                      <ProgramaMensual />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/predicacion/puntos"
                  element={
                    <ProtectedRoute requiredPermission={{ modulo: "predicacion_puntos" }}>
                      <PuntosEncuentro />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/predicacion/territorios"
                  element={
                    <ProtectedRoute requiredPermission={{ modulo: "predicacion_territorios" }}>
                      <Territorios />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/predicacion/historial"
                  element={
                    <ProtectedRoute requiredPermission={{ modulo: "predicacion_historial" }}>
                      <Historial />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/predicacion/capitanes"
                  element={<Capitanes />}
                />
                <Route
                  path="/predicacion/carritos"
                  element={
                    <ProtectedRoute requiredPermission={{ modulo: "predicacion_carritos" }}>
                      <Carritos />
                    </ProtectedRoute>
                  }
                />

                {/* Reunión Pública */}
                <Route
                  path="/reunion-publica/programa"
                  element={
                    <ProtectedRoute requiredPermission={{ modulo: "reunion_publica_programa" }}>
                      <ProgramaReunionPublica />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/reunion-publica/lectores"
                  element={
                    <ProtectedRoute requiredPermission={{ modulo: "reunion_publica_lectores" }}>
                      <LectoresAtalaya />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/reunion-publica/historial"
                  element={
                    <ProtectedRoute requiredPermission={{ modulo: "reunion_publica_historial" }}>
                      <HistorialReunionPublicaPage />
                    </ProtectedRoute>
                  }
                />

                {/* Vida y Ministerio */}
                <Route
                  path="/vida-y-ministerio"
                  element={
                    <ProtectedRoute requiredPermission={{ modulo: "vym_programa" }}>
                      <ListaVidaMinisterio />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/vida-y-ministerio/historial"
                  element={
                    <ProtectedRoute requiredPermission={{ modulo: "vym_historial" }}>
                      <HistorialVidaMinisterioPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/vida-y-ministerio/todas-las-semanas"
                  element={
                    <ProtectedRoute requiredPermission={{ modulo: "vym_programa" }}>
                      <TodasLasSemanasVidaMinisterio />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/vida-y-ministerio/:fecha"
                  element={
                    <ProtectedRoute requiredPermission={{ modulo: "vym_programa" }}>
                      <EditorVidaMinisterio />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/vida-y-ministerio-lectores-ebc"
                  element={
                    <ProtectedRoute requiredPermission={{ modulo: "vym_lectores_ebc" }}>
                      <LectoresEbc />
                    </ProtectedRoute>
                  }
                />

                {/* Asignaciones de Servicio */}
                <Route
                  path="/asignaciones-servicio"
                  element={
                    <ProtectedRoute requiredPermission={{ modulo: "asignaciones_servicio" }}>
                      <ProgramaAsignacionesServicio />
                    </ProtectedRoute>
                  }
                />

                {/* Configuración */}
                <Route
                  path="/configuracion/participantes"
                  element={
                    <ProtectedRoute requiredPermission={{ modulo: "configuracion_participantes" }}>
                      <Participantes />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/configuracion/usuarios"
                  element={
                    <ProtectedRoute requiredPermission={{ modulo: "configuracion_usuarios" }}>
                      <Usuarios />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/configuracion/ajustes"
                  element={
                    <ProtectedRoute requiredPermission={{ modulo: ["ajustes_general","ajustes_asignaciones","ajustes_vida_ministerio","ajustes_reunion_publica","ajustes_predicacion","ajustes_carritos"] }}>
                      <AjustesSistema />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/configuracion/grupos-predicacion"
                  element={
                    <ProtectedRoute requiredPermission={{ modulo: "configuracion_grupos" }}>
                      <GruposPredicacion />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/configuracion/mi-cuenta"
                  element={
                    <ProtectedRoute>
                      <MiCuenta />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/configuracion/indisponibilidad"
                  element={
                    <ProtectedRoute requiredPermission={{ modulo: "configuracion_dias_especiales" }}>
                      <IndisponibilidadGeneral />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/congregaciones"
                  element={
                    <ProtectedRoute>
                      <Congregaciones />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/sesiones"
                  element={
                    <ProtectedRoute requiredRoles={["super_admin"]}>
                      <Sesiones />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/plantillas-vym"
                  element={
                    <ProtectedRoute requiredRoles={["super_admin"]}>
                      <PlantillasVidaMinisterio />
                    </ProtectedRoute>
                  }
                />



                <Route path="*" element={<NotFound />} />
              </Routes>
            </AppLayout>
          </ProtectedRoute>
        }
      />
    </Routes>
    <BottomNav />
    </>
  );
}

const App = () => (
  <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <ForceDesktopViewProvider>
        <BrowserRouter>
          <AuthProvider>
            <CongregacionProvider>
              <EnlacesApp />
              <AppRoutes />
            </CongregacionProvider>
          </AuthProvider>
        </BrowserRouter>
      </ForceDesktopViewProvider>
    </TooltipProvider>
  </QueryClientProvider>
  </ThemeProvider>
);

export default App;
