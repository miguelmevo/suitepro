import { horarioEnFecha } from "@/lib/horario-reunion";
import React, { forwardRef, useMemo } from "react";
import { format, parseISO, startOfMonth, endOfMonth, getDay, eachDayOfInterval, startOfWeek, endOfWeek } from "date-fns";
import { es } from "date-fns/locale";
import { HorarioSalida, ProgramaConDetalles, PuntoEncuentro, Territorio, textoHora, territoriosDeAsignacion } from "@/types/programa-predicacion";
import { Participante } from "@/types/grupos-servicio";
import { GrupoPredicacion } from "@/hooks/useGruposPredicacion";
import { CarritoData } from "@/hooks/useCarritos";
import { getColorTheme } from "@/lib/congregation-colors";

interface DiaEspecial {
  id: string;
  nombre: string;
  bloqueo_tipo: string;
}

interface DiasReunionConfig {
  dia_entre_semana?: string;
  hora_entre_semana?: string;
  dia_fin_semana?: string;
  hora_fin_semana?: string;
}

interface MensajeAdicional {
  id: string;
  fecha: string;
  mensaje: string;
  color: string;
}

interface ImpresionProgramaCalendarioProps {
  programa: ProgramaConDetalles[];
  horarios: HorarioSalida[];
  fechas: string[];
  puntos: PuntoEncuentro[];
  territorios: Territorio[];
  participantes: Participante[];
  gruposPredicacion: GrupoPredicacion[];
  diasEspeciales?: DiaEspecial[];
  mensajesAdicionales?: MensajeAdicional[];
  diasReunionConfig?: DiasReunionConfig;
  carritos?: CarritoData[];
  mesAnio: string;
  colorTema?: string;
}

interface DiaCalendario {
  fecha: Date;
  fechaStr: string;
  esMesActual: boolean;
  bloquesManana: BloqueHorario[];
  bloquesTarde: BloqueHorario[];
  reunion: { texto: string; textoLineas: string[]; hora: string; tipo: "manana" | "tarde" } | null;
  mensajeEspecial: string | null;
  mensajeAdicional: { mensaje: string; color: string } | null;
  esPorGrupos: boolean;
  esPorGruposManana: boolean;
  esPorGruposTarde: boolean;
  asignacionesGrupos: AsignacionGrupoCalendario[];
}


interface BloqueHorario {
  salida: string;
  capitan: string;
  territorios: string;
  territorioIds: string[];
  hora: string;
}

interface AsignacionGrupoCalendario {
  grupoNumero: string;
  salida: string;
  puntoNombre: string;
  territorios: string;
  territorioIds: string[];
  capitan: string;
}

interface PuntoSalida {
  numero: number;
  nombre: string;
  direccion: string;
  url_maps: string;
}

/** "09:30" -> "09:30 horas"; "Libre" queda tal cual. */
const conHoras = (hora: string) => (hora === "Libre" ? hora : `${hora} horas`);

