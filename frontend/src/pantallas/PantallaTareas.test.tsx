// Pruebas del menú de cada lista (fase 6): cambiar el nombre y eliminarla
// con confirmación y Deshacer. Se prueba la pantalla entera porque, al borrar
// una lista, su columna desaparece y al deshacer vuelve.
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { Lista } from "../api/listas";
import type { Tarea } from "../api/tareas";
import { backendFalso, llamadas, respuestaJson } from "../pruebas/backendFalso";
import { listaDePrueba, tareaDePrueba } from "../pruebas/datos";
import { buscarAviso } from "../pruebas/avisos";
import { pintarConProveedores } from "../pruebas/pintar";
import { PantallaTareas } from "./PantallaTareas";

/**
 * Un backend falso con dos listas: "Trabajo", con 2 tareas principales (una
 * con una subtarea, otra completada), y "Casa", vacía. Cambia el nombre,
 * borra y recupera listas como el de verdad. Al borrar, la versión pasa a "v1".
 * Con `deshacerResponde: 409`, el servidor se niega a deshacer.
 */
function backendConListas({ deshacerResponde = 200 } = {}) {
  let listas: Lista[] = [
    listaDePrueba("lista-1", "Trabajo", 0),
    listaDePrueba("lista-2", "Casa", 1),
  ];
  const tareas: Record<string, Tarea[]> = {
    "lista-1": [
      tareaDePrueba("Informe", { lista_id: "lista-1" }),
      tareaDePrueba("Datos", { lista_id: "lista-1", tarea_padre_id: "Informe" }),
      tareaDePrueba("Llamar", { lista_id: "lista-1", completada: true }),
    ],
    "lista-2": [],
  };
  let borrada: Lista | null = null;

  return backendFalso((metodo, url, cuerpo) => {
    if (url === "/api/lists") {
      return respuestaJson(listas);
    }
    // "/api/lists/lista-1/undo" → id "lista-1", accion "undo"
    const [, , , id, accion] = url.split("/");
    if (accion === "tasks") {
      return respuestaJson(tareas[id]);
    }
    if (accion === "undo") {
      if (deshacerResponde !== 200 || !borrada) {
        return respuestaJson({ detail: "Ha cambiado desde entonces" }, 409);
      }
      listas = [...listas, borrada].sort((a, b) => a.posicion - b.posicion);
      return respuestaJson(borrada);
    }
    const lista = listas.find((otra) => otra.id === id)!;
    if (metodo === "PATCH") {
      Object.assign(lista, { nombre: cuerpo.nombre });
      return respuestaJson(lista);
    }
    // DELETE
    listas = listas.filter((otra) => otra.id !== id);
    borrada = { ...lista, actualizada_en: "v1" };
    return respuestaJson(borrada);
  });
}

/** Abre el menú ⋮ de una lista y pulsa una de sus opciones. */
async function elegirEnMenuDeLista(nombre: string, opcion: string) {
  await userEvent.click(
    await screen.findByRole("button", { name: `Opciones de la lista «${nombre}»` }),
  );
  await userEvent.click(screen.getByRole("menuitem", { name: opcion }));
}

/** Los nombres de las columnas a la vista, de izquierda a derecha. */
function columnas() {
  return screen.getAllByRole("heading", { level: 2 }).map((titulo) => titulo.textContent);
}

