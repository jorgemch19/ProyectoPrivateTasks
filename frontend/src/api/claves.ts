// Las "claves" con las que TanStack Query guarda los datos en su caché.
//
// Van en su propio archivo porque las usan a la vez api/listas.ts y
// api/tareas.ts (y api/orden.ts). Si cada clave estuviera en su archivo,
// listas.ts y tareas.ts se importarían el uno al otro.

/** Todas las listas, de izquierda a derecha. */
export const claveListas = ["listas"] as const;

/** Las tareas (y subtareas) de una lista. */
export const claveTareas = (listaId: string) => ["tareas", listaId] as const;

/**
 * Las "vistas" (fase 9): tareas de TODAS las listas a la vez. Todas sus
 * claves empiezan por "vistas", así que una sola orden las alcanza a todas:
 * invalidateQueries({ queryKey: claveVistas }) refresca Favoritas y (en la
 * 9C) cada búsqueda.
 */
export const claveVistas = ["vistas"] as const;

/** Las favoritas de todas las listas. */
export const claveFavoritas = [...claveVistas, "favoritas"] as const;

/** Las tareas cuyo título contiene `texto` (una búsqueda, fase 9C). */
export const claveBusqueda = (texto: string) => [...claveVistas, "busqueda", texto] as const;
