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
import { UserCheck, UserX, Trash2 } from "lucide-react";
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
import { type UserWithRoles } from "./comunes";
import type { AccionesUsuario } from "./useAccionesUsuario";

interface Props {
  inactiveUsers: UserWithRoles[];
  sortedInactive: UserWithRoles[];
  inactiveSortConfig: ReturnType<typeof useTableSort<UserWithRoles>>["sortConfig"];
  inactiveRequestSort: ReturnType<typeof useTableSort<UserWithRoles>>["requestSort"];
  currentUserId: string | undefined;
  activarUsuario: AccionesUsuario["activarUsuario"];
  deleteUser: AccionesUsuario["deleteUser"];
}

/** Usuarios bloqueados. */
export function InactivosTab({ inactiveUsers, sortedInactive, inactiveSortConfig, inactiveRequestSort, currentUserId, activarUsuario, deleteUser }: Props) {
  return (
        <TabsContent value="inactivos">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserX className="h-5 w-5 text-amber-500" />
                Usuarios Inactivos ({inactiveUsers.length})
              </CardTitle>
              <CardDescription>
                Usuarios bloqueados que no pueden iniciar sesión. Puedes reactivarlos o eliminarlos.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {sortedInactive.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No hay usuarios inactivos.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <SortableTableHead sortKey="apellido" currentSort={inactiveSortConfig} onSort={inactiveRequestSort}>Nombre</SortableTableHead>
                      <SortableTableHead sortKey="email" currentSort={inactiveSortConfig} onSort={inactiveRequestSort}>Correo</SortableTableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sortedInactive.map((user) => (
                      <TableRow key={user.id} className="opacity-60">
                        <TableCell>
                          <div className="font-medium">{user.apellido}, {user.nombre || "-"}</div>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{user.email}</TableCell>
                        <TableCell className="text-right space-x-2" onClick={(e) => e.stopPropagation()}>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="ghost" size="sm" title="Reactivar usuario" className="text-green-500 hover:text-green-600">
                                <UserCheck className="h-4 w-4 mr-1" />
                                Activar
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>¿Reactivar usuario?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  {user.apellido}, {user.nombre} ({user.email}) podrá iniciar sesión nuevamente.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                <AlertDialogAction onClick={() => activarUsuario.mutate(user.id)}>
                                  Activar
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                          {user.id !== currentUserId && (
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive">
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
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
  );
}
