// El buscador de la cabecera (fase 9D): filtra las tareas de la pantalla en
// la que estás (las columnas visibles o Favoritas). No pregunta al servidor:
// esas tareas ya están en el navegador.
//
// Se busca en el título, sin mirar mayúsculas ni tildes: "etica" encuentra
// "Ética".
import type { Grupo } from "./subtareas";
import { normalizar } from "./texto";

/** ¿Contiene `titulo` el texto buscado? Sin texto, todas coinciden. */
export function coincide(titulo: string, buscado: string): boolean {
  return normalizar(titulo).includes(normalizar(buscado));
}

/**
 * Los grupos de una columna (de agruparTareas) que se ven con el texto
 * buscado, en el mismo orden:
 *
 * - Si coincide la tarea, se ve entera, con todas sus subtareas.
 * - Si no, pero coincide alguna subtarea, se ve la tarea (para saber de qué
 *   tarea es) con solo las subtareas que coinciden.
 * - La tarea desplegada (`abierta`) siempre se ve entera: si le cambias el
 *   título mientras la editas, no desaparece de golpe.
 *
 * Sin texto, los grupos tal cual.
 */
export function filtrarGrupos(grupos: Grupo[], buscado: string, abierta: string | null): Grupo[] {
  if (normalizar(buscado) === "") {
    return grupos;
  }
  return grupos.flatMap((grupo) => {
    if (grupo.tarea.id === abierta || coincide(grupo.tarea.titulo, buscado)) {
      return [grupo];
    }
    const subtareas = grupo.subtareas.filter(
      (subtarea) => subtarea.id === abierta || coincide(subtarea.titulo, buscado),
    );
    return subtareas.length > 0 ? [{ ...grupo, subtareas }] : [];
  });
}
