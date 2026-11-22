// Una tarea: casilla de hecha, título y botón de eliminar.
// No habla con el backend: avisa a su columna con onCompletar y onEliminar.
import { useTranslation } from "react-i18next";

import type { Tarea } from "../api/tareas";

type Props = {
  tarea: Tarea;
  onCompletar: (completada: boolean) => void;
  onEliminar: () => void;
};

export function FilaTarea({ tarea, onCompletar, onEliminar }: Props) {
  const { t } = useTranslation();
  const { titulo, completada } = tarea;

  return (
    <li className={completada ? "tarea tarea--hecha" : "tarea"}>
      <input
        type="checkbox"
        className="tarea__casilla"
        checked={completada}
        onChange={(evento) => onCompletar(evento.target.checked)}
        aria-label={
          completada
            ? t("tareas.marcarPendiente", { titulo })
            : t("tareas.marcarHecha", { titulo })
        }
      />
      <span className="tarea__titulo">{titulo}</span>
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
