// En qué pantalla estás (fase 9): Tareas, Favoritas, (fase 10) Calendario o
// (fase 12) Ajustes.
//
// Se guarda en la DIRECCIÓN de la página, en la parte que va después de "#":
//   https://tareas.midominio.com/             → Tareas
//   https://tareas.midominio.com/#favoritas   → Favoritas
//   https://tareas.midominio.com/#calendario  → Calendario
//   https://tareas.midominio.com/#ajustes     → Ajustes
// Así (decisión 14 de ARQUITECTURA.md):
// - al recargar, sigues en la misma pantalla;
// - si caduca la sesión, al volver a entrar vuelves a ella (spec, apartado 5);
// - los botones Atrás y Adelante del navegador funcionan.
//
// La parte "#…" nunca se envía al servidor: es solo del navegador. Por eso
// no hace falta tocar Caddy ni el backend.
//
// Como el reloj (utilidades/reloj.ts), funciona con useSyncExternalStore: la
// dirección está "fuera de React", y React se suscribe a sus cambios.
import { useSyncExternalStore } from "react";

export const VISTAS = ["tareas", "favoritas", "calendario", "ajustes"] as const;
export type Vista = (typeof VISTAS)[number];

/** La vista de una dirección: "#favoritas" → "favoritas". Lo demás → "tareas". */
export function vistaDe(hash: string): Vista {
  const nombre = hash.replace(/^#/, "");
  return (VISTAS as readonly string[]).includes(nombre) ? (nombre as Vista) : "tareas";
}

/**
 * Escucha los cambios de dirección. "popstate" llega con Atrás y Adelante (y
 * al cambiar el "#" a mano); "hashchange", al cambiar el "#" de cualquier
 * forma. Si llegan los dos, no pasa nada: React solo redibuja si la vista
 * ha cambiado de verdad.
 */
function suscribir(avisar: () => void) {
  window.addEventListener("popstate", avisar);
  window.addEventListener("hashchange", avisar);
  return () => {
    window.removeEventListener("popstate", avisar);
    window.removeEventListener("hashchange", avisar);
  };
}

/** La vista en la que estás. Cambia sola al cambiar la dirección. */
export function useVista(): Vista {
  return useSyncExternalStore(suscribir, () => vistaDe(window.location.hash));
}

/**
 * Cambia de pantalla. Añade una entrada al historial del navegador (por eso
 * Atrás vuelve a la anterior). Tareas es la dirección sin "#", para que la
 * dirección principal de la app quede limpia.
 */
export function irA(vista: Vista) {
  if (vistaDe(window.location.hash) === vista) {
    return; // ya estás ahí: Atrás no tiene que pasar dos veces por la misma
  }
  const { pathname, search } = window.location;
  window.history.pushState(null, "", vista === "tareas" ? pathname + search : `#${vista}`);
  // pushState cambia la dirección en silencio: hay que avisar a mano.
  window.dispatchEvent(new PopStateEvent("popstate"));
}
