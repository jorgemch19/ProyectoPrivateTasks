// Pruebas del orden de una lista (fase 7): el botón ⇅ (Mi orden o Fecha) y
// arrastrar en una lista por fecha, que la pasa a manual con aviso y Deshacer.
// Se prueba la pantalla entera porque el modo de orden es de la lista: lo
// guarda la caché de las listas, y la columna lo lee de ahí.
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ModoOrden } from "../api/listas";
import { arrastrarConTeclado, simularTamanos } from "../pruebas/arrastre";
import { buscarAviso } from "../pruebas/avisos";
import { backendFalso, llamadas, respuestaJson } from "../pruebas/backendFalso";
import { listaDePrueba, tareaDePrueba } from "../pruebas/datos";
import { pintarConProveedores } from "../pruebas/pintar";
import { ordenarTareas } from "../utilidades/ordenarTareas";
import { aplicarOrden } from "../utilidades/reordenar";
import { PantallaTareas } from "./PantallaTareas";

const MANUAL = ["Sin fecha", "Viernes", "Jueves 9:00", "Miércoles"];
const POR_FECHA = ["Miércoles", "Jueves 9:00", "Viernes", "Sin fecha"];

/**
 * Un backend falso con una lista, "Trabajo", y cuatro tareas con fechas
 * distintas. En orden manual se ven como MANUAL; por fecha, como POR_FECHA.
 * Cambia el modo, reordena y deshace como el de verdad.
 */
function backendConFechas({
  modo = "manual" as ModoOrden,
  reordenarResponde = 200,
  deshacerResponde = 200,
} = {}) {
  const lista = listaDePrueba("lista-1", "Trabajo", 0, modo);
  let tareas = [
    tareaDePrueba("Sin fecha", { posicion: 0 }),
    tareaDePrueba("Viernes", { posicion: 1, fecha: "2026-11-27" }),
    tareaDePrueba("Jueves 9:00", { posicion: 2, fecha: "2026-11-26", hora: "09:00:00" }),
    tareaDePrueba("Miércoles", { posicion: 3, fecha: "2026-11-25" }),
  ];

  return backendFalso((metodo, url, cuerpo) => {
    if (url === "/api/lists") {
      return respuestaJson([lista]);
    }
    if (url === "/api/lists/lista-1/tasks") {
      return respuestaJson(ordenarTareas(tareas, lista.modo_orden));
    }
    if (metodo === "PATCH") {
      Object.assign(lista, cuerpo, { actualizada_en: "v1" });
      return respuestaJson(lista);
    }
    if (url.endsWith("/reorder")) {
      if (reordenarResponde !== 200) {
        return respuestaJson({ detail: "error" }, reordenarResponde);
      }
      // Parte del orden que se ve y coloca la tarea detrás de `despues_de`.
      const id = url.split("/")[3];
      const orden = ordenarTareas(tareas, lista.modo_orden)
        .map((tarea) => tarea.id)
        .filter((otra) => otra !== id);
      orden.splice(cuerpo.despues_de === null ? 0 : orden.indexOf(cuerpo.despues_de) + 1, 0, id);
      tareas = aplicarOrden(tareas, orden);
      Object.assign(lista, { modo_orden: "manual", actualizada_en: "v2" });
      return respuestaJson(lista);
    }
    // POST /api/lists/lista-1/undo con "orden_manual"
    if (deshacerResponde !== 200) {
      return respuestaJson({ detail: "Ha cambiado desde entonces" }, deshacerResponde);
    }
    tareas = tareas.map((tarea) => ({ ...tarea, posicion: cuerpo.posiciones[tarea.id] }));
    Object.assign(lista, { modo_orden: "fecha", actualizada_en: "v3" });
    return respuestaJson(lista);
  });
}

/** Los títulos de las tareas a la vista, en el orden en que se ven. */
function titulosVisibles() {
  return screen
    .getAllByRole("button", { name: /^Abrir/ })
    .map((boton) => boton.querySelector(".tarea__titulo")?.textContent);
}

/** Abre el menú ⇅ de "Trabajo". */
async function abrirMenuOrden() {
  await userEvent.click(
    await screen.findByRole("button", { name: "Ordenar las tareas de «Trabajo»" }),
  );
}

