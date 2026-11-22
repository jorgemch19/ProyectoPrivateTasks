// Tareas: llamadas al backend y "hooks" de TanStack Query para usarlas en React.
//
// Completar y eliminar son CAMBIOS OPTIMISTAS: la pantalla cambia al instante,
// sin esperar al servidor. Si el servidor falla, se vuelve a como estaba y sale
// el aviso con "Reintentar" (spec, apartado 5).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAvisos } from "../componentes/Aviso";
import { ordenarTareas } from "../utilidades/ordenarTareas";
import { peticion } from "./cliente";

export type Tarea = {
  id: string;
  lista_id: string;
  titulo: string;
  completada: boolean;
  completada_en: string | null;
  posicion: number;
};

export const claveTareas = (listaId: string) => ["tareas", listaId] as const;

export function useTareas(listaId: string) {
  return useQuery({
    queryKey: claveTareas(listaId),
    queryFn: () => peticion<Tarea[]>("GET", `/lists/${listaId}/tasks`),
  });
}

export function useCrearTarea(listaId: string) {
  const clienteQuery = useQueryClient();
  const { avisarError } = useAvisos();

  const mutacion = useMutation({
    mutationFn: (titulo: string) =>
      peticion<Tarea>("POST", "/tasks", { lista_id: listaId, titulo }),
    onError: (_error, titulo) => avisarError(() => mutacion.mutate(titulo)),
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

export function useCompletarTarea(listaId: string) {
  const clienteQuery = useQueryClient();
  const { avisarError } = useAvisos();
  type Variables = { id: string; completada: boolean };

  const mutacion = useMutation({
    mutationFn: ({ id, completada }: Variables) =>
      peticion<Tarea>("PATCH", `/tasks/${id}`, { completada }),
    onMutate: ({ id, completada }: Variables) =>
      cambiarEnPantalla(clienteQuery, listaId, (tareas) =>
        ordenarTareas(
          tareas.map((tarea) =>
            tarea.id === id
              ? {
                  ...tarea,
                  completada,
                  completada_en: completada ? new Date().toISOString() : null,
                }
              : tarea,
          ),
        ),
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
      cambiarEnPantalla(clienteQuery, listaId, (tareas) =>
        tareas.filter((tarea) => tarea.id !== id),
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
