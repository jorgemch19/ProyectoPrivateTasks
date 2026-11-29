// Pruebas de la búsqueda (fase 9C): el campo "Buscar tareas" de la cabecera
// y sus resultados.
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { Lista } from "../api/listas";
import type { Tarea } from "../api/tareas";
import type { TareaEncontrada } from "../api/vistas";
import { PantallaTareas } from "./PantallaTareas";
import { backendFalso, llamadas, respuestaJson } from "../pruebas/backendFalso";
import { listaDePrueba, tareaDePrueba } from "../pruebas/datos";
import { pintarConProveedores } from "../pruebas/pintar";

/** Sin tildes y en minúsculas, como unaccent + ILIKE en el backend. */
function normalizar(texto: string) {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

/**
 * Un backend falso con tres listas:
 * - "Universidad" (visible): "Examen de Ética" (con la subtarea "Repasar
 *   ética") y "Artículo".
 * - "Trabajo" (visible): "Informe ético" (completada).
 * - "Compras" (oculta): "Leche" y "Ética del consumo".
 *
 * Como el de verdad, GET /api/tasks/search?q=… devuelve las tareas cuyo
 * título contiene el texto, sin mirar mayúsculas ni tildes: primero las
 * pendientes, en el orden de las listas; después las completadas, la más
 * reciente primero. PATCH cambia la tarea.
 */
function backendConBusqueda() {
  const listas: Lista[] = [
    listaDePrueba("universidad", "Universidad", 0, "manual", { icono: "graduation-cap" }),
    listaDePrueba("trabajo", "Trabajo", 1, "manual", { color: "morado" }),
    listaDePrueba("compras", "Compras", 2, "manual", { color: "gris", visible: false }),
  ];
  const tareas: Tarea[] = [
    tareaDePrueba("Examen de Ética", { id: "examen", lista_id: "universidad" }),
    tareaDePrueba("Repasar ética", {
      id: "repasar",
      lista_id: "universidad",
      tarea_padre_id: "examen",
    }),
    tareaDePrueba("Artículo", { id: "articulo", lista_id: "universidad", posicion: 1 }),
    tareaDePrueba("Informe ético", {
      id: "informe",
      lista_id: "trabajo",
      completada: true,
      completada_en: "2026-11-25T10:00:00Z",
    }),
    tareaDePrueba("Leche", { id: "leche", lista_id: "compras" }),
    tareaDePrueba("Ética del consumo", { id: "consumo", lista_id: "compras", posicion: 1 }),
  ];
  const posicionLista = (tarea: Tarea) =>
    listas.find((lista) => lista.id === tarea.lista_id)!.posicion;

  function buscar(texto: string): TareaEncontrada[] {
    return tareas
      .filter((tarea) => normalizar(tarea.titulo).includes(normalizar(texto)))
      .sort(
        (a, b) =>
          Number(a.completada) - Number(b.completada) ||
          (b.completada_en ?? "").localeCompare(a.completada_en ?? "") ||
          posicionLista(a) - posicionLista(b) ||
          a.posicion - b.posicion,
      )
      .map((tarea) => ({
        ...tarea,
        padre_titulo: tareas.find((otra) => otra.id === tarea.tarea_padre_id)?.titulo ?? null,
      }));
  }

  return backendFalso((metodo, url, cuerpo) => {
    if (url === "/api/lists") {
      return respuestaJson(listas);
    }
    if (url.startsWith("/api/tasks/search?")) {
      // searchParams ya deshace encodeURIComponent: "100%25" → "100%".
      const texto = new URL(url, "http://localhost").searchParams.get("q") ?? "";
      return respuestaJson(buscar(texto));
    }
    const [, , recurso, id, accion] = url.split("/");
    if (recurso === "lists" && accion === "tasks") {
      return respuestaJson(tareas.filter((tarea) => tarea.lista_id === id));
    }
    if (recurso === "tasks" && metodo === "PATCH") {
      const tarea = tareas.find((otra) => otra.id === id)!;
      Object.assign(tarea, cuerpo);
      if (cuerpo.completada !== undefined) {
        tarea.completada_en = cuerpo.completada ? "2026-11-29T10:00:00Z" : null;
      }
      return respuestaJson(tarea);
    }
    return respuestaJson({ detail: "no existe" }, 404);
  });
}

/** El campo "Buscar tareas". */
function buscador() {
  return screen.getByRole("searchbox", { name: "Buscar tareas" });
}

/** Pinta la pantalla y espera a que se vean las columnas. */
async function pintar() {
  const fetchFalso = backendConBusqueda();
  pintarConProveedores(<PantallaTareas />);
  await screen.findByRole("heading", { level: 2, name: "Universidad" });
  return fetchFalso;
}

/** Escribe en el buscador y espera a que salgan los resultados. */
async function buscar(texto: string) {
  await userEvent.type(buscador(), texto);
  await screen.findByRole("region", { name: "Resultados de la búsqueda" });
}

/** Los resultados (la tarjeta con las tareas encontradas). */
function resultados() {
  return within(screen.getByRole("region", { name: "Resultados de la búsqueda" }));
}

/** Los títulos de los resultados pendientes, de arriba abajo. */
function titulosPendientes() {
  const pendientes = screen
    .getByRole("region", { name: "Resultados de la búsqueda" })
    .querySelector("ul")!;
  return [...pendientes.querySelectorAll(":scope > li .tarea__titulo")].map(
    (titulo) => titulo.textContent,
  );
}

/** Las búsquedas que se han pedido al servidor. */
function busquedasPedidas(fetchFalso: ReturnType<typeof backendFalso>) {
  return llamadas(fetchFalso, "GET")
    .map(([url]) => String(url))
    .filter((url) => url.startsWith("/api/tasks/search"));
}

describe("Buscador", () => {
  it("está en la cabecera, vacío", async () => {
    await pintar();

    expect(screen.getByRole("search")).toContainElement(buscador());
    expect(buscador()).toHaveValue("");
    expect(screen.queryByRole("button", { name: "Borrar la búsqueda" })).not.toBeInTheDocument();
  });

  it("espera a que dejes de escribir: una sola petición, no una por letra", async () => {
    const fetchFalso = await pintar();

    await userEvent.type(buscador(), "etica");

    // Justo después de la última tecla, todavía no ha preguntado.
    expect(busquedasPedidas(fetchFalso)).toEqual([]);
    expect(screen.getByRole("heading", { level: 1, name: "Tareas" })).toBeInTheDocument();

    await screen.findByRole("heading", { level: 1, name: "Resultados para «etica»" });
    expect(busquedasPedidas(fetchFalso)).toEqual(["/api/tasks/search?q=etica"]);
  });

  it("solo con espacios no busca", async () => {
    const fetchFalso = await pintar();

    await userEvent.type(buscador(), "   ");
    await act(() => new Promise((listo) => setTimeout(listo, 400)));

    expect(busquedasPedidas(fetchFalso)).toEqual([]);
    expect(screen.getByRole("heading", { level: 2, name: "Universidad" })).toBeInTheDocument();
  });

  it("los símbolos viajan sin romper la dirección", async () => {
    const fetchFalso = await pintar();

    await buscar("100% & más");

    expect(busquedasPedidas(fetchFalso)).toEqual([
      "/api/tasks/search?q=100%25%20%26%20m%C3%A1s",
    ]);
  });

  it("mientras salen los resultados, sigues escribiendo en el buscador", async () => {
    await pintar();

    await buscar("etica");

    expect(buscador()).toHaveFocus();
    await userEvent.type(buscador(), " del");
    expect(
      await screen.findByRole("heading", { level: 1, name: "Resultados para «etica del»" }),
    ).toBeInTheDocument();
    // El título cambia en cuanto dejas de teclear; los resultados, cuando
    // responde el servidor (hasta entonces se ven los anteriores).
    await waitFor(() => expect(titulosPendientes()).toEqual(["Ética del consumo"]));
    expect(screen.getByText("1 tarea encontrada")).toBeInTheDocument();
  });
});

describe("Resultados", () => {
  it("sustituyen a las columnas, sin mirar mayúsculas ni tildes", async () => {
    await pintar();

    await buscar("ETICA");

    expect(screen.queryByRole("heading", { level: 2 })).not.toBeInTheDocument();
    expect(screen.getByText("3 tareas encontradas")).toBeInTheDocument();
    // En el orden de las listas; "Ética del consumo" es de Compras (oculta).
    expect(titulosPendientes()).toEqual(["Examen de Ética", "Repasar ética", "Ética del consumo"]);
    // Desde los resultados no se crean tareas.
    expect(screen.queryByRole("textbox", { name: "Añadir tarea" })).not.toBeInTheDocument();
  });

  it("cada resultado dice de qué lista es; una subtarea, de qué tarea", async () => {
    await pintar();

    await buscar("etica");

    expect(
      resultados().getByRole("button", { name: "Abrir «Ética del consumo», de la lista «Compras»" }),
    ).toHaveTextContent("Compras");
    expect(
      resultados().getByRole("button", {
        name: "Abrir «Examen de Ética», de la lista «Universidad»",
      }),
    ).toBeInTheDocument();
    expect(resultados().getByText("de: Examen de Ética")).toBeInTheDocument();
  });

  it("las completadas van en «Completadas (n)», abierta", async () => {
    await pintar();

    await buscar("etico");

    expect(resultados().getByRole("button", { name: "Completadas (1)" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(resultados().getByText("Informe ético")).toBeInTheDocument();
  });

  it("sin resultados, un mensaje con su ilustración", async () => {
    await pintar();

    await buscar("xyz");

    expect(resultados().getByText("Ninguna tarea contiene «xyz»")).toBeInTheDocument();
    expect(screen.getByText("Ninguna tarea encontrada")).toBeInTheDocument();
  });

  it("se puede completar una tarea desde los resultados", async () => {
    const fetchFalso = await pintar();
    await buscar("etica");

    await userEvent.click(
      resultados().getByRole("checkbox", { name: "Marcar «Ética del consumo» como hecha" }),
    );

    expect(titulosPendientes()).toEqual(["Examen de Ética", "Repasar ética"]);
    expect(resultados().getByRole("button", { name: "Completadas (1)" })).toBeInTheDocument();
    expect(resultados().getByText("Ética del consumo")).toBeInTheDocument();
    await waitFor(() => expect(llamadas(fetchFalso, "PATCH")).toHaveLength(1));
    const [url, opciones] = llamadas(fetchFalso, "PATCH")[0];
    expect(url).toBe("/api/tasks/consumo");
    expect(JSON.parse(opciones?.body as string)).toEqual({ completada: true });
  });
});

describe("Volver de la búsqueda", () => {
  it("con la X: se borra el texto, vuelven las columnas y el cursor sigue en el buscador", async () => {
    await pintar();
    await buscar("etica");

    await userEvent.click(screen.getByRole("button", { name: "Borrar la búsqueda" }));

    expect(buscador()).toHaveValue("");
    expect(buscador()).toHaveFocus();
    expect(screen.getByRole("heading", { level: 2, name: "Universidad" })).toBeInTheDocument();
  });

  it("con Escape", async () => {
    await pintar();
    await buscar("etica");

    await userEvent.keyboard("{Escape}");

    expect(buscador()).toHaveValue("");
    expect(screen.getByRole("heading", { level: 1, name: "Tareas" })).toBeInTheDocument();
  });

  it("desde Favoritas, la X te devuelve a Favoritas", async () => {
    window.history.replaceState(null, "", "/#favoritas");
    backendConBusqueda();
    pintarConProveedores(<PantallaTareas />);
    await screen.findByRole("region", { name: "Favoritas" });

    await buscar("leche");
    expect(titulosPendientes()).toEqual(["Leche"]);

    await userEvent.click(screen.getByRole("button", { name: "Borrar la búsqueda" }));

    expect(screen.getByRole("heading", { level: 1, name: "Favoritas" })).toBeInTheDocument();
  });

  it("al pulsar una pantalla en el panel, se borra la búsqueda", async () => {
    await pintar();
    await buscar("etica");

    const pantallas = within(screen.getByRole("navigation", { name: "Pantallas" }));
    await userEvent.click(pantallas.getByRole("button", { name: "Tareas" }));

    expect(buscador()).toHaveValue("");
    expect(screen.getByRole("heading", { level: 2, name: "Universidad" })).toBeInTheDocument();
  });

  it("con Atrás, se vuelve a la pantalla anterior sin la búsqueda", async () => {
    await pintar();
    const pantallas = within(screen.getByRole("navigation", { name: "Pantallas" }));
    await userEvent.click(pantallas.getByRole("button", { name: /Favoritas/ }));
    await buscar("leche");

    await act(
      () =>
        new Promise<void>((listo) => {
          window.addEventListener("popstate", () => listo(), { once: true });
          window.history.back();
        }),
    );

    expect(buscador()).toHaveValue("");
    expect(
      await screen.findByRole("heading", { level: 2, name: "Universidad" }),
    ).toBeInTheDocument();
  });
});
