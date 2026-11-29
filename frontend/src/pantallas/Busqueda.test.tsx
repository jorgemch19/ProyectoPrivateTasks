// Pruebas del buscador de la cabecera (fase 9D): filtra, en la misma
// pantalla, las tareas de las columnas visibles o las de Favoritas.
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { Lista } from "../api/listas";
import type { Tarea } from "../api/tareas";
import { PantallaTareas } from "./PantallaTareas";
import { backendFalso, llamadas, respuestaJson } from "../pruebas/backendFalso";
import { listaDePrueba, tareaDePrueba } from "../pruebas/datos";
import { pintarConProveedores } from "../pruebas/pintar";

/**
 * Un backend falso con tres listas:
 * - "Universidad" (visible): "Examen de Ética" (con las subtareas "Repasar
 *   ética" y "Hacer ejercicios"), "Artículo" y, completadas, "Ética
 *   antigua" y "Leer a Kant".
 * - "Trabajo" (visible): "Propuesta" (favorita).
 * - "Compras" (oculta): "Ética del consumo" (favorita).
 */
function backendConTareas() {
  const listas: Lista[] = [
    listaDePrueba("universidad", "Universidad", 0),
    listaDePrueba("trabajo", "Trabajo", 1),
    listaDePrueba("compras", "Compras", 2, "manual", { visible: false }),
  ];
  const completada = (dia: string) => ({
    completada: true,
    completada_en: `2026-11-2${dia}T10:00:00Z`,
  });
  const favorita = (dia: string) => ({
    favorita: true,
    favorita_en: `2026-11-2${dia}T10:00:00Z`,
  });
  const tareas: Tarea[] = [
    tareaDePrueba("Examen de Ética", { id: "examen", lista_id: "universidad" }),
    tareaDePrueba("Repasar ética", { lista_id: "universidad", tarea_padre_id: "examen" }),
    tareaDePrueba("Hacer ejercicios", {
      lista_id: "universidad",
      tarea_padre_id: "examen",
      posicion: 1,
    }),
    tareaDePrueba("Artículo", { lista_id: "universidad", posicion: 1 }),
    tareaDePrueba("Ética antigua", { lista_id: "universidad", ...completada("1") }),
    tareaDePrueba("Leer a Kant", { lista_id: "universidad", ...completada("2") }),
    tareaDePrueba("Propuesta", { lista_id: "trabajo", ...favorita("1") }),
    tareaDePrueba("Ética del consumo", { lista_id: "compras", ...favorita("2") }),
  ];

  return backendFalso(
    (metodo, url, cuerpo) => {
      if (url === "/api/lists") {
        return respuestaJson(listas);
      }
      if (url === "/api/tasks/favorites") {
        const favoritas = tareas
          .filter((tarea) => tarea.favorita)
          .sort((a, b) => (b.favorita_en ?? "").localeCompare(a.favorita_en ?? ""))
          .map((tarea) => ({ ...tarea, padre_titulo: null }));
        return respuestaJson(favoritas);
      }
      const [, , recurso, id, accion] = url.split("/");
      if (recurso === "lists" && accion === "tasks") {
        return respuestaJson(tareas.filter((tarea) => tarea.lista_id === id));
      }
      if (recurso === "tasks" && metodo === "PATCH") {
        const tarea = tareas.find((otra) => otra.id === id)!;
        Object.assign(tarea, cuerpo);
        return respuestaJson(tarea);
      }
      return respuestaJson({ detail: "no existe" }, 404);
    },
    { conVistas: true },
  );
}

/** El campo "Buscar tareas". */
function buscador() {
  return screen.getByRole("searchbox", { name: "Buscar tareas" });
}

/** La columna de una lista. */
function columna(nombre: string) {
  return within(screen.getByRole("region", { name: nombre }));
}

/** Pinta la pantalla Tareas y espera a que se vean las tareas de las columnas. */
async function pintar() {
  const fetchFalso = backendConTareas();
  pintarConProveedores(<PantallaTareas />);
  await screen.findByText("Artículo");
  await screen.findByText("Propuesta");
  return fetchFalso;
}

