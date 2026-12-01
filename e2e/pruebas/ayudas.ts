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

/** Rellena la pantalla de inicio de sesión y pulsa Entrar. */
export async function entrarPorPantalla(
  page: Page,
  contrasena: string = CONTRASENA,
): Promise<void> {
  await page.getByLabel("Usuario").fill(USUARIO);
  await page.getByLabel("Contraseña").fill(contrasena);
  await page.getByRole("button", { name: "Entrar" }).click();
}
