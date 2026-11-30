// Pruebas de las cuentas del calendario.
import { describe, expect, it } from "vitest";

import { listaDePrueba, tareaDePrueba } from "../pruebas/datos";

import {
  ETIQUETAS_MOVIL,
  diaDeLaSemana,
  diasDeLaSemana,
  leerHora,
  lunesDe,
  nombreDia,
  nombreMes,
  nombreSemana,
  primeroDelMes,
  proximoLunes,
  rejillaDelMes,
  repartirDia,
  semanaDe,
  semanasDelMes,
  sumarDias,
  sumarMeses,
  tareasPorDia,
  tituloMes,
  tituloSemana,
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
    expect(diasDeLaSemana().map((dia) => dia.corto)).toEqual([
      "lun",
      "mar",
      "mié",
      "jue",
      "vie",
      "sáb",
      "dom",
    ]);
  });

  it("el título de la pantalla Calendario empieza en mayúscula", () => {
    expect(tituloMes("2026-11-29")).toBe("Noviembre de 2026");
  });
});

describe("rejillaDelMes (fase 10)", () => {
  it("primeroDelMes da el día 1", () => {
    expect(primeroDelMes("2026-11-29")).toBe("2026-11-01");
    expect(primeroDelMes("2026-11-01")).toBe("2026-11-01");
  });

  it("noviembre de 2026, como en el boceto: del 26 de octubre al 6 de diciembre", () => {
    const semanas = rejillaDelMes("2026-11-13");

    expect(semanas).toHaveLength(6);
    expect(semanas[0]).toEqual([
      "2026-10-26",
      "2026-10-27",
      "2026-10-28",
      "2026-10-29",
      "2026-10-30",
      "2026-10-31",
      "2026-11-01",
    ]);
    expect(semanas[5].at(-1)).toBe("2026-12-06");
  });

  it("febrero de 2027 empieza en lunes y tiene 28 días: cuatro semanas justas", () => {
    const semanas = rejillaDelMes("2027-02-01");

    expect(semanas).toHaveLength(4);
    expect(semanas[0][0]).toBe("2027-02-01");
    expect(semanas[3][6]).toBe("2027-02-28");
  });

  it("pasa de año sin problemas: diciembre de 2026 acaba en enero de 2027", () => {
    const semanas = rejillaDelMes("2026-12-31");

    expect(semanas[0][0]).toBe("2026-11-30");
    expect(semanas.at(-1)!.at(-1)).toBe("2027-01-03");
  });

  it("cada semana va de lunes a domingo, con días seguidos", () => {
    const dias = rejillaDelMes("2026-03-15").flat();

    expect(diaDeLaSemana(dias[0])).toBe(0);
    expect(diaDeLaSemana(dias.at(-1)!)).toBe(6);
    dias.slice(1).forEach((dia, n) => expect(dia).toBe(sumarDias(dias[n], 1)));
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

describe("tareasPorDia (fase 10)", () => {
  const universidad = listaDePrueba("universidad", "Universidad", 0);
  const trabajo = listaDePrueba("trabajo", "Trabajo", 1);
  const conFecha = (titulo: string, fecha: string, otros = {}) =>
    tareaDePrueba(titulo, { lista_id: "universidad", fecha, ...otros });

  it("solo pendientes, con fecha, de las listas dadas y dentro de los días", () => {
    const tareas = [
      conFecha("Examen", "2026-11-13"),
      conFecha("Hecha", "2026-11-13", { completada: true }),
      tareaDePrueba("Sin fecha", { lista_id: "universidad" }),
      conFecha("De una lista oculta", "2026-11-13", { lista_id: "compras" }),
      conFecha("Antes", "2026-10-25"),
      conFecha("Primer día", "2026-10-26"),
      conFecha("Último día", "2026-12-06"),
      conFecha("Después", "2026-12-07"),
      // Una subtarea con fecha también sale (decisión 22).
      conFecha("Ejercicios", "2026-11-13", { tarea_padre_id: "Examen" }),
    ];

    const porDia = tareasPorDia(tareas, [universidad], "2026-10-26", "2026-12-06");

    expect([...porDia.keys()].sort()).toEqual(["2026-10-26", "2026-11-13", "2026-12-06"]);
    expect(porDia.get("2026-11-13")!.map((tarea) => tarea.titulo)).toEqual([
      "Examen",
      "Ejercicios",
    ]);
  });

  it("en un día: primero por hora, las de todo el día al final; si empatan, por lista y posición", () => {
    const tareas = [
      conFecha("Todo el día, Trabajo", "2026-11-13", { lista_id: "trabajo" }),
      conFecha("Todo el día, segunda", "2026-11-13", { posicion: 1 }),
      conFecha("Todo el día, primera", "2026-11-13", { posicion: 0 }),
      conFecha("A las 12", "2026-11-13", { hora: "12:00:00" }),
      conFecha("A las 9", "2026-11-13", { hora: "09:00:00", lista_id: "trabajo" }),
    ];

    const porDia = tareasPorDia(tareas, [universidad, trabajo], "2026-11-01", "2026-11-30");

    expect(porDia.get("2026-11-13")!.map((tarea) => tarea.titulo)).toEqual([
      "A las 9",
      "A las 12",
      "Todo el día, primera",
      "Todo el día, segunda",
      "Todo el día, Trabajo",
    ]);
  });

  it("con algo buscado, solo las que lo contienen (sin mayúsculas ni tildes)", () => {
    const tareas = [conFecha("Ética", "2026-11-13"), conFecha("Redes", "2026-11-13")];

    const porDia = tareasPorDia(tareas, [universidad], "2026-11-01", "2026-11-30", "etica");

    expect(porDia.get("2026-11-13")!.map((tarea) => tarea.titulo)).toEqual(["Ética"]);
  });
});

describe("repartirDia (fase 10)", () => {
  it.each([
    [0, 0, 0],
    [3, 3, 0],
    // Como el 13 del boceto: 5 tareas → 2 etiquetas y «+3».
    [4, 2, 2],
    [5, 2, 3],
    [9, 2, 7],
  ])("%i tareas con sitio para 3: %i etiquetas y %i en el resto", (cuantas, etiquetas, resto) => {
    const reparto = repartirDia(Array.from({ length: cuantas }, (_, n) => n), 3);

    expect(reparto.etiquetas).toHaveLength(etiquetas);
    expect(reparto.resto).toHaveLength(resto);
    // Ninguna se pierde ni se repite, y el orden se mantiene.
    expect([...reparto.etiquetas, ...reparto.resto]).toEqual(
      Array.from({ length: cuantas }, (_, n) => n),
    );
  });

  it("en el mes del móvil (14B) no cabe ninguna: todas van al resto", () => {
    const reparto = repartirDia(["a", "b", "c"], ETIQUETAS_MOVIL);

    expect(reparto.etiquetas).toEqual([]);
    expect(reparto.resto).toEqual(["a", "b", "c"]);
    expect(repartirDia([], ETIQUETAS_MOVIL)).toEqual({ etiquetas: [], resto: [] });
  });
});

describe("la semana (fase 10C)", () => {
  it.each([
    ["2026-11-13", "2026-11-09"], // viernes → su lunes
    ["2026-11-09", "2026-11-09"], // un lunes es su propio lunes
    ["2026-11-15", "2026-11-09"], // el domingo es el último día de la semana
    ["2027-01-01", "2026-12-28"], // el lunes puede ser del año anterior
  ])("el lunes de la semana del %s es el %s", (dia, lunes) => {
    expect(lunesDe(dia)).toBe(lunes);
  });

  it("semanaDe da los siete días, de lunes a domingo", () => {
    expect(semanaDe("2026-11-13")).toEqual([
      "2026-11-09",
      "2026-11-10",
      "2026-11-11",
      "2026-11-12",
      "2026-11-13",
      "2026-11-14",
      "2026-11-15",
    ]);
  });

  // Intl pone a cada lado del guion un "espacio fino" ( ), más
  // estrecho que uno normal, y no un espacio de los de siempre.
  const guion = " – ";

  it.each([
    ["2026-11-13", "9–15 nov 2026", "9–15 de noviembre de 2026"],
    ["2026-12-01", `30 nov${guion}6 dic 2026`, `30 de noviembre${guion}6 de diciembre de 2026`],
    [
      "2027-01-01",
      `28 dic 2026${guion}3 ene 2027`,
      `28 de diciembre de 2026${guion}3 de enero de 2027`,
    ],
  ])("la semana del %s se llama «%s»", (dia, corto, largo) => {
    expect(tituloSemana(dia)).toBe(corto);
    expect(nombreSemana(dia)).toBe(largo);
  });
});
