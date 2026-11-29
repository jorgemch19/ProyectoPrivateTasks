import { describe, expect, it } from "vitest";

import { listaDePrueba, tareaDePrueba } from "../pruebas/datos";
import { listaConCambios } from "./listas";

describe("listaConCambios (el cambio optimista de una lista)", () => {
  const lista = listaDePrueba("lista-1", "Casa", 0, "manual", { pendientes: 5 });
  const tareas = [
    tareaDePrueba("Pagar el alquiler"),
    tareaDePrueba("Tirar las cajas", { completada: true }),
  ];

  it("aplica los cambios", () => {
    expect(listaConCambios(lista, { icono: "house", color: "verde" }, tareas)).toMatchObject({
      icono: "house",
      color: "verde",
      pendientes: 5,
    });
  });

  it("al ocultarla, el contador sale de sus tareas, que están al día", () => {
    // El servidor decía 5, pero desde entonces se han completado tareas.
    const oculta = listaConCambios(lista, { visible: false }, tareas);
    expect(oculta).toMatchObject({ visible: false, pendientes: 1 });
  });

  it("si no tenemos sus tareas, se queda el número del servidor", () => {
    expect(listaConCambios(lista, { visible: false }, undefined).pendientes).toBe(5);
  });

  it("no modifica la lista original", () => {
    listaConCambios(lista, { visible: false }, tareas);
    expect(lista).toMatchObject({ visible: true, pendientes: 5 });
  });
});
