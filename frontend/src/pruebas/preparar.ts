// Vitest ejecuta este archivo antes de cada archivo de pruebas.
import "@testing-library/jest-dom/vitest"; // añade comprobaciones como toBeChecked()
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

import { reiniciarConexion } from "../api/conexion";
import i18n from "../traducciones/i18n";
import { actualizarFalso, simularVersionNueva } from "./registroFalso";
import { ponerZonaHoraria } from "../utilidades/zona";

// Fase 12: el navegador de las pruebas (jsdom) dice que prefiere inglés.
// Las pruebas están escritas en español, así que se le hace preferir el
// español. Las de inglés lo eligen ellas.
Object.defineProperty(window.navigator, "languages", {
  value: ["es-ES", "es"],
  configurable: true,
});
void i18n.changeLanguage("es");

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
  // Y el idioma: si una prueba ha pasado a inglés, la siguiente empieza en español.
  void i18n.changeLanguage("es");
  document.documentElement.lang = "es";
  // Y la zona horaria (12D): vuelve a la de este dispositivo.
  ponerZonaHoraria(null);
  // Fase 14C: sin versión nueva esperando, y sin llamadas de antes.
  simularVersionNueva(false);
  actualizarFalso.mockClear();
  // Fase 14D: con conexión otra vez (una prueba puede haberla quitado).
  reiniciarConexion();
});
