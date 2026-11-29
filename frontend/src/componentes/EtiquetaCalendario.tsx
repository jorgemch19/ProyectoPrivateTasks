// Una tarea en el calendario (fase 10), como en el boceto: una etiqueta con
// el fondo del color de su lista, su icono, la hora (si la tiene) y el
// título, cortado con "…" si no cabe. Vencida: el texto en rojo.
//
// El título entero, con su lista, sale al pasar el ratón (`title`). El
// lector de pantalla oye también la lista y si está vencida.
import { useTranslation } from "react-i18next";

import type { Lista } from "../api/listas";
import type { Tarea } from "../api/tareas";
import { formatearHora } from "../utilidades/fechas";
import { iconoDe } from "../utilidades/iconos";
import { estiloColor } from "../utilidades/paleta";

type Props = {
  tarea: Tarea;
  lista: Lista;
  vencida: boolean;
};

export function EtiquetaCalendario({ tarea, lista, vencida }: Props) {
  const { t } = useTranslation();
  const { Componente } = iconoDe(lista.icono);
  const hora = tarea.hora ? formatearHora(tarea.hora) : null;
  // "9:00 Examen parcial · Universidad"
  const completo = [hora, tarea.titulo].filter(Boolean).join(" ") + ` · ${lista.nombre}`;

  return (
    <li
      className={vencida ? "etiqueta etiqueta--vencida" : "etiqueta"}
      // El fondo, del color de la lista; el icono, del color fuerte.
      style={estiloColor(lista.color)}
      title={completo}
    >
      <Componente className="etiqueta__icono" size={12} strokeWidth={2.5} aria-hidden="true" />
      {hora && <span className="etiqueta__hora">{hora}</span>}{" "}
      <span className="etiqueta__titulo">{tarea.titulo}</span>
      <span className="solo-lector">
        {" "}
        · {lista.nombre}
        {vencida && ` · ${t("calendario.vencida")}`}
      </span>
    </li>
  );
}
