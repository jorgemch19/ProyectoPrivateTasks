// Pruebas de la pantalla Ajustes (fase 12): cómo se llega a ella y el tema.
// Se pinta la app completa (App), porque es App quien aplica el tema.
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { Ajustes } from "../api/ajustes";
import { App } from "../App";
import { backendFalso, llamadas, respuestaJson } from "../pruebas/backendFalso";
import { ajustesDePrueba, listaDePrueba } from "../pruebas/datos";
import { pintarConProveedores } from "../pruebas/pintar";
import { CLAVE_TEMA } from "../utilidades/tema";
import { zonaDelNavegador } from "../utilidades/zona";

/**
 * Un backend falso con sesión, una lista y unos ajustes que se pueden
 * cambiar con PATCH (como el de verdad, solo cambia lo enviado). Con
 * `fallaCambiar`, el PATCH responde 500.
 */
function backendConAjustes(inicial: Partial<Ajustes> = {}, { fallaCambiar = false } = {}) {
  let ajustes = ajustesDePrueba(inicial);
  const fetchFalso = backendFalso(
    (metodo, url, cuerpo) => {
      if (url === "/api/session") {
        return respuestaJson({ usuario: "yo" });
      }
      if (url === "/api/settings") {
        if (metodo === "PATCH") {
          if (fallaCambiar) {
            return respuestaJson({ detail: "Error" }, 500);
          }
          ajustes = { ...ajustes, ...cuerpo };
        }
        return respuestaJson(ajustes);
      }
      if (url === "/api/lists") {
        return respuestaJson([listaDePrueba("lista-1", "Trabajo")]);
      }
      return respuestaJson([]);
    },
    { conAjustes: true },
  );
  return fetchFalso;
}

function irAAjustes() {
  window.history.replaceState(null, "", "/#ajustes");
}

const temaAplicado = () => document.documentElement.dataset.tema;

