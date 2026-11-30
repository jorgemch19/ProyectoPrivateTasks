// Función común para hablar con el backend.
// Todas las direcciones empiezan por /api (Vite las reenvía al backend).
import { apuntarRespuesta } from "./conexion";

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

// Quién debe enterarse si la sesión caduca (lo registra App.tsx).
let avisarSesionCaducada: (() => void) | null = null;

/**
 * Registra la función que se llama cuando el backend responde 401
 * (sesión caducada o cerrada desde otro sitio).
 * Devuelve otra función para quitar el registro.
 */
export function alCaducarSesion(funcion: () => void): () => void {
  avisarSesionCaducada = funcion;
  return () => {
    if (avisarSesionCaducada === funcion) {
      avisarSesionCaducada = null;
    }
  };
}

export async function peticion<T>(
  metodo: Metodo,
  ruta: string,
  cuerpo?: unknown,
): Promise<T> {
  // La cookie de sesión viaja sola: el navegador la añade en cada petición.
  let respuesta: Response;
  try {
    respuesta = await fetch(`/api${ruta}`, {
      method: metodo,
      headers:
        cuerpo === undefined ? undefined : { "Content-Type": "application/json" },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
  } catch (error) {
    // Fase 14D: fetch solo falla así si no llegó al servidor (sin red, o el
    // servidor no está). La app pasa a "sin conexión" (api/conexion.ts).
    apuntarRespuesta(null);
    throw error;
  }
  // Llegó: con conexión, salvo que la puerta diga que el backend no está.
  apuntarRespuesta(respuesta.status);

  if (!respuesta.ok) {
    // 401 = "no tienes sesión". En /session es lo normal (aún no has entrado
    // o la contraseña está mal) y lo gestiona quien llama. En cualquier otra
    // dirección significa que la sesión ha caducado.
    if (respuesta.status === 401 && ruta !== "/session") {
      avisarSesionCaducada?.();
    }
    throw new ErrorApi(respuesta.status, `${metodo} ${ruta} → ${respuesta.status}`);
  }
  // 204 = "hecho, sin nada que devolver" (por ejemplo, al eliminar).
  if (respuesta.status === 204) {
    return undefined as T;
  }
  return (await respuesta.json()) as T;
}
