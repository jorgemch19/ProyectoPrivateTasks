// Pruebas de las fechas: la tabla "Fechas relativas" del spec, una fila a una.
// "Hoy" es siempre el domingo 22 de noviembre de 2026.
import { describe, expect, it } from "vitest";

import { tareaDePrueba } from "../pruebas/datos";
import i18n from "../traducciones/i18n";
import {
  contarParaHoy,
  diasEntre,
  estaVencida,
  horaEn,
  hoyEn,
  textoFecha,
  textoHoy,
} from "./fechas";

const HOY = "2026-11-22"; // domingo

describe("hoyEn", () => {
  it("el mismo instante puede ser un día distinto según la zona horaria", () => {
    const instante = new Date("2026-11-03T23:30:00Z");

    expect(hoyEn("Europe/Madrid", instante)).toBe("2026-11-04");
    expect(hoyEn("America/New_York", instante)).toBe("2026-11-03");
    expect(hoyEn("UTC", instante)).toBe("2026-11-03");
  });
});

describe("diasEntre", () => {
  it("cuenta los días, también hacia atrás y cruzando meses y años", () => {
    expect(diasEntre(HOY, "2026-11-22")).toBe(0);
    expect(diasEntre(HOY, "2026-11-27")).toBe(5);
    expect(diasEntre(HOY, "2026-11-19")).toBe(-3);
    expect(diasEntre("2026-12-31", "2027-01-01")).toBe(1);
  });

  it("no le afecta el cambio de hora de marzo", () => {
    // En España, la noche del 28 al 29 de marzo de 2026 dura una hora menos.
    expect(diasEntre("2026-03-28", "2026-03-30")).toBe(2);
  });
});

describe("textoFecha", () => {
  it.each([
    // [fecha,       hora,       texto esperado]
    ["2026-11-22", null, "Hoy"],
    ["2026-11-22", "18:00:00", "Hoy, 18:00"],
    ["2026-11-23", null, "Mañana"],
    ["2026-11-23", "09:30:00", "Mañana, 9:30"],
    ["2026-11-24", null, "Martes"], // dentro de 2 días
    ["2026-11-27", null, "Viernes"], // dentro de 5 días
    ["2026-11-28", "10:00:00", "Sábado, 10:00"], // dentro de 6 días
    ["2026-11-29", null, "dom, 29 nov"], // dentro de 7 días: ya no es "esta semana"
    ["2026-12-14", null, "lun, 14 dic"],
    ["2027-01-04", null, "lun, 4 ene 2027"], // de otro año: con el año
    ["2026-11-21", null, "Hace un día"],
    ["2026-11-21", "18:00:00", "Hace un día"], // en las pasadas no se pone la hora
    ["2026-11-19", null, "Hace 3 días"],
    ["2025-11-22", null, "Hace 365 días"],
  ])("%s %s → %s", (fecha, hora, esperado) => {
    expect(textoFecha(fecha, hora, HOY)).toBe(esperado);
  });

  it("de un año a otro, mañana sigue siendo Mañana", () => {
    expect(textoFecha("2027-01-01", null, "2026-12-31")).toBe("Mañana");
  });

  // Fase 12: en inglés, los textos salen de en.json y los nombres de días
  // y meses, de Intl. La hora, como se escribe en inglés (con AM y PM).
  it.each([
    ["2026-11-22", null, "Today"],
    ["2026-11-22", "18:00:00", "Today, 6:00 PM"],
    ["2026-11-23", "09:30:00", "Tomorrow, 9:30 AM"],
    ["2026-11-27", null, "Friday"],
    ["2026-12-14", null, "Mon, Dec 14"],
    ["2027-01-04", null, "Mon, Jan 4, 2027"],
    ["2026-11-21", null, "A day ago"],
    ["2026-11-19", null, "3 days ago"],
  ])("en inglés: %s %s → %s", async (fecha, hora, esperado) => {
    await i18n.changeLanguage("en");

    expect(textoFecha(fecha, hora, HOY)).toBe(esperado);
  });
});

describe("estaVencida", () => {
  // Son las 12:00 del día HOY.
  const AHORA = "12:00";

  it("pendiente con fecha anterior a hoy: vencida", () => {
    expect(estaVencida(tareaDePrueba("Ayer", { fecha: "2026-11-21" }), HOY, AHORA)).toBe(true);
  });

  it.each([
    // [hora de la tarea, ¿vencida a las 12:00?]
    ["08:00:00", true], // ya ha pasado
    ["11:59:00", true],
    ["12:00:00", false], // es justo ahora: todavía no
    ["18:00:00", false], // aún no ha llegado
  ])("hoy a las %s: vencida = %s (fase 8D)", (hora, vencida) => {
    const tarea = tareaDePrueba("Hoy", { fecha: HOY, hora });
    expect(estaVencida(tarea, HOY, AHORA)).toBe(vencida);
  });

  it("hoy sin hora no está vencida en todo el día", () => {
    const tarea = tareaDePrueba("Hoy", { fecha: HOY });
    expect(estaVencida(tarea, HOY, "23:59")).toBe(false);
  });

  it("una completada nunca está vencida", () => {
    const tarea = tareaDePrueba("Hecha", { fecha: "2026-11-01", completada: true });
    expect(estaVencida(tarea, HOY, AHORA)).toBe(false);
    const deHoy = tareaDePrueba("Hecha hoy", { fecha: HOY, hora: "08:00:00", completada: true });
    expect(estaVencida(deHoy, HOY, AHORA)).toBe(false);
  });

  it("sin fecha no está vencida", () => {
    expect(estaVencida(tareaDePrueba("Algún día"), HOY, AHORA)).toBe(false);
  });
});

describe("horaEn", () => {
  it("la hora de ahora en una zona horaria, en 24 horas", () => {
    const instante = new Date("2026-11-22T08:05:00Z");
    expect(horaEn("UTC", instante)).toBe("08:05");
    expect(horaEn("Europe/Madrid", instante)).toBe("09:05"); // UTC+1 en invierno
    expect(horaEn("UTC", new Date("2026-11-22T00:30:00Z"))).toBe("00:30"); // no "24:30"
  });
});

describe("textoHoy (la cabecera de la pantalla)", () => {
  it.each([
    ["2026-10-30", "Viernes, 30 de octubre"],
    ["2026-11-02", "Lunes, 2 de noviembre"],
    ["2027-01-01", "Viernes, 1 de enero"],
  ])("%s → %s", (hoy, texto) => {
    expect(textoHoy(hoy)).toBe(texto);
  });

  it("en inglés", async () => {
    await i18n.changeLanguage("en");

    expect(textoHoy("2026-10-30")).toBe("Friday, October 30");
  });
});

describe("contarParaHoy", () => {
  it("cuenta las pendientes de hoy, también las subtareas", () => {
    const tareas = [
      tareaDePrueba("Hoy", { fecha: "2026-10-30" }),
      tareaDePrueba("Hoy con hora", { fecha: "2026-10-30", hora: "18:00:00" }),
      tareaDePrueba("Subtarea de hoy", { fecha: "2026-10-30", tarea_padre_id: "Hoy" }),
      tareaDePrueba("Hecha hoy", { fecha: "2026-10-30", completada: true }),
      tareaDePrueba("Ayer", { fecha: "2026-10-29" }),
      tareaDePrueba("Sin fecha"),
    ];
    expect(contarParaHoy(tareas, "2026-10-30")).toBe(3);
  });
});
