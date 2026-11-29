// Una lista de tareas de VARIAS listas (fase 9): la comparten Favoritas y
// los resultados de la búsqueda.
//
// Arriba las pendientes y debajo "Completadas (n)", como en una columna,
// cada una con la etiqueta de su lista. Las tareas llegan ya ordenadas (las
// ordena el servidor) y aquí solo se separan, sin cambiar su orden.
// Sin ninguna tarea, se pinta `vacio` (su ilustración y su texto).
import { useState, type ReactNode } from "react";

import type { Lista } from "../api/listas";
import type { TareaEncontrada } from "../api/vistas";
import { Completadas } from "./Completadas";
import { TareaSuelta } from "./TareaSuelta";

type Props = {
  /** El nombre de la vista, para el lector de pantalla ("Favoritas"). */
  nombre: string;
  tareas: TareaEncontrada[];
  /** Todas las listas, visibles y ocultas. */
  listas: Lista[];
  /** Lo que se ve si no hay ninguna tarea. */
  vacio: ReactNode;
  /** ¿"Completadas (n)" empieza abierta? (En la búsqueda, sí.) */
  completadasAbiertas?: boolean;
};

export function VistaTareas({ nombre, tareas, listas, vacio, completadasAbiertas }: Props) {
  // Qué tarea está desplegada (solo una a la vez, como en una columna).
  const [abierta, setAbierta] = useState<string | null>(null);

  // Cada tarea con su lista. Si su lista ya no está (por ejemplo, la acabas
  // de borrar y el servidor aún no ha respondido), la tarea no se pinta.
  const porId = new Map(listas.map((lista) => [lista.id, lista]));
  const conLista = tareas.flatMap((tarea) => {
    const lista = porId.get(tarea.lista_id);
    return lista ? [{ tarea, lista }] : [];
  });
  const pendientes = conLista.filter(({ tarea }) => !tarea.completada);
  const completadas = conLista.filter(({ tarea }) => tarea.completada);

  function pintar({ tarea, lista }: { tarea: TareaEncontrada; lista: Lista }) {
    return (
      <li key={tarea.id}>
        <TareaSuelta
          tarea={tarea}
          lista={lista}
          listas={listas}
          abierta={abierta}
          onAbrir={setAbierta}
          onPlegar={() => setAbierta(null)}
        />
      </li>
    );
  }

  return (
    <section className="vista" aria-label={nombre}>
      {conLista.length === 0 ? (
        vacio
      ) : (
        <>
          <ul className="columna__tareas">{pendientes.map(pintar)}</ul>
          <Completadas cantidad={completadas.length} abiertaAlEmpezar={completadasAbiertas}>
            {completadas.map(pintar)}
          </Completadas>
        </>
      )}
    </section>
  );
}
