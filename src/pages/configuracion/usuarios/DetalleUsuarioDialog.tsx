import { Link2, Link2Off } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Shield } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { ROLE_LABELS, ROLE_COLORS, type UserWithRoles } from "./comunes";
import type { ConsentimientoMap, PerfilesAsignados } from "./comunes";

interface Props {
  userDetailOpen: boolean;
  setUserDetailOpen: (abierto: boolean) => void;
  detailUser: UserWithRoles | null;
  getParticipanteVinculado: (userId: string) => unknown;
  perfilesAsignadosMap: PerfilesAsignados;
  consentimientoMap: ConsentimientoMap;
  isCongregationAdmin: boolean;
  participantesSinUsuario: any[];
  linkParticipanteId: string;
  setLinkParticipanteId: (id: string) => void;
  vincularUsuarioParticipante: (userId: string, participanteId: string) => void;
  setPermisosUser: (user: UserWithRoles) => void;
}

/** Ficha de un usuario aprobado. */
export function DetalleUsuarioDialog({ userDetailOpen, setUserDetailOpen, detailUser, getParticipanteVinculado, perfilesAsignadosMap, consentimientoMap, isCongregationAdmin, participantesSinUsuario, linkParticipanteId, setLinkParticipanteId, vincularUsuarioParticipante, setPermisosUser }: Props) {
  return (
      <Dialog open={userDetailOpen} onOpenChange={setUserDetailOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Detalle de Usuario</DialogTitle>
            <DialogDescription>
              {detailUser?.apellido}, {detailUser?.nombre}
            </DialogDescription>
          </DialogHeader>
          {detailUser && (() => {
            const participante = getParticipanteVinculado(detailUser.id);
            return (
              <div className="space-y-4 py-2">
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <Label className="text-muted-foreground">Correo</Label>
                    <p className="font-medium">{detailUser.email}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Roles</Label>
                    <div className="flex flex-wrap gap-1 mt-1 items-center">
                      {(() => {
                        const asignados = perfilesAsignadosMap.get(detailUser.id);
                        if (asignados && asignados.length > 0) {
                          return asignados.map((p) => (
                            <Badge
                              key={p.perfil_id}
                              style={{ background: p.color ?? undefined }}
                              className="text-white"
                            >
                              {p.nombre}
                            </Badge>
                          ));
                        }
                        // Fallback: rol principal
                        return detailUser.roles.map((role) => (
                          <Badge key={role} className={ROLE_COLORS[role]}>
                            {ROLE_LABELS[role]}
                          </Badge>
                        ));
                      })()}
                    </div>
                  </div>
                  {detailUser.fecha_aprobacion && (
                    <div>
                      <Label className="text-muted-foreground">Aprobado el</Label>
                      <p className="font-medium">
                        {format(new Date(detailUser.fecha_aprobacion), "dd MMM yyyy", { locale: es })}
                      </p>
                    </div>
                  )}
                  {isCongregationAdmin && (
                    <div>
                      <Label className="text-muted-foreground">Consentimiento de datos</Label>
                      {(() => {
                        const c = consentimientoMap.get(detailUser.id);
                        if (!c) return <p className="font-medium text-destructive">Pendiente</p>;
                        if (c.vigente) {
                          return (
                            <p className="font-medium">
                              Firmado el {format(new Date(c.aceptadoAt), "dd MMM yyyy, HH:mm", { locale: es })}
                              <span className="block text-xs font-normal text-muted-foreground">Versión {c.version}</span>
                            </p>
                          );
                        }
                        return (
                          <p className="font-medium text-destructive">
                            Retirado el {format(new Date(c.revocadoAt ?? c.aceptadoAt), "dd MMM yyyy, HH:mm", { locale: es })}
                            <span className="block text-xs font-normal text-muted-foreground">Versión {c.version}</span>
                          </p>
                        );
                      })()}
                    </div>
                  )}
                </div>

                <div className="border-t pt-4">
                  <Label className="text-muted-foreground mb-2 block">Participante vinculado</Label>
                  {participante ? (
                    <div className="flex items-center gap-2 p-3 rounded-md bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800">
                      <Link2 className="h-4 w-4 text-green-600 dark:text-green-400 shrink-0" />
                      <span className="text-sm font-medium">
                        {(participante as any).nombre} {(participante as any).apellido}
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 p-3 rounded-md bg-muted border">
                        <Link2Off className="h-4 w-4 text-muted-foreground shrink-0" />
                        <p className="text-sm text-muted-foreground">Sin participante vinculado</p>
                      </div>
                      {participantesSinUsuario.length > 0 ? (
                        <div className="flex gap-2">
                          <Select value={linkParticipanteId} onValueChange={setLinkParticipanteId}>
                            <SelectTrigger className="flex-1">
                              <SelectValue placeholder="Seleccionar participante..." />
                            </SelectTrigger>
                            <SelectContent>
                              {participantesSinUsuario.map((p: any) => (
                                <SelectItem key={p.id} value={p.id}>
                                  {p.apellido}, {p.nombre}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Button
                            size="sm"
                            disabled={!linkParticipanteId}
                            onClick={() => vincularUsuarioParticipante(detailUser.id, linkParticipanteId)}
                          >
                            <Link2 className="h-4 w-4 mr-1" />
                            Vincular
                          </Button>
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">No hay participantes disponibles para vincular.</p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
          {detailUser && (
            <DialogFooter className="pt-2">
              <Button
                onClick={() => {
                  setPermisosUser(detailUser);
                  setUserDetailOpen(false);
                }}
                className="border-2 border-primary bg-primary text-primary-foreground hover:bg-primary/90 shadow-md font-semibold"
              >
                <Shield className="h-4 w-4 mr-2" />
                Gestionar permisos
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
  );
}
