// Las "claves" con las que TanStack Query guarda los datos en su caché.
//
// Van en su propio archivo porque las usan a la vez api/listas.ts y
// api/tareas.ts (y api/orden.ts). Si cada clave estuviera en su archivo,
// listas.ts y tareas.ts se importarían el uno al otro.

/** Todas las listas, de izquierda a derecha. */
export const claveListas = ["listas"] as const;

/** Las tareas (y subtareas) de una lista. */
export const claveTareas = (listaId: string) => ["tareas", listaId] as const;
