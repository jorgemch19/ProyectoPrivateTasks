// Pruebas de "sin conexión" (fase 14D; spec, apartado 5):
// - Servidor inaccesible y nada guardado: pantalla completa con Reintentar.
// - Sin conexión, con las tareas a la vista: aviso y solo lectura.
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Tarea } from "../api/tareas";
import { App } from "../App";
import { backendFalso, respuestaJson } from "../pruebas/backendFalso";
import { listaDePrueba, tareaDePrueba } from "../pruebas/datos";
import { pintarConProveedores } from "../pruebas/pintar";
import { PantallaTareas } from "./PantallaTareas";

function pintarApp() {
  const clienteQuery = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={clienteQuery}>
      <App />
    </QueryClientProvider>,
  );
}

/** Una lista con una tarea pendiente y otra completada. */
function backendConTareas() {
  const tareas: Tarea[] = [
    tareaDePrueba("Informe", { lista_id: "lista-1" }),
    tareaDePrueba("Llamar", { lista_id: "lista-1", completada: true }),
  ];
  return backendFalso((_metodo, url) => {
    if (url === "/api/session") {
      return respuestaJson({ usuario: "yo" });
    }
    if (url === "/api/lists") {
      return respuestaJson([listaDePrueba("lista-1", "Trabajo")]);
    }
    return respuestaJson(tareas);
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  onlineManager.setOnline(true);
});

describe("Servidor inaccesible y nada guardado", () => {
  it("si el servidor no contesta, pantalla completa; Reintentar vuelve a preguntar", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    pintarApp();

    expect(
      await screen.findByRole("heading", { name: "No se puede conectar con el servidor" }),
    ).toBeInTheDocument();

    // El servidor vuelve: al reintentar, entra en la app.
    backendConTareas();
    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(await screen.findByRole("heading", { name: "Tareas" })).toBeInTheDocument();
  });

  it("si la puerta dice que el backend no está (503), también", async () => {
    backendFalso(() => respuestaJson({}, 503));
    pintarApp();

    expect(
      await screen.findByRole("heading", { name: "No se puede conectar con el servidor" }),
    ).toBeInTheDocument();
  });

  it("sin red en el aparato, no se queda «Cargando…»: pantalla completa", async () => {
    // Sin red, TanStack Query deja la pregunta "en pausa" hasta que vuelva.
    onlineManager.setOnline(false);
    const fetchFalso = backendConTareas();
    pintarApp();

    expect(
      await screen.findByRole("heading", { name: "No se puede conectar con el servidor" }),
    ).toBeInTheDocument();
    expect(fetchFalso).not.toHaveBeenCalled();
  });
});

describe("Sin conexión, con las tareas a la vista", () => {
  /** Pinta Tareas y, cuando ya se ven, el aparato se queda sin red. */
  async function pintarSinRed() {
    backendConTareas();
    pintarConProveedores(<PantallaTareas />);
    await screen.findByRole("button", { name: "Abrir «Informe»" });
    const red = vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    window.dispatchEvent(new Event("offline"));
    return red;
  }

  it("sale el aviso «Sin conexión»", async () => {
    await pintarSinRed();

    expect(await screen.findByText("Sin conexión")).toBeInTheDocument();
    expect(screen.getByText(/Solo puedes ver tus tareas/)).toBeInTheDocument();
  });

  it("no se puede añadir, completar, marcar favorita ni abrir el menú ⋮ de una tarea", async () => {
    await pintarSinRed();
    await screen.findByText("Sin conexión");

    expect(screen.queryByRole("textbox", { name: "Añadir tarea" })).not.toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Marcar «Informe» como hecha" })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Marcar «Informe» como favorita" }),
    ).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: "Más opciones de «Informe»" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Opciones de la lista «Trabajo»" }),
    ).not.toBeInTheDocument();
  });

  it("en el panel, sin «Nueva lista»; el ojo y «Cerrar sesión», desactivados", async () => {
    await pintarSinRed();
    await screen.findByText("Sin conexión");

    expect(screen.queryByRole("button", { name: "Nueva lista" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ocultar «Trabajo»" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cerrar sesión" })).toBeDisabled();
  });

  it("se sigue pudiendo leer: Completadas se abre y la tarea se despliega sin poder cambiarla", async () => {
    await pintarSinRed();
    await screen.findByText("Sin conexión");

    await userEvent.click(screen.getByRole("button", { name: "Completadas (1)" }));
    expect(screen.getByRole("button", { name: "Abrir «Llamar»" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Abrir «Informe»" }));
    const titulo = screen.getByRole("textbox", { name: "Título" });
    expect(titulo).toHaveAttribute("readonly");
    expect(screen.queryByRole("textbox", { name: "Añadir subtarea" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mañana" })).not.toBeInTheDocument();
  });

  it("al volver la red, el aviso se va y se puede editar otra vez", async () => {
    const red = await pintarSinRed();
    await screen.findByText("Sin conexión");

    red.mockReturnValue(true);
    window.dispatchEvent(new Event("online"));

    expect(await screen.findByRole("textbox", { name: "Añadir tarea" })).toBeInTheDocument();
    expect(screen.queryByText("Sin conexión")).not.toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: "Trabajo" })).getByRole("checkbox", {
        name: "Marcar «Informe» como hecha",
      }),
    ).toBeEnabled();
  });
});
