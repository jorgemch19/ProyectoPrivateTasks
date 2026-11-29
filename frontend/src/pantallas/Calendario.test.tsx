// Pruebas de la pantalla Calendario (fase 10): cómo se llega desde el panel,
// la rejilla del mes, hoy resaltado y los botones ‹ Hoy › (10A); las tareas
// de cada día, el "+N" y el buscador (10B).
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { backendFalso, respuestaJson } from "../pruebas/backendFalso";
import type { Lista } from "../api/listas";
import type { Tarea } from "../api/tareas";
import { listaDePrueba, tareaDePrueba } from "../pruebas/datos";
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

/**
 * Un backend con tres listas, como en el boceto: Universidad y Trabajo
 * (visibles) y Compras (oculta). Completa tareas y oculta listas como el de
 * verdad.
 */
function backendConTareas() {
  const listas: Lista[] = [
    listaDePrueba("universidad", "Universidad", 0, "manual", { icono: "graduation-cap" }),
    listaDePrueba("trabajo", "Trabajo", 1, "manual", { icono: "briefcase", color: "morado" }),
    listaDePrueba("compras", "Compras", 2, "manual", { color: "gris", visible: false }),
  ];
  const de = (
    lista_id: string,
    titulo: string,
    fecha: string | null,
    otros: Partial<Tarea> = {},
  ) => tareaDePrueba(titulo, { lista_id, fecha, ...otros });
  const tareas: Record<string, Tarea[]> = {
    universidad: [
      de("universidad", "Examen parcial de Redes", "2026-11-13", { hora: "09:00:00" }),
      de("universidad", "Entregar la práctica", "2026-11-10"), // vencida
      de("universidad", "Leer el artículo", "2026-10-31"), // del mes de antes
      de("universidad", "Matrícula", "2026-11-26", { completada: true }),
      de("universidad", "Apuntes", null),
    ],
    trabajo: [
      de("trabajo", "Presentación al cliente", "2026-11-13", { hora: "12:00:00" }),
      de("trabajo", "Enviar la factura", "2026-11-13"),
      de("trabajo", "Cierre del trimestre", "2026-11-23"),
    ],
    compras: [de("compras", "Pan", "2026-11-13")],
  };

  return backendFalso((_metodo, url, cuerpo) => {
    if (url === "/api/lists") {
      return respuestaJson(listas);
    }
    // "/api/lists/trabajo/tasks" → recurso "lists", id "trabajo", accion "tasks"
    const [, , recurso, id, accion] = url.split("/");
    if (recurso === "tasks") {
      // PATCH /api/tasks/{id}: completar una tarea.
      const tarea = Object.values(tareas)
        .flat()
        .find((otra) => otra.id === id)!;
      Object.assign(tarea, cuerpo);
      return respuestaJson(tarea);
    }
    if (accion === "tasks") {
      return respuestaJson(tareas[id]);
    }
    // PATCH /api/lists/{id}: mostrar u ocultar.
    const lista = listas.find((otra) => otra.id === id)!;
    Object.assign(lista, cuerpo);
    return respuestaJson(lista);
  });
}

/** La casilla de un día, por cómo empieza lo que oye el lector de pantalla. */
function casilla(nombre: string) {
  return screen.getByRole("cell", { name: new RegExp(`^${nombre}`) });
}

/** Las etiquetas de un día: lo que se ve de cada una ("9:00 Examen…"). */
function etiquetas(nombre: string) {
  return [...casilla(nombre).querySelectorAll(".etiqueta")].map((etiqueta) =>
    [...etiqueta.querySelectorAll(".etiqueta__hora, .etiqueta__titulo")]
      .map((parte) => parte.textContent)
      .join(" "),
  );
}

/** Abre el calendario y espera a que lleguen las tareas. */
async function abrirConTareas() {
  pintarConProveedores(<PantallaTareas />);
  await abrirCalendario();
  await waitFor(() => expect(etiquetas("viernes, 13 de noviembre")).not.toHaveLength(0));
}

