// Pruebas del panel izquierdo (fase 8): las listas con su contador, mostrar
// y ocultar, y "Nueva lista". Se prueba la pantalla entera porque ocultar una
// lista en el panel hace desaparecer su columna.
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Lista } from "../api/listas";
import type { Tarea } from "../api/tareas";
import { PantallaTareas } from "../pantallas/PantallaTareas";
import { arrastrarConTeclado, simularTamanos } from "../pruebas/arrastre";
import { backendFalso, llamadas, respuestaJson } from "../pruebas/backendFalso";
import { listaDePrueba, tareaDePrueba } from "../pruebas/datos";
import { pintarConProveedores } from "../pruebas/pintar";
import { aplicarOrden } from "../utilidades/reordenar";
import { contarPendientes } from "../utilidades/subtareas";

/**
 * Un backend falso con tres listas, como en el boceto:
 * - "Universidad" (visible): 2 tareas pendientes, una subtarea y una completada.
 * - "Casa" (visible): vacía.
 * - "Compras" (oculta): 5 tareas pendientes.
 * Cambia, crea y reordena listas como el de verdad. Como él, calcula el
 * contador `pendientes` de cada lista con sus tareas, cada vez que responde.
 * Con `cambiarResponde: 500`, no se puede guardar ningún cambio de una lista.
 */
function backendConPanel({ cambiarResponde = 200 } = {}) {
  let listas: Lista[] = [
    listaDePrueba("universidad", "Universidad", 0, "manual", { icono: "graduation-cap" }),
    listaDePrueba("casa", "Casa", 1, "manual", { icono: "house", color: "naranja" }),
    listaDePrueba("compras", "Compras", 2, "manual", { color: "gris", visible: false }),
  ];
  const tareas: Record<string, Tarea[]> = {
    universidad: [
      tareaDePrueba("Examen", { lista_id: "universidad" }),
      tareaDePrueba("Ejercicios", { lista_id: "universidad", tarea_padre_id: "Examen" }),
      tareaDePrueba("Artículo", { lista_id: "universidad", posicion: 1 }),
      tareaDePrueba("Beca", { lista_id: "universidad", completada: true }),
    ],
    casa: [],
    compras: ["Pan", "Leche", "Huevos", "Fruta", "Café"].map((titulo) =>
      tareaDePrueba(titulo, { lista_id: "compras" }),
    ),
  };
  /** La lista tal como la manda el servidor: con su contador al día. */
  const conContador = (lista: Lista) => ({
    ...lista,
    pendientes: contarPendientes(tareas[lista.id] ?? []),
  });

  return backendFalso((metodo, url, cuerpo) => {
    if (url === "/api/lists") {
      if (metodo === "POST") {
        const nueva = listaDePrueba("nueva", cuerpo.nombre, listas.length);
        listas = [...listas, nueva];
        return respuestaJson(conContador(nueva), 201);
      }
      return respuestaJson(listas.map(conContador));
    }
    // "/api/lists/casa/tasks" → id "casa", accion "tasks"
    const [, , recurso, id, accion] = url.split("/");
    if (recurso === "tasks") {
      // PATCH /api/tasks/{id}: completar una tarea.
      const tarea = Object.values(tareas).flat().find((otra) => otra.id === id)!;
      Object.assign(tarea, cuerpo);
      return respuestaJson(tarea);
    }
    if (accion === "tasks") {
      return respuestaJson(tareas[id]);
    }
    if (accion === "reorder") {
      const orden = listas.map((lista) => lista.id).filter((otra) => otra !== id);
      orden.splice(cuerpo.despues_de === null ? 0 : orden.indexOf(cuerpo.despues_de) + 1, 0, id);
      listas = aplicarOrden(listas, orden).sort((a, b) => a.posicion - b.posicion);
      return respuestaJson(listas.find((lista) => lista.id === id));
    }
    // PATCH /api/lists/{id}
    if (cambiarResponde !== 200) {
      return respuestaJson({ detail: "error" }, cambiarResponde);
    }
    const lista = listas.find((otra) => otra.id === id)!;
    Object.assign(lista, cuerpo);
    return respuestaJson(conContador(lista));
  });
}

/** El panel izquierdo. */
function panel() {
  return within(screen.getByRole("navigation", { name: "Listas" }));
}

