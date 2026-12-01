// Recorrido: iniciar y cerrar sesión (spec, apartados 1 «Acceso» y 5).
//
// Las cosas de la pantalla se buscan por su papel y su texto, como las
// encontraría una persona o un lector de pantalla, no por clases de CSS.
import { expect, test } from "@playwright/test";

import { entrarPorApi, entrarPorPantalla, SIN_SESION, vaciarCuenta } from "./ayudas";

test.describe("sin sesión", () => {
  // Estas pruebas empiezan SIN la cookie guardada: ven la pantalla de inicio.
  test.use({ storageState: SIN_SESION });

  test("contraseña incorrecta: avisa sin decir cuál de los dos está mal", async ({ page }) => {
    // Cuenta para el bloqueo por intentos (5 fallos en un minuto). Cada pasada
    // completa falla 2 veces (escritorio y móvil): no lances las pruebas más
    // de dos veces en el mismo minuto sin "down -v" entre medias.
    await page.goto("/");
    await entrarPorPantalla(page, "no-es-la-contrasena");

    await expect(page.getByRole("alert")).toHaveText("Usuario o contraseña incorrectos");
    // La contraseña se vacía para volver a escribirla.
    await expect(page.getByLabel("Contraseña")).toHaveValue("");
  });

  test("entrar con la cuenta vacía lleva a la bienvenida", async ({ page, request }) => {
    await entrarPorApi(request);
    await vaciarCuenta(request);

    await page.goto("/");
    await entrarPorPantalla(page);

    await expect(
      page.getByRole("heading", { name: "Te damos la bienvenida a Private Tasks" }),
    ).toBeVisible();
  });

  test("cerrar sesión vuelve al inicio y ya no se ven las tareas", async ({ page, isMobile }) => {
    await page.goto("/");
    await entrarPorPantalla(page);
    await expect(page.getByRole("button", { name: "Entrar" })).toBeHidden();

    // En el móvil, «Cerrar sesión» está dentro del menú ☰.
    if (isMobile) {
      await page.getByRole("button", { name: "Abrir el menú" }).click();
    }
    await page.getByRole("button", { name: "Cerrar sesión" }).click();

    await expect(page.getByText("Inicia sesión para ver tus tareas")).toBeVisible();
    // Al recargar, sigue fuera…
    await page.reload();
    await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible();
    // …y el servidor tampoco da las listas sin sesión.
    const listas = await page.request.get("/api/lists");
    expect(listas.status()).toBe(401);
  });
});

test("con la sesión guardada se entra directamente", async ({ page }) => {
  await vaciarCuenta(page.request);

  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "Te damos la bienvenida a Private Tasks" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Entrar" })).toBeHidden();
});
