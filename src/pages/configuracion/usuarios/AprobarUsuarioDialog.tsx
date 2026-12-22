import { Link2, Check, ChevronsUpDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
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
import { Loader2 } from "lucide-react";
import { SIN_PERFIL } from "./comunes";
import type { useAprobacion } from "./useAprobacion";

interface Props {
  aprobacion: ReturnType<typeof useAprobacion>;
  participantesSinUsuario: any[];
}

/** Ventana para aprobar a un usuario pendiente: perfil y participante. */
export function AprobarUsuarioDialog({ aprobacion, participantesSinUsuario }: Props) {
  const { selectedUser, selectedPerfilId, setSelectedPerfilId, isDialogOpen, setIsDialogOpen, matchedParticipante, loadingMatch, selectedParticipanteForApproval, setSelectedParticipanteForApproval, setCrearParticipanteOpen, perfilesSistema, perfilesPersonalizados, approveUser, handleConfirmApproval } = aprobacion;
  return (
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Aprobar usuario</DialogTitle>
            <DialogDescription>
              {selectedUser?.apellido}, {selectedUser?.nombre} ({selectedUser?.email})
            </DialogDescription>
          </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium">Perfil</Label>
                <p className="text-xs text-muted-foreground">
                  Elige el perfil del usuario. Podrás agregar más perfiles o afinar los permisos luego desde el botón <strong>Permisos</strong>.
                </p>
                <Select value={selectedPerfilId} onValueChange={setSelectedPerfilId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecciona un perfil..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SIN_PERFIL}>
                      <div className="flex flex-col">
                        <span>Sin perfil (sin permisos)</span>
                        <span className="text-xs text-muted-foreground">Aprueba sin permisos. Los configurarás luego.</span>
                      </div>
                    </SelectItem>
                    {[...perfilesSistema, ...perfilesPersonalizados].map((perfil) => (
                      <SelectItem key={perfil.id} value={perfil.id}>
                        <div className="flex flex-col">
                          <span>{perfil.nombre}</span>
                          <span className="text-xs text-muted-foreground">
                            {perfil.descripcion ?? (perfil.es_sistema ? "Perfil del sistema" : "Perfil personalizado")}
                          </span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Selector de participante para vincular */}
              <div className="space-y-2 border-t pt-3">
                <Label className="text-sm font-medium">Vincular con participante</Label>
                {loadingMatch ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Buscando participantes...
                  </div>
                ) : (
                  <>
                    {matchedParticipante && selectedParticipanteForApproval?.id === matchedParticipante.id && (
                      <div className="flex items-center gap-2 p-2 rounded-md bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 text-xs">
                        <Link2 className="h-3.5 w-3.5 text-green-600 dark:text-green-400 shrink-0" />
                        <span className="text-green-700 dark:text-green-300">
                          Coincidencia automática por nombre.
                        </span>
                      </div>
                    )}

                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          role="combobox"
                          className="w-full justify-between h-9 font-normal"
                        >
                          <span className="truncate">
                            {selectedParticipanteForApproval
                              ? `${selectedParticipanteForApproval.apellido}, ${selectedParticipanteForApproval.nombre}`
                              : "Selecciona un participante sin usuario..."}
                          </span>
                          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent
                        className="p-0 w-[--radix-popover-trigger-width]"
                        align="start"
                      >
                        <Command>
                          <CommandInput placeholder="Buscar por nombre o apellido..." />
                          <CommandList>
                            <CommandEmpty>
                              No hay participantes disponibles sin usuario.
                            </CommandEmpty>
                            <CommandGroup>
                              {(participantesSinUsuario as any[]).map((p: any) => {
                                const isSelected = selectedParticipanteForApproval?.id === p.id;
                                return (
                                  <CommandItem
                                    key={p.id}
                                    value={`${p.apellido} ${p.nombre}`}
                                    onSelect={() =>
                                      setSelectedParticipanteForApproval({
                                        id: p.id,
                                        nombre: p.nombre,
                                        apellido: p.apellido,
                                      })
                                    }
                                  >
                                    <Check
                                      className={`mr-2 h-4 w-4 ${
                                        isSelected ? "opacity-100" : "opacity-0"
                                      }`}
                                    />
                                    {p.apellido}, {p.nombre}
                                  </CommandItem>
                                );
                              })}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>


                    <div className="flex items-center justify-between gap-2 pt-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setCrearParticipanteOpen(true)}
                      >
                        + Crear participante nuevo
                      </Button>
                      {selectedParticipanteForApproval ? (
                        <div className="text-xs text-muted-foreground text-right truncate">
                          Seleccionado:{" "}
                          <strong className="text-foreground">
                            {selectedParticipanteForApproval.apellido}, {selectedParticipanteForApproval.nombre}
                          </strong>
                          <button
                            type="button"
                            onClick={() => setSelectedParticipanteForApproval(null)}
                            className="ml-2 text-destructive hover:underline"
                          >
                            quitar
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Sin selección — se aprobará sin vincular
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancelar
            </Button>
              <Button
                onClick={handleConfirmApproval}
                disabled={approveUser.isPending}
              >
                {approveUser.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : null}
                Aprobar y Asignar Rol
              </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
  );
}
