// Datos de ejemplo para las pruebas.
import type { Ajustes } from "../api/ajustes";
import type { Lista, ModoOrden } from "../api/listas";
import type { Tarea } from "../api/tareas";
import { zonaDelNavegador } from "../utilidades/zona";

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

/**
 * Una lista con valores por defecto: listaDePrueba("lista-2", "Casa")
 * Ordenada por fecha: listaDePrueba("lista-2", "Casa", 0, "fecha")
 * Oculta y con 3 pendientes: listaDePrueba("lista-2", "Casa", 0, "manual",
 *   { visible: false, pendientes: 3 })
 */
export function listaDePrueba(
  id: string,
  nombre: string,
  posicion = 0,
  modo_orden: ModoOrden = "manual",
  cambios: Partial<Lista> = {},
): Lista {
  return {
    id,
    nombre,
    posicion,
    modo_orden,
    icono: "list-checks",
    color: "azul",
    visible: true,
    pendientes: 0,
    actualizada_en: "2026-11-20T10:00:00Z",
    ...cambios,
  };
}

/**
 * Los ajustes (fase 12), con los valores por defecto del servidor: tema
 * automático; idioma y zona ya elegidos, para que la app no intente
 * guardar los del navegador en cada prueba. La zona es la de este
 * dispositivo: así las pruebas de antes de la 12D siguen calculando "hoy"
 * igual que entonces.
 *   ajustesDePrueba({ tema: "oscuro" })
 */
export function ajustesDePrueba(cambios: Partial<Ajustes> = {}): Ajustes {
  return {
    tema: "automatico",
    idioma: "es",
    zona_horaria: zonaDelNavegador(),
    actualizada_en: "2026-11-20T10:00:00Z",
    ...cambios,
  };
}
