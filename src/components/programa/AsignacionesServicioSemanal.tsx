import { compartirEnAndroid, esAppAndroid } from "@/lib/compartirAndroid";
import { horarioEnFecha, reunionDeSemana, type ConfigDiasReunion } from "@/lib/horario-reunion";
import { useState, useMemo, useEffect, useRef } from "react";
import { addDays, format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { toPng } from "html-to-image";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Wrench,
  ChevronLeft,
  ChevronRight,
  Volume2,
  Video,
  Monitor,
  Presentation,
  Mic,
  DoorOpen,
  Armchair,
  Sparkles,
  Coffee,
  Share2,
  ChevronDown,
  SlidersHorizontal,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCongregacionId } from "@/contexts/CongregacionContext";
import { useParticipantes } from "@/hooks/useParticipantes";
import { useGruposPredicacion } from "@/hooks/useGruposPredicacion";
import { TIPOS_ASIGNACION_SERVICIO } from "@/hooks/useAsignacionesServicio";
import { Skeleton } from "@/components/ui/skeleton";
import { useConfiguracionSistema } from "@/hooks/useConfiguracionSistema";
import { Button } from "@/components/ui/button";
import { usePermisos } from "@/hooks/usePermisos";
import { AjustesHoyPanel, hayBorradorAjustes, type PuestoAjuste } from "@/components/programa/AjustesHoyPanel";

type IconCfg = { icon: typeof Mic; color: string; label?: string };

const ICONS_POR_TIPO: Record<string, IconCfg> = {
  audio: { icon: Volume2, color: "text-sky-600", label: "Audio" },
  video: { icon: Video, color: "text-violet-600", label: "Video" },
  zoom: { icon: Monitor, color: "text-blue-600", label: "Zoom" },
  plataforma: { icon: Presentation, color: "text-indigo-600", label: "Plataforma" },
  pasillo_1: { icon: Mic, color: "text-emerald-600", label: "Pasillo" },
  pasillo_2: { icon: Mic, color: "text-emerald-600", label: "Pasillo" },
  acomodador_auditorio: { icon: Armchair, color: "text-amber-600", label: "Auditorio" },
  acomodador_entrada_1: { icon: DoorOpen, color: "text-orange-600", label: "Entrada" },
  acomodador_entrada_2: { icon: DoorOpen, color: "text-orange-600", label: "Entrada" },
  aseo_1: { icon: Sparkles, color: "text-teal-600" },
  aseo_2: { icon: Sparkles, color: "text-teal-600" },
  aseo_3: { icon: Sparkles, color: "text-teal-600" },
  aseo_4: { icon: Sparkles, color: "text-teal-600" },
  aseo_5: { icon: Sparkles, color: "text-teal-600" },
  hospitalidad: { icon: Coffee, color: "text-rose-600" },
  hospitalidad_2: { icon: Coffee, color: "text-rose-600" },
  hospitalidad_3: { icon: Coffee, color: "text-rose-600" },
  hospitalidad_4: { icon: Coffee, color: "text-rose-600" },
  hospitalidad_5: { icon: Coffee, color: "text-rose-600" },
};

const DIA_SEMANA_MAP: Record<string, number> = {
  domingo: 0,
  lunes: 1,
  martes: 2,
  miercoles: 3,
  jueves: 4,
  viernes: 5,
  sabado: 6,
};

const BLOQUES: { label: string; tipos: string[] }[] = [
  { label: "Audio / Video", tipos: ["audio", "video", "zoom"] },
  { label: "Micrófonos", tipos: ["plataforma", "pasillo_1", "pasillo_2"] },
  { label: "Acomodación", tipos: ["acomodador_auditorio", "acomodador_entrada_1", "acomodador_entrada_2"] },
  { label: "Aseo", tipos: ["aseo_1", "aseo_2", "aseo_3", "aseo_4", "aseo_5"] },
  { label: "Hospitalidad", tipos: ["hospitalidad", "hospitalidad_2", "hospitalidad_3", "hospitalidad_4", "hospitalidad_5"] },
];


interface AsignacionesServicioSemanalProps {
  publico?: boolean;
  congregacionId?: string;
  isOpen?: boolean;
  onToggle?: () => void;
}

