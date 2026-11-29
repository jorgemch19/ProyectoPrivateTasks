// Pruebas de agruparTareas: de la lista plana del backend a lo que pinta la columna.
import { describe, expect, it } from "vitest";

import type { ModoOrden } from "../api/listas";
import type { Tarea } from "../api/tareas";
import { tareaDePrueba } from "../pruebas/datos";
import { agruparTareas, contarPendientes, type Grupo } from "./subtareas";

/** Un grupo en texto, para comparar de un vistazo: "Examen [Tema 1, Tema 2]". */
function resumen(grupo: Grupo) {
  const de = grupo.padreTitulo ? ` (de: ${grupo.padreTitulo})` : "";
  const subtareas = grupo.subtareas.length
    ? ` [${grupo.subtareas.map((s) => s.titulo).join(", ")}]`
    : "";
  return grupo.tarea.titulo + de + subtareas;
}

function agrupar(tareas: Tarea[], modo: ModoOrden = "manual") {
  const { pendientes, completadas } = agruparTareas(tareas, modo);
  return { pendientes: pendientes.map(resumen), completadas: completadas.map(resumen) };
}

/** Una subtarea de "Examen". */
function tema(titulo: string, cambios: Partial<Tarea> = {}) {
  return tareaDePrueba(titulo, { tarea_padre_id: "Examen", ...cambios });
}

const hecha = (momento: string) => ({ completada: true, completada_en: momento });

describe("agruparTareas", () => {
  it("cada tarea pendiente lleva debajo sus subtareas pendientes, por posición", () => {
    const tareas = [
      tareaDePrueba("Examen", { posicion: 0 }),
      tema("Tema 2", { posicion: 1 }),
      tema("Tema 1", { posicion: 0 }),
      tareaDePrueba("Llamar al banco", { posicion: 1 }),
    ];

    expect(agrupar(tareas)).toEqual({
      pendientes: ["Examen [Tema 1, Tema 2]", "Llamar al banco"],
      completadas: [],
    });
  });

  it("una subtarea completada sola va a Completadas con «de:»", () => {
    const tareas = [
      tareaDePrueba("Examen"),
      tema("Tema 1"),
      tema("Tema 2", hecha("2026-11-20T10:00:00Z")),
    ];

    expect(agrupar(tareas)).toEqual({
      pendientes: ["Examen [Tema 1]"],
      completadas: ["Tema 2 (de: Examen)"],
    });
  });

  it("una tarea completada lleva todas sus subtareas agrupadas dentro", () => {
    const tareas = [
      tareaDePrueba("Examen", hecha("2026-11-21T10:00:00Z")),
      tema("Tema 1", { ...hecha("2026-11-21T10:00:00Z"), posicion: 0 }),
      // Completada antes, sola: ahora se agrupa dentro de su tarea padre.
      tema("Tema 2", { ...hecha("2026-11-20T10:00:00Z"), posicion: 1 }),
    ];

    expect(agrupar(tareas)).toEqual({
      pendientes: [],
      completadas: ["Examen [Tema 1, Tema 2]"],
    });
  });

  it("Completadas: solo el primer nivel, la más reciente primero", () => {
    const tareas = [
      tareaDePrueba("Examen"),
      tema("Tema 1", hecha("2026-11-20T10:00:00Z")),
      tareaDePrueba("Mudanza", { id: "Mudanza", ...hecha("2026-11-22T10:00:00Z") }),
      tareaDePrueba("Cajas", {
        tarea_padre_id: "Mudanza",
        ...hecha("2026-11-22T10:00:00Z"),
      }),
    ];

    const { completadas } = agruparTareas(tareas);

    // Dos elementos de primer nivel: "Completadas (2)", aunque haya 3 tareas.
    expect(completadas.map(resumen)).toEqual(["Mudanza [Cajas]", "Tema 1 (de: Examen)"]);
  });

  it("las pendientes no cuentan sus subtareas (contador de la cabecera)", () => {
    const tareas = [tareaDePrueba("Examen"), tema("Tema 1"), tema("Tema 2")];

    expect(agruparTareas(tareas).pendientes).toHaveLength(1);
  });

  it("una subtarea cuya tarea padre no ha llegado no se pierde", () => {
    const tareas = [tareaDePrueba("Suelta", { tarea_padre_id: "no-existe" })];

    expect(agrupar(tareas).pendientes).toEqual(["Suelta"]);
  });

  it("en una lista por fecha, las tareas van por fecha y las subtareas, en orden manual", () => {
    const tareas = [
      tareaDePrueba("Llamar al banco", { posicion: 0 }),
      tareaDePrueba("Examen", { posicion: 1, fecha: "2026-12-10" }),
      tema("Tema 1", { posicion: 0, fecha: "2026-12-09" }),
      tema("Tema 2", { posicion: 1, fecha: "2026-12-01" }),
    ];

    expect(agrupar(tareas, "fecha").pendientes).toEqual([
      "Examen [Tema 1, Tema 2]",
      "Llamar al banco",
    ]);
  });
});

describe("contarPendientes", () => {
  it("cuenta las tareas principales pendientes: ni subtareas ni completadas", () => {
    const tareas = [
      tareaDePrueba("Informe"),
      tareaDePrueba("Llamar"),
      tareaDePrueba("Datos", { tarea_padre_id: "Informe" }),
      tareaDePrueba("Enviado", { completada: true }),
    ];
    expect(contarPendientes(tareas)).toBe(2);
    // Es el mismo número que el de la cabecera de la columna.
    expect(contarPendientes(tareas)).toBe(agruparTareas(tareas).pendientes.length);
  });

  it("sin tareas, 0", () => {
    expect(contarPendientes([])).toBe(0);
  });
});