/** Los nombres de las listas en el panel, de arriba abajo. */
function listasDelPanel() {
  return panel()
    .getAllByRole("listitem")
    .map((fila) => fila.querySelector(".panel__nombre")?.textContent);
}

/** El número que se ve junto a una lista del panel. */
function contador(nombre: string) {
  const fila = panel().getByText(nombre).closest("li")!;
  return fila.querySelector(".panel__contador [aria-hidden]")?.textContent;
}

/** Los nombres de las columnas a la vista, de izquierda a derecha. */
function columnas() {
  return screen.getAllByRole("heading", { level: 2 }).map((titulo) => titulo.textContent);
}

describe("Panel izquierdo", () => {
  it("muestra todas las listas, también las ocultas, con su contador", async () => {
    backendConPanel();
    pintarConProveedores(<PantallaTareas />);

    await screen.findByRole("heading", { name: "Universidad" });
    expect(listasDelPanel()).toEqual(["Universidad", "Casa", "Compras"]);
    // Las visibles cuentan sus tareas (sin subtareas ni completadas)...
    await waitFor(() => expect(contador("Universidad")).toBe("2"));
    expect(contador("Casa")).toBe("0");
    // ...y la oculta usa el número del servidor.
    expect(contador("Compras")).toBe("5");
    // El lector de pantalla oye "2 pendientes".
    expect(panel().getByText("2 pendientes")).toBeInTheDocument();
  });

  it("las listas ocultas no son columna", async () => {
    backendConPanel();
    pintarConProveedores(<PantallaTareas />);

    await screen.findByRole("heading", { name: "Universidad" });
    expect(columnas()).toEqual(["Universidad", "Casa"]);
  });

  it("no pide las tareas de las listas ocultas", async () => {
    const fetchFalso = backendConPanel();
    pintarConProveedores(<PantallaTareas />);

    await screen.findByRole("heading", { name: "Universidad" });
    await waitFor(() => expect(contador("Universidad")).toBe("2"));
    const pedidas = llamadas(fetchFalso, "GET").map(([url]) => url);
    expect(pedidas).not.toContain("/api/lists/compras/tasks");
  });

  it("el contador del panel cambia al instante al completar una tarea", async () => {
    backendConPanel();
    pintarConProveedores(<PantallaTareas />);
    await waitFor(() => expect(contador("Universidad")).toBe("2"));

    await userEvent.click(
      await screen.findByRole("checkbox", { name: "Marcar «Artículo» como hecha" }),
    );

    expect(contador("Universidad")).toBe("1");
  });

  it("el ojo oculta una lista al instante: deja de ser columna y sigue en el panel", async () => {
    const fetchFalso = backendConPanel();
    pintarConProveedores(<PantallaTareas />);
    await screen.findByRole("heading", { name: "Casa" });

    await userEvent.click(panel().getByRole("button", { name: "Ocultar «Casa»" }));

    expect(columnas()).toEqual(["Universidad"]);
    expect(listasDelPanel()).toEqual(["Universidad", "Casa", "Compras"]);
    expect(panel().getByText("Casa").closest("li")).toHaveClass("panel__lista--oculta");
    await waitFor(() => expect(llamadas(fetchFalso, "PATCH")).toHaveLength(1));
    const [url, opciones] = llamadas(fetchFalso, "PATCH")[0];
    expect(url).toBe("/api/lists/casa");
    expect(JSON.parse(opciones?.body as string)).toEqual({ visible: false });
  });

  it("al ocultar una lista, su contador sigue al día", async () => {
    backendConPanel();
    pintarConProveedores(<PantallaTareas />);
    await waitFor(() => expect(contador("Universidad")).toBe("2"));
    // Completo una: ya son 1, aunque al cargar las listas el servidor dijo 2.
    // (Que no se vea el 2 ni un momento lo prueba listaConCambios, en
    // api/listas.test.ts.)
    await userEvent.click(
      await screen.findByRole("checkbox", { name: "Marcar «Artículo» como hecha" }),
    );

    await userEvent.click(panel().getByRole("button", { name: "Ocultar «Universidad»" }));

    expect(contador("Universidad")).toBe("1");
  });

  it("el ojo vuelve a mostrar una lista oculta", async () => {
    const fetchFalso = backendConPanel();
    pintarConProveedores(<PantallaTareas />);
    await screen.findByRole("heading", { name: "Universidad" });

    await userEvent.click(panel().getByRole("button", { name: "Mostrar «Compras»" }));

    expect(await screen.findByRole("heading", { name: "Compras" })).toBeInTheDocument();
    expect(columnas()).toEqual(["Universidad", "Casa", "Compras"]);
    expect(panel().getByRole("button", { name: "Ocultar «Compras»" })).toBeInTheDocument();
    await waitFor(() => expect(llamadas(fetchFalso, "PATCH")).toHaveLength(1));
    expect(JSON.parse(llamadas(fetchFalso, "PATCH")[0][1]?.body as string)).toEqual({
      visible: true,
    });
  });

  it("si no se puede guardar, la lista vuelve a verse y avisa con Reintentar", async () => {
    backendConPanel({ cambiarResponde: 500 });
    pintarConProveedores(<PantallaTareas />);
    await screen.findByRole("heading", { name: "Casa" });

    await userEvent.click(panel().getByRole("button", { name: "Ocultar «Casa»" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se ha podido guardar el cambio",
    );
    expect(columnas()).toEqual(["Universidad", "Casa"]);
  });

  it("si todas las listas están ocultas, lo dice", async () => {
    backendFalso((_metodo, url) =>
      url === "/api/lists"
        ? respuestaJson([listaDePrueba("compras", "Compras", 0, "manual", { visible: false })])
        : respuestaJson([]),
    );
    pintarConProveedores(<PantallaTareas />);

    expect(await screen.findByText(/Todas tus listas están ocultas/)).toBeInTheDocument();
  });

  // --- Nueva lista ---

  it("«Nueva lista» crea una lista con el nombre escrito", async () => {
    const fetchFalso = backendConPanel();
    pintarConProveedores(<PantallaTareas />);
    await screen.findByRole("heading", { name: "Universidad" });

    await userEvent.click(panel().getByRole("button", { name: "Nueva lista" }));
    await userEvent.type(panel().getByLabelText("Nombre de la lista"), "  Trabajo {Enter}");

    expect(await screen.findByRole("heading", { name: "Trabajo" })).toBeInTheDocument();
    const [, opciones] = llamadas(fetchFalso, "POST")[0];
    expect(JSON.parse(opciones?.body as string)).toEqual({ nombre: "Trabajo" });
  });

  it("con el nombre vacío no se crea nada, y Escape cierra el formulario", async () => {
    const fetchFalso = backendConPanel();
    pintarConProveedores(<PantallaTareas />);
    await screen.findByRole("heading", { name: "Universidad" });

    await userEvent.click(panel().getByRole("button", { name: "Nueva lista" }));
    await userEvent.type(panel().getByLabelText("Nombre de la lista"), "   {Enter}");
    expect(llamadas(fetchFalso, "POST")).toHaveLength(0);

    await userEvent.keyboard("{Escape}");
    expect(panel().getByRole("button", { name: "Nueva lista" })).toBeInTheDocument();
  });
});

describe("Arrastrar columnas con listas ocultas", () => {
  beforeEach(simularTamanos);
  afterEach(() => vi.restoreAllMocks());

  it("la lista arrastrada se coloca entre todas, y las ocultas no se mueven", async () => {
    const fetchFalso = backendConPanel();
    pintarConProveedores(<PantallaTareas />);
    await screen.findByRole("heading", { name: "Universidad" });
    // Muestro "Compras" y oculto "Casa": columnas Universidad y Compras; en
    // el panel, Universidad, Casa (oculta) y Compras.
    await userEvent.click(panel().getByRole("button", { name: "Mostrar «Compras»" }));
    await userEvent.click(panel().getByRole("button", { name: "Ocultar «Casa»" }));
    await screen.findByRole("heading", { name: "Compras" });
    expect(columnas()).toEqual(["Universidad", "Compras"]);

    await arrastrarConTeclado("Compras", "{ArrowLeft}", "Mover la lista «Compras»");

    expect(columnas()).toEqual(["Compras", "Universidad"]);
    // "Compras", la primera de todas; "Casa", oculta, sigue detrás de Universidad.
    expect(listasDelPanel()).toEqual(["Compras", "Universidad", "Casa"]);
    await waitFor(() => expect(llamadas(fetchFalso, "POST")).toHaveLength(1));
    expect(JSON.parse(llamadas(fetchFalso, "POST")[0][1]?.body as string)).toEqual({
      despues_de: null,
    });
  });
});
