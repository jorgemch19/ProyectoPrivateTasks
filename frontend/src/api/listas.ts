// Listas: llamadas al backend y "hooks" de TanStack Query para usarlas en React.
//
// Cambiar el nombre y borrar son CAMBIOS OPTIMISTAS, como en las tareas: la
// pantalla cambia al instante y, si el servidor falla, vuelve a como estaba y
// sale el aviso con "Reintentar". Borrar una lista saca además el aviso con
// "Deshacer" (fase 6).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { useAvisos } from "../componentes/Aviso";
import { ErrorApi, peticion } from "./cliente";
import { claveTareas } from "./tareas";

export type Lista = {
  id: string;
  nombre: string;
  posicion: number;
  /** La "versión": hace falta para deshacer el borrado (ver api/tareas.ts). */
  actualizada_en: string;
};

// La "clave" con la que TanStack Query guarda las listas en su caché.
export const claveListas = ["listas"] as const;

export function useListas() {
  return useQuery({
    queryKey: claveListas,
    queryFn: () => peticion<Lista[]>("GET", "/lists"),
  });
}

export function useCrearLista() {
  const clienteQuery = useQueryClient();
  const { avisarError } = useAvisos();

  const mutacion = useMutation({
    mutationFn: (nombre: string) => peticion<Lista>("POST", "/lists", { nombre }),
    onError: (_error, nombre) => avisarError(() => mutacion.mutate(nombre)),
    // Al terminar (bien o mal), vuelve a pedir las listas al backend.
    onSettled: () => clienteQuery.invalidateQueries({ queryKey: claveListas }),
  });
  return mutacion;
}

/**
 * Cambio optimista sobre las listas: para las recargas en curso, guarda cómo
 * estaban ("antes") y pinta ya el cambio. Igual que cambiarEnPantalla en
 * api/tareas.ts, pero para la caché de las listas.
 */
async function cambiarListasEnPantalla(
  clienteQuery: ReturnType<typeof useQueryClient>,
  cambio: (listas: Lista[]) => Lista[],
) {
  await clienteQuery.cancelQueries({ queryKey: claveListas });
  const antes = clienteQuery.getQueryData<Lista[]>(claveListas);
  if (antes) {
    clienteQuery.setQueryData<Lista[]>(claveListas, cambio(antes));
  }
  return { antes };
}

/** Cambia el nombre de una lista. Uso: cambiar.mutate({ id, nombre }) */
export function useCambiarLista() {
  const clienteQuery = useQueryClient();
  const { avisarError } = useAvisos();
  type Variables = { id: string; nombre: string };

  const mutacion = useMutation({
    mutationFn: ({ id, nombre }: Variables) =>
      peticion<Lista>("PATCH", `/lists/${id}`, { nombre }),
    onMutate: ({ id, nombre }: Variables) =>
      cambiarListasEnPantalla(clienteQuery, (listas) =>
        listas.map((lista) => (lista.id === id ? { ...lista, nombre } : lista)),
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

/**
 * Borra una lista con sus tareas (ya confirmado) y saca el aviso con Deshacer.
 * Uso: borrar.mutate(lista)
 *
 * Se usa desde PantallaTareas y no desde la columna: la columna desaparece
 * al borrar su lista, y quien hace el borrado debe seguir ahí para deshacerlo.
 */
export function useBorrarLista() {
  const { t } = useTranslation();
  const clienteQuery = useQueryClient();
  const { avisarError, avisarDeshacer } = useAvisos();
  const deshacer = useDeshacerBorrarLista();

  const mutacion = useMutation({
    // El servidor responde con la lista borrada: trae la versión para deshacer.
    mutationFn: (lista: Lista) => peticion<Lista>("DELETE", `/lists/${lista.id}`),
    onMutate: (lista: Lista) =>
      cambiarListasEnPantalla(clienteQuery, (listas) =>
        listas.filter((otra) => otra.id !== lista.id),
      ),
    onError: (_error, lista, contexto) => {
      if (contexto?.antes) {
        clienteQuery.setQueryData(claveListas, contexto.antes);
      }
      avisarError(() => mutacion.mutate(lista));
    },
    onSuccess: (borrada) =>
      avisarDeshacer(t("avisos.listaEliminada", { nombre: borrada.nombre }), () =>
        deshacer.mutate(borrada),
      ),
    onSettled: () => clienteQuery.invalidateQueries({ queryKey: claveListas }),
  });
  return mutacion;
}

/**
 * Recupera una lista borrada y sus tareas. Uso: deshacer.mutate(listaBorrada)
 *
 * Como al deshacer una tarea, no es optimista: espera a que el servidor diga
 * que sí, porque puede negarse (409) si la lista ha cambiado desde entonces.
 */
export function useDeshacerBorrarLista() {
  const { t } = useTranslation();
  const clienteQuery = useQueryClient();
  const { avisarError, avisarInfo } = useAvisos();

  const mutacion = useMutation({
    mutationFn: (borrada: Lista) =>
      peticion<Lista>("POST", `/lists/${borrada.id}/undo`, {
        accion: "eliminar",
        version: borrada.actualizada_en,
      }),
    onError: (error, borrada) => {
      if (error instanceof ErrorApi && (error.estado === 409 || error.estado === 404)) {
        avisarInfo(t("avisos.noDeshecha"));
      } else {
        avisarError(() => mutacion.mutate(borrada));
      }
    },
    // Vuelve a pedir las listas y las tareas de la recuperada (las que hubiera
    // en la caché de antes de borrarla pueden estar viejas).
    onSettled: (_respuesta, _error, borrada) =>
      Promise.all([
        clienteQuery.invalidateQueries({ queryKey: claveListas }),
        clienteQuery.invalidateQueries({ queryKey: claveTareas(borrada.id) }),
      ]),
  });
  return mutacion;
}