/** Las pantallas del panel izquierdo (Tareas, Favoritas). */
function pantallas() {
  return within(screen.getByRole("navigation", { name: "Pantallas" }));
}

describe("Buscador en Tareas", () => {
  it("está en la cabecera, vacío y sin X", async () => {
    await pintar();

    expect(screen.getByRole("search")).toContainElement(buscador());
    expect(buscador()).toHaveValue("");
    expect(screen.queryByRole("button", { name: "Borrar la búsqueda" })).not.toBeInTheDocument();
  });

  it("filtra al instante en las mismas columnas, sin mirar mayúsculas ni tildes", async () => {
    await pintar();

    await userEvent.type(buscador(), "ETICA");

    // Sigue siendo la pantalla Tareas, con sus columnas.
    expect(screen.getByRole("heading", { level: 1, name: "Tareas" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Universidad" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Trabajo" })).toBeInTheDocument();
    expect(columna("Universidad").getByText("Examen de Ética")).toBeInTheDocument();
    expect(columna("Universidad").queryByText("Artículo")).not.toBeInTheDocument();
    // Solo las columnas visibles: Compras está oculta.
    expect(screen.queryByText("Ética del consumo")).not.toBeInTheDocument();
  });

  it("no pregunta al servidor", async () => {
    const fetchFalso = await pintar();
    const antes = fetchFalso.mock.calls.length;

    await userEvent.type(buscador(), "etica");

    expect(fetchFalso.mock.calls.length).toBe(antes);
  });

  it("si coincide una subtarea, se ve su tarea con solo esa subtarea", async () => {
    await pintar();

    await userEvent.type(buscador(), "repasar");

    expect(columna("Universidad").getByText("Examen de Ética")).toBeInTheDocument();
    expect(columna("Universidad").getByText("Repasar ética")).toBeInTheDocument();
    expect(columna("Universidad").queryByText("Hacer ejercicios")).not.toBeInTheDocument();
  });

  it("si coincide la tarea, se ve con todas sus subtareas", async () => {
    await pintar();

    await userEvent.type(buscador(), "examen");

    expect(columna("Universidad").getByText("Repasar ética")).toBeInTheDocument();
    expect(columna("Universidad").getByText("Hacer ejercicios")).toBeInTheDocument();
  });

  it("una columna sin coincidencias se queda, con un aviso", async () => {
    await pintar();

    await userEvent.type(buscador(), "etica");

    expect(columna("Trabajo").getByText("Ninguna tarea contiene «etica»")).toBeInTheDocument();
    expect(columna("Trabajo").queryByText("Propuesta")).not.toBeInTheDocument();
  });

  it("el contador de la columna sigue contando todas", async () => {
    await pintar();

    await userEvent.type(buscador(), "etica");

    // Examen de Ética y Artículo, aunque Artículo no se vea.
    expect(columna("Universidad").getByText("2 pendientes")).toBeInTheDocument();
  });

  it("Completadas cuenta solo las que coinciden, y sigue plegada", async () => {
    await pintar();
    expect(
      columna("Universidad").getByRole("button", { name: "Completadas (2)" }),
    ).toBeInTheDocument();

    await userEvent.type(buscador(), "etica");

    const completadas = columna("Universidad").getByRole("button", { name: "Completadas (1)" });
    expect(completadas).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(completadas);
    expect(columna("Universidad").getByText("Ética antigua")).toBeInTheDocument();
    expect(columna("Universidad").queryByText("Leer a Kant")).not.toBeInTheDocument();
  });

  it("mientras buscas, las tareas no se arrastran (las columnas, sí)", async () => {
    await pintar();
    expect(screen.getByRole("button", { name: "Mover «Examen de Ética»" })).toBeInTheDocument();

    await userEvent.type(buscador(), "examen");

    expect(
      screen.queryByRole("button", { name: "Mover «Examen de Ética»" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Mover la lista «Universidad»" }),
    ).toBeInTheDocument();
  });

  it("la tarea desplegada no desaparece aunque le cambies el título", async () => {
    const fetchFalso = await pintar();
    await userEvent.type(buscador(), "examen");
    await userEvent.click(
      columna("Universidad").getByRole("button", { name: "Abrir «Examen de Ética»" }),
    );

    const titulo = columna("Universidad").getByRole("textbox", { name: "Título" });
    await userEvent.clear(titulo);
    await userEvent.type(titulo, "Prueba final");
    await userEvent.tab();

    // Se guarda en el servidor...
    await waitFor(() => expect(llamadas(fetchFalso, "PATCH")).toHaveLength(1));
    const [, opciones] = llamadas(fetchFalso, "PATCH")[0];
    expect(JSON.parse(opciones?.body as string)).toEqual({ titulo: "Prueba final" });
    // ...y sigue a la vista, aunque "Prueba final" no contenga "examen".
    expect(columna("Universidad").getByRole("textbox", { name: "Título" })).toHaveValue(
      "Prueba final",
    );
  });

  it("con la X se ve todo otra vez, y se puede arrastrar", async () => {
    await pintar();
    await userEvent.type(buscador(), "etica");

    await userEvent.click(screen.getByRole("button", { name: "Borrar la búsqueda" }));

    expect(buscador()).toHaveValue("");
    expect(buscador()).toHaveFocus();
    expect(columna("Universidad").getByText("Artículo")).toBeInTheDocument();
    expect(columna("Trabajo").getByText("Propuesta")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mover «Artículo»" })).toBeInTheDocument();
  });

  it("con Escape, también", async () => {
    await pintar();
    await userEvent.type(buscador(), "etica");

    await userEvent.keyboard("{Escape}");

    expect(buscador()).toHaveValue("");
    expect(columna("Universidad").getByText("Artículo")).toBeInTheDocument();
  });
});

describe("Buscador en Favoritas", () => {
  /** Abre la app en Favoritas y espera a que lleguen. */
  async function pintarFavoritas() {
    window.history.replaceState(null, "", "/#favoritas");
    backendConTareas();
    pintarConProveedores(<PantallaTareas />);
    await screen.findByText("Propuesta");
  }

  /** La vista Favoritas. */
  function favoritas() {
    return within(screen.getByRole("region", { name: "Favoritas" }));
  }

  it("solo quedan las favoritas que coinciden (también las de listas ocultas)", async () => {
    await pintarFavoritas();

    await userEvent.type(buscador(), "etica");

    expect(screen.getByRole("heading", { level: 1, name: "Favoritas" })).toBeInTheDocument();
    expect(favoritas().getByText("Ética del consumo")).toBeInTheDocument();
    expect(favoritas().queryByText("Propuesta")).not.toBeInTheDocument();
  });

  it("sin coincidencias, un aviso (no el de «sin favoritas»)", async () => {
    await pintarFavoritas();

    await userEvent.type(buscador(), "xyz");

    expect(favoritas().getByText("Ninguna tarea contiene «xyz»")).toBeInTheDocument();
    expect(favoritas().queryByText("Todavía no tienes favoritas")).not.toBeInTheDocument();
  });

  it("al cambiar de pantalla, la búsqueda se borra", async () => {
    await pintarFavoritas();
    await userEvent.type(buscador(), "xyz");

    await userEvent.click(pantallas().getByRole("button", { name: "Tareas" }));

    expect(buscador()).toHaveValue("");
    expect(await screen.findByText("Artículo")).toBeInTheDocument();
  });

  it("con Atrás, también", async () => {
    await pintar();
    await userEvent.click(pantallas().getByRole("button", { name: /Favoritas/ }));
    await userEvent.type(buscador(), "xyz");

    await act(
      () =>
        new Promise<void>((listo) => {
          window.addEventListener("popstate", () => listo(), { once: true });
          window.history.back();
        }),
    );

    expect(buscador()).toHaveValue("");
    expect(await screen.findByText("Artículo")).toBeInTheDocument();
  });
});
