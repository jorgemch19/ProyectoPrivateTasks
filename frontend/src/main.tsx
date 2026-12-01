// Punto de entrada del frontend: monta React en <div id="raiz"> de index.html.
import { onlineManager, QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "./traducciones/i18n";
// La letra de la app (fase 8), con Fontsource: los archivos de la letra van
// dentro de la app y los sirve nuestro servidor, no Google Fonts.
import "@fontsource-variable/google-sans-flex";
import "./estilos.css";
import { App } from "./App";
import { opcionesCopia, TIEMPO_EN_MEMORIA } from "./api/persistencia";
import { AvisoActualizar } from "./componentes/AvisoActualizar";

// TanStack Query: guarda en caché lo que llega del backend.
// Fase 14D: TanStack Query empieza creyendo que hay red, y solo se entera
// de los cambios (eventos "online" y "offline"). Si la app se abre ya sin
// red (modo avión), intentaría pedirlo todo y todo fallaría. Así empieza
// sabiéndolo, y lo que no tiene se queda "en pausa" hasta que vuelva la red.
onlineManager.setOnline(navigator.onLine);

const clienteQuery = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1, // si falla una lectura, la reintenta una vez
      // Fase 14D: lo que ya no se usa se queda en memoria mientras la app
      // esté abierta. Si se tirara (por defecto, a los 5 minutos), también
      // desaparecería de la copia del aparato (ver api/persistencia.ts).
      gcTime: TIEMPO_EN_MEMORIA,
    },
    mutations: {
      retry: 0, // los cambios no se reintentan solos: sale el aviso
      // Fase 14D: sin red, un cambio falla al momento (y sale el aviso de
      // siempre) en vez de quedarse esperando en silencio a que vuelva.
      networkMode: "always",
    },
  },
});

createRoot(document.getElementById("raiz")!).render(
  <StrictMode>
    {/* Fase 14D: al abrir, recupera la copia guardada en el aparato; después,
        la va guardando con cada cambio (api/persistencia.ts). */}
    <PersistQueryClientProvider client={clienteQuery} persistOptions={opcionesCopia}>
      <App />
      {/* Fase 14C: fuera de App, para que salga también antes de entrar. */}
      <AvisoActualizar />
    </PersistQueryClientProvider>
  </StrictMode>,
);
