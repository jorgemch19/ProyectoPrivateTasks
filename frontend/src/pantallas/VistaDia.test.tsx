// Pruebas de la vista de día del calendario (fase 11B): se abre al pulsar un
// día, en Mes y en Semana; enseña sus tareas en el orden de la casilla; se
// cierra con la X; completar quita la tarea; el buscador también la filtra.
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Lista } from "../api/listas";
import type { Tarea } from "../api/tareas";
import { backendFalso, respuestaJson } from "../pruebas/backendFalso";
import { listaDePrueba, tareaDePrueba } from "../pruebas/datos";
import { pintarConProveedores } from "../pruebas/pintar";
import { PantallaTareas } from "./PantallaTareas";

/**
 * Universidad y Trabajo (visibles) y Compras (oculta), con tareas el viernes
 * 13 de noviembre. Completa tareas como el backend de verdad.
 */
function backend() {
  const listas: Lista[] = [
    listaDePrueba("universidad", "Universidad", 0, "manual", {
      icono: "graduation-cap",
    }),
    listaDePrueba("trabajo", "Trabajo", 1, "manual", { color: "morado" }),
    listaDePrueba("compras", "Compras", 2, "manual", { visible: false }),
  ];
  const de = (lista_id: string, titulo: string, fecha: string | null, otros: Partial<Tarea> = {}) =>
    tareaDePrueba(titulo, { lista_id, fecha, ...otros });
  const tareas: Record<string, Tarea[]> = {
    universidad: [
      de("universidad", "Estudiar", null),
      de("universidad", "Tema 3", "2026-11-13", {
        tarea_padre_id: "Estudiar",
        posicion: 1,
      }),
      de("universidad", "Examen parcial de Redes", "2026-11-13", {
        hora: "09:00:00",
      }),
      de("universidad", "Matrícula", "2026-11-13", { completada: true }),
      de("universidad", "Leer el artículo", "2026-12-02"),
    ],
    trabajo: [
      de("trabajo", "Presentación al cliente", "2026-11-13", {
        hora: "12:00:00",
      }),
      de("trabajo", "Enviar la factura", "2026-11-13"),
    ],
    compras: [de("compras", "Pan", "2026-11-13")],
  };

  return backendFalso((_metodo, url, cuerpo) => {
    if (url === "/api/lists") {
      return respuestaJson(listas);
    }
    const [, , recurso, id, accion] = url.split("/");
    if (recurso === "tasks") {
      const tarea = Object.values(tareas)
        .flat()
        .find((otra) => otra.id === id)!;
      Object.assign(tarea, cuerpo);
      return respuestaJson(tarea);
    }
    if (accion === "tasks") {
      return respuestaJson(tareas[id]);
    }
    return respuestaJson([]);
  });
}

/** La casilla de un día, por cómo empieza lo que oye el lector de pantalla. */
function casilla(nombre: string) {
  return screen.getByRole("cell", { name: new RegExp(`^${nombre}`) });
}

/** El botón del número de un día. */
function numero(nombre: string) {
  return within(casilla(nombre)).getByRole("button", {
    name: new RegExp(`^${nombre}`),
  });
}

/** El panel del día abierto ("complementary" es un <aside>). */
const DIA = /^(Lunes|Martes|Miércoles|Jueves|Viernes|Sábado|Domingo), /;
function panel() {
  return screen.getByRole("complementary", { name: DIA });
}

/** Los títulos de las tareas del panel, en orden. */
function tareasDelPanel() {
  return [...panel().querySelectorAll(".tarea__titulo")].map((titulo) => titulo.textContent);
}

/** Abre el calendario y espera a que lleguen las tareas del 13. */
async function abrirCalendario() {
  pintarConProveedores(<PantallaTareas />);
  const pantallas = within(await screen.findByRole("navigation", { name: "Pantallas" }));
  await userEvent.click(pantallas.getByRole("button", { name: "Calendario" }));
  await waitFor(() =>
    expect(casilla("viernes, 13 de noviembre").querySelector(".etiqueta")).not.toBeNull(),
  );
}

