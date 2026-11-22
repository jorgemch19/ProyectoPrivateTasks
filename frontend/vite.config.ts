// Configuración de Vite (servidor de desarrollo) y de Vitest (pruebas).
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  server: {
    host: true, // escucha también fuera del contenedor
    port: 5173,
    strictPort: true,
    // En Windows con Docker, los cambios de archivos se revisan cada poco tiempo.
    watch: { usePolling: true },
    // Todo lo que empiece por /api se reenvía al backend.
    // Así el navegador ve una sola dirección (sin problemas de CORS).
    proxy: {
      "/api": {
        target: process.env.API_URL ?? "http://localhost:8000",
        // Añade la cabecera X-Forwarded-For con la IP del navegador: así el
        // backend sabe desde dónde llega cada intento de inicio de sesión
        // (el bloqueo por demasiados intentos es por IP).
        xfwd: true,
      },
    },
  },
  test: {
    environment: "jsdom", // un "navegador de mentira" para las pruebas
    setupFiles: ["./src/pruebas/preparar.ts"],
  },
});
