import { format, parseISO, subDays } from "date-fns";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { horarioEnFecha, type ConfigDiasReunion, type FilaHorario } from "@/lib/horario-reunion";

const DIAS = [
  ["lunes", "Lunes"], ["martes", "Martes"], ["miercoles", "Miércoles"], ["jueves", "Jueves"],
  ["viernes", "Viernes"], ["sabado", "Sábado"], ["domingo", "Domingo"],
];
const etiquetaDia = (v?: string) => DIAS.find((d) => d[0] === v)?.[1] ?? "—";

interface FilaProps {
  fila: FilaHorario;
  onChange: (fila: FilaHorario) => void;
  disabled?: boolean;
}

function Reunion({ fila, onChange, disabled, tipo }: FilaProps & { tipo: "entre" | "fin" }) {
  const sufijo = tipo === "entre" ? "entre_semana" : "fin_semana";
  const dia = `dia_${sufijo}` as const;
  const hora = `hora_${sufijo}` as const;
  const zoom = `zoom_${sufijo}` as const;
  const titulo = tipo === "entre" ? "Entre Semana" : "Fin de Semana";
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label>Día {titulo}</Label>
          <Select value={fila[dia] ?? ""} onValueChange={(v) => onChange({ ...fila, [dia]: v })} disabled={disabled}>
            <SelectTrigger>
              <SelectValue placeholder="Elegir día" />
            </SelectTrigger>
            <SelectContent>
              {DIAS.map(([valor, etiqueta]) => (
                <SelectItem key={valor} value={valor}>{etiqueta}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Hora</Label>
          <Input
            type="time"
            value={fila[hora] ?? ""}
            onChange={(e) => onChange({ ...fila, [hora]: e.target.value })}
            disabled={disabled}
          />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        {tipo === "entre" ? "Reunión Vida y Ministerio Cristiano" : "Reunión Pública"}
      </p>
      <div className="space-y-2">
        <Label>Link de Zoom ({titulo.toLowerCase()})</Label>
        <Input
          type="url"
          placeholder="https://zoom.us/j/123456789"
          value={fila[zoom] ?? ""}
          onChange={(e) => onChange({ ...fila, [zoom]: e.target.value })}
          disabled={disabled}
        />
      </div>
    </div>
  );
}

interface Props {
  /** Lo guardado, para avisar qué horario rige hoy mientras el nuevo aún no empieza. */
  guardado: ConfigDiasReunion | undefined;
  actual: FilaHorario;
  nueva: FilaHorario & { desde: string };
  onChangeActual: (fila: FilaHorario) => void;
  onChangeNueva: (fila: FilaHorario & { desde: string }) => void;
  onQuitarActual: () => void;
  disabled?: boolean;
}

export function HorariosReunion({ guardado, actual, nueva, onChangeActual, onChangeNueva, onQuitarActual, disabled }: Props) {
  const hoy = format(new Date(), "yyyy-MM-dd");
  const pendiente = !!actual.desde && actual.desde > hoy;
  const hoyRige = pendiente ? horarioEnFecha(guardado, hoy) : undefined;

  const fila = (titulo: string, f: FilaHorario, onChange: (f: FilaHorario) => void, quitar?: () => void) => (
    <div className="rounded-lg border p-3 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium">{titulo}</p>
        {f.desde !== undefined && (
          <div className="flex items-center gap-2">
            <Label className="text-sm text-muted-foreground">Rige desde</Label>
            <Input
              type="date"
              className="w-40"
              value={f.desde}
              onChange={(e) => onChange({ ...f, desde: e.target.value })}
              disabled={disabled}
            />
            {quitar && (
              <Button type="button" variant="ghost" size="icon" onClick={quitar} disabled={disabled} aria-label="Quitar este horario">
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            )}
          </div>
        )}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Reunion tipo="entre" fila={f} onChange={onChange} disabled={disabled} />
        <Reunion tipo="fin" fila={f} onChange={onChange} disabled={disabled} />
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {hoyRige && actual.desde && (
        <p className="text-sm text-muted-foreground">
          Hasta el {format(subDays(parseISO(actual.desde), 1), "dd/MM/yyyy")} sigue rigiendo:{" "}
          {etiquetaDia(hoyRige.dia_entre_semana)} {hoyRige.hora_entre_semana} y{" "}
          {etiquetaDia(hoyRige.dia_fin_semana)} {hoyRige.hora_fin_semana}.
        </p>
      )}
      {fila(
        actual.desde ? `Horario ${actual.desde.slice(0, 4)}` : "Horario actual",
        actual,
        onChangeActual,
        pendiente ? onQuitarActual : undefined,
      )}
      {fila(`Horario ${nueva.desde.slice(0, 4)}`, nueva, (f) => onChangeNueva({ ...f, desde: f.desde ?? "" }))}
      <p className="text-xs text-muted-foreground">
        Deja en blanco el horario siguiente hasta que lo conozcas. Cada programa usa el horario que rige en su fecha.
      </p>
    </div>
  );
}
