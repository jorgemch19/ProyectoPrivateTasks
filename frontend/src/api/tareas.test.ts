// Pruebas de cambiarEnLista: las reglas de subtareas del backend, repetidas en
// el frontend para el cambio optimista (spec, apartado 2).
import { describe, expect, it } from "vitest";

import { tareaDePrueba } from "../pruebas/datos";
import { cambiarEnLista, type Tarea } from "./tareas";

const ANTES = "2026-11-20T10:00:00Z";

/** "Examen" con tres subtareas, todas pendientes salvo lo que se cambie. */
function examen(cambios: Record<string, Partial<Tarea>> = {}) {
  return [
    tareaDePrueba("Examen", cambios["Examen"]),
    ...["Tema 1", "Tema 2", "Tema 3"].map((titulo, posicion) =>
      tareaDePrueba(titulo, { tarea_padre_id: "Examen", posicion, ...cambios[titulo] }),
    ),
  ];
}

/** Título → ¿completada? */
function hechas(tareas: Tarea[]) {
  return Object.fromEntries(tareas.map((tarea) => [tarea.titulo, tarea.completada]));
}

const porTitulo = (tareas: Tarea[], titulo: string) =>
  tareas.find((tarea) => tarea.titulo === titulo)!;

describe("cambiarEnLista", () => {
  it("completar la tarea padre completa sus subtareas", () => {
    const resultado = cambiarEnLista(examen(), "Examen", { completada: true });

    expect(hechas(resultado)).toEqual({
      Examen: true,
      "Tema 1": true,
      "Tema 2": true,
      "Tema 3": true,
    });
    // En el mismo momento que la tarea padre.
    expect(porTitulo(resultado, "Tema 1").completada_en).toBe(
      porTitulo(resultado, "Examen").completada_en,
    );
  });

  it("una subtarea completada antes conserva su momento", () => {
    const tareas = examen({ "Tema 2": { completada: true, completada_en: ANTES } });

    const resultado = cambiarEnLista(tareas, "Examen", { completada: true });

    expect(porTitulo(resultado, "Tema 2").completada_en).toBe(ANTES);
  });

  it("desmarcar la tarea padre desmarca todas sus subtareas", () => {
    const completada = { completada: true, completada_en: ANTES };
    const tareas = examen({
      Examen: completada,
      "Tema 1": completada,
      "Tema 2": completada,
      "Tema 3": completada,
    });

    const resultado = cambiarEnLista(tareas, "Examen", { completada: false });

    expect(Object.values(hechas(resultado))).toEqual([false, false, false, false]);
    expect(resultado.every((tarea) => tarea.completada_en === null)).toBe(true);
  });

  it("completar una subtarea sola no toca la tarea padre ni las demás", () => {
    const resultado = cambiarEnLista(examen(), "Tema 1", { completada: true });

    expect(hechas(resultado)).toEqual({
      Examen: false,
      "Tema 1": true,
      "Tema 2": false,
      "Tema 3": false,
    });
  });

  it("completar todas las subtareas no completa la tarea padre", () => {
    let tareas = examen();
    for (const id of ["Tema 1", "Tema 2", "Tema 3"]) {
      tareas = cambiarEnLista(tareas, id, { completada: true });
    }

    expect(porTitulo(tareas, "Examen").completada).toBe(false);
  });

  it("desmarcar una subtarea de una tarea completada desmarca también la tarea padre", () => {
    const completada = { completada: true, completada_en: ANTES };
    const tareas = examen({
      Examen: completada,
      "Tema 1": completada,
      "Tema 2": completada,
      "Tema 3": completada,
    });

    const resultado = cambiarEnLista(tareas, "Tema 1", { completada: false });

    expect(hechas(resultado)).toEqual({
      Examen: false,
      "Tema 1": false,
      "Tema 2": true,
      "Tema 3": true,
    });
  });

  it("otros cambios solo tocan la tarea cambiada", () => {
    const resultado = cambiarEnLista(examen(), "Examen", { favorita: true });

    expect(porTitulo(resultado, "Examen").favorita).toBe(true);
    expect(porTitulo(resultado, "Tema 1").favorita).toBe(false);
  });

  it("no modifica la lista original", () => {
    const tareas = examen();

    cambiarEnLista(tareas, "Examen", { completada: true });

    expect(tareas.every((tarea) => !tarea.completada)).toBe(true);
  });
});