describe("llegar a Ajustes", () => {
  it("desde el pie del panel, con su dirección y sin buscador", async () => {
    backendConAjustes();
    const usuario = userEvent.setup();
    pintarConProveedores(<App />);

    await usuario.click(await screen.findByRole("button", { name: "Ajustes" }));

    expect(window.location.hash).toBe("#ajustes");
    expect(screen.getByRole("heading", { level: 1, name: "Ajustes" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ajustes" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
  });

  it("al volver a Tareas, el buscador vuelve", async () => {
    backendConAjustes();
    irAAjustes();
    const usuario = userEvent.setup();
    pintarConProveedores(<App />);

    await usuario.click(await screen.findByRole("button", { name: "Tareas" }));

    expect(await screen.findByRole("searchbox")).toBeInTheDocument();
  });
});

describe("tema", () => {
  it("se ve elegido el tema del servidor, y se aplica", async () => {
    backendConAjustes({ tema: "oscuro" });
    irAAjustes();
    pintarConProveedores(<App />);

    const tema = await screen.findByRole("group", { name: "Tema" });
    expect(within(tema).getByRole("radio", { name: "Oscuro" })).toBeChecked();
    expect(within(tema).getByRole("radio", { name: "Claro" })).not.toBeChecked();
    await waitFor(() => expect(temaAplicado()).toBe("oscuro"));
  });

  it("al elegir otro, se aplica al momento, se guarda en el servidor y se recuerda", async () => {
    const fetchFalso = backendConAjustes({ tema: "claro" });
    irAAjustes();
    const usuario = userEvent.setup();
    pintarConProveedores(<App />);

    await usuario.click(await screen.findByRole("radio", { name: "Oscuro" }));

    expect(screen.getByRole("radio", { name: "Oscuro" })).toBeChecked();
    expect(temaAplicado()).toBe("oscuro");
    await waitFor(() => expect(llamadas(fetchFalso, "PATCH")).toHaveLength(1));
    const [url, opciones] = llamadas(fetchFalso, "PATCH")[0];
    expect(url).toBe("/api/settings");
    expect(JSON.parse(opciones?.body as string)).toEqual({ tema: "oscuro" });
    expect(window.localStorage.getItem(CLAVE_TEMA)).toBe("oscuro");
  });

  it("si el servidor falla, vuelve el de antes y sale el aviso con Reintentar", async () => {
    const fetchFalso = backendConAjustes({ tema: "claro" }, { fallaCambiar: true });
    irAAjustes();
    const usuario = userEvent.setup();
    pintarConProveedores(<App />);

    await usuario.click(await screen.findByRole("radio", { name: "Oscuro" }));

    // El aviso de error es un "alert": el lector de pantalla lo lee al momento.
    const aviso = await screen.findByRole("alert");
    await waitFor(() => expect(screen.getByRole("radio", { name: "Claro" })).toBeChecked());
    expect(temaAplicado()).toBe("claro");

    // "Reintentar" vuelve a enviar el mismo cambio.
    await usuario.click(within(aviso).getByRole("button", { name: "Reintentar" }));
    await waitFor(() => expect(llamadas(fetchFalso, "PATCH")).toHaveLength(2));
    expect(JSON.parse(llamadas(fetchFalso, "PATCH")[1][1]?.body as string)).toEqual({
      tema: "oscuro",
    });
  });

  it("antes de entrar, el que recuerda este navegador", async () => {
    window.localStorage.setItem(CLAVE_TEMA, "oscuro");
    backendFalso((_metodo, url) =>
      url === "/api/session"
        ? respuestaJson({ detail: "Sesión no iniciada o caducada" }, 401)
        : respuestaJson([]),
    );
    pintarConProveedores(<App />);

    expect(await screen.findByRole("button", { name: "Entrar" })).toBeInTheDocument();
    expect(temaAplicado()).toBe("oscuro");
  });
});

describe("idioma", () => {
  it("se ve elegido el del servidor, y la app está en ese idioma", async () => {
    backendConAjustes({ idioma: "en" });
    irAAjustes();
    pintarConProveedores(<App />);

    const idioma = await screen.findByRole("group", { name: "Language" });
    expect(within(idioma).getByRole("radio", { name: "English" })).toBeChecked();
    expect(screen.getByRole("heading", { level: 1, name: "Settings" })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("en");
  });

  it("al elegir otro, los textos cambian al momento y se guarda en el servidor", async () => {
    const fetchFalso = backendConAjustes({ idioma: "es" });
    irAAjustes();
    const usuario = userEvent.setup();
    pintarConProveedores(<App />);

    await usuario.click(await screen.findByRole("radio", { name: "English" }));

    expect(screen.getByRole("heading", { level: 1, name: "Settings" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tasks" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "English" })).toBeChecked();
    await waitFor(() => expect(llamadas(fetchFalso, "PATCH")).toHaveLength(1));
    expect(JSON.parse(llamadas(fetchFalso, "PATCH")[0][1]?.body as string)).toEqual({
      idioma: "en",
    });

    // Y de vuelta, con el nombre en su idioma: "Español", también en inglés.
    await usuario.click(screen.getByRole("radio", { name: "Español" }));
    expect(screen.getByRole("heading", { level: 1, name: "Ajustes" })).toBeInTheDocument();
  });

  it("la primera vez (sin elegir), guarda en el servidor el de este navegador", async () => {
    const fetchFalso = backendConAjustes({ idioma: null });
    pintarConProveedores(<App />);

    await waitFor(() => expect(llamadas(fetchFalso, "PATCH")).toHaveLength(1));
    const [url, opciones] = llamadas(fetchFalso, "PATCH")[0];
    expect(url).toBe("/api/settings");
    // El navegador de las pruebas prefiere español (pruebas/preparar.ts).
    expect(JSON.parse(opciones?.body as string)).toEqual({ idioma: "es" });
  });

  it("si ya está elegido, no se envía nada", async () => {
    const fetchFalso = backendConAjustes({ idioma: "en" });
    pintarConProveedores(<App />);

    expect(await screen.findByRole("button", { name: "Settings" })).toBeInTheDocument();
    expect(llamadas(fetchFalso, "PATCH")).toHaveLength(0);
  });

  it("antes de entrar, el que recuerda este navegador", async () => {
    window.localStorage.setItem("private-tasks.idioma", "en");
    backendFalso((_metodo, url) =>
      url === "/api/session"
        ? respuestaJson({ detail: "Sesión no iniciada o caducada" }, 401)
        : respuestaJson([]),
    );
    pintarConProveedores(<App />);

    expect(await screen.findByRole("button", { name: "Sign in" })).toBeInTheDocument();
  });
});

describe("zona horaria", () => {
  /** El desplegable de la zona (su etiqueta solo la oye el lector de pantalla). */
  const desplegable = () => screen.findByRole("combobox", { name: "Zona horaria" });

  it("se ve elegida la del servidor, con su desfase", async () => {
    backendConAjustes({ zona_horaria: "Europe/Madrid" });
    irAAjustes();
    pintarConProveedores(<App />);

    const zona = await desplegable();
    expect(zona).toHaveValue("Europe/Madrid");
    expect(within(zona).getByRole("option", { selected: true })).toHaveTextContent(
      /^Europe\/Madrid \(GMT\+0[12]:00\)$/,
    );
  });

  it("al elegir otra, «hoy» cambia al momento y se guarda en el servidor", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-22T23:30:00Z"));
    const fetchFalso = backendConAjustes({ zona_horaria: "UTC" });
    irAAjustes();
    const usuario = userEvent.setup();
    pintarConProveedores(<App />);
    expect(await screen.findByText(/Ahora allí: Domingo, 22 de noviembre, 23:30/)).toBeInTheDocument();

    await usuario.selectOptions(await desplegable(), "Pacific/Auckland");

    // En Auckland ya es el lunes 23 a las 12:30.
    expect(await screen.findByText(/Ahora allí: Lunes, 23 de noviembre, 12:30/)).toBeInTheDocument();
    await waitFor(() => expect(llamadas(fetchFalso, "PATCH")).toHaveLength(1));
    expect(JSON.parse(llamadas(fetchFalso, "PATCH")[0][1]?.body as string)).toEqual({
      zona_horaria: "Pacific/Auckland",
    });
  });

  it("«Usar la de este dispositivo» pone la del dispositivo, y entonces desaparece", async () => {
    const dispositivo = zonaDelNavegador();
    const otra = dispositivo === "Pacific/Auckland" ? "Europe/Madrid" : "Pacific/Auckland";
    const fetchFalso = backendConAjustes({ zona_horaria: otra });
    irAAjustes();
    const usuario = userEvent.setup();
    pintarConProveedores(<App />);

    await usuario.click(
      await screen.findByRole("button", { name: `Usar la de este dispositivo (${dispositivo})` }),
    );

    expect(await desplegable()).toHaveValue(dispositivo);
    expect(screen.getByText(/Es la de este dispositivo/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Usar la de este dispositivo/ })).not.toBeInTheDocument();
    await waitFor(() => expect(llamadas(fetchFalso, "PATCH")).toHaveLength(1));
    expect(JSON.parse(llamadas(fetchFalso, "PATCH")[0][1]?.body as string)).toEqual({
      zona_horaria: dispositivo,
    });
  });

  it("la primera vez (sin elegir), guarda la de este dispositivo, aparte del idioma", async () => {
    const fetchFalso = backendConAjustes({ idioma: null, zona_horaria: null });
    pintarConProveedores(<App />);

    await waitFor(() => expect(llamadas(fetchFalso, "PATCH")).toHaveLength(2));
    const enviados = llamadas(fetchFalso, "PATCH").map(([, opciones]) =>
      JSON.parse(opciones?.body as string),
    );
    expect(enviados).toEqual([{ idioma: "es" }, { zona_horaria: zonaDelNavegador() }]);
  });
});
