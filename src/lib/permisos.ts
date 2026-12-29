// Catálogo de módulos y acciones del sistema de permisos granulares.
// Cada módulo representa una pantalla o pestaña independiente. Cada usuario
// puede tener permisos diferentes (ver / crear / editar / eliminar) en cada
// módulo. Ver `has_permission` en la base de datos para la lógica completa
// (incluye fallback a los roles legacy).

export type ModuloPermiso =
  | "inicio"
  | "programas_del_mes"
  | "ui_forzar_desktop"
  | "predicacion_programa"
  | "predicacion_capitanes"
  | "predicacion_capitanes_lista"
  | "predicacion_capitanes_movil"
  | "predicacion_puntos"
  | "predicacion_carritos"
  | "predicacion_territorios"
  | "predicacion_territorios_historial"
  | "predicacion_historial"
  | "reunion_publica_programa"
  | "reunion_publica_lectores"
  | "reunion_publica_historial"
  | "vym_programa"
  | "vym_lectores_ebc"
  | "vym_historial"
  | "asignaciones_servicio"
  | "asignaciones_servicio_ajustes"
  | "configuracion_participantes"
  | "configuracion_grupos"
  | "configuracion_dias_especiales"
  | "ajustes_general"
  | "ajustes_asignaciones"
  | "ajustes_vida_ministerio"
  | "ajustes_reunion_publica"
  | "ajustes_predicacion"
  | "ajustes_carritos"
  | "configuracion_usuarios"
  | "vincular_usuario"
  | "cierre_vym"
  | "cierre_reunion_publica"
  | "cierre_asignaciones_servicio"
  | "cierre_predicacion"
  | "publicacion_reunion_publica"
  | "publicacion_vym"
  | "publicacion_asignaciones_servicio"
  | "publicacion_predicacion";

export type AccionPermiso = "ver" | "crear" | "editar" | "eliminar";

export interface ModuloDef {
  id: ModuloPermiso;
  label: string;
  grupo: string;
}

// Orden y agrupación visual para la matriz
export const MODULOS: ModuloDef[] = [
  { id: "inicio", label: "Inicio", grupo: "General" },
  { id: "programas_del_mes", label: "Programas del Mes", grupo: "General" },
  { id: "ui_forzar_desktop", label: "Forzar versión escritorio en móvil", grupo: "General" },

  { id: "predicacion_programa", label: "Programa mensual", grupo: "Predicación" },
  { id: "predicacion_capitanes", label: "Disponibilidad capitanes", grupo: "Predicación" },
  { id: "predicacion_capitanes_lista", label: "Capitanes autorizados", grupo: "Predicación" },
  { id: "predicacion_capitanes_movil", label: "Capitanes (móvil)", grupo: "Predicación" },
  { id: "predicacion_puntos", label: "Puntos de encuentro", grupo: "Predicación" },
  { id: "predicacion_carritos", label: "Carritos", grupo: "Predicación" },
  { id: "predicacion_territorios", label: "Territorios", grupo: "Predicación" },
  { id: "predicacion_territorios_historial", label: "Historial de territorios", grupo: "Predicación" },
  { id: "predicacion_historial", label: "Historial de programas", grupo: "Predicación" },
  { id: "publicacion_predicacion", label: "Publicar/despublicar programa", grupo: "Predicación" },
  { id: "cierre_predicacion", label: "Cerrar/reabrir programa", grupo: "Predicación" },

  { id: "reunion_publica_programa", label: "Programa", grupo: "Reunión Pública" },
  { id: "reunion_publica_lectores", label: "Lectores Atalaya", grupo: "Reunión Pública" },
  { id: "reunion_publica_historial", label: "Historial RP", grupo: "Reunión Pública" },
  { id: "publicacion_reunion_publica", label: "Publicar/despublicar programa", grupo: "Reunión Pública" },
  { id: "cierre_reunion_publica", label: "Cerrar/reabrir programa", grupo: "Reunión Pública" },

  { id: "vym_programa", label: "Programa VyM", grupo: "Vida y Ministerio" },
  { id: "vym_lectores_ebc", label: "Lectores EBC", grupo: "Vida y Ministerio" },
  { id: "vym_historial", label: "Historial VyM", grupo: "Vida y Ministerio" },
  { id: "publicacion_vym", label: "Publicar/despublicar programa", grupo: "Vida y Ministerio" },
  { id: "cierre_vym", label: "Cerrar/reabrir programa", grupo: "Vida y Ministerio" },

  { id: "asignaciones_servicio", label: "Asignaciones de Servicio", grupo: "Servicio" },
  { id: "asignaciones_servicio_ajustes", label: "Ajustes para hoy (cambios del día)", grupo: "Servicio" },
  { id: "publicacion_asignaciones_servicio", label: "Publicar/despublicar programa", grupo: "Servicio" },
  { id: "cierre_asignaciones_servicio", label: "Cerrar/reabrir programa", grupo: "Servicio" },

  { id: "configuracion_participantes", label: "Participantes", grupo: "Configuración" },
  { id: "configuracion_grupos", label: "Grupos de predicación", grupo: "Configuración" },
  { id: "configuracion_dias_especiales", label: "Días e indisponibilidad", grupo: "Configuración" },
  { id: "configuracion_usuarios", label: "Usuarios y permisos", grupo: "Configuración" },
  { id: "vincular_usuario", label: "Vincular / Inactivar participante", grupo: "Configuración" },

  { id: "ajustes_general", label: "General", grupo: "Ajustes del sistema" },
  { id: "ajustes_asignaciones", label: "Asignaciones", grupo: "Ajustes del sistema" },
  { id: "ajustes_vida_ministerio", label: "Vida y Ministerio", grupo: "Ajustes del sistema" },
  { id: "ajustes_reunion_publica", label: "Reunión Pública", grupo: "Ajustes del sistema" },
  { id: "ajustes_predicacion", label: "Predicación", grupo: "Ajustes del sistema" },
  { id: "ajustes_carritos", label: "Carritos", grupo: "Ajustes del sistema" },
];

