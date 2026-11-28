// Tareas: llamadas al backend y "hooks" de TanStack Query para usarlas en React.
//
// Cambiar y eliminar son CAMBIOS OPTIMISTAS: la pantalla cambia al instante,
// sin esperar al servidor. Si el servidor falla, se vuelve a como estaba y sale
// el aviso con "Reintentar" (spec, apartado 5).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAvisos } from "../componentes/Aviso";
import { ordenarTareas } from "../utilidades/ordenarTareas";
import { peticion } from "./cliente";

export type Tarea = {
  id: string;
  lista_id: string;
  /** Si es una subtarea, el id de su tarea padre. null = tarea principal. */
  tarea_padre_id: string | null;
  titulo: string;
  descripcion: string;
  /** Día "de reloj", por ejemplo "2026-11-27". */
  fecha: string | null;
  /** Hora "de reloj", por ejemplo "18:00:00". Solo si hay fecha. */
  hora: string | null;
  completada: boolean;
  completada_en: string | null;
  favorita: boolean;
  favorita_en: string | null;
  posicion: number;
};

/** Lo que se puede cambiar de una tarea. Solo se envía lo que cambia. */
export type CambiosTarea = Partial<
  Pick<Tarea, "titulo" | "descripcion" | "fecha" | "hora" | "completada" | "favorita">
>;

/**
 * Cómo queda una tarea tras aplicarle unos cambios. Repite en pequeño las
 * reglas del backend, para pintar el resultado sin esperar al servidor
 * (después, la respuesta del servidor manda).
 */
export function aplicarCambios(tarea: Tarea, cambios: CambiosTarea): Tarea {
  const ahora = new Date().toISOString();
  const nueva = { ...tarea, ...cambios };
  if (cambios.completada !== undefined && cambios.completada !== tarea.completada) {
    nueva.completada_en = cambios.completada ? ahora : null;
  }
  if (cambios.favorita !== undefined && cambios.favorita !== tarea.favorita) {
    nueva.favorita_en = cambios.favorita ? ahora : null;
  }
  if (cambios.fecha === null) {
    nueva.hora = null; // sin fecha no hay hora
  }
  return nueva;
}

/**
 * Cómo quedan TODAS las tareas de una lista tras cambiar una. Además de
 * `aplicarCambios`, repite las reglas de subtareas del backend (spec, apartado 2):
 * - completar una tarea principal completa sus subtareas pendientes;
 * - desmarcarla desmarca todas sus subtareas;
 * - desmarcar una subtarea de una tarea completada desmarca también la tarea padre;
 * - completar subtareas nunca completa la tarea padre.
 * Devuelve una lista nueva, ya ordenada; no modifica la original.
 */
export function cambiarEnLista(
  tareas: readonly Tarea[],
  id: string,
  cambios: CambiosTarea,
): Tarea[] {
  const tarea = tareas.find((otra) => otra.id === id);
  if (!tarea) {
    return [...tareas];
  }
  const cambiada = aplicarCambios(tarea, cambios);
  let resultado = tareas.map((otra) => (otra.id === id ? cambiada : otra));

  const completada = cambios.completada;
  if (completada !== undefined && completada !== tarea.completada) {
    if (tarea.tarea_padre_id === null) {
      // Tarea principal: sus subtareas la siguen. Al completar, las que ya
      // estaban completadas conservan su momento.
      resultado = resultado.map((otra) =>
        otra.tarea_padre_id === id && !(completada && otra.completada)
          ? { ...otra, completada, completada_en: cambiada.completada_en }
          : otra,
      );
    } else if (!completada) {
      // Subtarea que vuelve a pendientes: su tarea padre también.
      resultado = resultado.map((otra) =>
        otra.id === tarea.tarea_padre_id && otra.completada
          ? { ...otra, completada: false, completada_en: null }
          : otra,
      );
    }
  }
  return ordenarTareas(resultado);
}

export const claveTareas = (listaId: string) => ["tareas", listaId] as const;

export function useTareas(listaId: string) {
  return useQuery({
    queryKey: claveTareas(listaId),
    queryFn: () => peticion<Tarea[]>("GET", `/lists/${listaId}/tasks`),
  });
}

