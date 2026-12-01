// Recorrido: «Qué pasa cuando algo falla» (spec, apartado 5), en un navegador
// real. Vitest ya prueba cada caso con piezas sueltas; aquí se comprueba con
// la app de producción entera: service worker, copia en IndexedDB, Caddy…
//
// Para provocar los fallos, Playwright puede:
// - INTERCEPTAR peticiones (`page.route`): contestar él en lugar del servidor,
//   por ejemplo con un error 500, como si el servidor fallara.
// - CORTAR LA RED (`context.setOffline`): como el modo avión.
import { expect, test, type Page } from "@playwright/test";

import {
  crearLista,
  crearTarea,
  entrarPorApi,
  entrarPorPantalla,
  SIN_SESION,
  titulosPendientes,
  vaciarCuenta,
} from "./ayudas";

test.beforeEach(async ({ playwright, baseURL }) => {
  // Con una sesión aparte, que se cierra al acabar: la prueba de la sesión
  // caducada empieza sin cookie y no podría vaciar la cuenta con la suya.
  const api = await playwright.request.newContext({ baseURL });
  await entrarPorApi(api);
  await vaciarCuenta(api);
  await api.delete("/api/session");
  await api.dispose();
});

test("no se puede guardar un cambio: se deshace en pantalla y avisa con Reintentar", async ({
  page,
}) => {
  const trabajo = await crearLista(page.request, "Trabajo");
  await crearTarea(page.request, trabajo, "Llamar al banco");
  await page.goto("/");

  // Cualquier cambio de una tarea (PATCH) recibe un error del servidor.
  await page.route("**/api/tasks/*", (ruta) =>
    ruta.request().method() === "PATCH"
      ? ruta.fulfill({ status: 500, json: { detail: "fallo de prueba" } })
      : ruta.continue(),
  );
  await page.getByRole("checkbox", { name: "Marcar «Llamar al banco» como hecha" }).click();

  const aviso = page.getByRole("alert");
  await expect(aviso).toContainText("No se ha podido guardar el cambio");
  // El cambio se deshace en pantalla: sigue pendiente.
  await expect(titulosPendientes(page, "Trabajo")).toHaveText(["Llamar al banco"]);
  await expect(
    page.getByRole("checkbox", { name: "Marcar «Llamar al banco» como hecha" }),
  ).not.toBeChecked();

  // El servidor se recupera: Reintentar lo vuelve a enviar.
  await page.unroute("**/api/tasks/*");
  await aviso.getByRole("button", { name: "Reintentar" }).click();
  await expect(page.getByRole("button", { name: "Completadas (1)" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Completadas (1)" })).toBeVisible();
});

test("deshacer cuando la tarea ya ha cambiado: no se deshace y un aviso lo explica", async ({
  page,
}) => {
  const trabajo = await crearLista(page.request, "Trabajo");
  const tarea = await crearTarea(page.request, trabajo, "Llamar al banco");
  await page.goto("/");

  await page.getByRole("checkbox", { name: "Marcar «Llamar al banco» como hecha" }).click();
  await expect(page.getByText("Tarea completada")).toBeVisible();

  // Mientras tanto, la tarea cambia desde otro sitio (otro dispositivo).
  const cambio = await page.request.patch(`/api/tasks/${tarea.id}`, {
    data: { titulo: "Llamar al banco hoy" },
  });
  expect(cambio.ok()).toBeTruthy();

  await page.getByRole("button", { name: "Deshacer" }).click();
  await expect(page.getByText("No se ha podido deshacer: ha cambiado desde entonces")).toBeVisible();
  // No se ha deshecho nada: sigue completada.
  await page.reload();
  await expect(titulosPendientes(page, "Trabajo")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Completadas (1)" })).toBeVisible();
});

test.describe("sesión caducada", () => {
  // Esta prueba entra por la pantalla con una sesión SUYA, para poder
  // cerrarla sin tocar la cookie guardada que usan las demás.
  test.use({ storageState: SIN_SESION });

  test("vuelve al inicio de sesión con su aviso y, al entrar, a donde estaba", async ({
    page,
    playwright,
    baseURL,
  }) => {
    await page.goto("/");
    await entrarPorPantalla(page);
    // Hasta que no se ve la app, el navegador aún no tiene la cookie.
    await expect(
      page.getByRole("heading", { name: "Te damos la bienvenida a Private Tasks" }),
    ).toBeVisible();
    const trabajo = await crearLista(page.request, "Trabajo");
    await crearTarea(page.request, trabajo, "Llamar al banco");
    const tareas = await (await page.request.get(`/api/lists/${trabajo.id}/tasks`)).json();
    await page.request.patch(`/api/tasks/${tareas[0].id}`, { data: { favorita: true } });

    // Estoy en Favoritas. Cambiar solo lo de detrás de «#» no recarga la
    // página, y la lista se ha creado por detrás: se recarga para verla.
    await page.goto("/#favoritas");
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Favoritas" })).toBeVisible();

    // Desde otro dispositivo, alguien cierra esta sesión: en el servidor ya no
    // vale, aunque el navegador siga teniendo su cookie (como si caducara).
    const dispositivos = await (await page.request.get("/api/sessions")).json();
    const esta = dispositivos.find((d: { actual: boolean }) => d.actual);
    const otro = await playwright.request.newContext({ baseURL });
    await entrarPorApi(otro);
    expect((await otro.delete(`/api/sessions/${esta.id}`)).ok()).toBeTruthy();
    await otro.dispose();

    // La siguiente petición de la app (quitar la estrella) recibe un 401.
    await page.getByRole("button", { name: "Marcar «Llamar al banco» como favorita" }).click();
    await expect(page.getByRole("status")).toHaveText(
      "Tu sesión ha caducado. Vuelve a entrar para seguir donde estabas.",
    );

    // Al entrar, de vuelta en Favoritas, y sin haber perdido nada.
    await entrarPorPantalla(page);
    await expect(page.getByRole("heading", { level: 1, name: "Favoritas" })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Abrir «Llamar al banco», de la lista «Trabajo»" }),
    ).toBeVisible();
  });
});

/**
 * ¿Ya está la copia de las tareas en IndexedDB, y con `texto` dentro?
 * (La app la guarda como mucho una vez por segundo; idb-keyval usa la base
 * "keyval-store" y la clave CLAVE_COPIA de api/persistencia.ts.)
 */
function copiaGuardadaCon(page: Page, texto: string) {
  return page.evaluate(
    (buscado) =>
      new Promise<boolean>((responder) => {
        const abrir = indexedDB.open("keyval-store");
        abrir.onerror = () => responder(false);
        abrir.onsuccess = () => {
          try {
            const leer = abrir.result
              .transaction("keyval")
              .objectStore("keyval")
              .get("private-tasks.copia");
            leer.onsuccess = () =>
              responder(typeof leer.result === "string" && leer.result.includes(buscado));
            leer.onerror = () => responder(false);
          } catch {
            responder(false); // la base aún no tiene su almacén
          }
        };
      }),
    texto,
  );
}

test("sin conexión: tareas en solo lectura con aviso, también al abrir la app sin red", async ({
  page,
  context,
}) => {
  const trabajo = await crearLista(page.request, "Trabajo");
  await crearTarea(page.request, trabajo, "Llamar al banco");
  await page.goto("/");
  await expect(titulosPendientes(page, "Trabajo")).toHaveText(["Llamar al banco"]);

  // Antes de quitar la red: el service worker instalado (guarda la app) y la
  // copia de los datos en IndexedDB (guarda las tareas).
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => copiaGuardadaCon(page, "Llamar al banco")).toBe(true);

  // Modo avión.
  await context.setOffline(true);
  const aviso = page.getByText("Sin conexión · Solo puedes ver tus tareas");
  await expect(aviso).toBeVisible();
  // Solo lectura: no se puede añadir ni completar.
  await expect(page.getByLabel("Añadir tarea")).toHaveCount(0);
  await expect(
    page.getByRole("checkbox", { name: "Marcar «Llamar al banco» como hecha" }),
  ).toBeDisabled();

  // Abrir la app sin red: la app sale del service worker y las tareas, de la copia.
  await page.reload();
  await expect(titulosPendientes(page, "Trabajo")).toHaveText(["Llamar al banco"]);
  await expect(aviso).toBeVisible();

  // Vuelve la red: el aviso se va solo y se puede editar otra vez.
  await context.setOffline(false);
  await expect(aviso).toBeHidden();
  await expect(page.getByLabel("Añadir tarea")).toBeVisible();
});

test("servidor inaccesible y nada guardado: pantalla completa con Reintentar", async ({
  page,
}) => {
  // Cada prueba empieza con un navegador limpio: no hay copia en IndexedDB.
  // La puerta (Caddy) contesta 503: «detrás de mí no hay nadie».
  await page.route("**/api/**", (ruta) => ruta.fulfill({ status: 503, body: "" }));
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "No se puede conectar con el servidor" }),
  ).toBeVisible();

  // El servidor vuelve: Reintentar entra en la app.
  await page.unroute("**/api/**");
  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(
    page.getByRole("heading", { name: "Te damos la bienvenida a Private Tasks" }),
  ).toBeVisible();
});