describe("Vista de día", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-13T12:00:00Z"));
  });

  it("al pulsar el número de un día se abre su panel, con el día marcado", async () => {
    backend();
    await abrirCalendario();
    expect(screen.queryByRole("complementary", { name: DIA })).not.toBeInTheDocument();
    expect(numero("viernes, 13 de noviembre")).toHaveAttribute("aria-expanded", "false");

    await userEvent.click(numero("viernes, 13 de noviembre"));

    expect(
      within(panel()).getByRole("heading", {
        level: 2,
        name: "Viernes, 13 de noviembre",
      }),
    ).toBeInTheDocument();
    expect(panel()).toHaveAccessibleName("Viernes, 13 de noviembre");
    expect(within(panel()).getByText("4 tareas")).toBeInTheDocument();
    expect(casilla("viernes, 13 de noviembre")).toHaveClass("dia--abierto");
    expect(numero("viernes, 13 de noviembre")).toHaveAttribute("aria-expanded", "true");
    expect(casilla("jueves, 12 de noviembre")).not.toHaveClass("dia--abierto");
  });

  it("las tareas, como en la casilla: primero las de hora y las de todo el día al final", async () => {
    backend();
    await abrirCalendario();

    await userEvent.click(numero("viernes, 13 de noviembre"));

    // Ni la completada (Matrícula) ni la de la lista oculta (Pan). La
    // subtarea sí, con su tarea padre.
    expect(tareasDelPanel()).toEqual([
      "Examen parcial de Redes",
      "Presentación al cliente",
      "Tema 3",
      "Enviar la factura",
    ]);
    expect(within(panel()).getByText("de: Estudiar")).toBeInTheDocument();
    // Con su casilla y su estrella, como en Favoritas.
    expect(
      within(panel()).getByRole("checkbox", {
        name: "Marcar «Enviar la factura» como hecha",
      }),
    ).toBeInTheDocument();
  });

  it("con el ratón vale toda la casilla, y al pulsar otro día se abre ese", async () => {
    backend();
    await abrirCalendario();
    await userEvent.click(numero("viernes, 13 de noviembre"));

    await userEvent.click(casilla("miércoles, 2 de diciembre"));

    expect(
      within(panel()).getByRole("heading", {
        name: "Miércoles, 2 de diciembre",
      }),
    ).toBeInTheDocument();
    expect(tareasDelPanel()).toEqual(["Leer el artículo"]);
    expect(within(panel()).getByText("1 tarea")).toBeInTheDocument();
    expect(casilla("viernes, 13 de noviembre")).not.toHaveClass("dia--abierto");
  });

  it("un día sin tareas: «Nada para este día»", async () => {
    backend();
    await abrirCalendario();

    await userEvent.click(numero("jueves, 12 de noviembre"));

    expect(within(panel()).getByText("Nada para este día")).toBeInTheDocument();
    expect(within(panel()).queryByText(/tareas?$/)).not.toBeInTheDocument();
  });

  it("se abre con el teclado: Tab hasta el número y Enter", async () => {
    backend();
    await abrirCalendario();

    numero("viernes, 13 de noviembre").focus();
    await userEvent.keyboard("{Enter}");

    expect(within(panel()).getByRole("heading", { level: 2 })).toHaveTextContent(
      "Viernes, 13 de noviembre",
    );
  });

  it("la X lo cierra", async () => {
    backend();
    await abrirCalendario();
    await userEvent.click(numero("viernes, 13 de noviembre"));

    await userEvent.click(within(panel()).getByRole("button", { name: "Cerrar el día" }));

    expect(screen.queryByRole("complementary", { name: DIA })).not.toBeInTheDocument();
    expect(casilla("viernes, 13 de noviembre")).not.toHaveClass("dia--abierto");
  });

  it("cambiar de mes no lo cierra, y también se abre en la vista de semana", async () => {
    backend();
    await abrirCalendario();
    await userEvent.click(numero("viernes, 13 de noviembre"));

    await userEvent.click(screen.getByRole("button", { name: "Mes siguiente" }));
    expect(within(panel()).getByRole("heading", { level: 2 })).toHaveTextContent(
      "Viernes, 13 de noviembre",
    );

    await userEvent.click(screen.getByRole("button", { name: "Hoy" }));
    await userEvent.click(screen.getByRole("button", { name: "Semana" }));
    // En la semana, el 13 sigue abierto.
    expect(casilla("viernes, 13 de noviembre")).toHaveClass("dia--abierto");

    await userEvent.click(numero("lunes, 9 de noviembre"));
    expect(within(panel()).getByRole("heading", { level: 2 })).toHaveTextContent(
      "Lunes, 9 de noviembre",
    );
  });

  it("al completar una tarea en el panel, se va del panel y de la casilla, con Deshacer", async () => {
    backend();
    await abrirCalendario();
    await userEvent.click(numero("viernes, 13 de noviembre"));

    await userEvent.click(
      within(panel()).getByRole("checkbox", {
        name: "Marcar «Enviar la factura» como hecha",
      }),
    );

    // Hay una animación breve antes de enviar: se espera a que se vaya.
    await waitFor(() => expect(tareasDelPanel()).not.toContain("Enviar la factura"));
    expect(within(panel()).getByText("3 tareas")).toBeInTheDocument();
    expect(within(casilla("viernes, 13 de noviembre")).queryByText("Enviar la factura")).toBeNull();
    expect(await screen.findByRole("button", { name: "Deshacer" })).toBeInTheDocument();
  });

  it("el buscador también filtra el panel", async () => {
    backend();
    await abrirCalendario();
    await userEvent.click(numero("viernes, 13 de noviembre"));

    await userEvent.type(screen.getByRole("searchbox"), "examen");
    expect(tareasDelPanel()).toEqual(["Examen parcial de Redes"]);
    expect(within(panel()).getByText("1 tarea")).toBeInTheDocument();

    await userEvent.clear(screen.getByRole("searchbox"));
    await userEvent.type(screen.getByRole("searchbox"), "xyz");
    expect(within(panel()).getByText("Ninguna tarea contiene «xyz»")).toBeInTheDocument();
  });
});
