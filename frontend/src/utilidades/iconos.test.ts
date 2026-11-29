import { render } from "@testing-library/react";
import { createElement } from "react";
import { describe, expect, it } from "vitest";

import { buscarIconos, ICONO_POR_DEFECTO, ICONOS, iconoDe, normalizar } from "./iconos";
import { colorDe, COLORES, estiloColor } from "./paleta";

/** Los nombres de los iconos encontrados. */
function nombres(texto: string) {
  return buscarIconos(texto).map((icono) => icono.nombre);
}

describe("Catálogo de iconos", () => {
  it("tiene unos 200 iconos, sin repetir", () => {
    expect(ICONOS.length).toBeGreaterThanOrEqual(200);
    expect(new Set(ICONOS.map((icono) => icono.nombre)).size).toBe(ICONOS.length);
  });

  it("cada nombre es el de Lucide: es el que se guarda en el servidor", () => {
    // Lucide pone a cada icono la clase "lucide-<su nombre>". Si escribimos
    // mal un nombre en el catálogo ("building2" en vez de "building-2"), el
    // servidor guardaría un nombre que Lucide no conoce.
    for (const { nombre, Componente } of ICONOS) {
      const { container, unmount } = render(createElement(Componente));
      expect(container.querySelector("svg")).toHaveClass(`lucide-${nombre}`);
      unmount();
    }
  });

  it("el icono por defecto está en el catálogo", () => {
    expect(iconoDe(ICONO_POR_DEFECTO).nombre).toBe("list-checks");
  });

  it("un icono que no está en el catálogo se pinta con el de por defecto", () => {
    expect(iconoDe("no-existe").nombre).toBe(ICONO_POR_DEFECTO);
  });

  it("la etiqueta es su primera palabra en español", () => {
    expect(iconoDe("graduation-cap").etiqueta).toBe("universidad");
    expect(iconoDe("house").etiqueta).toBe("casa");
  });
});

describe("buscarIconos", () => {
  it("encuentra por las palabras en español", () => {
    expect(nombres("casa")).toContain("house");
    expect(nombres("universidad")).toEqual(["graduation-cap"]);
  });

  it("sin tener en cuenta tildes ni mayúsculas", () => {
    expect(nombres("CASA")).toContain("house");
    expect(nombres("arbol")).toContain("trees"); // "árboles"
    expect(nombres("música")).toEqual(nombres("musica"));
  });

  it("por el principio de cada palabra: escribir a medias ya encuentra", () => {
    expect(nombres("mus")).toContain("music");
    // "pan" no encuentra "campana": las palabras tienen que EMPEZAR así.
    expect(nombres("pan")).not.toContain("bell");
  });

  it("también por el nombre en inglés de Lucide", () => {
    expect(nombres("graduation")).toEqual(["graduation-cap"]);
    expect(nombres("house")).toContain("house");
  });

  it("con varias palabras, tienen que estar todas", () => {
    expect(nombres("hoja calculo")).toEqual(["file-spreadsheet"]);
  });

  it("sin texto, todos; sin coincidencias, ninguno", () => {
    expect(buscarIconos("  ")).toHaveLength(ICONOS.length);
    expect(buscarIconos("zzzz")).toEqual([]);
  });
});

describe("normalizar", () => {
  it("quita tildes, mayúsculas y espacios de los lados", () => {
    expect(normalizar("  Árbol Pequeño ")).toBe("arbol pequeno");
  });
});

describe("Paleta", () => {
  it("tiene los mismos 10 colores, en el mismo orden, que el backend", () => {
    // Copia de backend/app/servicios/paleta.py: si cambia allí, cambia aquí.
    expect(COLORES).toEqual([
      "azul",
      "morado",
      "naranja",
      "verde",
      "rosa",
      "turquesa",
      "amarillo",
      "rojo",
      "lima",
      "gris",
    ]);
  });

  it("un color que no está en la paleta se pinta gris", () => {
    expect(colorDe("fucsia")).toBe("gris");
    expect(colorDe("azul")).toBe("azul");
  });

  it("el estilo usa las variables CSS de su color", () => {
    expect(estiloColor("verde")).toEqual({
      color: "var(--lista-verde)",
      backgroundColor: "var(--lista-verde-fondo)",
    });
  });
});
