// Configuración para SACAR LAS CAPTURAS del README (fase 15D). No son pruebas:
// van aparte para no repetirse en cada pasada. Se lanzan a mano:
//
//   docker compose -f compose.e2e.yml run --rm e2e npx playwright test --config playwright.capturas.config.ts
//
// Las imágenes se guardan en docs/capturas/ (compose.e2e.yml comparte esa
// carpeta con el contenedor en /capturas).
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "capturas",
  workers: 1,
  retries: 0,
  reporter: "list",
  outputDir: "resultados",
  // Sacar 8 capturas con sus datos lleva su tiempo.
  timeout: 120_000,
  use: {
    baseURL: "http://web",
    // Como en las pruebas: el Chromium completo, con service worker.
    channel: "chromium",
    launchOptions: { args: ["--unsafely-treat-insecure-origin-as-secure=http://web"] },
    timezoneId: "Europe/Madrid",
    // Sin animaciones: que ninguna captura salga a medio movimiento.
    reducedMotion: "reduce",
  },
});
