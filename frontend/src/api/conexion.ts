// ¿Hay conexión con el servidor? (fase 14D)
//
// "Sin conexión" es una de estas dos cosas (decisión 42):
// - el aparato no tiene red (navigator.onLine es falso: modo avión, sin
//   cobertura). El navegador avisa con los eventos "offline" y "online";
// - tiene red, pero la última petición no llegó al servidor: fetch falló
//   (wifi sin internet) o la puerta (Caddy) respondió que el backend no
//   está (502, 503, 504). Dura hasta que una petición vuelve a salir bien.
//
// Sin conexión, la app enseña las tareas que guardó (api/persistencia.ts) en
// solo lectura, con un aviso (AvisoSinConexion). Quien cambia algo pregunta
// useSinConexion() y, si es así, desactiva su botón o su campo.
//
// Funciona como el reloj (utilidades/reloj.ts): un dato fuera de React que
// avisa a quien escucha, y useSyncExternalStore para que React se entere.
import { useSyncExternalStore } from "react";

/** Las respuestas de Caddy que quieren decir "el backend no está". */
const SIN_BACKEND = new Set([502, 503, 504]);

let servidorNoResponde = false;
const oyentes = new Set<() => void>();

function avisar() {
  oyentes.forEach((oyente) => oyente());
}

/**
 * Lo llama cliente.ts tras cada petición: si llegó al servidor (con la
 * respuesta que sea, también un 401 o un 500) o no.
 */
export function apuntarRespuesta(estado: number | null) {
  const noResponde = estado === null || SIN_BACKEND.has(estado);
  if (noResponde !== servidorNoResponde) {
    servidorNoResponde = noResponde;
    avisar();
  }
}

/** Para las pruebas: vuelve a empezar con conexión. */
export function reiniciarConexion() {
  apuntarRespuesta(200);
}

export function hayConexion(): boolean {
  return navigator.onLine && !servidorNoResponde;
}

function suscribir(avisarme: () => void) {
  oyentes.add(avisarme);
  window.addEventListener("online", avisarme);
  window.addEventListener("offline", avisarme);
  return () => {
    oyentes.delete(avisarme);
    window.removeEventListener("online", avisarme);
    window.removeEventListener("offline", avisarme);
  };
}

/** true si no hay conexión con el servidor: la app, en solo lectura. */
export function useSinConexion(): boolean {
  return !useSyncExternalStore(suscribir, hayConexion);
}
