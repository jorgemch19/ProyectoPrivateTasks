// Tareas: llamadas al backend y "hooks" de TanStack Query para usarlas en React.
//
// Cambiar, eliminar y mover son CAMBIOS OPTIMISTAS: la pantalla cambia al
// instante, sin esperar al servidor. Si el servidor falla, se vuelve a como
// estaba y sale el aviso con "Reintentar" (spec, apartado 5).
//
// Completar, eliminar y mover muestran además el aviso con "Deshacer" durante
// 5 segundos (fase 6).
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { useAvisos } from "../componentes/Aviso";
import { ordenarTareas } from "../utilidades/ordenarTareas";
import { claveListas, claveTareas, claveVistas } from "./claves";
import { ErrorApi, peticion } from "./cliente";
import type { Lista } from "./listas";
import {
  cambiarEnVistas,
  esFavoritas,
  restaurarVistas,
  type CambioVistas,
  type VistasAntes,
} from "./vistas";

export { claveTareas };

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
  /**
   * La "versión": cambia cada vez que el servidor guarda algo en la tarea.
   * Deshacer la envía para que el servidor compruebe que nadie la ha cambiado.
   */
  actualizada_en: string;
};

/** Lo que se puede cambiar de una tarea. Solo se envía lo que cambia. */
export type CambiosTarea = Partial<
  Pick<Tarea, "titulo" | "descripcion" | "fecha" | "hora" | "completada" | "favorita">
>;

/**
 * Cómo queda una tarea tras aplicarle unos cambios. Repite en pequeño las
 * reglas del backend, para pintar el resultado sin esperar al servidor
 * (después, la respuesta del servidor manda).
 *
 * `<T extends Tarea>`: vale para una Tarea y para cualquier cosa que sea una
 * Tarea con algo más (como las de Favoritas, con `padre_titulo`), y devuelve
 * lo mismo que recibe.
 */
export function aplicarCambios<T extends Tarea>(tarea: T, cambios: CambiosTarea): T {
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
  return ordenarTareas(aplicarReglas(tareas, id, cambios));
}

/**
 * Las reglas de cambiarEnLista, sin ordenar. Las vistas (fase 9) las usan
 * tal cual: allí el orden no es el de una lista, sino el de cada vista.
 */
export function aplicarReglas<T extends Tarea>(
  tareas: readonly T[],
  id: string,
  cambios: CambiosTarea,
): T[] {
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
  return resultado;
}

/** La lista sin la tarea `id` ni sus subtareas (al eliminarla o moverla). */
export function quitarConSubtareas<T extends Tarea>(tareas: readonly T[], id: string): T[] {
  return tareas.filter((tarea) => tarea.id !== id && tarea.tarea_padre_id !== id);
}

/**
 * Cómo cambian las vistas (Favoritas, búsquedas) al cambiar una tarea.
 * Como en una columna, con las reglas de subtareas. Además, en Favoritas,
 * una tarea a la que le quitas la estrella desaparece al instante.
 * (Una tarea a la que le PONES la estrella no aparece hasta que responde el
 * servidor: no sabemos en qué sitio de Favoritas va hasta tenerla entera.)
 */
export function cambiarEnVista(id: string, cambios: CambiosTarea): CambioVistas {
  return (tareas, clave) =>
    esFavoritas(clave) && cambios.favorita === false
      ? tareas.filter((tarea) => tarea.id !== id)
      : aplicarReglas(tareas, id, cambios);
}

/**
 * Cómo cambian las vistas al mover una tarea a otra lista. Sigue en ellas,
 * pero con otra lista; una subtarea movida pasa a ser una tarea normal.
 */
function moverEnVista(id: string, destino: string): CambioVistas {
  return (tareas) =>
    tareas.map((tarea) => {
      if (tarea.id === id) {
        return { ...tarea, lista_id: destino, tarea_padre_id: null, padre_titulo: null };
      }
      return tarea.tarea_padre_id === id ? { ...tarea, lista_id: destino } : tarea;
    });
}

/**
 * La consulta de las tareas de una lista: su clave en la caché y cómo se
 * piden. La usan useTareas y useTareasDeListas.
 */
