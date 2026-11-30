// Sesión: entrar, saber si hay sesión y cerrarla (/api/session).
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";

import { useAvisos } from "../componentes/Aviso";
import { claveSesion } from "./claves";
import { ErrorApi, peticion } from "./cliente";
import { borrarCopia } from "./persistencia";

export type Sesion = { usuario: string };

export type DatosInicioSesion = { usuario: string; contrasena: string };

// La clave está en claves.ts (14D); se sigue pudiendo importar desde aquí.
export { claveSesion };

/**
 * ¿Hay sesión iniciada? Devuelve la sesión, o null si no la hay.
 * Un 401 aquí no es un error: solo significa "todavía no has entrado".
 */
export function useSesion() {
  return useQuery({
    queryKey: claveSesion,
    queryFn: async (): Promise<Sesion | null> => {
      try {
        return await peticion<Sesion>("GET", "/session");
      } catch (error) {
        if (error instanceof ErrorApi && error.estado === 401) {
          return null;
        }
        throw error; // otro problema (servidor caído...): eso sí es un error
      }
    },
    // No hace falta volver a preguntarlo solo: si la sesión caduca, cualquier
    // otra petición recibirá un 401 y nos enteraremos (ver cliente.ts).
    staleTime: Infinity,
  });
}

/**
 * Olvida la sesión en el navegador: la app vuelve al inicio de sesión
 * y se borran de la caché los datos (listas, tareas) que había, también la
 * copia guardada en el aparato (fase 14D).
 */
export function olvidarSesion(clienteQuery: QueryClient) {
  clienteQuery.setQueryData<Sesion | null>(claveSesion, null);
  clienteQuery.removeQueries({
    predicate: (consulta) => consulta.queryKey[0] !== claveSesion[0],
  });
  // Fase 14D: y la copia del aparato. Sin sesión, ahí no queda ninguna tarea.
  void borrarCopia();
}

export function useIniciarSesion() {
  const clienteQuery = useQueryClient();

  return useMutation({
    mutationFn: (datos: DatosInicioSesion) => peticion<void>("POST", "/session", datos),
    // Al entrar, vuelve a preguntar "¿hay sesión?". Devolver la promesa hace
    // que el botón siga en "Entrando…" hasta tener la respuesta.
    onSuccess: () => clienteQuery.invalidateQueries({ queryKey: claveSesion }),
  });
}

export function useCerrarSesion() {
  const clienteQuery = useQueryClient();
  const { avisarError } = useAvisos();

  const mutacion = useMutation({
    mutationFn: () => peticion<void>("DELETE", "/session"),
    onSuccess: () => olvidarSesion(clienteQuery),
    onError: () => avisarError(() => mutacion.mutate()),
  });
  return mutacion;
}
