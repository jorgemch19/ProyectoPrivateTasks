// Pruebas del tema (fase 12): cómo se decide claro u oscuro, qué recuerda
// el navegador y cómo sigue al sistema en automático.
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  CLAVE_TEMA,
  aplicarTema,
  recordarTema,
  temaRecordado,
  temaResuelto,
  useTema,
} from "./tema";

/**
 * Un matchMedia de mentira (el navegador de las pruebas no tiene). Dice si
 * el sistema está en oscuro, y `cambiarSistema` simula que el sistema
 * cambia, avisando a quien escucha, como el de verdad.
 */
function sistemaFalso(oscuro: boolean) {
  const oyentes = new Set<() => void>();
  const consulta = {
    get matches() {
      return oscuro;
    },
    addEventListener: (_evento: string, oyente: () => void) => oyentes.add(oyente),
    removeEventListener: (_evento: string, oyente: () => void) => oyentes.delete(oyente),
  };
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => consulta),
  );
  return {
    cambiarSistema(nuevo: boolean) {
      oscuro = nuevo;
      oyentes.forEach((oyente) => oyente());
    },
    oyentes,
  };
}

const temaAplicado = () => document.documentElement.dataset.tema;

describe("temaResuelto", () => {
  it.each([
    ["claro", false, "claro"],
    ["claro", true, "claro"],
    ["oscuro", false, "oscuro"],
    ["oscuro", true, "oscuro"],
    ["automatico", false, "claro"],
    ["automatico", true, "oscuro"],
  ] as const)("%s con el sistema en oscuro = %s → %s", (tema, sistemaOscuro, esperado) => {
    expect(temaResuelto(tema, sistemaOscuro)).toBe(esperado);
  });
});

describe("el tema que recuerda el navegador", () => {
  it("sin nada guardado, automático", () => {
    expect(temaRecordado()).toBe("automatico");
  });

  it("recuerda el último", () => {
    recordarTema("oscuro");

    expect(window.localStorage.getItem(CLAVE_TEMA)).toBe("oscuro");
    expect(temaRecordado()).toBe("oscuro");
  });

  it("si lo guardado no es un tema, automático", () => {
    window.localStorage.setItem(CLAVE_TEMA, "rosa");

    expect(temaRecordado()).toBe("automatico");
  });

  it("si el navegador no deja usar localStorage, automático y sin errores", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("Bloqueado");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("Bloqueado");
    });

    expect(() => recordarTema("oscuro")).not.toThrow();
    expect(temaRecordado()).toBe("automatico");
    vi.restoreAllMocks();
  });
});

describe("aplicarTema", () => {
  it("pone data-tema en <html>", () => {
    sistemaFalso(false);

    aplicarTema("oscuro");
    expect(temaAplicado()).toBe("oscuro");

    aplicarTema("claro");
    expect(temaAplicado()).toBe("claro");
  });

  it("en automático, el del sistema", () => {
    sistemaFalso(true);

    aplicarTema("automatico");

    expect(temaAplicado()).toBe("oscuro");
  });

  it("sin matchMedia, automático es claro", () => {
    aplicarTema("automatico");

    expect(temaAplicado()).toBe("claro");
  });
});

describe("useTema", () => {
  it("aplica el tema y lo recuerda", () => {
    sistemaFalso(false);

    renderHook(() => useTema("oscuro"));

    expect(temaAplicado()).toBe("oscuro");
    expect(temaRecordado()).toBe("oscuro");
  });

  it("en automático, cambia cuando cambia el sistema", () => {
    const sistema = sistemaFalso(false);
    renderHook(() => useTema("automatico"));
    expect(temaAplicado()).toBe("claro");

    act(() => sistema.cambiarSistema(true));
    expect(temaAplicado()).toBe("oscuro");

    act(() => sistema.cambiarSistema(false));
    expect(temaAplicado()).toBe("claro");
  });

  it("con un tema elegido, no hace caso al sistema", () => {
    const sistema = sistemaFalso(false);
    renderHook(() => useTema("claro"));

    act(() => sistema.cambiarSistema(true));

    expect(temaAplicado()).toBe("claro");
    expect(sistema.oyentes.size).toBe(0);
  });

  it("al pasar de automático a otro tema, deja de escuchar al sistema", () => {
    const sistema = sistemaFalso(false);
    const { rerender } = renderHook(({ tema }) => useTema(tema), {
      initialProps: { tema: "automatico" as "automatico" | "oscuro" },
    });
    expect(sistema.oyentes.size).toBe(1);

    rerender({ tema: "oscuro" });

    expect(sistema.oyentes.size).toBe(0);
    expect(temaAplicado()).toBe("oscuro");
  });
});
