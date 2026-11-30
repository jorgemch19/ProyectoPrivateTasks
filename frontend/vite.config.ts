// Configuración de Vite (servidor de desarrollo) y de Vitest (pruebas).
import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    react(),
    // Fase 14C: la app instalable (PWA). Al compilar (npm run build), crea:
    // - manifest.webmanifest: el "carné" de la app que Chrome lee para
    //   ofrecer "Instalar": su nombre, su icono, sus colores y cómo se abre.
    // - sw.js: el service worker, un pequeño programa que el navegador deja
    //   instalado y que guarda los archivos de la app para que abra sin red.
    VitePWA({
      // Una versión nueva no se instala sola: la app avisa y espera a que
      // pulses «Actualizar» (decisión 38; ver componentes/AvisoActualizar).
      registerType: "prompt",
      // El registro lo hace AvisoActualizar (useRegisterSW), no un script
      // añadido por el plugin.
      injectRegister: false,
      // Los iconos ya entran en la precaché por globPatterns (abajo): así
      // no aparecen dos veces.
      includeManifestIcons: false,
      manifest: {
        name: "Private Tasks",
        short_name: "Private Tasks",
        description: "Tus tareas y tu calendario, en tu propio servidor.",
        lang: "es",
        start_url: "/",
        scope: "/",
        // standalone: se abre en su propia ventana, sin la barra del navegador.
        display: "standalone",
        // El color de la barra de arriba y de la pantalla mientras abre.
        theme_color: "#1e8e5a",
        background_color: "#f6f7f6",
        // Generados desde public/icono.svg (ver pwa-assets.config.ts).
        icons: [
          { src: "pwa-64x64.png", sizes: "64x64", type: "image/png" },
          { src: "pwa-192x192.png", sizes: "192x192", type: "image/png" },
          { src: "pwa-512x512.png", sizes: "512x512", type: "image/png" },
          {
            src: "maskable-icon-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        // Lo que se guarda en el móvil al instalar ("precaché"): la app
        // entera. De la letra, solo los alfabetos latinos (español e
        // inglés); los demás no hacen falta.
        globPatterns: [
          "**/*.{js,css,html,svg,png,ico}",
          "**/google-sans-flex-latin-wght-normal-*.woff2",
          "**/google-sans-flex-latin-ext-wght-normal-*.woff2",
        ],
        // Cualquier dirección de la app (/, /#calendario…) abre index.html,
        // también sin red...
        navigateFallback: "/index.html",
        // ...salvo /api (y /api/docs): los datos nunca salen de esta caché.
        // Los guarda TanStack Query (fase 14D), que sabe cuándo caducan.
        navigateFallbackDenylist: [/^\/api\//],
        // Al instalar una versión nueva, borra los archivos de la anterior.
        cleanupOutdatedCaches: true,
      },
      // En desarrollo (npm run dev), sin service worker: si no, guardaría
      // versiones viejas de los archivos mientras programamos.
      devOptions: { enabled: false },
    }),
  ],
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
    // El navegador de las pruebas no tiene service worker: en su lugar, uno
    // de mentira que la prueba controla (pruebas/registroFalso.ts).
    alias: {
      "virtual:pwa-register/react": fileURLToPath(
        new URL("./src/pruebas/registroFalso.ts", import.meta.url),
      ),
    },
  },
});
