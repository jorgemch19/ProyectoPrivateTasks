// Pruebas de la ventana "Fecha y hora". Hoy es siempre el domingo 29 de
// noviembre de 2026 (se le pasa a la ventana), así que no dependen del día
// en que se ejecuten.
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { SelectorFecha } from "./SelectorFecha";

const HOY = "2026-11-29";

type Opciones = {
  fecha?: string | null;
  hora?: string | null;
  desde?: "fecha" | "hora";
};

/** Pinta la ventana y devuelve las funciones espía de elegir y cerrar. */
function pintar({ fecha = null, hora = null, desde = "fecha" }: Opciones = {}) {
  const onElegir = vi.fn();
  const onCerrar = vi.fn();
  render(
    <SelectorFecha
      fecha={fecha}
      hora={hora}
      hoy={HOY}
      desde={desde}
      onElegir={onElegir}
      onCerrar={onCerrar}
    />,
  );
  return { onElegir, onCerrar };
}

/** El botón de un día, por su nombre completo. */
function dia(nombre: string) {
  return screen.getByRole("button", { name: nombre });
}

/** El mes que se ve en el calendario. */
function mes() {
  return document.querySelector(".calendario__mes")?.textContent;
}

describe("SelectorFecha: la ventana", () => {
  it("es una ventana con su título, en el centro (fuera de la tarea)", () => {
    pintar();

    const ventana = screen.getByRole("dialog", { name: "Fecha y hora" });
    expect(ventana).toHaveAttribute("aria-modal", "true");
    // Pintada con un portal: cuelga directamente de <body>.
    expect(ventana.closest(".ventana-fondo")?.parentElement).toBe(document.body);
  });

  it("sin fecha, enseña el mes de hoy, con hoy marcado y el foco en hoy", () => {
    pintar();

    expect(mes()).toBe("noviembre de 2026");
    const hoy = dia("domingo, 29 de noviembre de 2026");
    expect(hoy).toHaveAttribute("aria-current", "date");
    expect(hoy).toHaveFocus();
  });

  it("con fecha, enseña su mes, con el día elegido marcado y con el foco", () => {
    pintar({ fecha: "2027-01-15" });

    expect(mes()).toBe("enero de 2027");
    const elegido = dia("viernes, 15 de enero de 2027");
    expect(elegido).toHaveAttribute("aria-pressed", "true");
    expect(elegido).toHaveFocus();
  });

  it("Escape cierra sin cambiar nada", async () => {
    const { onElegir, onCerrar } = pintar();

    await userEvent.keyboard("{Escape}");

    expect(onCerrar).toHaveBeenCalledOnce();
    expect(onElegir).not.toHaveBeenCalled();
  });

  it("la X y pulsar fuera también la cierran", async () => {
    const { onCerrar } = pintar();

    await userEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    fireEvent.pointerDown(document.querySelector(".ventana-fondo")!);

    expect(onCerrar).toHaveBeenCalledTimes(2);
  });

  it("Tab no sale de la ventana", async () => {
    pintar();
    // El foco empieza en hoy; Mayús+Tab hasta dar la vuelta.
    const primero = screen.getByRole("button", { name: "Cerrar" });
    primero.focus();

    await userEvent.tab({ shift: true });

    // Sin fecha, la hora está desactivada: lo último es el día de hoy.
    expect(dia("domingo, 29 de noviembre de 2026")).toHaveFocus();
    await userEvent.tab();
    expect(primero).toHaveFocus();
  });
});

