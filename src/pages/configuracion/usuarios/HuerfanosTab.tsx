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
import { Loader2, Trash2, AlertTriangle } from "lucide-react";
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
import { format } from "date-fns";
import { es } from "date-fns/locale";
import type { AccionesUsuario } from "./useAccionesUsuario";

interface Props {
  loadingOrphans: boolean;
  sortedOrphans: any[];
  orphanSortConfig: ReturnType<typeof useTableSort<any>>["sortConfig"];
  orphanRequestSort: ReturnType<typeof useTableSort<any>>["requestSort"];
  deleteOrphanUser: AccionesUsuario["deleteOrphanUser"];
}

/** Cuentas sin congregación (solo super admin). */
export function HuerfanosTab({ loadingOrphans, sortedOrphans, orphanSortConfig, orphanRequestSort, deleteOrphanUser }: Props) {
  return (
          <TabsContent value="huerfanos">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-amber-500" />
                  Usuarios Huérfanos
                </CardTitle>
                <CardDescription>
                  Usuarios que se registraron pero no quedaron asociados a ninguna congregación.
                  Puedes eliminarlos permanentemente del sistema.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {loadingOrphans ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin" />
                  </div>
                ) : sortedOrphans.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No hay usuarios huérfanos en el sistema
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <SortableTableHead sortKey="apellido" currentSort={orphanSortConfig} onSort={orphanRequestSort}>Nombre</SortableTableHead>
                        <SortableTableHead sortKey="email" currentSort={orphanSortConfig} onSort={orphanRequestSort}>Correo</SortableTableHead>
                        <SortableTableHead sortKey="created_at" currentSort={orphanSortConfig} onSort={orphanRequestSort}>Fecha de registro</SortableTableHead>
                        <TableHead className="text-right">Acciones</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sortedOrphans.map((user: any) => (
                        <TableRow key={user.id}>
                          <TableCell>
                            {user.apellido || ""}{user.apellido && user.nombre ? ", " : ""}{user.nombre || "—"}
                          </TableCell>
                          <TableCell>{user.email}</TableCell>
                          <TableCell>
                            {format(new Date(user.created_at), "dd MMM yyyy, HH:mm", { locale: es })}
                          </TableCell>
                          <TableCell className="text-right">
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="destructive"
                                  size="sm"
                                  className="gap-1"
                                >
                                  <Trash2 className="h-4 w-4" />
                                  Eliminar
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>¿Eliminar usuario huérfano?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Esta acción eliminará permanentemente a <strong>{user.email}</strong> del sistema.
                                    Esta acción no se puede deshacer.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => deleteOrphanUser.mutate({ userId: user.id })}
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                  >
                                    Eliminar permanentemente
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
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
