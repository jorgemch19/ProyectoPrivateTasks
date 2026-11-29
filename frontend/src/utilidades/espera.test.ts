// Pruebas de la espera antes de buscar (fase 9C). Con un reloj de mentira
// (vi.useFakeTimers), el tiempo solo avanza cuando la prueba lo dice.
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useTextoConEspera } from "./espera";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

/** Pinta el hook con un texto; `escribir` lo cambia, como al teclear. */
function conTexto(inicial: string) {
  const pintado = renderHook(({ texto }) => useTextoConEspera(texto, 300), {
    initialProps: { texto: inicial },
  });
  return {
    resultado: () => pintado.result.current,
    escribir: (texto: string) => pintado.rerender({ texto }),
  };
}

/** Avanza el reloj de mentira `ms` milisegundos. */
function esperar(ms: number) {
  act(() => vi.advanceTimersByTime(ms));
}

describe("useTextoConEspera", () => {
  it("el texto cuenta cuando pasan 300 ms sin cambiar", () => {
    const { resultado, escribir } = conTexto("");

    escribir("examen");
    esperar(299);
    expect(resultado()).toBe("");

    esperar(1);
    expect(resultado()).toBe("examen");
  });

  it("cada tecla vuelve a empezar la espera", () => {
    const { resultado, escribir } = conTexto("");

    escribir("e");
    esperar(200);
    escribir("ex");
    esperar(200);
    // 400 ms desde la primera tecla, pero solo 200 desde la última.
    expect(resultado()).toBe("");

    esperar(100);
    expect(resultado()).toBe("ex");
  });

  it("al borrar, devuelve el texto vacío al momento", () => {
    const { resultado, escribir } = conTexto("");
    escribir("examen");
    esperar(300);

    escribir("");

    expect(resultado()).toBe("");
  });

  it("al volver a escribir tras borrar, no reaparece la búsqueda anterior", () => {
    const { resultado, escribir } = conTexto("");
    escribir("examen");
    esperar(300);

    escribir("");
    esperar(10);
    escribir("l");

    expect(resultado()).toBe("");
    esperar(300);
    expect(resultado()).toBe("l");
  });
});