describe("SelectorFecha: elegir el día", () => {
  it("al pulsar un día del mes, guarda esa fecha", async () => {
    const { onElegir } = pintar();

    await userEvent.click(dia("viernes, 20 de noviembre de 2026"));

    expect(onElegir).toHaveBeenCalledWith({ fecha: "2026-11-20" });
  });

  it("pulsar el día que ya tenía solo cierra", async () => {
    const { onElegir, onCerrar } = pintar({ fecha: "2026-11-20" });

    await userEvent.click(dia("viernes, 20 de noviembre de 2026"));

    expect(onElegir).not.toHaveBeenCalled();
    expect(onCerrar).toHaveBeenCalledOnce();
  });

  it.each([
    ["Hoy", "2026-11-29"],
    ["Mañana", "2026-11-30"],
    ["Próxima semana", "2026-11-30"], // hoy es domingo: el lunes que viene es mañana
  ])("el atajo «%s» elige el %s", async (atajo, fecha) => {
    const { onElegir } = pintar();

    await userEvent.click(screen.getByRole("button", { name: new RegExp(`^${atajo} `) }));

    expect(onElegir).toHaveBeenCalledWith({ fecha });
  });

  it("cada atajo dice qué día es", () => {
    pintar();

    expect(screen.getByRole("button", { name: /^Mañana / })).toHaveTextContent("lun, 30 nov");
  });

  it("‹ y › cambian de mes", async () => {
    pintar();

    await userEvent.click(screen.getByRole("button", { name: "Mes siguiente" }));
    expect(mes()).toBe("diciembre de 2026");
    await userEvent.click(screen.getByRole("button", { name: "Mes siguiente" }));
    expect(mes()).toBe("enero de 2027");
    await userEvent.click(screen.getByRole("button", { name: "Mes anterior" }));
    expect(mes()).toBe("diciembre de 2026");
  });

  it("después de cambiar de mes, se puede elegir un día de ese mes", async () => {
    const { onElegir } = pintar();

    await userEvent.click(screen.getByRole("button", { name: "Mes siguiente" }));
    await userEvent.click(dia("jueves, 3 de diciembre de 2026"));

    expect(onElegir).toHaveBeenCalledWith({ fecha: "2026-12-03" });
  });
});

describe("SelectorFecha: con el teclado", () => {
  it("las flechas mueven un día o una semana, y cambian de mes al pasar del último", async () => {
    pintar();

    await userEvent.keyboard("{ArrowLeft}");
    expect(dia("sábado, 28 de noviembre de 2026")).toHaveFocus();

    await userEvent.keyboard("{ArrowUp}");
    expect(dia("sábado, 21 de noviembre de 2026")).toHaveFocus();

    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(mes()).toBe("diciembre de 2026");
    expect(dia("sábado, 5 de diciembre de 2026")).toHaveFocus();
  });

  it("Inicio y Fin van al lunes y al domingo; Av Pág y Re Pág cambian de mes", async () => {
    pintar();

    await userEvent.keyboard("{Home}");
    expect(dia("lunes, 23 de noviembre de 2026")).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(dia("domingo, 29 de noviembre de 2026")).toHaveFocus();
    await userEvent.keyboard("{PageDown}");
    expect(dia("martes, 29 de diciembre de 2026")).toHaveFocus();
    await userEvent.keyboard("{PageUp}{PageUp}");
    expect(dia("jueves, 29 de octubre de 2026")).toHaveFocus();
  });

  it("Intro elige el día con el foco", async () => {
    const { onElegir } = pintar();

    await userEvent.keyboard("{ArrowRight}{Enter}");

    expect(onElegir).toHaveBeenCalledWith({ fecha: "2026-11-30" });
  });
});

describe("SelectorFecha: la hora", () => {
  it("sin fecha no se puede elegir hora", () => {
    pintar();

    expect(screen.getByRole("group", { name: "Hora" })).toBeDisabled();
    expect(screen.getByText("Primero elige un día.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "18:00" })).toBeDisabled();
  });

  it("abierta desde la hora, el foco va a «Otra hora»", () => {
    pintar({ fecha: HOY, desde: "hora" });

    expect(screen.getByRole("textbox", { name: "Otra hora" })).toHaveFocus();
  });

  it("una hora rápida la guarda; «Sin hora» la quita", async () => {
    const { onElegir } = pintar({ fecha: HOY, hora: "09:00:00" });
    expect(screen.getByRole("button", { name: "9:00" })).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(screen.getByRole("button", { name: "18:00" }));
    await userEvent.click(screen.getByRole("button", { name: "Sin hora" }));

    expect(onElegir.mock.calls).toEqual([[{ hora: "18:00" }], [{ hora: null }]]);
  });

  it("«Otra hora» entiende la hora escrita a mano", async () => {
    const { onElegir } = pintar({ fecha: HOY });

    await userEvent.type(screen.getByRole("textbox", { name: "Otra hora" }), "1730{Enter}");

    expect(onElegir).toHaveBeenCalledWith({ hora: "17:30" });
  });

  it("una hora que no existe no se guarda, y avisa", async () => {
    const { onElegir } = pintar({ fecha: HOY });
    const campo = screen.getByRole("textbox", { name: "Otra hora" });

    await userEvent.type(campo, "25:00{Enter}");

    expect(onElegir).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Escribe una hora como 17:30.");
    expect(campo).toHaveAttribute("aria-invalid", "true");
    expect(campo).toHaveAccessibleDescription("Escribe una hora como 17:30.");
  });
});
