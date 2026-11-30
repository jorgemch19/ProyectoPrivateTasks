// Un useRegisterSW de mentira (fase 14C). En las pruebas sustituye al de
// vite-plugin-pwa ("virtual:pwa-register/react", ver vite.config.ts), porque
// el navegador de las pruebas no tiene service worker.
//
//   simularVersionNueva();          // antes de pintar: "hay una versión nueva"
//   expect(actualizarFalso).toHaveBeenCalledWith(true);
import { useState } from "react";
import { vi } from "vitest";

let hayNueva = false;

/** Lo que haría el de verdad al pulsar «Actualizar». */
export const actualizarFalso = vi.fn(async (_recargar?: boolean) => {});

/** La próxima vez que se pinte, habrá (o no) una versión nueva esperando. */
export function simularVersionNueva(valor = true) {
  hayNueva = valor;
}

export function useRegisterSW(_opciones?: unknown) {
  const needRefresh = useState(hayNueva);
  const offlineReady = useState(false);
  return { needRefresh, offlineReady, updateServiceWorker: actualizarFalso };
}