describe("Orden de una lista", () => {
  beforeEach(simularTamanos);
  afterEach(() => vi.restoreAllMocks());

  it("el menú ⇅ marca el orden elegido", async () => {
    backendConFechas();
    pintarConProveedores(<PantallaTareas />);

    await abrirMenuOrden();

    expect(screen.getByRole("menuitemradio", { name: "Mi orden" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(screen.getByRole("menuitemradio", { name: "Fecha" })).toHaveAttribute(
      "aria-checked",
      "false",
    );
  });

  it("elegir «Fecha» ordena por fecha al instante y lo guarda", async () => {
    const fetchFalso = backendConFechas();
    pintarConProveedores(<PantallaTareas />);
    await screen.findByText("Viernes");
    expect(titulosVisibles()).toEqual(MANUAL);

    await abrirMenuOrden();
    await userEvent.click(screen.getByRole("menuitemradio", { name: "Fecha" }));

    // Al instante (cambio optimista): con hora antes que todo el día, y sin
    // fecha al final.
    expect(titulosVisibles()).toEqual(POR_FECHA);
    expect(screen.getByText("Por fecha")).toBeInTheDocument();
    await waitFor(() => expect(llamadas(fetchFalso, "PATCH")).toHaveLength(1));
    expect(JSON.parse(llamadas(fetchFalso, "PATCH")[0][1]?.body as string)).toEqual({
      modo_orden: "fecha",
    });
  });

  it("volver a «Mi orden» recupera el orden manual", async () => {
    backendConFechas({ modo: "fecha" });
    pintarConProveedores(<PantallaTareas />);
    await screen.findByText("Viernes");
    expect(titulosVisibles()).toEqual(POR_FECHA);

    await abrirMenuOrden();
    await userEvent.click(screen.getByRole("menuitemradio", { name: "Mi orden" }));

    expect(titulosVisibles()).toEqual(MANUAL);
    expect(screen.getByText("Orden manual")).toBeInTheDocument();
  });

  it("elegir el orden que ya estaba no envía nada", async () => {
    const fetchFalso = backendConFechas();
    pintarConProveedores(<PantallaTareas />);

    await abrirMenuOrden();
    await userEvent.click(screen.getByRole("menuitemradio", { name: "Mi orden" }));

    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(llamadas(fetchFalso, "PATCH")).toHaveLength(0);
  });

  it("arrastrar en una lista por fecha la pasa a manual, con aviso y Deshacer", async () => {
    const fetchFalso = backendConFechas({ modo: "fecha" });
    pintarConProveedores(<PantallaTareas />);
    await screen.findByText("Viernes");

    // "Sin fecha" (la última) sube un puesto, por encima de "Viernes".
    await arrastrarConTeclado("Sin fecha", "{ArrowUp}");

    // Al instante: parte del orden por fecha y solo se mueve la arrastrada.
    expect(titulosVisibles()).toEqual(["Miércoles", "Jueves 9:00", "Sin fecha", "Viernes"]);
    expect(screen.getByText("Orden manual")).toBeInTheDocument();
    const aviso = await buscarAviso();
    expect(aviso).toHaveTextContent("Cambiado a orden manual");

    await userEvent.click(within(aviso).getByRole("button", { name: "Deshacer" }));

    // Envía la versión que devolvió el servidor y las posiciones de antes.
    await waitFor(() => expect(llamadas(fetchFalso, "POST")).toHaveLength(2));
    const [url, opciones] = llamadas(fetchFalso, "POST")[1];
    expect(url).toBe("/api/lists/lista-1/undo");
    expect(JSON.parse(opciones?.body as string)).toEqual({
      accion: "orden_manual",
      version: "v2",
      posiciones: { "Sin fecha": 0, Viernes: 1, "Jueves 9:00": 2, Miércoles: 3 },
    });
    // Vuelve a "por fecha", como estaba.
    expect(await screen.findByText("Por fecha")).toBeInTheDocument();
    await waitFor(() => expect(titulosVisibles()).toEqual(POR_FECHA));
  });

  it("si no se puede deshacer, se queda en manual y un aviso lo explica", async () => {
    backendConFechas({ modo: "fecha", deshacerResponde: 409 });
    pintarConProveedores(<PantallaTareas />);
    await screen.findByText("Viernes");
    await arrastrarConTeclado("Sin fecha", "{ArrowUp}");

    await userEvent.click(within(await buscarAviso()).getByRole("button", { name: "Deshacer" }));

    expect(
      await screen.findByText("No se ha podido deshacer: ha cambiado desde entonces"),
    ).toBeInTheDocument();
    expect(screen.getByText("Orden manual")).toBeInTheDocument();
  });

  it("si no se puede guardar el arrastre, todo vuelve a «por fecha» y avisa", async () => {
    backendConFechas({ modo: "fecha", reordenarResponde: 500 });
    pintarConProveedores(<PantallaTareas />);
    await screen.findByText("Viernes");

    await arrastrarConTeclado("Sin fecha", "{ArrowUp}");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se ha podido guardar el cambio",
    );
    expect(screen.getByText("Por fecha")).toBeInTheDocument();
    expect(titulosVisibles()).toEqual(POR_FECHA);
  });
});
