// Pruebas de los avisos, con un RELOJ FALSO: en vez de esperar 5 segundos de
// verdad, la prueba hace avanzar el reloj con vi.advanceTimersByTime().
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DURACION_AVISO, ProveedorAvisos, useAvisos } from "./Aviso";

/** Unos botones que piden avisos, para poder probar el proveedor solo. */
function Botones({ accion }: { accion: () => void }) {
  const { avisarDeshacer, avisarError, avisarInfo } = useAvisos();
  return (
    <>
      <button onClick={() => avisarDeshacer("Tarea completada", accion)}>completar</button>
      <button onClick={() => avisarDeshacer("Tarea eliminada", accion)}>eliminar</button>
      <button onClick={() => avisarError(accion)}>fallar</button>
      <button onClick={() => avisarInfo("No se ha podido deshacer")}>informar</button>
    </>
  );
}

function pintar(accion = vi.fn()) {
  render(
    <ProveedorAvisos>
      <Botones accion={accion} />
    </ProveedorAvisos>,
  );
  return accion;
}

/** Hace avanzar el reloj falso. `act` deja que React pinte lo que cambie. */
function pasan(milisegundos: number) {
  act(() => {
    vi.advanceTimersByTime(milisegundos);
  });
}

describe("Avisos", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it("el aviso con Deshacer desaparece a los 5 segundos", () => {
    pintar();
    fireEvent.click(screen.getByText("completar"));
    expect(screen.getByRole("status")).toHaveTextContent("Tarea completada");

    pasan(DURACION_AVISO - 1);
    expect(screen.getByRole("status")).toBeInTheDocument();

    pasan(1);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("pulsar Deshacer lo hace una vez y cierra el aviso", () => {
    const deshacer = pintar();
    fireEvent.click(screen.getByText("completar"));

    fireEvent.click(screen.getByRole("button", { name: "Deshacer" }));

    expect(deshacer).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("un aviso nuevo sustituye al anterior y vuelve a contar 5 segundos", () => {
    pintar();
    fireEvent.click(screen.getByText("completar"));
    pasan(3000);

    fireEvent.click(screen.getByText("eliminar"));
    expect(screen.getByRole("status")).toHaveTextContent("Tarea eliminada");
    expect(screen.queryByText("Tarea completada")).not.toBeInTheDocument();

    // 6 segundos desde el primero, pero solo 3 desde el segundo: sigue ahí.
    pasan(3000);
    expect(screen.getByRole("status")).toBeInTheDocument();
    pasan(2000);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("el aviso informativo también desaparece a los 5 segundos", () => {
    pintar();
    fireEvent.click(screen.getByText("informar"));
    expect(screen.getByRole("status")).toHaveTextContent("No se ha podido deshacer");
    expect(screen.queryByRole("button", { name: "Deshacer" })).not.toBeInTheDocument();

    pasan(DURACION_AVISO);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("el aviso de error se queda hasta que lo cierras", () => {
    pintar();
    fireEvent.click(screen.getByText("fallar"));

    pasan(60_000);
    expect(screen.getByRole("alert")).toHaveTextContent("No se ha podido guardar el cambio");

    fireEvent.click(screen.getByRole("button", { name: "Cerrar aviso" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