export const ImpresionProgramaCalendario = forwardRef<HTMLDivElement, ImpresionProgramaCalendarioProps>(
  ({ programa, horarios, fechas, puntos, territorios, participantes, gruposPredicacion, diasEspeciales, mensajesAdicionales, diasReunionConfig, carritos, mesAnio, colorTema = "blue" }, ref) => {
    
    const theme = getColorTheme(colorTema);
    const pdfColors = theme.pdf;
    const urlBase = typeof window !== 'undefined' ? window.location.origin : '';

    // Helper to render territory numbers as links
    const renderTerrLinks = (terrStr: string, terrIds: string[]) => {
      if (!terrStr) return null;
      const terrNums = terrStr.split(",");
      const matchedTerrs = terrIds
        .map(id => territorios.find(t => t.id === id))
        .filter((t): t is Territorio => !!t)
        .sort((a, b) => parseInt(a.numero) - parseInt(b.numero));
      
      if (matchedTerrs.length === 0) return <>T: {terrStr}</>;
      
      return (
        <>
          T:{" "}
          {matchedTerrs.map((t, i) => (
            <span key={t.id}>
              {i > 0 && ","}
              <a href={`${urlBase}/territorio/${t.id}`} target="_blank" rel="noopener noreferrer">{t.numero}</a>
            </span>
          ))}
        </>
      );
    };

    // Classify schedules (respeta `franja` del horario, fallback por nombre/hora)
    const clasificarHorario = (horario: HorarioSalida): "manana" | "tarde" => {
      const franja = (horario as { franja?: string }).franja;
      if (franja === "manana" || franja === "tarde") return franja;
      const nombreLower = horario.nombre.toLowerCase();
      if (nombreLower.includes("mañana") || nombreLower.includes("manana")) return "manana";
      if (nombreLower.includes("tarde")) return "tarde";
      const hora = parseInt(horario.hora.split(":")[0], 10);
      return hora < 12 ? "manana" : "tarde";
    };

    const horariosManana = horarios.filter(h => clasificarHorario(h) === "manana");
    const horariosTarde = horarios.filter(h => clasificarHorario(h) === "tarde");

    // Get meeting info for a date
    const getMensajeReunion = (fecha: string): { texto: string; textoLineas: string[]; hora: string; tipo: "manana" | "tarde" } | null => {
      const horario = horarioEnFecha(diasReunionConfig, fecha);
      if (!horario) return null;
      const date = parseISO(fecha);
      const diaSemana = format(date, "EEEE", { locale: es }).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const normalizar = (dia: string) => dia?.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "") || "";
      
      if (diaSemana === normalizar(horario.dia_fin_semana || "")) {
        const hora = horario.hora_fin_semana || "10:00";
        const horaNum = parseInt(hora.split(":")[0], 10);
        return { texto: `REUNIÓN PÚBLICA`, textoLineas: ["REUNIÓN PÚBLICA", `${hora.slice(0, 5)} HORAS`], hora, tipo: horaNum < 12 ? "manana" : "tarde" };
      }
      if (diaSemana === normalizar(horario.dia_entre_semana || "")) {
        const hora = horario.hora_entre_semana || "19:30";
        return { texto: `REUNIÓN VIDA Y MINISTERIO CRISTIANO`, textoLineas: ["REUNIÓN VIDA Y", "MINISTERIO CRISTIANO", `${hora.slice(0, 5)} HORAS`], hora, tipo: "tarde" };
      }
      return null;
    };

    // Build calendar data
    const { diasCalendario, semanasCalendario, puntosSalida, sabadosPorGrupos } = useMemo(() => {
      if (fechas.length === 0) return { diasCalendario: [], semanasCalendario: [], puntosSalida: [], sabadosPorGrupos: [] };

      const primerDia = parseISO(fechas[0]);
      const ultimoDia = parseISO(fechas[fechas.length - 1]);
      const mesNum = primerDia.getMonth();
      
      // Calendar grid: start from Monday of the week containing the 1st
      const inicioGrid = startOfWeek(startOfMonth(primerDia), { weekStartsOn: 1 });
      const finGrid = endOfWeek(endOfMonth(primerDia), { weekStartsOn: 1 });
      const todosDias = eachDayOfInterval({ start: inicioGrid, end: finGrid });

      // Collect unique puntos for the "Salida de Grupo" table
      const puntosUsados = new Map<string, PuntoSalida>();
      
      // Track sábados por grupos
      const sabadosGrupos: { fecha: string; asignaciones: AsignacionGrupoCalendario[] }[] = [];

      const dias: DiaCalendario[] = todosDias.map(dia => {
        const fechaStr = format(dia, "yyyy-MM-dd");
        const esMesActual = dia.getMonth() === mesNum;
        
        if (!esMesActual) {
          return {
            fecha: dia, fechaStr, esMesActual, bloquesManana: [], bloquesTarde: [],
            reunion: null, mensajeEspecial: null, mensajeAdicional: null, esPorGrupos: false,
            esPorGruposManana: false, esPorGruposTarde: false, asignacionesGrupos: []
          };
        }

        // Special message (full day)
        const msgEspecialCompleto = programa.find(p => p.fecha === fechaStr && p.es_mensaje_especial && p.colspan_completo);
        if (msgEspecialCompleto) {
          return {
            fecha: dia, fechaStr, esMesActual, bloquesManana: [], bloquesTarde: [],
            reunion: null, mensajeEspecial: msgEspecialCompleto.mensaje_especial || "", mensajeAdicional: null,
            esPorGrupos: false, esPorGruposManana: false, esPorGruposTarde: false, asignacionesGrupos: []
          };
        }


        // Additional message
        const msgAdicional = mensajesAdicionales?.find(m => m.fecha === fechaStr);

        // Morning entries
        const horarioMananaIds = horariosManana.map(h => h.id);
        const horarioTardeIds = horariosTarde.map(h => h.id);

        const entradasManana = programa.filter(
          p => p.fecha === fechaStr && p.horario_id && horarioMananaIds.includes(p.horario_id) && !p.es_mensaje_especial
        );
        const entradasTarde = programa.filter(
          p => p.fecha === fechaStr && p.horario_id && horarioTardeIds.includes(p.horario_id) && !p.es_mensaje_especial
        );

        // Meeting
        const reunion = getMensajeReunion(fechaStr);

        // Check if "por grupos" — detectado por franja de forma independiente,
        // para que una salida normal en la otra franja del mismo día no se pierda
        // (ej.: sábado por grupos en la mañana + salida normal en la tarde).
        const entradaGruposManana = entradasManana.find(e => e.es_por_grupos && e.asignaciones_grupos && e.asignaciones_grupos.length > 0);
        const entradaGruposTarde = entradasTarde.find(e => e.es_por_grupos && e.asignaciones_grupos && e.asignaciones_grupos.length > 0);

        const buildAsignacionesGrupos = (entradaGrupos: ProgramaConDetalles): AsignacionGrupoCalendario[] => {
          const asigs = (entradaGrupos.asignaciones_grupos || []).filter(a => !a.disabled);
          const esPorGrupoIndividual = asigs.every(a => a.salida_index === undefined || a.salida_index === 0);

          if (esPorGrupoIndividual) {
            // "Predicación por grupos" - each group has its own territory
            return asigs.map(a => {
              const grupo = gruposPredicacion.find(g => g.id === a.grupo_id);
              const esFicticio = !!a.grupo_ficticio_id;
              const terrsAsig = territoriosDeAsignacion(a)
                .map((id) => territorios.find((t) => t.id === id))
                .filter((t): t is Territorio => !!t)
                .sort((x, y) => x.numero.localeCompare(y.numero, "es", { numeric: true }));
              const cap = a.capitan_id ? participantes.find(p => p.id === a.capitan_id) : null;
              const puntoAsig = a.punto_encuentro_id ? puntos.find(p => p.id === a.punto_encuentro_id) : null;
              const salidaLabel = puntoAsig
                ? (puntoAsig.numero_salida ? `Salida ${puntoAsig.numero_salida}` : puntoAsig.nombre)
                : "";

              if (puntoAsig) {
                if (!puntosUsados.has(puntoAsig.id)) {
                  puntosUsados.set(puntoAsig.id, {
                    numero: puntoAsig.numero_salida || 0,
                    nombre: puntoAsig.nombre,
                    direccion: puntoAsig.direccion || "",
                    url_maps: puntoAsig.url_maps || ""
                  });
                }
              }

              return {
                grupoNumero: esFicticio ? (a.grupo_ficticio_nombre || "?") : `${grupo?.numero || "?"}`,
                _esFicticio: esFicticio,
                _ordenNumero: esFicticio ? 9999 : (grupo?.numero || 0),
                salida: salidaLabel,
                puntoNombre: salidaLabel,
                territorios: terrsAsig.map((t) => t.numero).join(", "),
                territorioIds: terrsAsig.map((t) => t.id),
                capitan: [cap ? `${cap.nombre} ${cap.apellido}` : "", a.mensaje_visita || ""].filter(Boolean).join(" · ")
              };
            }).sort((a: any, b: any) => a._ordenNumero - b._ordenNumero);
          }

          // "Grupo General" or grouped by salida_index
          const porSalida: Record<number, { grupos: string[]; terrIds: string[]; puntoNombre: string; capitanNombre: string }> = {};
          asigs.forEach(a => {
            const idx = a.salida_index ?? 0;
            const grupo = gruposPredicacion.find(g => g.id === a.grupo_id);
            if (grupo) {
              if (!porSalida[idx]) {
                const puntoAsig = a.punto_encuentro_id ? puntos.find(p => p.id === a.punto_encuentro_id) : null;
                const salidaLabel = puntoAsig
                  ? (puntoAsig.numero_salida ? `SALIDA ${puntoAsig.numero_salida}` : puntoAsig.nombre)
                  : "";
                porSalida[idx] = { grupos: [], terrIds: [], puntoNombre: salidaLabel, capitanNombre: "" };
                if (puntoAsig && !puntosUsados.has(puntoAsig.id)) {
                  puntosUsados.set(puntoAsig.id, { numero: puntoAsig.numero_salida || 0, nombre: puntoAsig.nombre, direccion: puntoAsig.direccion || "", url_maps: puntoAsig.url_maps || "" });
                }
              }
              porSalida[idx].grupos.push(grupo.numero.toString());
              porSalida[idx].terrIds = [...new Set([...porSalida[idx].terrIds, ...territoriosDeAsignacion(a)])];
              if (a.capitan_id) {
                const cap = participantes.find(p => p.id === a.capitan_id);
                porSalida[idx].capitanNombre = cap ? `${cap.nombre} ${cap.apellido}` : "";
              }
            }
          });

          return Object.entries(porSalida)
            .sort(([a], [b]) => parseInt(a) - parseInt(b))
            .map(([, s]) => {
              const terrs = s.terrIds
                .map((id) => territorios.find((t) => t.id === id))
                .filter((t): t is Territorio => !!t)
                .sort((x, y) => x.numero.localeCompare(y.numero, "es", { numeric: true }));
              return {
              grupoNumero: s.grupos.sort((a, b) => parseInt(a) - parseInt(b)).join("-"),
              salida: s.puntoNombre,
              puntoNombre: s.puntoNombre,
              territorios: terrs.map((t) => t.numero).join(", "),
              territorioIds: terrs.map((t) => t.id),
              capitan: s.capitanNombre
              };
            });
        };

        const buildBloque = (entrada: ProgramaConDetalles): BloqueHorario => {
          const horario = horarios.find(h => h.id === entrada.horario_id);
          const punto = puntos.find(p => p.id === entrada.punto_encuentro_id);
          const capitan = participantes.find(p => p.id === entrada.capitan_id);

          let terrNums = "";
          if (entrada.territorio_ids && entrada.territorio_ids.length > 0) {
            terrNums = entrada.territorio_ids
              .map(id => territorios.find(t => t.id === id))
              .filter((t): t is Territorio => !!t)
              .sort((a, b) => parseInt(a.numero) - parseInt(b.numero))
              .map(t => t.numero)
              .join(",");
          }

          if (punto && !puntosUsados.has(punto.id)) {
            puntosUsados.set(punto.id, { numero: punto.numero_salida || 0, nombre: punto.nombre, direccion: punto.direccion || "", url_maps: punto.url_maps || "" });
          }

          const capitanNombre = capitan ? `${capitan.nombre} ${capitan.apellido}` : "";
          const salida = punto
            ? (punto.numero_salida ? `SALIDA ${punto.numero_salida}` : punto.nombre)
            : "";

          return {
            salida,
            capitan: capitanNombre,
            territorios: terrNums,
            territorioIds: entrada.territorio_ids || [],
            hora: textoHora(horario)
          };
        };

        const sortByHora = (a: ProgramaConDetalles, b: ProgramaConDetalles) => {
          const ha = horarios.find(h => h.id === a.horario_id)?.hora || "";
          const hb = horarios.find(h => h.id === b.horario_id)?.hora || "";
          return ha.localeCompare(hb);
        };

        const esPorGruposManana = !!entradaGruposManana;
        const esPorGruposTarde = !!entradaGruposTarde;
        const esPorGrupos = esPorGruposManana || esPorGruposTarde;

        let asignacionesGrupos: AsignacionGrupoCalendario[] = [];
        let bloquesManana: BloqueHorario[] = [];
        let bloquesTarde: BloqueHorario[] = [];

        if (entradaGruposManana) {
          asignacionesGrupos = asignacionesGrupos.concat(buildAsignacionesGrupos(entradaGruposManana));
        } else {
          bloquesManana = [...entradasManana].sort(sortByHora).map(buildBloque);
        }

        if (entradaGruposTarde) {
          asignacionesGrupos = asignacionesGrupos.concat(buildAsignacionesGrupos(entradaGruposTarde));
        } else {
          bloquesTarde = [...entradasTarde].sort(sortByHora).map(buildBloque);
        }

        if (esPorGrupos) {
          sabadosGrupos.push({ fecha: fechaStr, asignaciones: asignacionesGrupos });
        }

        return {
          fecha: dia,
          fechaStr,
          esMesActual,
          bloquesManana,
          bloquesTarde,
          reunion: reunion ? { texto: reunion.texto, textoLineas: reunion.textoLineas, hora: reunion.hora, tipo: reunion.tipo } : null,
          mensajeEspecial: null,
          mensajeAdicional: msgAdicional ? { mensaje: msgAdicional.mensaje, color: msgAdicional.color } : null,
          esPorGrupos,
          esPorGruposManana,
          esPorGruposTarde,
          asignacionesGrupos
        };
      });


      // Split into weeks
      const semanas: DiaCalendario[][] = [];
      for (let i = 0; i < dias.length; i += 7) {
        semanas.push(dias.slice(i, i + 7));
      }

      // Sort puntos by numero
      const sortedPuntos = Array.from(puntosUsados.values()).sort((a, b) => a.numero - b.numero);

      return { diasCalendario: dias, semanasCalendario: semanas, puntosSalida: sortedPuntos, sabadosPorGrupos: sabadosGrupos };
    }, [programa, horarios, fechas, puntos, territorios, participantes, gruposPredicacion, diasEspeciales, mensajesAdicionales, diasReunionConfig]);

    // Get morning schedule name - format "Mañana: 09:30 horas"
    const horarioMananaNombre = horariosManana.length > 0 
      ? `Mañana: ${conHoras(textoHora(horariosManana[0]))}`
      : "Mañana: 09:30 horas";

    const horarioTardeNombre = horariosTarde.length > 0
      ? `Tarde: ${conHoras(textoHora(horariosTarde[0]))}`
      : "Tarde: 19:00 horas";

    const DIAS_NOMBRES = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

    return (
      <div ref={ref} className="cal-print-container">
        <style>{`
          @page {
            size: letter portrait;
            margin: 2mm 4mm;
          }
          @media print {
            * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            html, body { margin: 0; padding: 0; background: white !important; }
            .cal-print-container { padding: 1mm 2mm !important; }
          }
          .cal-print-container {
            font-family: 'Calibri', Arial, sans-serif;
            font-size: 9pt;
            line-height: 1.2;
            width: 100%;
            max-width: 100%;
            margin: 0 auto;
            padding: 8px;
            background: white;
            color: black;
            box-sizing: border-box;
          }
          @media print {
            .cal-print-container { font-size: 6pt; line-height: 1.1; width: 200mm; padding: 1mm 2mm; }
          }
          .cal-title {
            text-align: center;
            font-size: 18pt;
            font-weight: bold;
            margin-bottom: 6px;
            color: ${pdfColors.title};
            text-transform: uppercase;
          }
          @media print { .cal-title { font-size: 10pt; margin-bottom: 2px; } }
          
          .cal-grid {
            width: 100%;
            border-collapse: collapse;
            table-layout: fixed;
            border: 1.5pt solid ${pdfColors.headerDark};
          }
          .cal-grid th {
            background: ${pdfColors.headerDark} !important;
            color: white !important;
            font-weight: bold;
            text-align: center;
            padding: 4px 2px;
            font-size: 12pt;
            text-transform: uppercase;
            border: 1pt solid ${pdfColors.headerDark};
          }
          @media print { .cal-grid th { font-size: 7.5pt; padding: 1px 1px; } }
          
          .cal-cell-full {
            border: 0.5pt solid #ccc;
            vertical-align: top;
            padding: 0;
            width: 14.28%;
          }
          @media print { .cal-cell-full { min-height: 20px; } }
          
          .cal-cell-manana {
            border: 0.5pt solid #ccc;
            border-bottom: none;
            vertical-align: top;
            padding: 3px 5px 2px 5px;
            width: 14.28%;
          }
          .cal-cell-tarde {
            border: 0.5pt solid #ccc;
            border-top: none;
            vertical-align: top;
            padding: 2px 5px 3px 5px;
            width: 14.28%;
          }
          .cal-cell-outside-manana {
            border: 0.5pt solid #ccc;
            border-bottom: none;
            background: #f5f5f5 !important;
            width: 14.28%;
          }
          .cal-cell-outside-tarde {
            border: 0.5pt solid #ccc;
            border-top: none;
            background: #f5f5f5 !important;
            width: 14.28%;
          }
          @media print {
            .cal-cell-manana { padding: 1px 3px 0px 3px; }
            .cal-cell-tarde { padding: 0px 3px 1px 3px; border-top: none; }
          }
          
          
          
          .cal-day-number {
            font-weight: bold;
            font-size: 10pt;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-width: 18px;
            min-height: 18px;
            padding: 1px 4px;
            border-radius: 4px;
            margin-left: 2px;
            margin-right: 4px;
            margin-top: 2px;
            margin-bottom: 1px;
            vertical-align: middle;
            background: ${pdfColors.headerLight};
            color: white;
          }
          @media print { .cal-day-number { font-size: 6pt; padding: 0 1px; min-width: 10px; min-height: 10px; margin-left: 1px; margin-right: 2px; margin-top: 0; margin-bottom: 0; } }
          
          .cal-horario-label {
            font-weight: bold;
            font-size: 7pt;
            color: ${pdfColors.headerDark};
            margin-bottom: 4px;
          }
          @media print { .cal-horario-label { font-size: 5pt; margin-bottom: 1px; } }
          
          .cal-entry {
            font-size: 10.5pt;
            line-height: 1.3;
          }
          @media print { .cal-entry { font-size: 6.5pt; line-height: 1.05; } }

          .cal-salida { font-weight: bold; font-size: 11pt; margin-bottom: 3px; }
          @media print { .cal-salida { font-size: 6.5pt; margin-bottom: 0px; } }

          .cal-capitan { font-size: 9.5pt; color: #333; margin-bottom: 2px; }
          @media print { .cal-capitan { font-size: 6pt; margin-bottom: 0px; } }

          .cal-terr { font-size: 8.5pt; color: #555; }
          .cal-terr a { color: #1a56db; text-decoration: none; }
          @media print { .cal-terr { font-size: 5.5pt; } .cal-terr a { color: #1a56db; text-decoration: none; } }
          
          .cal-tarde-divider {
            display: none;
          }
          
          .cal-tarde-label {
            font-weight: bold;
            font-size: 7pt;
            color: ${pdfColors.headerDark};
            margin-bottom: 4px;
            text-align: center;
          }
          @media print { .cal-tarde-label { font-size: 5pt; margin-bottom: 1px; } }
          
          .cal-especial {
            font-weight: bold;
            text-align: center;
            font-size: 7.5pt;
            color: ${pdfColors.headerDark};
            padding-top: 4px;
          }
          @media print { .cal-especial { font-size: 5pt; } }
          
          .cal-reunion {
            font-weight: bold;
            font-size: 7.5pt;
            color: ${pdfColors.headerDark};
            text-align: center;
            display: flex;
            align-items: center;
            justify-content: center;
            flex: 1;
            background: ${pdfColors.headerDark}15;
            border-radius: 2px;
            padding: 2px 4px;
            line-height: 1.3;
          }
          @media print { .cal-reunion { font-size: 5pt; padding: 0px 1px; } }
          
          .cal-por-grupos {
            font-weight: bold;
            font-size: 10.5pt;
            color: ${pdfColors.headerDark};
            display: flex;
            align-items: center;
            justify-content: center;
            text-align: center;
            flex: 1;
          }
          .cal-por-grupos a {
            color: ${pdfColors.headerDark};
            text-decoration: none;
          }
          @media print { .cal-por-grupos { font-size: 6pt; } }

          /* Bottom sections */
          .cal-bottom-section {
            margin-top: 8px;
            display: flex;
            gap: 10px;
            flex-wrap: wrap;
          }
          @media print { .cal-bottom-section { margin-top: 2px; gap: 4px; } }

          .cal-bottom-table {
            border-collapse: separate;
            border-spacing: 0;
            font-size: 10pt;
            border: 1.5pt solid ${pdfColors.headerDark};
            border-radius: 6px;
            overflow: hidden;
          }
          @media print { .cal-bottom-table { font-size: 6pt; } }

          .cal-bottom-table th {
            background: ${pdfColors.headerDark} !important;
            color: white !important;
            font-weight: bold;
            padding: 5px 8px;
            text-align: left;
            font-size: 10.5pt;
            border: none;
            border-right: 0.1pt solid rgba(255,255,255,0.3);
          }
          .cal-bottom-table th:last-child { border-right: none; }
          @media print { .cal-bottom-table th { padding: 1px 3px; font-size: 6pt; } }

          .cal-bottom-table td {
            padding: 4px 8px;
            border: 0.1pt solid #e0e0e0;
            border-left: 0.1pt solid #e0e0e0;
            border-right: 0.1pt solid #e0e0e0;
            font-size: 10pt;
          }
          .cal-bottom-table td:first-child { border-left: none; }
          .cal-bottom-table td:last-child { border-right: none; }
          .cal-bottom-table tr:last-child td { border-bottom: none; }
          @media print { .cal-bottom-table td { padding: 1px 3px; font-size: 5.5pt; } }
          
          .cal-bottom-table a.cal-link-direccion {
            color: ${pdfColors.link};
            text-decoration: none;
          }
          
          .cal-grupos-section {
            border: 1.5pt solid ${pdfColors.headerDark};
            border-radius: 4px;
            overflow: hidden;
            display: flex;
            flex-direction: column;
          }
          @media print { .cal-grupos-section { font-size: 6pt; } }

          .cal-grupos-section h4 {
            background: ${pdfColors.headerDark} !important;
            color: white !important;
            font-weight: bold;
            font-size: 10.5pt;
            margin: 0;
            padding: 5px 8px;
          }
          @media print { .cal-grupos-section h4 { font-size: 6pt; padding: 1px 3px; } }

          .cal-grupos-content {
            flex: 1;
            display: flex;
            flex-direction: column;
            justify-content: center;
            padding: 6px 10px;
          }
          @media print { .cal-grupos-content { padding: 2px 4px; } }

          .cal-grupos-fecha {
            font-weight: bold;
            font-size: 10pt;
            margin-top: 6px;
          }
          @media print { .cal-grupos-fecha { font-size: 6pt; margin-top: 1px; } }

          .cal-grupos-asignacion {
            font-size: 9.5pt;
            padding-left: 10px;
            margin-top: 2px;
            line-height: 1.4;
            display: flex;
          }
          .cal-grupos-asignacion .cal-grupo-info {
            min-width: 0;
          }
          .cal-grupos-asignacion .cal-grupo-terr {
            white-space: nowrap;
            padding-left: 16px;
          }
          @media print { .cal-grupos-asignacion { font-size: 5.5pt; padding-left: 4px; margin-top: 0px; line-height: 1.15; } }

          /* Carritos section */
          .cal-carritos-section {
            margin-top: 8px;
            border: 1.5pt solid ${pdfColors.headerDark};
            border-radius: 6px;
            overflow: hidden;
            font-size: 10pt;
          }
          @media print { .cal-carritos-section { margin-top: 2px; font-size: 6pt; } }
          .cal-carritos-section h4 {
            background: ${pdfColors.headerDark} !important;
            color: white !important;
            font-weight: bold;
            padding: 5px 8px;
            font-size: 10.5pt;
            margin: 0;
          }
          @media print { .cal-carritos-section h4 { padding: 1px 3px; font-size: 6pt; } }
          .cal-carritos-content {
            padding: 6px 10px;
            line-height: 1.5;
          }
          @media print { .cal-carritos-content { padding: 2px 4px; line-height: 1.2; } }
          .cal-carritos-content a {
            color: ${pdfColors.link};
            text-decoration: none;
          }
        `}</style>

        <div className="cal-title">
          Calendario de predicación {mesAnio.charAt(0).toUpperCase() + mesAnio.slice(1)}
        </div>

        <table className="cal-grid">
          <thead>
            <tr>
              {DIAS_NOMBRES.map(dia => (
                <th key={dia}>{dia}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {semanasCalendario.map((semana, sIdx) => {
              return (
                <React.Fragment key={sIdx}>
                  {/* ── MAÑANA ROW ── */}
                  <tr>
                    {semana.map((dia, dIdx) => {
                      if (!dia.esMesActual) {
                        return <td key={dIdx} className="cal-cell-outside-manana" />;
                      }

                      const diaNum = format(dia.fecha, "d");
                      const reunionEsManana = dia.reunion?.tipo === "manana";
                      const esPorGruposCalendario = dia.esPorGruposManana && dia.asignacionesGrupos.length > 0;

                      // Special message spans both rows
                      if (dia.mensajeEspecial) {
                        return (
                          <td key={dIdx} className="cal-cell-manana" rowSpan={2} style={{ verticalAlign: "middle" }}>
                            <span className="cal-day-number">{diaNum}</span>
                            <div className="cal-especial" style={{ whiteSpace: "pre-line" }}>{dia.mensajeEspecial}</div>
                          </td>
                        );
                      }

                      return (
                        <td key={dIdx} className="cal-cell-manana">
                          {reunionEsManana ? (
                            <>
                              <div style={{ marginBottom: "2px" }}><span className="cal-day-number">{diaNum}</span></div>
                              <div className="cal-reunion">
                                <div>
                                  {dia.reunion!.textoLineas.map((linea, li) => (
                                    <div key={li}>{linea}</div>
                                  ))}
                                </div>
                              </div>
                            </>
                          ) : esPorGruposCalendario ? (
                            <>
                              <div className="cal-horario-label">
                                <span className="cal-day-number">{diaNum}</span>
                                {horarioMananaNombre}
                              </div>
                              <div className="cal-por-grupos">
                                <a href="#pred-por-grupos">
                                  PREDICACIÓN<br/>POR GRUPOS
                                </a>
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="cal-horario-label">
                                <span className="cal-day-number">{diaNum}</span>
                                {dia.bloquesManana.length > 0 ? `Mañana: ${conHoras(dia.bloquesManana[0].hora)}` : "\u00A0"}
                              </div>
                              {dia.bloquesManana.length === 0 ? (
                                <div className="cal-entry">
                                  <div className="cal-salida">{"\u00A0"}</div>
                                  <div className="cal-capitan">{"\u00A0"}</div>
                                  <div className="cal-terr">{"\u00A0"}</div>
                                </div>
                              ) : (
                                dia.bloquesManana.map((b, bi) => (
                                  <React.Fragment key={bi}>
                                    {bi > 0 && (
                                      <div className="cal-horario-label" style={{ marginTop: 4 }}>
                                        Mañana: {conHoras(b.hora)}
                                      </div>
                                    )}
                                    <div className="cal-entry">
                                      <div className="cal-salida">{b.salida ? b.salida : "\u00A0"}</div>
                                      <div className="cal-capitan">{b.capitan ? `C: ${b.capitan}` : "\u00A0"}</div>
                                      <div className="cal-terr">{b.territorios ? renderTerrLinks(b.territorios, b.territorioIds) : "\u00A0"}</div>
                                    </div>
                                  </React.Fragment>
                                ))
                              )}
                            </>
                          )}

                        </td>
                      );
                    })}
                  </tr>

                  {/* ── TARDE ROW ── */}
                  <tr>
                    {semana.map((dia, dIdx) => {
                      if (!dia.esMesActual) {
                        return <td key={dIdx} className="cal-cell-outside-tarde" />;
                      }

                      // Skip if mensajeEspecial (already rowSpan=2)
                      if (dia.mensajeEspecial) {
                        return null;
                      }

                      const reunionEsTarde = dia.reunion?.tipo === "tarde";
                      const esPorGruposCalendarioTarde = dia.esPorGruposTarde && dia.asignacionesGrupos.length > 0;

                      return (
                        <td key={dIdx} className="cal-cell-tarde">
                          {reunionEsTarde ? (
                            <div className="cal-reunion">
                              <div>
                                {dia.reunion!.textoLineas.map((linea, li) => (
                                  <div key={li}>{linea}</div>
                                ))}
                              </div>
                            </div>
                          ) : esPorGruposCalendarioTarde ? (
                            <div className="cal-por-grupos">
                              <a href="#pred-por-grupos">
                                PREDICACI\u00D3N<br/>POR GRUPOS
                              </a>
                            </div>
                          ) : (
                            <>
                              <div className="cal-tarde-label">{dia.bloquesTarde.length > 0 ? `Tarde: ${conHoras(dia.bloquesTarde[0].hora)}` : "\u00A0"}</div>
                              {dia.bloquesTarde.length === 0 ? (
                                <div className="cal-entry">
                                  <div className="cal-salida">{"\u00A0"}</div>
                                  <div className="cal-capitan">{"\u00A0"}</div>
                                  <div className="cal-terr">{"\u00A0"}</div>
                                </div>
                              ) : (
                                dia.bloquesTarde.map((b, bi) => (
                                  <React.Fragment key={bi}>
                                    {bi > 0 && (
                                      <div className="cal-tarde-label" style={{ marginTop: 4 }}>
                                        Tarde: {conHoras(b.hora)}
                                      </div>
                                    )}
                                    <div className="cal-entry">
                                      <div className="cal-salida">{b.salida ? b.salida : "\u00A0"}</div>
                                      <div className="cal-capitan">{b.capitan ? `C: ${b.capitan}` : "\u00A0"}</div>
                                      <div className="cal-terr">{b.territorios ? renderTerrLinks(b.territorios, b.territorioIds) : "\u00A0"}</div>
                                    </div>
                                  </React.Fragment>
                                ))
                              )}
                            </>
                          )}

                        </td>
                      );
                    })}
                  </tr>
                </React.Fragment>
              );
            })}
          </tbody>
        </table>

        {/* Bottom sections - two column layout */}
        {(puntosSalida.length > 0 || sabadosPorGrupos.length > 0) && (
          <div id="pred-por-grupos" className="cal-bottom-section" style={{ display: "flex", gap: "10px", alignItems: "stretch" }}>
            {/* Left half: Puntos de encuentro table */}
            <div style={{ flex: "1", minWidth: 0 }}>
            {puntosSalida.length > 0 && (
                <table className="cal-bottom-table" style={{ width: "100%", border: `1.5pt solid ${pdfColors.headerDark}`, borderRadius: "4px", overflow: "hidden" }}>
                  <thead>
                    <tr>
                      <th style={{ textAlign: "center", whiteSpace: "nowrap" }}>Nro.<br/>Salida</th>
                      <th>Punto de Encuentro</th>
                      <th>Dirección</th>
                    </tr>
                  </thead>
                  <tbody>
                    {puntosSalida.map((punto, idx) => (
                      <tr key={idx}>
                        <td style={{ textAlign: "center", width: "50px" }}>{punto.numero || "-"}</td>
                        <td>{punto.nombre}</td>
                        <td>
                          {punto.url_maps ? (
                            <a href={punto.url_maps} target="_blank" rel="noopener noreferrer" className="cal-link-direccion">
                              {punto.direccion}
                            </a>
                          ) : punto.direccion}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Right half: Predicación por grupos + Carritos stacked */}
            <div style={{ flex: "1", minWidth: 0, display: "flex", flexDirection: "column", gap: "10px" }}>
              {sabadosPorGrupos.length > 0 && (
                <div className="cal-grupos-section" style={{ margin: 0 }}>
                  <h4>Predicación por grupos</h4>
                  <div className="cal-grupos-content">
                  {(() => {
                    // Group into rows of 2
                    const rows: typeof sabadosPorGrupos[] = [];
                    for (let i = 0; i < sabadosPorGrupos.length; i += 2) {
                      rows.push(sabadosPorGrupos.slice(i, i + 2));
                    }
                    return rows.map((row, rIdx) => (
                      <div key={rIdx} style={{ display: "flex", gap: "16px", marginBottom: rIdx < rows.length - 1 ? "10px" : 0 }}>
                        {row.map((sabado, cIdx) => {
                          const fechaFormateada = format(parseISO(sabado.fecha), "EEEE d 'de' MMMM", { locale: es });
                          return (
                            <div key={cIdx} style={{ flex: "1", minWidth: 0 }}>
                              <div className="cal-grupos-fecha" style={{ textTransform: "capitalize" }}>
                                {fechaFormateada}:
                              </div>
                              {sabado.asignaciones.map((a, aIdx) => (
                                <div key={aIdx} className="cal-grupos-asignacion cal-terr">
                                  <span className="cal-grupo-info">
                                    <strong>Grupo {a.grupoNumero}:</strong>
                                    {a.puntoNombre && ` ${a.puntoNombre}`}
                                  </span>
                                  <span className="cal-grupo-terr">
                                    {a.territorios ? renderTerrLinks(a.territorios, a.territorioIds) : ""}
                                  </span>
                                </div>
                              ))}
                            </div>
                          );
                        })}
                        {row.length === 1 && <div style={{ flex: "1" }} />}
                      </div>
                    ));
                  })()}
                  </div>
                </div>
              )}

              {carritos && carritos.length > 0 && (
                <div className="cal-carritos-section">
                  <h4>Ubicación de Carritos</h4>
                  <div className="cal-carritos-content">
                    {carritos.map((c, idx) => (
                      <React.Fragment key={c.id}>
                        {idx > 0 && " / "}
                        <strong>{c.ubicacion}:</strong>{" "}
                        {c.url_maps ? (
                          <a href={c.url_maps} target="_blank" rel="noopener noreferrer">
                            {c.direccion || "Ver mapa"}
                          </a>
                        ) : (
                          c.direccion || ""
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }
);

ImpresionProgramaCalendario.displayName = "ImpresionProgramaCalendario";
