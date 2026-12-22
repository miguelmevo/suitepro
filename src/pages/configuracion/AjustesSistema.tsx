import { useState } from "react";
import { Settings } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useConfiguracionSistema } from "@/hooks/useConfiguracionSistema";
import { VidaMinisterioSettings } from "@/components/vida-ministerio/VidaMinisterioSettings";
import { usePermisos } from "@/hooks/usePermisos";
import { GeneralTab } from "./ajustes/GeneralTab";
import { AsignacionesTab } from "./ajustes/AsignacionesTab";
import { PredicacionTab } from "./ajustes/PredicacionTab";
import { ReunionPublicaSettings } from "./ajustes/ReunionPublicaSettings";

export default function AjustesSistema() {
  const { isLoading } = useConfiguracionSistema();
  // La cantidad de grupos se edita en General y la usa también Asignaciones.
  const [numeroGrupos, setNumeroGrupos] = useState("10");
  const { canView } = usePermisos();
  const canViewGeneral = canView("ajustes_general");
  const canViewAsig = canView("ajustes_asignaciones");
  const canViewVym = canView("ajustes_vida_ministerio");
  const canViewRp = canView("ajustes_reunion_publica");
  const canViewPred = canView("ajustes_predicacion");
  const canViewCarritos = canView("ajustes_carritos");
  const defaultTab = canViewGeneral
    ? "general"
    : canViewAsig
    ? "asignaciones"
    : canViewVym
    ? "vida-ministerio"
    : canViewRp
    ? "reunion-publica"
    : canViewPred
    ? "predicacion"
    : canViewCarritos
    ? "carritos"
    : "general";
  

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Settings className="h-8 w-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-foreground">Configuración del Sistema</h1>
            <p className="text-muted-foreground">Configura los parámetros generales y específicos de cada programa</p>
          </div>
        </div>
      </div>

      <Tabs defaultValue={defaultTab} className="w-full">
        <TabsList className="grid w-full grid-cols-6 lg:w-auto lg:inline-flex">
          {canViewGeneral && <TabsTrigger value="general" className="text-xs sm:text-sm">General</TabsTrigger>}
          {canViewAsig && <TabsTrigger value="asignaciones" className="text-xs sm:text-sm">Asignaciones</TabsTrigger>}
          {canViewVym && <TabsTrigger value="vida-ministerio" className="text-xs sm:text-sm">Vida y Ministerio</TabsTrigger>}
          {canViewRp && <TabsTrigger value="reunion-publica" className="text-xs sm:text-sm">Reunión Pública</TabsTrigger>}
          {canViewPred && <TabsTrigger value="predicacion" className="text-xs sm:text-sm">Predicación</TabsTrigger>}
          {canViewCarritos && <TabsTrigger value="carritos" className="text-xs sm:text-sm">Carritos</TabsTrigger>}
        </TabsList>


        {/* Tab: General — siempre montada para no perder lo escrito al cambiar de pestaña */}
        <TabsContent value="general" forceMount className="space-y-4 mt-6 data-[state=inactive]:hidden">
          <GeneralTab numeroGrupos={numeroGrupos} setNumeroGrupos={setNumeroGrupos} />
        </TabsContent>

        {/* Tab: Programa de Asignaciones — siempre montada para no perder lo escrito al cambiar de pestaña */}
        <TabsContent value="asignaciones" forceMount className="space-y-4 mt-6 data-[state=inactive]:hidden">
          <AsignacionesTab numeroGrupos={numeroGrupos} />
        </TabsContent>

        {/* Tab: Vida y Ministerio */}
        <TabsContent value="vida-ministerio" className="space-y-4 mt-6">
          <VidaMinisterioSettings />
        </TabsContent>

        {/* Tab: Reunión Pública */}
        <TabsContent value="reunion-publica" className="space-y-4 mt-6">
          <ReunionPublicaSettings />
        </TabsContent>

        {/* Tab: Predicación — siempre montada para no perder lo escrito al cambiar de pestaña */}
        <TabsContent value="predicacion" forceMount className="space-y-4 mt-6 data-[state=inactive]:hidden">
          <PredicacionTab />
        </TabsContent>

        {/* Tab: Carritos */}
        <TabsContent value="carritos" className="space-y-4 mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-primary text-lg">Asignación de Carritos</CardTitle>
              <CardDescription>Configuración específica para este programa</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground text-sm">
                Próximamente: Configuraciones específicas para el programa de Asignación de Carritos.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
