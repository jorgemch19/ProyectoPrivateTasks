// Pruebas de la pantalla en el móvil (fase 14A): una lista cada vez, la
// cabecera del boceto (☰, la lista que ves, los puntos y la lupa) y el panel
// izquierdo convertido en menú. Y el calendario en el móvil (14B): el mes
// sin etiquetas, la semana en filas y la vista de día a pantalla completa.
//
// El navegador de las pruebas no tiene matchMedia (ni mide nada): aquí se le
// pone uno de mentira que dice "sí, la pantalla es de móvil". Deslizar con
// el dedo no se puede probar sin un navegador de verdad; se prueba lo que
// hay alrededor: los puntos, el menú y la cabecera.
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Tarea } from "../api/tareas";
import { backendFalso, respuestaJson } from "../pruebas/backendFalso";
import { listaDePrueba, tareaDePrueba } from "../pruebas/datos";
import { pintarConProveedores } from "../pruebas/pintar";
import { PantallaTareas } from "./PantallaTareas";

/** Un matchMedia de mentira: la pantalla es de móvil (y nada más). */
function pantallaDeMovil() {
  vi.stubGlobal("matchMedia", (consulta: string) => ({
    matches: consulta === "(max-width: 767px)",
    media: consulta,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

/** Tres listas: Trabajo y Casa se ven; Compras está oculta. */
function backendConListas() {
  const listas = [
    listaDePrueba("lista-1", "Trabajo", 0),
    listaDePrueba("lista-2", "Casa", 1),
    listaDePrueba("lista-3", "Compras", 2, "manual", { visible: false }),
  ];
  const tareas: Record<string, Tarea[]> = {
    "lista-1": [
      tareaDePrueba("Informe", { lista_id: "lista-1" }),
      tareaDePrueba("Reunión", { lista_id: "lista-1" }),
    ],
    "lista-2": [tareaDePrueba("Fregar", { lista_id: "lista-2" })],
    "lista-3": [],
  };
  return backendFalso((_metodo, url) => {
    if (url === "/api/lists") {
      return respuestaJson(listas);
    }
    const [, , , id] = url.split("/");
    return respuestaJson(tareas[id]);
  });
}

/** El título de la pantalla (h1): en Tareas, la lista que se ve. */
function titulo() {
  return screen.getByRole("heading", { level: 1 });
}

/** Abre el menú con ☰ y lo devuelve. */
async function abrirMenu() {
  await userEvent.click(await screen.findByRole("button", { name: "Abrir el menú" }));
  return screen.getByRole("dialog", { name: "Menú" });
}

describe("En el móvil", () => {
  beforeEach(() => {
    pantallaDeMovil();
    backendConListas();
  });

  it("la cabecera enseña la primera lista y un punto por lista visible", async () => {
    pintarConProveedores(<PantallaTareas />);

    await waitFor(() => expect(titulo()).toHaveTextContent("Trabajo"));
    const puntos = within(screen.getByRole("navigation", { name: "Listas" })).getAllByRole(
      "button",
    );
    // Compras está oculta: no tiene punto.
    expect(puntos.map((punto) => punto.getAttribute("aria-label"))).toEqual([
      "Ir a «Trabajo»",
      "Ir a «Casa»",
    ]);
    expect(puntos[0]).toHaveAttribute("aria-current", "true");
    expect(puntos[1]).not.toHaveAttribute("aria-current");
  });

  it("pulsar un punto pone esa lista en la cabecera", async () => {
    pintarConProveedores(<PantallaTareas />);

    await userEvent.click(await screen.findByRole("button", { name: "Ir a «Casa»" }));

    expect(titulo()).toHaveTextContent("Casa");
    expect(screen.getByRole("button", { name: "Ir a «Casa»" })).toHaveAttribute(
      "aria-current",
      "true",
    );
  });

  it("el panel no se ve hasta abrir el menú con ☰", async () => {
    pintarConProveedores(<PantallaTareas />);

    await screen.findByRole("button", { name: "Abrir el menú" });
    expect(screen.queryByRole("button", { name: "Nueva lista" })).not.toBeInTheDocument();

    const menu = await abrirMenu();
    expect(within(menu).getByRole("button", { name: "Nueva lista" })).toBeInTheDocument();
    // El foco empieza en la X del menú.
    expect(within(menu).getByRole("button", { name: "Cerrar el menú" })).toHaveFocus();
  });

  it("Escape cierra el menú y el foco vuelve a ☰", async () => {
    pintarConProveedores(<PantallaTareas />);
    await abrirMenu();

    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("dialog", { name: "Menú" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Abrir el menú" })).toHaveFocus();
  });

  it("la X y tocar fuera también lo cierran", async () => {
    pintarConProveedores(<PantallaTareas />);

    let menu = await abrirMenu();
    await userEvent.click(within(menu).getByRole("button", { name: "Cerrar el menú" }));
    expect(screen.queryByRole("dialog", { name: "Menú" })).not.toBeInTheDocument();

    menu = await abrirMenu();
    // El fondo oscuro es el que envuelve al menú.
    fireEvent.pointerDown(menu.parentElement!);
    expect(screen.queryByRole("dialog", { name: "Menú" })).not.toBeInTheDocument();
  });

  it("elegir una pantalla cierra el menú y la abre", async () => {
    pintarConProveedores(<PantallaTareas />);
    const menu = await abrirMenu();

    await userEvent.click(within(menu).getByRole("button", { name: /Favoritas/ }));

    expect(screen.queryByRole("dialog", { name: "Menú" })).not.toBeInTheDocument();
    expect(window.location.hash).toBe("#favoritas");
    expect(titulo()).toHaveTextContent("Favoritas");
  });

  it("pulsar una lista visible en el menú lleva a ella; una oculta no es un botón", async () => {
    pintarConProveedores(<PantallaTareas />);
    const menu = await abrirMenu();

    expect(
      within(menu).queryByRole("button", { name: "Ir a «Compras»" }),
    ).not.toBeInTheDocument();
    await userEvent.click(within(menu).getByRole("button", { name: "Ir a «Casa»" }));

    expect(screen.queryByRole("dialog", { name: "Menú" })).not.toBeInTheDocument();
    expect(titulo()).toHaveTextContent("Casa");
  });

  it("desde otra pantalla, pulsar una lista vuelve a Tareas", async () => {
    window.history.replaceState(null, "", "/#favoritas");
    pintarConProveedores(<PantallaTareas />);
    const menu = await abrirMenu();

    await userEvent.click(within(menu).getByRole("button", { name: "Ir a «Casa»" }));

    expect(window.location.hash).toBe("");
    expect(titulo()).toHaveTextContent("Casa");
  });

  it("las columnas no se arrastran (decisión 39); las tareas, sí", async () => {
    pintarConProveedores(<PantallaTareas />);

    await screen.findAllByText("Informe");
    expect(
      screen.queryByRole("button", { name: "Mover la lista «Trabajo»" }),
    ).not.toBeInTheDocument();
    // Las tareas siguen teniendo su asa (pulsación larga o teclado).
    expect(screen.getAllByRole("button", { name: /^Mover «Informe»/ }).length).toBe(1);
  });

  it("la lupa abre el buscador y la flecha lo cierra y borra la búsqueda", async () => {
    pintarConProveedores(<PantallaTareas />);
    await screen.findAllByText("Reunión");

    await userEvent.click(screen.getByRole("button", { name: "Buscar tareas" }));
    const campo = screen.getByRole("searchbox", { name: "Buscar tareas" });
    expect(campo).toHaveFocus();

    await userEvent.type(campo, "inf");
    expect(screen.queryByText("Reunión")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Cerrar la búsqueda" }));
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(screen.getByText("Reunión")).toBeInTheDocument();
    expect(titulo()).toHaveTextContent("Trabajo");
  });

  it("en Ajustes no hay lupa", async () => {
    window.history.replaceState(null, "", "/#ajustes");
    pintarConProveedores(<PantallaTareas />);

    await screen.findByRole("button", { name: "Abrir el menú" });
    expect(screen.queryByRole("button", { name: "Buscar tareas" })).not.toBeInTheDocument();
  });
});

describe("En el ordenador", () => {
  it("el panel está siempre a la izquierda y no hay ☰", async () => {
    backendConListas();
    pintarConProveedores(<PantallaTareas />);

    expect(await screen.findByRole("button", { name: "Nueva lista" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Abrir el menú" })).not.toBeInTheDocument();
    expect(
      await screen.findByRole("button", { name: "Mover la lista «Trabajo»" }),
    ).toBeInTheDocument();
  });
});

/** Trabajo, con tres tareas el viernes 13 de noviembre de 2026. */
function backendConFechas() {
  const tareas = ["Informe", "Reunión", "Llamar"].map((titulo) =>
    tareaDePrueba(titulo, { lista_id: "lista-1", fecha: "2026-11-13" }),
  );
  return backendFalso((_metodo, url) =>
    url === "/api/lists"
      ? respuestaJson([listaDePrueba("lista-1", "Trabajo", 0)])
      : respuestaJson(tareas),
  );
}

/** La casilla de un día, por cómo empieza lo que oye el lector de pantalla. */
function casilla(nombre: string) {
  return screen.getByRole("cell", { name: new RegExp(`^${nombre}`) });
}

function numero(nombre: string) {
  return within(casilla(nombre)).getByRole("button", { name: new RegExp(`^${nombre}`) });
}

describe("El calendario en el móvil (14B)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-13T12:00:00Z"));
    pantallaDeMovil();
    backendConFechas();
    window.history.replaceState(null, "", "/#calendario");
  });

  it("en el mes no hay etiquetas: solo los iconos de colores y «+N»", async () => {
    pintarConProveedores(<PantallaTareas />);

    await waitFor(() => expect(casilla("viernes, 13 de noviembre")).toHaveTextContent("+3"));
    expect(casilla("viernes, 13 de noviembre").querySelector(".etiqueta")).toBeNull();
    // El lector de pantalla sigue oyendo los títulos.
    expect(casilla("viernes, 13 de noviembre")).toHaveTextContent(
      "3 tareas más: Informe, Reunión, Llamar",
    );
  });

  it("en la semana, cada día lleva su nombre y sus etiquetas", async () => {
    pintarConProveedores(<PantallaTareas />);
    await userEvent.click(await screen.findByRole("button", { name: "Semana" }));

    await waitFor(() =>
      expect(casilla("viernes, 13 de noviembre").querySelectorAll(".etiqueta")).toHaveLength(3),
    );
    const nombre = casilla("viernes, 13 de noviembre").querySelector(".dia__semana");
    expect(nombre?.textContent).toMatch(/^vie/i);
  });

  it("el día se abre a pantalla completa, como ventana; Escape lo cierra", async () => {
    pintarConProveedores(<PantallaTareas />);
    await waitFor(() => expect(casilla("viernes, 13 de noviembre")).toHaveTextContent("+3"));

    await userEvent.click(numero("viernes, 13 de noviembre"));

    const dia = screen.getByRole("dialog", { name: "Viernes, 13 de noviembre" });
    expect(within(dia).getByRole("button", { name: "Cerrar el día" })).toHaveFocus();
    expect(within(dia).getByText("Informe")).toBeInTheDocument();

    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    // El foco vuelve al día que lo abrió.
    expect(numero("viernes, 13 de noviembre")).toHaveFocus();
  });

  it("Escape en el campo de la nueva tarea no cierra el día", async () => {
    pintarConProveedores(<PantallaTareas />);
    await waitFor(() => expect(casilla("viernes, 13 de noviembre")).toHaveTextContent("+3"));
    await userEvent.click(numero("viernes, 13 de noviembre"));

    const dia = screen.getByRole("dialog", { name: "Viernes, 13 de noviembre" });
    await userEvent.click(within(dia).getAllByRole("textbox")[0]);
    await userEvent.keyboard("{Escape}");

    expect(screen.getByRole("dialog", { name: "Viernes, 13 de noviembre" })).toBeInTheDocument();
  });
});
