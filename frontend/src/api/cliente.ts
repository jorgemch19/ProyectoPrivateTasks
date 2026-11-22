// Función común para hablar con el backend.
// Todas las direcciones empiezan por /api (Vite las reenvía al backend).

/** Error cuando el backend responde con un código de error (404, 422, 500...). */
export class ErrorApi extends Error {
  estado: number;

  constructor(estado: number, mensaje: string) {
    super(mensaje);
    this.name = "ErrorApi";
    this.estado = estado;
  }
}

type Metodo = "GET" | "POST" | "PATCH" | "DELETE";

export async function peticion<T>(
  metodo: Metodo,
  ruta: string,
  cuerpo?: unknown,
): Promise<T> {
  const respuesta = await fetch(`/api${ruta}`, {
    method: metodo,
    headers:
      cuerpo === undefined ? undefined : { "Content-Type": "application/json" },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });

  if (!respuesta.ok) {
    throw new ErrorApi(respuesta.status, `${metodo} ${ruta} → ${respuesta.status}`);
  }
  // 204 = "hecho, sin nada que devolver" (por ejemplo, al eliminar).
  if (respuesta.status === 204) {
    return undefined as T;
  }
  return (await respuesta.json()) as T;
}
