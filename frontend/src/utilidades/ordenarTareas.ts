import type { Tarea } from "../api/tareas";

/** Convierte una fecha en texto a milisegundos (0 si no hay fecha). */
function instante(fecha: string | null): number {
  return fecha ? Date.parse(fecha) : 0;
}

/**
 * Ordena las tareas igual que el backend:
 * - primero las pendientes, por posición (orden manual);
 * - después las completadas, la completada más recientemente primero.
 *
 * Hace falta en el frontend para el cambio optimista: al marcar una tarea,
 * la pantalla la mueve al final sin esperar la respuesta del servidor.
 * Devuelve una lista nueva; no modifica la original.
 */
export function ordenarTareas(tareas: readonly Tarea[]): Tarea[] {
  return [...tareas].sort((a, b) => {
    if (a.completada !== b.completada) {
      return a.completada ? 1 : -1;
    }
    if (a.completada) {
      return instante(b.completada_en) - instante(a.completada_en);
    }
    return a.posicion - b.posicion;
  });
}
