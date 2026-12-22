import { AppRole } from "@/hooks/useAuth";

export const SIN_PERFIL = "__sin_perfil__";

export interface UserWithRoles {
  id: string;
  email: string;
  nombre: string | null;
  apellido: string | null;
  aprobado: boolean;
  fecha_aprobacion: string | null;
  roles: AppRole[];
}

export const ROLE_LABELS: Record<AppRole, string> = {
  super_admin: "Super Admin",
  admin: "Administrador",
  editor: "Editor",
  viewer: "Visualizador",
  user: "Usuario",
  sservicio: "S. Servicio",
  srpublica: "S.R. Pública",
  svministerio: "S.V. Ministerio",
  saservicio: "S.A. Servicio",
};

export const ROLE_COLORS: Record<AppRole, string> = {
  super_admin: "bg-[#fa8072] text-white",
  admin: "bg-destructive text-destructive-foreground",
  editor: "bg-primary text-primary-foreground",
  viewer: "bg-blue-500 text-white",
  user: "bg-muted text-muted-foreground",
  sservicio: "bg-emerald-600 text-white",
  srpublica: "bg-violet-600 text-white",
  svministerio: "bg-orange-600 text-white",
  saservicio: "bg-teal-600 text-white",
};

export const MENSAJES_ELIMINAR: Record<string, string> = {
  sole_admin: "Primero asigna el rol de Administrador a otro usuario para poder eliminar este.",
};

export async function mensajeEliminar(error: any): Promise<string> {
  const cuerpo = await error?.context?.json?.().catch(() => null);
  return MENSAJES_ELIMINAR[cuerpo?.error] ?? cuerpo?.error ?? error.message;
}

export type ConsentimientoMap = Map<string, { version: string; vigente: boolean; aceptadoAt: string; revocadoAt: string | null }>;

export type PerfilesAsignados = Map<string, { perfil_id: string; nombre: string; color: string | null }[]>;
