import { describe, expect, it } from "vitest";

import type { Tarea } from "../api/tareas";
import { ordenarTareas } from "./ordenarTareas";

function tarea(titulo: string, cambios: Partial<Tarea> = {}): Tarea {
  return {
    id: titulo,
    lista_id: "lista",
    titulo,
    completada: false,
    completada_en: null,
    posicion: 0,
    ...cambios,
  };
}

const titulos = (tareas: Tarea[]) => tareas.map((t) => t.titulo);

describe("ordenarTareas", () => {
  it("ordena las pendientes por posición", () => {
    const tareas = [
      tarea("C", { posicion: 2 }),
      tarea("A", { posicion: -1 }),
      tarea("B", { posicion: 0 }),
    ];
    expect(titulos(ordenarTareas(tareas))).toEqual(["A", "B", "C"]);
  });

  it("pone las completadas al final", () => {
    const tareas = [
      tarea("Hecha", {
        posicion: 0,
        completada: true,
        completada_en: "2026-11-22T10:00:00Z",
      }),
      tarea("Pendiente", { posicion: 1 }),
    ];
    expect(titulos(ordenarTareas(tareas))).toEqual(["Pendiente", "Hecha"]);
  });

  it("entre las completadas, la más reciente va primero", () => {
    const tareas = [
      tarea("Antigua", { completada: true, completada_en: "2026-11-20T10:00:00Z" }),
      // Formato distinto (como el del navegador): se compara como fecha, no como texto.
      tarea("Reciente", { completada: true, completada_en: "2026-11-22T09:00:00.000+00:00" }),
    ];
    expect(titulos(ordenarTareas(tareas))).toEqual(["Reciente", "Antigua"]);
  });

  it("no cambia la lista original", () => {
    const tareas = [tarea("B", { posicion: 1 }), tarea("A", { posicion: 0 })];
    ordenarTareas(tareas);
    expect(titulos(tareas)).toEqual(["B", "A"]);
  });
});
