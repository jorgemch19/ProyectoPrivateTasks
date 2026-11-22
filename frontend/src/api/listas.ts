// Listas: llamadas al backend y "hooks" de TanStack Query para usarlas en React.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAvisos } from "../componentes/Aviso";
import { peticion } from "./cliente";

export type Lista = {
  id: string;
  nombre: string;
  posicion: number;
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
