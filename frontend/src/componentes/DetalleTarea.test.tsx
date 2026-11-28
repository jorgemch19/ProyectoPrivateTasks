// Pruebas de la tarea desplegada: editar y guardado automático.
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { backendFalso, llamadas, respuestaJson } from "../pruebas/backendFalso";
import { tareaDePrueba } from "../pruebas/datos";
import { pintarConProveedores } from "../pruebas/pintar";
import { DetalleTarea, PAUSA_GUARDADO } from "./DetalleTarea";

const tarea = tareaDePrueba("Preparar examen", { id: "tarea-1" });

/** Un backend que acepta cualquier cambio y devuelve la tarea cambiada. */
function backendQueAcepta() {
  return backendFalso((_metodo, _url, cuerpo) => respuestaJson({ ...tarea, ...cuerpo }));
}

/** Lo que se ha enviado en cada PATCH, ya convertido desde JSON. */
function cambiosEnviados(fetchFalso: ReturnType<typeof backendFalso>) {
  return llamadas(fetchFalso, "PATCH").map(([, opciones]) =>
    JSON.parse(opciones?.body as string),
  );
}

function pintarDetalle(onPlegar = vi.fn(), tareaPintada = tarea) {
  pintarConProveedores(<DetalleTarea tarea={tareaPintada} onPlegar={onPlegar} />);
  return {
    titulo: screen.getByRole("textbox", { name: "Título" }),
    descripcion: screen.getByRole("textbox", { name: "Descripción" }),
  };
}

