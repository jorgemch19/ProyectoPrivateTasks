// Listas: llamadas al backend y "hooks" de TanStack Query para usarlas en React.
//
// Cambiar (nombre, modo de orden, icono, color o visible) y borrar son
// CAMBIOS OPTIMISTAS, como
// en las tareas: la pantalla cambia al instante y, si el servidor falla, vuelve
// a como estaba y sale el aviso con "Reintentar". Borrar una lista saca además
// el aviso con "Deshacer" (fase 6).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { useAvisos } from "../componentes/Aviso";
import { contarPendientes } from "../utilidades/subtareas";
import { claveListas, claveTareas, claveVistas } from "./claves";
import { ErrorApi, peticion } from "./cliente";
import type { Tarea } from "./tareas";

export { claveListas };

/** Cómo se ordenan las tareas de una lista (fase 7). */
export type ModoOrden = "manual" | "fecha";

export type Lista = {
  id: string;
  nombre: string;
  posicion: number;
  modo_orden: ModoOrden;
  /** Nombre de un icono de Lucide, por ejemplo "graduation-cap" (fase 8). */
  icono: string;
  /** Nombre de un color de la paleta, por ejemplo "azul" (utilidades/paleta.ts). */
  color: string;
  /** false = oculta: no se ve como columna, pero sigue en el panel izquierdo. */
  visible: boolean;
  /**
   * Tareas principales pendientes, según el servidor. El panel lo usa para
   * las listas ocultas; para las visibles cuenta las tareas que ya tiene
   * (ver ContadorLista en PanelIzquierdo.tsx).
   */
  pendientes: number;
  /** La "versión": hace falta para deshacer el borrado (ver api/tareas.ts). */
  actualizada_en: string;
};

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
 * (También lo usa api/orden.ts: arrastrar puede pasar una lista a manual.)
 */
export async function cambiarListasEnPantalla(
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

/** Lo que se puede cambiar de una lista. Solo se envía lo que cambia. */
export type CambiosLista = Partial<
  Pick<Lista, "nombre" | "modo_orden" | "icono" | "color" | "visible">
>;

/**
 * Cómo queda una lista tras unos cambios, para el cambio optimista.
 *
 * Al ocultarla, su contador pasa a ser el del servidor (`pendientes`), que
 * puede estar atrasado: si has completado tareas desde la última vez que se
 * pidieron las listas, el panel enseñaría un número viejo hasta que llegue
 * la respuesta. Por eso, si ya tenemos sus tareas, se cuenta con ellas.
 */
export function listaConCambios(
  lista: Lista,
  cambios: CambiosLista,
  tareas: readonly Tarea[] | undefined,
): Lista {
  const nueva = { ...lista, ...cambios };
  if (cambios.visible === false && tareas) {
    nueva.pendientes = contarPendientes(tareas);
  }
  return nueva;
}

/**
 * Cambia el nombre, el modo de orden, el icono, el color o si se ve.
 * Uso: cambiar.mutate({ id, cambios: { nombre } })
 *      cambiar.mutate({ id, cambios: { modo_orden: "fecha" } })
 *      cambiar.mutate({ id, cambios: { icono: "house", color: "verde" } })
 *      cambiar.mutate({ id, cambios: { visible: false } })
 */
export function useCambiarLista() {
  const clienteQuery = useQueryClient();
  const { avisarError } = useAvisos();
  type Variables = { id: string; cambios: CambiosLista };

  const mutacion = useMutation({
    mutationFn: ({ id, cambios }: Variables) =>
      peticion<Lista>("PATCH", `/lists/${id}`, cambios),
    // Al cambiar el modo, la columna se reordena al instante: las tareas que
    // ya tiene se ordenan en el navegador (utilidades/ordenarTareas.ts).
    onMutate: ({ id, cambios }: Variables) =>
      cambiarListasEnPantalla(clienteQuery, (listas) =>
        listas.map((lista) =>
          lista.id === id
            ? listaConCambios(lista, cambios, clienteQuery.getQueryData(claveTareas(id)))
            : lista,
        ),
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
  const deshacer = useDeshacerLista();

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
        deshacer.mutate({
          id: borrada.id,
          cuerpo: { accion: "eliminar", version: borrada.actualizada_en },
        }),
      ),
    // También las vistas: las favoritas de una lista borrada ya no salen.
    // (Mientras tanto, VistaTareas no pinta las tareas de una lista que no
    // está en la caché de las listas, así que desaparecen al instante.)
    onSettled: () =>
      Promise.all([
        clienteQuery.invalidateQueries({ queryKey: claveListas }),
        clienteQuery.invalidateQueries({ queryKey: claveVistas }),
      ]),
  });
  return mutacion;
}

/**
 * Lo que se envía al deshacer algo de una lista (POST /api/lists/{id}/undo).
 * - "eliminar": recupera la lista borrada y sus tareas (fase 6).
 * - "orden_manual": la lista vuelve a "por fecha" y sus tareas, a las
 *   posiciones de antes de arrastrar (fase 7). `posiciones`: {id: posición}.
 */
export type CuerpoDeshacerLista =
  | { accion: "eliminar"; version: string }
  | { accion: "orden_manual"; version: string; posiciones: Record<string, number> };

/**
 * Deshace borrar una lista o el paso a orden manual.
 * Uso: deshacer.mutate({ id, cuerpo })
 *
 * Como al deshacer una tarea, no es optimista: espera a que el servidor diga
 * que sí, porque puede negarse (409) si la lista ha cambiado desde entonces.
 */
export function useDeshacerLista() {
  const { t } = useTranslation();
  const clienteQuery = useQueryClient();
  const { avisarError, avisarInfo } = useAvisos();
  type Variables = { id: string; cuerpo: CuerpoDeshacerLista };

  const mutacion = useMutation({
    mutationFn: ({ id, cuerpo }: Variables) =>
      peticion<Lista>("POST", `/lists/${id}/undo`, cuerpo),
    onError: (error, variables) => {
      if (error instanceof ErrorApi && (error.estado === 409 || error.estado === 404)) {
        avisarInfo(t("avisos.noDeshecha"));
      } else {
        avisarError(() => mutacion.mutate(variables));
      }
    },
    // Vuelve a pedir las listas y las tareas de esa lista (las que hubiera en
    // la caché pueden estar viejas).
    onSettled: (_respuesta, _error, { id }) =>
      Promise.all([
        clienteQuery.invalidateQueries({ queryKey: claveListas }),
        clienteQuery.invalidateQueries({ queryKey: claveTareas(id) }),
        clienteQuery.invalidateQueries({ queryKey: claveVistas }),
      ]),
  });
  return mutacion;
}