describe("Menú de la lista", () => {
  // --- Cambiar el nombre ---

  it("cambia el nombre en la propia cabecera", async () => {
    const fetchFalso = backendConListas();
    pintarConProveedores(<PantallaTareas />);

    await elegirEnMenuDeLista("Trabajo", "Cambiar nombre");
    const campo = screen.getByRole("textbox", { name: "Nombre de la lista" });
    // Empieza con el nombre de ahora, listo para escribir encima.
    expect(campo).toHaveValue("Trabajo");
    expect(campo).toHaveFocus();

    await userEvent.clear(campo);
    await userEvent.type(campo, "  Oficina {Enter}");

    // Al instante (cambio optimista).
    expect(columnas()).toEqual(["Oficina", "Casa"]);
    await waitFor(() => expect(llamadas(fetchFalso, "PATCH")).toHaveLength(1));
    expect(JSON.parse(llamadas(fetchFalso, "PATCH")[0][1]?.body as string)).toEqual({
      nombre: "Oficina",
    });
  });

  it("también guarda al pulsar fuera", async () => {
    const fetchFalso = backendConListas();
    pintarConProveedores(<PantallaTareas />);
    await elegirEnMenuDeLista("Trabajo", "Cambiar nombre");

    // Sin hacer clic en el campo: el nombre ya está seleccionado, y lo que
    // escribes lo sustituye.
    await userEvent.keyboard("Oficina");
    await userEvent.click(screen.getByRole("heading", { name: "Casa" }));

    expect(columnas()).toEqual(["Oficina", "Casa"]);
    await waitFor(() => expect(llamadas(fetchFalso, "PATCH")).toHaveLength(1));
  });

  it("si borras el nombre, se recupera el anterior y no se envía nada", async () => {
    const fetchFalso = backendConListas();
    pintarConProveedores(<PantallaTareas />);
    await elegirEnMenuDeLista("Trabajo", "Cambiar nombre");

    await userEvent.clear(screen.getByRole("textbox", { name: "Nombre de la lista" }));
    await userEvent.keyboard("   {Enter}");

    expect(columnas()).toEqual(["Trabajo", "Casa"]);
    expect(llamadas(fetchFalso, "PATCH")).toHaveLength(0);
  });

  it("Escape deja el nombre como estaba", async () => {
    const fetchFalso = backendConListas();
    pintarConProveedores(<PantallaTareas />);
    await elegirEnMenuDeLista("Trabajo", "Cambiar nombre");

    await userEvent.keyboard("Oficina{Escape}");

    expect(columnas()).toEqual(["Trabajo", "Casa"]);
    expect(llamadas(fetchFalso, "PATCH")).toHaveLength(0);
  });

  // --- Eliminar ---

  it("pide confirmación diciendo cuántas tareas tiene", async () => {
    backendConListas();
    pintarConProveedores(<PantallaTareas />);
    // Espera a que lleguen las tareas, para que la confirmación sepa cuántas son.
    await screen.findByText("Informe");

    await elegirEnMenuDeLista("Trabajo", "Eliminar lista");

    const ventana = screen.getByRole("alertdialog", { name: "¿Eliminar «Trabajo»?" });
    // Informe y Llamar (la completada cuenta; la subtarea Datos, no).
    expect(ventana).toHaveAccessibleDescription("También se eliminarán sus 2 tareas.");
    // El foco empieza en Cancelar: Intro sin mirar no borra nada.
    expect(within(ventana).getByRole("button", { name: "Cancelar" })).toHaveFocus();
  });

  it("con una lista vacía, la confirmación lo dice", async () => {
    backendConListas();
    pintarConProveedores(<PantallaTareas />);
    await screen.findByText("Informe");

    await elegirEnMenuDeLista("Casa", "Eliminar lista");

    expect(screen.getByRole("alertdialog")).toHaveAccessibleDescription("La lista está vacía.");
  });

  it("Cancelar (o Escape) no borra nada", async () => {
    const fetchFalso = backendConListas();
    pintarConProveedores(<PantallaTareas />);

    await elegirEnMenuDeLista("Trabajo", "Eliminar lista");
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

    await elegirEnMenuDeLista("Trabajo", "Eliminar lista");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

    expect(llamadas(fetchFalso, "DELETE")).toHaveLength(0);
    expect(columnas()).toEqual(["Trabajo", "Casa"]);
  });

  it("Tab no sale de la ventana de confirmación", async () => {
    backendConListas();
    pintarConProveedores(<PantallaTareas />);
    await elegirEnMenuDeLista("Trabajo", "Eliminar lista");
    const ventana = screen.getByRole("alertdialog");

    await userEvent.tab();
    expect(within(ventana).getByRole("button", { name: "Eliminar" })).toHaveFocus();
    await userEvent.tab();
    expect(within(ventana).getByRole("button", { name: "Cancelar" })).toHaveFocus();
  });

  it("al confirmar, la lista desaparece y «Deshacer» la recupera", async () => {
    const fetchFalso = backendConListas();
    pintarConProveedores(<PantallaTareas />);
    await screen.findByText("Informe");
    await elegirEnMenuDeLista("Trabajo", "Eliminar lista");

    await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));

    // Al instante (cambio optimista).
    expect(columnas()).toEqual(["Casa"]);
    const aviso = await buscarAviso();
    expect(aviso).toHaveTextContent("Lista «Trabajo» eliminada");

    await userEvent.click(within(aviso).getByRole("button", { name: "Deshacer" }));

    // Envía la versión que devolvió el servidor al borrar.
    await waitFor(() => expect(llamadas(fetchFalso, "POST")).toHaveLength(1));
    const [url, opciones] = llamadas(fetchFalso, "POST")[0];
    expect(url).toBe("/api/lists/lista-1/undo");
    expect(JSON.parse(opciones?.body as string)).toEqual({
      accion: "eliminar",
      version: "v1",
    });
    // Vuelve, en su sitio y con sus tareas.
    await waitFor(() => expect(columnas()).toEqual(["Trabajo", "Casa"]));
    expect(await screen.findByText("Informe")).toBeInTheDocument();
  });

  it("si no se puede deshacer, la lista sigue borrada y un aviso lo explica", async () => {
    backendConListas({ deshacerResponde: 409 });
    pintarConProveedores(<PantallaTareas />);
    await elegirEnMenuDeLista("Trabajo", "Eliminar lista");
    await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));

    await userEvent.click(
      within(await buscarAviso()).getByRole("button", { name: "Deshacer" }),
    );

    expect(
      await screen.findByText("No se ha podido deshacer: ha cambiado desde entonces"),
    ).toBeInTheDocument();
    expect(columnas()).toEqual(["Casa"]);
  });
});
