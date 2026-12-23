// Pruebas de una columna, con un backend "de mentira":
// se sustituye fetch por una función que responde lo que cada prueba necesita.
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { cambiarEnLista, quitarConSubtareas, type Tarea } from "../api/tareas";
import { arrastrarConTeclado, simularTamanos } from "../pruebas/arrastre";
import { backendFalso, llamadas, respuestaJson } from "../pruebas/backendFalso";
import { listaDePrueba, tareaDePrueba } from "../pruebas/datos";
import { avisoActual, buscarAviso } from "../pruebas/avisos";
import { pintarConProveedores } from "../pruebas/pintar";
import { ordenarTareas } from "../utilidades/ordenarTareas";
import { aplicarOrden } from "../utilidades/reordenar";
import { Columna } from "./Columna";

const lista = listaDePrueba("lista-1", "Trabajo", 0);
const casa = listaDePrueba("lista-2", "Casa", 1);
const universidad = listaDePrueba("lista-3", "Universidad", 2);

const pendiente = tareaDePrueba("Preparar examen", { id: "tarea-1" });

function pintarColumna() {
  pintarConProveedores(
    <Columna lista={lista} listas={[lista, casa, universidad]} onEliminar={vi.fn()} />,
  );
}

/**
 * Un backend falso con memoria: guarda las tareas y aplica los PATCH (con las
 * reglas de subtareas, gracias a cambiarEnLista), los DELETE y los "mover",
 * como haría el servidor. Así, cuando la columna vuelve a pedir las tareas,
 * recibe el resultado del cambio.
 *
 * Cada cambio da a la tarea una versión nueva ("v1", "v2"...). "Deshacer"
 * devuelve las tareas a como estaban antes del último cambio.
 *
 * "reorder" (fase 7) coloca la tarea detrás de `despues_de` entre sus
 * hermanas, como el backend, y responde con la lista.
 */
function backendConTareas(iniciales: Tarea[]) {
  let tareas = iniciales;
  let antes = iniciales;
  let cambios = 0;
  return backendFalso((metodo, url, cuerpo) => {
    // "/api/tasks/tarea-1/undo" → id "tarea-1", accion "undo"
    const [, , recurso, id, accion] = url.split("/");
    if (metodo === "GET" || recurso !== "tasks" || !id) {
      return respuestaJson(tareas);
    }
    if (accion === "undo") {
      tareas = antes;
      return respuestaJson(tareas.find((tarea) => tarea.id === id));
    }
    if (accion === "reorder") {
      const tarea = tareas.find((otra) => otra.id === id)!;
      const orden = ordenarTareas(tareas)
        .filter(
          (otra) =>
            !otra.completada &&
            otra.tarea_padre_id === tarea.tarea_padre_id &&
            otra.id !== id,
        )
        .map((otra) => otra.id);
      const sitio = cuerpo.despues_de === null ? 0 : orden.indexOf(cuerpo.despues_de) + 1;
      orden.splice(sitio, 0, id);
      tareas = aplicarOrden(tareas, orden);
      return respuestaJson(lista);
    }

    antes = tareas;
    const version = `v${++cambios}`;
    const tarea = { ...tareas.find((otra) => otra.id === id)!, actualizada_en: version };
    if (metodo === "PATCH") {
      tareas = cambiarEnLista(tareas, id, cuerpo).map((otra) =>
        otra.id === id ? { ...otra, actualizada_en: version } : otra,
      );
      return respuestaJson(tareas.find((otra) => otra.id === id));
    }
    // DELETE o mover: desaparece de esta lista, con sus subtareas.
    tareas = quitarConSubtareas(tareas, id);
    if (accion === "move") {
      return respuestaJson({ ...tarea, lista_id: cuerpo.lista_id, tarea_padre_id: null });
    }
    return respuestaJson(tarea);
  });
}

/** Abre el menú ⋮ de una tarea y pulsa una de sus opciones. */
async function elegirEnMenu(titulo: string, opcion: string) {
  await userEvent.click(
    await screen.findByRole("button", { name: `Más opciones de «${titulo}»` }),
  );
  await userEvent.click(screen.getByRole("menuitem", { name: opcion }));
}

/** El cuerpo (ya convertido desde JSON) de la petición número `n` a esa dirección. */
function cuerpoDe(fetchFalso: ReturnType<typeof backendFalso>, url: string, n = 0) {
  const peticiones = fetchFalso.mock.calls.filter(([direccion]) => direccion === url);
  return JSON.parse(peticiones[n][1]?.body as string);
}

/** Los títulos de las tareas a la vista, en el orden en que se ven. */
function titulosVisibles() {
  return screen
    .getAllByRole("button", { name: /^Abrir/ })
    .map((boton) => boton.querySelector(".tarea__titulo")?.textContent);
}

