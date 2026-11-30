// Pruebas de "¿hay conexión con el servidor?" (fase 14D).
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { peticion } from "./cliente";
import { hayConexion, useSinConexion } from "./conexion";

/** Finge que el aparato tiene (o no) red. */
function conRed(hay: boolean) {
  return vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(hay);
}

/** Una petición que no comprueba el resultado (puede fallar). */
async function pedir() {
  await peticion("GET", "/lists").catch(() => {});
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Conexión con el servidor", () => {
  it("al empezar, con conexión", () => {
    expect(hayConexion()).toBe(true);
  });

  it("si fetch falla (no llegó al servidor), sin conexión; al volver a llegar, con conexión", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await pedir();
    expect(hayConexion()).toBe(false);

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("[]", { status: 200 })));
    await pedir();
    expect(hayConexion()).toBe(true);
  });

  it.each([502, 503, 504])("si la puerta responde %i (el backend no está), sin conexión", async (estado) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: estado })));
    await pedir();
    expect(hayConexion()).toBe(false);
  });

  it.each([401, 404, 409, 500])("con un %i, el servidor ha contestado: con conexión", async (estado) => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await pedir();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: estado })));
    await pedir();
    expect(hayConexion()).toBe(true);
  });

  it("sin red en el aparato, sin conexión", () => {
    conRed(false);
    expect(hayConexion()).toBe(false);
  });

  it("useSinConexion se entera al perder y recuperar la red", () => {
    const red = conRed(true);
    const { result } = renderHook(() => useSinConexion());
    expect(result.current).toBe(false);

    red.mockReturnValue(false);
    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    expect(result.current).toBe(true);

    red.mockReturnValue(true);
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(result.current).toBe(false);
  });

  it("useSinConexion se entera cuando una petición no llega", async () => {
    const { result } = renderHook(() => useSinConexion());
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    await act(pedir);

    expect(result.current).toBe(true);
  });
});
