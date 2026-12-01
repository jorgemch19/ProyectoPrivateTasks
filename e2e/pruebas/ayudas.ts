// Ayudas comunes de las pruebas en el navegador real.
import { expect, type APIRequestContext, type Page } from "@playwright/test";

// El usuario de prueba de compose.e2e.yml. Solo existe en el mundo de pruebas.
export const USUARIO = "prueba";
export const CONTRASENA = "prueba-e2e";

/** Dónde se guarda la cookie de la sesión iniciada (ver preparar.setup.ts). */
export const SESION_GUARDADA = ".auth/sesion.json";

/** Para las pruebas que empiezan sin sesión: `test.use({ storageState: SIN_SESION })`. */
export const SIN_SESION = { cookies: [], origins: [] };

/**
 * Inicia sesión por la API, sin pantalla. La cookie se queda en `api`.
 *
 * Sirve tanto el `request` de una prueba como `page.request`, que comparte
 * las cookies con la página.
 */
export async function entrarPorApi(api: APIRequestContext): Promise<void> {
  const respuesta = await api.post("/api/session", {
    data: { usuario: USUARIO, contrasena: CONTRASENA },
  });
  expect(respuesta.status(), "no se ha podido iniciar sesión por la API").toBe(204);
}

/**
 * Deja la cuenta sin listas (y, con ellas, sin tareas), para que cada prueba
 * empiece igual. Usa la API de la propia app: así no hace falta ninguna
 * dirección "solo para pruebas" en el backend.
 */
export async function vaciarCuenta(api: APIRequestContext): Promise<void> {
  const respuesta = await api.get("/api/lists");
  expect(respuesta.ok(), "no se han podido leer las listas").toBeTruthy();
  const listas: { id: string }[] = await respuesta.json();
  for (const lista of listas) {
    const borrada = await api.delete(`/api/lists/${lista.id}`);
    expect(borrada.ok(), `no se ha podido borrar la lista ${lista.id}`).toBeTruthy();
  }
}

// ---------------------------------------------------------------------------
// Preparar datos por la API. Sirve para lo que la prueba NO está probando:
// si una prueba trata de completar tareas, las tareas se crean así, rápido.
// Lo que se prueba se hace siempre por la pantalla.
// ---------------------------------------------------------------------------

export type Lista = { id: string; nombre: string };
export type Tarea = { id: string; titulo: string; lista_id: string };

/** Crea una lista y la devuelve. */
export async function crearLista(api: APIRequestContext, nombre: string): Promise<Lista> {
  const respuesta = await api.post("/api/lists", { data: { nombre } });
  expect(respuesta.status(), `no se ha podido crear la lista «${nombre}»`).toBe(201);
  return respuesta.json();
}

/** Cambia una lista (por ejemplo `{ visible: false }` para ocultarla). */
export async function cambiarLista(
  api: APIRequestContext,
  lista: Lista,
  cambios: Record<string, unknown>,
): Promise<void> {
  const respuesta = await api.patch(`/api/lists/${lista.id}`, { data: cambios });
  expect(respuesta.ok(), `no se ha podido cambiar la lista «${lista.nombre}»`).toBeTruthy();
}

type OpcionesTarea = {
  /** Para crear una subtarea: su tarea padre. */
  padre?: Tarea;
  /** "2026-11-18". */
  fecha?: string;
  /** "09:30". Solo con fecha. */
  hora?: string;
  completada?: boolean;
};

/**
 * Crea una tarea (o una subtarea) y la devuelve. La hora y "completada" no se
 * pueden dar al crear: se cambian justo después, como haría la app.
 */
export async function crearTarea(
  api: APIRequestContext,
  lista: Lista,
  titulo: string,
  { padre, fecha, hora, completada }: OpcionesTarea = {},
): Promise<Tarea> {
  const respuesta = await api.post("/api/tasks", {
    data: { lista_id: lista.id, titulo, tarea_padre_id: padre?.id ?? null, fecha: fecha ?? null },
  });
  expect(respuesta.status(), `no se ha podido crear la tarea «${titulo}»`).toBe(201);
  const tarea: Tarea = await respuesta.json();

  const cambios: Record<string, unknown> = {};
  if (hora) cambios.hora = hora;
  if (completada) cambios.completada = true;
  if (Object.keys(cambios).length > 0) {
    const cambiada = await api.patch(`/api/tasks/${tarea.id}`, { data: cambios });
    expect(cambiada.ok(), `no se ha podido cambiar la tarea «${titulo}»`).toBeTruthy();
  }
  return tarea;
}

// ---------------------------------------------------------------------------
// Encontrar cosas en la pantalla
// ---------------------------------------------------------------------------

/** La columna de una lista: una región (`<section aria-label>`) con su nombre. */
export function columna(page: Page, nombre: string) {
  return page.getByRole("region", { name: nombre, exact: true });
}

/**
 * Los títulos de las tareas principales pendientes de una columna, en el
 * orden en que se ven (sin subtareas ni completadas).
 *
 * La única excepción a "buscar por papel y texto": el ORDEN no tiene nombre
 * accesible, así que se mira la estructura (cada tarea principal es un <li>
 * de la lista de pendientes, que cuelga directamente del cuerpo de la
 * columna; la de «Completadas» va dentro de su propia sección).
 */
export function titulosPendientes(page: Page, nombre: string) {
  return columna(page, nombre).locator(
    ".columna__cuerpo > .columna__tareas > li > .tarea .tarea__titulo",
  );
}

/**
 * Va a otra pantalla con el selector del panel («Tareas», «Calendario»…).
 * En el móvil, el panel está dentro del menú ☰ (que se cierra solo al elegir).
 */
export async function irA(page: Page, isMobile: boolean, pantalla: string): Promise<void> {
  if (isMobile) {
    await page.getByRole("button", { name: "Abrir el menú" }).click();
  }
  await page.getByRole("button", { name: pantalla, exact: true }).click();
}

/** Rellena la pantalla de inicio de sesión y pulsa Entrar. */
export async function entrarPorPantalla(
  page: Page,
  contrasena: string = CONTRASENA,
): Promise<void> {
  await page.getByLabel("Usuario").fill(USUARIO);
  await page.getByLabel("Contraseña").fill(contrasena);
  await page.getByRole("button", { name: "Entrar" }).click();
}
