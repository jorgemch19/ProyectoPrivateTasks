// Punto de entrada del frontend: monta React en <div id="raiz"> de index.html.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "./traducciones/i18n";
// La letra de la app (fase 8), con Fontsource: los archivos de la letra van
// dentro de la app y los sirve nuestro servidor, no Google Fonts.
import "@fontsource-variable/google-sans-flex";
import "./estilos.css";
import { App } from "./App";
import { AvisoActualizar } from "./componentes/AvisoActualizar";

// TanStack Query: guarda en caché lo que llega del backend.
const clienteQuery = new QueryClient({
  defaultOptions: {
    queries: { retry: 1 }, // si falla una lectura, la reintenta una vez
    mutations: { retry: 0 }, // los cambios no se reintentan solos: sale el aviso
  },
});

createRoot(document.getElementById("raiz")!).render(
  <StrictMode>
    <QueryClientProvider client={clienteQuery}>
      <App />
      {/* Fase 14C: fuera de App, para que salga también antes de entrar. */}
      <AvisoActualizar />
    </QueryClientProvider>
  </StrictMode>,
);
