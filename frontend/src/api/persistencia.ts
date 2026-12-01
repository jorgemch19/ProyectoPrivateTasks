// La copia de los datos en el aparato (fase 14D).
//
// TanStack Query guarda en memoria lo que llega del servidor (listas,
// tareas, favoritas, ajustes, la sesión). Al cerrar la app, se pierde. Aquí
// se guarda una copia en IndexedDB, una pequeña base de datos del navegador,
// y al abrir la app se recupera. Así, sin conexión se ven tus tareas (en
// solo lectura: ver api/conexion.ts).
//
// - Solo se guardan datos que llegaron del servidor; nunca cambios a medias.
//   Una consulta cuya última recarga falló (sin conexión) se sigue guardando
//   con los datos que tenía: si no, al usar la app sin conexión, la copia se
//   iría vaciando sola.
// - La lista de dispositivos no: no sirve sin conexión.
// - La sesión solo si la hay: sin sesión no se guarda nada, y sin conexión
//   la app enseña "No se puede conectar" (y no un inicio de sesión que no
//   podría funcionar).
// - Dura 30 días, como la sesión. Al cerrar la sesión (o si caduca), se
//   borra: en el aparato no quedan tareas de nadie (api/sesion.ts).
// - VERSION_COPIA: si algún día cambia la forma de los datos guardados, se
//   sube este número y las copias viejas se tiran en vez de leerse mal.
//
// idb-keyval es IndexedDB con dos funciones (guardar y leer por una clave).
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import type { Query } from "@tanstack/react-query";
import type { PersistQueryClientOptions } from "@tanstack/react-query-persist-client";
import { del, get, set } from "idb-keyval";

import { claveDispositivos, claveSesion } from "./claves";

/** La clave con la que se guarda la copia en IndexedDB. */
export const CLAVE_COPIA = "private-tasks.copia";

/** Lo que dura la copia: 30 días, como la sesión. */
export const DURACION_COPIA = 30 * 24 * 60 * 60 * 1000;

/**
 * Cuánto se queda en memoria una consulta que nadie está mirando (el gcTime
 * de TanStack Query): siempre, mientras la app esté abierta. Si se tirara,
 * desaparecería también de la copia.
 *
 * No puede ser DURACION_COPIA: TanStack lo cuenta con setTimeout, y un
 * setTimeout de más de 2.147.483.647 ms (unos 24,8 días) no espera: se
 * cumple al momento. Con 30 días, lo recuperado de la copia se tiraba en
 * cuanto llegaba, y sin conexión no se veía nada. Infinity = sin temporizador.
 */
export const TIEMPO_EN_MEMORIA = Infinity;

/** Súbelo si cambia la forma de los datos guardados. */
const VERSION_COPIA = "1";

/**
 * El "persister": cómo guardar, leer y borrar la copia. Las funciones son
 * async a propósito: si IndexedDB no existe (navegación privada estricta, el
 * navegador de las pruebas), el error llega como una promesa rechazada, que
 * se puede ignorar, y no rompe nada.
 */
const persister = createAsyncStoragePersister({
  storage: {
    getItem: async (clave: string) => (await get<string>(clave)) ?? null,
    setItem: async (clave: string, valor: string) => set(clave, valor),
    removeItem: async (clave: string) => del(clave),
  },
  key: CLAVE_COPIA,
  // Como mucho una escritura por segundo, aunque cambien muchas cosas.
  throttleTime: 1000,
});

/** ¿Se guarda esta consulta en la copia? */
export function seGuarda(consulta: Query): boolean {
  const clave = consulta.queryKey[0];
  // Con datos, aunque la última recarga fallara (status "error").
  if (consulta.state.data === undefined || clave === claveDispositivos[0]) {
    return false;
  }
  // La sesión, solo si la hay (null = "no has entrado").
  return clave !== claveSesion[0] || consulta.state.data !== null;
}

/** Lo que necesita PersistQueryClientProvider (main.tsx). */
export const opcionesCopia: Omit<PersistQueryClientOptions, "queryClient"> = {
  persister,
  maxAge: DURACION_COPIA,
  buster: VERSION_COPIA,
  dehydrateOptions: { shouldDehydrateQuery: seGuarda },
};

/** Borra la copia del aparato (al cerrar la sesión o si caduca). */
export function borrarCopia(): Promise<void> {
  return Promise.resolve(persister.removeClient()).catch(() => {
    // Sin IndexedDB no hay copia que borrar.
  });
}
