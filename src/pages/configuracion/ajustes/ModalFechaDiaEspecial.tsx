import { useState, useEffect, useMemo } from "react";
import { Calendar } from "lucide-react";
import { format, parseISO, addDays } from "date-fns";
import { es } from "date-fns/locale";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarPicker } from "@/components/ui/calendar";
import { type DiaEspecial, type ProgramaAplicable } from "@/hooks/useDiasEspeciales";
import { PROGRAMAS_OPTIONS, BLOQUEO_OPTIONS } from "./constantes";

/** Modal de alta/edición de UNA fecha de día especial. Al guardar, esa fecha
 * queda disponible como motivo elegible en cada programa marcado en "Aplica
 * a", y (para Reunión Pública y Asignaciones de Servicio, por ahora) se
 * bloquea automáticamente al abrir el mes que la contiene. */
/** Un solo día del calendario en un popover; se cierra apenas se elige la fecha. */
function CampoFecha({
  label,
  value,
  onChange,
  minDate,
  placeholder = "Elegir fecha...",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  minDate?: Date;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-1">
      <Label className="text-xs">{label}</Label>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" className="w-full justify-start font-normal">
            <Calendar className="h-4 w-4 mr-2 opacity-60" />
            {value ? format(parseISO(value), "d MMM yyyy", { locale: es }) : placeholder}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <CalendarPicker
            mode="single"
            selected={value ? parseISO(value) : undefined}
            defaultMonth={value ? parseISO(value) : minDate}
            disabled={minDate ? { before: minDate } : undefined}
            onSelect={(d) => {
              if (!d) return;
              onChange(format(d, "yyyy-MM-dd"));
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}

export function ModalFechaDiaEspecial({
  open,
  onOpenChange,
  editando,
  onCrear,
  onActualizar,
  puedeGuardar,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editando: DiaEspecial | null;
  onCrear: (input: { fecha: string; fecha_fin: string | null; nombre: string; color: string; bloqueo_tipo: "completo" | "manana" | "tarde"; programas: ProgramaAplicable[]; mostrar_en_inicio: boolean }) => void;
  onActualizar: (input: { id: string; fecha?: string; fecha_fin?: string | null; nombre?: string; color?: string; bloqueo_tipo?: "completo" | "manana" | "tarde"; programas?: ProgramaAplicable[]; mostrar_en_inicio?: boolean }) => void;
  puedeGuardar: boolean;
}) {
  const vacio = {
    fecha: "",
    fechaFin: "",
    nombre: "",
    bloqueo_tipo: "completo" as "completo" | "manana" | "tarde",
    programas: [] as ProgramaAplicable[],
    mostrarEnInicio: false,
  };
  const [form, setForm] = useState(vacio);

  useEffect(() => {
    if (!open) return;
    setForm(
      editando
        ? {
            fecha: editando.fecha || "",
            fechaFin: editando.fecha_fin || "",
            nombre: editando.nombre,
            bloqueo_tipo: editando.bloqueo_tipo,
            programas: editando.programas,
            mostrarEnInicio: editando.mostrar_en_inicio,
          }
        : vacio
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editando]);

  const toggleProgram = (p: ProgramaAplicable) => {
    setForm((f) => ({
      ...f,
      programas: f.programas.includes(p) ? f.programas.filter((x) => x !== p) : [...f.programas, p],
    }));
  };

  // La fecha de término no puede cruzar de semana (máx. domingo de la
  // semana lunes-domingo que contiene la fecha de inicio).
  const finSemanaMax = useMemo(() => {
    if (!form.fecha) return undefined;
    const inicio = parseISO(form.fecha);
    const diasDesdeLunes = (inicio.getDay() + 6) % 7;
    return addDays(inicio, 6 - diasDesdeLunes);
  }, [form.fecha]);

  const handleGuardar = () => {
    if (!form.fecha || !form.nombre.trim() || form.programas.length === 0) return;
    const fechaFin = form.fechaFin && form.fechaFin > form.fecha ? form.fechaFin : null;
    if (editando) {
      onActualizar({
        id: editando.id,
        fecha: form.fecha,
        fecha_fin: fechaFin,
        nombre: form.nombre.trim(),
        bloqueo_tipo: form.bloqueo_tipo,
        programas: form.programas,
        mostrar_en_inicio: form.mostrarEnInicio,
        color: editando.color,
      });
    } else {
      onCrear({
        fecha: form.fecha,
        fecha_fin: fechaFin,
        nombre: form.nombre.trim(),
        bloqueo_tipo: form.bloqueo_tipo,
        programas: form.programas,
        mostrar_en_inicio: form.mostrarEnInicio,
        color: "#1e3a5f",
      });
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{editando ? "Editar día especial" : "Agregar día especial"}</DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-1 gap-3">
          <div className="grid grid-cols-2 gap-3">
            <CampoFecha
              label="Fecha"
              value={form.fecha}
              onChange={(v) => setForm((f) => ({ ...f, fecha: v, fechaFin: f.fechaFin && f.fechaFin < v ? "" : f.fechaFin }))}
            />
            <CampoFecha
              label="Hasta (opcional)"
              value={form.fechaFin}
              onChange={(v) => setForm((f) => ({ ...f, fechaFin: v }))}
              minDate={form.fecha ? parseISO(form.fecha) : undefined}
              placeholder="Solo ese día"
            />
          </div>
          {form.fecha && finSemanaMax && (
            <p className="text-xs text-muted-foreground -mt-2">
              El rango no puede cruzar de semana (hasta el {format(finSemanaMax, "d MMM", { locale: es })} como máximo).
            </p>
          )}
          <div className="space-y-1">
            <Label className="text-xs">Motivo</Label>
            <Input
              placeholder="Ej: Asamblea de Circuito con Superintendente"
              value={form.nombre}
              onChange={(e) => setForm({ ...form, nombre: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Bloqueo</Label>
            <Select value={form.bloqueo_tipo} onValueChange={(v) => setForm({ ...form, bloqueo_tipo: v as any })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {BLOQUEO_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Aplica a</Label>
            <div className="flex flex-col gap-1.5 pt-1.5">
              {PROGRAMAS_OPTIONS.map((p) => (
                <div key={p.value} className="flex items-center gap-2">
                  <Checkbox
                    id={`prog-${p.value}`}
                    checked={form.programas.includes(p.value)}
                    onCheckedChange={() => toggleProgram(p.value)}
                  />
                  <Label htmlFor={`prog-${p.value}`} className="text-xs font-normal cursor-pointer">{p.label}</Label>
                </div>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-lg border p-3">
            <div className="space-y-0.5">
              <Label className="text-xs font-medium">Mostrar en Inicio</Label>
              <p className="text-xs text-muted-foreground">
                Aparece en la tarjeta "Eventos" de la página de Inicio, independiente de a qué programas aplique.
              </p>
            </div>
            <Switch
              checked={form.mostrarEnInicio}
              onCheckedChange={(v) => setForm((f) => ({ ...f, mostrarEnInicio: v }))}
            />
          </div>
        </div>

        <div className="flex gap-2 justify-end mt-2">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button
            size="sm"
            onClick={handleGuardar}
            disabled={!puedeGuardar || !form.fecha || !form.nombre.trim() || form.programas.length === 0}
          >
            {editando ? "Guardar cambios" : "Agregar"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
