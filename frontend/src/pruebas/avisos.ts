// Ayudas para encontrar el aviso de abajo (Deshacer o informativo) en las pruebas.
//
// El aviso tiene role="status". Desde la fase 7, cada zona de arrastre de
// dnd-kit añade también un elemento oculto con role="status": el que lee en
// voz alta el lector de pantalla mientras arrastras. Por eso no basta con
// buscar "el" status: hay que quedarse con el que es un aviso.
import { screen, waitFor } from "@testing-library/react";

/** El aviso que se ve ahora, o null si no hay ninguno. */
export function avisoActual(): HTMLElement | null {
  return screen.queryAllByRole("status").find((el) => el.classList.contains("aviso")) ?? null;
}

/** Espera a que aparezca el aviso y lo devuelve (como findByRole). */
export function buscarAviso(): Promise<HTMLElement> {
  return waitFor(() => {
    const aviso = avisoActual();
    if (!aviso) {
      throw new Error("Todavía no hay ningún aviso en pantalla");
    }
    return aviso;
  });
}
