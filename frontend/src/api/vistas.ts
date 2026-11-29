// Vistas (fase 9): tareas de TODAS las listas a la vez, que se piden al
// servidor porque incluyen las de las listas ocultas (sus tareas no están en
// la caché): Favoritas y la búsqueda (9C).
//
// Las tareas se cambian con los hooks de siempre (useCambiarTarea, etc., en
// api/tareas.ts): esos hooks aplican también el cambio optimista aquí, con
// cambiarEnVistas, y vuelven a pedir las vistas al terminar.
import {
  keepPreviousData,
  useQuery,
  type QueryClient,
  type QueryKey,
} from "@tanstack/react-query";

import { claveBusqueda, claveFavoritas, claveVistas } from "./claves";
import { peticion } from "./cliente";
import type { Tarea } from "./tareas";

/**
 * Una tarea de una vista: la de siempre y, además, el título de su tarea
 * padre (si es una subtarea), para escribir "de: Preparar examen".
 */
export type TareaEncontrada = Tarea & { padre_titulo: string | null };

/**
 * Las favoritas de todas las listas: primero las pendientes y después las
 * completadas; en cada grupo, la marcada más recientemente primero (así las
 * manda el servidor).
 */
export function useFavoritas() {
  return useQuery({
    queryKey: claveFavoritas,
    queryFn: () => peticion<TareaEncontrada[]>("GET", "/tasks/favorites"),
  });
}

/**
 * Lo más que devuelve una búsqueda (como MAXIMO_RESULTADOS en el backend).
 * Si llegan tantas, seguramente hay más: se avisa de que escribas algo más
 * concreto.
 */
export const MAXIMO_RESULTADOS = 100;

/**
 * Las tareas cuyo título contiene `texto`, de todas las listas (también de
 * las ocultas y las completadas), sin distinguir mayúsculas ni tildes.
 *
 * - Con el texto vacío no pregunta al servidor (`enabled`).
 * - `placeholderData: keepPreviousData`: mientras llega la respuesta de la
 *   búsqueda nueva ("exam" → "examen"), se siguen viendo los resultados de
 *   la anterior, en vez de un "Buscando…" que haría parpadear la pantalla.
 * - Cada texto tiene su clave (["vistas", "busqueda", "examen"]): como
 *   empieza por "vistas", los cambios de tareas también la actualizan.
 */
export function useBusqueda(texto: string) {
  return useQuery({
    queryKey: claveBusqueda(texto),
    // encodeURIComponent: "100% & más" viaja como "100%25%20%26%20m%C3%A1s",
    // sin que los símbolos se confundan con los de la dirección.
    queryFn: () =>
      peticion<TareaEncontrada[]>("GET", `/tasks/search?q=${encodeURIComponent(texto)}`),
    enabled: texto !== "",
    placeholderData: keepPreviousData,
  });
}

/** ¿Es esta la clave de Favoritas? (Las demás vistas son búsquedas.) */
export function esFavoritas(clave: QueryKey) {
  return clave[1] === claveFavoritas[1];
}

/** Cómo cambian las tareas de una vista. Recibe también su clave. */
export type CambioVistas = (tareas: TareaEncontrada[], clave: QueryKey) => TareaEncontrada[];

/** Cómo estaban las vistas antes de un cambio: [clave, tareas] de cada una. */
export type VistasAntes = [QueryKey, TareaEncontrada[] | undefined][];

/**
 * Cambio optimista en TODAS las vistas que haya en la caché (como
 * cambiarEnPantalla en api/tareas.ts, pero para varias cachés a la vez):
 * para sus recargas, guarda cómo estaban y pinta ya el cambio.
 */
export async function cambiarEnVistas(
  clienteQuery: QueryClient,
  cambio: CambioVistas,
): Promise<VistasAntes> {
  await clienteQuery.cancelQueries({ queryKey: claveVistas });
  // Todas las cachés cuya clave empieza por "vistas", con su clave.
  const antes = clienteQuery.getQueriesData<TareaEncontrada[]>({ queryKey: claveVistas });
  for (const [clave, tareas] of antes) {
    if (tareas) {
      clienteQuery.setQueryData(clave, cambio(tareas, clave));
    }
  }
  return antes;
}

/** Deja las vistas como estaban (si el servidor no ha podido guardar). */
export function restaurarVistas(clienteQuery: QueryClient, antes: VistasAntes) {
  for (const [clave, tareas] of antes) {
    clienteQuery.setQueryData(clave, tareas);
  }
}