describe("Calendario: tareas", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-13T12:00:00Z"));
  });

  it("cada tarea pendiente con fecha sale en su día, con su icono y el color de su lista", async () => {
    backendConTareas();
    await abrirConTareas();

    expect(etiquetas("lunes, 23 de noviembre")).toEqual(["Cierre del trimestre"]);
    const etiqueta = casilla("lunes, 23 de noviembre").querySelector(".etiqueta")!;
    // toHaveStyle no entiende los colores con var(): se mira el atributo.
    expect(etiqueta.getAttribute("style")).toContain(
      "background-color: var(--lista-morado-fondo)",
    );
    expect(etiqueta.querySelector("svg")).toBeInTheDocument();
    // Al pasar el ratón, el título entero con su lista.
    expect(etiqueta).toHaveAttribute("title", "Cierre del trimestre · Trabajo");
    // Las completadas y las que no tienen fecha, no.
    expect(screen.queryByText("Matrícula")).not.toBeInTheDocument();
    expect(screen.queryByText("Apuntes")).not.toBeInTheDocument();
  });

  it("también salen las de los días de los meses de al lado", async () => {
    backendConTareas();
    await abrirConTareas();

    expect(etiquetas("sábado, 31 de octubre")).toEqual(["Leer el artículo"]);
  });

  it("con tres tareas en un día, se ven las tres, primero las que tienen hora", async () => {
    backendConTareas();
    await abrirConTareas();

    expect(etiquetas("viernes, 13 de noviembre")).toEqual([
      "9:00 Examen parcial de Redes",
      "12:00 Presentación al cliente",
      "Enviar la factura",
    ]);
    expect(casilla("viernes, 13 de noviembre").querySelector(".dia__mas")).toBeNull();
  });

  it("las vencidas, en rojo", async () => {
    backendConTareas();
    await abrirConTareas();

    const vencida = casilla("martes, 10 de noviembre").querySelector(".etiqueta")!;
    expect(vencida).toHaveClass("etiqueta--vencida");
    expect(vencida).toHaveTextContent("vencida"); // para el lector de pantalla
    expect(casilla("lunes, 23 de noviembre").querySelector(".etiqueta")).not.toHaveClass(
      "etiqueta--vencida",
    );
  });

  it("las de una lista oculta no salen; al ocultar una lista, sus tareas desaparecen", async () => {
    backendConTareas();
    await abrirConTareas();
    expect(screen.queryByText("Pan")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Ocultar «Trabajo»" }));

    expect(screen.queryByText("Cierre del trimestre")).not.toBeInTheDocument();
    expect(etiquetas("viernes, 13 de noviembre")).toEqual(["9:00 Examen parcial de Redes"]);
  });

  it("el buscador también filtra el calendario", async () => {
    backendConTareas();
    await abrirConTareas();

    await userEvent.type(screen.getByRole("searchbox"), "examen");

    expect(etiquetas("viernes, 13 de noviembre")).toEqual(["9:00 Examen parcial de Redes"]);
    expect(screen.queryByText("Cierre del trimestre")).not.toBeInTheDocument();
  });

  it("al completar una tarea en Tareas, ya no sale en el calendario", async () => {
    backendConTareas();
    pintarConProveedores(<PantallaTareas />);
    const casilla_ = await screen.findByRole("checkbox", {
      name: "Marcar «Cierre del trimestre» como hecha",
    });

    await userEvent.click(casilla_);
    // Hay una animación breve antes de enviar: se espera a que se complete.
    await waitFor(() =>
      expect(
        screen.queryByRole("checkbox", { name: "Marcar «Cierre del trimestre» como hecha" }),
      ).not.toBeInTheDocument(),
    );
    await abrirCalendario();
    await waitFor(() => expect(etiquetas("viernes, 13 de noviembre")).not.toHaveLength(0));

    expect(screen.queryByText("Cierre del trimestre")).not.toBeInTheDocument();
  });
});

describe("Calendario: días llenos", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-13T12:00:00Z"));
  });

  it("con cinco tareas, como el 13 del boceto: dos etiquetas, tres iconos y «+3»", async () => {
    const tareas = ["Uno", "Dos", "Tres", "Cuatro", "Cinco"].map((titulo, posicion) =>
      tareaDePrueba(titulo, { lista_id: "casa", fecha: "2026-11-13", posicion }),
    );
    backendFalso((_metodo, url) =>
      url === "/api/lists"
        ? respuestaJson([listaDePrueba("casa", "Casa", 0, "manual", { icono: "house" })])
        : respuestaJson(tareas),
    );
    await abrirConTareas();

    const dia = casilla("viernes, 13 de noviembre");
    expect(etiquetas("viernes, 13 de noviembre")).toEqual(["Uno", "Dos"]);
    const mas = dia.querySelector(".dia__mas")!;
    expect(mas.querySelectorAll("svg")).toHaveLength(3);
    expect(mas.querySelector(".dia__contador")).toHaveTextContent("+3");
    // Lo que oye el lector de pantalla y lo que sale al pasar el ratón.
    expect(within(dia).getByText("3 tareas más: Tres, Cuatro, Cinco")).toBeInTheDocument();
    expect(mas).toHaveAttribute("title", ["Tres", "Cuatro", "Cinco"].join("\n"));
  });
});

