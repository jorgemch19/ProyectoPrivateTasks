// ¿Se está viendo la app en un móvil? (fase 14A)
//
// "Móvil" = una pantalla de menos de 768 px de ancho (decisión 41), sea cual
// sea el aparato: un ordenador con la ventana muy estrecha también se ve así.
//
// Casi todo el cambio lo hace el CSS (estilos.css, @media con el mismo
// ancho). Esto es para lo que el CSS no puede hacer: cambiar la cabecera,
// convertir el panel en un menú o no dejar arrastrar las columnas.
//
// Funciona como el reloj (utilidades/reloj.ts): useSyncExternalStore se
// suscribe a la "media query" y redibuja al girar el móvil o estrechar la
// ventana. El navegador de las pruebas no tiene matchMedia: allí, escritorio.
import { useSyncExternalStore } from "react";

/** El mismo ancho que el @media del móvil en estilos.css. */
export const CONSULTA_MOVIL = "(max-width: 767px)";

function consulta(): MediaQueryList | null {
  return typeof window.matchMedia === "function" ? window.matchMedia(CONSULTA_MOVIL) : null;
}

function suscribir(avisar: () => void) {
  const lista = consulta();
  // Algunos matchMedia de mentira (en las pruebas) no tienen addEventListener.
  if (typeof lista?.addEventListener !== "function") {
    return () => {};
  }
  lista.addEventListener("change", avisar);
  return () => lista.removeEventListener("change", avisar);
}

export function esMovil(): boolean {
  return consulta()?.matches ?? false;
}

/** true si la pantalla es de móvil. Cambia sola al girarlo o estrechar la ventana. */
export function useEsMovil(): boolean {
  return useSyncExternalStore(suscribir, esMovil);
}

/**
 * Qué columna se está viendo, contando desde 0, cuando las columnas se
 * deslizan de lado: cuánto se ha desplazado la fila (`desplazado`, en px)
 * entre lo que mide cada paso (una columna más la separación). Se queda con
 * la más cercana, así que a mitad de camino ya cuenta la siguiente.
 */
export function columnaActual(desplazado: number, paso: number, total: number): number {
  if (total <= 0 || paso <= 0) {
    return 0;
  }
  const columna = Math.round(desplazado / paso);
  return Math.min(Math.max(columna, 0), total - 1);
}
