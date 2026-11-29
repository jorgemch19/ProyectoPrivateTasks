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

// --- Fase 7C: arrastrar columnas ---

/**
 * Un backend falso con tres listas vacías: Trabajo, Casa y Universidad, de
 * izquierda a derecha. Reordena las listas como el de verdad.
 */
function backendConTresListas({ reordenarResponde = 200 } = {}) {
  let listas = [
    listaDePrueba("trabajo", "Trabajo", 0),
    listaDePrueba("casa", "Casa", 1),
    listaDePrueba("universidad", "Universidad", 2),
  ];
  return backendFalso((metodo, url, cuerpo) => {
    if (url === "/api/lists") {
      return respuestaJson(listas);
    }
    if (url.endsWith("/tasks")) {
      return respuestaJson([]);
    }
    if (url.endsWith("/reorder")) {
      if (reordenarResponde !== 200) {
        return respuestaJson({ detail: "error" }, reordenarResponde);
      }
      const id = url.split("/")[3];
      const orden = listas.map((lista) => lista.id).filter((otra) => otra !== id);
      orden.splice(cuerpo.despues_de === null ? 0 : orden.indexOf(cuerpo.despues_de) + 1, 0, id);
      listas = aplicarOrden(listas, orden).sort((a, b) => a.posicion - b.posicion);
      return respuestaJson(listas.find((lista) => lista.id === id));
    }
    return respuestaJson({ detail: `No esperado: ${metodo} ${url}` }, 500);
  });
}

/** Los nombres de las columnas, de izquierda a derecha. */
function columnas() {
  return screen.getAllByRole("heading", { level: 2 }).map((titulo) => titulo.textContent);
}

/** Arrastra una columna con el teclado, desde el asa ⠿ de su cabecera. */
function arrastrarColumna(nombre: string, teclas: string) {
  return arrastrarConTeclado(nombre, teclas, `Mover la lista «${nombre}»`);
}

describe("Arrastrar columnas", () => {
  beforeEach(simularTamanos);
  afterEach(() => vi.restoreAllMocks());

  it("una columna cambia de sitio al instante y se guarda", async () => {
    const fetchFalso = backendConTresListas();
    pintarConProveedores(<PantallaTareas />);
    await screen.findByRole("heading", { name: "Universidad" });

    await arrastrarColumna("Trabajo", "{ArrowRight}");

    expect(columnas()).toEqual(["Casa", "Trabajo", "Universidad"]);
    // "Ponla a la derecha de Casa".
    await waitFor(() => expect(llamadas(fetchFalso, "POST")).toHaveLength(1));
    const [url, opciones] = llamadas(fetchFalso, "POST")[0];
    expect(url).toBe("/api/lists/trabajo/reorder");
    expect(JSON.parse(opciones?.body as string)).toEqual({ despues_de: "casa" });
    // Al volver a pedir las listas (como al recargar), el orden se mantiene.
    await waitFor(() =>
      expect(llamadas(fetchFalso, "GET").filter(([u]) => u === "/api/lists")).toHaveLength(2),
    );
    expect(columnas()).toEqual(["Casa", "Trabajo", "Universidad"]);
  });

  it("a la izquierda del todo se envía «despues_de: null»", async () => {
    const fetchFalso = backendConTresListas();
    pintarConProveedores(<PantallaTareas />);
    await screen.findByRole("heading", { name: "Universidad" });

    await arrastrarColumna("Universidad", "{ArrowLeft}{ArrowLeft}");

    expect(columnas()).toEqual(["Universidad", "Trabajo", "Casa"]);
    await waitFor(() => expect(llamadas(fetchFalso, "POST")).toHaveLength(1));
    expect(JSON.parse(llamadas(fetchFalso, "POST")[0][1]?.body as string)).toEqual({
      despues_de: null,
    });
  });

  it("Escape cancela: la columna se queda donde estaba", async () => {
    const fetchFalso = backendConTresListas();
    pintarConProveedores(<PantallaTareas />);
    await screen.findByRole("heading", { name: "Universidad" });

    screen.getByRole("button", { name: "Mover la lista «Trabajo»" }).focus();
    await userEvent.keyboard("[Space]{ArrowRight}{Escape}");

    expect(columnas()).toEqual(["Trabajo", "Casa", "Universidad"]);
    expect(llamadas(fetchFalso, "POST")).toHaveLength(0);
  });

  it("si no se puede guardar, la columna vuelve a su sitio y avisa con Reintentar", async () => {
    backendConTresListas({ reordenarResponde: 500 });
    pintarConProveedores(<PantallaTareas />);
    await screen.findByRole("heading", { name: "Universidad" });

    await arrastrarColumna("Trabajo", "{ArrowRight}");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se ha podido guardar el cambio",
    );
    expect(columnas()).toEqual(["Trabajo", "Casa", "Universidad"]);
  });

  it("mientras se cambia el nombre, la columna no se arrastra", async () => {
    backendConTresListas();
    pintarConProveedores(<PantallaTareas />);
    await userEvent.click(
      await screen.findByRole("button", { name: "Opciones de la lista «Casa»" }),
    );
    await userEvent.click(screen.getByRole("menuitem", { name: "Cambiar nombre" }));

    expect(screen.queryByRole("button", { name: "Mover la lista «Casa»" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mover la lista «Trabajo»" })).toBeInTheDocument();
  });
});
