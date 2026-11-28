// Pruebas de una columna, con un backend "de mentira":
// se sustituye fetch por una función que responde lo que cada prueba necesita.
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { cambiarEnLista, type Tarea } from "../api/tareas";
import { backendFalso, llamadas, respuestaJson } from "../pruebas/backendFalso";
import { tareaDePrueba } from "../pruebas/datos";
import { pintarConProveedores } from "../pruebas/pintar";
import { Columna } from "./Columna";

const lista = { id: "lista-1", nombre: "Trabajo", posicion: 0 };

const pendiente = tareaDePrueba("Preparar examen", { id: "tarea-1" });

function pintarColumna() {
  pintarConProveedores(<Columna lista={lista} />);
}

/**
 * Un backend falso con memoria: guarda las tareas y aplica los PATCH (con las
 * reglas de subtareas, gracias a cambiarEnLista) y los DELETE, como haría el
 * servidor. Así, cuando la columna vuelve a pedir las tareas, recibe el
 * resultado del cambio.
 */
function backendConTareas(iniciales: Tarea[]) {
  let tareas = iniciales;
  return backendFalso((metodo, url, cuerpo) => {
    const id = url.split("/").pop()!;
    if (metodo === "PATCH") {
      tareas = cambiarEnLista(tareas, id, cuerpo);
      return respuestaJson(tareas.find((tarea) => tarea.id === id));
    }
    if (metodo === "DELETE") {
      tareas = tareas.filter((tarea) => tarea.id !== id && tarea.tarea_padre_id !== id);
      return new Response(null, { status: 204 });
    }
    return respuestaJson(tareas);
  });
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
    let borrada = false;
    backendFalso((metodo) => {
      if (metodo === "DELETE") {
        borrada = true;
        return new Response(null, { status: 204 });
      }
      return respuestaJson(borrada ? [] : [pendiente]);
    });
    pintarColumna();
    await screen.findByText("Preparar examen");

    await userEvent.click(
      screen.getByRole("button", { name: "Eliminar «Preparar examen»" }),
    );

    await waitFor(() =>
      expect(screen.queryByText("Preparar examen")).not.toBeInTheDocument(),
    );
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
    expect(estrella.closest("li")).toHaveClass("tarea--favorita");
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
    const tarea = screen.getByRole("textbox", { name: "Título" }).closest("li")!;

    await userEvent.click(within(tarea).getByRole("button", { name: "Plegar" }));

    expect(screen.queryByRole("textbox", { name: "Título" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Abrir «Preparar examen»" })).toBeInTheDocument();
  });

  it("muestra la primera línea de la descripción bajo el título", async () => {
    backendConTareas([
      tareaDePrueba("Apuntarme al taller", {
        descripcion: ["Plazas limitadas", "Preguntar en secretaría"].join("\n"),
      }),
    ]);
    pintarColumna();

    expect(await screen.findByText("Plazas limitadas")).toBeInTheDocument();
    expect(screen.queryByText(/Preguntar en secretaría/)).not.toBeInTheDocument();
  });

  // --- Fase 5: subtareas ---

  it("las subtareas pendientes salen con sangría debajo de su tarea", async () => {
    backendConTareas(examenConTemas());
    pintarColumna();
    await screen.findByText("Examen");

    expect(titulosVisibles()).toEqual(["Examen", "Tema 1", "Tema 2", "Llamar al banco"]);
    expect(screen.getByText("Tema 1").closest("li")).toHaveClass("tarea--subtarea");
    expect(screen.getByText("Examen").closest("li")).not.toHaveClass("tarea--subtarea");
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
    expect(screen.getByText("Tema 1").closest("li")).toHaveClass("tarea--subtarea");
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
    const fila = screen.getByText("Tema 2").closest("li");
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
    expect(screen.getByText("Tema 2").closest("li")).toHaveTextContent("de: Examen");
  });

  it("al eliminar la tarea padre desaparecen también sus subtareas", async () => {
    backendConTareas(examenConTemas());
    pintarColumna();

    await userEvent.click(await screen.findByRole("button", { name: "Eliminar «Examen»" }));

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

      const vencida = (await screen.findByText("Hace un día")).closest("li");
      expect(vencida).toHaveClass("tarea--vencida");
      expect(screen.getByText("Hoy").closest("li")).not.toHaveClass("tarea--vencida");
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
      expect(estrella).toHaveTextContent("★");
      expect(estrella.closest("li")).toHaveClass("tarea--vencida", "tarea--favorita");
      expect(screen.getByText("Hace 3 días")).toBeInTheDocument();
    });

    it("una completada con fecha pasada no sale en rojo", async () => {
      backendConTareas([
        tareaDePrueba("Entregada", { fecha: "2026-11-01", completada: true }),
      ]);
      pintarColumna();

      await userEvent.click(await screen.findByRole("button", { name: "Completadas (1)" }));

      expect(screen.getByText("Entregada").closest("li")).not.toHaveClass("tarea--vencida");
    });
  });
});
