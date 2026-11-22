// Pruebas de la tarea desplegada: editar y guardado automático.
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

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

function pintarDetalle(onPlegar = vi.fn()) {
  pintarConProveedores(<DetalleTarea tarea={tarea} onPlegar={onPlegar} />);
  return {
    titulo: screen.getByRole("textbox", { name: "Título" }),
    descripcion: screen.getByRole("textbox", { name: "Descripción" }),
  };
}

afterEach(() => {
  vi.useRealTimers();
});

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
});
