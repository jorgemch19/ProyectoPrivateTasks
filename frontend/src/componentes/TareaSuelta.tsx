// Una tarea FUERA de su columna (fase 9): en Favoritas y en la búsqueda.
//
// Se pinta con la misma FilaTarea que en las columnas (casilla, estrella,
// menú ⋮ y la tarea desplegada), con la etiqueta de su lista. Lo que en una
// columna hace la columna, aquí lo hace cada tarea: usa los hooks de SU
// lista (useCambiarTarea(tarea.lista_id)...), porque en una vista cada tarea
// puede ser de una lista distinta.
//
// Al desplegarla, sus subtareas se ven dentro, como en la columna. Las vistas
// no las traen, así que se piden a su lista (useTareas): son las mismas que
// pinta su columna, y si la columna está a la vista ya están en la caché.
// Aquí no se arrastran: para ordenarlas está la columna.
import type { Lista } from "../api/listas";
import {
  useCambiarTarea,
  useEliminarTarea,
  useMoverTarea,
  useTareas,
  type Tarea,
} from "../api/tareas";
import { agruparTareas } from "../utilidades/subtareas";
import { FilaTarea } from "./FilaTarea";

type Props = {
  /** La tarea; si viene de una vista, con el título de su tarea padre. */
  tarea: Tarea & { padre_titulo?: string | null };
  /** Su lista (para la etiqueta y para pedir sus subtareas). */
  lista: Lista;
  /** Todas las listas, para "Mover a". */
  listas: Lista[];
  /** Qué tarea está desplegada en la vista (solo una), o null. */
  abierta: string | null;
  onAbrir: (id: string) => void;
  /** Pliega esa tarea, si sigue siendo la desplegada (ver Columna). */
  onPlegar: (id: string) => void;
  /** Una subtarea dentro de su tarea desplegada: sin etiqueta ni "de: …". */
  esSubtarea?: boolean;
  /** Dentro de una tarea favorita: también en amarillo (como en la columna). */
  padreFavorita?: boolean;
};

export function TareaSuelta({
  tarea,
  lista,
  listas,
  abierta,
  onAbrir,
  onPlegar,
  esSubtarea = false,
  padreFavorita = false,
}: Props) {
  const cambiar = useCambiarTarea(tarea.lista_id);
  const eliminar = useEliminarTarea(tarea.lista_id);
  const mover = useMoverTarea(tarea.lista_id);
  const desplegada = abierta === tarea.id;
  // Solo una tarea principal desplegada necesita sus subtareas.
  const subtareas = useSubtareas(tarea, lista, desplegada && tarea.tarea_padre_id === null);

  return (
    <FilaTarea
      tarea={tarea}
      esSubtarea={esSubtarea}
      padreTitulo={esSubtarea ? undefined : (tarea.padre_titulo ?? undefined)}
      padreFavorita={padreFavorita}
      lista={esSubtarea ? undefined : lista}
      abierta={desplegada}
      onAbrir={() => onAbrir(tarea.id)}
      onPlegar={() => onPlegar(tarea.id)}
      onCambiar={(cambios) => cambiar.mutate({ id: tarea.id, cambios })}
      onEliminar={() => eliminar.mutate(tarea.id)}
      otrasListas={listas.filter((otra) => otra.id !== tarea.lista_id)}
      onMover={(destino) => mover.mutate({ tarea, destino })}
      subtareas={
        subtareas.length > 0 && (
          <ul className="grupo__subtareas">
            {subtareas.map((subtarea) => (
              <li key={subtarea.id}>
                <TareaSuelta
                  tarea={subtarea}
                  lista={lista}
                  listas={listas}
                  abierta={abierta}
                  onAbrir={onAbrir}
                  onPlegar={onPlegar}
                  esSubtarea
                  padreFavorita={tarea.favorita}
                />
              </li>
            ))}
          </ul>
        )
      }
    />
  );
}

/**
 * Las subtareas que se ven dentro de la tarea desplegada: las mismas que en
 * su columna (agruparTareas). Si la tarea está pendiente, sus subtareas
 * pendientes; si está completada, todas. Con `activa: false` no se pide nada.
 */
function useSubtareas(tarea: Tarea, lista: Lista, activa: boolean): Tarea[] {
  const tareas = useTareas(tarea.lista_id, activa);
  if (!activa || !tareas.data) {
    return [];
  }
  const { pendientes, completadas } = agruparTareas(tareas.data, lista.modo_orden);
  const grupo = [...pendientes, ...completadas].find((otro) => otro.tarea.id === tarea.id);
  return grupo?.subtareas ?? [];
}
