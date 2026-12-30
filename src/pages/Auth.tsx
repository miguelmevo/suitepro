import { useState, useEffect, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { tomarVolverTrasLogin } from "@/lib/volverTrasLogin";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useAuthContext } from "@/contexts/AuthProvider";
import { ColorSelector } from "@/components/congregaciones/ColorSelector";
import { useCongregacionBySlug } from "@/hooks/useCongregacionBySlug";
import {
  signInSchema,
  resetPasswordSchema,
  SignInFormData,
  ResetPasswordFormData,
} from "@/lib/validations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { CodigoRecuperacion } from "@/components/auth/CodigoRecuperacion";
import iconoAzul from "@/assets/icono-app.png";
import iconoNaranja from "@/assets/icono-app-dev.png";
import { Loader2, Globe, Check, AlertCircle, Building2, ArrowLeft } from "lucide-react";
import { PasswordInput } from "@/components/ui/password-input";
import { supabase } from "@/integrations/supabase/client";
import { CampoTelefono } from "@/components/shared/CampoTelefono";
import { errorTelefono } from "@/lib/telefono";
import { useToast } from "@/hooks/use-toast";
import { WhatsAppAyuda } from "@/components/shared/WhatsAppAyuda";
import { esApp, esDesarrollo, origenPublico } from "@/lib/appNativa";

// Naranja en pruebas para no confundirlo con el sistema real.
const iconoApp = esDesarrollo ? iconoNaranja : iconoAzul;
import { cn } from "@/lib/utils";
import { applyColorTheme, resetColorTheme } from "@/lib/congregation-colors";
import { consentimientoObligatorioEfectivo } from "@/lib/consentimiento";
import { EnlaceLegal } from "@/components/legal/EnlaceLegal";

// Password validation relaxed - only minimum 5 characters required

// Schema para registro (con opción de congregación)
const signUpSchema = z.object({
  nombre: z.string().min(2, "El nombre debe tener al menos 2 caracteres"),
  apellido: z.string().min(2, "El apellido debe tener al menos 2 caracteres"),
  email: z.string().email("Ingresa un correo válido"),
  password: z.string().min(6, "La contraseña debe tener al menos 6 caracteres"),
  confirmPassword: z.string().min(1, "Confirma tu contraseña"),
  celular: z.string().superRefine((valor, ctx) => {
    const error = valor ? errorTelefono(valor) : "Ingresa tu celular";
    if (error) ctx.addIssue({ code: z.ZodIssueCode.custom, message: error });
  }),
  // Obligatorias solo si la congregación exige el consentimiento (se valida al enviar y con el botón).
  aceptaTerminos: z.boolean().default(false),
  autoriza: z.boolean().default(false),
  crearCongregacion: z.boolean().default(false),
  congregacionNombre: z.string().optional(),
  urlPrivada: z.boolean().default(false),
  colorPrimario: z.string().default("blue"),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Las contraseñas no coinciden",
  path: ["confirmPassword"],
}).refine((data) => {
  // Si quiere crear congregación, el nombre es obligatorio
  if (data.crearCongregacion && (!data.congregacionNombre || data.congregacionNombre.length < 2)) {
    return false;
  }
  return true;
}, {
  message: "El nombre de la congregación es requerido",
  path: ["congregacionNombre"],
});

type SignUpFormData = z.infer<typeof signUpSchema>;

// La app instalada muestra el acceso a pantalla completa; la web sigue igual.
const CAMPOS_APP = "[&_input]:h-12 [&_input]:rounded-xl [&_input]:text-base [&_button[type=submit]]:h-12 [&_button[type=submit]]:rounded-xl [&_button[type=submit]]:text-base [&_button[type=submit]]:font-semibold";

