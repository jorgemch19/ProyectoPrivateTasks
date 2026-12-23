// Pruebas de la vista de día del calendario (fase 11B): se abre al pulsar un
// día, en Mes y en Semana; enseña sus tareas en el orden de la casilla; se
// cierra con la X; completar quita la tarea; el buscador también la filtra.
// Y crear tareas desde el día (11C).
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Lista } from "../api/listas";
import type { Tarea } from "../api/tareas";
import { backendFalso, llamadas, respuestaJson } from "../pruebas/backendFalso";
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

  return backendFalso((metodo, url, cuerpo) => {
    if (url === "/api/lists") {
      return respuestaJson(listas);
    }
    if (metodo === "POST" && url === "/api/tasks") {
      // Crear (11C): la tarea nueva sale la primera de su lista, sin hora.
      const nueva = tareaDePrueba(cuerpo.titulo, {
        lista_id: cuerpo.lista_id,
        fecha: cuerpo.fecha ?? null,
        posicion: -1,
      });
      tareas[cuerpo.lista_id].unshift(nueva);
      return respuestaJson(nueva, 201);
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

  it("pulsar fuera de la tarea desplegada la pliega, y el día sigue abierto (15E)", async () => {
    backend();
    await abrirCalendario();
    await userEvent.click(numero("viernes, 13 de noviembre"));
    const titulo = () => within(panel()).queryByRole("textbox", { name: "Título" });

    await userEvent.click(
      within(panel()).getByRole("button", { name: /^Abrir «Enviar la factura»/ }),
    );
    expect(titulo()).toHaveValue("Enviar la factura");

    await userEvent.click(within(panel()).getByRole("heading", { level: 2 }));
    expect(titulo()).not.toBeInTheDocument();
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

/** El campo de título y el desplegable de lista de la caja «Nueva tarea». */
function campoTitulo() {
  return within(panel()).getByRole("textbox", { name: "Nueva tarea para este día" });
}
function desplegableLista() {
  return within(panel()).getByRole("combobox", { name: "Lista" });
}

/** Los cuerpos de los POST enviados al backend. */
function creadas(fetchFalso: ReturnType<typeof backend>) {
  return llamadas(fetchFalso, "POST").map(([, opciones]) => JSON.parse(opciones?.body as string));
}

describe("Vista de día: crear tareas", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-13T12:00:00Z"));
  });

  it("solo se eligen listas visibles, y por defecto la primera", async () => {
    backend();
    await abrirCalendario();
    await userEvent.click(numero("viernes, 13 de noviembre"));

    expect(campoTitulo()).toHaveAttribute("placeholder", "Escribe el título");
    expect(desplegableLista()).toHaveDisplayValue("Universidad");
    const opciones = within(desplegableLista())
      .getAllByRole("option")
      .map((opcion) => opcion.textContent);
    expect(opciones).toEqual(["Universidad", "Trabajo"]); // Compras está oculta
  });

  it("con Enter crea la tarea con la fecha del día; sale en el panel y en su columna", async () => {
    const fetchFalso = backend();
    await abrirCalendario();
    await userEvent.click(numero("viernes, 13 de noviembre"));

    await userEvent.type(campoTitulo(), "  Repasar el tema 4  {Enter}");

    expect(creadas(fetchFalso)).toEqual([
      { lista_id: "universidad", titulo: "Repasar el tema 4", fecha: "2026-11-13" },
    ]);
    // El campo se vacía y el cursor se queda en él, para escribir otra.
    expect(campoTitulo()).toHaveValue("");
    expect(campoTitulo()).toHaveFocus();
    // Sin hora: después de las que tienen hora. Entre las de todo el día,
    // primero Universidad y, dentro de ella, la nueva es la primera.
    await waitFor(() =>
      expect(tareasDelPanel()).toEqual([
        "Examen parcial de Redes",
        "Presentación al cliente",
        "Repasar el tema 4",
        "Tema 3",
        "Enviar la factura",
      ]),
    );
    expect(within(panel()).getByText("5 tareas")).toBeInTheDocument();

    await userEvent.click(
      within(screen.getByRole("navigation", { name: "Pantallas" })).getByRole("button", {
        name: "Tareas",
      }),
    );
    expect(
      await screen.findByRole("checkbox", { name: "Marcar «Repasar el tema 4» como hecha" }),
    ).toBeInTheDocument();
  });

  it("con el botón Añadir y otra lista; la lista elegida se recuerda en otro día", async () => {
    const fetchFalso = backend();
    await abrirCalendario();
    await userEvent.click(numero("viernes, 13 de noviembre"));

    await userEvent.selectOptions(desplegableLista(), "Trabajo");
    await userEvent.type(campoTitulo(), "Llamar a Marta");
    await userEvent.click(within(panel()).getByRole("button", { name: "Añadir" }));

    expect(creadas(fetchFalso)).toEqual([
      { lista_id: "trabajo", titulo: "Llamar a Marta", fecha: "2026-11-13" },
    ]);
    // Tras pulsar Añadir, el cursor vuelve al campo.
    expect(campoTitulo()).toHaveFocus();

    await userEvent.click(numero("lunes, 16 de noviembre"));
    expect(desplegableLista()).toHaveDisplayValue("Trabajo");
    await userEvent.type(campoTitulo(), "Reunión{Enter}");
    expect(creadas(fetchFalso)[1]).toEqual({
      lista_id: "trabajo",
      titulo: "Reunión",
      fecha: "2026-11-16",
    });
    await waitFor(() => expect(tareasDelPanel()).toEqual(["Reunión"]));
  });

  it("con el título vacío no se crea nada", async () => {
    const fetchFalso = backend();
    await abrirCalendario();
    await userEvent.click(numero("viernes, 13 de noviembre"));

    await userEvent.type(campoTitulo(), "   ");
    await userEvent.click(within(panel()).getByRole("button", { name: "Añadir" }));
    await userEvent.type(campoTitulo(), "{Enter}");

    expect(llamadas(fetchFalso, "POST")).toHaveLength(0);
  });

  it("si el servidor falla, avisa con Reintentar, que lo vuelve a enviar", async () => {
    const fetchFalso = backendFalso((metodo, url) => {
      if (metodo === "POST") return respuestaJson({ detail: "error" }, 500);
      if (url === "/api/lists") return respuestaJson([listaDePrueba("casa", "Casa")]);
      return respuestaJson([]);
    });
    pintarConProveedores(<PantallaTareas />);
    const pantallas = within(await screen.findByRole("navigation", { name: "Pantallas" }));
    await userEvent.click(pantallas.getByRole("button", { name: "Calendario" }));
    await userEvent.click(numero("viernes, 13 de noviembre"));

    await userEvent.type(campoTitulo(), "Regar las plantas{Enter}");
    await userEvent.click(await screen.findByRole("button", { name: "Reintentar" }));

    await waitFor(() => expect(llamadas(fetchFalso, "POST")).toHaveLength(2));
    expect(JSON.parse(llamadas(fetchFalso, "POST")[1][1]?.body as string)).toEqual({
      lista_id: "casa",
      titulo: "Regar las plantas",
      fecha: "2026-11-13",
    });
  });

  it("sin listas visibles, pide que muestres alguna", async () => {
    backendFalso((_metodo, url) =>
      url === "/api/lists"
        ? respuestaJson([listaDePrueba("casa", "Casa", 0, "manual", { visible: false })])
        : respuestaJson([]),
    );
    pintarConProveedores(<PantallaTareas />);
    const pantallas = within(await screen.findByRole("navigation", { name: "Pantallas" }));
    await userEvent.click(pantallas.getByRole("button", { name: "Calendario" }));
    await userEvent.click(numero("viernes, 13 de noviembre"));

    expect(
      within(panel()).getByText("Muestra alguna lista para crear tareas aquí."),
    ).toBeInTheDocument();
    expect(within(panel()).queryByRole("textbox")).not.toBeInTheDocument();
  });
});
