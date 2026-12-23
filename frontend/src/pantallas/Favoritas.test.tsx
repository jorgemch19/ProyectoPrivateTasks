// Pruebas de la vista Favoritas (fase 9) y de cómo se llega a ella: el panel
// izquierdo y la dirección de la página (#favoritas).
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

/**
 * Un backend falso con tres listas:
 * - "Universidad" (visible): "Examen" (favorita, con la subtarea "Ejercicios")
 *   y "Artículo" (sin estrella).
 * - "Trabajo" (visible): "Propuesta" (favorita y completada).
 * - "Compras" (oculta): "Leche" (favorita, la marcada más recientemente).
 *
 * Como el de verdad, GET /api/tasks/favorites devuelve las favoritas de todas
 * las listas: pendientes primero; en cada grupo, la marcada más
 * recientemente primero; con el título de su tarea padre. PATCH cambia la
 * tarea (y al marcarla favorita, guarda cuándo).
 */
function backendConFavoritas({ sinFavoritas = false } = {}) {
  const listas: Lista[] = [
    listaDePrueba("universidad", "Universidad", 0, "manual", { icono: "graduation-cap" }),
    listaDePrueba("trabajo", "Trabajo", 1, "manual", { icono: "briefcase", color: "morado" }),
    listaDePrueba("compras", "Compras", 2, "manual", { color: "gris", visible: false }),
  ];
  const favorita = (cuando: string) =>
    sinFavoritas ? {} : { favorita: true, favorita_en: `2026-11-2${cuando}T10:00:00Z` };
  const tareas: Tarea[] = [
    tareaDePrueba("Examen", { lista_id: "universidad", ...favorita("1") }),
    tareaDePrueba("Ejercicios", { lista_id: "universidad", tarea_padre_id: "Examen" }),
    tareaDePrueba("Artículo", { lista_id: "universidad", posicion: 1 }),
    tareaDePrueba("Propuesta", { lista_id: "trabajo", completada: true, ...favorita("2") }),
    tareaDePrueba("Leche", { lista_id: "compras", ...favorita("3") }),
  ];

  function favoritas(): TareaEncontrada[] {
    return tareas
      .filter((tarea) => tarea.favorita)
      .sort(
        (a, b) =>
          Number(a.completada) - Number(b.completada) ||
          (b.favorita_en ?? "").localeCompare(a.favorita_en ?? ""),
      )
      .map((tarea) => ({
        ...tarea,
        padre_titulo: tareas.find((otra) => otra.id === tarea.tarea_padre_id)?.titulo ?? null,
      }));
  }

  return backendFalso(
    (metodo, url, cuerpo) => {
      if (url === "/api/lists") {
        return respuestaJson(listas);
      }
      if (url === "/api/tasks/favorites") {
        return respuestaJson(favoritas());
      }
      // "/api/lists/universidad/tasks" → id "universidad", accion "tasks"
      const [, , recurso, id, accion] = url.split("/");
      if (recurso === "lists" && accion === "tasks") {
        return respuestaJson(tareas.filter((tarea) => tarea.lista_id === id));
      }
      if (recurso === "tasks" && metodo === "PATCH") {
        const tarea = tareas.find((otra) => otra.id === id)!;
        Object.assign(tarea, cuerpo);
        if (cuerpo.favorita !== undefined) {
          tarea.favorita_en = cuerpo.favorita ? "2026-11-29T10:00:00Z" : null;
        }
        return respuestaJson(tarea);
      }
      return respuestaJson({ detail: "no existe" }, 404);
    },
    { conVistas: true },
  );
}

/** Las pantallas del panel izquierdo (Tareas, Favoritas). */
function pantallas() {
  return within(screen.getByRole("navigation", { name: "Pantallas" }));
}

/** El botón de Favoritas del panel. */
function botonFavoritas() {
  return pantallas().getByRole("button", { name: /Favoritas/ });
}

/** El número que se ve junto a Favoritas en el panel. */
function contadorFavoritas() {
  return botonFavoritas().querySelector(".panel__contador [aria-hidden]")?.textContent;
}

/** La vista Favoritas (la tarjeta con las tareas). */
function vista() {
  return within(screen.getByRole("region", { name: "Favoritas" }));
}