export function AsignacionesServicioSemanal({ publico = false, congregacionId: congregacionIdProp, isOpen, onToggle }: AsignacionesServicioSemanalProps = {}) {
  const congregacionIdCtx = useCongregacionId();
  const congregacionId = publico ? congregacionIdProp : congregacionIdCtx;
  const hoyStr = format(new Date(), "yyyy-MM-dd");
  const mananaStr = format(addDays(new Date(), 1), "yyyy-MM-dd");
  const shareRef = useRef<HTMLDivElement>(null);
  // Copia oculta de ancho fijo usada solo para generar la imagen a compartir,
  // así el formato/tamaño es siempre el mismo sin importar el dispositivo.
  const shareCaptureRef = useRef<HTMLDivElement>(null);
  const [sharing, setSharing] = useState(false);
  const [colapsadoInterno, setColapsadoInterno] = useState(true);
  const colapsado = onToggle ? !isOpen : colapsadoInterno;
  const toggleColapsado = onToggle ?? (() => setColapsadoInterno((v) => !v));

  const ahora = new Date();
  const desde = format(new Date(ahora.getFullYear(), ahora.getMonth() - 1, 1), "yyyy-MM-dd");
  const hasta = format(new Date(ahora.getFullYear(), ahora.getMonth() + 2, 0), "yyyy-MM-dd");

  // Modo público: una sola RPC sin login. Modo autenticado: hooks normales.
  const authParticipantes = useParticipantes();
  const authGrupos = useGruposPredicacion();
  const authConfig = useConfiguracionSistema("asignaciones");
  const authConfigGeneral = useConfiguracionSistema("general");

  const { data: publicoData, isLoading: loadingPublico } = useQuery({
    queryKey: ["asig-servicio-publico", congregacionId, desde, hasta],
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("get_asignaciones_servicio_publico_completo", {
        _congregacion_id: congregacionId,
        _desde: desde,
        _hasta: hasta,
      });
      if (error) throw error;
      return data as { asignaciones: any[]; participantes: any[]; grupos: any[]; configuracion: any[] };
    },
    enabled: publico && !!congregacionId,
  });

  const { data: asignacionesAuth = [], isLoading: loadingAsigAuth } = useQuery({
    queryKey: ["asig-servicio-card", congregacionId, desde, hasta],
    queryFn: async () => {
      if (!congregacionId) return [];
      const { data, error } = await supabase
        .from("programa_asignaciones_servicio")
        .select("*")
        .eq("congregacion_id", congregacionId)
        .eq("activo", true)
        .gte("fecha", desde)
        .lte("fecha", hasta)
        .order("fecha", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
    enabled: !publico && !!congregacionId,
  });

  // Días especiales (motivos) de Asignaciones de Servicio: si la fecha tiene motivos,
  // la tarjeta muestra solo esos motivos en vez del programa.
  const { data: diasEspeciales = [] } = useQuery({
    queryKey: ["asig-servicio-dias-especiales-card", congregacionId, desde, hasta, publico],
    queryFn: async () => {
      if (!congregacionId) return [];
      if (publico) {
        const { data, error } = await (supabase as any).rpc("get_asignaciones_servicio_dias_especiales_publico", {
          _congregacion_id: congregacionId,
          _desde: desde,
          _hasta: hasta,
        });
        if (error) throw error;
        return (data ?? []) as Array<{ fecha: string; slot: number; mensaje: string }>;
      }
      const { data, error } = await (supabase as any)
        .from("asignaciones_servicio_dias_especiales")
        .select("fecha, slot, mensaje")
        .eq("congregacion_id", congregacionId)
        .gte("fecha", desde)
        .lte("fecha", hasta)
        .order("slot");
      if (error) throw error;
      return (data ?? []) as Array<{ fecha: string; slot: number; mensaje: string }>;
    },
    enabled: !!congregacionId,
  });

  const asignacionesBase: any[] = publico ? (publicoData?.asignaciones ?? []) : asignacionesAuth;

  // "Ajustes para hoy" aceptados: se muestran por encima del programa del mes (que no se modifica).
  const { canView } = usePermisos();
  const puedeAjustar = !publico && canView("asignaciones_servicio_ajustes");
  const [editando, setEditando] = useState(false);
  const { data: ajustes = [] } = useQuery({
    queryKey: ["asig-servicio-ajustes", congregacionId, desde, hasta, publico],
    queryFn: async () => {
      if (!congregacionId) return [];
      if (publico) {
        const { data, error } = await (supabase as any).rpc("get_ajustes_servicio_publico", {
          _congregacion_id: congregacionId,
          _desde: desde,
          _hasta: hasta,
        });
        if (error) throw error;
        return (data ?? []) as any[];
      }
      const { data, error } = await (supabase as any)
        .from("asignaciones_servicio_ajustes")
        .select("fecha, tipo_asignacion, participante_id, grupo_predicacion_id")
        .eq("congregacion_id", congregacionId)
        .gte("fecha", desde)
        .lte("fecha", hasta);
      if (error) throw error;
      return (data ?? []) as any[];
    },
    enabled: !!congregacionId,
  });
  const asignaciones: any[] = useMemo(() => {
    if (ajustes.length === 0) return asignacionesBase;
    const porClave = new Map<string, any>();
    ajustes.forEach((a: any) => porClave.set(`${a.fecha}|${a.tipo_asignacion}`, a));
    const usados = new Set<string>();
    const resultado = asignacionesBase.map((a: any) => {
      const k = `${a.fecha}|${a.tipo_asignacion}`;
      const aj = porClave.get(k);
      if (!aj) return a;
      usados.add(k);
      return { ...a, participante_id: aj.participante_id, grupo_predicacion_id: aj.grupo_predicacion_id, notas: null };
    });
    porClave.forEach((aj, k) => {
      if (usados.has(k)) return;
      resultado.push({
        id: `ajuste-${k}`,
        fecha: aj.fecha,
        dia_reunion: "entre_semana",
        tipo_asignacion: aj.tipo_asignacion,
        participante_id: aj.participante_id,
        grupo_predicacion_id: aj.grupo_predicacion_id,
        notas: null,
        activo: true,
      });
    });
    return resultado;
  }, [asignacionesBase, ajustes]);
  const participantes: any[] = publico ? (publicoData?.participantes ?? []) : authParticipantes.participantes;
  const grupos: any[] = publico ? (publicoData?.grupos ?? []) : (authGrupos.grupos ?? []);

  const cfgMap = new Map<string, any>();
  (publicoData?.configuracion ?? []).forEach((c: any) => cfgMap.set(c.clave, c.valor));
  const diasReunionCfg = (publico ? cfgMap.get("dias_reunion") : authConfigGeneral.getConfigValue("dias_reunion")) as
    | ConfigDiasReunion
    | undefined;
  const notaCfg = publico ? cfgMap.get("nota_asignaciones") : authConfig.getConfigValue("nota_asignaciones");
  const nota = notaCfg?.mostrar && notaCfg?.texto ? (notaCfg.texto as string) : null;
  const aseoAreasCfg = (publico ? cfgMap.get("aseo_areas") : authConfig.getConfigValue("aseo_areas")) as { areas?: { label: string }[] } | undefined;
  const aseoCantCfg = (publico ? cfgMap.get("aseo_grupos_por_reunion") : authConfig.getConfigValue("aseo_grupos_por_reunion")) as { cantidad?: number } | undefined;
  const DEFAULT_ASEO_LABELS = ["Auditorio y plataforma", "Baños, hall de entrada y sala B"];
  let aseoLabels: string[] = Array.isArray(aseoAreasCfg?.areas)
    ? aseoAreasCfg!.areas.map((a) => (a?.label || "").trim())
    : [];
  if (aseoLabels.length === 0) {
    const cant = Math.min(Math.max(Number(aseoCantCfg?.cantidad) || 2, 1), 5);
    aseoLabels = Array.from({ length: cant }, (_, i) => DEFAULT_ASEO_LABELS[i] || "");
  }

  const isLoading = publico
    ? loadingPublico
    : (authParticipantes.isLoading || authGrupos.isLoading || loadingAsigAuth);

  const fechas = useMemo(() => {
    const s = new Set<string>();
    asignaciones.forEach((a: any) => s.add(a.fecha));
    diasEspeciales.forEach((d) => s.add(d.fecha));
    return Array.from(s).sort();
  }, [asignaciones, diasEspeciales]);

  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (fechas.length === 0) return;
    // Lun-Vie: mostrar la reunión de entre semana de la SEMANA EN CURSO.
    // Sáb-Dom: mostrar la reunión de fin de semana de la SEMANA EN CURSO.
    // Semana = Lunes a Domingo que contiene hoy.
    const hoy = new Date();
    const dow = hoy.getDay(); // 0=Dom..6=Sab
    const diasDesdeLunes = (dow + 6) % 7; // Lun=0..Dom=6
    // El período "fin de semana" abarca todos los días DESPUÉS de la reunión
    // entre semana hasta el domingo (fin de la semana Lun-Dom), no solo el
    // día exacto de la reunión de fin de semana — así el domingo (o cualquier
    // día después de la reunión de fin de semana) sigue mostrando esa reunión
    // en vez de volver a la de entre semana ya pasada.
    const indiceLunes = (reunionDeSemana(diasReunionCfg, hoy, "entre").fecha.getDay() + 6) % 7; // día de entre semana, Lun=0..Dom=6
    const esFinDeSemana = diasDesdeLunes > indiceLunes;
    const lunes = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - diasDesdeLunes);
    const domingo = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + 6);
    const lunesStr = format(lunes, "yyyy-MM-dd");
    const domingoStr = format(domingo, "yyyy-MM-dd");
    const esDiaFinDeSemana = (f: string) =>
      parseISO(f).getDay() === (DIA_SEMANA_MAP[horarioEnFecha(diasReunionCfg, f)?.dia_fin_semana ?? "domingo"] ?? 0);
    const candidatas = fechas.filter((f) => {
      if (f < lunesStr || f > domingoStr) return false;
      return esFinDeSemana ? esDiaFinDeSemana(f) : !esDiaFinDeSemana(f);
    });
    let target: string | null = candidatas[0] ?? null;
    if (!target) {
      // Fallback: la más cercana del tipo correspondiente
      const tipoFechas = fechas.filter((f) =>
        esFinDeSemana ? esDiaFinDeSemana(f) : !esDiaFinDeSemana(f)
      );
      const hoyStrLocal = format(hoy, "yyyy-MM-dd");
      target = tipoFechas.find((f) => f >= hoyStrLocal) ?? tipoFechas[tipoFechas.length - 1] ?? null;
    }
    setIdx(target ? fechas.indexOf(target) : fechas.length - 1);
  }, [fechas.length, JSON.stringify(diasReunionCfg)]);

  const getNombre = (id: string | null) => {
    if (!id) return null;
    const p = participantes.find((x: any) => x.id === id);
    return p ? `${p.nombre} ${p.apellido}` : null;
  };
  const getGrupo = (id: string | null) => {
    if (!id) return null;
    return grupos.find((x: any) => x.id === id) || null;
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg uppercase">
            <Wrench className="h-5 w-5" strokeWidth={1.75} />
            Asignaciones de Servicio
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Skeleton className="h-32 w-full" />
        </CardContent>
      </Card>
    );
  }

  const fechaActual = fechas[idx];
  const motivosDia = fechaActual
    ? diasEspeciales.filter((d) => d.fecha === fechaActual).sort((a, b) => a.slot - b.slot)
    : [];
  const itemsDia = fechaActual && motivosDia.length === 0 ? asignaciones.filter((a: any) => a.fecha === fechaActual) : [];
  const porTipo = new Map<string, any>();
  itemsDia.forEach((a) => porTipo.set(a.tipo_asignacion, a));
  const date = fechaActual ? parseISO(fechaActual) : null;
  const esHoy = fechaActual === hoyStr;
  // Los ajustes se pueden hacer el mismo día de la reunión y el día anterior.
  const puedeAjustarFecha = fechaActual === hoyStr || fechaActual === mananaStr;

  // Puestos editables de hoy, en el orden de la tarjeta; "base" es el programa del mes sin ajustes.
  const baseDia = new Map<string, any>();
  asignacionesBase.filter((a: any) => a.fecha === fechaActual).forEach((a: any) => baseDia.set(a.tipo_asignacion, a));
  const puestosAjuste: PuestoAjuste[] = BLOQUES.flatMap((b) => b.tipos)
    .filter((tipoVal) => porTipo.has(tipoVal))
    .map((tipoVal) => {
      const cfg = TIPOS_ASIGNACION_SERVICIO.find((t) => t.value === tipoVal);
      const a = porTipo.get(tipoVal);
      const base = baseDia.get(tipoVal);
      const areaIdx = tipoVal.startsWith("aseo_") ? Number(tipoVal.replace("aseo_", "")) - 1 : -1;
      const label = areaIdx >= 0
        ? (aseoLabels[areaIdx] || `Aseo #${areaIdx + 1}`)
        : (ICONS_POR_TIPO[tipoVal]?.label ?? cfg?.label ?? tipoVal);
      return {
        tipo: tipoVal,
        label,
        kind: (cfg?.tipoCampo ?? "individual") as "individual" | "grupo",
        resp: cfg?.respParticipante,
        actual: { participante_id: a?.participante_id ?? null, grupo_id: a?.grupo_predicacion_id ?? null },
        base: { participante_id: base?.participante_id ?? null, grupo_id: base?.grupo_predicacion_id ?? null },
      };
    });
  const opcionesPersonas = (resp: string | undefined, actualId: string | null) =>
    participantes
      .filter(
        (p: any) =>
          p.id === actualId ||
          (p.activo !== false &&
            p.estado_aprobado !== false &&
            !p.es_publicador_inactivo &&
            p.genero === "M" &&
            (!resp || (Array.isArray(p.responsabilidad) && p.responsabilidad.includes(resp))))
      )
      .map((p: any) => ({ id: p.id as string, nombre: `${p.apellido}, ${p.nombre}` }))
      .sort((a: { nombre: string }, b: { nombre: string }) => a.nombre.localeCompare(b.nombre));

  const renderFila = (tipoVal: string, labelOverride: string | null, valor: string, extraKey?: string) => {
    const cfg = ICONS_POR_TIPO[tipoVal];
    const tipoMeta = TIPOS_ASIGNACION_SERVICIO.find((t) => t.value === tipoVal);
    const label = labelOverride ?? cfg?.label ?? tipoMeta?.label ?? tipoVal;
    const IconComp = cfg?.icon;
    const key = extraKey ? `${tipoVal}-${extraKey}` : tipoVal + valor;
    return (
      <div key={key} className="flex items-center justify-between gap-3 text-[13px]">
        <div className="flex items-center gap-1.5">
          {IconComp && <IconComp className={`h-3.5 w-3.5 ${cfg.color}`} strokeWidth={2} />}
          <span className="font-semibold text-foreground/90 shrink-0">{label}:</span>
        </div>
        <span className="text-right text-foreground">{valor}</span>
      </div>
    );
  };

  const renderBloque = (b: typeof BLOQUES[number], fixedWide = false) => {
    const filas: React.ReactNode[] = [];

    if (b.label === "Aseo") {
      b.tipos.forEach((tipoVal, areaIdx) => {
        const a = porTipo.get(tipoVal);
        if (!a) return;
        const g: any = getGrupo(a.grupo_predicacion_id);
        if (!g) return;
        const nombres: string[] = [];
        if (g.superintendente) nombres.push(`${g.superintendente.nombre} ${g.superintendente.apellido}`);
        if (g.auxiliar) nombres.push(`${g.auxiliar.nombre} ${g.auxiliar.apellido}`);
        const cfg = ICONS_POR_TIPO[tipoVal];
        const IconComp = cfg?.icon;
        const areaLabel = aseoLabels[areaIdx];
        filas.push(
          <div key={tipoVal} className="flex items-start justify-between gap-3 text-[13px]">
            <div className="flex items-start gap-1.5 min-w-0 flex-1">
              {IconComp && <IconComp className={`h-3.5 w-3.5 mt-0.5 shrink-0 ${cfg.color}`} strokeWidth={2} />}
              <div className="flex flex-col min-w-0">
                <span className="font-semibold text-foreground/90">G{g.numero}</span>
                {areaLabel && (
                  <span className="text-[11px] text-muted-foreground leading-tight">{areaLabel}</span>
                )}
              </div>
            </div>
            <div className="flex flex-col items-end text-foreground leading-tight shrink-0">
              {nombres.length > 0 ? (
                nombres.map((n, i) => <span key={i}>{n}</span>)
              ) : (
                <span className="text-muted-foreground">—</span>
              )}
            </div>
          </div>
        );
      });


    } else {
      b.tipos.forEach((tipoVal) => {
        const cfg = TIPOS_ASIGNACION_SERVICIO.find((t) => t.value === tipoVal);
        const a = porTipo.get(tipoVal);
        if (!cfg || !a) return;
        if (cfg.tipoCampo === "individual") {
          const v = getNombre(a.participante_id);
          if (v) filas.push(renderFila(tipoVal, null, v));
        } else {
          const g: any = getGrupo(a.grupo_predicacion_id);
          if (g) {
            const responsables: string[] = [];
            if (g.superintendente) responsables.push(`${g.superintendente.nombre} ${g.superintendente.apellido}`);
            if (g.auxiliar) responsables.push(`${g.auxiliar.nombre} ${g.auxiliar.apellido}`);
            const valor = responsables.length ? responsables.join(" / ") : `Grupo ${g.numero}`;
            filas.push(renderFila(tipoVal, `G${g.numero}`, valor));
          }
        }
      });
    }

    if (filas.length === 0) return null;
    return (
      <div key={b.label} className={`rounded-lg border border-border bg-muted/30 p-4 ${b.label === "Hospitalidad" ? (fixedWide ? "col-span-2" : "sm:col-span-2") : ""}`}>
        <div className="pb-2 mb-3 border-b border-border/70">
          <div className="text-sm font-bold uppercase tracking-wide text-foreground">
            {b.label}
          </div>
        </div>
        <div className="space-y-2">{filas}</div>
      </div>
    );
  };

  // fixedWide=true: usado para la imagen a compartir, siempre con el formato
  // "desktop" (2 columnas, título grande) sin importar el ancho real de pantalla.
  const renderShareCard = (fixedWide: boolean) => (
    <div className="bg-background rounded-xl overflow-hidden border border-border py-10">
      <div className="bg-gradient-to-r from-indigo-500 via-purple-500 to-violet-600 text-white px-6 py-5 text-center mx-4 rounded-lg">
        <div className={`font-bold tracking-tight uppercase ${fixedWide ? "text-2xl" : "text-xl sm:text-2xl"}`}>
          Asignación de Departamentos
        </div>
        {date && (
          <div className="text-sm mt-1 opacity-95">
            {(() => {
              const f = format(date, "EEEE d 'de' MMMM 'de' yyyy", { locale: es });
              return f.charAt(0).toUpperCase() + f.slice(1);
            })()}
          </div>
        )}
      </div>
      <div className={`p-4 grid gap-3 ${fixedWide ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-2"}`}>
        {BLOQUES.map((b) => renderBloque(b, fixedWide))}
      </div>
      {nota && (
        <div className="mx-4 mt-2 text-xs text-foreground/80 leading-relaxed rounded-lg border border-border bg-muted/30 p-3 whitespace-pre-wrap">
          {nota}
        </div>
      )}
    </div>
  );

  const handleShare = async () => {
    if (!shareCaptureRef.current || !date) return;
    setSharing(true);
    try {
      const dataUrl = await toPng(shareCaptureRef.current, {
        pixelRatio: 2,
        backgroundColor: "#ffffff",
        cacheBust: true,
      });
      const blob = await (await fetch(dataUrl)).blob();
      const fileName = `asignaciones-${format(date, "yyyy-MM-dd")}.png`;
      const file = new File([blob], fileName, { type: "image/png" });

      if (esAppAndroid) {
        await compartirEnAndroid(blob, fileName, {
          titulo: "Asignaciones de Servicio",
          texto: `Asignaciones del ${format(date, "EEEE d 'de' MMMM", { locale: es })}`,
        });
        return;
      }

      const triggerDownload = () => {
        const a = document.createElement("a");
        a.href = dataUrl;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        toast.success("Imagen descargada. Adjúntala en WhatsApp.");
      };

      const nav: any = navigator;
      const isCoarse = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
      // Web Share API con archivos es confiable principalmente en móvil/tablet.
      // En escritorio (incluido Chrome/Edge/Firefox) suele fallar tras awaits o no estar soportado.
      const canUseShare = isCoarse && nav.canShare && nav.canShare({ files: [file] }) && typeof nav.share === "function";
      if (canUseShare) {
        try {
          await nav.share({
            files: [file],
            title: "Asignaciones de Servicio",
            text: `Asignaciones del ${format(date, "EEEE d 'de' MMMM", { locale: es })}`,
          });
        } catch (err: any) {
          if (err?.name === "AbortError") return;
          triggerDownload();
        }
      } else {
        triggerDownload();
      }
    } catch (e: any) {
      if (e?.name !== "AbortError") {
        toast.error("No se pudo generar la imagen");
      }

    } finally {
      setSharing(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3 cursor-pointer select-none" onClick={toggleColapsado}>
        <CardTitle className="flex items-center justify-between gap-2 text-lg uppercase">
          <span className="flex items-center gap-2">
            <Wrench className="h-5 w-5 text-primary" strokeWidth={1.75} />
            <span className="md:hidden">Asig. Servicio</span>
            <span className="hidden md:inline">Asignaciones de Servicio</span>
          </span>
          <span className="flex items-center gap-2">
            {puedeAjustar && puedeAjustarFecha && itemsDia.length > 0 && !editando && (
              <Button
                variant="outline"
                size="sm"
                className="h-7 gap-1.5 text-xs normal-case"
                onClick={(e) => {
                  e.stopPropagation();
                  setEditando(true);
                }}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span className="sm:hidden">Ajustes</span>
                <span className="hidden sm:inline">Ajustes para hoy</span>
              </Button>
            )}
            {date && itemsDia.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                className="h-7 gap-1.5 text-xs normal-case"
                onClick={(e) => {
                  e.stopPropagation();
                  handleShare();
                }}
                disabled={sharing}
              >
                <Share2 className="hidden sm:block h-3.5 w-3.5" />
                Compartir
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 -mr-1 normal-case pointer-events-none"
              aria-label={colapsado ? "Expandir" : "Colapsar"}
            >
              <ChevronDown className={`h-4 w-4 transition-transform ${colapsado ? "" : "rotate-180"}`} />
            </Button>
          </span>
        </CardTitle>
      </CardHeader>
      {!colapsado && (
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => setIdx((p) => Math.max(0, p - 1))}
            disabled={idx <= 0}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div className="text-center">
            {date ? (
              <>
                <div className={`text-sm font-bold uppercase ${esHoy ? "text-primary" : ""}`}>
                  {format(date, "EEEE d 'de' MMMM", { locale: es })}
                </div>
                {esHoy && (
                  <span className="inline-block mt-0.5 text-[10px] bg-primary text-primary-foreground px-2 py-0.5 rounded-full">
                    Hoy
                  </span>
                )}
              </>
            ) : (
              <span className="text-sm text-muted-foreground">Sin reuniones</span>
            )}
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => setIdx((p) => Math.min(fechas.length - 1, p + 1))}
            disabled={idx >= fechas.length - 1}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        {motivosDia.length > 0 ? (
          <div className="w-full text-center font-bold py-3" style={{ fontSize: "22px", lineHeight: 1.3 }}>
            {motivosDia.map((m) => (
              <div key={m.slot}>{m.mensaje}</div>
            ))}
          </div>
        ) : itemsDia.length === 0 ? (
          <div className="text-sm text-center py-2 text-muted-foreground">
            Sin asignaciones
          </div>
        ) : editando && puedeAjustar && puedeAjustarFecha ? (
          <AjustesHoyPanel
            congregacionId={congregacionId as string}
            fecha={fechaActual}
            puestos={puestosAjuste}
            opcionesPersonas={opcionesPersonas}
            grupos={grupos.filter((g: any) => g.activo !== false).map((g: any) => ({ id: g.id, numero: g.numero }))}
            onCerrar={() => setEditando(false)}
          />
        ) : (
          <>
            {puedeAjustar && puedeAjustarFecha && hayBorradorAjustes(congregacionId, fechaActual) && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs">
                <span>Hay ajustes de hoy sin aceptar (solo los ves tú).</span>
                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setEditando(true)}>
                  Continuar
                </Button>
              </div>
            )}
            <div ref={shareRef}>{renderShareCard(false)}</div>
          </>
        )}



      </CardContent>
      )}

      {/* Copia oculta de ancho fijo, solo para generar la imagen a compartir */}
      {date && itemsDia.length > 0 && (
        <div
          aria-hidden
          style={{ position: "fixed", left: -9999, top: 0, width: 700, pointerEvents: "none" }}
        >
          <div ref={shareCaptureRef}>{renderShareCard(true)}</div>
        </div>
      )}
    </Card>
  );
}
