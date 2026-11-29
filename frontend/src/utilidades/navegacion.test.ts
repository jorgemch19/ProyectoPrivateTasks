// Pruebas de la navegación (fase 9): la pantalla, guardada en la dirección.
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { irA, useVista, vistaDe } from "./navegacion";

describe("vistaDe", () => {
  it.each([
    ["", "tareas"],
    ["#", "tareas"],
    ["#favoritas", "favoritas"],
    ["favoritas", "favoritas"],
    ["#calendario", "calendario"],
    ["#tareas", "tareas"],
    ["#algo-que-no-existe", "tareas"],
    ["#Favoritas", "tareas"],
  ])("«%s» es %s", (hash, vista) => {
    expect(vistaDe(hash)).toBe(vista);
  });
});

describe("useVista e irA", () => {
  it("empieza en Tareas, sin «#» en la dirección", () => {
    const { result } = renderHook(() => useVista());

    expect(result.current).toBe("tareas");
    expect(window.location.hash).toBe("");
  });

  it("irA cambia la dirección y la vista", () => {
    const { result } = renderHook(() => useVista());

    act(() => irA("favoritas"));

    expect(window.location.hash).toBe("#favoritas");
    expect(result.current).toBe("favoritas");

    act(() => irA("tareas"));

    expect(window.location.hash).toBe("");
    expect(result.current).toBe("tareas");
  });

  it("al abrir la app con #favoritas, empieza en Favoritas (como al recargar)", () => {
    window.history.replaceState(null, "", "/#favoritas");

    const { result } = renderHook(() => useVista());

    expect(result.current).toBe("favoritas");
  });

  it("Atrás vuelve a la pantalla anterior", async () => {
    const { result } = renderHook(() => useVista());
    act(() => irA("favoritas"));

    // history.back() es asíncrono: avisa con "popstate" un poco después.
    await act(
      () =>
        new Promise<void>((listo) => {
          window.addEventListener("popstate", () => listo(), { once: true });
          window.history.back();
        }),
    );

    expect(result.current).toBe("tareas");
  });

  it("ir a la pantalla en la que ya estás no añade otra entrada al historial", () => {
    // Un "espía": cuenta las llamadas a pushState sin cambiar lo que hace.
    const anadir = vi.spyOn(window.history, "pushState");

    act(() => irA("favoritas"));
    act(() => irA("favoritas"));

    expect(anadir).toHaveBeenCalledTimes(1);
    anadir.mockRestore();
  });
});
