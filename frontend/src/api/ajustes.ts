// Ajustes (fase 12): tema, idioma y zona horaria (/api/settings).
//
// Se guardan en el servidor, así que son iguales en todos los dispositivos.
// Cambiarlos es un CAMBIO OPTIMISTA, como en las listas: la pantalla cambia
// al instante y, si el servidor falla, vuelve a como estaba y sale el aviso
// con "Reintentar".
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import { useAvisos } from "../componentes/Aviso";
import { idiomaRecordado, type Idioma } from "../utilidades/idioma";
import { zonaDelNavegador } from "../utilidades/zona";
import { claveAjustes } from "./claves";
import { peticion } from "./cliente";

export type { Idioma };

export const TEMAS = ["claro", "oscuro", "automatico"] as const;
/** "automatico" = el del sistema (claro u oscuro), y cambia si cambia el sistema. */
export type Tema = (typeof TEMAS)[number];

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

/**
 * Lo que falta por elegir, con lo de este navegador (decisión 33): el
 * idioma que se está usando y la zona de este dispositivo. Cada uno es un
 * cambio aparte: si el servidor rechazara uno (por ejemplo, una zona que su
 * catálogo no conoce), el otro se guarda igual. Vacío si no falta nada.
 */
export function ajustesQueFaltan(ajustes: Ajustes): CambiosAjustes[] {
  const cambios: CambiosAjustes[] = [];
  if (ajustes.idioma === null) {
    cambios.push({ idioma: idiomaRecordado() });
  }
  if (ajustes.zona_horaria === null) {
    cambios.push({ zona_horaria: zonaDelNavegador() });
  }
  return cambios;
}

/**
 * La primera vez (idioma o zona sin elegir), guarda en Ajustes los de este
 * navegador. Así, desde ese momento, todos los dispositivos usan los mismos.
 *
 * Una sola vez por cada vez que se abre la app (useRef recuerda que ya se
 * ha enviado, también con el doble efecto de StrictMode). Si falla, no
 * molesta con un aviso: la app sigue con los del navegador, y lo volverá a
 * intentar la próxima vez que se abra. Al terminar, vuelve a pedir los
 * ajustes, para tener los que de verdad ha guardado el servidor.
 */
export function useCompletarAjustes(ajustes: Ajustes | undefined) {
  const clienteQuery = useQueryClient();
  const enviado = useRef(false);
  const { mutate } = useMutation({
    mutationFn: (cambios: CambiosAjustes) => peticion<Ajustes>("PATCH", "/settings", cambios),
    onSettled: () => clienteQuery.invalidateQueries({ queryKey: claveAjustes }),
  });

  useEffect(() => {
    if (!ajustes || enviado.current) {
      return;
    }
    const cambios = ajustesQueFaltan(ajustes);
    if (cambios.length > 0) {
      enviado.current = true;
      cambios.forEach((cambio) => mutate(cambio));
    }
  }, [ajustes, mutate]);
}
