import type { ModoOrden } from "../api/listas";
import type { Tarea } from "../api/tareas";

/** Convierte una fecha en texto a milisegundos (0 si no hay fecha). */
function instante(fecha: string | null): number {
  return fecha ? Date.parse(fecha) : 0;
}

/** Compara dos valores que pueden faltar: los que faltan, al final. */
function vaciosAlFinal(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  // "2026-11-25" < "2026-11-26" y "09:00:00" < "18:00:00": como texto
  // ordenan igual que como fecha y hora.
  return a < b ? -1 : 1;
}

/**
 * Spec, orden por fecha: primero las tareas con fecha, por día y hora; dentro
 * de un mismo día, las de todo el día (sin hora) después de las que tienen
 * hora. Sin fecha, al final. Si empatan, decide el orden manual.
 */
export function compararPorFecha(a: Tarea, b: Tarea): number {
  return (
    vaciosAlFinal(a.fecha, b.fecha) ||
    vaciosAlFinal(a.hora, b.hora) ||
    a.posicion - b.posicion
  );
}

/**
 * Ordena las tareas igual que el backend (servicios/orden.py):
 * - primero las pendientes: por posición (orden manual) o por fecha;
 * - después las completadas, la completada más recientemente primero.
 *
 * Hace falta en el frontend para el cambio optimista: al marcar una tarea o
 * cambiar de modo, la pantalla las coloca sin esperar la respuesta del
 * servidor. (Las subtareas las vuelve a ordenar por posición agruparTareas.)
 * Devuelve una lista nueva; no modifica la original.
 */
export function ordenarTareas(
  tareas: readonly Tarea[],
  modo: ModoOrden = "manual",
): Tarea[] {
  return [...tareas].sort((a, b) => {
    if (a.completada !== b.completada) {
      return a.completada ? 1 : -1;
    }
    if (a.completada) {
      return instante(b.completada_en) - instante(a.completada_en);
    }
    return modo === "fecha" ? compararPorFecha(a, b) : a.posicion - b.posicion;
  });
}