export function consultaTareas(listaId: string) {
  return {
    queryKey: claveTareas(listaId),
    queryFn: () => peticion<Tarea[]>("GET", `/lists/${listaId}/tasks`),
  };
}

/**
 * Las tareas de una lista. Con `activa: false` no se piden al servidor
 * (el panel izquierdo no las pide para las listas ocultas), pero si ya
 * estaban en la caché, se devuelven.
 */
export function useTareas(listaId: string, activa = true) {
  return useQuery({ ...consultaTareas(listaId), enabled: activa });
}

/**
 * Las tareas de varias listas, todas juntas (las de la primera lista, luego
 * las de la segunda…). Las usan la cabecera de Tareas («2 tareas para hoy»)
 * y el calendario (fase 10).
 *
 * useQueries pide las de todas a la vez, con las mismas claves que cada
 * columna: comparten la caché, así que no hay peticiones de más, y cualquier
 * cambio en una tarea (completarla, moverla…) se ve aquí al momento. Las
 * listas que aún no han llegado no aportan nada.
 */
export function useTareasDeListas(listas: readonly Lista[]): Tarea[] {
  return useQueries({
    queries: listas.map((lista) => consultaTareas(lista.id)),
    combine: (consultas) => consultas.flatMap((consulta) => consulta.data ?? []),
  });
}

/**
 * Lo que hace falta para crear una tarea, o una subtarea si lleva tareaPadreId.
 * Con `fecha` ("2026-11-13"), la tarea nace con esa fecha, sin hora (fase 11C:
 * crear desde un día del calendario).
 */
export type NuevaTarea = { titulo: string; tareaPadreId?: string; fecha?: string };

/**
 * Crea una tarea. Uso: crear.mutate({ titulo })
 * o, para una subtarea: crear.mutate({ titulo, tareaPadreId })
 * o, con fecha: crear.mutate({ titulo, fecha: "2026-11-13" })
 */
export function useCrearTarea(listaId: string) {
  const clienteQuery = useQueryClient();
  const { avisarError } = useAvisos();

  const mutacion = useMutation({
    mutationFn: ({ titulo, tareaPadreId, fecha }: NuevaTarea) =>
      peticion<Tarea>("POST", "/tasks", {
        lista_id: listaId,
        titulo,
        // Solo se envía si es una subtarea.
        ...(tareaPadreId ? { tarea_padre_id: tareaPadreId } : {}),
        // Solo se envía si se crea desde un día.
        ...(fecha ? { fecha } : {}),
      }),
    onError: (_error, nueva) => avisarError(() => mutacion.mutate(nueva)),
    // También las vistas: una tarea nueva puede salir en una búsqueda (9C).
    onSettled: () => recargar(clienteQuery, [listaId]),
  });
  return mutacion;
}

type ClienteQuery = ReturnType<typeof useQueryClient>;

/** Cómo estaban las tareas de la lista y las vistas antes de un cambio. */
type Antes = { antes: Tarea[] | undefined; antesVistas: VistasAntes };

/**
 * Prepara un cambio optimista sobre las tareas de una lista:
 * 1. Para cualquier recarga en curso (para que no pise el cambio).
 * 2. Guarda cómo estaban las tareas ("antes").
 * 3. Pinta ya el cambio en pantalla.
 * Y lo mismo en las vistas (Favoritas, búsquedas; fase 9), con `cambioVistas`:
 * la tarea puede estar a la vez en su columna y en una vista.
 * Devuelve "antes" para poder volver atrás si el servidor falla.
 */
async function cambiarEnPantalla(
  clienteQuery: ClienteQuery,
  listaId: string,
  cambio: (tareas: Tarea[]) => Tarea[],
  cambioVistas: CambioVistas,
): Promise<Antes> {
  const clave = claveTareas(listaId);
  await clienteQuery.cancelQueries({ queryKey: clave });
  const antes = clienteQuery.getQueryData<Tarea[]>(clave);
  if (antes) {
    clienteQuery.setQueryData<Tarea[]>(clave, cambio(antes));
  }
  const antesVistas = await cambiarEnVistas(clienteQuery, cambioVistas);
  return { antes, antesVistas };
}

