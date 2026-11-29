// Vitest ejecuta este archivo antes de cada archivo de pruebas.
import "@testing-library/jest-dom/vitest"; // añade comprobaciones como toBeChecked()
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

import "../traducciones/i18n";

afterEach(() => {
  cleanup(); // quita de la pantalla lo que pintó la prueba anterior
  vi.unstubAllGlobals(); // devuelve fetch a su versión original
  vi.useRealTimers(); // si una prueba fijó la fecha o los relojes, los devuelve
  // La dirección de la página sigue de una prueba a otra (es la misma
  // ventana): se vuelve a la de Tareas, sin "#" (fase 9).
  window.history.replaceState(null, "", "/");
  // Fase 12: el tema que recuerda el navegador y el que está aplicado
  // también seguirían de una prueba a otra.
  window.localStorage.clear();
  delete document.documentElement.dataset.tema;
});
