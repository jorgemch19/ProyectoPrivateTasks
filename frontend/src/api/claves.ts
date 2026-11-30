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
 * invalidateQueries({ queryKey: claveVistas }). Por ahora solo está
 * Favoritas (la búsqueda de la 9C se quitó en la 9D: ahora filtra en el
 * navegador).
 */
export const claveVistas = ["vistas"] as const;

/** Las favoritas de todas las listas. */
export const claveFavoritas = [...claveVistas, "favoritas"] as const;

/** Los ajustes: tema, idioma y zona horaria (fase 12). */
export const claveAjustes = ["ajustes"] as const;

/** Los dispositivos con la sesión iniciada (fase 12E). */
export const claveDispositivos = ["dispositivos"] as const;

/** ¿Hay sesión? (fase 2). Aquí desde la 14D, para que la use la copia. */
export const claveSesion = ["sesion"] as const;