export default function Auth() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading: authLoading, signIn } = useAuthContext();
  const { congregacion, isLoading: slugLoading, error: slugError, isDominioPrincipal, codigo } = useCongregacionBySlug();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState("signin");
  const [nombreDuplicado, setNombreDuplicado] = useState(false);
  const [verificandoNombre, setVerificandoNombre] = useState(false);
  const [isRecoveryMode, setIsRecoveryMode] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");

  // La página de acceso/registro toma los colores de la congregación del enlace.
  // Si no hay congregación (alta de una congregación nueva), se queda el azul por defecto.
  useEffect(() => {
    if (congregacion?.color_primario) {
      applyColorTheme(congregacion.color_primario);
    }
    return () => resetColorTheme();
  }, [congregacion?.color_primario]);

  // Llegada desde el botón del correo: /recuperar#correo=...&codigo=...
  const enlaceRecuperacion = useMemo(() => {
    if (location.pathname !== "/recuperar") return null;
    const datos = new URLSearchParams(location.hash.slice(1));
    const correo = datos.get("correo");
    const codigo = datos.get("codigo");
    return correo && codigo ? { correo, codigo } : null;
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (enlaceRecuperacion) setActiveTab("reset");
  }, [enlaceRecuperacion]);

  // Listen for PASSWORD_RECOVERY event
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setIsRecoveryMode(true);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  const buildAuthUrl = (codigo?: string) => {
    const url = new URL("/auth", window.location.origin);
    if (codigo) url.searchParams.set("c", codigo);
    return url.toString();
  };

  const signInForm = useForm<SignInFormData>({
    resolver: zodResolver(signInSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const signUpForm = useForm<SignUpFormData>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      email: "",
      password: "",
      confirmPassword: "",
      nombre: "",
      apellido: "",
      celular: "",
      aceptaTerminos: false,
      autoriza: false,
      crearCongregacion: false,
      congregacionNombre: "",
      urlPrivada: false,
      colorPrimario: "blue",
    },
  });

  const resetPasswordForm = useForm<ResetPasswordFormData>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      email: "",
    },
  });

  const crearCongregacion = signUpForm.watch("crearCongregacion");
  // ¿La congregación del enlace exige el consentimiento? (configuración pública). Una congregación
  // nueva, o mientras se consulta, se considera obligatoria.
  const [cfgConsentimiento, setCfgConsentimiento] = useState<{ cargado: boolean; obligatorio?: boolean }>({ cargado: false });
  useEffect(() => {
    if (!congregacion?.id) {
      setCfgConsentimiento({ cargado: true, obligatorio: undefined });
      return;
    }
    let cancelado = false;
    setCfgConsentimiento({ cargado: false });
    // Función pública: devuelve solo si la congregación exige el consentimiento (la tabla de
    // configuración no es legible sin sesión).
    (supabase as any)
      .rpc("get_consentimiento_obligatorio_publico", { _congregacion_id: congregacion.id })
      .then(({ data }: { data: boolean | null }) => {
        if (!cancelado) setCfgConsentimiento({ cargado: true, obligatorio: data === true });
      });
    return () => {
      cancelado = true;
    };
  }, [congregacion?.id]);
  // Por defecto NO es obligatorio; solo lo es si la congregación del enlace lo activó.
  const consentimientoObligatorio =
    crearCongregacion || !congregacion
      ? false
      : consentimientoObligatorioEfectivo(cfgConsentimiento.obligatorio);
  const configConsentimientoPendiente = !!congregacion && !crearCongregacion && !cfgConsentimiento.cargado;
  // Aviso informativo (congregación sin consentimiento obligatorio) antes de crear la cuenta.
  const [avisoConsentimiento, setAvisoConsentimiento] = useState<SignUpFormData | null>(null);
  const aceptaTerminosMarcado = signUpForm.watch("aceptaTerminos");
  const autorizaMarcado = signUpForm.watch("autoriza");
  const faltaConsentimiento = consentimientoObligatorio && !(aceptaTerminosMarcado && autorizaMarcado);
  const congregacionNombre = signUpForm.watch("congregacionNombre");

  // Verificar nombre duplicado usando RPC (accesible sin autenticación)
  useEffect(() => {
    if (!crearCongregacion || !congregacionNombre || congregacionNombre.trim().length < 2) {
      setNombreDuplicado(false);
      return;
    }

    const timeoutId = setTimeout(async () => {
      setVerificandoNombre(true);
      try {
        // Usar función RPC que es accesible sin autenticación
        const { data, error } = await supabase.rpc("check_congregation_name_exists", {
          _nombre: congregacionNombre.trim()
        });
        
        if (error) {
          console.error("Error verificando nombre:", error);
          setNombreDuplicado(false);
        } else {
          setNombreDuplicado(data === true);
        }
      } catch (err) {
        console.error("Error verificando nombre:", err);
        setNombreDuplicado(false);
      }
      setVerificandoNombre(false);
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [congregacionNombre, crearCongregacion]);

  // Redirigir si ya está autenticado (pero no interrumpir flujos de signup ni recovery)
  useEffect(() => {
    if (user && !authLoading && !isSubmitting && !isRecoveryMode && !enlaceRecuperacion) {
      // Vuelve a la página desde la que se pidió iniciar sesión (p. ej. el enlace
      // de un territorio); si no hay ninguna, al inicio.
      const from = (location.state as { from?: { pathname: string; search?: string } } | null)?.from;
      const destino = tomarVolverTrasLogin() ?? (from ? `${from.pathname}${from.search ?? ""}` : null);
      navigate(destino ?? "/", { replace: true });
    }
  }, [user, authLoading, isSubmitting, isRecoveryMode, enlaceRecuperacion, navigate, location.state]);

  const handleChangePassword = async () => {
    setPasswordError("");
    if (newPassword.length < 6) {
      setPasswordError("La contraseña debe tener al menos 6 caracteres");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError("Las contraseñas no coinciden");
      return;
    }
    setIsSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        toast({
          title: "Error",
          description: error.message || "No se pudo cambiar la contraseña",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Contraseña actualizada",
          description: "Tu contraseña ha sido cambiada exitosamente.",
        });
        setIsRecoveryMode(false);
        navigate("/");
      }
    } catch {
      toast({
        title: "Error",
        description: "Ocurrió un error inesperado.",
        variant: "destructive",
      });
    }
    setIsSubmitting(false);
  };

  const handleSignIn = async (data: SignInFormData) => {
    setIsSubmitting(true);
    const { error } = await signIn(data.email, data.password);
    setIsSubmitting(false);

    // Redirect is handled by the "user" effect below.
    if (!error) return;
  };

  // En la app: correo al que se envió el código (muestra la pantalla para escribirlo).
  const [correoCodigo, setCorreoCodigo] = useState("");

  const handleResetPassword = async (data: ResetPasswordFormData) => {
    setIsSubmitting(true);
    try {
      const { error } = await supabase.functions.invoke("forgot-password", {
        body: { email: data.email, conCodigo: esApp },
      });

      if (error) {
        toast({
          title: "Error",
          description: "No se pudo enviar el correo. Intenta nuevamente.",
          variant: "destructive",
        });
      } else if (esApp) {
        setCorreoCodigo(data.email);
      } else {
        toast({
          title: "Correo enviado",
          description: "Si tu correo está registrado, recibirás un enlace para restablecer tu contraseña.",
        });
        setActiveTab("signin");
      }
    } catch {
      toast({
        title: "Error",
        description: "Ocurrió un error inesperado. Intenta nuevamente.",
        variant: "destructive",
      });
    }
    setIsSubmitting(false);
  };

  const handleSignUp = async (data: SignUpFormData, avisoConfirmado = false) => {
    // Sin consentimiento obligatorio y sin haber marcado ambas casillas: primero un aviso informativo; al "Continuar" se crea la cuenta.
    if (!consentimientoObligatorio && !avisoConfirmado && !(data.aceptaTerminos && data.autoriza)) {
      setAvisoConsentimiento(data);
      return;
    }
    if (consentimientoObligatorio && !(data.aceptaTerminos && data.autoriza)) {
      toast({
        title: "Falta tu aceptación",
        description: "Para crear tu cuenta debes aceptar los Términos de Uso y autorizar el tratamiento de tus datos.",
        variant: "destructive",
      });
      return;
    }
    // Validar duplicado si está creando congregación
    if (data.crearCongregacion && nombreDuplicado) {
      toast({
        title: "Error",
        description: "Ya existe una congregación con ese nombre",
        variant: "destructive",
      });
      return;
    }

    // En subdominio, debe existir la congregación
    if (!isDominioPrincipal && !congregacion) {
      toast({
        title: "Error",
        description: "No se pudo identificar la congregación",
        variant: "destructive",
      });
      return;
    }

    // En dominio principal sin crear congregación, no permitir
    if (isDominioPrincipal && !data.crearCongregacion) {
      toast({
        title: "Error",
        description: "Debes crear una congregación para registrarte desde el dominio principal.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    
    try {
      // Usar función de backend transaccional para registro atómico
      const { data: result, error } = await supabase.functions.invoke("register-with-congregation", {
        body: {
          email: data.email,
          password: data.password,
          nombre: data.nombre,
          apellido: data.apellido,
          celular: data.celular,
          aceptaTerminos: data.aceptaTerminos,
          autoriza: data.autoriza,
          crearCongregacion: isDominioPrincipal && data.crearCongregacion,
          congregacionNombre: data.congregacionNombre,
          urlPrivada: data.urlPrivada,
          colorPrimario: data.colorPrimario,
          congregacionId: !isDominioPrincipal && congregacion ? congregacion.id : undefined,
        },
      });

      if (error) {
        console.error("Error en registro:", error);

        // Cuando la función devuelve HTTP != 2xx, supabase-js a veces no entrega el body en `data`.
        // Intentar extraer un mensaje útil desde el body de la respuesta.
        let errorMessage = error.message || "Ocurrió un error durante el registro";

        if (result?.message) {
          errorMessage = result.message;
        } else {
          try {
            const ctx = (error as any)?.context;
            if (ctx && typeof ctx.json === "function") {
              const body = await ctx.json();
              if (body?.message) errorMessage = body.message;
            }
          } catch {
            // ignore
          }
        }

        toast({
          title: "Error al registrarse",
          description: errorMessage,
          variant: "destructive",
        });
        setIsSubmitting(false);
        return;
      }

      if (result?.error) {
        console.error("Error en registro:", result.error);
        let message = result.message || "Ocurrió un error durante el registro";
        
        // Mensajes amigables para errores conocidos
        if (result.error === "congregation_exists") {
          message = "Ya existe una congregación con ese nombre";
        } else if (result.error === "auth_error" && result.message?.includes("registrado")) {
          message = "Este correo ya está registrado. Intenta iniciar sesión.";
        }
        
        toast({
          title: "Error al registrarse",
          description: message,
          variant: "destructive",
        });
        setIsSubmitting(false);
        return;
      }

      // CASO A: pidió una congregación nueva - queda a la espera de aprobación
      if (result.isAdmin && result.slug) {
        setIsSubmitting(false);
        navigate("/registro-exitoso", { state: { nuevaCongregacion: true } });
        return;
      }

      // CASO B: Se unió a congregación existente - mostrar página de aprobación pendiente
      setIsSubmitting(false);
      navigate("/registro-exitoso");
      
    } catch (error) {
      console.error("Error en registro:", error);
      toast({
        title: "Error al registrarse",
        description: "Ocurrió un error inesperado. Por favor intenta de nuevo.",
        variant: "destructive",
      });
      setIsSubmitting(false);
    }
  };

  // Loading state
  if (authLoading || slugLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // Recovery mode: show change password form
  if (isRecoveryMode) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-secondary to-muted p-4">
        <Card className="w-full max-w-md shadow-xl border-0">
          <CardHeader className="text-center pb-2">
            <img src={iconoApp} alt="" className="mx-auto mb-3 h-16 w-16 rounded-2xl shadow-md" />
            <CardTitle className="text-2xl font-bold text-primary">SUITEPRO</CardTitle>
            <CardDescription>Establece tu nueva contraseña</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Nueva contraseña</label>
              <PasswordInput
                placeholder="Mínimo 6 caracteres"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Confirmar contraseña</label>
              <PasswordInput
                placeholder="Repite tu contraseña"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
              />
              {confirmNewPassword.length > 0 && newPassword !== confirmNewPassword && (
                <p className="text-sm text-destructive">Las contraseñas no coinciden</p>
              )}
              <p className="text-xs text-muted-foreground">La contraseña debe tener mínimo 6 caracteres.</p>
            </div>
            {passwordError && (
              <p className="text-sm text-destructive">{passwordError}</p>
            )}
            <Button
              className="w-full"
              onClick={handleChangePassword}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Cambiando...
                </>
              ) : (
                "Cambiar Contraseña"
              )}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Error: subdominio no válido
  if (!isDominioPrincipal && slugError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-secondary to-muted p-4">
        <Card className="w-full max-w-md shadow-xl border-0">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 h-16 w-16 rounded-full bg-destructive/10 flex items-center justify-center">
              <AlertCircle className="h-8 w-8 text-destructive" />
            </div>
            <CardTitle className="text-xl">Congregación no encontrada</CardTitle>
            <CardDescription>
              {slugError}
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <p className="text-sm text-muted-foreground mb-4">
              Verifica que la URL sea correcta o contacta al administrador de tu congregación.
            </p>
            <Button variant="outline" onClick={() => (window.location.href = buildAuthUrl())}>
              Ir al inicio
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div
      className={cn(
        esApp
          ? "flex min-h-[calc(100dvh-var(--area-superior))] flex-col items-center bg-background px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-12"
          : "min-h-screen flex items-center justify-center bg-gradient-to-b from-secondary to-muted p-4",
      )}
    >
      {!esApp && <WhatsAppAyuda />}
      <Card className={cn("w-full max-w-md", esApp ? "flex flex-1 flex-col border-0 bg-transparent shadow-none" : "shadow-xl border-0")}>
        <CardHeader className={cn("text-center", esApp ? "px-0 pb-8" : "pb-2")}>
          <img src={iconoApp} alt="" className={cn("mx-auto rounded-2xl shadow-md", esApp ? "mb-4 h-20 w-20 rounded-[1.4rem] shadow-lg" : "mb-3 h-16 w-16")} />
          <CardTitle className={cn("font-bold", esApp ? "text-3xl text-foreground" : "text-2xl text-primary")}>
            {esApp ? "SuitePro" : isDominioPrincipal ? "SUITEPRO" : congregacion?.nombre || "SUITEPRO"}
          </CardTitle>
          <CardDescription>
            {isDominioPrincipal 
              ? "Sistema de gestión de asignaciones" 
              : `Bienvenido a ${congregacion?.nombre}`
            }
          </CardDescription>
        </CardHeader>
        <CardContent className={cn(esApp && cn("flex flex-1 flex-col px-0", CAMPOS_APP))}>
          {!esApp && (
            <div className="mb-3">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-full"
                onClick={() => navigate(codigo ? `/?c=${codigo}` : "/")}
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Volver al inicio
              </Button>
            </div>
          )}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            {!esApp && (
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="signin">Iniciar Sesión</TabsTrigger>
                <TabsTrigger value="signup">Crear Cuenta</TabsTrigger>
              </TabsList>
            )}

            {/* ===== TAB: INICIAR SESIÓN ===== */}
            <TabsContent value="signin" className="mt-4">
              <Form {...signInForm}>
                <form
                  noValidate
                  onSubmit={signInForm.handleSubmit(handleSignIn)}
                  className="space-y-4"
                >
                  <FormField
                    control={signInForm.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-foreground">Correo electrónico</FormLabel>
                        <FormControl>
                          <Input
                            type="email"
                            autoComplete="username"
                            autoCapitalize="none"
                            placeholder="tu@email.com"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={signInForm.control}
                    name="password"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-foreground">Contraseña</FormLabel>
                        <FormControl>
                          <PasswordInput
                            placeholder="••••••"
                            autoComplete="current-password"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Iniciando...
                      </>
                    ) : (
                      "Iniciar Sesión"
                    )}
                  </Button>
                  <div className="text-center mt-2">
                    <Button
                      type="button"
                      variant="link"
                      className="text-sm"
                      onClick={() => setActiveTab("reset")}
                    >
                      ¿Olvidaste tu contraseña?
                    </Button>
                  </div>
                </form>
              </Form>
            </TabsContent>

            {/* ===== TAB: RESET PASSWORD ===== */}
            <TabsContent value="reset" className="mt-4">
              {/* Gmail y otros abren el enlace en su navegador: desde ahí se salta a la app. */}
              {enlaceRecuperacion && !esApp && /iPhone|iPod|Android/.test(navigator.userAgent) && (
                <div className="mb-4 space-y-2">
                  <Button asChild className="w-full">
                    <a href={`suitepro://recuperar${location.hash}`}>Abrir en la app SuitePro</a>
                  </Button>
                  <p className="text-center text-sm text-muted-foreground">o continúa aquí en el navegador</p>
                </div>
              )}
              {enlaceRecuperacion || (esApp && correoCodigo) ? (
                <CodigoRecuperacion
                  key={enlaceRecuperacion?.codigo ?? correoCodigo}
                  email={enlaceRecuperacion?.correo ?? correoCodigo}
                  codigoInicial={enlaceRecuperacion?.codigo}
                  autoValidar={esApp && !!enlaceRecuperacion}
                  onReenviar={async () => {
                    await supabase.functions.invoke("forgot-password", { body: { email: enlaceRecuperacion?.correo ?? correoCodigo, conCodigo: true } });
                  }}
                  onVolver={() => {
                    setCorreoCodigo("");
                    if (enlaceRecuperacion) navigate("/auth", { replace: true });
                  }}
                />
              ) : (
              <Form {...resetPasswordForm}>
                <form
                  noValidate
                  onSubmit={resetPasswordForm.handleSubmit(handleResetPassword)}
                  className="space-y-4"
                >
                  <p className="text-sm text-muted-foreground text-center mb-4">
                    Ingresa tu correo electrónico y te enviaremos {esApp ? "un código" : "un enlace"} para restablecer tu contraseña.
                  </p>
                  <FormField
                    control={resetPasswordForm.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-foreground">Correo electrónico</FormLabel>
                        <FormControl>
                          <Input
                            type="email"
                            placeholder="tu@email.com"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Enviando...
                      </>
                    ) : (
                      esApp ? "Enviar código" : "Enviar enlace"
                    )}
                  </Button>
                  <div className="text-center">
                    <Button
                      type="button"
                      variant="link"
                      onClick={() => setActiveTab("signin")}
                    >
                      Volver a Iniciar Sesión
                    </Button>
                  </div>
                </form>
              </Form>
              )}
            </TabsContent>

            {/* ===== TAB: CREAR CUENTA ===== */}
            <TabsContent value="signup" className="mt-4">
              {/* Mensaje informativo según contexto */}
              {!isDominioPrincipal && congregacion && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-primary/5 border border-primary/20 mb-4">
                  <Building2 className="h-5 w-5 text-primary flex-shrink-0" />
                  <p className="text-sm text-muted-foreground">
                    Registro para <strong>{congregacion.nombre}</strong>
                  </p>
                </div>
              )}

              {esApp && (
                <p className="mb-4 rounded-xl bg-muted p-3 text-sm text-muted-foreground">
                  ¿Tu congregación ya usa SuitePro? Crea tu cuenta con el enlace que te compartan y después inicia sesión aquí.
                </p>
              )}

              <Form {...signUpForm}>
                <form
                  noValidate
                  onSubmit={signUpForm.handleSubmit((datos) => handleSignUp(datos))}
                  className="space-y-4"
                >
                  {/* Datos personales */}
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={signUpForm.control}
                      name="nombre"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-foreground">Nombre</FormLabel>
                          <FormControl>
                            <Input placeholder="Juan" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={signUpForm.control}
                      name="apellido"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-foreground">Apellido</FormLabel>
                          <FormControl>
                            <Input placeholder="Pérez" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={signUpForm.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-foreground">Correo electrónico</FormLabel>
                        <FormControl>
                          <Input
                            type="email"
                            placeholder="tu@email.com"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={signUpForm.control}
                    name="celular"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-foreground">Celular</FormLabel>
                        <FormControl>
                          <CampoTelefono value={field.value} onChange={field.onChange} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={signUpForm.control}
                    name="password"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-foreground">Contraseña</FormLabel>
                        <FormControl>
                          <PasswordInput
                            placeholder="Mínimo 6 caracteres"
                            {...field}
                          />
                        </FormControl>
                        <p className="text-xs text-muted-foreground">La contraseña debe tener mínimo 6 caracteres.</p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={signUpForm.control}
                    name="confirmPassword"
                    render={({ field }) => {
                      const pwd = signUpForm.watch("password");
                      const mismatch = field.value.length > 0 && pwd !== field.value;
                      return (
                        <FormItem>
                          <FormLabel className="text-foreground">Confirmar contraseña</FormLabel>
                          <FormControl>
                            <PasswordInput
                              placeholder="Repite tu contraseña"
                              {...field}
                            />
                          </FormControl>
                          {mismatch && (
                            <p className="text-sm text-destructive">Las contraseñas no coinciden</p>
                          )}
                          <FormMessage />
                        </FormItem>
                      );
                    }}
                  />

                  {/* Checkbox para crear congregación - SOLO en dominio principal */}
                  {isDominioPrincipal && (
                    <>
                      <Separator className="my-2" />
                      
                      <FormField
                        control={signUpForm.control}
                        name="crearCongregacion"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4 bg-muted/30">
                            <FormControl>
                              <Checkbox
                                checked={field.value}
                                onCheckedChange={field.onChange}
                              />
                            </FormControl>
                            <div className="space-y-1 leading-none">
                              <FormLabel className="text-foreground font-medium cursor-pointer">
                                Crear una nueva congregación
                              </FormLabel>
                              <p className="text-xs text-muted-foreground">
                                Serás el administrador de la nueva congregación
                              </p>
                            </div>
                          </FormItem>
                        )}
                      />

                      {/* Campos de congregación - solo si está activo el checkbox */}
                      {crearCongregacion && (
                        <div className="space-y-4 p-4 rounded-lg border bg-background animate-in fade-in-50 slide-in-from-top-2">
                          <FormField
                            control={signUpForm.control}
                            name="congregacionNombre"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-foreground">Nombre de la Congregación</FormLabel>
                                <FormControl>
                                  <div className="relative">
                                    <Input
                                      placeholder="Ej: VILLA REAL"
                                      {...field}
                                      value={field.value?.toUpperCase() || ""}
                                      onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                                      className={`uppercase ${nombreDuplicado ? "border-destructive pr-10" : "pr-10"}`}
                                    />
                                    {verificandoNombre && (
                                      <Loader2 className="absolute right-3 top-2.5 h-4 w-4 animate-spin text-muted-foreground" />
                                    )}
                                    {!verificandoNombre && congregacionNombre && congregacionNombre.length >= 2 && (
                                      nombreDuplicado ? (
                                        <AlertCircle className="absolute right-3 top-2.5 h-4 w-4 text-destructive" />
                                      ) : (
                                        <Check className="absolute right-3 top-2.5 h-4 w-4 text-green-500" />
                                      )
                                    )}
                                  </div>
                                </FormControl>
                                {nombreDuplicado && (
                                  <p className="text-xs text-destructive">
                                    Ya existe una congregación con este nombre
                                  </p>
                                )}
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          {/* URL Privada */}
                          <FormField
                            control={signUpForm.control}
                            name="urlPrivada"
                            render={({ field }) => (
                              <FormItem className="flex flex-row items-center justify-between space-y-0 rounded-md border p-3 bg-muted/20">
                                <div className="space-y-0.5">
                                  <div className="flex items-center gap-2">
                                    <Globe className="h-4 w-4 text-muted-foreground" />
                                    <FormLabel className="text-foreground font-medium text-sm">URL Privada</FormLabel>
                                  </div>
                                  <p className="text-xs text-muted-foreground">
                                    Genera una URL aleatoria que no revela el nombre
                                  </p>
                                </div>
                                <FormControl>
                                  <Switch
                                    checked={field.value}
                                    onCheckedChange={field.onChange}
                                  />
                                </FormControl>
                              </FormItem>
                            )}
                          />

                          {/* Aviso de URL pública */}
                          {congregacionNombre && congregacionNombre.length >= 2 && !nombreDuplicado && (
                            <div className="text-xs text-muted-foreground bg-muted/50 p-2 rounded">
                              Después de crear la congregación se generará una URL pública corta para compartir
                              (ej: <span className="text-primary font-mono">{`${origenPublico()}/?c=XXXXXXXX`}</span>).
                              La podrás copiar desde el panel principal.
                            </div>
                          )}

                          {/* Selector de Color */}
                          <FormField
                            control={signUpForm.control}
                            name="colorPrimario"
                            render={({ field }) => (
                              <FormItem>
                                <ColorSelector
                                  value={field.value || "blue"}
                                  onChange={field.onChange}
                                  label="Color del tema"
                                />
                              </FormItem>
                            )}
                          />
                        </div>
                      )}
                    </>
                  )}

                  {!consentimientoObligatorio && (
                    <p className="text-xs text-muted-foreground">
                      Estas autorizaciones son opcionales por ahora. En el futuro es posible que se requiera aceptarlas para seguir usando SuitePro.
                    </p>
                  )}
                  <FormField
                    control={signUpForm.control}
                    name="aceptaTerminos"
                    render={({ field }) => (
                      <FormItem>
                        <label className="flex items-start gap-3 cursor-pointer text-sm">
                          <FormControl>
                            <Checkbox checked={field.value} onCheckedChange={(v) => field.onChange(v === true)} className="mt-0.5" />
                          </FormControl>
                          <span>
                            Acepto los{" "}
                            <EnlaceLegal tipo="terminos" className="text-primary underline">Términos de Uso</EnlaceLegal> y he leído la{" "}
                            <EnlaceLegal tipo="privacidad" className="text-primary underline">Política de Privacidad</EnlaceLegal>.
                          </span>
                        </label>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={signUpForm.control}
                    name="autoriza"
                    render={({ field }) => (
                      <FormItem>
                        <label className="flex items-start gap-3 cursor-pointer text-sm">
                          <FormControl>
                            <Checkbox checked={field.value} onCheckedChange={(v) => field.onChange(v === true)} className="mt-0.5" />
                          </FormControl>
                          <span>
                            <strong>Autorizo</strong> que mi congregación y SuitePro traten mis datos personales para organizar los programas y
                            asignaciones de la congregación. Entiendo que estos datos, como mi pertenencia a la congregación y mis responsabilidades,
                            pueden relacionarse con mis creencias.
                          </span>
                        </label>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Button
                    type="submit"
                    className="w-full"
                    disabled={isSubmitting || (crearCongregacion && nombreDuplicado) || faltaConsentimiento || configConsentimientoPendiente}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        {crearCongregacion ? "Creando..." : "Registrando..."}
                      </>
                    ) : (
                      <>
                        <Check className="mr-2 h-4 w-4" />
                        {isDominioPrincipal && crearCongregacion 
                          ? "Crear Cuenta y Congregación" 
                          : "Crear Cuenta"
                        }
                      </>
                    )}
                  </Button>
                  
                  {/* Mensaje de aprobación - solo en subdominios */}
                  {!isDominioPrincipal && (
                    <p className="text-xs text-center text-muted-foreground">
                      Un administrador deberá aprobar tu cuenta antes de poder acceder
                    </p>
                  )}

                  {/* Mensaje informativo - solo en dominio principal sin checkbox */}
                  {isDominioPrincipal && !crearCongregacion && (
                    <p className="text-xs text-center text-muted-foreground">
                      Activa la opción de arriba para crear tu propia congregación
                    </p>
                  )}
                </form>

              {/* Aviso informativo: la congregación no exige aún aceptar términos y consentimiento */}
              <Dialog open={!!avisoConsentimiento} onOpenChange={(abierto) => { if (!abierto) setAvisoConsentimiento(null); }}>
                <DialogContent className="max-w-lg">
                  <DialogHeader>
                    <DialogTitle>Aviso sobre tus datos personales</DialogTitle>
                    <DialogDescription>
                      En el futuro es posible que SuitePro te pida aceptar los{" "}
                      <EnlaceLegal tipo="terminos" className="text-primary underline">Términos de Uso</EnlaceLegal> y la{" "}
                      <EnlaceLegal tipo="privacidad" className="text-primary underline">Política de Privacidad</EnlaceLegal>, y
                      autorizar el tratamiento de tus datos personales para organizar los programas y asignaciones de la congregación, conforme
                      a la Ley 21.719 de protección de datos personales.
                    </DialogDescription>
                  </DialogHeader>
                  <DialogFooter className="gap-2 sm:gap-2">
                    <Button variant="outline" onClick={() => setAvisoConsentimiento(null)}>
                      Volver
                    </Button>
                    <Button
                      onClick={() => {
                        const datos = avisoConsentimiento;
                        setAvisoConsentimiento(null);
                        if (datos) handleSignUp(datos, true);
                      }}
                    >
                      Continuar
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              </Form>
            </TabsContent>
          </Tabs>
          {esApp && (
            <div className="mt-auto flex flex-col items-center gap-1 pt-8">
              {activeTab === "signin" && (
                <Button type="button" variant="link" className="text-base" onClick={() => setActiveTab("signup")}>
                  ¿No tienes cuenta? Crear cuenta
                </Button>
              )}
              {activeTab === "signup" && (
                <Button type="button" variant="link" className="text-base" onClick={() => setActiveTab("signin")}>
                  Ya tengo cuenta
                </Button>
              )}
              <a href="https://wa.me/56984792142" target="_blank" rel="noopener noreferrer" className="text-sm text-muted-foreground">
                ¿Necesitas ayuda?
              </a>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
