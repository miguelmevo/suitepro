import { horarioEnFecha } from "@/lib/horario-reunion";
import { motivosDeMensaje } from "@/lib/motivosMensaje";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { useState, ReactNode } from "react";
import { ExternalLink, Pencil, Trash2, Plus, Star } from "lucide-react";
import { toast } from "sonner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { HorarioSalida, ProgramaConDetalles, PuntoEncuentro, Territorio, AsignacionGrupo, etiquetaPuntoPorModalidad, esIndividualSinDetalle, CAPITAN_POR_GRUPO, ETIQUETA_INDIVIDUAL_SIN_DETALLE, textoHora, capitanPorGrupo, visitaSSDe } from "@/types/programa-predicacion";
import { Participante } from "@/types/grupos-servicio";
import { EntradaCeldaForm } from "./EntradaCeldaForm";
import { GrupoPredicacion } from "@/hooks/useGruposPredicacion";
import { cn } from "@/lib/utils";
import { TerritorioLink } from "./TerritorioLink";

// Colores disponibles para mensajes adicionales
const COLORES_MENSAJE_ADICIONAL = [
  { value: "#1e3a5f", label: "Azul Oscuro", textColor: "white" },
  { value: "#4a5568", label: "Gris Oscuro", textColor: "white" },
  { value: "#3182ce", label: "Azul Claro", textColor: "white" },
  { value: "#48bb78", label: "Verde Claro", textColor: "white" },
  { value: "#d4a017", label: "Gold", textColor: "white" },
  { value: "#e67e22", label: "Naranja", textColor: "white" },
  { value: "#e8a0bf", label: "Rosa Pastel", textColor: "white" },
];

interface DiaEspecial {
  id: string;
  nombre: string;
  bloqueo_tipo: "completo" | "manana" | "tarde";
}

interface MensajeAdicional {
  id: string;
  fecha: string;
  mensaje: string;
  color: string;
}

interface CeldaEditableProps {
  entrada: ProgramaConDetalles;
  fecha: string;
  horario: HorarioSalida;
  horarios: HorarioSalida[];
  puntos: PuntoEncuentro[];
  territorios: Territorio[];
  participantes: Participante[];
  gruposPredicacion: GrupoPredicacion[];
  diasEspeciales?: DiaEspecial[];
  onCrearEntrada: (data: {
    fecha: string;
    horario_id: string;
    punto_encuentro_id?: string;
    territorio_id?: string;
    capitan_id?: string;
  }) => void;
  onActualizarEntrada?: (id: string, data: {
    punto_encuentro_id?: string;
    territorio_id?: string;
    capitan_id?: string;
  }) => void;
  onEliminarEntrada?: (id: string) => void;
  isCreating?: boolean;
  children: ReactNode;
  readOnly?: boolean;
}

/** Franja de una salida dentro de la celda de "por grupos": misma altura en todas las columnas. */
const franjaSalida = (idx: number) =>
  cn("flex h-16 flex-col items-center justify-center whitespace-nowrap px-3 text-center", idx > 0 && "border-t border-border");