describe("Calendario: vista de semana (10C)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-13T12:00:00Z"));
  });

  /** Pulsa Mes o Semana en la cabecera. */
  async function elegir(modo: "Mes" | "Semana") {
    await userEvent.click(screen.getByRole("button", { name: modo }));
  }

  it("Semana enseña la semana de hoy, de lunes a domingo, con sus tareas", async () => {
    backendConTareas();
    await abrirConTareas();
    expect(screen.getByRole("button", { name: "Mes" })).toHaveAttribute("aria-pressed", "true");

    await elegir("Semana");

    expect(screen.getByRole("button", { name: "Semana" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(titulo()).toBe("9–15 nov 2026");
    const semana = screen.getByRole("table", { name: "9–15 de noviembre de 2026" });
    expect(within(semana).getAllByRole("cell")).toHaveLength(7);
    expect(casilla("viernes, 13 de noviembre")).toHaveAttribute("aria-current", "date");
    expect(etiquetas("viernes, 13 de noviembre")).toEqual([
      "9:00 Examen parcial de Redes",
      "12:00 Presentación al cliente",
      "Enviar la factura",
    ]);
    expect(etiquetas("martes, 10 de noviembre")).toEqual(["Entregar la práctica"]);
    // La del 23 es de otra semana.
    expect(screen.queryByText("Cierre del trimestre")).not.toBeInTheDocument();
  });

  it("‹ y › van de semana en semana, y Hoy vuelve a la de hoy", async () => {
    backendConTareas();
    await abrirConTareas();
    await elegir("Semana");

    await userEvent.click(screen.getByRole("button", { name: "Semana siguiente" }));
    expect(titulo()).toBe("16–22 nov 2026");
    await userEvent.click(screen.getByRole("button", { name: "Semana siguiente" }));
    expect(titulo()).toBe("23–29 nov 2026");
    expect(etiquetas("lunes, 23 de noviembre")).toEqual(["Cierre del trimestre"]);

    await userEvent.click(screen.getByRole("button", { name: "Hoy" }));
    expect(titulo()).toBe("9–15 nov 2026");

    await userEvent.click(screen.getByRole("button", { name: "Semana anterior" }));
    expect(titulo()).toBe("2–8 nov 2026");
  });

  it("desde otro mes, Semana enseña la semana del día 1, y Mes vuelve a ese mes", async () => {
    backendConTareas();
    await abrirConTareas();
    await userEvent.click(screen.getByRole("button", { name: "Mes siguiente" }));
    await userEvent.click(screen.getByRole("button", { name: "Mes siguiente" }));
    expect(titulo()).toBe("Enero de 2027");

    await elegir("Semana");
    // Con "espacios finos" ( ) a los lados del guion, como los pone Intl.
    expect(titulo()).toBe("28 dic 2026 – 3 ene 2027");

    await elegir("Mes");
    expect(titulo()).toBe("Enero de 2027");
  });

  it("en la semana caben hasta 10 etiquetas; con más, el mismo «+N»", async () => {
    const tareas = Array.from({ length: 11 }, (_, posicion) =>
      tareaDePrueba(`Tarea ${posicion + 1}`, { lista_id: "casa", fecha: "2026-11-13", posicion }),
    );
    backendFalso((_metodo, url) =>
      url === "/api/lists"
        ? respuestaJson([listaDePrueba("casa", "Casa")])
        : respuestaJson(tareas),
    );
    await abrirConTareas();
    // En el mes: 2 etiquetas y «+9».
    expect(etiquetas("viernes, 13 de noviembre")).toHaveLength(2);

    await elegir("Semana");

    expect(etiquetas("viernes, 13 de noviembre")).toHaveLength(9);
    expect(casilla("viernes, 13 de noviembre").querySelector(".dia__contador")).toHaveTextContent(
      "+2",
    );
  });
});
