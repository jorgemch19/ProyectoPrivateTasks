// Pruebas de las cuentas del calendario.
import { describe, expect, it } from "vitest";

import {
  diaDeLaSemana,
  diasDeLaSemana,
  leerHora,
  nombreDia,
  nombreMes,
  proximoLunes,
  semanasDelMes,
  sumarDias,
  sumarMeses,
} from "./calendario";

describe("sumarDias", () => {
  it.each([
    ["2026-11-29", 1, "2026-11-30"],
    ["2026-11-30", 1, "2026-12-01"],
    ["2026-12-31", 1, "2027-01-01"],
    ["2026-03-01", -1, "2026-02-28"],
    ["2028-03-01", -1, "2028-02-29"], // año bisiesto
    // Los días del cambio de hora (en Madrid duran 23 y 25 horas).
    ["2026-03-28", 1, "2026-03-29"],
    ["2026-03-29", 1, "2026-03-30"],
    ["2026-10-24", 2, "2026-10-26"],
  ])("%s %+d → %s", (dia, n, resultado) => {
    expect(sumarDias(dia, n)).toBe(resultado);
  });
});

describe("diaDeLaSemana y proximoLunes", () => {
  it("cuenta desde el lunes", () => {
    expect(diaDeLaSemana("2026-11-30")).toBe(0); // lunes
    expect(diaDeLaSemana("2026-11-29")).toBe(6); // domingo
  });

  it.each([
    ["2026-11-29", "2026-11-30"], // domingo → mañana
    ["2026-11-30", "2026-12-07"], // lunes → el de la semana siguiente
    ["2026-12-02", "2026-12-07"], // miércoles
  ])("desde el %s, el lunes que viene es el %s", (hoy, lunes) => {
    expect(proximoLunes(hoy)).toBe(lunes);
  });
});

describe("sumarMeses", () => {
  it.each([
    ["2026-11-15", 1, "2026-12-15"],
    ["2026-12-15", 1, "2027-01-15"],
    ["2026-01-15", -1, "2025-12-15"],
    ["2026-01-31", 1, "2026-02-28"], // febrero no tiene 31
    ["2028-01-31", 1, "2028-02-29"], // ni en año bisiesto
    ["2026-03-31", -1, "2026-02-28"],
  ])("%s %+d meses → %s", (dia, n, resultado) => {
    expect(sumarMeses(dia, n)).toBe(resultado);
  });
});

describe("semanasDelMes", () => {
  it("un mes que empieza en domingo: seis huecos delante", () => {
    const semanas = semanasDelMes("2026-11-17");

    expect(semanas).toHaveLength(6);
    expect(semanas[0]).toEqual([null, null, null, null, null, null, "2026-11-01"]);
    expect(semanas[1][0]).toBe("2026-11-02");
    expect(semanas[5]).toEqual(["2026-11-30", null, null, null, null, null, null]);
  });

  it("un mes que empieza en lunes: sin huecos delante", () => {
    const semanas = semanasDelMes("2026-06-10");

    expect(semanas[0][0]).toBe("2026-06-01");
    expect(semanas.flat().filter(Boolean)).toHaveLength(30);
  });

  it("febrero de un año bisiesto tiene 29 días", () => {
    const dias = semanasDelMes("2028-02-01").flat().filter(Boolean);

    expect(dias).toHaveLength(29);
    expect(dias.at(-1)).toBe("2028-02-29");
  });

  it("cada semana tiene siete casillas", () => {
    for (const semana of semanasDelMes("2026-10-01")) {
      expect(semana).toHaveLength(7);
    }
  });
});

describe("nombres", () => {
  it("del mes, del día y de los días de la semana, en español", () => {
    expect(nombreMes("2026-11-29")).toBe("noviembre de 2026");
    expect(nombreDia("2026-11-29")).toBe("domingo, 29 de noviembre de 2026");
    expect(diasDeLaSemana().map((dia) => dia.inicial)).toEqual([
      "L",
      "M",
      "X",
      "J",
      "V",
      "S",
      "D",
    ]);
    expect(diasDeLaSemana()[0].nombre).toBe("lunes");
  });
});

describe("leerHora", () => {
  it.each([
    ["17:30", "17:30"],
    ["17.30", "17:30"],
    ["17h30", "17:30"],
    ["1730", "17:30"],
    ["930", "09:30"],
    ["9", "09:00"],
    [" 09:05 ", "09:05"],
    ["0", "00:00"],
    ["23:59", "23:59"],
  ])("«%s» → %s", (texto, hora) => {
    expect(leerHora(texto)).toBe(hora);
  });

  it.each(["", "24", "25:00", "17:60", "abc", "17:3", "12345", "-1"])(
    "«%s» no es una hora",
    (texto) => {
      expect(leerHora(texto)).toBeNull();
    },
  );
});
