import { describe, expect, it } from "vitest";

import type { Tarea } from "../api/tareas";
import { tareaDePrueba as tarea } from "../pruebas/datos";
import { ordenarTareas } from "./ordenarTareas";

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

// Spec, apartado 2, orden por fecha.
describe("ordenarTareas por fecha", () => {
  it.each([
    // [regla, tarea que va antes, tarea que va después]
    [
      "por día",
      tarea("Miércoles", { fecha: "2026-11-25", posicion: 9 }),
      tarea("Jueves", { fecha: "2026-11-26", posicion: 0 }),
    ],
    [
      "en un mismo día, por hora",
      tarea("9:00", { fecha: "2026-11-26", hora: "09:00:00", posicion: 9 }),
      tarea("18:00", { fecha: "2026-11-26", hora: "18:00:00", posicion: 0 }),
    ],
    [
      "en un mismo día, las de todo el día después de las que tienen hora",
      tarea("Con hora", { fecha: "2026-11-26", hora: "23:00:00", posicion: 9 }),
      tarea("Todo el día", { fecha: "2026-11-26", posicion: 0 }),
    ],
    [
      "las que no tienen fecha, al final",
      tarea("Dentro de un año", { fecha: "2027-11-26", posicion: 9 }),
      tarea("Sin fecha", { posicion: 0 }),
    ],
    [
      "si empatan, el orden manual",
      tarea("Primera", { fecha: "2026-11-26", posicion: 0 }),
      tarea("Segunda", { fecha: "2026-11-26", posicion: 1 }),
    ],
  ])("%s", (_regla, antes, despues) => {
    expect(titulos(ordenarTareas([despues, antes], "fecha"))).toEqual([
      antes.titulo,
      despues.titulo,
    ]);
  });

  it("las completadas siguen al final, por cuándo se completaron", () => {
    const tareas = [
      tarea("Hecha", { fecha: "2026-01-01", completada: true, completada_en: "2026-11-22T10:00:00Z" }),
      tarea("Sin fecha"),
      tarea("Con fecha", { fecha: "2026-12-01" }),
    ];
    expect(titulos(ordenarTareas(tareas, "fecha"))).toEqual(["Con fecha", "Sin fecha", "Hecha"]);
  });

  it("sin modo, ordena como antes: por posición", () => {
    const tareas = [
      tarea("Sin fecha", { posicion: 0 }),
      tarea("Con fecha", { fecha: "2026-12-01", posicion: 1 }),
    ];
    expect(titulos(ordenarTareas(tareas))).toEqual(["Sin fecha", "Con fecha"]);
  });
});
