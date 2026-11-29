// Pruebas de la zona horaria (fase 12D): cuál se usa, cómo se avisa al
// cambiarla, y que el reloj de la app se entera al momento.
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useAhora } from "./reloj";
import {
  alCambiarZona,
  desfaseDe,
  listaDeZonas,
  nombreDeZona,
  ponerZonaHoraria,
  zonaDelNavegador,
  zonaHoraria,
} from "./zona";

describe("zonaHoraria", () => {
  it("sin ninguna elegida, la de este dispositivo", () => {
    expect(zonaHoraria()).toBe(zonaDelNavegador());
  });

  it("con una elegida, esa; con null, otra vez la del dispositivo", () => {
    ponerZonaHoraria("Pacific/Auckland");
    expect(zonaHoraria()).toBe("Pacific/Auckland");

    ponerZonaHoraria(null);
    expect(zonaHoraria()).toBe(zonaDelNavegador());
  });

  it("avisa a quien escucha solo si cambia, y deja de avisar al dejar de escuchar", () => {
    const oyente = vi.fn();
    const dejarDeEscuchar = alCambiarZona(oyente);

    ponerZonaHoraria("Europe/Madrid");
    ponerZonaHoraria("Europe/Madrid"); // la misma: no es un cambio
    expect(oyente).toHaveBeenCalledTimes(1);

    dejarDeEscuchar();
    ponerZonaHoraria("America/Bogota");
    expect(oyente).toHaveBeenCalledTimes(1);
  });
});

describe("el reloj de la app y la zona", () => {
  it("al cambiar la zona, el día y la hora de ahora cambian al momento", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-22T23:30:00Z"));
    ponerZonaHoraria("UTC");
    const { result } = renderHook(() => useAhora());
    expect(result.current).toEqual({ hoy: "2026-11-22", hora: "23:30" });

    // En Auckland (UTC+13 en noviembre) ya es el día siguiente.
    act(() => ponerZonaHoraria("Pacific/Auckland"));

    expect(result.current).toEqual({ hoy: "2026-11-23", hora: "12:30" });
  });
});

describe("listaDeZonas", () => {
  it("todas las del navegador, por orden alfabético, y también UTC", () => {
    const zonas = listaDeZonas();

    expect(zonas.length).toBeGreaterThan(300);
    expect(zonas).toContain("Europe/Madrid");
    expect(zonas).toContain("UTC");
    expect(zonas).toEqual([...zonas].sort());
  });

  it("añade las que le pidan si faltan, sin repetir", () => {
    const zonas = listaDeZonas(["Etc/GMT+5", "Europe/Madrid"]);

    expect(zonas).toContain("Etc/GMT+5");
    expect(zonas.filter((zona) => zona === "Europe/Madrid")).toHaveLength(1);
  });
});

describe("desfaseDe y nombreDeZona", () => {
  const INVIERNO = new Date("2026-01-15T12:00:00Z");
  const VERANO = new Date("2026-07-15T12:00:00Z");

  it("el desfase cambia con el horario de verano", () => {
    expect(desfaseDe("Europe/Madrid", INVIERNO)).toBe("GMT+01:00");
    expect(desfaseDe("Europe/Madrid", VERANO)).toBe("GMT+02:00");
    expect(desfaseDe("America/Bogota", VERANO)).toBe("GMT-05:00");
    expect(desfaseDe("UTC", VERANO)).toBe("GMT+00:00");
  });

  it("el nombre, sin guiones bajos y con el desfase", () => {
    expect(nombreDeZona("America/New_York", INVIERNO)).toBe("America/New York (GMT-05:00)");
  });
});
