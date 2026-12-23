// Recorrido: lo propio del móvil (spec, apartado 1 «Móvil»; fase 14 del plan).
// Solo en el proyecto "movil" (una pantalla de 412 px, con dedo).
import { expect, test, type Page } from "@playwright/test";

import { columna, crearLista, crearTarea, irA, vaciarCuenta } from "./ayudas";

test.beforeEach(async ({ page, isMobile }) => {
  test.skip(!isMobile, "solo en el móvil");
  await vaciarCuenta(page.request);
  for (const nombre of ["Trabajo", "Casa", "Universidad"]) {
    await crearLista(page.request, nombre);
  }
});

/**
 * Desliza el dedo de derecha a izquierda por el centro de la pantalla.
 *
 * Playwright solo sabe "tocar" (tap), no arrastrar el dedo. Así que se le
 * habla directamente a Chromium por su protocolo de depuración (CDP), que
 * acepta eventos de dedo uno a uno: apoyar, mover poco a poco y levantar.
 */
async function deslizarALaIzquierda(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const y = 500;
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: 350, y }],
  });
  for (let x = 330; x >= 50; x -= 20) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

/** El título de arriba: la lista que se ve. */
function titulo(page: Page) {
  return page.getByRole("heading", { level: 1 });
}

test("deslizar el dedo cambia de lista", async ({ page }) => {
  await page.goto("/");
  await expect(titulo(page)).toHaveText("Trabajo");
  await expect(page.getByRole("button", { name: "Ir a «Trabajo»" })).toHaveAttribute(
    "aria-current",
    "true",
  );

  await deslizarALaIzquierda(page);

  // La columna "encaja" (scroll-snap) y la cabecera se entera.
  await expect(titulo(page)).toHaveText("Casa");
  await expect(page.getByRole("button", { name: "Ir a «Casa»" })).toHaveAttribute(
    "aria-current",
    "true",
  );
});

test("deslizar no pliega la tarea desplegada; tocar fuera, sí", async ({ page }) => {
  const [trabajo] = await (await page.request.get("/api/lists")).json();
  await crearTarea(page.request, trabajo, "Preparar examen");
  await page.goto("/");
  await page.getByRole("button", { name: "Abrir «Preparar examen»" }).tap();
  const campo = columna(page, "Trabajo").getByLabel("Título");
  await expect(campo).toBeVisible();

  await deslizarALaIzquierda(page);
  await expect(titulo(page)).toHaveText("Casa");
  await expect(campo).toBeAttached();

  await titulo(page).tap();
  await expect(campo).toHaveCount(0);
});

test("los puntos llevan a su lista", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Ir a «Universidad»" }).click();
  await expect(titulo(page)).toHaveText("Universidad");
});

test("el menú ☰: una lista lleva a su columna; Escape lo cierra", async ({ page }) => {
  await page.goto("/");
  const abrir = page.getByRole("button", { name: "Abrir el menú" });
  const menu = page.getByRole("dialog", { name: "Menú" });

  await abrir.click();
  await menu.getByRole("button", { name: "Ir a «Casa»" }).click();
  await expect(menu).toBeHidden();
  await expect(titulo(page)).toHaveText("Casa");

  await abrir.click();
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  // El foco vuelve a ☰: con el teclado o el lector de pantalla no te pierdes.
  await expect(abrir).toBeFocused();
});

test("el día del calendario ocupa toda la pantalla y se cierra", async ({ page }) => {
  await page.goto("/");
  await irA(page, true, "Calendario");

  const numeroHoy = page.locator('td[aria-current="date"]').getByRole("button");
  await numeroHoy.click();
  const dia = page.getByRole("dialog");
  await expect(dia).toBeVisible();

  // A pantalla completa: tan ancho y tan alto como la pantalla.
  const caja = (await dia.boundingBox())!;
  const pantalla = page.viewportSize()!;
  expect(caja.width).toBeCloseTo(pantalla.width, -1);
  expect(caja.height).toBeCloseTo(pantalla.height, -1);

  // Se cierra con la X y el foco vuelve al día.
  await dia.getByRole("button", { name: "Cerrar el día" }).click();
  await expect(dia).toBeHidden();
  await expect(numeroHoy).toBeFocused();
});
