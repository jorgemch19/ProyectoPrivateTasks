// Vigila que es.json y en.json vayan siempre a la par (fase 12): si añades
// un texto en español y se te olvida en inglés, esta prueba falla.
import { describe, expect, it } from "vitest";

import en from "./en.json";
import es from "./es.json";

type Textos = { [clave: string]: string | Textos };

/** Todas las claves con su texto, en plano: { "tareas.anadir": "Añadir tarea", ... }. */
function aplanar(textos: Textos, prefijo = ""): Record<string, string> {
  const plano: Record<string, string> = {};
  for (const [clave, valor] of Object.entries(textos)) {
    const completa = prefijo + clave;
    if (typeof valor === "string") {
      plano[completa] = valor;
    } else {
      Object.assign(plano, aplanar(valor, `${completa}.`));
    }
  }
  return plano;
}

/** Los huecos de un texto: "Mover «{{nombre}}»" → ["nombre"]. */
function huecos(texto: string): string[] {
  return [...texto.matchAll(/\{\{(\w+)\}\}/g)].map(([, nombre]) => nombre).sort();
}

const textosEs = aplanar(es);
const textosEn = aplanar(en);

describe("traducciones", () => {
  it("en.json tiene exactamente las mismas claves que es.json", () => {
    expect(Object.keys(textosEn).sort()).toEqual(Object.keys(textosEs).sort());
  });

  it("ningún texto está vacío", () => {
    for (const [clave, texto] of Object.entries({ ...textosEs, ...textosEn })) {
      expect(texto.trim(), clave).not.toBe("");
    }
  });

  it("cada texto tiene los mismos huecos ({{nombre}}...) en los dos idiomas", () => {
    for (const clave of Object.keys(textosEs)) {
      expect(huecos(textosEn[clave] ?? ""), clave).toEqual(huecos(textosEs[clave]));
    }
  });
});
