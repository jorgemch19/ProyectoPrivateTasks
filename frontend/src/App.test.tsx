// Pruebas del inicio de sesión en la app completa, con un backend "de mentira"
// que recuerda si hay sesión o no (spec: "Acceso" y apartado 5).
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { App } from "./App";
import {
  backendFalso,
  llamadas,
  respuestaJson,
  respuestaVacia,
} from "./pruebas/backendFalso";
import { listaDePrueba } from "./pruebas/datos";

const lista = listaDePrueba("lista-1", "Trabajo");
const sinSesion = () => respuestaJson({ detail: "Sesión no iniciada o caducada" }, 401);

/**
 * Backend falso con sesión. `alEntrar` decide qué responde POST /session
 * (por defecto, 204 y la sesión queda iniciada).
 */
function backendConSesion(opciones: {
  conSesion: boolean;
  alEntrar?: () => Response;
}) {
  const estado = { conSesion: opciones.conSesion };

  const fetchFalso = backendFalso((metodo, url) => {
    if (url === "/api/session") {
      if (metodo === "POST") {
        const respuesta = opciones.alEntrar?.() ?? respuestaVacia();
        estado.conSesion = respuesta.ok;
        return respuesta;
      }
      if (metodo === "DELETE") {
        estado.conSesion = false;
        return respuestaVacia();
      }
      return estado.conSesion ? respuestaJson({ usuario: "yo" }) : sinSesion();
    }
    // Cualquier otra dirección necesita sesión, como en el backend real.
    if (!estado.conSesion) {
      return sinSesion();
    }
    if (url === "/api/lists") {
      return respuestaJson([lista]);
    }
    return respuestaJson([]); // tareas de la lista
  });

  return { fetchFalso, estado };
}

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

async function escribirCredenciales(contrasena = "buena") {
  await userEvent.type(await screen.findByLabelText("Usuario"), "yo");
  await userEvent.type(screen.getByLabelText("Contraseña"), contrasena);
  await userEvent.click(screen.getByRole("button", { name: "Entrar" }));
}

describe("Inicio de sesión", () => {
  it("sin sesión, se ve la pantalla de inicio de sesión y no las tareas", async () => {
    backendConSesion({ conSesion: false });
    pintarApp();

    expect(await screen.findByLabelText("Usuario")).toBeInTheDocument();
    expect(screen.getByLabelText("Contraseña")).toHaveAttribute("type", "password");
    expect(screen.queryByRole("heading", { name: "Trabajo" })).not.toBeInTheDocument();
  });

  it("al entrar se envían usuario y contraseña y se ven las listas", async () => {
    const { fetchFalso } = backendConSesion({ conSesion: false });
    pintarApp();

    await escribirCredenciales("mi contraseña");

    expect(await screen.findByRole("heading", { name: "Trabajo" })).toBeInTheDocument();
    const [, opciones] = llamadas(fetchFalso, "POST")[0];
    expect(JSON.parse(opciones?.body as string)).toEqual({
      usuario: "yo",
      contrasena: "mi contraseña",
    });
  });

  it("usuario o contraseña incorrectos: mensaje y contraseña vacía", async () => {
    backendConSesion({
      conSesion: false,
      alEntrar: () => respuestaJson({ detail: "incorrectos" }, 401),
    });
    pintarApp();

    await escribirCredenciales("mala");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Usuario o contraseña incorrectos",
    );
    expect(screen.getByLabelText("Contraseña")).toHaveValue("");
    expect(screen.getByLabelText("Usuario")).toHaveValue("yo");
  });

  it("demasiados intentos: mensaje de esperar un minuto", async () => {
    backendConSesion({
      conSesion: false,
      alEntrar: () => respuestaJson({ detail: "bloqueado" }, 429),
    });
    pintarApp();

    await escribirCredenciales();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Demasiados intentos. Prueba de nuevo en un minuto",
    );
  });

  it("no envía nada si falta el usuario o la contraseña", async () => {
    const { fetchFalso } = backendConSesion({ conSesion: false });
    pintarApp();

    await userEvent.type(await screen.findByLabelText("Usuario"), "yo");
    await userEvent.click(screen.getByRole("button", { name: "Entrar" }));

    expect(llamadas(fetchFalso, "POST")).toHaveLength(0);
  });
});

describe("Sesión caducada", () => {
  it("vuelve al inicio de sesión con su mensaje y, al entrar, a donde estaba", async () => {
    const { estado } = backendConSesion({ conSesion: true });
    pintarApp();
    await screen.findByRole("heading", { name: "Trabajo" });

    // La sesión caduca mientras la app está abierta y añado una tarea.
    estado.conSesion = false;
    await userEvent.type(screen.getByLabelText("Añadir tarea"), "Comprar pan{Enter}");

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Tu sesión ha caducado",
    );
    expect(screen.queryByRole("heading", { name: "Trabajo" })).not.toBeInTheDocument();
    // No sale el aviso de "No se ha podido guardar": el problema era la sesión.
    expect(screen.queryByText("No se ha podido guardar el cambio")).not.toBeInTheDocument();

    await escribirCredenciales();

    expect(await screen.findByRole("heading", { name: "Trabajo" })).toBeInTheDocument();
  });
});

describe("Cerrar sesión", () => {
  it("cierra la sesión en el servidor y vuelve al inicio de sesión", async () => {
    const { fetchFalso } = backendConSesion({ conSesion: true });
    pintarApp();
    await screen.findByRole("heading", { name: "Trabajo" });

    await userEvent.click(screen.getByRole("button", { name: "Cerrar sesión" }));

    expect(await screen.findByLabelText("Usuario")).toBeInTheDocument();
    expect(llamadas(fetchFalso, "DELETE")).toHaveLength(1);
    expect(screen.queryByRole("heading", { name: "Trabajo" })).not.toBeInTheDocument();
    // Al cerrar a propósito no se dice que haya caducado.
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("al volver a entrar después de cerrar, se piden los datos de nuevo", async () => {
    const { fetchFalso } = backendConSesion({ conSesion: true });
    pintarApp();
    await screen.findByRole("heading", { name: "Trabajo" });
    await userEvent.click(screen.getByRole("button", { name: "Cerrar sesión" }));

    await escribirCredenciales();

    expect(await screen.findByRole("heading", { name: "Trabajo" })).toBeInTheDocument();
    await waitFor(() =>
      expect(
        fetchFalso.mock.calls.filter(([url]) => url === "/api/lists"),
      ).toHaveLength(2),
    );
  });
});
