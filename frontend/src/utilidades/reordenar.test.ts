import { describe, expect, it } from "vitest";

import { aplicarOrden, colocarDespues, reordenar } from "./reordenar";

const ABCD = ["A", "B", "C", "D"];

describe("reordenar", () => {
  it.each([
    // [activo, sobre, nuevo orden, despuesDe]
    ["A", "C", ["B", "C", "A", "D"], "C"], // hacia abajo
    ["D", "B", ["A", "D", "B", "C"], "A"], // hacia arriba
    ["C", "A", ["C", "A", "B", "D"], null], // a la primera posición
    ["A", "D", ["B", "C", "D", "A"], "D"], // a la última posición
  ])("soltar %s sobre %s", (activo, sobre, orden, despuesDe) => {
    expect(reordenar(ABCD, activo, sobre)).toEqual({ orden, despuesDe });
  });

  it("soltarla en su sitio no cambia nada", () => {
    expect(reordenar(ABCD, "B", "B")).toBeNull();
  });

  it("soltarla sobre algo que no es una hermana no cambia nada", () => {
    expect(reordenar(ABCD, "B", "Z")).toBeNull();
    expect(reordenar(ABCD, "Z", "B")).toBeNull();
  });

  it("no modifica la lista original", () => {
    const ids = [...ABCD];
    reordenar(ids, "A", "D");
    expect(ids).toEqual(ABCD);
  });
});

describe("aplicarOrden", () => {
  it("numera 0, 1, 2... en el orden dado, y no toca las demás", () => {
    const filas = [
      { id: "A", posicion: -3 },
      { id: "B", posicion: -2 },
      { id: "Hecha", posicion: 7 },
    ];

    expect(aplicarOrden(filas, ["B", "A"])).toEqual([
      { id: "A", posicion: 1 },
      { id: "B", posicion: 0 },
      { id: "Hecha", posicion: 7 },
    ]);
    // La original sigue igual.
    expect(filas[0]).toEqual({ id: "A", posicion: -3 });
  });
});

describe("colocarDespues", () => {
  it.each([
    // [activo, despuesDe, resultado]
    ["D", "A", ["A", "D", "B", "C"]],
    ["A", "C", ["B", "C", "A", "D"]],
    ["C", null, ["C", "A", "B", "D"]], // null = la primera
    ["A", "D", ["B", "C", "D", "A"]],
  ])("%s después de %s", (activo, despuesDe, resultado) => {
    expect(colocarDespues(ABCD, activo, despuesDe)).toEqual(resultado);
  });

  it("con listas ocultas en medio, solo se mueve la arrastrada", () => {
    // Columnas visibles: A, B y D (C está oculta). Arrastro D entre A y B:
    // reordenar() da "después de A", y C se queda detrás de B, donde estaba.
    const { despuesDe } = reordenar(["A", "B", "D"], "D", "B")!;
    expect(despuesDe).toBe("A");
    expect(colocarDespues(ABCD, "D", despuesDe)).toEqual(["A", "D", "B", "C"]);
  });

  it("no modifica la lista original", () => {
    const ids = [...ABCD];
    colocarDespues(ids, "A", "D");
    expect(ids).toEqual(ABCD);
  });
});
