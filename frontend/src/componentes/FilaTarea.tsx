// Una tarea: casilla de hecha, título (al pulsarlo se despliega), estrella de
// favorita y botón de eliminar.
// No habla con el backend: avisa a su columna con onCambiar y onEliminar.
// (La tarea desplegada sí guarda sola: ver DetalleTarea.)
import { useTranslation } from "react-i18next";

import type { CambiosTarea, Tarea } from "../api/tareas";
import { estaVencida, hoyEn, textoFecha, zonaHoraria } from "../utilidades/fechas";
import { DetalleTarea } from "./DetalleTarea";

type Props = {
  tarea: Tarea;
  /** Se pinta con sangría, debajo de su tarea padre. */
  esSubtarea?: boolean;
  /** Subtarea completada sola: se muestra "de: <título de la tarea padre>". */
  padreTitulo?: string;
  abierta: boolean;
  onAbrir: () => void;
  onPlegar: () => void;
  onCambiar: (cambios: CambiosTarea) => void;
  onEliminar: () => void;
};

export function FilaTarea({
  tarea,
  esSubtarea = false,
  padreTitulo,
  abierta,
  onAbrir,
  onPlegar,
  onCambiar,
  onEliminar,
}: Props) {
  const { t } = useTranslation();
  const { titulo, descripcion, fecha, hora, completada, favorita } = tarea;
  const hoy = hoyEn(zonaHoraria());
  const vencida = estaVencida(tarea, hoy);

  // Las clases deciden los colores en estilos.css. Vencida y favorita a la
  // vez: manda el rojo, y la estrella sigue a la vista (spec, Diseño).
  const clases = ["tarea"];
  if (completada) clases.push("tarea--hecha");
  if (favorita) clases.push("tarea--favorita");
  if (vencida) clases.push("tarea--vencida");
  if (abierta) clases.push("tarea--abierta");
  if (esSubtarea) clases.push("tarea--subtarea");

  return (
    <li className={clases.join(" ")}>
      <input
        type="checkbox"
        className="tarea__casilla"
        checked={completada}
        onChange={(evento) => onCambiar({ completada: evento.target.checked })}
        aria-label={
          completada
            ? t("tareas.marcarPendiente", { titulo })
            : t("tareas.marcarHecha", { titulo })
        }
      />

      <div className="tarea__contenido">
        {abierta ? (
          <DetalleTarea tarea={tarea} onPlegar={onPlegar} />
        ) : (
          <button
            type="button"
            className="tarea__abrir"
            onClick={onAbrir}
            aria-expanded={false}
            aria-label={t("tareas.abrir", { titulo })}
          >
            <span className="tarea__titulo">{titulo}</span>
            {padreTitulo && (
              <span className="tarea__de">{t("tareas.de", { titulo: padreTitulo })}</span>
            )}
            {descripcion && (
              // Solo la primera línea, como en el boceto.
              <span className="tarea__descripcion">{descripcion.split("\n")[0]}</span>
            )}
            {fecha && (
              <span className="tarea__fecha">{textoFecha(fecha, hora, hoy)}</span>
            )}
          </button>
        )}
      </div>

      <button
        type="button"
        className="tarea__estrella"
        onClick={() => onCambiar({ favorita: !favorita })}
        aria-pressed={favorita}
        aria-label={t("tareas.favorita", { titulo })}
      >
        {favorita ? "★" : "☆"}
      </button>

      <button
        type="button"
        className="tarea__eliminar"
        onClick={onEliminar}
        aria-label={t("tareas.eliminar", { titulo })}
      >
        ×
      </button>
    </li>
  );
}
