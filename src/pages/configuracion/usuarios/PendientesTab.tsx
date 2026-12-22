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
import { Loader2, UserCheck, UserX } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TabsContent } from "@/components/ui/tabs";
import { type UserWithRoles } from "./comunes";
import type { AccionesUsuario } from "./useAccionesUsuario";

interface Props {
  isLoading: boolean;
  sortedPending: UserWithRoles[];
  pendingSortConfig: ReturnType<typeof useTableSort<UserWithRoles>>["sortConfig"];
  pendingRequestSort: ReturnType<typeof useTableSort<UserWithRoles>>["requestSort"];
  handleApproveUser: (user: UserWithRoles) => void;
  rejectUser: AccionesUsuario["rejectUser"];
}

/** Solicitudes por aprobar o rechazar. */
export function PendientesTab({ isLoading, sortedPending, pendingSortConfig, pendingRequestSort, handleApproveUser, rejectUser }: Props) {
  return (
        <TabsContent value="pendientes">
          <Card>
            <CardHeader>
              <CardTitle>Usuarios Pendientes de Aprobación</CardTitle>
              <CardDescription>
                Aprueba o rechaza las solicitudes de nuevos usuarios
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : sortedPending.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No hay usuarios pendientes de aprobación
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <SortableTableHead sortKey="apellido" currentSort={pendingSortConfig} onSort={pendingRequestSort}>Nombre</SortableTableHead>
                      <SortableTableHead sortKey="email" currentSort={pendingSortConfig} onSort={pendingRequestSort}>Correo</SortableTableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sortedPending.map((user) => (
                      <TableRow key={user.id}>
                        <TableCell>
                          {user.apellido}, {user.nombre}
                        </TableCell>
                        <TableCell>{user.email}</TableCell>
                        <TableCell className="text-right space-x-2">
                          <Button
                            variant="default"
                            size="sm"
                            onClick={() => handleApproveUser(user)}
                            className="gap-1"
                          >
                            <UserCheck className="h-4 w-4" />
                            Aprobar
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => rejectUser.mutate(user.id)}
                            disabled={rejectUser.isPending}
                            className="gap-1"
                          >
                            <UserX className="h-4 w-4" />
                            Rechazar
                          </Button>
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
