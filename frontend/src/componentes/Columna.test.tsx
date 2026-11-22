// Pruebas de una columna, con un backend "de mentira":
// se sustituye fetch por una función que responde lo que cada prueba necesita.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { Tarea } from "../api/tareas";
import { ProveedorAvisos } from "./Aviso";
import { Columna } from "./Columna";

const lista = { id: "lista-1", nombre: "Trabajo", posicion: 0 };

const pendiente: Tarea = {
  id: "tarea-1",
  lista_id: lista.id,
  titulo: "Preparar examen",
  completada: false,
  completada_en: null,
  posicion: 0,
};

function respuestaJson(datos: unknown, estado = 200) {
  return new Response(JSON.stringify(datos), {
    status: estado,
    headers: { "Content-Type": "application/json" },
  });
}

/**
 * Instala un fetch falso. `responder` recibe el método y la dirección
 * y devuelve la respuesta del "backend".
 */
function backendFalso(responder: (metodo: string, url: string) => Response) {
  const fetchFalso = vi.fn(async (url: string, opciones?: RequestInit) =>
    responder(opciones?.method ?? "GET", url),
  );
  vi.stubGlobal("fetch", fetchFalso);
  return fetchFalso;
}

/** Las llamadas a fetch con un método concreto. */
function llamadas(fetchFalso: ReturnType<typeof backendFalso>, metodo: string) {
  return fetchFalso.mock.calls.filter(([, opciones]) => opciones?.method === metodo);
}

function pintarColumna() {
  const clienteQuery = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={clienteQuery}>
      <ProveedorAvisos>
        <Columna lista={lista} />
      </ProveedorAvisos>
    </QueryClientProvider>,
  );
}

describe("Columna", () => {
  it("no crea una tarea con el título vacío", async () => {
    const fetchFalso = backendFalso(() => respuestaJson([]));
    pintarColumna();
    await screen.findByText("No hay tareas");

    await userEvent.type(screen.getByLabelText("Añadir tarea"), "   {Enter}");

    expect(llamadas(fetchFalso, "POST")).toHaveLength(0);
  });

  it("crea una tarea al pulsar Intro y vacía el campo", async () => {
    const fetchFalso = backendFalso((metodo) =>
      metodo === "POST"
        ? respuestaJson({ ...pendiente, titulo: "Comprar pan" }, 201)
        : respuestaJson([]),
    );
    pintarColumna();
    const campo = screen.getByLabelText("Añadir tarea");

    await userEvent.type(campo, "  Comprar pan {Enter}");

    await waitFor(() => expect(llamadas(fetchFalso, "POST")).toHaveLength(1));
    const [url, opciones] = llamadas(fetchFalso, "POST")[0];
    expect(url).toBe("/api/tasks");
    expect(JSON.parse(opciones?.body as string)).toEqual({
      lista_id: lista.id,
      titulo: "Comprar pan",
    });
    expect(campo).toHaveValue("");
  });

  it("si no se puede guardar, vuelve atrás y avisa con Reintentar", async () => {
    const fetchFalso = backendFalso((metodo) =>
      metodo === "PATCH" ? respuestaJson({ detail: "error" }, 500) : respuestaJson([pendiente]),
    );
    pintarColumna();
    const casilla = await screen.findByRole("checkbox", {
      name: "Marcar «Preparar examen» como hecha",
    });

    await userEvent.click(casilla);

    // Sale el aviso y la tarea vuelve a estar pendiente.
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se ha podido guardar el cambio",
    );
    expect(
      screen.getByRole("checkbox", { name: "Marcar «Preparar examen» como hecha" }),
    ).not.toBeChecked();

    // "Reintentar" vuelve a enviar el mismo cambio.
    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    await waitFor(() => expect(llamadas(fetchFalso, "PATCH")).toHaveLength(2));
    expect(JSON.parse(llamadas(fetchFalso, "PATCH")[1][1]?.body as string)).toEqual({
      completada: true,
    });
  });

  it("al eliminar, la tarea desaparece al instante", async () => {
    let borrada = false;
    backendFalso((metodo) => {
      if (metodo === "DELETE") {
        borrada = true;
        return new Response(null, { status: 204 });
      }
      return respuestaJson(borrada ? [] : [pendiente]);
    });
    pintarColumna();
    await screen.findByText("Preparar examen");

    await userEvent.click(
      screen.getByRole("button", { name: "Eliminar «Preparar examen»" }),
    );

    await waitFor(() =>
      expect(screen.queryByText("Preparar examen")).not.toBeInTheDocument(),
    );
  });
});
