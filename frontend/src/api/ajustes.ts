// Ajustes (fase 12): tema, idioma y zona horaria (/api/settings).
//
// Se guardan en el servidor, así que son iguales en todos los dispositivos.
// Cambiarlos es un CAMBIO OPTIMISTA, como en las listas: la pantalla cambia
// al instante y, si el servidor falla, vuelve a como estaba y sale el aviso
// con "Reintentar".
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAvisos } from "../componentes/Aviso";
import { claveAjustes } from "./claves";
import { peticion } from "./cliente";

export const TEMAS = ["claro", "oscuro", "automatico"] as const;
/** "automatico" = el del sistema (claro u oscuro), y cambia si cambia el sistema. */
export type Tema = (typeof TEMAS)[number];

export type Idioma = "es" | "en";

export type Ajustes = {
  tema: Tema;
  /** null = todavía sin elegir (decisión 33). */
  idioma: Idioma | null;
  /** "Europe/Madrid"... null = todavía sin elegir. */
  zona_horaria: string | null;
  actualizada_en: string;
};

/** Lo que se puede cambiar. Solo se envía lo que cambia. */
export type CambiosAjustes = Partial<Pick<Ajustes, "tema" | "idioma" | "zona_horaria">>;

/**
 * Los ajustes. Necesitan sesión: con `activo` en false (antes de entrar) no
 * se piden.
 */
export function useAjustes(activo = true) {
  return useQuery({
    queryKey: claveAjustes,
    queryFn: () => peticion<Ajustes>("GET", "/settings"),
    enabled: activo,
  });
}

/** Cambia uno o varios ajustes. Uso: cambiar.mutate({ tema: "oscuro" }) */
export function useCambiarAjustes() {
  const clienteQuery = useQueryClient();
  const { avisarError } = useAvisos();

  const mutacion = useMutation({
    mutationFn: (cambios: CambiosAjustes) => peticion<Ajustes>("PATCH", "/settings", cambios),
    onMutate: async (cambios: CambiosAjustes) => {
      await clienteQuery.cancelQueries({ queryKey: claveAjustes });
      const antes = clienteQuery.getQueryData<Ajustes>(claveAjustes);
      if (antes) {
        clienteQuery.setQueryData<Ajustes>(claveAjustes, { ...antes, ...cambios });
      }
      return { antes };
    },
    onError: (_error, cambios, contexto) => {
      if (contexto?.antes) {
        clienteQuery.setQueryData(claveAjustes, contexto.antes);
      }
      avisarError(() => mutacion.mutate(cambios));
    },
    onSettled: () => clienteQuery.invalidateQueries({ queryKey: claveAjustes }),
  });
  return mutacion;
}
