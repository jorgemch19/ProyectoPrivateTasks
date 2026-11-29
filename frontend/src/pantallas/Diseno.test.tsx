// Pruebas del diseño final (fase 8C): la primera vez sin listas, la cabecera
// con la fecha de hoy, los estados vacíos de las columnas y la animación al
// completar una tarea.
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Lista } from "../api/listas";
import type { Tarea } from "../api/tareas";
import { backendFalso, llamadas, respuestaJson } from "../pruebas/backendFalso";
import { listaDePrueba, tareaDePrueba } from "../pruebas/datos";
import { pintarConProveedores } from "../pruebas/pintar";
import { horaEn, hoyEn, zonaHoraria } from "../utilidades/fechas";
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

describe("Fechas (fase 8D)", () => {
  // Las 12:00 UTC del 22 de noviembre. Las horas de las tareas se calculan
  // con las mismas funciones de la app, para que las pruebas funcionen en
  // cualquier zona horaria (en Docker es UTC; en Windows, la de Madrid).
  const INSTANTE = new Date("2026-11-22T12:00:00Z");
  const hoy = () => hoyEn(zonaHoraria(), INSTANTE);
  /** La hora local ("HH:MM:00") de un instante. */
  const horaLocal = (instante: string) => `${horaEn(zonaHoraria(), new Date(instante))}:00`;

  /** La fila de una tarea, por su título. */
  const fila = (titulo: string) => screen.getByText(titulo).closest(".tarea");

  it("hoy, en verde; de hoy con la hora pasada, en rojo; las demás, en gris", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(INSTANTE);
    backendCon([listaDePrueba("casa", "Casa")], {
      casa: [
        tareaDePrueba("Esta mañana", { fecha: hoy(), hora: horaLocal("2026-11-22T09:00:00Z") }),
        tareaDePrueba("Esta noche", { fecha: hoy(), hora: horaLocal("2026-11-22T20:00:00Z") }),
        tareaDePrueba("Otro día", { fecha: "2026-12-15" }),
      ],
    });
    pintarConProveedores(<PantallaTareas />);
    await screen.findByText("Esta mañana");

    // Su hora ya ha pasado: vencida (rojo), aunque sea de hoy.
    expect(fila("Esta mañana")).toHaveClass("tarea--vencida");
    expect(fila("Esta mañana")!.querySelector(".tarea__fecha")).not.toHaveClass(
      "tarea__fecha--hoy",
    );
    // Hoy y aún no ha llegado: en verde.
    expect(fila("Esta noche")).not.toHaveClass("tarea--vencida");
    expect(fila("Esta noche")!.querySelector(".tarea__fecha")).toHaveClass("tarea__fecha--hoy");
    // Otro día: ni verde ni rojo.
    expect(fila("Otro día")!.querySelector(".tarea__fecha")).not.toHaveClass(
      "tarea__fecha--hoy",
    );
    expect(fila("Otro día")).not.toHaveClass("tarea--vencida");
  });

  it("al pasar la hora de una tarea, se pone en rojo sola, sin recargar", async () => {
    // Se falsean también los temporizadores: el reloj de la app mira la hora
    // cada 15 segundos, y aquí se adelanta el tiempo sin esperar.
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    vi.setSystemTime(INSTANTE);
    backendCon([listaDePrueba("casa", "Casa")], {
      casa: [
        // Hoy, un minuto después de "ahora".
        tareaDePrueba("Llamar", { fecha: hoy(), hora: horaLocal("2026-11-22T12:01:00Z") }),
      ],
    });
    pintarConProveedores(<PantallaTareas />);
    await screen.findByText("Llamar");
    expect(fila("Llamar")).not.toHaveClass("tarea--vencida");

    // Pasan dos minutos.
    act(() => {
      vi.advanceTimersByTime(2 * 60 * 1000);
    });

    expect(fila("Llamar")).toHaveClass("tarea--vencida");
  });

  it("en la tarea desplegada, la fecha y la hora son pastillas: «Hoy» y la hora", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(INSTANTE);
    const hora = horaLocal("2026-11-22T20:00:00Z"); // esta noche
    backendCon([listaDePrueba("casa", "Casa")], {
      casa: [tareaDePrueba("Cena", { fecha: hoy(), hora })],
    });
    pintarConProveedores(<PantallaTareas />);

    await userEvent.click(await screen.findByRole("button", { name: "Abrir «Cena»" }));

    const desplegada = within(document.querySelector<HTMLElement>(".tarea--abierta")!);
    const pastillaFecha = desplegada.getByLabelText("Fecha").closest(".pastilla");
    const pastillaHora = desplegada.getByLabelText("Hora").closest(".pastilla");
    expect(pastillaFecha).toHaveTextContent("Hoy");
    expect(pastillaHora).toHaveTextContent(hora.slice(0, 5).replace(/^0/, ""));
    expect(pastillaFecha).not.toHaveClass("pastilla--vencida");
    // La ✕ quita la fecha.
    expect(desplegada.getByRole("button", { name: "Quitar fecha" })).toBeInTheDocument();
  });

  it("sin fecha, las pastillas invitan a añadirla, y la de la hora está apagada", async () => {
    backendCon([listaDePrueba("casa", "Casa")], { casa: [tareaDePrueba("Sin fecha")] });
    pintarConProveedores(<PantallaTareas />);

    await userEvent.click(await screen.findByRole("button", { name: "Abrir «Sin fecha»" }));

    const desplegada = within(document.querySelector<HTMLElement>(".tarea--abierta")!);
    expect(desplegada.getByLabelText("Fecha").closest(".pastilla")).toHaveTextContent(
      "Añadir fecha",
    );
    expect(desplegada.getByLabelText("Hora")).toBeDisabled();
    expect(desplegada.getByLabelText("Hora").closest(".pastilla")).toHaveTextContent(
      "Añadir hora",
    );
    expect(desplegada.queryByRole("button", { name: "Quitar fecha" })).not.toBeInTheDocument();
  });

  it("una tarea vencida lleva la pastilla de la fecha en rojo", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(INSTANTE);
    backendCon([listaDePrueba("casa", "Casa")], {
      casa: [tareaDePrueba("Alquiler", { fecha: "2026-11-01" })],
    });
    pintarConProveedores(<PantallaTareas />);

    await userEvent.click(await screen.findByRole("button", { name: "Abrir «Alquiler»" }));

    const desplegada = within(document.querySelector<HTMLElement>(".tarea--abierta")!);
    expect(desplegada.getByLabelText("Fecha").closest(".pastilla")).toHaveClass(
      "pastilla--vencida",
    );
  });
});
