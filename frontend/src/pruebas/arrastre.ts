// Ayudas para probar el arrastre (fase 7).
//
// El navegador de mentira (jsdom) no calcula dónde está cada cosa en la
// pantalla: todo mide 0 y está en (0, 0). dnd-kit necesita esas medidas para
// saber qué fila queda encima de cuál. Aquí se "inventan": cada fila mide 40 px
// de alto y va debajo de la anterior, y cada columna mide 300 px de ancho y va
// a la derecha de la anterior, en el orden de la página.
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";

const ALTO_FILA = 40;
const ANCHO_COLUMNA = 300;
const HUECO_COLUMNAS = 20;

/** Lo que devuelve getBoundingClientRect: la caja que ocupa un elemento. */
function caja(top: number, alto: number, left = 0, ancho = 300) {
  return {
    x: left,
    y: top,
    top,
    left,
    width: ancho,
    height: alto,
    bottom: top + alto,
    right: left + ancho,
    toJSON: () => ({}),
  };
}

/**
 * Da medidas a lo que se arrastra: las filas (clase `.grupo`) y las columnas
 * (clase `.columna`). Un grupo mide lo que su tarea más sus subtareas, que van
 * dentro de él. Hay que deshacerlo al terminar con vi.restoreAllMocks().
 */
export function simularTamanos() {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (
    this: Element,
  ) {
    const grupos = [...document.querySelectorAll(".grupo")];
    const indice = grupos.indexOf(this);
    if (indice !== -1) {
      const filas = 1 + this.querySelectorAll(".grupo").length;
      return caja(indice * ALTO_FILA, filas * ALTO_FILA) as DOMRect;
    }
    const columnas = [...document.querySelectorAll(".columna")];
    const columna = columnas.indexOf(this);
    if (columna !== -1) {
      return caja(0, 600, columna * (ANCHO_COLUMNA + HUECO_COLUMNAS), ANCHO_COLUMNA) as DOMRect;
    }
    return caja(0, 0, 0, 0) as DOMRect;
  });
  // jsdom tampoco sabe desplazar la pantalla; dnd-kit lo pide a veces.
  Element.prototype.scrollIntoView ??= () => {};
}

/**
 * Arrastra con el teclado, como lo haría una persona: el foco en el asa ⠿,
 * espacio para cogerla, las flechas y espacio para soltarla.
 * `asa`: el nombre del asa. Por defecto, la de una tarea ("Mover «Pan»").
 */
export async function arrastrarConTeclado(
  titulo: string,
  teclas: string,
  asa = `Mover «${titulo}»`,
) {
  screen.getByRole("button", { name: asa }).focus();
  await userEvent.keyboard("[Space]");
  await userEvent.keyboard(teclas);
  await userEvent.keyboard("[Space]");
}
