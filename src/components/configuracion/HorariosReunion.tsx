import { format } from "date-fns";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { filasDeHorario, type EnlacesZoom, type FilaHorario, type FilaNueva } from "@/lib/horario-reunion";

const DIAS = [
  ["lunes", "Lunes"], ["martes", "Martes"], ["miercoles", "Miércoles"], ["jueves", "Jueves"],
  ["viernes", "Viernes"], ["sabado", "Sábado"], ["domingo", "Domingo"],
];

const COLUMNAS = "grid grid-cols-2 items-center gap-2 md:grid-cols-[9rem_11rem_1fr_1fr_1fr_1fr]";
const ENCABEZADOS = ["", "Rige desde", "Día Entre Semana", "Hora", "Día Fin de Semana", "Hora"];

interface Props {
  filas: FilaHorario[];
  nueva: FilaNueva | null;
  zoom: EnlacesZoom;
  onChange: (cambio: { filas?: FilaHorario[]; nueva?: FilaNueva | null; zoom?: EnlacesZoom }) => void;
  disabled?: boolean;
}

export function HorariosReunion({ filas, nueva, zoom, onChange, disabled }: Props) {
  const hoy = format(new Date(), "yyyy-MM-dd");
  // El último que ya empezó es el que rige; los anteriores quedan solo para consulta.
  const vigente = filas.reduce((v, f, i) => (!f.desde || f.desde <= hoy ? i : v), 0);

  const titulo = (f: FilaHorario, i: number) => {
    if (i === vigente) return "Horario actual";
    if (f.desde) return `Horario ${f.desde.slice(0, 4)}`;
    const siguiente = filas[1]?.desde;
    return siguiente ? `Horario ${Number(siguiente.slice(0, 4)) - 1}` : "Horario anterior";
  };

  // Quitar un horario que aún no empieza vuelve a dejar la línea en blanco.
  const quitar = () => {
    const restantes = filas.slice(0, -1);
    const [{ desde: _desde, ...base }, ...cambios] = restantes;
    onChange({
      filas: restantes,
      nueva: filasDeHorario({ ...base, cambios: cambios as FilaNueva[] }, hoy).nueva,
    });
  };

  const linea = (
    key: string,
    nombre: string,
    f: FilaHorario,
    cambiar: (f: FilaHorario) => void,
    bloqueada: boolean,
    conQuitar = false,
  ) => {
    const dia = (campo: "dia_entre_semana" | "dia_fin_semana", etiqueta: string) => (
      <Select value={f[campo]} onValueChange={(v) => cambiar({ ...f, [campo]: v })} disabled={bloqueada}>
        <SelectTrigger aria-label={`${etiqueta}, ${nombre}`}>
          <SelectValue placeholder="Elegir día" />
        </SelectTrigger>
        <SelectContent>
          {DIAS.map(([valor, texto]) => (
            <SelectItem key={valor} value={valor}>{texto}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
    const hora = (campo: "hora_entre_semana" | "hora_fin_semana", etiqueta: string) => (
      <Input
        type="time"
        aria-label={`${etiqueta}, ${nombre}`}
        value={f[campo]}
        onChange={(e) => cambiar({ ...f, [campo]: e.target.value })}
        disabled={bloqueada}
      />
    );
    return (
      <div key={key} className={COLUMNAS}>
        <div className="flex items-center gap-1 text-sm font-medium">
          {nombre}
          {conQuitar && (
            <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={quitar} disabled={disabled} aria-label={`Quitar ${nombre}`}>
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          )}
        </div>
        {f.desde === undefined ? (
          <span className="px-3 text-sm text-muted-foreground">—</span>
        ) : (
          <Input
            type="date"
            aria-label={`Rige desde, ${nombre}`}
            value={f.desde}
            onChange={(e) => cambiar({ ...f, desde: e.target.value })}
            disabled={bloqueada}
          />
        )}
        <span className="col-span-2 text-xs text-muted-foreground md:hidden">Entre semana</span>
        {dia("dia_entre_semana", "Día entre semana")}
        {hora("hora_entre_semana", "Hora entre semana")}
        <span className="col-span-2 text-xs text-muted-foreground md:hidden">Fin de semana</span>
        {dia("dia_fin_semana", "Día fin de semana")}
        {hora("hora_fin_semana", "Hora fin de semana")}
      </div>
    );
  };

  const enlace = (campo: keyof EnlacesZoom, etiqueta: string) => (
    <div className="space-y-2">
      <Label>Link de Zoom ({etiqueta})</Label>
      <Input
        type="url"
        placeholder="https://zoom.us/j/123456789"
        value={zoom[campo]}
        onChange={(e) => onChange({ zoom: { ...zoom, [campo]: e.target.value } })}
        disabled={disabled}
      />
    </div>
  );

  return (
    <div className="space-y-3">
      <div className="space-y-3 rounded-lg border p-3">
        <div className={`${COLUMNAS} hidden text-sm font-medium md:grid`}>
          {ENCABEZADOS.map((e, i) => <span key={i}>{e}</span>)}
        </div>
        {filas.map((f, i) =>
          linea(
            `h${i}`,
            titulo(f, i),
            f,
            (cambiada) => onChange({ filas: filas.map((x, j) => (j === i ? cambiada : x)) }),
            !!disabled || i < vigente,
            !!f.desde && f.desde > hoy && i === filas.length - 1,
          ),
        )}
        {nueva &&
          linea(
            "nueva",
            `Horario ${nueva.desde.slice(0, 4)}`,
            nueva,
            (f) => onChange({ nueva: { ...f, desde: f.desde ?? "" } }),
            !!disabled,
          )}
        <div className="grid grid-cols-1 gap-4 pt-1 md:grid-cols-2">
          {enlace("zoom_entre_semana", "entre semana")}
          {enlace("zoom_fin_semana", "fin de semana")}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Deja en blanco el horario siguiente hasta que lo conozcas. Cada programa usa el horario que rige en su fecha.
      </p>
    </div>
  );
}
