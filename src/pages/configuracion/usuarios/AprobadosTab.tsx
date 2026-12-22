import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  SortableTableHead,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useTableSort } from "@/hooks/useTableSort";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Shield, UserX, Trash2, KeyRound, Eye } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TabsContent } from "@/components/ui/tabs";
import { iniciarImpersonacion } from "@/lib/impersonacion";
import { ROLE_LABELS, ROLE_COLORS, type UserWithRoles } from "./comunes";
import type { AccionesUsuario } from "./useAccionesUsuario";
import type { ConsentimientoMap, PerfilesAsignados } from "./comunes";

interface Props {
  isLoading: boolean;
  sortedApproved: UserWithRoles[];
  approvedSortConfig: ReturnType<typeof useTableSort<UserWithRoles>>["sortConfig"];
  approvedRequestSort: ReturnType<typeof useTableSort<UserWithRoles>>["requestSort"];
  congregacionId: string | undefined;
  currentUserId: string | undefined;
  userParticipanteMap: Map<string, unknown>;
  perfilesAsignadosMap: PerfilesAsignados;
  consentimientoMap: ConsentimientoMap;
  setAdminPerfilesOpen: (abierto: boolean) => void;
  handleOpenUserDetail: (user: UserWithRoles) => void;
  handleManageRoles: (user: UserWithRoles) => void;
  resetUserPassword: AccionesUsuario["resetUserPassword"];
  inactivarUsuario: AccionesUsuario["inactivarUsuario"];
  deleteUser: AccionesUsuario["deleteUser"];
}

/** Lista de usuarios aprobados y sus acciones. */
export function AprobadosTab({ isLoading, sortedApproved, approvedSortConfig, approvedRequestSort, congregacionId, currentUserId, userParticipanteMap, perfilesAsignadosMap, consentimientoMap, setAdminPerfilesOpen, handleOpenUserDetail, handleManageRoles, resetUserPassword, inactivarUsuario, deleteUser }: Props) {
  const { toast } = useToast();
  return (
        <TabsContent value="aprobados">
          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
              <div>
                <CardTitle>Usuarios Aprobados</CardTitle>
                <CardDescription>Gestiona los roles y permisos de los usuarios</CardDescription>
              </div>
              {congregacionId && (
                <Button size="sm" variant="outline" className="gap-2 shrink-0" onClick={() => setAdminPerfilesOpen(true)}>
                  <Shield className="h-4 w-4" />
                  Perfiles
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <SortableTableHead sortKey="apellido" currentSort={approvedSortConfig} onSort={approvedRequestSort}>Nombre</SortableTableHead>
                      <SortableTableHead sortKey="email" currentSort={approvedSortConfig} onSort={approvedRequestSort}>Correo</SortableTableHead>
                      <SortableTableHead sortKey="vinculado" currentSort={approvedSortConfig} onSort={approvedRequestSort} className="text-center w-[60px]">Vinculado</SortableTableHead>
                      <SortableTableHead sortKey="roles" currentSort={approvedSortConfig} onSort={approvedRequestSort}>Roles</SortableTableHead>
                      <SortableTableHead sortKey="consentimiento" currentSort={approvedSortConfig} onSort={approvedRequestSort} className="text-center w-[110px]">Consentimiento</SortableTableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sortedApproved.map((user) => {
                      const hasParticipante = !!userParticipanteMap.get(user.id);
                      return (
                      <TableRow key={user.id} className="cursor-pointer" onClick={() => handleOpenUserDetail(user)}>
                        <TableCell>
                          {user.apellido}, {user.nombre}
                        </TableCell>
                        <TableCell>{user.email}</TableCell>
                        <TableCell className="text-center">
                          {hasParticipante ? (
                            <Check className="h-4 w-4 text-green-600 mx-auto" />
                          ) : (
                            <X className="h-4 w-4 text-destructive mx-auto" />
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1 flex-wrap">
                            {(() => {
                              const asignados = perfilesAsignadosMap.get(user.id);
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
                              return user.roles.map((role) => (
                                <Badge key={role} className={ROLE_COLORS[role]}>
                                  {ROLE_LABELS[role]}
                                </Badge>
                              ));
                            })()}
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          {(() => {
                            const c = consentimientoMap.get(user.id);
                            return c?.vigente ? (
                              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                                <Check className="h-4 w-4 text-green-600" />v{c.version}
                              </span>
                            ) : (
                              <X className="h-4 w-4 text-destructive mx-auto" />
                            );
                          })()}
                        </TableCell>
                        <TableCell className="text-right space-x-2" onClick={(e) => e.stopPropagation()}>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleManageRoles(user)}
                          >
                            <Shield className="h-4 w-4 mr-1" />
                            Roles
                          </Button>
                          {user.id !== currentUserId && !user.roles.includes("admin") && !user.roles.includes("super_admin") && (
                            <Button
                              variant="ghost"
                              size="sm"
                              title="Ver la app como este usuario"
                              onClick={async () => {
                                try {
                                  await iniciarImpersonacion({
                                    targetUserId: user.id,
                                    congregacionId: congregacionId!,
                                    nombre: `${user.nombre} ${user.apellido}`.trim(),
                                  });
                                } catch (e: any) {
                                  toast({ title: "No se pudo entrar", description: e.message, variant: "destructive" });
                                }
                              }}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          )}
                          {user.id !== currentUserId && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => resetUserPassword.mutate({ userId: user.id, userEmail: user.email })}
                              disabled={resetUserPassword.isPending}
                              title="Enviar correo para restablecer contraseña"
                            >
                              <KeyRound className="h-4 w-4" />
                            </Button>
                          )}
                          {user.id !== currentUserId && (
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  title="Inactivar usuario"
                                  className="text-amber-500 hover:text-amber-600"
                                >
                                  <UserX className="h-4 w-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>¿Inactivar usuario?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    {user.apellido}, {user.nombre} ({user.email}) no podrá iniciar sesión ni restablecer su contraseña. Puedes reactivarlo desde la pestaña Inactivos.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => inactivarUsuario.mutate(user.id)}
                                    className="bg-amber-500 text-white hover:bg-amber-600"
                                  >
                                    Inactivar
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          )}
                          {user.id !== currentUserId && (
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-destructive hover:text-destructive"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>¿Eliminar usuario?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Esta acción eliminará permanentemente a {user.apellido}, {user.nombre} ({user.email}) del sistema.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => deleteUser.mutate(user.id)}
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                  >
                                    Eliminar
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          )}
                        </TableCell>
                      </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
  );
}
