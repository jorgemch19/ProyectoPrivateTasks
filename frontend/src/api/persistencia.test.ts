// Pruebas de la copia de los datos en el aparato (fase 14D). IndexedDB no
// existe en el navegador de las pruebas: idb-keyval se sustituye por uno de
// mentira para ver qué se le pide.
import { QueryClient } from "@tanstack/react-query";
import { del } from "idb-keyval";
import { describe, expect, it, vi } from "vitest";

import { CLAVE_COPIA, seGuarda } from "./persistencia";
import { olvidarSesion } from "./sesion";

vi.mock("idb-keyval", () => ({
  get: vi.fn(async () => undefined),
  set: vi.fn(async () => {}),
  del: vi.fn(async () => {}),
}));

/** Una consulta de la caché, con su clave y lo que trajo. */
function consulta(clave: readonly unknown[], datos: unknown, estado: "success" | "error" = "success") {
  const cliente = new QueryClient();
  const nueva = cliente.getQueryCache().build(cliente, { queryKey: clave });
  nueva.setState({ status: estado, data: datos });
  return nueva;
}

describe("Qué se guarda en el aparato", () => {
  it("las listas, las tareas, las favoritas y los ajustes", () => {
    expect(seGuarda(consulta(["listas"], []))).toBe(true);
    expect(seGuarda(consulta(["tareas", "lista-1"], []))).toBe(true);
    expect(seGuarda(consulta(["vistas", "favoritas"], []))).toBe(true);
    expect(seGuarda(consulta(["ajustes"], { tema: "claro" }))).toBe(true);
  });

  it("la sesión, solo si la hay", () => {
    expect(seGuarda(consulta(["sesion"], { usuario: "yo" }))).toBe(true);
    expect(seGuarda(consulta(["sesion"], null))).toBe(false);
  });

  it("ni los dispositivos ni lo que falló sin llegar a traer nada", () => {
    expect(seGuarda(consulta(["dispositivos"], []))).toBe(false);
    expect(seGuarda(consulta(["listas"], undefined, "error"))).toBe(false);
  });

  it("lo que tenía datos aunque la última recarga fallara (sin conexión)", () => {
    // Si no, usar la app sin conexión iría vaciando la copia.
    expect(seGuarda(consulta(["listas"], [], "error"))).toBe(true);
    expect(seGuarda(consulta(["sesion"], { usuario: "yo" }, "error"))).toBe(true);
  });
});

describe("Al cerrar la sesión", () => {
  it("se borra la copia del aparato", async () => {
    olvidarSesion(new QueryClient());

    await vi.waitFor(() => expect(del).toHaveBeenCalledWith(CLAVE_COPIA));
  });
});
