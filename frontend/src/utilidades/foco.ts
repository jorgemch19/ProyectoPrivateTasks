// La "trampa de foco" de las ventanas que tapan la pantalla (fase 14): el
// menú del móvil y la vista de día a pantalla completa.
//
// Con Tab se pasa al siguiente control. En una ventana que lo tapa todo, al
// llegar al último hay que volver al primero (y con Mayús+Tab, al revés): si
// no, el foco se iría a los botones que quedan escondidos detrás.
import type { KeyboardEvent } from "react";

const ENFOCABLES =
  'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

/** Llamar en el onKeyDown de la ventana: si es Tab, no deja salir el foco. */
export function atraparFoco(evento: KeyboardEvent<HTMLElement>) {
  if (evento.key !== "Tab") {
    return;
  }
  const enfocables = [...evento.currentTarget.querySelectorAll<HTMLElement>(ENFOCABLES)];
  if (enfocables.length === 0) {
    return;
  }
  const primero = enfocables[0];
  const ultimo = enfocables[enfocables.length - 1];
  if (evento.shiftKey && document.activeElement === primero) {
    evento.preventDefault();
    ultimo.focus();
  } else if (!evento.shiftKey && document.activeElement === ultimo) {
    evento.preventDefault();
    primero.focus();
  }
}

/**
 * ¿Este Escape es para la ventana? No si ya lo ha usado otra cosa de dentro
 * (un menú ⋮ que se cierra, marcado con preventDefault) o si se pulsó en un
 * campo de texto, que usa Escape para lo suyo (borrar, cancelar).
 */
export function escapeParaLaVentana(evento: KeyboardEvent<HTMLElement>): boolean {
  if (evento.key !== "Escape" || evento.defaultPrevented) {
    return false;
  }
  const destino = evento.target;
  return !(
    destino instanceof HTMLInputElement ||
    destino instanceof HTMLTextAreaElement ||
    destino instanceof HTMLSelectElement
  );
}
