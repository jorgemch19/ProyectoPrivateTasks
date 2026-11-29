// Pruebas de "Dispositivos conectados" en Ajustes (fase 12E), con la app completa.
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { Dispositivo } from "../api/dispositivos";
import { App } from "../App";
import { backendFalso, llamadas, respuestaJson, respuestaVacia } from "../pruebas/backendFalso";
import { pintarConProveedores } from "../pruebas/pintar";

const AHORA = new Date().toISOString();

const ordenador: Dispositivo = {
  id: "ordenador",
  dispositivo:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36",
  creada_en: "2026-11-01T10:00:00Z",
  ultimo_uso: AHORA,
  actual: true,
};
const movil: Dispositivo = {
  id: "movil",
  dispositivo:
    "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36",
  creada_en: "2026-11-10T10:00:00Z",
  ultimo_uso: "2026-11-27T09:00:00Z",
  actual: false,
};
const portatil: Dispositivo = {
  ...movil,
  id: "portatil",
  dispositivo: "Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0",
};

/**
 * Un backend falso con sesión y estos dispositivos. Como el de verdad,
 * DELETE /api/sessions/{id} quita uno y /others deja solo el actual. Con
 * `fallaCerrar`, los DELETE responden 500.
 */
function backendConDispositivos(iniciales: Dispositivo[], { fallaCerrar = false } = {}) {
  let dispositivos = [...iniciales];
  return backendFalso((metodo, url) => {
    if (url === "/api/session") {
      return respuestaJson({ usuario: "yo" });
    }
    if (url.startsWith("/api/sessions")) {
      if (metodo === "DELETE") {
        if (fallaCerrar) {
          return respuestaJson({ detail: "Error" }, 500);
        }
        const id = url.split("/").pop();
        dispositivos = dispositivos.filter((d) =>
          id === "others" ? d.actual : d.id !== id,
        );
        return respuestaVacia();
      }
      return respuestaJson(dispositivos);
    }
    return respuestaJson([]);
  });
}

function pintarAjustes() {
  window.history.replaceState(null, "", "/#ajustes");
  pintarConProveedores(<App />);
}

/** La lista de dispositivos (dentro de la sección "Dispositivos conectados"). */
async function lista() {
  const seccion = await screen.findByRole("region", { name: "Dispositivos conectados" });
  return within(seccion).findByRole("list");
}

describe("Dispositivos conectados", () => {
  it("se ve cada dispositivo con su nombre y su último uso; este, marcado y sin botón", async () => {
    backendConDispositivos([ordenador, movil]);
    pintarAjustes();

    const filas = within(await lista()).getAllByRole("listitem");
    expect(filas).toHaveLength(2);

    expect(filas[0]).toHaveTextContent("Chrome en Windows");
    expect(filas[0]).toHaveTextContent("Este dispositivo");
    expect(filas[0]).toHaveTextContent("Activo ahora");
    expect(within(filas[0]).queryByRole("button")).not.toBeInTheDocument();

    expect(filas[1]).toHaveTextContent("Chrome en Android");
    expect(filas[1]).toHaveTextContent(/Último uso: 27 nov 2026/);
    expect(
      within(filas[1]).getByRole("button", { name: "Cerrar la sesión de Chrome en Android" }),
    ).toBeInTheDocument();
  });

  it("cerrar uno lo quita de la lista y se lo dice al servidor", async () => {
    const fetchFalso = backendConDispositivos([ordenador, movil]);
    const usuario = userEvent.setup();
    pintarAjustes();

    await usuario.click(
      await screen.findByRole("button", { name: "Cerrar la sesión de Chrome en Android" }),
    );

    expect(screen.queryByText("Chrome en Android")).not.toBeInTheDocument();
    expect(llamadas(fetchFalso, "DELETE").map(([url]) => url)).toEqual(["/api/sessions/movil"]);
    expect(await screen.findByText("Solo tienes la sesión iniciada en este dispositivo.")).toBeInTheDocument();
  });

  it("cerrar las demás pide confirmación, con cuántas son, y deja solo este", async () => {
    const fetchFalso = backendConDispositivos([ordenador, movil, portatil]);
    const usuario = userEvent.setup();
    pintarAjustes();

    await usuario.click(await screen.findByRole("button", { name: "Cerrar las demás sesiones" }));

    const ventana = screen.getByRole("alertdialog", { name: "¿Cerrar las demás sesiones?" });
    expect(ventana).toHaveTextContent("Se cerrará la sesión en 2 dispositivos.");
    expect(llamadas(fetchFalso, "DELETE")).toHaveLength(0); // todavía no

    await usuario.click(within(ventana).getByRole("button", { name: "Cerrar sesiones" }));

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(llamadas(fetchFalso, "DELETE").map(([url]) => url)).toEqual(["/api/sessions/others"]);
    const filas = within(await lista()).getAllByRole("listitem");
    expect(filas).toHaveLength(1);
    expect(filas[0]).toHaveTextContent("Este dispositivo");
  });

  it("si cancelas, no se cierra nada", async () => {
    const fetchFalso = backendConDispositivos([ordenador, movil]);
    const usuario = userEvent.setup();
    pintarAjustes();

    await usuario.click(await screen.findByRole("button", { name: "Cerrar las demás sesiones" }));
    await usuario.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(llamadas(fetchFalso, "DELETE")).toHaveLength(0);
    expect(screen.getByText("Chrome en Android")).toBeInTheDocument();
  });

  it("solo con este dispositivo, no hay «Cerrar las demás»", async () => {
    backendConDispositivos([ordenador]);
    pintarAjustes();

    expect(await screen.findByText("Solo tienes la sesión iniciada en este dispositivo.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cerrar las demás sesiones" })).not.toBeInTheDocument();
  });

  it("si el servidor falla, el dispositivo vuelve y sale el aviso con Reintentar", async () => {
    backendConDispositivos([ordenador, movil], { fallaCerrar: true });
    const usuario = userEvent.setup();
    pintarAjustes();

    await usuario.click(
      await screen.findByRole("button", { name: "Cerrar la sesión de Chrome en Android" }),
    );

    const aviso = await screen.findByRole("alert");
    expect(within(aviso).getByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("Chrome en Android")).toBeInTheDocument());
  });
});