describe("DetalleTarea", () => {
  it("guarda el título al salir del campo", async () => {
    const fetchFalso = backendQueAcepta();
    const { titulo } = pintarDetalle();

    await userEvent.clear(titulo);
    await userEvent.type(titulo, "  Preparar el examen de Redes ");
    await userEvent.tab(); // salir del campo

    await waitFor(() =>
      expect(cambiosEnviados(fetchFalso)).toEqual([
        { titulo: "Preparar el examen de Redes" },
      ]),
    );
    expect(titulo).toHaveValue("Preparar el examen de Redes");
    expect(await screen.findByText("Cambios guardados")).toBeInTheDocument();
  });

  it("guarda la descripción al dejar de escribir, una sola vez", async () => {
    // Relojes "de mentira": la prueba decide cuándo pasa el tiempo.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const usuario = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const fetchFalso = backendQueAcepta();
    const { descripcion } = pintarDetalle();

    await usuario.type(descripcion, "Temas 3 a 6");
    // Mientras se escribe, todavía no se ha enviado nada.
    expect(cambiosEnviados(fetchFalso)).toEqual([]);

    vi.advanceTimersByTime(PAUSA_GUARDADO);

    // Un solo envío con el texto completo, no uno por tecla.
    await waitFor(() =>
      expect(cambiosEnviados(fetchFalso)).toEqual([{ descripcion: "Temas 3 a 6" }]),
    );
  });

  it("si se borra el título, al salir vuelve el anterior y no se envía nada", async () => {
    const fetchFalso = backendQueAcepta();
    const { titulo } = pintarDetalle();

    await userEvent.clear(titulo);
    await userEvent.tab();

    expect(titulo).toHaveValue("Preparar examen");
    expect(cambiosEnviados(fetchFalso)).toEqual([]);
  });

  it("al plegar sin cambios no se envía nada", async () => {
    const fetchFalso = backendQueAcepta();
    const onPlegar = vi.fn();
    pintarDetalle(onPlegar);

    await userEvent.click(screen.getByRole("button", { name: "Plegar" }));

    expect(onPlegar).toHaveBeenCalled();
    expect(cambiosEnviados(fetchFalso)).toEqual([]);
  });

  it("si no se puede guardar, avisa y Reintentar vuelve a enviarlo", async () => {
    const fetchFalso = backendFalso(() => respuestaJson({ detail: "error" }, 500));
    const { descripcion } = pintarDetalle();

    await userEvent.type(descripcion, "Algo");
    await userEvent.tab();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se ha podido guardar el cambio",
    );
    // Lo escrito no se pierde: sigue en el campo.
    expect(descripcion).toHaveValue("Algo");

    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    await waitFor(() => expect(cambiosEnviados(fetchFalso)).toHaveLength(2));
    expect(cambiosEnviados(fetchFalso)[1]).toEqual({ descripcion: "Algo" });
  });

  // --- Fase 3C: fecha y hora ---

  it("elegir una fecha la guarda al momento", async () => {
    const fetchFalso = backendQueAcepta();
    pintarDetalle();

    // Los campos de fecha se rellenan de una vez, como al elegir en el calendario.
    fireEvent.change(screen.getByLabelText("Fecha"), { target: { value: "2026-11-27" } });

    await waitFor(() =>
      expect(cambiosEnviados(fetchFalso)).toEqual([{ fecha: "2026-11-27" }]),
    );
  });

  it("sin fecha no se puede poner hora", () => {
    backendQueAcepta();
    pintarDetalle();

    expect(screen.getByLabelText("Hora")).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Quitar fecha" })).not.toBeInTheDocument();
  });

  it("con fecha se puede poner y quitar la hora", async () => {
    const fetchFalso = backendQueAcepta();
    pintarDetalle(vi.fn(), { ...tarea, fecha: "2026-11-27", hora: "18:00:00" });
    const hora = screen.getByLabelText("Hora");
    expect(hora).toBeEnabled();
    expect(hora).toHaveValue("18:00");

    fireEvent.change(hora, { target: { value: "09:30" } });
    fireEvent.change(hora, { target: { value: "" } });

    await waitFor(() =>
      expect(cambiosEnviados(fetchFalso)).toEqual([{ hora: "09:30" }, { hora: null }]),
    );
  });

  it("Quitar fecha envía fecha null (el backend quita también la hora)", async () => {
    const fetchFalso = backendQueAcepta();
    pintarDetalle(vi.fn(), { ...tarea, fecha: "2026-11-27", hora: "18:00:00" });

    await userEvent.click(screen.getByRole("button", { name: "Quitar fecha" }));

    await waitFor(() => expect(cambiosEnviados(fetchFalso)).toEqual([{ fecha: null }]));
  });

  it("una fecha a medio escribir no borra la fecha", () => {
    const fetchFalso = backendQueAcepta();
    pintarDetalle(vi.fn(), { ...tarea, fecha: "2026-11-27" });

    fireEvent.change(screen.getByLabelText("Fecha"), { target: { value: "" } });

    expect(cambiosEnviados(fetchFalso)).toEqual([]);
  });

  // --- Fase 5: subtareas ---

  it("Añadir subtarea crea una subtarea de esta tarea y vacía el campo", async () => {
    const fetchFalso = backendQueAcepta();
    pintarDetalle();
    const campo = screen.getByLabelText("Añadir subtarea");

    await userEvent.type(campo, "  Tema 1 {Enter}");

    await waitFor(() => expect(llamadas(fetchFalso, "POST")).toHaveLength(1));
    const [url, opciones] = llamadas(fetchFalso, "POST")[0];
    expect(url).toBe("/api/tasks");
    expect(JSON.parse(opciones?.body as string)).toEqual({
      lista_id: "lista-1",
      titulo: "Tema 1",
      tarea_padre_id: "tarea-1",
    });
    expect(campo).toHaveValue("");
  });

  it("una subtarea con el título vacío no se crea", async () => {
    const fetchFalso = backendQueAcepta();
    pintarDetalle();

    await userEvent.type(screen.getByLabelText("Añadir subtarea"), "   {Enter}");

    expect(llamadas(fetchFalso, "POST")).toHaveLength(0);
  });

  it("una subtarea no puede tener subtareas: no sale el campo", () => {
    backendQueAcepta();
    pintarDetalle(vi.fn(), { ...tarea, tarea_padre_id: "otra-tarea" });

    expect(screen.queryByLabelText("Añadir subtarea")).not.toBeInTheDocument();
  });

  it("en una tarea completada no sale el campo", () => {
    backendQueAcepta();
    pintarDetalle(vi.fn(), { ...tarea, completada: true });

    expect(screen.queryByLabelText("Añadir subtarea")).not.toBeInTheDocument();
  });
});
