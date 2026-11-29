// Arrastrar para ordenar (fase 7): llamadas al backend y hooks, para las
// tareas (useReordenarTarea) y para las columnas (useReordenarLista).
//
// Va en su propio archivo porque toca las dos cachés, la de las tareas y la de
// las listas: si estuviera en tareas.ts o en listas.ts, esos dos archivos se
// importarían el uno al otro.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { useAvisos } from "../componentes/Aviso";
import { aplicarOrden } from "../utilidades/reordenar";
import { peticion } from "./cliente";
import {
  cambiarListasEnPantalla,
  claveListas,
  useDeshacerLista,
  type Lista,
} from "./listas";
import { claveTareas, type Tarea } from "./tareas";

/**
 * Coloca una tarea (o una subtarea) en otro sitio de su lista.
 * Uso: reordenar.mutate({ lista, tarea, orden, despuesDe })
 *
 * - `orden`: los ids de la tarea y sus hermanas en el nuevo orden, tal como
 *   quedan en pantalla. Sirve para el cambio optimista.
 * - `despuesDe`: lo que se envía al servidor (ver utilidades/reordenar.ts).
 *
 * Es un CAMBIO OPTIMISTA: la tarea se queda donde la sueltas al instante.
 * Si la lista estaba por fecha y es una tarea principal, la lista pasa a
 * manual (spec) y sale el aviso "Cambiado a orden manual" con Deshacer.
 */
export function useReordenarTarea() {
  const { t } = useTranslation();
  const clienteQuery = useQueryClient();
  const { avisarError, avisarDeshacer } = useAvisos();
  const deshacer = useDeshacerLista();
  type Variables = { lista: Lista; tarea: Tarea; orden: string[]; despuesDe: string | null };

  const mutacion = useMutation({
    // El servidor responde con la lista: su modo y su versión.
    mutationFn: ({ tarea, despuesDe }: Variables) =>
      peticion<Lista>("POST", `/tasks/${tarea.id}/reorder`, { despues_de: despuesDe }),

    onMutate: async ({ lista, tarea, orden }: Variables) => {
      // Las subtareas siempre van en orden manual: no cambian el modo.
      const pasaAManual = lista.modo_orden === "fecha" && tarea.tarea_padre_id === null;
      const clave = claveTareas(lista.id);
      await clienteQuery.cancelQueries({ queryKey: clave });
      const antes = clienteQuery.getQueryData<Tarea[]>(clave);
      if (antes) {
        clienteQuery.setQueryData<Tarea[]>(clave, aplicarOrden(antes, orden));
      }
      const listasAntes = pasaAManual
        ? (
            await cambiarListasEnPantalla(clienteQuery, (listas) =>
              listas.map((otra) =>
                otra.id === lista.id ? { ...otra, modo_orden: "manual" } : otra,
              ),
            )
          ).antes
        : undefined;
      return { antes, listasAntes, pasaAManual };
    },

    onError: (_error, variables, contexto) => {
      // Vuelve atrás: la tarea a su sitio y, si cambió, la lista a "por fecha".
      if (contexto?.antes) {
        clienteQuery.setQueryData(claveTareas(variables.lista.id), contexto.antes);
      }
      if (contexto?.listasAntes) {
        clienteQuery.setQueryData(claveListas, contexto.listasAntes);
      }
      avisarError(() => mutacion.mutate(variables));
    },

    onSuccess: (lista, _variables, contexto) => {
      if (!contexto?.pasaAManual || !contexto.antes) {
        return;
      }
      // Para deshacer: la versión de la lista que manda el servidor y las
      // posiciones que tenían las tareas antes de arrastrar.
      const posiciones = Object.fromEntries(
        contexto.antes.map((tarea) => [tarea.id, tarea.posicion]),
      );
      avisarDeshacer(t("avisos.ordenManual"), () =>
        deshacer.mutate({
          id: lista.id,
          cuerpo: { accion: "orden_manual", version: lista.actualizada_en, posiciones },
        }),
      );
    },

    onSettled: (_respuesta, _error, { lista }) =>
      Promise.all([
        clienteQuery.invalidateQueries({ queryKey: claveTareas(lista.id) }),
        clienteQuery.invalidateQueries({ queryKey: claveListas }),
      ]),
  });
  return mutacion;
}

/**
 * Coloca una lista (una columna) en otro sitio.
 * Uso: reordenar.mutate({ lista, orden, despuesDe })
 *
 * - `orden`: los ids de todas las listas en el nuevo orden, como quedan en
 *   pantalla. Sirve para el cambio optimista.
 * - `despuesDe`: la lista que queda justo a su izquierda (null = la primera).
 *
 * Es un CAMBIO OPTIMISTA, sin Deshacer (el spec no lo pide para reordenar):
 * si el servidor falla, la columna vuelve a su sitio y sale Reintentar.
 */
export function useReordenarLista() {
  const clienteQuery = useQueryClient();
  const { avisarError } = useAvisos();
  type Variables = { lista: Lista; orden: string[]; despuesDe: string | null };

  const mutacion = useMutation({
    mutationFn: ({ lista, despuesDe }: Variables) =>
      peticion<Lista>("POST", `/lists/${lista.id}/reorder`, { despues_de: despuesDe }),
    // Nuevas posiciones y, como en la caché van de izquierda a derecha,
    // se colocan en ese orden.
    onMutate: ({ orden }: Variables) =>
      cambiarListasEnPantalla(clienteQuery, (listas) =>
        aplicarOrden(listas, orden).sort((a, b) => a.posicion - b.posicion),
      ),
    onError: (_error, variables, contexto) => {
      if (contexto?.antes) {
        clienteQuery.setQueryData(claveListas, contexto.antes);
      }
      avisarError(() => mutacion.mutate(variables));
    },
    onSettled: () => clienteQuery.invalidateQueries({ queryKey: claveListas }),
  });
  return mutacion;
}
