import type { ModoOrden } from "../api/listas";
import type { Tarea } from "../api/tareas";
import { ordenarTareas } from "./ordenarTareas";

/**
 * Una fila "de primer nivel" de la columna y lo que lleva debajo:
 * - una tarea principal con sus subtareas, o
 * - una subtarea completada sola, con el título de su tarea padre.
 */
export type Grupo = {
  tarea: Tarea;
  /** Las subtareas que se pintan debajo, con sangría, por posición. */
  subtareas: Tarea[];
  /** Solo en una subtarea completada sola: para mostrar "de: Preparar examen". */
  padreTitulo?: string;
};

/** Por posición: el orden de las subtareas dentro de su tarea. */
function porPosicion(a: Tarea, b: Tarea) {
  return a.posicion - b.posicion;
}

/**
 * Convierte la lista plana que manda el backend (tareas y subtareas
 * mezcladas) en lo que pinta la columna. Reglas del spec:
 *
 * - **Pendientes:** cada tarea principal pendiente, con sus subtareas
 *   pendientes debajo. Las tareas, según el modo de la lista (manual o por
 *   fecha); las subtareas, siempre en orden manual (decisión de la fase 7).
 * - **Completadas** (la completada más recientemente primero):
 *   - una tarea principal completada, con TODAS sus subtareas agrupadas dentro;
 *   - una subtarea completada cuya tarea padre sigue pendiente, sola y con
 *     "de: …".
 *
 * El número de "Completadas (n)" es `completadas.length`: solo cuenta el
 * primer nivel (las subtareas agrupadas no suman).
 */
export function agruparTareas(
  tareas: readonly Tarea[],
  modo: ModoOrden = "manual",
): {
  pendientes: Grupo[];
  completadas: Grupo[];
} {
  const ordenadas = ordenarTareas(tareas, modo);
  const porId = new Map(ordenadas.map((tarea) => [tarea.id, tarea]));

  /** La tarea padre de una subtarea, si está en la lista. */
  const padreDe = (tarea: Tarea) =>
    tarea.tarea_padre_id === null ? undefined : porId.get(tarea.tarea_padre_id);
  const hijas = (tarea: Tarea) =>
    ordenadas.filter((otra) => otra.tarea_padre_id === tarea.id).sort(porPosicion);

  const pendientes: Grupo[] = [];
  const completadas: Grupo[] = [];

  for (const tarea of ordenadas) {
    const padre = padreDe(tarea);

    if (!padre) {
      // Tarea principal (o, por si acaso, una subtarea cuya tarea padre no ha
      // llegado: se muestra como una tarea más, en vez de perderla).
      if (tarea.completada) {
        completadas.push({ tarea, subtareas: hijas(tarea) });
      } else {
        pendientes.push({
          tarea,
          subtareas: hijas(tarea).filter((hija) => !hija.completada),
        });
      }
    } else if (tarea.completada && !padre.completada) {
      // Subtarea completada sola: va a Completadas indicando su tarea padre.
      completadas.push({ tarea, subtareas: [], padreTitulo: padre.titulo });
    }
    // Las demás subtareas ya están dentro del grupo de su tarea padre.
  }

  return { pendientes, completadas };
}

/**
 * Cuántas tareas principales pendientes hay (spec: el contador de cada lista,
 * sin contar subtareas). Es el mismo número que `pendientes.length` de
 * agruparTareas, sin tener que agrupar ni ordenar.
 */
export function contarPendientes(tareas: readonly Tarea[]): number {
  return tareas.filter((tarea) => tarea.tarea_padre_id === null && !tarea.completada).length;
}
