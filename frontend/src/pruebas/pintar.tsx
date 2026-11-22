// Pinta un componente con lo que necesita alrededor, como en la app de verdad:
// la caché de TanStack Query y el proveedor de avisos.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactNode } from "react";

import { ProveedorAvisos } from "../componentes/Aviso";

export function pintarConProveedores(contenido: ReactNode) {
  // Una caché nueva en cada prueba, y sin reintentos: si el backend falso
  // responde un error, la prueba lo ve al momento.
  const clienteQuery = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={clienteQuery}>
      <ProveedorAvisos>{contenido}</ProveedorAvisos>
    </QueryClientProvider>,
  );
  return clienteQuery;
}
