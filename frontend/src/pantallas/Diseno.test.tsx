// Pruebas del diseño final (fase 8C): la primera vez sin listas, la cabecera
// con la fecha de hoy, los estados vacíos de las columnas y la animación al
// completar una tarea.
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
 * Un backend falso con las listas y tareas que se le den. Crea listas y
 * completa tareas como el de verdad.
 */
function backendCon(listasIniciales: Lista[], tareas: Record<string, Tarea[]> = {}) {
  let listas = listasIniciales;
  return backendFalso((metodo, url, cuerpo) => {
    if (url === "/api/lists") {
      if (metodo === "POST") {
        const nueva = listaDePrueba("nueva", cuerpo.nombre, listas.length);
        listas = [...listas, nueva];
        tareas[nueva.id] = [];
        return respuestaJson(nueva, 201);
      }
      return respuestaJson(listas);
    }
    const [, , recurso, id] = url.split("/");
    if (recurso === "lists") {
      return respuestaJson(tareas[id] ?? []); // GET /api/lists/{id}/tasks
    }
    // PATCH /api/tasks/{id}
    const tarea = Object.values(tareas).flat().find((otra) => otra.id === id)!;
    Object.assign(tarea, cuerpo);
    return respuestaJson(tarea);
  });
}

/** Simula el ajuste del sistema "reducir movimiento" (prefers-reduced-motion). */
function menosMovimiento(activado: boolean) {
  vi.stubGlobal("matchMedia", (consulta: string) => ({
    matches: activado && consulta.includes("reduce"),
    media: consulta,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

describe("Primera vez, sin listas", () => {
  it("da la bienvenida e invita a crear la primera lista", async () => {
    backendCon([]);
    pintarConProveedores(<PantallaTareas />);

    expect(
      await screen.findByRole("heading", { name: "Te damos la bienvenida a Private Tasks" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Crear lista" })).toBeInTheDocument();
  });

  it("crea la primera lista desde ahí mismo, y aparece su columna", async () => {
    const fetchFalso = backendCon([]);
    pintarConProveedores(<PantallaTareas />);
    const bienvenida = await screen.findByRole("region", {
      name: "Te damos la bienvenida a Private Tasks",
    });

    await userEvent.type(
      within(bienvenida).getByRole("textbox", { name: "Nombre de la lista" }),
      " Universidad {Enter}",
    );

    expect(await screen.findByRole("heading", { name: "Universidad" })).toBeInTheDocument();
    expect(JSON.parse(llamadas(fetchFalso, "POST")[0][1]?.body as string)).toEqual({
      nombre: "Universidad",
    });
    // Ya no es la primera vez.
    expect(screen.queryByText("Te damos la bienvenida a Private Tasks")).not.toBeInTheDocument();
  });

  it("con el nombre vacío no crea nada", async () => {
    const fetchFalso = backendCon([]);
    pintarConProveedores(<PantallaTareas />);
    await screen.findByRole("button", { name: "Crear lista" });

    await userEvent.click(screen.getByRole("button", { name: "Crear lista" }));

    expect(llamadas(fetchFalso, "POST")).toHaveLength(0);
  });
});

describe("Cabecera", () => {
  beforeEach(() => {
    // El viernes 30 de octubre de 2026, como en el boceto. Solo la fecha:
    // los temporizadores siguen siendo reales.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-30T12:00:00Z"));
  });

  it("dice qué día es y cuántas tareas hay para hoy en las listas visibles", async () => {
    backendCon(
      [
        listaDePrueba("trabajo", "Trabajo", 0),
        listaDePrueba("casa", "Casa", 1),
        listaDePrueba("compras", "Compras", 2, "manual", { visible: false }),
      ],
      {
        trabajo: [
          tareaDePrueba("Informe", { fecha: "2026-10-30", hora: "18:00:00" }),
          tareaDePrueba("Llamar", { fecha: "2026-10-30", completada: true }), // hecha
          tareaDePrueba("Reunión", { fecha: "2026-10-31" }), // mañana
          tareaDePrueba("Revisar", { fecha: "2026-10-29" }), // vencida
        ],
        casa: [tareaDePrueba("Alquiler", { fecha: "2026-10-30" })],
        compras: [tareaDePrueba("Pan", { fecha: "2026-10-30" })], // lista oculta
      },
    );
    pintarConProveedores(<PantallaTareas />);

    expect(await screen.findByText("Viernes, 30 de octubre · 2 tareas para hoy")).toBeInTheDocument();
  });

  it("sin tareas para hoy, lo dice", async () => {
    backendCon([listaDePrueba("casa", "Casa")], { casa: [] });
    pintarConProveedores(<PantallaTareas />);

    expect(await screen.findByText("Viernes, 30 de octubre · nada para hoy")).toBeInTheDocument();
  });
});

describe("Estados vacíos de una columna", () => {
  it("una lista sin tareas invita a añadir la primera", async () => {
    backendCon([listaDePrueba("casa", "Casa")], { casa: [] });
    pintarConProveedores(<PantallaTareas />);

    expect(await screen.findByText("No hay tareas")).toBeInTheDocument();
    expect(screen.getByText("Escribe la primera en «Añadir tarea».")).toBeInTheDocument();
  });

  it("una lista con todas sus tareas hechas lo celebra", async () => {
    backendCon([listaDePrueba("casa", "Casa")], {
      casa: [tareaDePrueba("Alquiler", { completada: true })],
    });
    pintarConProveedores(<PantallaTareas />);

    expect(await screen.findByText("¡Todo hecho!")).toBeInTheDocument();
    expect(screen.queryByText("No hay tareas")).not.toBeInTheDocument();
  });
});

describe("Animación al completar", () => {
  /** Una lista "Casa" con una tarea "Alquiler" pendiente. */
  function pintarConUnaTarea() {
    const fetchFalso = backendCon([listaDePrueba("casa", "Casa")], {
      casa: [tareaDePrueba("Alquiler", { lista_id: "casa" })],
    });
    pintarConProveedores(<PantallaTareas />);
    return fetchFalso;
  }

  const casilla = () => screen.getByRole("checkbox", { name: /«Alquiler»/ });

  it("primero se anima y después pasa a Completadas", async () => {
    menosMovimiento(false);
    const fetchFalso = pintarConUnaTarea();
    await screen.findByRole("checkbox", { name: "Marcar «Alquiler» como hecha" });

    await userEvent.click(casilla());

    // Durante la animación: marcada y animándose, pero aún no enviada.
    expect(casilla()).toBeChecked();
    expect(casilla().closest(".tarea")).toHaveClass("tarea--completando");
    expect(llamadas(fetchFalso, "PATCH")).toHaveLength(0);
    // Al terminar (350 ms), se guarda y pasa a Completadas.
    expect(await screen.findByRole("button", { name: "Completadas (1)" })).toBeInTheDocument();
    expect(JSON.parse(llamadas(fetchFalso, "PATCH")[0][1]?.body as string)).toEqual({
      completada: true,
    });
  });

  it("un segundo clic durante la animación la cancela: no se envía nada", async () => {
    menosMovimiento(false);
    const fetchFalso = pintarConUnaTarea();
    await screen.findByRole("checkbox", { name: "Marcar «Alquiler» como hecha" });

    await userEvent.click(casilla());
    await userEvent.click(casilla());

    expect(casilla()).not.toBeChecked();
    expect(casilla().closest(".tarea")).not.toHaveClass("tarea--completando");
    // Pasado el tiempo de la animación, sigue pendiente y sin enviar nada.
    await new Promise((resolver) => setTimeout(resolver, 500));
    expect(casilla()).not.toBeChecked();
    expect(screen.queryByRole("button", { name: /Completadas/ })).not.toBeInTheDocument();
    expect(llamadas(fetchFalso, "PATCH")).toHaveLength(0);
  });

  it("con «reducir movimiento» en el sistema, se completa al momento", async () => {
    menosMovimiento(true);
    const fetchFalso = pintarConUnaTarea();
    await screen.findByRole("checkbox", { name: "Marcar «Alquiler» como hecha" });

    await userEvent.click(casilla());

    // Sin esperar: ya está en Completadas y enviada.
    expect(screen.getByRole("button", { name: "Completadas (1)" })).toBeInTheDocument();
    await waitFor(() => expect(llamadas(fetchFalso, "PATCH")).toHaveLength(1));
  });
});