/** Si el servidor falla: la lista y las vistas, como estaban. */
function volverAtras(clienteQuery: ClienteQuery, listaId: string, contexto?: Antes) {
  if (contexto?.antes) {
    clienteQuery.setQueryData(claveTareas(listaId), contexto.antes);
  }
  if (contexto) {
    restaurarVistas(clienteQuery, contexto.antesVistas);
  }
}

/**
 * Al terminar (bien o mal): vuelve a pedir las tareas de esas listas y las
 * vistas, y manda lo que diga el servidor. Solo se piden de verdad las que
 * se están viendo; las demás se marcan como viejas y se piden al volver a
 * ellas.
 */
function recargar(clienteQuery: ClienteQuery, listas: string[]) {
  return Promise.all([
    ...listas.map((id) => clienteQuery.invalidateQueries({ queryKey: claveTareas(id) })),
    clienteQuery.invalidateQueries({ queryKey: claveVistas }),
  ]);
}

/**
 * Cambia una tarea: completar, favorita, título, descripción, fecha u hora.
 * Uso: cambiar.mutate({ id, cambios: { favorita: true } })
 */
export function useCambiarTarea(listaId: string) {
  const { t } = useTranslation();
  const clienteQuery = useQueryClient();
  const { avisarError, avisarDeshacer } = useAvisos();
  const deshacer = useDeshacerTarea();
  type Variables = { id: string; cambios: CambiosTarea };

  const mutacion = useMutation({
    mutationFn: ({ id, cambios }: Variables) =>
      peticion<Tarea>("PATCH", `/tasks/${id}`, cambios),
    onMutate: ({ id, cambios }: Variables) =>
      // Con las reglas de subtareas: completar la tarea padre marca también
      // sus subtareas al instante, igual que hará el servidor.
      cambiarEnPantalla(
        clienteQuery,
        listaId,
        (tareas) => cambiarEnLista(tareas, id, cambios),
        cambiarEnVista(id, cambios),
      ),
    onError: (_error, variables, contexto) => {
      // Vuelve atrás: la tarea aparece como estaba.
      volverAtras(clienteQuery, listaId, contexto);
      avisarError(() => mutacion.mutate(variables));
    },
    onSuccess: (tarea, { cambios }) => {
      // Solo al completar (desmarcar no lleva aviso). La versión que manda el
      // servidor es la que hay que enviar al deshacer.
      if (cambios.completada === true) {
        avisarDeshacer(t("avisos.completada"), () =>
          deshacer.mutate({
            id: tarea.id,
            cuerpo: { accion: "completar", version: tarea.actualizada_en },
            listas: [listaId],
          }),
        );
      }
    },
    // También las vistas: si le has puesto la estrella, ahora sale en
    // Favoritas (y sube el contador del panel).
    onSettled: () => recargar(clienteQuery, [listaId]),
  });
  return mutacion;
}

export function useEliminarTarea(listaId: string) {
  const { t } = useTranslation();
  const clienteQuery = useQueryClient();
  const { avisarError, avisarDeshacer } = useAvisos();
  const deshacer = useDeshacerTarea();

  const mutacion = useMutation({
    // El servidor responde con la tarea borrada: trae la versión para deshacer.
    mutationFn: (id: string) => peticion<Tarea>("DELETE", `/tasks/${id}`),
    onMutate: (id: string) =>
      // Spec: borrar una tarea con subtareas borra también sus subtareas.
      cambiarEnPantalla(
        clienteQuery,
        listaId,
        (tareas) => quitarConSubtareas(tareas, id),
        (tareas) => quitarConSubtareas(tareas, id),
      ),
    onError: (_error, id, contexto) => {
      volverAtras(clienteQuery, listaId, contexto);
      avisarError(() => mutacion.mutate(id));
    },
    onSuccess: (borrada) =>
      avisarDeshacer(t("avisos.eliminada"), () =>
        deshacer.mutate({
          id: borrada.id,
          cuerpo: { accion: "eliminar", version: borrada.actualizada_en },
          listas: [listaId],
        }),
      ),
    onSettled: () => recargar(clienteQuery, [listaId]),
  });
  return mutacion;
}

/**
 * Mueve una tarea (con sus subtareas) a otra lista.
 * Uso: mover.mutate({ tarea, destino })
 *
 * Se pasa la tarea entera, y no solo su id, porque Deshacer necesita saber
 * dónde estaba: su lista, su tarea padre y su posición.
 */
