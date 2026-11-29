// Pruebas del filtro del buscador (fase 9D) y de normalizar.
import { describe, expect, it } from "vitest";

import { tareaDePrueba } from "../pruebas/datos";
import { coincide, filtrarGrupos } from "./filtro";
import type { Grupo } from "./subtareas";
import { normalizar } from "./texto";

describe("normalizar", () => {
  it("quita tildes, mayúsculas y espacios de los lados", () => {
    expect(normalizar("  Árbol Pequeño ")).toBe("arbol pequeno");
  });
});

describe("coincide", () => {
  it.each([
    ["Examen de Ética", "etica", true],
    ["Examen de Ética", "ÉTICA", true],
    ["Examen de Ética", "  examen ", true],
    ["Examen de Ética", "de e", true],
    ["Informe ético", "etica", false],
    ["Leche", "", true],
  ])("«%s» con «%s»: %s", (titulo, buscado, resultado) => {
    expect(coincide(titulo, buscado)).toBe(resultado);
  });
});

describe("filtrarGrupos", () => {
  /** "Examen" con dos subtareas, "Repasar ética" y "Hacer ejercicios"; y "Leche". */
  function grupos(): Grupo[] {
    const examen = tareaDePrueba("Examen");
    const subtarea = (titulo: string) => tareaDePrueba(titulo, { tarea_padre_id: "Examen" });
    return [
      { tarea: examen, subtareas: [subtarea("Repasar ética"), subtarea("Hacer ejercicios")] },
      { tarea: tareaDePrueba("Leche"), subtareas: [] },
    ];
  }

  /** Cada grupo como "tarea: subtarea, subtarea". */
  function resumen(resultado: Grupo[]) {
    return resultado.map(
      ({ tarea, subtareas }) =>
        `${tarea.titulo}: ${subtareas.map((subtarea) => subtarea.titulo).join(", ")}`,
    );
  }

  it("sin texto, todos los grupos tal cual", () => {
    const todos = grupos();

    expect(filtrarGrupos(todos, "  ", null)).toBe(todos);
  });

  it("si coincide la tarea, se ve con todas sus subtareas", () => {
    expect(resumen(filtrarGrupos(grupos(), "exam", null))).toEqual([
      "Examen: Repasar ética, Hacer ejercicios",
    ]);
  });

  it("si coincide una subtarea, se ve su tarea con solo esa subtarea", () => {
    expect(resumen(filtrarGrupos(grupos(), "etica", null))).toEqual(["Examen: Repasar ética"]);
  });

  it("sin coincidencias, ningún grupo", () => {
    expect(filtrarGrupos(grupos(), "xyz", null)).toEqual([]);
  });

  it("la tarea desplegada se ve entera aunque no coincida", () => {
    expect(resumen(filtrarGrupos(grupos(), "leche", "Examen"))).toEqual([
      "Examen: Repasar ética, Hacer ejercicios",
      "Leche: ",
    ]);
  });

  it("una subtarea desplegada no desaparece aunque no coincida", () => {
    expect(resumen(filtrarGrupos(grupos(), "etica", "Hacer ejercicios"))).toEqual([
      "Examen: Repasar ética, Hacer ejercicios",
    ]);
  });
});
