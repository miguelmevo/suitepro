import { BookOpen, GraduationCap, Megaphone, Sparkles } from "lucide-react";
import { useProgramasPublicados } from "@/hooks/useProgramasPublicados";
import { useConfiguracionSistema } from "@/hooks/useConfiguracionSistema";
import { CardProgramaPublicado } from "@/components/programa/CardProgramaPublicado";
import { debeMostrarMesSiguiente } from "@/lib/publicacion-anticipada";
import type { ProgramaPublicado } from "@/hooks/useProgramasPublicados";

const ProgramasDelMes = () => {
  // Publicados por tipo (mes actual + mes siguiente)
  const { programaMesActual: programaPredicacion, programaMesSiguiente: programaPredicacionSig, isLoading: loadingPredicacion } =
    useProgramasPublicados("predicacion");
  const { programaMesActual: programaReunion, programaMesSiguiente: programaReunionSig, isLoading: loadingReunion } =
    useProgramasPublicados("reunion_publica");
  const { programaMesActual: programaAsignaciones, programaMesSiguiente: programaAsignacionesSig, isLoading: loadingAsignaciones } =
    useProgramasPublicados("asignaciones_servicio");
  const { programaMesActual: programaVyM, programaMesSiguiente: programaVyMSig, isLoading: loadingVyM } =
    useProgramasPublicados("vida_ministerio");

  const { configuraciones: configsVyM } = useConfiguracionSistema("vida_ministerio");
  const { configuraciones: configsAsig } = useConfiguracionSistema("asignaciones");
  const { configuraciones: configsPred } = useConfiguracionSistema("predicacion");
  const { configuraciones: configsRp } = useConfiguracionSistema("reunion_publica");

  const publAnticipadaAsig = configsAsig?.find((c) => c.clave === "publicacion_anticipada")?.valor as
    | { activo: boolean; dia: number }
    | undefined;
  const publAnticipadaPred = configsPred?.find((c) => c.clave === "publicacion_anticipada")?.valor as
    | { activo: boolean; dia: number }
    | undefined;
  const publAnticipadaRp = configsRp?.find((c) => c.clave === "publicacion_anticipada")?.valor as
    | { activo: boolean; dia: number }
    | undefined;
  const publAnticipadaVym = configsVyM?.find((c) => c.clave === "publicacion_anticipada")?.valor as
    | { activo: boolean; dia: number }
    | undefined;

  const mostrarPredicacionSig = debeMostrarMesSiguiente(publAnticipadaPred) && !!programaPredicacionSig;
  const mostrarReunionSig = debeMostrarMesSiguiente(publAnticipadaRp) && !!programaReunionSig;
  const mostrarAsignacionesSig = debeMostrarMesSiguiente(publAnticipadaAsig) && !!programaAsignacionesSig;
  const mostrarVyMSig = debeMostrarMesSiguiente(publAnticipadaVym) && !!programaVyMSig;

  return (
    <div className="space-y-6">
      <div className="text-center space-y-0.5 md:space-y-2">
        <h1 className="font-display text-xl md:text-3xl font-bold tracking-tight text-primary">Programas del Mes</h1>
        <p className="text-sm md:text-base text-muted-foreground">Consulta los programas publicados del mes en curso</p>
      </div>

      <div className="flex justify-center">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 max-w-7xl w-full">
          <CardProgramaPublicado
            titulo="Programa de Predicación"
            tituloArchivo="Programa de Predicación"
            icono={Megaphone}
            programa={programaPredicacion}
            programaSiguiente={mostrarPredicacionSig ? (programaPredicacionSig as ProgramaPublicado) : undefined}
            cargando={loadingPredicacion}
          />

          <CardProgramaPublicado
            titulo="Programa Reunión Pública"
            tituloArchivo="Reunión Pública"
            icono={BookOpen}
            programa={programaReunion}
            programaSiguiente={mostrarReunionSig ? (programaReunionSig as ProgramaPublicado) : undefined}
            cargando={loadingReunion}
          />

          <CardProgramaPublicado
            titulo="Asignaciones de Servicio"
            tituloArchivo="Asignaciones de Servicio"
            icono={Sparkles}
            programa={programaAsignaciones}
            programaSiguiente={mostrarAsignacionesSig ? (programaAsignacionesSig as ProgramaPublicado) : undefined}
            cargando={loadingAsignaciones}
          />

          <CardProgramaPublicado
            titulo="Programa Vida y Ministerio"
            tituloArchivo="Vida y Ministerio"
            icono={GraduationCap}
            programa={programaVyM}
            programaSiguiente={mostrarVyMSig ? (programaVyMSig as ProgramaPublicado) : undefined}
            cargando={loadingVyM}
          />
        </div>
      </div>

      <div className="text-center text-sm text-muted-foreground">
        <p>Los programas publicados por los administradores aparecerán aquí para su consulta.</p>
      </div>
    </div>
  );
};

export default ProgramasDelMes;
