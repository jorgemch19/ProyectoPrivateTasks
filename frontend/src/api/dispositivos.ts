// Dispositivos conectados (fase 12E): /api/sessions.
//
// Cerrar la sesión de un dispositivo (o de todos los demás) es un CAMBIO
// OPTIMISTA, como siempre: sale de la lista al momento y, si el servidor
// falla, vuelve y sale el aviso con "Reintentar". No hay Deshacer: una sesión
// cerrada no se puede recuperar (habría que volver a entrar en ese
// dispositivo), y el spec no lo pide.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAvisos } from "../componentes/Aviso";
import { claveDispositivos } from "./claves";
import { peticion } from "./cliente";

export type Dispositivo = {
  id: string;
  /** El User-Agent: utilidades/dispositivo.ts lo convierte en "Chrome en Windows". */
  dispositivo: string;
  creada_en: string;
  ultimo_uso: string;
  /** ¿Es este dispositivo? */
  actual: boolean;
};

export function useDispositivos() {
  return useQuery({
    queryKey: claveDispositivos,
    queryFn: () => peticion<Dispositivo[]>("GET", "/sessions"),
  });
}

/**
 * Una mutación que cierra sesiones y las quita de la lista al momento.
 * `quedan` dice qué dispositivos siguen en la lista después.
 */
function useCerrar<V>(
  enviar: (variables: V) => Promise<void>,
  quedan: (dispositivos: Dispositivo[], variables: V) => Dispositivo[],
) {
  const clienteQuery = useQueryClient();
  const { avisarError } = useAvisos();

  const mutacion = useMutation({
    mutationFn: enviar,
    onMutate: async (variables: V) => {
      await clienteQuery.cancelQueries({ queryKey: claveDispositivos });
      const antes = clienteQuery.getQueryData<Dispositivo[]>(claveDispositivos);
      if (antes) {
        clienteQuery.setQueryData(claveDispositivos, quedan(antes, variables));
      }
      return { antes };
    },
    onError: (_error, variables, contexto) => {
      if (contexto?.antes) {
        clienteQuery.setQueryData(claveDispositivos, contexto.antes);
      }
      avisarError(() => mutacion.mutate(variables));
    },
    onSettled: () => clienteQuery.invalidateQueries({ queryKey: claveDispositivos }),
  });
  return mutacion;
}

/** Cierra la sesión de un dispositivo. Uso: cerrar.mutate(dispositivo.id) */
export function useCerrarDispositivo() {
  return useCerrar(
    (id: string) => peticion<void>("DELETE", `/sessions/${id}`),
    (dispositivos, id) => dispositivos.filter((dispositivo) => dispositivo.id !== id),
  );
}

/** Cierra la sesión de todos los dispositivos menos este (decisión 32). */
export function useCerrarOtrosDispositivos() {
  // <void>: no necesita nada para saber qué cerrar. Así se usa con mutate().
  return useCerrar<void>(
    () => peticion<void>("DELETE", "/sessions/others"),
    (dispositivos) => dispositivos.filter((dispositivo) => dispositivo.actual),
  );
}
