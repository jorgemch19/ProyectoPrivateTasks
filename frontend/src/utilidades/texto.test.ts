// Pruebas de quitar las líneas vacías de alrededor (la descripción, 15E).
// `normalizar` se prueba en filtro.test.ts.
import { describe, expect, it } from "vitest";

import { sinLineasVaciasAlrededor } from "./texto";

describe("sinLineasVaciasAlrededor", () => {
  it.each([
    // [caso, texto, esperado]
    ["sin líneas vacías, igual", "Pan\nLeche", "Pan\nLeche"],
    ["al principio y al final", "\n\nPan\nLeche\n\n", "Pan\nLeche"],
    ["las de solo espacios también", "  \nPan\n \t ", "Pan"],
    ["las de en medio se quedan", "Pan\n\nLeche\n", "Pan\n\nLeche"],
    ["la sangría de la primera línea se respeta", "\n  - Pan", "  - Pan"],
    ["solo líneas vacías: queda vacío", "\n  \n", ""],
    ["vacío", "", ""],
  ])("%s", (_caso, texto, esperado) => {
    expect(sinLineasVaciasAlrededor(texto)).toBe(esperado);
  });
});
