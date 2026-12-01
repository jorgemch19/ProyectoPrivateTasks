// Configuración de Playwright: pruebas de la app en un navegador real (fase 15).
//
// Se ejecuta DENTRO de Docker (ver compose.e2e.yml), donde la app está en
// http://web. Desde Windows no funcionaría: "web" solo existe en esa red.
import { defineConfig, devices } from "@playwright/test";

import { SESION_GUARDADA } from "./pruebas/ayudas";

export default defineConfig({
  testDir: "pruebas",

  // Todas las pruebas usan el mismo usuario y la misma base de datos: si
  // fueran a la vez, una podría borrar las listas de otra. Van de una en una.
  workers: 1,
  fullyParallel: false,

  // Una prueba que falla, falla: sin reintentos que escondan fallos que
  // aparecen solo a veces.
  retries: 0,

  // Lo que se ve en la terminal (una línea por prueba) y el informe HTML.
  reporter: [["list"], ["html", { outputFolder: "informe", open: "never" }]],
  // Capturas, vídeos y trazas de las pruebas que fallan.
  outputDir: "resultados",

  use: {
    baseURL: "http://web",
    // Un navegador en español y en Madrid. La primera vez, la app guarda en
    // Ajustes el idioma y la zona del navegador (decisión 33).
    locale: "es-ES",
    timezoneId: "Europe/Madrid",
    // Solo cuando una prueba falla: captura, vídeo y traza (la grabación paso
    // a paso que se abre desde el informe).
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    trace: "retain-on-failure",
    // El Chromium completo, no la versión ligera ("headless shell") que
    // Playwright usa por defecto sin ventana: la ligera no hace caso de la
    // opción de abajo y la app se quedaba sin service worker (fase 15C).
    channel: "chromium",
    launchOptions: {
      // Un service worker solo funciona en un sitio "seguro" (HTTPS o
      // localhost). http://web no lo es: esta opción le dice a Chromium que
      // lo trate como si lo fuera, para probar la app como en el servidor.
      args: ["--unsafely-treat-insecure-origin-as-secure=http://web"],
    },
  },

  projects: [
    // Primero se inicia sesión una vez y se guarda la cookie.
    { name: "preparar", testMatch: /.*\.setup\.ts/ },

    // Después, cada prueba en un ordenador y en un móvil. Empiezan ya con la
    // sesión iniciada (salvo las que dicen lo contrario).
    {
      name: "escritorio",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1280, height: 800 },
        storageState: SESION_GUARDADA,
      },
      dependencies: ["preparar"],
    },
    {
      name: "movil",
      // Pixel 7: pantalla de Android (412 px de ancho), con dedo en vez de ratón.
      use: { ...devices["Pixel 7"], storageState: SESION_GUARDADA },
      dependencies: ["preparar"],
    },
  ],
});