export const ACCIONES: { id: AccionPermiso; label: string }[] = [
  { id: "ver", label: "Ver" },
  { id: "crear", label: "Crear" },
  { id: "editar", label: "Editar" },
  { id: "eliminar", label: "Eliminar" },
];

// Módulos donde solo la columna "Ver" es relevante (las demás se deshabilitan en el modal).
// Pensados para permisos binarios tipo "puede ejecutar esta acción especial".
export const MODULOS_SOLO_VER: Set<ModuloPermiso> = new Set([
  "ui_forzar_desktop",
  "vincular_usuario",
  "asignaciones_servicio_ajustes",
  "cierre_vym",
  "cierre_reunion_publica",
  "cierre_asignaciones_servicio",
  "cierre_predicacion",
  "publicacion_reunion_publica",
  "publicacion_vym",
  "publicacion_asignaciones_servicio",
  "publicacion_predicacion",
]);

export interface PermisoFila {
  modulo: ModuloPermiso;
  puede_ver: boolean;
  puede_crear: boolean;
  puede_editar: boolean;
  puede_eliminar: boolean;
}

/** Acciones (publicar/cerrar) frente a módulos normales: no son "ver/crear/editar". */
export const esAccion = (id: ModuloPermiso) => id.startsWith("publicacion_") || id.startsWith("cierre_");

/** Permiso "Publicar/despublicar" → programa que hay que poder ver para usarlo. */
const PROGRAMA_DE_PUBLICACION: Partial<Record<ModuloPermiso, ModuloPermiso>> = {
  publicacion_predicacion: "predicacion_programa",
  publicacion_reunion_publica: "reunion_publica_programa",
  publicacion_vym: "vym_programa",
  publicacion_asignaciones_servicio: "asignaciones_servicio",
};

/**
 * Mantiene coherentes publicar y ver: al marcar "Publicar" se marca "Ver" del programa,
 * y al quitar "Ver" del programa se quita "Publicar".
 */
export function ajustarPublicacion<T extends Record<ModuloPermiso, Record<AccionPermiso, boolean>>>(antes: T, despues: T): T {
  const out = { ...despues };
  for (const [pub, programa] of Object.entries(PROGRAMA_DE_PUBLICACION) as [ModuloPermiso, ModuloPermiso][]) {
    if (out[pub].ver && !antes[pub].ver) out[programa] = { ...out[programa], ver: true };
    else if (antes[programa].ver && !out[programa].ver) out[pub] = { ...out[pub], ver: false };
  }
  return out;
}
