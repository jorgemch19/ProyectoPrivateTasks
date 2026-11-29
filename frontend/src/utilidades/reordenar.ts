// Qué pasa al soltar algo que se arrastra (fase 7). Funciones puras: no
// dependen de la pantalla ni del servidor, así que se prueban fácil.
// Sirven igual para tareas (en una columna) y para listas (las columnas).

/**
 * Al soltar `activo` sobre `sobre`, `activo` ocupa el sitio de `sobre` y los
 * de en medio se desplazan un puesto (como hace dnd-kit al arrastrar).
 *
 * Devuelve el nuevo orden y `despuesDe`, lo que se envía al backend: el id que
 * queda justo antes de `activo`, o null si queda el primero.
 * Si no cambia nada (lo sueltas en su sitio, o sobre algo que no es una
 * hermana), devuelve null.
 */
export function reordenar(
  ids: readonly string[],
  activo: string,
  sobre: string,
): { orden: string[]; despuesDe: string | null } | null {
  const desde = ids.indexOf(activo);
  const hasta = ids.indexOf(sobre);
  if (desde === -1 || hasta === -1 || desde === hasta) {
    return null;
  }
  const orden = ids.filter((id) => id !== activo);
  orden.splice(hasta, 0, activo); // splice: mete `activo` en la posición `hasta`
  return { orden, despuesDe: hasta === 0 ? null : orden[hasta - 1] };
}

/**
 * Las filas con la posición 0, 1, 2... que dice `orden`, para el cambio
 * optimista. Igual que el backend, las que no están en `orden` no cambian.
 * Devuelve una lista nueva; no modifica la original.
 */
export function aplicarOrden<T extends { id: string; posicion: number }>(
  filas: readonly T[],
  orden: readonly string[],
): T[] {
  const nuevas = new Map(orden.map((id, posicion) => [id, posicion]));
  return filas.map((fila) => {
    const posicion = nuevas.get(fila.id);
    return posicion === undefined ? fila : { ...fila, posicion };
  });
}

/**
 * Todos los ids con `activo` colocado justo después de `despuesDe` (o el
 * primero si es null). Es lo mismo que hace el backend (`recolocar`).
 *
 * Hace falta cuando solo se arrastra entre ALGUNOS de los elementos: las
 * columnas son solo las listas visibles, pero las ocultas también tienen su
 * posición. `reordenar` calcula `despuesDe` con las visibles, y esta función
 * coloca la lista entre todas, para que las ocultas no se desordenen.
 */
export function colocarDespues(
  ids: readonly string[],
  activo: string,
  despuesDe: string | null,
): string[] {
  const resto = ids.filter((id) => id !== activo);
  const sitio = despuesDe === null ? 0 : resto.indexOf(despuesDe) + 1;
  resto.splice(sitio, 0, activo);
  return resto;
}