/** Los títulos de las favoritas pendientes, de arriba abajo. */
function titulosPendientes() {
  const pendientes = screen.getByRole("region", { name: "Favoritas" }).querySelector("ul")!;
  return [...pendientes.querySelectorAll(":scope > li .tarea__titulo")].map(
    (titulo) => titulo.textContent,
  );
}

/** Abre Favoritas desde el panel y espera a que lleguen las tareas. */
async function abrirFavoritas() {
  await userEvent.click(botonFavoritas());
  await screen.findByRole("region", { name: "Favoritas" });
}

describe("Panel: Tareas y Favoritas", () => {
  it("empieza en Tareas, marcada como la pantalla actual", async () => {
    backendConFavoritas();
    pintarConProveedores(<PantallaTareas />);

    await screen.findByRole("heading", { level: 1, name: "Tareas" });
    expect(pantallas().getByRole("button", { name: "Tareas" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(botonFavoritas()).not.toHaveAttribute("aria-current");
  });

  it("Favoritas cuenta solo las pendientes, también las de listas ocultas", async () => {
    backendConFavoritas();
    pintarConProveedores(<PantallaTareas />);

    // Examen y Leche (de Compras, oculta). Propuesta está completada.
    await waitFor(() => expect(contadorFavoritas()).toBe("2"));
    expect(botonFavoritas()).toHaveAccessibleName("Favoritas 2 pendientes");
  });

  it("al poner una estrella en una columna, sube el contador de Favoritas", async () => {
    backendConFavoritas();
    pintarConProveedores(<PantallaTareas />);
    await waitFor(() => expect(contadorFavoritas()).toBe("2"));

    await userEvent.click(
      await screen.findByRole("button", { name: "Marcar «Artículo» como favorita" }),
    );

    await waitFor(() => expect(contadorFavoritas()).toBe("3"));
  });
});

describe("Vista Favoritas", () => {
  it("se abre desde el panel: cambia la dirección y deja de verse las columnas", async () => {
    backendConFavoritas();
    pintarConProveedores(<PantallaTareas />);
    await screen.findByRole("heading", { level: 2, name: "Universidad" });

    await abrirFavoritas();

    expect(window.location.hash).toBe("#favoritas");
    expect(screen.getByRole("heading", { level: 1, name: "Favoritas" })).toBeInTheDocument();
    expect(botonFavoritas()).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("heading", { level: 2 })).not.toBeInTheDocument();
    // Desde Favoritas no se crean tareas (spec).
    expect(screen.queryByRole("textbox", { name: "Añadir tarea" })).not.toBeInTheDocument();
  });

  it("con #favoritas en la dirección, empieza en Favoritas (al recargar)", async () => {
    window.history.replaceState(null, "", "/#favoritas");
    backendConFavoritas();
    pintarConProveedores(<PantallaTareas />);

    expect(await screen.findByRole("region", { name: "Favoritas" })).toBeInTheDocument();
  });

  it("reúne las de todas las listas, la marcada más recientemente primero", async () => {
    backendConFavoritas();
    pintarConProveedores(<PantallaTareas />);

    await abrirFavoritas();

    // Leche es de Compras, una lista oculta.
    expect(titulosPendientes()).toEqual(["Leche", "Examen"]);
  });

  it("cada tarea dice de qué lista es", async () => {
    backendConFavoritas();
    pintarConProveedores(<PantallaTareas />);

    await abrirFavoritas();

    expect(
      vista().getByRole("button", { name: "Abrir «Leche», de la lista «Compras»" }),
    ).toHaveTextContent("Compras");
    expect(
      vista().getByRole("button", { name: "Abrir «Examen», de la lista «Universidad»" }),
    ).toBeInTheDocument();
  });

  it("las completadas van en «Completadas (n)», cerrada", async () => {
    backendConFavoritas();
    pintarConProveedores(<PantallaTareas />);
    await abrirFavoritas();

    const completadas = vista().getByRole("button", { name: "Completadas (1)" });
    expect(completadas).toHaveAttribute("aria-expanded", "false");
    expect(vista().queryByText("Propuesta")).not.toBeInTheDocument();

    await userEvent.click(completadas);

    expect(vista().getByText("Propuesta")).toBeInTheDocument();
  });

  it("al quitar la estrella, la tarea desaparece al instante", async () => {
    const fetchFalso = backendConFavoritas();
    pintarConProveedores(<PantallaTareas />);
    await abrirFavoritas();

    await userEvent.click(
      vista().getByRole("button", { name: "Marcar «Leche» como favorita" }),
    );

    expect(titulosPendientes()).toEqual(["Examen"]);
    await waitFor(() => expect(llamadas(fetchFalso, "PATCH")).toHaveLength(1));
    const [url, opciones] = llamadas(fetchFalso, "PATCH")[0];
    expect(url).toBe("/api/tasks/Leche");
    expect(JSON.parse(opciones?.body as string)).toEqual({ favorita: false });
    await waitFor(() => expect(contadorFavoritas()).toBe("1"));
  });

  it("al completar una, pasa a Completadas y aparece el aviso con Deshacer", async () => {
    backendConFavoritas();
    pintarConProveedores(<PantallaTareas />);
    await abrirFavoritas();

    await userEvent.click(vista().getByRole("checkbox", { name: "Marcar «Examen» como hecha" }));

    expect(titulosPendientes()).toEqual(["Leche"]);
    expect(vista().getByRole("button", { name: "Completadas (2)" })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Deshacer" })).toBeInTheDocument();
  });

  it("al desplegar una tarea, se ven sus subtareas (las pide a su lista)", async () => {
    const fetchFalso = backendConFavoritas();
    window.history.replaceState(null, "", "/#favoritas");
    pintarConProveedores(<PantallaTareas />);
    await screen.findByRole("region", { name: "Favoritas" });

    await userEvent.click(
      vista().getByRole("button", { name: "Abrir «Examen», de la lista «Universidad»" }),
    );

    const subtareas = await vista().findByRole("region", { name: "Subtareas" });
    expect(within(subtareas).getByText("Ejercicios")).toBeInTheDocument();
    const pedidas = llamadas(fetchFalso, "GET").map(([url]) => url);
    expect(pedidas).toContain("/api/lists/universidad/tasks");
  });

  it("pulsar fuera pliega la tarea, y pulsar otra la cambia por esa (15E)", async () => {
    backendConFavoritas();
    window.history.replaceState(null, "", "/#favoritas");
    pintarConProveedores(<PantallaTareas />);
    await screen.findByRole("region", { name: "Favoritas" });
    const titulo = () => vista().queryByRole("textbox", { name: "Título" });

    await userEvent.click(vista().getByRole("button", { name: /^Abrir «Examen»/ }));
    await userEvent.click(vista().getByRole("button", { name: /^Abrir «Leche»/ }));
    expect(titulo()).toHaveValue("Leche");

    await userEvent.click(screen.getByRole("heading", { level: 1 }));
    expect(titulo()).not.toBeInTheDocument();
  });

  it("una subtarea favorita dice de qué tarea es", async () => {
    backendConFavoritas();
    pintarConProveedores(<PantallaTareas />);
    // Marco la subtarea desde su columna (como favorita).
    await userEvent.click(
      await screen.findByRole("button", { name: "Marcar «Ejercicios» como favorita" }),
    );

    await abrirFavoritas();

    await waitFor(() => expect(titulosPendientes()).toContain("Ejercicios"));
    expect(vista().getByText("de: Examen")).toBeInTheDocument();
  });

  it("sin favoritas, un mensaje con su ilustración", async () => {
    backendConFavoritas({ sinFavoritas: true });
    pintarConProveedores(<PantallaTareas />);

    await abrirFavoritas();

    expect(vista().getByText("Todavía no tienes favoritas")).toBeInTheDocument();
    expect(
      vista().getByText("Marca una tarea con la estrella y aparecerá aquí."),
    ).toBeInTheDocument();
  });

  it("con Tareas en el panel, o con Atrás, se vuelve a las columnas", async () => {
    backendConFavoritas();
    pintarConProveedores(<PantallaTareas />);
    await abrirFavoritas();

    await userEvent.click(pantallas().getByRole("button", { name: "Tareas" }));

    expect(await screen.findByRole("heading", { level: 2, name: "Universidad" })).toBeInTheDocument();
    expect(window.location.hash).toBe("");

    await abrirFavoritas();
    await act(
      () =>
        new Promise<void>((listo) => {
          window.addEventListener("popstate", () => listo(), { once: true });
          window.history.back();
        }),
    );

    expect(await screen.findByRole("heading", { level: 2, name: "Universidad" })).toBeInTheDocument();
  });
});
