// Pruebas del aviso «Hay una versión nueva · Actualizar» (fase 14C). El
// service worker es de mentira (pruebas/registroFalso.ts): la prueba decide
// si hay una versión nueva esperando.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { actualizarFalso, simularVersionNueva } from "../pruebas/registroFalso";
import { AvisoActualizar } from "./AvisoActualizar";

describe("Aviso de versión nueva", () => {
  it("sin versión nueva, no sale nada", () => {
    render(<AvisoActualizar />);

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("con una versión nueva, avisa; «Actualizar» la activa y recarga", async () => {
    simularVersionNueva();
    render(<AvisoActualizar />);

    expect(screen.getByRole("status")).toHaveTextContent("Hay una versión nueva");
    // No se actualiza sola (decisión 38): espera a que lo pulses.
    expect(actualizarFalso).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Actualizar" }));

    expect(actualizarFalso).toHaveBeenCalledWith(true);
  });

  it("«Ahora no» lo esconde sin actualizar", async () => {
    simularVersionNueva();
    render(<AvisoActualizar />);

    await userEvent.click(screen.getByRole("button", { name: "Ahora no" }));

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(actualizarFalso).not.toHaveBeenCalled();
  });
});
