// Pruebas del selector de icono y color (fase 8): se abre desde el menú ⋮ de
// la lista, guarda cada elección al momento y se maneja con el teclado.
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { Lista } from "../api/listas";
import { PantallaTareas } from "../pantallas/PantallaTareas";
import { backendFalso, llamadas, respuestaJson } from "../pruebas/backendFalso";
import { listaDePrueba } from "../pruebas/datos";
import { pintarConProveedores } from "../pruebas/pintar";
import { ICONOS } from "../utilidades/iconos";

/** Una sola lista, "Casa", con el icono y el color por defecto. */
function backendConUnaLista() {
  const lista: Lista = listaDePrueba("casa", "Casa");
  return backendFalso((_metodo, url, cuerpo) => {
    if (url === "/api/lists") {
      return respuestaJson([lista]);
    }
    if (url.endsWith("/tasks")) {
      return respuestaJson([]);
    }
    // PATCH /api/lists/casa
    Object.assign(lista, cuerpo);
    return respuestaJson(lista);
  });
}

/** Abre el selector desde el menú ⋮ de "Casa" y devuelve la ventana. */
async function abrirSelector() {
  await userEvent.click(
    await screen.findByRole("button", { name: "Opciones de la lista «Casa»" }),
  );
  await userEvent.click(screen.getByRole("menuitem", { name: "Icono y color" }));
  return screen.getByRole("dialog", { name: "Icono y color de «Casa»" });
}

/** Lo que se ha enviado en cada PATCH. */
function cambiosEnviados(fetchFalso: ReturnType<typeof backendFalso>) {
  return llamadas(fetchFalso, "PATCH").map(([, opciones]) =>
    JSON.parse(opciones?.body as string),
  );
}

describe("Selector de icono y color", () => {
  it("se abre desde el menú de la lista con el foco en el buscador", async () => {
    backendConUnaLista();
    pintarConProveedores(<PantallaTareas />);

    const ventana = await abrirSelector();

    expect(within(ventana).getByRole("searchbox", { name: "Buscar icono" })).toHaveFocus();
    // Todos los iconos, y marcados el icono y el color que tiene la lista.
    const iconos = within(ventana).getByRole("group", { name: "Iconos" });
    expect(within(iconos).getAllByRole("button")).toHaveLength(ICONOS.length);
    expect(within(iconos).getByRole("button", { name: "lista" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(within(ventana).getByRole("button", { name: "Azul" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("buscar «casa» y pulsar el icono lo guarda al momento", async () => {
    const fetchFalso = backendConUnaLista();
    pintarConProveedores(<PantallaTareas />);
    const ventana = await abrirSelector();

    await userEvent.type(within(ventana).getByRole("searchbox"), "casa");
    const iconos = within(ventana).getByRole("group", { name: "Iconos" });
    await userEvent.click(within(iconos).getByRole("button", { name: "casa" }));

    // La ventana sigue abierta, con el icono nuevo marcado.
    expect(within(iconos).getByRole("button", { name: "casa" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await waitFor(() => expect(cambiosEnviados(fetchFalso)).toEqual([{ icono: "house" }]));
  });

  it("elegir un color lo guarda al momento", async () => {
    const fetchFalso = backendConUnaLista();
    pintarConProveedores(<PantallaTareas />);
    const ventana = await abrirSelector();

    await userEvent.click(within(ventana).getByRole("button", { name: "Verde" }));

    expect(within(ventana).getByRole("button", { name: "Verde" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(within(ventana).getByRole("button", { name: "Azul" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await waitFor(() => expect(cambiosEnviados(fetchFalso)).toEqual([{ color: "verde" }]));
  });

  it("volver a elegir lo que ya tiene no envía nada", async () => {
    const fetchFalso = backendConUnaLista();
    pintarConProveedores(<PantallaTareas />);
    const ventana = await abrirSelector();

    await userEvent.click(within(ventana).getByRole("button", { name: "Azul" }));
    await userEvent.click(
      within(within(ventana).getByRole("group", { name: "Iconos" })).getByRole("button", {
        name: "lista",
      }),
    );

    expect(llamadas(fetchFalso, "PATCH")).toHaveLength(0);
  });

  it("Intro en el buscador elige el primer icono que se ve", async () => {
    const fetchFalso = backendConUnaLista();
    pintarConProveedores(<PantallaTareas />);
    const ventana = await abrirSelector();

    await userEvent.type(within(ventana).getByRole("searchbox"), "universidad{Enter}");

    await waitFor(() =>
      expect(cambiosEnviados(fetchFalso)).toEqual([{ icono: "graduation-cap" }]),
    );
    // Intro no cierra la ventana.
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("si no hay iconos con lo buscado, lo dice", async () => {
    backendConUnaLista();
    pintarConProveedores(<PantallaTareas />);
    const ventana = await abrirSelector();

    await userEvent.type(within(ventana).getByRole("searchbox"), "zzzz");

    expect(within(ventana).getByText("No hay iconos con «zzzz»")).toBeInTheDocument();
  });

  it("la rejilla es una sola parada de Tab, y dentro se va con las flechas", async () => {
    backendConUnaLista();
    pintarConProveedores(<PantallaTareas />);
    await abrirSelector();

    // Del buscador, Tab lleva al icono elegido (el primero, "lista").
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "lista" })).toHaveFocus();
    // → el siguiente; ↓ el de la fila de abajo (8 por fila).
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("button", { name: ICONOS[1].etiqueta })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("button", { name: ICONOS[9].etiqueta })).toHaveFocus();
    // Un Tab más sale de la rejilla, al botón Hecho.
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Hecho" })).toHaveFocus();
  });

  it("Tab no sale de la ventana", async () => {
    backendConUnaLista();
    pintarConProveedores(<PantallaTareas />);
    await abrirSelector();

    screen.getByRole("button", { name: "Hecho" }).focus();
    await userEvent.tab();
    // Vuelve al principio: el primer color.
    expect(screen.getByRole("button", { name: "Azul" })).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(screen.getByRole("button", { name: "Hecho" })).toHaveFocus();
  });

  it("«Hecho» y Escape cierran la ventana", async () => {
    backendConUnaLista();
    pintarConProveedores(<PantallaTareas />);

    await abrirSelector();
    await userEvent.click(screen.getByRole("button", { name: "Hecho" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await abrirSelector();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
