import { describe, expect, it, vi } from "vitest";

import { columnaActual, esMovil } from "./pantalla";

describe("columnaActual", () => {
  it("sin desplazar, la primera", () => {
    expect(columnaActual(0, 300, 4)).toBe(0);
  });

  it("cuenta pasos enteros", () => {
    expect(columnaActual(600, 300, 4)).toBe(2);
  });

  it("a mitad de camino, la más cercana", () => {
    expect(columnaActual(140, 300, 4)).toBe(0);
    expect(columnaActual(160, 300, 4)).toBe(1);
  });

  it("nunca se sale de las columnas que hay", () => {
    expect(columnaActual(5000, 300, 4)).toBe(3);
    expect(columnaActual(-50, 300, 4)).toBe(0);
  });

  it("sin columnas o sin medidas, la primera", () => {
    expect(columnaActual(300, 300, 0)).toBe(0);
    expect(columnaActual(300, 0, 3)).toBe(0);
  });
});

describe("esMovil", () => {
  it("pregunta por el ancho del móvil", () => {
    vi.stubGlobal("matchMedia", (consulta: string) => ({
      matches: consulta === "(max-width: 767px)",
    }));
    expect(esMovil()).toBe(true);
  });

  it("sin matchMedia (el navegador de las pruebas), escritorio", () => {
    vi.stubGlobal("matchMedia", undefined);
    expect(esMovil()).toBe(false);
  });
});
