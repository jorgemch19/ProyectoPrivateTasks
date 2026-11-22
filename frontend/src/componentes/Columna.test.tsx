// Pruebas de una columna, con un backend "de mentira":
// se sustituye fetch por una función que responde lo que cada prueba necesita.
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Tarea } from "../api/tareas";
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
 * Un backend falso con memoria: guarda las tareas y aplica los PATCH,
 * como haría el servidor. Así, cuando la columna vuelve a pedir las tareas,
 * recibe el resultado del cambio.
 */
function backendConTareas(iniciales: Tarea[]) {
  let tareas = iniciales;
  return backendFalso((metodo, url, cuerpo) => {
    if (metodo === "PATCH") {
      const id = url.split("/").pop();
      tareas = tareas.map((tarea) => (tarea.id === id ? { ...tarea, ...cuerpo } : tarea));
      return respuestaJson(tareas.find((tarea) => tarea.id === id));
    }
    return respuestaJson(tareas);
  });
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
