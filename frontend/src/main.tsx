// Punto de entrada del frontend: monta React en <div id="raiz"> de index.html.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "./traducciones/i18n";
import "./estilos.css";
import { ProveedorAvisos } from "./componentes/Aviso";
import { PantallaTareas } from "./pantallas/PantallaTareas";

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
      <ProveedorAvisos>
        <PantallaTareas />
      </ProveedorAvisos>
    </QueryClientProvider>
  </StrictMode>,
);
