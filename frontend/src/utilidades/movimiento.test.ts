import { describe, expect, it, vi } from "vitest";

import { prefiereMenosMovimiento } from "./movimiento";

describe("prefiereMenosMovimiento", () => {
  it("lee el ajuste del sistema (prefers-reduced-motion)", () => {
    vi.stubGlobal("matchMedia", (consulta: string) => ({
      matches: consulta === "(prefers-reduced-motion: reduce)",
    }));
    expect(prefiereMenosMovimiento()).toBe(true);

    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    expect(prefiereMenosMovimiento()).toBe(false);
  });

  it("si el navegador no sabe responder, sin animaciones", () => {
    vi.stubGlobal("matchMedia", undefined);
    expect(prefiereMenosMovimiento()).toBe(true);
  });
});
