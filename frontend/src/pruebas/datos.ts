// Datos de ejemplo para las pruebas.
import type { Lista } from "../api/listas";
import type { Tarea } from "../api/tareas";

/**
 * Una tarea completa con valores por defecto: pendiente, sin descripción,
 * sin fecha y sin estrella. Cada prueba cambia solo lo que le interesa:
 *   tareaDePrueba("Comprar pan", { favorita: true })
 */
export function tareaDePrueba(titulo: string, cambios: Partial<Tarea> = {}): Tarea {
  return {
    id: titulo,
    lista_id: "lista-1",
    tarea_padre_id: null,
    titulo,
    descripcion: "",
    fecha: null,
    hora: null,
    completada: false,
    completada_en: null,
    favorita: false,
    favorita_en: null,
    posicion: 0,
    actualizada_en: "2026-11-20T10:00:00Z",
    ...cambios,
  };
}

/** Una lista con valores por defecto: listaDePrueba("lista-2", "Casa") */
export function listaDePrueba(id: string, nombre: string, posicion = 0): Lista {
  return { id, nombre, posicion, actualizada_en: "2026-11-20T10:00:00Z" };
}
