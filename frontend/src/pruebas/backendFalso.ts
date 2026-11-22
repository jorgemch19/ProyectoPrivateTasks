// Ayudas para probar con un backend "de mentira":
// se sustituye fetch por una función que responde lo que cada prueba necesita.
// (preparar.ts devuelve fetch a su versión original después de cada prueba.)
import { vi } from "vitest";

export function respuestaJson(datos: unknown, estado = 200) {
  return new Response(JSON.stringify(datos), {
    status: estado,
    headers: { "Content-Type": "application/json" },
  });
}

/** Respuesta "hecho, sin nada que devolver". */
export function respuestaVacia() {
  return new Response(null, { status: 204 });
}

/**
 * Instala un fetch falso. `responder` recibe el método y la dirección
 * y devuelve la respuesta del "backend".
 */
export function backendFalso(responder: (metodo: string, url: string) => Response) {
  const fetchFalso = vi.fn(async (url: string, opciones?: RequestInit) =>
    responder(opciones?.method ?? "GET", url),
  );
  vi.stubGlobal("fetch", fetchFalso);
  return fetchFalso;
}

/** Las llamadas a fetch con un método concreto. */
export function llamadas(fetchFalso: ReturnType<typeof backendFalso>, metodo: string) {
  return fetchFalso.mock.calls.filter(([, opciones]) => opciones?.method === metodo);
}