/** Lo que hace falta para crear una tarea, o una subtarea si lleva tareaPadreId. */
export type NuevaTarea = { titulo: string; tareaPadreId?: string };

/**
 * Crea una tarea. Uso: crear.mutate({ titulo })
 * o, para una subtarea: crear.mutate({ titulo, tareaPadreId })
 */
export function useCrearTarea(listaId: string) {
  const clienteQuery = useQueryClient();
  const { avisarError } = useAvisos();

  const mutacion = useMutation({
    mutationFn: ({ titulo, tareaPadreId }: NuevaTarea) =>
      peticion<Tarea>("POST", "/tasks", {
        lista_id: listaId,
        titulo,
        // Solo se envía si es una subtarea.
        ...(tareaPadreId ? { tarea_padre_id: tareaPadreId } : {}),
      }),
    onError: (_error, nueva) => avisarError(() => mutacion.mutate(nueva)),
    onSettled: () =>
      clienteQuery.invalidateQueries({ queryKey: claveTareas(listaId) }),
  });
  return mutacion;
}

/**
 * Prepara un cambio optimista sobre las tareas de una lista:
 * 1. Para cualquier recarga en curso (para que no pise el cambio).
 * 2. Guarda cómo estaban las tareas ("antes").
 * 3. Pinta ya el cambio en pantalla.
 * Devuelve "antes" para poder volver atrás si el servidor falla.
 */
async function cambiarEnPantalla(
  clienteQuery: ReturnType<typeof useQueryClient>,
  listaId: string,
  cambio: (tareas: Tarea[]) => Tarea[],
) {
  const clave = claveTareas(listaId);
  await clienteQuery.cancelQueries({ queryKey: clave });
  const antes = clienteQuery.getQueryData<Tarea[]>(clave);
  if (antes) {
    clienteQuery.setQueryData<Tarea[]>(clave, cambio(antes));
  }
  return { antes };
}

/**
 * Cambia una tarea: completar, favorita, título, descripción, fecha u hora.
 * Uso: cambiar.mutate({ id, cambios: { favorita: true } })
 */
export function useCambiarTarea(listaId: string) {
  const clienteQuery = useQueryClient();
  const { avisarError } = useAvisos();
  type Variables = { id: string; cambios: CambiosTarea };

  const mutacion = useMutation({
    mutationFn: ({ id, cambios }: Variables) =>
      peticion<Tarea>("PATCH", `/tasks/${id}`, cambios),
    onMutate: ({ id, cambios }: Variables) =>
      // Con las reglas de subtareas: completar la tarea padre marca también
      // sus subtareas al instante, igual que hará el servidor.
      cambiarEnPantalla(clienteQuery, listaId, (tareas) =>
        cambiarEnLista(tareas, id, cambios),
      ),
    onError: (_error, variables, contexto) => {
      // Vuelve atrás: la tarea aparece como estaba.
      if (contexto?.antes) {
        clienteQuery.setQueryData(claveTareas(listaId), contexto.antes);
      }
      avisarError(() => mutacion.mutate(variables));
    },
    onSettled: () =>
      clienteQuery.invalidateQueries({ queryKey: claveTareas(listaId) }),
  });
  return mutacion;
}

export function useEliminarTarea(listaId: string) {
  const clienteQuery = useQueryClient();
  const { avisarError } = useAvisos();

  const mutacion = useMutation({
    mutationFn: (id: string) => peticion<void>("DELETE", `/tasks/${id}`),
    onMutate: (id: string) =>
      // Spec: borrar una tarea con subtareas borra también sus subtareas.
      cambiarEnPantalla(clienteQuery, listaId, (tareas) =>
        tareas.filter((tarea) => tarea.id !== id && tarea.tarea_padre_id !== id),
      ),
    onError: (_error, id, contexto) => {
      if (contexto?.antes) {
        clienteQuery.setQueryData(claveTareas(listaId), contexto.antes);
      }
      avisarError(() => mutacion.mutate(id));
    },
    onSettled: () =>
      clienteQuery.invalidateQueries({ queryKey: claveTareas(listaId) }),
  });
  return mutacion;
}