/** "Examen" con dos subtareas, y otra tarea "Llamar al banco". */
function examenConTemas(cambios: Record<string, Partial<Tarea>> = {}) {
  return [
    tareaDePrueba("Examen", { posicion: 0, ...cambios["Examen"] }),
    tareaDePrueba("Tema 1", { tarea_padre_id: "Examen", posicion: 0, ...cambios["Tema 1"] }),
    tareaDePrueba("Tema 2", { tarea_padre_id: "Examen", posicion: 1, ...cambios["Tema 2"] }),
    tareaDePrueba("Llamar al banco", { posicion: 1 }),
  ];
}

describe("Columna", () => {
  it("no crea una tarea con el título vacío", async () => {
    const fetchFalso = backendFalso(() => respuestaJson([]));
    pintarColumna();
    await screen.findByText("No hay tareas");

    await userEvent.type(screen.getByLabelText("Añadir tarea"), "   {Enter}");

    expect(llamadas(fetchFalso, "POST")).toHaveLength(0);
  });

  it("crea una tarea al pulsar Intro y vacía el campo", async () => {
    const fetchFalso = backendFalso((metodo) =>
      metodo === "POST"
        ? respuestaJson({ ...pendiente, titulo: "Comprar pan" }, 201)
        : respuestaJson([]),
    );
    pintarColumna();
    const campo = screen.getByLabelText("Añadir tarea");

    await userEvent.type(campo, "  Comprar pan {Enter}");

    await waitFor(() => expect(llamadas(fetchFalso, "POST")).toHaveLength(1));
    const [url, opciones] = llamadas(fetchFalso, "POST")[0];
    expect(url).toBe("/api/tasks");
    expect(JSON.parse(opciones?.body as string)).toEqual({
      lista_id: lista.id,
      titulo: "Comprar pan",
    });
    expect(campo).toHaveValue("");
  });

  it("si no se puede guardar, vuelve atrás y avisa con Reintentar", async () => {
    const fetchFalso = backendFalso((metodo) =>
      metodo === "PATCH" ? respuestaJson({ detail: "error" }, 500) : respuestaJson([pendiente]),
    );
    pintarColumna();
    const casilla = await screen.findByRole("checkbox", {
      name: "Marcar «Preparar examen» como hecha",
    });

    await userEvent.click(casilla);

    // Sale el aviso y la tarea vuelve a estar pendiente.
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se ha podido guardar el cambio",
    );
    expect(
      screen.getByRole("checkbox", { name: "Marcar «Preparar examen» como hecha" }),
    ).not.toBeChecked();

    // "Reintentar" vuelve a enviar el mismo cambio.
    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    await waitFor(() => expect(llamadas(fetchFalso, "PATCH")).toHaveLength(2));
    expect(JSON.parse(llamadas(fetchFalso, "PATCH")[1][1]?.body as string)).toEqual({
      completada: true,
    });
  });

  it("al eliminar, la tarea desaparece al instante", async () => {
    backendConTareas([pendiente]);
    pintarColumna();

    await elegirEnMenu("Preparar examen", "Eliminar");

    expect(screen.queryByText("Preparar examen")).not.toBeInTheDocument();
  });

  // --- Fase 3B ---

  it("cuenta las pendientes y el contador baja al completar una", async () => {
    backendConTareas([
      tareaDePrueba("Uno"),
      tareaDePrueba("Dos"),
      tareaDePrueba("Hecha", { completada: true }),
    ]);
    pintarColumna();
    // Las completadas no cuentan.
    expect(await screen.findByText("2 pendientes")).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("checkbox", { name: "Marcar «Uno» como hecha" }),
    );

    expect(await screen.findByText("1 pendiente")).toBeInTheDocument();
  });

  it("Completadas (n) está plegada por defecto y se abre y se cierra", async () => {
    backendConTareas([
      pendiente,
      tareaDePrueba("Enviar el formulario", { completada: true }),
    ]);
    pintarColumna();
    const seccion = await screen.findByRole("button", { name: "Completadas (1)" });

    expect(seccion).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Enviar el formulario")).not.toBeInTheDocument();

    await userEvent.click(seccion);
    expect(seccion).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Enviar el formulario")).toBeInTheDocument();

    await userEvent.click(seccion);
    expect(screen.queryByText("Enviar el formulario")).not.toBeInTheDocument();
  });

  it("sin completadas no hay sección Completadas", async () => {
    backendConTareas([pendiente]);
    pintarColumna();
    await screen.findByText("Preparar examen");

    expect(screen.queryByRole("button", { name: /Completadas/ })).not.toBeInTheDocument();
  });

  it("la estrella marca la tarea como favorita y la pinta en amarillo", async () => {
    const fetchFalso = backendConTareas([pendiente]);
    pintarColumna();
    const estrella = await screen.findByRole("button", {
      name: "Marcar «Preparar examen» como favorita",
    });
    expect(estrella).toHaveAttribute("aria-pressed", "false");

    await userEvent.click(estrella);

    // Al instante (cambio optimista), sin esperar al servidor.
    expect(estrella).toHaveAttribute("aria-pressed", "true");
    expect(estrella.closest(".tarea")).toHaveClass("tarea--favorita");
    await waitFor(() => expect(llamadas(fetchFalso, "PATCH")).toHaveLength(1));
    expect(JSON.parse(llamadas(fetchFalso, "PATCH")[0][1]?.body as string)).toEqual({
      favorita: true,
    });
  });

  it("al pulsar una tarea se despliega, y abrir otra pliega la primera", async () => {
    backendConTareas([tareaDePrueba("Uno"), tareaDePrueba("Dos")]);
    pintarColumna();

    await userEvent.click(await screen.findByRole("button", { name: "Abrir «Uno»" }));
    expect(screen.getByRole("textbox", { name: "Título" })).toHaveValue("Uno");

    await userEvent.click(screen.getByRole("button", { name: "Abrir «Dos»" }));
    // Solo una desplegada: la de "Dos".
    expect(screen.getAllByRole("textbox", { name: "Título" })).toHaveLength(1);
    expect(screen.getByRole("textbox", { name: "Título" })).toHaveValue("Dos");
  });

  it("el botón Plegar cierra la tarea", async () => {
    backendConTareas([pendiente]);
    pintarColumna();
    await userEvent.click(
      await screen.findByRole("button", { name: "Abrir «Preparar examen»" }),
    );
    const tarea = screen.getByRole("textbox", { name: "Título" }).closest<HTMLElement>(".tarea")!;

    await userEvent.click(within(tarea).getByRole("button", { name: "Plegar" }));

    expect(screen.queryByRole("textbox", { name: "Título" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Abrir «Preparar examen»" })).toBeInTheDocument();
  });

  // --- Retoques de la 15E: plegar al pulsar fuera ---

  /** Pinta la columna con "Preparar examen" y la despliega. */
  async function desplegarExamen() {
    const fetchFalso = backendConTareas([pendiente, tareaDePrueba("Otra", { posicion: 1 })]);
    pintarColumna();
    await userEvent.click(
      await screen.findByRole("button", { name: "Abrir «Preparar examen»" }),
    );
    return fetchFalso;
  }

  it("pulsar fuera de la tarea la pliega y guarda lo escrito", async () => {
    const fetchFalso = await desplegarExamen();
    await userEvent.type(screen.getByRole("textbox", { name: "Descripción" }), "Temas 3 a 6");

    await userEvent.click(screen.getByRole("heading", { name: "Trabajo" }));

    expect(screen.queryByRole("textbox", { name: "Título" })).not.toBeInTheDocument();
    await waitFor(() => expect(llamadas(fetchFalso, "PATCH")).toHaveLength(1));
    expect(cuerpoDe(fetchFalso, "/api/tasks/tarea-1")).toEqual({ descripcion: "Temas 3 a 6" });
  });

  it("pulsar dentro de la tarea, en su estrella o en su menú no la pliega", async () => {
    await desplegarExamen();

    await userEvent.click(screen.getByText("Subtareas"));
    await userEvent.click(
      screen.getByRole("button", { name: "Marcar «Preparar examen» como favorita" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Más opciones de «Preparar examen»" }),
    );

    expect(screen.getByRole("textbox", { name: "Título" })).toBeInTheDocument();
  });

  it("usar la ventana «Fecha y hora», o cerrarla pulsando el fondo, no la pliega", async () => {
    await desplegarExamen();
    const anadirFecha = () => screen.getByRole("button", { name: "Añadir fecha" });

    await userEvent.click(anadirFecha());
    await userEvent.click(document.querySelector(".ventana-fondo")!);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Título" })).toBeInTheDocument();

    await userEvent.click(anadirFecha());
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: /^Mañana / }),
    );
    expect(await screen.findByRole("button", { name: "Fecha: Mañana" })).toBeInTheDocument();
  });

  it("seleccionar texto y soltar fuera no la pliega", async () => {
    await desplegarExamen();

    await userEvent.pointer([
      { keys: "[MouseLeft>]", target: screen.getByRole("textbox", { name: "Título" }) },
      { keys: "[/MouseLeft]", target: screen.getByRole("heading", { name: "Trabajo" }) },
    ]);

    expect(screen.getByRole("textbox", { name: "Título" })).toBeInTheDocument();
  });

  it("con una subtarea a medio escribir, pulsar fuera no la pliega", async () => {
    await desplegarExamen();
    const campo = screen.getByRole("textbox", { name: "Añadir subtarea" });
    await userEvent.type(campo, "Tema 1");

    await userEvent.click(screen.getByRole("heading", { name: "Trabajo" }));

    expect(campo).toHaveValue("Tema 1");
    expect(campo).toBeInTheDocument();
  });

  it("una descripción antigua con líneas vacías alrededor se ve sin ellas", async () => {
    backendConTareas([tareaDePrueba("Compra", { descripcion: "\n\nPan\n\nLeche\n" })]);
    pintarColumna();

    const descripcion = (await screen.findByText(/Pan/)).closest(".tarea__descripcion");
    expect(descripcion?.textContent).toBe("Pan\n\nLeche");
  });

  it("muestra la descripción bajo el título, cortada a dos líneas", async () => {
    backendConTareas([
      tareaDePrueba("Apuntarme al taller", {
        descripcion: ["Plazas limitadas", "Preguntar en secretaría"].join("\n"),
      }),
    ]);
    pintarColumna();

    // Va entera, con sus saltos de línea; el CSS (.tarea__descripcion) la
    // corta a dos líneas con "…". jsdom no pinta, así que eso no se puede
    // comprobar aquí: se mira en el navegador.
    const descripcion = (await screen.findByText(/Plazas limitadas/)).closest(
      ".tarea__descripcion",
    );
    expect(descripcion?.textContent).toBe("Plazas limitadas\nPreguntar en secretaría");
  });

  // --- Fase 5: subtareas ---

  it("las subtareas pendientes salen con sangría debajo de su tarea", async () => {
    backendConTareas(examenConTemas());
    pintarColumna();
    await screen.findByText("Examen");

    expect(titulosVisibles()).toEqual(["Examen", "Tema 1", "Tema 2", "Llamar al banco"]);
    expect(screen.getByText("Tema 1").closest(".tarea")).toHaveClass("tarea--subtarea");
    expect(screen.getByText("Examen").closest(".tarea")).not.toHaveClass("tarea--subtarea");
  });

  it("las subtareas de una favorita también salen en amarillo, sin ser favoritas", async () => {
    backendConTareas(examenConTemas());
    pintarColumna();
    const fila = (titulo: string) => screen.getByText(titulo).closest(".tarea");
    await screen.findByText("Examen");

    await userEvent.click(
      screen.getByRole("button", { name: "Marcar «Examen» como favorita" }),
    );

    // Al instante, sus dos subtareas en amarillo; la otra tarea, no.
    expect(fila("Tema 1")).toHaveClass("tarea--padre-favorita");
    expect(fila("Tema 2")).toHaveClass("tarea--padre-favorita");
    expect(fila("Llamar al banco")).not.toHaveClass("tarea--padre-favorita");
    // Pero no son favoritas: su estrella sigue sin marcar.
    expect(fila("Tema 1")).not.toHaveClass("tarea--favorita");
    expect(
      screen.getByRole("button", { name: "Marcar «Tema 1» como favorita" }),
    ).toHaveAttribute("aria-pressed", "false");

    // Al quitar la estrella de la tarea padre, dejan de estar en amarillo.
    await userEvent.click(
      screen.getByRole("button", { name: "Marcar «Examen» como favorita" }),
    );
    expect(fila("Tema 1")).not.toHaveClass("tarea--padre-favorita");
  });

  it("una subtarea vencida de una favorita sigue en rojo", async () => {
    backendConTareas(
      examenConTemas({ Examen: { favorita: true }, "Tema 1": { fecha: "2020-01-01" } }),
    );
    pintarColumna();
    await screen.findByText("Tema 1");

    // Lleva las dos clases, pero en estilos.css la de vencida va después y
    // gana: el fondo es rojo, como el de una favorita vencida.
    expect(screen.getByText("Tema 1").closest(".tarea")).toHaveClass(
      "tarea--vencida",
      "tarea--padre-favorita",
    );
  });

  it("el contador de la cabecera no cuenta las subtareas", async () => {
    backendConTareas(examenConTemas());
    pintarColumna();

    // Examen y Llamar al banco: 2, aunque haya 4 tareas pendientes.
    expect(await screen.findByText("2 pendientes")).toBeInTheDocument();
  });

  it("completar la tarea padre lleva todo a Completadas, agrupado dentro", async () => {
    backendConTareas(examenConTemas());
    pintarColumna();

    await userEvent.click(
      await screen.findByRole("checkbox", { name: "Marcar «Examen» como hecha" }),
    );

    // Al instante (cambio optimista): las subtareas se van con su tarea padre,
    // y Completadas cuenta solo el primer nivel.
    const seccion = screen.getByRole("button", { name: "Completadas (1)" });
    expect(titulosVisibles()).toEqual(["Llamar al banco"]);

    await userEvent.click(seccion);
    expect(titulosVisibles()).toEqual(["Llamar al banco", "Examen", "Tema 1", "Tema 2"]);
    expect(screen.getByText("Tema 1").closest(".tarea")).toHaveClass("tarea--subtarea");
    expect(screen.queryByText(/^de:/)).not.toBeInTheDocument();
  });

  it("una subtarea completada sola va a Completadas con «de: tarea padre»", async () => {
    backendConTareas(examenConTemas());
    pintarColumna();

    await userEvent.click(
      await screen.findByRole("checkbox", { name: "Marcar «Tema 2» como hecha" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Completadas (1)" }));

    expect(titulosVisibles()).toEqual(["Examen", "Tema 1", "Llamar al banco", "Tema 2"]);
    const fila = screen.getByText("Tema 2").closest(".tarea");
    expect(fila).toHaveTextContent("de: Examen");
    expect(fila).not.toHaveClass("tarea--subtarea");
  });

  it("desmarcar una subtarea de una tarea completada devuelve las dos a pendientes", async () => {
    const hecha = { completada: true, completada_en: "2026-11-20T10:00:00Z" };
    backendConTareas(
      examenConTemas({ Examen: hecha, "Tema 1": hecha, "Tema 2": hecha }),
    );
    pintarColumna();
    await userEvent.click(await screen.findByRole("button", { name: "Completadas (1)" }));

    await userEvent.click(
      screen.getByRole("checkbox", { name: "Marcar «Tema 1» como pendiente" }),
    );

    // Examen y Tema 1 vuelven arriba; Tema 2 sigue completada, ahora sola.
    expect(titulosVisibles()).toEqual(["Examen", "Tema 1", "Llamar al banco", "Tema 2"]);
    expect(screen.getByText("Tema 2").closest(".tarea")).toHaveTextContent("de: Examen");
  });

  it("al eliminar la tarea padre desaparecen también sus subtareas", async () => {
    backendConTareas(examenConTemas());
    pintarColumna();

    await elegirEnMenu("Examen", "Eliminar");

    expect(titulosVisibles()).toEqual(["Llamar al banco"]);
  });

  it("añadir una subtarea desde la tarea desplegada", async () => {
    const fetchFalso = backendConTareas(examenConTemas());
    pintarColumna();
    await userEvent.click(await screen.findByRole("button", { name: "Abrir «Examen»" }));

    await userEvent.type(screen.getByLabelText("Añadir subtarea"), "Tema 3{Enter}");

    await waitFor(() => expect(llamadas(fetchFalso, "POST")).toHaveLength(1));
    expect(JSON.parse(llamadas(fetchFalso, "POST")[0][1]?.body as string)).toEqual({
      lista_id: lista.id,
      titulo: "Tema 3",
      tarea_padre_id: "Examen",
    });
  });

  it("desplegada, sus subtareas se ven dentro, bajo «Subtareas»; plegada, debajo", async () => {
    backendConTareas(examenConTemas());
    pintarColumna();
    const dentroDeLaDesplegada = (titulo: string) =>
      screen.getByRole("button", { name: `Abrir «${titulo}»` }).closest(".tarea--abierta");

    await userEvent.click(await screen.findByRole("button", { name: "Abrir «Examen»" }));

    // Como en el boceto: dentro de la tarea desplegada, con su título.
    const seccion = screen.getByRole("region", { name: "Subtareas" });
    expect(within(seccion).getByRole("button", { name: "Abrir «Tema 1»" })).toBeInTheDocument();
    expect(within(seccion).getByRole("button", { name: "Abrir «Tema 2»" })).toBeInTheDocument();
    expect(within(seccion).getByLabelText("Añadir subtarea")).toBeInTheDocument();
    expect(dentroDeLaDesplegada("Tema 1")).not.toBeNull();

    // Plegada, vuelven a estar debajo, fuera de ella.
    await userEvent.click(screen.getByRole("button", { name: "Plegar" }));
    expect(screen.queryByRole("region", { name: "Subtareas" })).not.toBeInTheDocument();
    expect(dentroDeLaDesplegada("Tema 1")).toBeNull();
    expect(titulosVisibles()).toEqual(["Examen", "Tema 1", "Tema 2", "Llamar al banco"]);
  });

  it("una tarea desplegada sin subtareas también ofrece «Subtareas» para añadirlas", async () => {
    backendConTareas([pendiente]);
    pintarColumna();

    await userEvent.click(
      await screen.findByRole("button", { name: "Abrir «Preparar examen»" }),
    );

    const seccion = screen.getByRole("region", { name: "Subtareas" });
    expect(within(seccion).getByLabelText("Añadir subtarea")).toBeInTheDocument();
  });

  // --- Fase 6: menú ⋮, mover y deshacer ---

  it("el menú ⋮ ofrece Eliminar y mover a las demás listas", async () => {
    backendConTareas([pendiente]);
    pintarColumna();

    await userEvent.click(
      await screen.findByRole("button", { name: "Más opciones de «Preparar examen»" }),
    );

    // Todas las listas menos la suya (Trabajo).
    const opciones = screen.getAllByRole("menuitem").map((opcion) => opcion.textContent);
    expect(opciones).toEqual(["Eliminar", "Casa", "Universidad"]);
    expect(screen.getByRole("group", { name: "Mover a" })).toBeInTheDocument();
  });

  it("el menú se maneja con las flechas y se cierra con Escape", async () => {
    backendConTareas([pendiente]);
    pintarColumna();
    const boton = await screen.findByRole("button", {
      name: "Más opciones de «Preparar examen»",
    });

    await userEvent.click(boton);
    expect(screen.getByRole("menuitem", { name: "Eliminar" })).toHaveFocus();

    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Casa" })).toHaveFocus();
    // Desde la primera, la flecha arriba salta a la última.
    await userEvent.keyboard("{ArrowUp}{ArrowUp}");
    expect(screen.getByRole("menuitem", { name: "Universidad" })).toHaveFocus();

    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(boton).toHaveFocus();
  });

  it("pulsar fuera cierra el menú sin hacer nada", async () => {
    const fetchFalso = backendConTareas([pendiente]);
    pintarColumna();
    await userEvent.click(
      await screen.findByRole("button", { name: "Más opciones de «Preparar examen»" }),
    );

    await userEvent.click(screen.getByRole("heading", { name: "Trabajo" }));

    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    // Solo ha leído (GET): ni ha borrado ni ha movido nada.
    expect(fetchFalso.mock.calls.every(([, opciones]) => opciones?.method === "GET")).toBe(true);
  });

  it("al completar sale «Deshacer», que la devuelve a pendientes", async () => {
    const fetchFalso = backendConTareas([pendiente]);
    pintarColumna();

    await userEvent.click(
      await screen.findByRole("checkbox", { name: "Marcar «Preparar examen» como hecha" }),
    );
    const aviso = await buscarAviso();
    expect(aviso).toHaveTextContent("Tarea completada");

    await userEvent.click(within(aviso).getByRole("button", { name: "Deshacer" }));

    // Envía la versión que devolvió el servidor al completar.
    await waitFor(() =>
      expect(cuerpoDe(fetchFalso, "/api/tasks/tarea-1/undo")).toEqual({
        accion: "completar",
        version: "v1",
      }),
    );
    expect(
      await screen.findByRole("checkbox", { name: "Marcar «Preparar examen» como hecha" }),
    ).not.toBeChecked();
    expect(avisoActual()).not.toBeInTheDocument();
  });

  it("desmarcar una tarea no saca el aviso de Deshacer", async () => {
    const fetchFalso = backendConTareas([
      tareaDePrueba("Hecha", { completada: true, completada_en: "2026-11-20T10:00:00Z" }),
    ]);
    pintarColumna();
    await userEvent.click(await screen.findByRole("button", { name: "Completadas (1)" }));

    await userEvent.click(screen.getByRole("checkbox", { name: "Marcar «Hecha» como pendiente" }));

    await waitFor(() => expect(llamadas(fetchFalso, "PATCH")).toHaveLength(1));
    expect(avisoActual()).not.toBeInTheDocument();
  });

  it("al eliminar sale «Deshacer», que la recupera con sus subtareas", async () => {
    const fetchFalso = backendConTareas(examenConTemas());
    pintarColumna();

    await elegirEnMenu("Examen", "Eliminar");
    const aviso = await buscarAviso();
    expect(aviso).toHaveTextContent("Tarea eliminada");

    await userEvent.click(within(aviso).getByRole("button", { name: "Deshacer" }));

    await waitFor(() =>
      expect(cuerpoDe(fetchFalso, "/api/tasks/Examen/undo")).toEqual({
        accion: "eliminar",
        version: "v1",
      }),
    );
    await waitFor(() =>
      expect(titulosVisibles()).toEqual(["Examen", "Tema 1", "Tema 2", "Llamar al banco"]),
    );
  });

  it("mover a otra lista: desaparece, avisa, y «Deshacer» dice de dónde venía", async () => {
    const fetchFalso = backendConTareas(examenConTemas());
    pintarColumna();

    await elegirEnMenu("Tema 2", "Casa");

    // Al instante, sin esperar al servidor.
    expect(titulosVisibles()).toEqual(["Examen", "Tema 1", "Llamar al banco"]);
    await waitFor(() =>
      expect(cuerpoDe(fetchFalso, "/api/tasks/Tema 2/move")).toEqual({ lista_id: "lista-2" }),
    );
    const aviso = await buscarAviso();
    expect(aviso).toHaveTextContent("Tarea movida a «Casa»");

    await userEvent.click(within(aviso).getByRole("button", { name: "Deshacer" }));

    // Era una subtarea de "Examen", la segunda: ahí debe volver.
    await waitFor(() =>
      expect(cuerpoDe(fetchFalso, "/api/tasks/Tema 2/undo")).toEqual({
        accion: "mover",
        version: "v1",
        lista_id: "lista-1",
        tarea_padre_id: "Examen",
        posicion: 1,
      }),
    );
    await waitFor(() =>
      expect(titulosVisibles()).toEqual(["Examen", "Tema 1", "Tema 2", "Llamar al banco"]),
    );
  });

  it("si ha cambiado desde entonces, no se deshace y un aviso lo explica", async () => {
    let borrada = false;
    backendFalso((metodo, url) => {
      if (url.endsWith("/undo")) {
        return respuestaJson({ detail: "Ha cambiado desde entonces" }, 409);
      }
      if (metodo === "DELETE") {
        borrada = true;
        return respuestaJson({ ...pendiente, actualizada_en: "v1" });
      }
      return respuestaJson(borrada ? [] : [pendiente]);
    });
    pintarColumna();
    await elegirEnMenu("Preparar examen", "Eliminar");

    await userEvent.click(
      within(await buscarAviso()).getByRole("button", { name: "Deshacer" }),
    );

    expect(
      await screen.findByText("No se ha podido deshacer: ha cambiado desde entonces"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Preparar examen")).not.toBeInTheDocument();
    // Sin "Reintentar": volver a intentarlo daría lo mismo.
    expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
  });

  it("si no se puede mover, la tarea vuelve y avisa con Reintentar", async () => {
    backendFalso((_metodo, url) =>
      url.endsWith("/move")
        ? respuestaJson({ detail: "error" }, 500)
        : respuestaJson([pendiente]),
    );
    pintarColumna();

    await elegirEnMenu("Preparar examen", "Universidad");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se ha podido guardar el cambio",
    );
    expect(screen.getByText("Preparar examen")).toBeInTheDocument();
  });

  // --- Fase 7: ordenar arrastrando ---

  describe("ordenar arrastrando", () => {
    // Medidas inventadas para las filas: jsdom no las calcula (ver pruebas/arrastre.ts).
    beforeEach(simularTamanos);
    afterEach(() => vi.restoreAllMocks());

    /** Uno, Dos y Tres, en ese orden. */
    const unoDosTres = () => [
      tareaDePrueba("Uno", { posicion: 0 }),
      tareaDePrueba("Dos", { posicion: 1 }),
      tareaDePrueba("Tres", { posicion: 2 }),
    ];

    it("el subtítulo dice cómo está ordenada la lista", async () => {
      backendConTareas([pendiente]);
      pintarColumna();

      expect(await screen.findByText("Orden manual")).toBeInTheDocument();
    });

    it("las pendientes tienen asa ⠿; las completadas y la desplegada, no", async () => {
      backendConTareas([
        tareaDePrueba("Uno"),
        tareaDePrueba("Dos"),
        tareaDePrueba("Hecha", { completada: true }),
      ]);
      pintarColumna();
      await userEvent.click(await screen.findByRole("button", { name: "Completadas (1)" }));

      expect(screen.getByRole("button", { name: "Mover «Uno»" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Mover «Hecha»" })).not.toBeInTheDocument();

      // Mientras se edita, no se arrastra.
      await userEvent.click(screen.getByRole("button", { name: "Abrir «Uno»" }));
      expect(screen.queryByRole("button", { name: "Mover «Uno»" })).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Mover «Dos»" })).toBeInTheDocument();
    });

    it("arrastrar una tarea la cambia de sitio al instante y lo guarda", async () => {
      const fetchFalso = backendConTareas(unoDosTres());
      pintarColumna();
      await screen.findByText("Uno");

      await arrastrarConTeclado("Uno", "{ArrowDown}");

      expect(titulosVisibles()).toEqual(["Dos", "Uno", "Tres"]);
      // "Ponla detrás de Dos".
      await waitFor(() =>
        expect(cuerpoDe(fetchFalso, "/api/tasks/Uno/reorder")).toEqual({ despues_de: "Dos" }),
      );
      // Al volver a pedir las tareas, el orden se mantiene.
      await waitFor(() => expect(llamadas(fetchFalso, "GET").length).toBeGreaterThan(1));
      expect(titulosVisibles()).toEqual(["Dos", "Uno", "Tres"]);
      // En una lista manual no hay nada que deshacer: no sale ningún aviso.
      expect(avisoActual()).toBeNull();
    });

    it("a la primera posición se envía «despues_de: null»", async () => {
      const fetchFalso = backendConTareas(unoDosTres());
      pintarColumna();
      await screen.findByText("Uno");

      await arrastrarConTeclado("Tres", "{ArrowUp}{ArrowUp}");

      expect(titulosVisibles()).toEqual(["Tres", "Uno", "Dos"]);
      await waitFor(() =>
        expect(cuerpoDe(fetchFalso, "/api/tasks/Tres/reorder")).toEqual({ despues_de: null }),
      );
    });

    it("una tarea se mueve con sus subtareas", async () => {
      backendConTareas(examenConTemas());
      pintarColumna();
      await screen.findByText("Examen");

      await arrastrarConTeclado("Llamar al banco", "{ArrowUp}");

      expect(titulosVisibles()).toEqual(["Llamar al banco", "Examen", "Tema 1", "Tema 2"]);
    });

    it("una subtarea solo se mueve dentro de su tarea", async () => {
      const fetchFalso = backendConTareas(examenConTemas());
      pintarColumna();
      await screen.findByText("Examen");

      // La segunda flecha ya no la lleva más abajo: debajo está otra tarea.
      await arrastrarConTeclado("Tema 1", "{ArrowDown}{ArrowDown}");

      expect(titulosVisibles()).toEqual(["Examen", "Tema 2", "Tema 1", "Llamar al banco"]);
      await waitFor(() =>
        expect(cuerpoDe(fetchFalso, "/api/tasks/Tema 1/reorder")).toEqual({
          despues_de: "Tema 2",
        }),
      );
    });

    it("dentro de la tarea desplegada, las subtareas se siguen ordenando", async () => {
      const fetchFalso = backendConTareas(examenConTemas());
      pintarColumna();
      await userEvent.click(await screen.findByRole("button", { name: "Abrir «Examen»" }));

      await arrastrarConTeclado("Tema 1", "{ArrowDown}");

      const seccion = screen.getByRole("region", { name: "Subtareas" });
      const titulos = within(seccion)
        .getAllByRole("button", { name: /^Abrir/ })
        .map((boton) => boton.textContent);
      expect(titulos).toEqual(["Tema 2", "Tema 1"]);
      await waitFor(() =>
        expect(cuerpoDe(fetchFalso, "/api/tasks/Tema 1/reorder")).toEqual({
          despues_de: "Tema 2",
        }),
      );
    });

    it("Escape cancela: la tarea se queda donde estaba", async () => {
      const fetchFalso = backendConTareas(unoDosTres());
      pintarColumna();
      await screen.findByText("Uno");

      screen.getByRole("button", { name: "Mover «Uno»" }).focus();
      await userEvent.keyboard("[Space]{ArrowDown}{Escape}");

      expect(titulosVisibles()).toEqual(["Uno", "Dos", "Tres"]);
      expect(llamadas(fetchFalso, "POST")).toHaveLength(0);
    });

    it("si no se puede guardar, la tarea vuelve a su sitio y avisa con Reintentar", async () => {
      backendFalso((_metodo, url) =>
        url.endsWith("/reorder")
          ? respuestaJson({ detail: "error" }, 500)
          : respuestaJson(unoDosTres()),
      );
      pintarColumna();
      await screen.findByText("Uno");

      await arrastrarConTeclado("Uno", "{ArrowDown}");

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "No se ha podido guardar el cambio",
      );
      expect(titulosVisibles()).toEqual(["Uno", "Dos", "Tres"]);
    });
  });

  // --- Fase 3C: fechas y colores ---

  describe("con hoy = domingo 22 de noviembre de 2026", () => {
    beforeEach(() => {
      // Solo se falsea la fecha del reloj; los temporizadores siguen siendo reales.
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-11-22T12:00:00Z"));
    });

    it("muestra la fecha relativa bajo el título", async () => {
      backendConTareas([
        tareaDePrueba("Informe", { fecha: "2026-11-22", hora: "18:00:00" }),
        tareaDePrueba("Reunión", { fecha: "2026-11-27" }),
      ]);
      pintarColumna();

      expect(await screen.findByText("Hoy, 18:00")).toBeInTheDocument();
      expect(screen.getByText("Viernes")).toBeInTheDocument();
    });

    it("una tarea vencida sale en rojo", async () => {
      backendConTareas([
        tareaDePrueba("Revisar la propuesta", { fecha: "2026-11-21" }),
        tareaDePrueba("Para hoy", { fecha: "2026-11-22" }),
      ]);
      pintarColumna();

      const vencida = (await screen.findByText("Hace un día")).closest(".tarea");
      expect(vencida).toHaveClass("tarea--vencida");
      expect(screen.getByText("Hoy").closest(".tarea")).not.toHaveClass("tarea--vencida");
    });

    it("vencida y favorita: en rojo y con la estrella a la vista", async () => {
      backendConTareas([
        tareaDePrueba("Pagar el alquiler", { fecha: "2026-11-19", favorita: true }),
      ]);
      pintarColumna();

      const estrella = await screen.findByRole("button", {
        name: "Marcar «Pagar el alquiler» como favorita",
      });
      expect(estrella).toHaveAttribute("aria-pressed", "true");
      // La estrella se ve rellena (el icono, con relleno del color de la estrella).
      expect(estrella.querySelector("svg")).toHaveAttribute("fill", "currentColor");
      expect(estrella.closest(".tarea")).toHaveClass("tarea--vencida", "tarea--favorita");
      expect(screen.getByText("Hace 3 días")).toBeInTheDocument();
    });

    it("una completada con fecha pasada no sale en rojo", async () => {
      backendConTareas([
        tareaDePrueba("Entregada", { fecha: "2026-11-01", completada: true }),
      ]);
      pintarColumna();

      await userEvent.click(await screen.findByRole("button", { name: "Completadas (1)" }));

      expect(screen.getByText("Entregada").closest(".tarea")).not.toHaveClass("tarea--vencida");
    });
  });
});