/** Diálogo con estado propio: el contenido recibe `cerrar` para cerrarse al guardar. */
function DialogoControlado({ children }: { children: (cerrar: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {children(() => setOpen(false))}
    </Dialog>
  );
}

function CeldaEditable({
  entrada,
  fecha,
  horario,
  horarios,
  puntos,
  territorios,
  participantes,
  gruposPredicacion,
  diasEspeciales,
  onCrearEntrada,
  onActualizarEntrada,
  onEliminarEntrada,
  isCreating,
  children,
  readOnly,
}: CeldaEditableProps) {
  const [open, setOpen] = useState(false);

  // Si es solo lectura, mostrar el contenido sin interactividad
  if (readOnly) {
    return (
      <div className="w-full h-full min-h-[48px] flex items-center">
        {children}
      </div>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button className="w-full h-full min-h-[48px] flex items-center hover:bg-primary/5 transition-colors cursor-pointer group relative">
          {children}
          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 bg-background/70 transition-opacity">
            <Pencil className="h-4 w-4 text-primary" />
          </div>
        </button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md lg:max-w-2xl max-h-[85vh] overflow-y-auto">
        <EntradaCeldaForm
          fecha={fecha}
          horario={horario}
          horarios={horarios}
          puntos={puntos}
          territorios={territorios}
          participantes={participantes}
          gruposPredicacion={gruposPredicacion}
          diasEspeciales={diasEspeciales}
          entrada={entrada}
          onSubmit={onCrearEntrada}
          onUpdate={(id, data) => {
            onActualizarEntrada?.(id, data);
          }}
          onDelete={(id) => {
            onEliminarEntrada?.(id);
          }}
          onClose={() => setOpen(false)}
          isLoading={isCreating}
          isInline
        />
      </DialogContent>
    </Dialog>
  );
}

// Botón para agregar fila adicional
interface BotonAgregarFilaProps {
  fecha: string;
  horarios: HorarioSalida[];
  puntos: PuntoEncuentro[];
  territorios: Territorio[];
  participantes: Participante[];
  gruposPredicacion: GrupoPredicacion[];
  diasEspeciales?: DiaEspecial[];
  onCrearEntrada: (data: {
    fecha: string;
    horario_id: string;
    punto_encuentro_id?: string;
    territorio_id?: string;
    capitan_id?: string;
    es_mensaje_especial?: boolean;
    mensaje_especial?: string;
    colspan_completo?: boolean;
  }) => void;
  isCreating?: boolean;
  tipo: "manana" | "tarde";
  readOnly?: boolean;
}

function BotonAgregarFila({
  fecha,
  horarios,
  puntos,
  territorios,
  participantes,
  gruposPredicacion,
  diasEspeciales,
  onCrearEntrada,
  isCreating,
  tipo,
  readOnly,
}: BotonAgregarFilaProps) {
  const [open, setOpen] = useState(false);
  
  // Filtrar horarios según el tipo (respeta `franja` del horario, fallback por hora)
  const horariosDisponibles = horarios.filter((h) => {
    const franja = (h as { franja?: string }).franja;
    if (franja === "manana" || franja === "tarde") return franja === tipo;
    const hora = parseInt(h.hora.split(":")[0], 10);
    return tipo === "manana" ? hora < 12 : hora >= 12;
  });

  if (horariosDisponibles.length === 0 || readOnly) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          size="sm"
          variant="ghost"
          className="h-6 w-6 p-0 opacity-50 hover:opacity-100"
        >
          <Plus className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md lg:max-w-2xl max-h-[85vh] overflow-y-auto">
        <EntradaCeldaForm
          fecha={fecha}
          horario={horariosDisponibles[0]}
          horarios={horariosDisponibles}
          puntos={puntos}
          territorios={territorios}
          participantes={participantes}
          gruposPredicacion={gruposPredicacion}
          diasEspeciales={diasEspeciales}
          onSubmit={(data) => {
            onCrearEntrada(data);
          }}
          onClose={() => setOpen(false)}
          isLoading={isCreating}
          isInline
        />
      </DialogContent>
    </Dialog>
  );
}

// Popover para editar grupos
interface PopoverGruposProps {
  fecha: string;
  horario: HorarioSalida;
  horarios: HorarioSalida[];
  puntos: PuntoEncuentro[];
  territorios: Territorio[];
  participantes: Participante[];
  gruposPredicacion: GrupoPredicacion[];
  diasEspeciales?: DiaEspecial[];
  entrada: ProgramaConDetalles;
  onCrearEntrada: (data: {
    fecha: string;
    horario_id: string;
    punto_encuentro_id?: string;
    territorio_id?: string;
    capitan_id?: string;
    es_mensaje_especial?: boolean;
    mensaje_especial?: string;
    colspan_completo?: boolean;
    es_por_grupos?: boolean;
    asignaciones_grupos?: AsignacionGrupo[];
  }) => void;
  onActualizarEntrada?: (id: string, data: {
    punto_encuentro_id?: string;
    territorio_id?: string;
    capitan_id?: string;
    es_por_grupos?: boolean;
    asignaciones_grupos?: AsignacionGrupo[];
  }) => void;
  onEliminarEntrada?: (id: string) => void;
  isCreating?: boolean;
  children: ReactNode;
  readOnly?: boolean;
}

function PopoverGrupos({
  fecha,
  horario,
  horarios,
  puntos,
  territorios,
  participantes,
  gruposPredicacion,
  diasEspeciales,
  entrada,
  onCrearEntrada,
  onActualizarEntrada,
  onEliminarEntrada,
  isCreating,
  children,
  readOnly,
}: PopoverGruposProps) {
  const [open, setOpen] = useState(false);

  // Si es solo lectura, mostrar el contenido sin interactividad (igual que CeldaEditable)
  if (readOnly) {
    return (
      <div className="w-full h-full min-h-[40px] flex items-center">
        {children}
      </div>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button className="w-full h-full min-h-[40px] flex items-center hover:bg-primary/5 transition-colors cursor-pointer group relative">
          {children}
          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 bg-background/70 transition-opacity print:hidden">
            <Pencil className="h-4 w-4 text-primary" />
          </div>
        </button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md lg:max-w-2xl max-h-[85vh] overflow-y-auto">
        <EntradaCeldaForm
          fecha={fecha}
          horario={horario}
          horarios={horarios}
          puntos={puntos}
          territorios={territorios}
          participantes={participantes}
          gruposPredicacion={gruposPredicacion}
          diasEspeciales={diasEspeciales}
          entrada={entrada}
          onSubmit={onCrearEntrada}
          onUpdate={(id, data) => {
            onActualizarEntrada?.(id, data);
          }}
          onDelete={(id) => {
            onEliminarEntrada?.(id);
          }}
          onClose={() => setOpen(false)}
          isLoading={isCreating}
          isInline
        />
      </DialogContent>
    </Dialog>
  );
}

interface DiasReunionConfig {
  dia_entre_semana?: string;
  hora_entre_semana?: string;
  dia_fin_semana?: string;
  hora_fin_semana?: string;
}

interface ProgramaTableProps {
  programa: ProgramaConDetalles[];
  horarios: HorarioSalida[];
  fechas: string[];
  puntos: PuntoEncuentro[];
  territorios: Territorio[];
  participantes: Participante[];
  gruposPredicacion: GrupoPredicacion[];
  diasEspeciales?: DiaEspecial[];
  mensajesAdicionales?: MensajeAdicional[];
  onCrearEntrada: (data: {
    fecha: string;
    horario_id: string;
    punto_encuentro_id?: string;
    territorio_id?: string;
    capitan_id?: string;
    es_mensaje_especial?: boolean;
    mensaje_especial?: string;
    colspan_completo?: boolean;
    es_por_grupos?: boolean;
    asignaciones_grupos?: AsignacionGrupo[];
  }) => void;
  onActualizarEntrada?: (id: string, data: {
    punto_encuentro_id?: string;
    territorio_id?: string;
    capitan_id?: string;
    es_por_grupos?: boolean;
    asignaciones_grupos?: AsignacionGrupo[];
  }) => void;
  onEliminarEntrada?: (id: string) => void;
  onCrearMensajeAdicional?: (data: { fecha: string; mensaje: string; color?: string }) => void;
  onActualizarMensajeAdicional?: (data: { id: string; mensaje: string; color: string }) => void;
  onEliminarMensajeAdicional?: (id: string) => void;
  isCreating?: boolean;
  diasReunionConfig?: DiasReunionConfig;
  readOnly?: boolean;
}

export function ProgramaTable({ 
  programa, 
  horarios, 
  fechas, 
  puntos, 
  territorios, 
  participantes,
  gruposPredicacion,
  diasEspeciales,
  mensajesAdicionales,
  onCrearEntrada,
  onActualizarEntrada,
  onEliminarEntrada,
  onCrearMensajeAdicional,
  onActualizarMensajeAdicional,
  onEliminarMensajeAdicional,
  isCreating,
  diasReunionConfig,
  readOnly
}: ProgramaTableProps) {
  // Read-only guard: wrap callbacks to show permission toast instead of executing
  const noPermiso = () => {
    toast.error("Tu rol no permite modificar este programa.");
  };

  const safeCrearEntrada = readOnly ? (() => noPermiso()) as typeof onCrearEntrada : onCrearEntrada;
  const safeActualizarEntrada = readOnly ? (((_id: string, _data: any) => noPermiso()) as typeof onActualizarEntrada) : onActualizarEntrada;
  const safeEliminarEntrada = readOnly ? (((_id: string) => noPermiso()) as typeof onEliminarEntrada) : onEliminarEntrada;
  const safeCrearMensaje = readOnly ? ((() => noPermiso()) as typeof onCrearMensajeAdicional) : onCrearMensajeAdicional;
  const safeActualizarMensaje = readOnly ? ((() => noPermiso()) as typeof onActualizarMensajeAdicional) : onActualizarMensajeAdicional;
  const safeEliminarMensaje = readOnly ? (((_id: string) => noPermiso()) as typeof onEliminarMensajeAdicional) : onEliminarMensajeAdicional;

  // Estado para el popover de mensaje adicional
  const [mensajeAdicionalOpen, setMensajeAdicionalOpen] = useState<string | null>(null);
  const [editandoMensajeId, setEditandoMensajeId] = useState<string | null>(null);
  const [textoMensajeAdicional, setTextoMensajeAdicional] = useState("");
  const [colorMensajeAdicional, setColorMensajeAdicional] = useState("#1e3a5f");
  

  // Separar horarios en mañana y tarde (respeta `franja` del horario, fallback por hora)
  const clasificarFranja = (h: HorarioSalida): "manana" | "tarde" => {
    const franja = (h as { franja?: string }).franja;
    if (franja === "manana" || franja === "tarde") return franja;
    const hora = parseInt(h.hora.split(":")[0], 10);
    return hora < 12 ? "manana" : "tarde";
  };
  const horariosManana = horarios.filter((h) => clasificarFranja(h) === "manana");
  const horariosTarde = horarios.filter((h) => clasificarFranja(h) === "tarde");

  // Obtener el primer horario de cada tipo (para celdas vacías/por defecto)
  const horarioManana = horariosManana[0];
  const horarioTarde = horariosTarde[0];

  // Obtener todas las entradas de un día para un tipo de horario
  const getEntradasPorTipo = (fecha: string, tipo: "manana" | "tarde") => {
    const horariosDelTipo = tipo === "manana" ? horariosManana : horariosTarde;
    const horarioIds = horariosDelTipo.map(h => h.id);
    return programa.filter((p) => 
      p.fecha === fecha && 
      p.horario_id && 
      horarioIds.includes(p.horario_id) &&
      !p.es_mensaje_especial
    );
  };

  type BloqueoTipo = "completo" | "manana" | "tarde";

  const horarioMananaIds = horariosManana.map((h) => h.id);
  const horarioTardeIds = horariosTarde.map((h) => h.id);

  const getBloqueosEspeciales = (fecha: string): {
    completo: ProgramaConDetalles | null;
    manana: ProgramaConDetalles | null;
    tarde: ProgramaConDetalles | null;
  } => {
    // Caso legado: se guardaba como colspan_completo=true y el tipo estaba en la configuración
    const entradaColspan = programa.find(
      (p) => p.fecha === fecha && p.es_mensaje_especial && p.colspan_completo
    );

    if (entradaColspan) {
      const diaEspecial = diasEspeciales?.find((d) => d.nombre === motivosDeMensaje(entradaColspan.mensaje_especial)[0]);
      const tipo = (diaEspecial?.bloqueo_tipo as BloqueoTipo | undefined) ?? "completo";

      if (tipo === "manana") return { completo: null, manana: entradaColspan, tarde: null };
      if (tipo === "tarde") return { completo: null, manana: null, tarde: entradaColspan };
      return { completo: entradaColspan, manana: null, tarde: null };
    }

    // Caso actual: se guarda por horario cuando es media jornada
    const entradaManana = programa.find(
      (p) =>
        p.fecha === fecha &&
        p.es_mensaje_especial &&
        !p.colspan_completo &&
        !!p.horario_id &&
        horarioMananaIds.includes(p.horario_id)
    );

    const entradaTarde = programa.find(
      (p) =>
        p.fecha === fecha &&
        p.es_mensaje_especial &&
        !p.colspan_completo &&
        !!p.horario_id &&
        horarioTardeIds.includes(p.horario_id)
    );

    return {
      completo: null,
      manana: entradaManana || null,
      tarde: entradaTarde || null,
    };
  };

  const renderCeldaBloqueo = (
    entrada: ProgramaConDetalles,
    colSpan: number,
    withSeparator: boolean,
    rowSpan: number = 1
  ) => {
    return (
      <TableCell
        colSpan={colSpan}
        rowSpan={rowSpan > 1 ? rowSpan : undefined}
        className={cn(
          "relative text-center font-semibold bg-muted/40 text-foreground align-middle",
          withSeparator && "border-r-2 border-muted-foreground/40"
        )}
      >
        <span className="uppercase tracking-wide">
          {motivosDeMensaje(entrada.mensaje_especial).map((m, i) => (
            <span key={i} className="block">{m}</span>
          ))}
        </span>
        {safeEliminarEntrada && (
          <div className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity print:hidden">
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7 text-muted-foreground hover:text-destructive"
              onClick={(e) => {
                e.stopPropagation();
                safeEliminarEntrada(entrada.id);
              }}
              title="Quitar día especial"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        )}
      </TableCell>
    );
  };

  const formatDia = (fecha: string) => {
    const date = parseISO(fecha);
    const dayOfWeek = date.getDay(); // 0 = domingo, 6 = sábado
    return {
      diaSemana: format(date, "EEEE", { locale: es }),
      diaSemanaKey: format(date, "EEEE", { locale: es }).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""),
      diaNumero: format(date, "d"),
      esFinDeSemana: dayOfWeek === 0 || dayOfWeek === 6,
    };
  };

  // Función para verificar si es día de reunión y en qué horario
  const getMensajeReunion = (fecha: string): { mensaje: string; bloqueoTipo: "manana" | "tarde" } | null => {
    const horario = horarioEnFecha(diasReunionConfig, fecha);
    if (!horario) return null;
    
    const { diaSemanaKey } = formatDia(fecha);
    
    // Normalizar el día configurado para comparación
    const normalizar = (dia: string) => dia?.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "") || "";
    
    const diaEntreSemana = normalizar(horario.dia_entre_semana || "");
    const diaFinSemana = normalizar(horario.dia_fin_semana || "");
    
    if (diaSemanaKey === diaEntreSemana) {
      const hora = horario.hora_entre_semana || "19:00";
      const horaNum = parseInt(hora.split(":")[0], 10);
      return {
        mensaje: `REUNIÓN VIDA Y MINISTERIO CRISTIANO ${hora}`,
        bloqueoTipo: horaNum < 12 ? "manana" : "tarde"
      };
    }
    
    if (diaSemanaKey === diaFinSemana) {
      const hora = horario.hora_fin_semana || "10:00";
      const horaNum = parseInt(hora.split(":")[0], 10);
      return {
        mensaje: `REUNIÓN PÚBLICA - ${hora}`,
        bloqueoTipo: horaNum < 12 ? "manana" : "tarde"
      };
    }
    
    return null;
  };

  // Verificar si una fecha ya tiene mensaje adicional
  const getMensajeAdicionalExistente = (fecha: string) => {
    return mensajesAdicionales?.find(m => m.fecha === fecha);
  };

  // Handler para crear mensaje adicional
  const handleCrearMensajeAdicional = (fecha: string) => {
    if (!textoMensajeAdicional.trim() || !safeCrearMensaje) return;
    
    safeCrearMensaje({
      mensaje: textoMensajeAdicional.trim(),
      fecha,
      color: colorMensajeAdicional,
    });
    
    setTextoMensajeAdicional("");
    setColorMensajeAdicional("#1e3a5f");
    setMensajeAdicionalOpen(null);
  };

  const renderCeldasVacias = (fecha: string, horario: HorarioSalida | undefined, esMananaSector: boolean) => {
    const numCeldas = esMananaSector ? 5 : 4;
    if (!horario) {
      if (esMananaSector) {
        return (
          <>
            <TableCell className="border-r text-center text-sm text-muted-foreground">-</TableCell>
            <TableCell className="border-r text-center text-sm text-muted-foreground">-</TableCell>
            <TableCell className="border-r text-sm text-muted-foreground">-</TableCell>
            <TableCell className="border-r text-center text-sm text-muted-foreground">-</TableCell>
            <TableCell className="text-center text-sm text-muted-foreground border-r-2 border-muted-foreground/40">-</TableCell>
          </>
        );
      }
      return (
        <>
          <TableCell className="border-r text-center text-sm text-muted-foreground">-</TableCell>
          <TableCell className="border-r text-sm text-muted-foreground">-</TableCell>
          <TableCell className="border-r text-center text-sm text-muted-foreground">-</TableCell>
          <TableCell className="text-center text-sm text-muted-foreground">-</TableCell>
        </>
      );
    }

    return (
      <TableCell colSpan={numCeldas} className={cn("p-0", esMananaSector && "border-r-2 border-muted-foreground/40")}>
        <EntradaCeldaForm
          fecha={fecha}
          horario={horario}
          horarios={horarios}
          puntos={puntos}
          territorios={territorios}
          participantes={participantes}
          gruposPredicacion={gruposPredicacion}
          diasEspeciales={diasEspeciales}
          onSubmit={safeCrearEntrada}
          onUpdate={safeActualizarEntrada}
          onDelete={safeEliminarEntrada}
          isLoading={isCreating}
        />
      </TableCell>
    );
  };

  const renderGruposGrid = (entrada: ProgramaConDetalles, horario: HorarioSalida, fecha: string, esMananaSector: boolean) => {
    const asignaciones = (entrada.asignaciones_grupos || []).filter(a => !a.disabled);
    
    // Detectar si es "por grupo individual": sin capitán asignado = cada grupo sale por su cuenta
    // En este modo se muestra horizontal compacto: G1: 5 / G2: 2 / G3: 17...
    const tieneCapitan = asignaciones.some(a => a.capitan_id);
    // La "Visita SS" tiene capitán, pero se dibuja compacta como las salidas por grupo individual.
    const visitaSS = visitaSSDe(asignaciones);
    const esPorGrupoIndividual = asignaciones.length > 0 && (!tieneCapitan || !!visitaSS);
    const capitanVisita = participantes.find((p) => p.id === visitaSS?.capitan_id);
    
    // Calcular cantidad total de grupos
    const cantidadGrupos = asignaciones.length;
    
    if (esPorGrupoIndividual) {
      // Modo "Por grupo individual": G1: 1 / G2: 10 / G3: 17...
      const asignacionesOrdenadas = asignaciones
        .map(asig => {
          const grupo = gruposPredicacion.find(g => g.id === asig.grupo_id);
          const territorioIds = asig.territorio_ids?.length ? asig.territorio_ids : (asig.territorio_id ? [asig.territorio_id] : []);
          const territorioNums = territorioIds
            .map(tid => territorios.find(t => t.id === tid)?.numero)
            .filter((n): n is string => !!n)
            .sort((a, b) => {
              const numA = parseInt(a, 10);
              const numB = parseInt(b, 10);
              if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
              return a.localeCompare(b);
            });
          const esFicticio = !!asig.grupo_ficticio_id;
          return {
            grupoNumero: grupo?.numero || 0,
            grupoLabel: esFicticio ? (asig.grupo_ficticio_nombre || "?") : `G${grupo?.numero ?? "?"}`,
            esFicticio,
            territorioNumeros: territorioNums
          };
        })
        .sort((a, b) => {
          // ficticios al final, reales por número
          if (a.esFicticio !== b.esFicticio) return a.esFicticio ? 1 : -1;
          return a.grupoNumero - b.grupoNumero;
        });

      return (
        <>
          <TableCell className="border-r text-center text-sm font-medium align-middle">
            {textoHora(horario)}
          </TableCell>
          {/* Columnas combinadas GRUPOS + PUNTOS DE ENCUENTRO + TERR. para modo individual */}
          {esMananaSector && (
            <TableCell colSpan={3} className="border-r p-0 align-middle">
              <DialogoControlado>
                {(cerrar) => (<>
                <DialogTrigger asChild>
                  <button disabled={readOnly} className={cn("w-full h-full min-h-[40px] flex items-center justify-center transition-colors relative px-3 py-2", readOnly ? "cursor-default" : "hover:bg-primary/5 cursor-pointer group")}>
                    <div className="w-full text-sm text-center">
                      {asignacionesOrdenadas.length > 0 ? (
                        (() => {
                          const mitad = Math.ceil(asignacionesOrdenadas.length / 2);
                          const fila1 = asignacionesOrdenadas.slice(0, mitad);
                          const fila2 = asignacionesOrdenadas.slice(mitad);
                          const renderFila = (items: typeof asignacionesOrdenadas) => (
                            <div className="flex flex-wrap items-center justify-center gap-x-1">
                              {items.map((asig, idx) => (
                                <span key={idx} className="whitespace-nowrap">
                                  {idx > 0 && <span className="text-muted-foreground mx-1">/</span>}
                                  <span className="font-bold text-primary">{asig.grupoLabel}</span>
                                  <span className="text-foreground">: {asig.territorioNumeros.length > 0 ? asig.territorioNumeros.join(", ") : "-"}</span>
                                </span>
                              ))}
                            </div>
                          );
                          return (
                            <div className="flex flex-col gap-0.5">
                              {renderFila(fila1)}
                              {fila2.length > 0 && renderFila(fila2)}
                              {visitaSS?.mensaje_visita && (
                                <div className="text-xs text-muted-foreground">{visitaSS.mensaje_visita}</div>
                              )}
                            </div>
                          );
                        })()
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </div>
                    {!readOnly && (
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 bg-background/70 transition-opacity print:hidden">
                        <Pencil className="h-4 w-4 text-primary" />
                      </div>
                    )}
                  </button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-md lg:max-w-2xl max-h-[85vh] overflow-y-auto">
                  <EntradaCeldaForm
                    onClose={cerrar}
                    fecha={fecha}
                    horario={horario}
                    horarios={horarios}
                    puntos={puntos}
                    territorios={territorios}
                    participantes={participantes}
                    gruposPredicacion={gruposPredicacion}
                    diasEspeciales={diasEspeciales}
                    entrada={entrada}
                    onSubmit={safeCrearEntrada}
                    onUpdate={(id, data) => {
                      safeActualizarEntrada?.(id, data);
                    }}
                    onDelete={(id) => {
                      safeEliminarEntrada?.(id);
                    }}
                    isLoading={isCreating}
                    isInline
                  />
                </DialogContent>
                </>)}
              </DialogoControlado>
            </TableCell>
          )}
          {!esMananaSector && (
            <TableCell colSpan={2} className="border-r p-0 align-middle">
              <DialogoControlado>
                {(cerrar) => (<>
                <DialogTrigger asChild>
                  <button disabled={readOnly} className={cn("w-full h-full min-h-[40px] flex items-center justify-center transition-colors relative px-3 py-2", readOnly ? "cursor-default" : "hover:bg-primary/5 cursor-pointer group")}>
                    <div className="w-full text-sm text-center">
                      {asignacionesOrdenadas.length > 0 ? (
                        (() => {
                          const mitad = Math.ceil(asignacionesOrdenadas.length / 2);
                          const fila1 = asignacionesOrdenadas.slice(0, mitad);
                          const fila2 = asignacionesOrdenadas.slice(mitad);
                          const renderFila = (items: typeof asignacionesOrdenadas) => (
                            <div className="flex flex-wrap items-center justify-center gap-x-1">
                              {items.map((asig, idx) => (
                                <span key={idx} className="whitespace-nowrap">
                                  {idx > 0 && <span className="text-muted-foreground mx-1">/</span>}
                                  <span className="font-bold text-primary">{asig.grupoLabel}</span>
                                  <span className="text-foreground">: {asig.territorioNumeros.length > 0 ? asig.territorioNumeros.join(", ") : "-"}</span>
                                </span>
                              ))}
                            </div>
                          );
                          return (
                            <div className="flex flex-col gap-0.5">
                              {renderFila(fila1)}
                              {fila2.length > 0 && renderFila(fila2)}
                              {visitaSS?.mensaje_visita && (
                                <div className="text-xs text-muted-foreground">{visitaSS.mensaje_visita}</div>
                              )}
                            </div>
                          );
                        })()
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </div>
                    {!readOnly && (
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 bg-background/70 transition-opacity print:hidden">
                        <Pencil className="h-4 w-4 text-primary" />
                      </div>
                    )}
                  </button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-md lg:max-w-2xl max-h-[85vh] overflow-y-auto">
                  <EntradaCeldaForm
                    onClose={cerrar}
                    fecha={fecha}
                    horario={horario}
                    horarios={horarios}
                    puntos={puntos}
                    territorios={territorios}
                    participantes={participantes}
                    gruposPredicacion={gruposPredicacion}
                    diasEspeciales={diasEspeciales}
                    entrada={entrada}
                    onSubmit={safeCrearEntrada}
                    onUpdate={(id, data) => {
                      safeActualizarEntrada?.(id, data);
                    }}
                    onDelete={(id) => {
                      safeEliminarEntrada?.(id);
                    }}
                    isLoading={isCreating}
                    isInline
                  />
                </DialogContent>
                </>)}
              </DialogoControlado>
            </TableCell>
          )}
          {/* CAPITÁN - "Superintendente de grupo" si hay 1 solo grupo activo; "de cada grupo" si son 2 o más */}
          <TableCell className={cn("text-center text-sm align-middle", esMananaSector && "border-r-2 border-muted-foreground/40")}>
            {visitaSS
              ? capitanVisita
                ? `${capitanVisita.nombre} ${capitanVisita.apellido}`
                : ""
              : capitanPorGrupo(entrada.asignaciones_grupos)}
          </TableCell>
        </>
      );
    }

    // Modo "Por grupos de predicación": agrupar por salida_index
    const porSalida: Record<number, { grupoNums: string[]; territorioIds: string[]; capitanId: string | null; puntoEncuentroId: string | null }> = {};
    
    asignaciones.forEach((asignacion) => {
      const salidaIdx = asignacion.salida_index ?? 0;
      const grupo = gruposPredicacion.find(g => g.id === asignacion.grupo_id);
      if (grupo) {
        if (!porSalida[salidaIdx]) {
          porSalida[salidaIdx] = { grupoNums: [], territorioIds: [], capitanId: null, puntoEncuentroId: null };
        }
        porSalida[salidaIdx].grupoNums.push(grupo.numero.toString());
        // Soportar territorio_ids o territorio_id
        const terrIds = asignacion.territorio_ids?.length ? asignacion.territorio_ids : (asignacion.territorio_id ? [asignacion.territorio_id] : []);
        terrIds.forEach(tid => {
          if (!porSalida[salidaIdx].territorioIds.includes(tid)) {
            porSalida[salidaIdx].territorioIds.push(tid);
          }
        });
        if (asignacion.capitan_id) {
          porSalida[salidaIdx].capitanId = asignacion.capitan_id;
        }
        if (asignacion.punto_encuentro_id) {
          porSalida[salidaIdx].puntoEncuentroId = asignacion.punto_encuentro_id;
        }
      }
    });

    // Construir las líneas de display ordenadas por salida_index
    const lineas = Object.entries(porSalida)
      .sort(([a], [b]) => parseInt(a) - parseInt(b))
      .map(([_, data]) => {
        const territorioNums = data.territorioIds
          .map(tid => territorios.find(t => t.id === tid)?.numero)
          .filter((n): n is string => !!n)
          .sort((a, b) => {
            const numA = parseInt(a, 10);
            const numB = parseInt(b, 10);
            if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
            return a.localeCompare(b);
          });
        const capitan = data.capitanId
          ? participantes.find(p => p.id === data.capitanId)
          : null;
        const puntoEncuentro = data.puntoEncuentroId
          ? puntos.find(p => p.id === data.puntoEncuentroId)
          : null;
        return {
          grupos: data.grupoNums.sort((a, b) => parseInt(a) - parseInt(b)),
          territorioIds: data.territorioIds,
          territorioNumeros: territorioNums,
          capitanNombre: capitan ? `${capitan.nombre} ${capitan.apellido}` : null,
          puntoEncuentroNombre: puntoEncuentro?.nombre || null,
          puntoEncuentroDireccion: puntoEncuentro?.direccion || null,
          puntoEncuentroUrl: puntoEncuentro?.url_maps || null
        };
      });

    // Función para formatear grupos - todos en una línea separados por guión
    const formatGrupos = (grupos: string[]) => {
      return grupos.join("-");
    };

    return (
      <>
        {/* Cada salida es una franja de igual altura en todas las columnas, con línea entre ellas */}
        <TableCell className="border-r p-0 text-center text-sm font-medium align-middle">
          <div className="flex flex-col justify-center h-full">
            {(lineas.length > 0 ? lineas : [null]).map((_, idx) => (
              <div key={idx} className={franjaSalida(idx)}>
                {textoHora(horario)}
              </div>
            ))}
          </div>
        </TableCell>
        {/* Columna GRUPOS - solo en mañana */}
        {esMananaSector && (
          <TableCell className="border-r p-0 align-middle">
            <div className="flex flex-col justify-center h-full">
              {lineas.length > 0 ? (
                lineas.map((linea, idx) => (
                  <div 
                    key={idx} 
                    className={cn(franjaSalida(idx), "text-sm font-semibold text-primary")}
                  >
                    {formatGrupos(linea.grupos)}
                  </div>
                ))
              ) : (
                <div className="px-2 py-2 text-center text-sm text-muted-foreground">-</div>
              )}
            </div>
          </TableCell>
        )}
        {/* PUNTOS DE ENCUENTRO */}
        <TableCell className="border-r p-0 align-middle">
          <PopoverGrupos
            fecha={fecha}
            horario={horario}
            horarios={horarios}
            puntos={puntos}
            territorios={territorios}
            participantes={participantes}
            gruposPredicacion={gruposPredicacion}
            diasEspeciales={diasEspeciales}
            entrada={entrada}
            onCrearEntrada={safeCrearEntrada}
            onActualizarEntrada={safeActualizarEntrada}
            onEliminarEntrada={safeEliminarEntrada}
            isCreating={isCreating}
            readOnly={readOnly}
          >
            <div className="flex flex-col justify-center w-full h-full">
              {lineas.length > 0 ? (
                lineas.map((linea, idx) => (
                  <div 
                    key={idx} 
                    className={cn(franjaSalida(idx), "text-sm")}
                  >
                    {linea.puntoEncuentroNombre ? (
                      <div className="flex flex-col items-center">
                        <span className="font-medium">{linea.puntoEncuentroNombre}</span>
                        {linea.puntoEncuentroDireccion && (
                          linea.puntoEncuentroUrl ? (
                            <a
                              href={linea.puntoEncuentroUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-primary hover:underline"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {linea.puntoEncuentroDireccion}
                            </a>
                          ) : (
                            <span className="text-xs text-muted-foreground">{linea.puntoEncuentroDireccion}</span>
                          )
                        )}
                      </div>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </div>
                ))
              ) : (
                <div className="px-2 py-2 text-sm text-muted-foreground text-center">-</div>
              )}
            </div>
          </PopoverGrupos>
        </TableCell>
        {/* TERRITORIO */}
        <TableCell className="border-r p-0 align-middle">
          <div className="flex flex-col justify-center h-full">
            {lineas.length > 0 ? (
              lineas.map((linea, idx) => (
                <div 
                  key={idx} 
                  className={cn(franjaSalida(idx), "text-sm font-medium")}
                >
                  <TerritorioLink territorioIds={linea.territorioIds} territorios={territorios} />
                </div>
              ))
            ) : (
              <div className="px-2 py-2 text-center text-sm text-muted-foreground">-</div>
            )}
          </div>
        </TableCell>
        {/* CAPITÁN */}
        <TableCell className={cn("p-0 align-middle", esMananaSector && "border-r-2 border-muted-foreground/40")}>
          <div className="flex flex-col justify-center h-full">
            {lineas.length > 0 ? (
              lineas.map((linea, idx) => (
                <div 
                  key={idx} 
                  className={cn(franjaSalida(idx), "text-sm")}
                >
                  {linea.capitanNombre || "-"}
                </div>
              ))
            ) : (
              <div className="px-2 py-2 text-center text-sm text-muted-foreground">-</div>
            )}
          </div>
        </TableCell>
      </>
    );
  };

  const renderCeldasEntrada = (fecha: string, entrada: ProgramaConDetalles, horario: HorarioSalida, esMananaSector: boolean) => {
    // Check for mensaje especial in this specific horario
    if (entrada.es_mensaje_especial && !entrada.colspan_completo) {
      const numCeldas = esMananaSector ? 5 : 4;
      return (
        <>
          <TableCell className="border-r text-center text-sm font-medium">
            {textoHora(horario)}
          </TableCell>
          <TableCell colSpan={numCeldas - 1} className={cn("text-center italic text-muted-foreground text-sm", esMananaSector && "border-r-2 border-muted-foreground/40")}>
            {entrada.mensaje_especial}
          </TableCell>
        </>
      );
    }

    // Renderizar cuadrícula de grupos si es por grupos
    if (entrada.es_por_grupos) {
      return renderGruposGrid(entrada, horario, fecha, esMananaSector);
    }

    // Salida por grupo individual sin detalle por grupo (cartas / teléfono):
    // se muestra en una sola línea, con el superintendente de cada grupo a cargo.
    if (esIndividualSinDetalle(entrada)) {
      const idsTerr = entrada.territorio_ids?.length > 0
        ? entrada.territorio_ids
        : (entrada.territorio_id ? [entrada.territorio_id] : []);
      return (
        <>
          <TableCell className="border-r text-center text-sm font-medium">
            {textoHora(horario)}
          </TableCell>
          <TableCell colSpan={esMananaSector ? 3 : 2} className="border-r text-sm p-0">
            <CeldaEditable
              entrada={entrada}
              fecha={fecha}
              horario={horario}
              horarios={horarios}
              puntos={puntos}
              territorios={territorios}
              participantes={participantes}
              gruposPredicacion={gruposPredicacion}
              diasEspeciales={diasEspeciales}
              onCrearEntrada={safeCrearEntrada}
              onActualizarEntrada={safeActualizarEntrada}
              onEliminarEntrada={safeEliminarEntrada}
              isCreating={isCreating}
              readOnly={readOnly}
            >
              <div className="px-2 py-3 w-full text-center">
                <span className="font-semibold text-primary">{ETIQUETA_INDIVIDUAL_SIN_DETALLE}</span>
                {idsTerr.length > 0 && (
                  <span>
                    : <TerritorioLink territorioIds={idsTerr} territorios={territorios} />
                  </span>
                )}
              </div>
            </CeldaEditable>
          </TableCell>
          <TableCell className={cn("text-sm p-0", esMananaSector && "border-r-2 border-muted-foreground/40")}>
            <div className="px-2 py-3 w-full text-center">{capitanPorGrupo(entrada.asignaciones_grupos)}</div>
          </TableCell>
        </>
      );
    }

    return (
      <>
        <TableCell className="border-r text-center text-sm font-medium">
          {textoHora(horario)}
        </TableCell>
        {/* Columna GRUPOS - solo en mañana, mostrar GENERAL para entradas normales */}
        {esMananaSector && (
          <TableCell className="border-r text-center text-sm font-medium text-primary">GENERAL</TableCell>
        )}
        {/* Punto de Encuentro combinado con Dirección */}
        <TableCell className="border-r text-sm p-0">
          <CeldaEditable
            entrada={entrada}
            fecha={fecha}
            horario={horario}
            horarios={horarios}
            puntos={puntos}
            territorios={territorios}
            participantes={participantes}
            gruposPredicacion={gruposPredicacion}
            diasEspeciales={diasEspeciales}
            onCrearEntrada={safeCrearEntrada}
            onActualizarEntrada={safeActualizarEntrada}
            onEliminarEntrada={safeEliminarEntrada}
            isCreating={isCreating}
            readOnly={readOnly}
          >
            <div className="px-2 py-2 w-full text-center">
              {entrada.punto_encuentro ? (
                <div className="flex flex-col items-center">
                  <span className="font-medium">{entrada.punto_encuentro.nombre}</span>
                  {entrada.punto_encuentro.direccion && (
                    entrada.punto_encuentro.url_maps ? (
                      <a
                        href={entrada.punto_encuentro.url_maps}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-primary hover:underline truncate max-w-[180px]"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {entrada.punto_encuentro.direccion}
                      </a>
                    ) : (
                      <span className="text-xs text-muted-foreground truncate max-w-[180px]">
                        {entrada.punto_encuentro.direccion}
                      </span>
                    )
                  )}
                </div>
              ) : (
                etiquetaPuntoPorModalidad(entrada.modalidad) || "-"
              )}
            </div>
          </CeldaEditable>
        </TableCell>
        {/* Territorio */}
        <TableCell className="border-r text-sm p-0">
          <CeldaEditable
            entrada={entrada}
            fecha={fecha}
            horario={horario}
            horarios={horarios}
            puntos={puntos}
            territorios={territorios}
            participantes={participantes}
            gruposPredicacion={gruposPredicacion}
            diasEspeciales={diasEspeciales}
            onCrearEntrada={safeCrearEntrada}
            onActualizarEntrada={safeActualizarEntrada}
            onEliminarEntrada={safeEliminarEntrada}
            isCreating={isCreating}
            readOnly={readOnly}
          >
            <div className="px-2 py-3 w-full text-center">
              {(() => {
                // Obtener IDs de territorios
                const ids = entrada.territorio_ids?.length > 0 
                  ? entrada.territorio_ids 
                  : (entrada.territorio_id ? [entrada.territorio_id] : []);
                return <TerritorioLink territorioIds={ids} territorios={territorios} />;
              })()}
            </div>
          </CeldaEditable>
        </TableCell>
        {/* Capitán */}
        <TableCell className={cn("text-sm p-0", esMananaSector && "border-r-2 border-muted-foreground/40")}>
          <CeldaEditable
            entrada={entrada}
            fecha={fecha}
            horario={horario}
            horarios={horarios}
            puntos={puntos}
            territorios={territorios}
            participantes={participantes}
            gruposPredicacion={gruposPredicacion}
            diasEspeciales={diasEspeciales}
            onCrearEntrada={safeCrearEntrada}
            onActualizarEntrada={safeActualizarEntrada}
            onEliminarEntrada={safeEliminarEntrada}
            isCreating={isCreating}
            readOnly={readOnly}
          >
            <div className="px-2 py-3 w-full text-center">{entrada.capitan ? `${entrada.capitan.nombre} ${entrada.capitan.apellido}` : "-"}</div>
          </CeldaEditable>
        </TableCell>
      </>
    );
  };

  // Renderizar entrada (mañana o tarde) con rowSpan cuando hay desbalance
  const renderCeldasEntradaConRowSpan = (
    fecha: string, 
    entrada: ProgramaConDetalles, 
    horario: HorarioSalida, 
    esMananaSector: boolean,
    rowSpan: number
  ) => {
    // Si rowSpan es 1, usar el render normal
    if (rowSpan === 1) {
      return renderCeldasEntrada(fecha, entrada, horario, esMananaSector);
    }

    // Para rowSpan > 1, combinar las celdas en una sola con rowSpan
    const puntoNombre = entrada.punto_encuentro?.nombre || "-";
    const puntoDireccion = entrada.punto_encuentro?.direccion || "";
    const puntoUrl = entrada.punto_encuentro?.url_maps || "";
    const territorioIds = entrada.territorio_ids?.length > 0 
      ? entrada.territorio_ids 
      : (entrada.territorio_id ? [entrada.territorio_id] : []);
    const capitanNombre = entrada.capitan 
      ? `${entrada.capitan.nombre} ${entrada.capitan.apellido}` 
      : "-";

    const celdaEditableProps = {
      entrada,
      fecha,
      horario,
      horarios,
      puntos,
      territorios,
      participantes,
      gruposPredicacion,
      diasEspeciales,
      onCrearEntrada: safeCrearEntrada,
      onActualizarEntrada: safeActualizarEntrada,
      onEliminarEntrada: safeEliminarEntrada,
      isCreating,
      readOnly,
    };

    return (
      <>
        {/* Hora */}
        <TableCell rowSpan={rowSpan} className="border-r text-center text-sm font-medium align-middle">
          {textoHora(horario)}
        </TableCell>
        {/* Columna GRUPOS - solo en mañana */}
        {esMananaSector && (
          <TableCell rowSpan={rowSpan} className="border-r text-center text-sm font-medium text-primary align-middle">
            GENERAL
          </TableCell>
        )}
        {/* Punto de Encuentro */}
        <TableCell rowSpan={rowSpan} className="border-r text-sm p-0 align-middle">
          <CeldaEditable {...celdaEditableProps}>
            <div className="px-2 py-2 w-full text-center">
              {entrada.punto_encuentro ? (
                <div className="flex flex-col items-center">
                  <span className="font-medium">{puntoNombre}</span>
                  {puntoDireccion && (
                    puntoUrl ? (
                      <a
                        href={puntoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-primary hover:underline truncate max-w-[180px]"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {puntoDireccion}
                      </a>
                    ) : (
                      <span className="text-xs text-muted-foreground truncate max-w-[180px]">{puntoDireccion}</span>
                    )
                  )}
                </div>
              ) : (
                etiquetaPuntoPorModalidad(entrada.modalidad) || "-"
              )}
            </div>
          </CeldaEditable>
        </TableCell>
        {/* Territorio */}
        <TableCell rowSpan={rowSpan} className="border-r text-sm p-0 align-middle">
          <CeldaEditable {...celdaEditableProps}>
            <div className="px-2 py-3 w-full text-center">
              <TerritorioLink territorioIds={territorioIds} territorios={territorios} />
            </div>
          </CeldaEditable>
        </TableCell>
        {/* Capitán */}
        <TableCell rowSpan={rowSpan} className={cn("text-sm p-0 align-middle", esMananaSector && "border-r-2 border-muted-foreground/40")}>
          <CeldaEditable {...celdaEditableProps}>
            <div className="px-2 py-3 w-full text-center">{capitanNombre}</div>
          </CeldaEditable>
        </TableCell>
      </>
    );
  };


  // Calcular el número máximo de filas para cada fecha
  const getMaxFilas = (fecha: string) => {
    const entradasManana = getEntradasPorTipo(fecha, "manana");
    const entradasTarde = getEntradasPorTipo(fecha, "tarde");
    return Math.max(1, entradasManana.length, entradasTarde.length);
  };

  // Calcular rowSpan para centrar verticalmente cuando hay desbalance entre AM y PM
  const calcularRowSpan = (
    entradasManana: ProgramaConDetalles[],
    entradasTarde: ProgramaConDetalles[],
    maxFilas: number,
    bloqueadoManana: boolean,
    bloqueadoTarde: boolean,
    mensajeReunion: { bloqueoTipo: "manana" | "tarde" } | null
  ) => {
    // Si hay bloqueo o mensaje de reunión, no aplicar rowSpan especial
    const mananaTieneContenido = !bloqueadoManana && !(mensajeReunion?.bloqueoTipo === "manana");
    const tardeTieneContenido = !bloqueadoTarde && !(mensajeReunion?.bloqueoTipo === "tarde");

    const countManana = mananaTieneContenido ? Math.max(1, entradasManana.length) : 1;
    const countTarde = tardeTieneContenido ? Math.max(1, entradasTarde.length) : 1;

    // Calcular el rowSpan para cada entrada cuando hay desbalance
    // Si mañana tiene más filas que tarde, cada entrada de tarde necesita rowSpan
    // y viceversa
    const rowSpanTarde = countTarde < countManana && tardeTieneContenido ? Math.floor(maxFilas / countTarde) : 1;
    const rowSpanManana = countManana < countTarde && mananaTieneContenido ? Math.floor(maxFilas / countManana) : 1;

    return { rowSpanManana, rowSpanTarde, countManana, countTarde };
  };

  return (
    <div className="overflow-x-auto rounded-lg border bg-card print:border-0 print:rounded-none">
      <Table className="min-w-[900px] text-xs sm:text-sm">
        <TableHeader>
          {/* Fila de grupos de horarios */}
          <TableRow className="bg-primary text-primary-foreground hover:bg-primary">
            <TableHead className="border-r border-primary-foreground/20" />
            <TableHead 
              colSpan={5} 
              className="text-center font-bold text-primary-foreground border-r-2 border-primary-foreground/50 text-xs sm:text-sm"
            >
              HORARIO MAÑANA
            </TableHead>
            <TableHead 
              colSpan={4} 
              className="text-center font-bold text-primary-foreground text-xs sm:text-sm"
            >
              HORARIO TARDE
            </TableHead>
          </TableRow>
          {/* Fila de columnas */}
          <TableRow className="bg-primary/80 text-primary-foreground hover:bg-primary/80">
            <TableHead className="font-semibold text-center border-r border-primary-foreground/20 text-primary-foreground w-[70px] sm:w-[90px] text-[10px] sm:text-xs px-1 sm:px-2">
              FECHA
            </TableHead>
            {/* Mañana */}
            <TableHead className="font-semibold text-center border-r border-primary-foreground/20 text-primary-foreground w-[45px] sm:w-[55px] text-[10px] sm:text-xs px-1">
              HORA
            </TableHead>
            <TableHead className="font-semibold text-center border-r border-primary-foreground/20 text-primary-foreground w-[50px] sm:w-[60px] text-[10px] sm:text-xs px-1">
              GRUPOS
            </TableHead>
            <TableHead className="font-semibold text-center border-r border-primary-foreground/20 text-primary-foreground text-[10px] sm:text-xs px-1 sm:px-2 min-w-[120px]">
              PUNTOS DE ENCUENTRO
            </TableHead>
            <TableHead className="font-semibold text-center border-r border-primary-foreground/20 text-primary-foreground w-[40px] sm:w-[50px] text-[10px] sm:text-xs px-1">
              TERR.
            </TableHead>
            <TableHead className="font-semibold text-center border-r-2 border-primary-foreground/50 text-primary-foreground w-[70px] sm:w-[100px] text-[10px] sm:text-xs px-1 sm:px-2">
              CAPITÁN
            </TableHead>
            {/* Tarde */}
            <TableHead className="font-semibold text-center border-r border-primary-foreground/20 text-primary-foreground w-[45px] sm:w-[55px] text-[10px] sm:text-xs px-1">
              HORA
            </TableHead>
            <TableHead className="font-semibold text-center border-r border-primary-foreground/20 text-primary-foreground text-[10px] sm:text-xs px-1 sm:px-2 min-w-[120px]">
              PUNTOS DE ENCUENTRO
            </TableHead>
            <TableHead className="font-semibold text-center border-r border-primary-foreground/20 text-primary-foreground w-[40px] sm:w-[50px] text-[10px] sm:text-xs px-1">
              TERR.
            </TableHead>
            <TableHead className="font-semibold text-center text-primary-foreground w-[70px] sm:w-[100px] text-[10px] sm:text-xs px-1 sm:px-2">
              CAPITÁN
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
        {fechas.map((fecha, fechaIndex) => {
            const mensajeAdicionalExistente = getMensajeAdicionalExistente(fecha);
            const { diaSemana, diaNumero, esFinDeSemana } = formatDia(fecha);
            const mensajeReunion = getMensajeReunion(fecha);

            const bloqueosEspeciales = getBloqueosEspeciales(fecha);
            const bloqueadoCompleto = !!bloqueosEspeciales.completo;
            const bloqueadoManana = bloqueadoCompleto || !!bloqueosEspeciales.manana;
            const bloqueadoTarde = bloqueadoCompleto || !!bloqueosEspeciales.tarde;

            const entradasManana = getEntradasPorTipo(fecha, "manana");
            const entradasTarde = getEntradasPorTipo(fecha, "tarde");
            const maxFilas = getMaxFilas(fecha);

            // Calcular rowSpan para centrado vertical cuando hay desbalance
            const { rowSpanManana, rowSpanTarde, countManana, countTarde } = calcularRowSpan(
              entradasManana,
              entradasTarde,
              maxFilas,
              bloqueadoManana,
              bloqueadoTarde,
              mensajeReunion
            );

            // Generar las filas para este día
            const rows = [];

            // Si hay mensaje adicional, agregar fila de encabezado con mensaje
            if (mensajeAdicionalExistente) {
              const bgColor = mensajeAdicionalExistente.color || "#1e3a5f";
              rows.push(
                <TableRow key={`${fecha}-mensaje`} className="group" style={{ backgroundColor: bgColor }}>
                  <TableCell colSpan={11} className="text-center font-bold text-white py-2 relative">
                    <span className="uppercase tracking-wide">{mensajeAdicionalExistente.mensaje}</span>
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity print:hidden">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-white/70 hover:text-white hover:bg-white/10"
                        onClick={() => safeEliminarMensaje?.(mensajeAdicionalExistente.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            }

            // Determinar en qué filas renderizar las celdas de tarde (con rowSpan si hay menos entradas)
            // Si tarde tiene menos entradas que mañana, las entradas de tarde usan rowSpan
            const tardeIndices = new Set<number>();
            if (countTarde < maxFilas) {
              // Calcular en qué filas poner las entradas de tarde para centrarlas
              for (let t = 0; t < countTarde; t++) {
                tardeIndices.add(t * rowSpanTarde);
              }
            } else {
              // Todas las filas tienen entrada de tarde
              for (let t = 0; t < maxFilas; t++) {
                tardeIndices.add(t);
              }
            }

            // Similar para mañana
            const mananaIndices = new Set<number>();
            if (countManana < maxFilas) {
              for (let m = 0; m < countManana; m++) {
                mananaIndices.add(m * rowSpanManana);
              }
            } else {
              for (let m = 0; m < maxFilas; m++) {
                mananaIndices.add(m);
              }
            }

            // Índice real para las entradas
            let mananaEntradaIdx = 0;
            let tardeEntradaIdx = 0;

            for (let i = 0; i < maxFilas; i++) {
              const esPrimeraFila = i === 0;
              const esUltimaFila = i === maxFilas - 1;

              // Determinar si esta fila debe renderizar celdas de mañana/tarde
              const renderManana = mananaIndices.has(i);
              const renderTarde = tardeIndices.has(i);
              
              const entradaManana = renderManana ? entradasManana[mananaEntradaIdx] : null;
              const entradaTarde = renderTarde ? entradasTarde[tardeEntradaIdx] : null;
              
              // Incrementar índices si renderizamos
              if (renderManana) mananaEntradaIdx++;
              if (renderTarde) tardeEntradaIdx++;

              rows.push(
                <TableRow key={`${fecha}-${i}`} className={cn("group", fechaIndex % 2 === 0 ? "bg-background" : "bg-muted")}>
                  {/* Celda de fecha (solo en primera fila, con rowSpan) */}
                  {esPrimeraFila && (
                    <TableCell 
                      className="border-r text-center align-middle" 
                      rowSpan={maxFilas}
                    >
                      <div className="font-medium capitalize text-xs">{diaSemana}</div>
                      <div className="text-lg font-bold">{diaNumero}</div>
                      {/* Botones para agregar salidas adicionales y día especial */}
                       <div className="flex justify-center gap-1 mt-2 print:hidden">
                         {!bloqueadoManana && (
                           <BotonAgregarFila
                             fecha={fecha}
                             horarios={horarios}
                             puntos={puntos}
                             territorios={territorios}
                             participantes={participantes}
                             gruposPredicacion={gruposPredicacion}
                             diasEspeciales={diasEspeciales}
                             onCrearEntrada={safeCrearEntrada}
                             isCreating={isCreating}
                             tipo="manana"
                           />
                         )}
                         {!bloqueadoTarde && (
                           <BotonAgregarFila
                             fecha={fecha}
                             horarios={horarios}
                             puntos={puntos}
                             territorios={territorios}
                             participantes={participantes}
                             gruposPredicacion={gruposPredicacion}
                             diasEspeciales={diasEspeciales}
                             onCrearEntrada={safeCrearEntrada}
                             isCreating={isCreating}
                             tipo="tarde"
                           />
                         )}
                        {/* Botón para agregar mensaje adicional - solo fines de semana */}
                        {!readOnly && safeCrearMensaje && !getMensajeAdicionalExistente(fecha) && (
                          <Popover 
                            open={mensajeAdicionalOpen === fecha} 
                            onOpenChange={(open) => {
                              setMensajeAdicionalOpen(open ? fecha : null);
                              if (!open) {
                                setTextoMensajeAdicional("");
                                setColorMensajeAdicional("#1e3a5f");
                              }
                            }}
                          >
                            <PopoverTrigger asChild>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-6 w-6 p-0 opacity-50 hover:opacity-100 text-amber-500 hover:text-amber-600"
                                title="Agregar mensaje adicional"
                              >
                                <Star className="h-4 w-4" />
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-72 bg-popover border shadow-lg z-50" align="start">
                              <div className="space-y-4">
                                <h4 className="font-medium text-sm">Agregar mensaje adicional</h4>
                                <div className="space-y-2">
                                  <Label htmlFor="texto-mensaje">Mensaje</Label>
                                  <Input
                                    id="texto-mensaje"
                                    placeholder="Ej: Asamblea Regional"
                                    value={textoMensajeAdicional}
                                    onChange={(e) => setTextoMensajeAdicional(e.target.value)}
                                  />
                                </div>
                                <div className="space-y-2">
                                  <Label>Color de la franja</Label>
                                  <div className="flex gap-2">
                                    {COLORES_MENSAJE_ADICIONAL.map((color) => (
                                      <button
                                        key={color.value}
                                        type="button"
                                        className={`w-8 h-8 rounded-md border-2 transition-all ${
                                          colorMensajeAdicional === color.value 
                                            ? "border-primary ring-2 ring-primary/30 scale-110" 
                                            : "border-transparent hover:border-muted-foreground/50"
                                        }`}
                                        style={{ backgroundColor: color.value }}
                                        onClick={() => setColorMensajeAdicional(color.value)}
                                        title={color.label}
                                      />
                                    ))}
                                  </div>
                                </div>
                                <div className="flex justify-end gap-2">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setMensajeAdicionalOpen(null)}
                                  >
                                    Cancelar
                                  </Button>
                                  <Button
                                    size="sm"
                                    onClick={() => handleCrearMensajeAdicional(fecha)}
                                    disabled={!textoMensajeAdicional.trim()}
                                  >
                                    Guardar
                                  </Button>
                                </div>
                              </div>
                            </PopoverContent>
                          </Popover>
                        )}
                        {/* Indicador y botón para editar mensaje adicional existente (deshabilitado en solo lectura, pero visible) */}
                        {getMensajeAdicionalExistente(fecha) && (safeActualizarMensaje || safeEliminarMensaje) && (
                          <Popover
                            open={!readOnly && mensajeAdicionalOpen === `edit-${fecha}`}
                            onOpenChange={(open) => {
                              if (open) {
                                const mensajeExistente = getMensajeAdicionalExistente(fecha);
                                if (mensajeExistente) {
                                  setTextoMensajeAdicional(mensajeExistente.mensaje);
                                  setColorMensajeAdicional(mensajeExistente.color);
                                  setEditandoMensajeId(mensajeExistente.id);
                                }
                                setMensajeAdicionalOpen(`edit-${fecha}`);
                              } else {
                                setMensajeAdicionalOpen(null);
                                setTextoMensajeAdicional("");
                                setColorMensajeAdicional("#1e3a5f");
                                setEditandoMensajeId(null);
                              }
                            }}
                          >
                            <PopoverTrigger asChild>
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={readOnly}
                                className="h-6 w-6 p-0 text-amber-500 hover:text-amber-600 disabled:opacity-100"
                                title={readOnly ? `Mensaje: ${getMensajeAdicionalExistente(fecha)?.mensaje}` : `Mensaje: ${getMensajeAdicionalExistente(fecha)?.mensaje}. Clic para editar`}
                              >
                                <Star className="h-4 w-4 fill-current" />
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-72 bg-popover border shadow-lg z-50" align="start">
                              <div className="space-y-4">
                                <h4 className="font-medium text-sm">Editar mensaje adicional</h4>
                                <div className="space-y-2">
                                  <Label htmlFor="texto-mensaje-edit">Mensaje</Label>
                                  <Input
                                    id="texto-mensaje-edit"
                                    placeholder="Ej: Asamblea Regional"
                                    value={textoMensajeAdicional}
                                    onChange={(e) => setTextoMensajeAdicional(e.target.value)}
                                  />
                                </div>
                                <div className="space-y-2">
                                  <Label>Color de la franja</Label>
                                  <div className="flex gap-2">
                                    {COLORES_MENSAJE_ADICIONAL.map((color) => (
                                      <button
                                        key={color.value}
                                        type="button"
                                        className={`w-8 h-8 rounded-md border-2 transition-all ${
                                          colorMensajeAdicional === color.value 
                                            ? "border-primary ring-2 ring-primary/30 scale-110" 
                                            : "border-transparent hover:border-muted-foreground/50"
                                        }`}
                                        style={{ backgroundColor: color.value }}
                                        onClick={() => setColorMensajeAdicional(color.value)}
                                        title={color.label}
                                      />
                                    ))}
                                  </div>
                                </div>
                                <div className="flex justify-between">
                                  {safeEliminarMensaje && (
                                    <Button
                                      size="sm"
                                      variant="destructive"
                                      onClick={() => {
                                        if (editandoMensajeId) {
                                          safeEliminarMensaje(editandoMensajeId);
                                          setMensajeAdicionalOpen(null);
                                          setEditandoMensajeId(null);
                                        }
                                      }}
                                    >
                                      Eliminar
                                    </Button>
                                  )}
                                  <div className="flex gap-2 ml-auto">
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => setMensajeAdicionalOpen(null)}
                                    >
                                      Cancelar
                                    </Button>
                                    {safeActualizarMensaje && (
                                      <Button
                                        size="sm"
                                        onClick={() => {
                                          if (editandoMensajeId && textoMensajeAdicional.trim()) {
                                            safeActualizarMensaje({
                                              id: editandoMensajeId,
                                              mensaje: textoMensajeAdicional.trim(),
                                              color: colorMensajeAdicional,
                                            });
                                            setMensajeAdicionalOpen(null);
                                            setTextoMensajeAdicional("");
                                            setColorMensajeAdicional("#1e3a5f");
                                            setEditandoMensajeId(null);
                                          }
                                        }}
                                        disabled={!textoMensajeAdicional.trim()}
                                      >
                                        Guardar
                                      </Button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </PopoverContent>
                          </Popover>
                        )}
                      </div>
                    </TableCell>
                  )}
                  {bloqueadoCompleto ? (
                    esPrimeraFila ? (
                      renderCeldaBloqueo(bloqueosEspeciales.completo!, 9, false)
                    ) : (
                      <>
                        {/* Mañana (bloqueado) - 5 celdas */}
                        <TableCell className="border-r text-center text-sm text-muted-foreground">-</TableCell>
                        <TableCell className="border-r text-center text-sm text-muted-foreground">-</TableCell>
                        <TableCell className="border-r text-sm text-muted-foreground">-</TableCell>
                        <TableCell className="border-r text-center text-sm text-muted-foreground">-</TableCell>
                        <TableCell className="text-center text-sm text-muted-foreground border-r-2 border-muted-foreground/40">-</TableCell>
                        {/* Tarde (bloqueado) - 4 celdas */}
                        <TableCell className="border-r text-center text-sm text-muted-foreground">-</TableCell>
                        <TableCell className="border-r text-sm text-muted-foreground">-</TableCell>
                        <TableCell className="border-r text-center text-sm text-muted-foreground">-</TableCell>
                        <TableCell className="text-center text-sm text-muted-foreground">-</TableCell>
                      </>
                    )
                  ) : (
                    <>
                      {/* Celdas de mañana */}
                      {bloqueadoManana ? (
                        esPrimeraFila ? (
                          renderCeldaBloqueo(bloqueosEspeciales.manana!, 5, true)
                        ) : null
                      ) : (mensajeReunion && mensajeReunion.bloqueoTipo === "manana" && esPrimeraFila) ? (
                        <TableCell colSpan={5} rowSpan={maxFilas} className="text-center font-semibold text-primary bg-primary/5 border-r-2 border-muted-foreground/40 align-middle">
                          {mensajeReunion.mensaje}
                        </TableCell>
                      ) : renderManana ? (
                        entradaManana ? (
                          renderCeldasEntradaConRowSpan(
                            fecha,
                            entradaManana,
                            horarios.find((h) => h.id === entradaManana.horario_id) || horarioManana,
                            true,
                            rowSpanManana
                          )
                        ) : (
                          esPrimeraFila ? (
                            <TableCell
                              colSpan={5}
                              rowSpan={rowSpanManana}
                              className={cn("p-0 align-middle", "border-r-2 border-muted-foreground/40")}
                            >
                              <EntradaCeldaForm
                                fecha={fecha}
                                horario={horarioManana}
                                horarios={horarios}
                                puntos={puntos}
                                territorios={territorios}
                                participantes={participantes}
                                gruposPredicacion={gruposPredicacion}
                                diasEspeciales={diasEspeciales}
                                onSubmit={safeCrearEntrada}
                                onUpdate={safeActualizarEntrada}
                                onDelete={safeEliminarEntrada}
                                isLoading={isCreating}
                              />
                            </TableCell>
                          ) : null
                        )
                      ) : null /* Cubierto por rowSpan de fila anterior */}


                      {/* Celdas de tarde */}
                      {bloqueadoTarde ? (
                        esPrimeraFila ? (
                          renderCeldaBloqueo(bloqueosEspeciales.tarde!, 4, false, maxFilas)
                        ) : null
                      ) : (mensajeReunion && mensajeReunion.bloqueoTipo === "tarde" && esPrimeraFila) ? (
                        <TableCell colSpan={4} rowSpan={maxFilas} className="text-center font-semibold text-primary bg-primary/5 align-middle">
                          {mensajeReunion.mensaje}
                        </TableCell>
                      ) : renderTarde ? (
                        // Renderizar entrada de tarde con rowSpan si hay desbalance
                        entradaTarde ? (
                          renderCeldasEntradaConRowSpan(
                            fecha,
                            entradaTarde,
                            horarios.find((h) => h.id === entradaTarde.horario_id) || horarioTarde,
                            false,
                            rowSpanTarde
                          )
                        ) : (
                          // Celda vacía con rowSpan (primera fila sin entradas de tarde)
                          esPrimeraFila ? (
                            <TableCell 
                              colSpan={4} 
                              rowSpan={rowSpanTarde}
                              className="p-0 align-middle"
                            >
                              <EntradaCeldaForm
                                fecha={fecha}
                                horario={horarioTarde}
                                horarios={horarios}
                                puntos={puntos}
                                territorios={territorios}
                                participantes={participantes}
                                gruposPredicacion={gruposPredicacion}
                                diasEspeciales={diasEspeciales}
                                onSubmit={safeCrearEntrada}
                                onUpdate={safeActualizarEntrada}
                                onDelete={safeEliminarEntrada}
                                isLoading={isCreating}
                              />
                            </TableCell>
                          ) : null
                        )
                      ) : null /* No renderizar celdas de tarde - están cubiertas por rowSpan */}
                    </>
                  )}
                </TableRow>
              );
            }

            return rows;
          })}
        </TableBody>
      </Table>
    </div>
  );
}