export function useMoverTarea(listaId: string) {
  const { t } = useTranslation();
  const clienteQuery = useQueryClient();
  const { avisarError, avisarDeshacer } = useAvisos();
  const deshacer = useDeshacerTarea();
  type Variables = { tarea: Tarea; destino: Lista };

  const mutacion = useMutation({
    mutationFn: ({ tarea, destino }: Variables) =>
      peticion<Tarea>("POST", `/tasks/${tarea.id}/move`, { lista_id: destino.id }),
    onMutate: ({ tarea, destino }: Variables) =>
      // Desaparece al instante de esta columna. En la de destino aparece
      // cuando esa columna vuelve a pedir sus tareas (onSettled). En las
      // vistas se queda, ya con su lista nueva.
      cambiarEnPantalla(
        clienteQuery,
        listaId,
        (tareas) => quitarConSubtareas(tareas, tarea.id),
        moverEnVista(tarea.id, destino.id),
      ),
    onError: (_error, variables, contexto) => {
      volverAtras(clienteQuery, listaId, contexto);
      avisarError(() => mutacion.mutate(variables));
    },
    onSuccess: (movida, { tarea, destino }) =>
      avisarDeshacer(t("avisos.movida", { lista: destino.nombre }), () =>
        deshacer.mutate({
          id: movida.id,
          cuerpo: {
            accion: "mover",
            version: movida.actualizada_en,
            // De dónde venía: así sabe el servidor a dónde devolverla.
            lista_id: tarea.lista_id,
            tarea_padre_id: tarea.tarea_padre_id,
            posicion: tarea.posicion,
          },
          listas: [tarea.lista_id, destino.id],
        }),
      ),
    // También las listas: si el destino es una lista oculta, su contador del
    // panel viene del servidor (ver ContadorLista en PanelIzquierdo.tsx).
    onSettled: (_respuesta, _error, { destino }) =>
      Promise.all([
        recargar(clienteQuery, [listaId, destino.id]),
        clienteQuery.invalidateQueries({ queryKey: claveListas }),
      ]),
  });
  return mutacion;
}

/** Lo que se envía al deshacer (ver POST /api/tasks/{id}/undo en el backend). */
export type CuerpoDeshacer =
  | { accion: "completar" | "eliminar"; version: string }
  | ({ accion: "mover"; version: string } & Pick<
      Tarea,
      "lista_id" | "tarea_padre_id" | "posicion"
    >);

/**
 * Deshace completar, eliminar o mover.
 * Uso: deshacer.mutate({ id, cuerpo, listas })   (listas = las columnas afectadas)
 *
 * NO es un cambio optimista: el servidor puede negarse (409) si la tarea ha
 * cambiado desde entonces, y entonces no hay que tocar nada. Por eso se espera
 * su respuesta y después se vuelven a pedir las listas afectadas.
 */
export function useDeshacerTarea() {
  const { t } = useTranslation();
  const clienteQuery = useQueryClient();
  const { avisarError, avisarInfo } = useAvisos();
  type Variables = { id: string; cuerpo: CuerpoDeshacer; listas: string[] };

  const mutacion = useMutation({
    mutationFn: ({ id, cuerpo }: Variables) =>
      peticion<Tarea>("POST", `/tasks/${id}/undo`, cuerpo),
    onError: (error, variables) => {
      // 409: ha cambiado desde entonces. 404: ya no existe. En los dos casos
      // no se ha deshecho nada, y reintentar daría lo mismo (spec, apartado 5).
      if (error instanceof ErrorApi && (error.estado === 409 || error.estado === 404)) {
        avisarInfo(t("avisos.noDeshecha"));
      } else {
        avisarError(() => mutacion.mutate(variables));
      }
    },
    // Y las listas: deshacer "mover" cambia el contador de una lista que
    // puede estar oculta (como en useMoverTarea).
    onSettled: (_respuesta, _error, { listas }) =>
      Promise.all([
        recargar(clienteQuery, listas),
        clienteQuery.invalidateQueries({ queryKey: claveListas }),
      ]),
  });
  return mutacion;
}
