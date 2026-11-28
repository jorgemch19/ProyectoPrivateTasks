// Menú de tres puntos (⋮) de una tarea: Eliminar y Mover a otra lista.
// Cómo se abre, se cierra y se maneja con el teclado: ver Menu.tsx.
import { useId } from "react";
import { useTranslation } from "react-i18next";

import type { Lista } from "../api/listas";
import { Menu, OpcionMenu } from "./Menu";

type Props = {
  titulo: string;
  /** Las listas a las que se puede mover (todas menos la suya). */
  otrasListas: Lista[];
  onEliminar: () => void;
  onMover: (destino: Lista) => void;
};

export function MenuTarea({ titulo, otrasListas, onEliminar, onMover }: Props) {
  const { t } = useTranslation();
  // Un id único para enlazar el título "Mover a" con su grupo de opciones.
  const idMoverA = useId();

  return (
    <Menu etiqueta={t("tareas.opciones", { titulo })}>
      <OpcionMenu peligro onClick={onEliminar}>
        {t("tareas.eliminar")}
      </OpcionMenu>

      {otrasListas.length > 0 && (
        <>
          <div role="separator" className="menu__separador" />
          <div role="group" aria-labelledby={idMoverA}>
            <div id={idMoverA} className="menu__titulo">
              {t("tareas.moverA")}
            </div>
            {otrasListas.map((lista) => (
              <OpcionMenu key={lista.id} onClick={() => onMover(lista)}>
                {lista.nombre}
              </OpcionMenu>
            ))}
          </div>
        </>
      )}
    </Menu>
  );
}
