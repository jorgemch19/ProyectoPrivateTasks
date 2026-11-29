// Pruebas de la pantalla Calendario (fase 10): cómo se llega desde el panel,
// la rejilla del mes, hoy resaltado y los botones ‹ Hoy ›.
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { backendFalso, respuestaJson } from "../pruebas/backendFalso";
import { listaDePrueba } from "../pruebas/datos";
import { pintarConProveedores } from "../pruebas/pintar";
import { PantallaTareas } from "./PantallaTareas";

/** Un backend con una lista vacía: en la 10A, el calendario aún no tiene tareas. */
function backendSencillo() {
  return backendFalso((_metodo, url) =>
    url === "/api/lists"
      ? respuestaJson([listaDePrueba("universidad", "Universidad")])
      : respuestaJson([]),
  );
}

/** Las pantallas del panel izquierdo. */
function pantallas() {
  return within(screen.getByRole("navigation", { name: "Pantallas" }));
}

/** Abre el calendario desde el panel y espera a que salga el mes. */
async function abrirCalendario() {
  await userEvent.click(await pantallas().findByRole("button", { name: "Calendario" }));
  return screen.findByRole("table");
}

/** El título de la pantalla (el <h1>). */
function titulo() {
  return screen.getByRole("heading", { level: 1 }).textContent;
}

describe("Calendario", () => {
  beforeEach(() => {
    // El viernes 13 de noviembre de 2026, como el día elegido en el boceto.
    // Solo la fecha: los temporizadores siguen siendo reales.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-13T12:00:00Z"));
  });

  it("se abre desde el panel: cambia la dirección y dejan de verse las columnas", async () => {
    backendSencillo();
    pintarConProveedores(<PantallaTareas />);
    await screen.findByRole("heading", { level: 2, name: "Universidad" });

    await abrirCalendario();

    expect(window.location.hash).toBe("#calendario");
    expect(titulo()).toBe("Noviembre de 2026");
    expect(pantallas().getByRole("button", { name: "Calendario" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(pantallas().getByRole("button", { name: "Tareas" })).not.toHaveAttribute(
      "aria-current",
    );
    expect(screen.queryByRole("heading", { level: 2 })).not.toBeInTheDocument();
  });

  it("con #calendario en la dirección, empieza en el calendario (al recargar)", async () => {
    window.history.replaceState(null, "", "/#calendario");
    backendSencillo();
    pintarConProveedores(<PantallaTareas />);

    expect(await screen.findByRole("table", { name: "noviembre de 2026" })).toBeInTheDocument();
  });

  it("la semana empieza en lunes y se rellena con los días de los meses de al lado", async () => {
    backendSencillo();
    pintarConProveedores(<PantallaTareas />);
    const mes = await abrirCalendario();

    const columnas = within(mes)
      .getAllByRole("columnheader")
      .map((columna) => columna.textContent);
    // Se ve "lun" (en mayúsculas por CSS) y el lector de pantalla oye "lunes".
    expect(columnas[0]).toBe("lunlunes");
    expect(within(mes).getByRole("columnheader", { name: "domingo" })).toBeInTheDocument();

    // Del lunes 26 de octubre al domingo 6 de diciembre: seis semanas.
    const dias = within(mes).getAllByRole("cell");
    expect(dias).toHaveLength(42);
    expect(dias[0]).toHaveAccessibleName("lunes, 26 de octubre de 2026");
    expect(dias.at(-1)).toHaveAccessibleName("domingo, 6 de diciembre de 2026");
    expect(dias[0]).toHaveClass("dia--otro-mes");
    expect(dias[6]).not.toHaveClass("dia--otro-mes"); // el 1 de noviembre
  });

  it("hoy está resaltado, y solo hoy", async () => {
    backendSencillo();
    pintarConProveedores(<PantallaTareas />);
    const mes = await abrirCalendario();

    const resaltados = within(mes)
      .getAllByRole("cell")
      .filter((dia) => dia.getAttribute("aria-current") === "date");
    expect(resaltados).toHaveLength(1);
    expect(resaltados[0]).toHaveAccessibleName("viernes, 13 de noviembre de 2026");
    expect(resaltados[0]).toHaveClass("dia--hoy");
  });

  it("‹ y › cambian de mes, también de año, y Hoy vuelve al mes de hoy", async () => {
    backendSencillo();
    pintarConProveedores(<PantallaTareas />);
    await abrirCalendario();

    await userEvent.click(screen.getByRole("button", { name: "Mes siguiente" }));
    await userEvent.click(screen.getByRole("button", { name: "Mes siguiente" }));
    expect(titulo()).toBe("Enero de 2027");
    expect(screen.getByRole("table", { name: "enero de 2027" })).toBeInTheDocument();
    // En enero no está hoy.
    expect(document.querySelector('[aria-current="date"]')).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Hoy" }));
    expect(titulo()).toBe("Noviembre de 2026");

    await userEvent.click(screen.getByRole("button", { name: "Mes anterior" }));
    expect(titulo()).toBe("Octubre de 2026");
  });

  it("al ir a Tareas y volver, el calendario sigue en el mismo mes", async () => {
    backendSencillo();
    pintarConProveedores(<PantallaTareas />);
    await abrirCalendario();
    await userEvent.click(screen.getByRole("button", { name: "Mes anterior" }));

    await userEvent.click(pantallas().getByRole("button", { name: "Tareas" }));
    expect(await screen.findByRole("heading", { level: 2, name: "Universidad" })).toBeVisible();
    await abrirCalendario();

    expect(titulo()).toBe("Octubre de 2026");
  });
});
