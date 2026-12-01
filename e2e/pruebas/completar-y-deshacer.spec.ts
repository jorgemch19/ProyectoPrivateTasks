// Recorrido: completar, eliminar, mover y borrar una lista, y deshacer cada
// cosa (spec, apartado 1 «Tareas», apartado 2 «Reglas» y fase 6 del plan).
import { expect, test } from "@playwright/test";

import { columna, crearLista, crearTarea, titulosPendientes, vaciarCuenta } from "./ayudas";

test.beforeEach(async ({ page }) => {
  await vaciarCuenta(page.request);
});

test("completar una tarea con subtareas y deshacer", async ({ page }) => {
  const trabajo = await crearLista(page.request, "Trabajo");
  const examen = await crearTarea(page.request, trabajo, "Preparar examen");
  await crearTarea(page.request, trabajo, "Tema 1", { padre: examen });
  await crearTarea(page.request, trabajo, "Tema 2", { padre: examen });
  await crearTarea(page.request, trabajo, "Llamar al banco");
  await page.goto("/");

  await page.getByRole("checkbox", { name: "Marcar «Preparar examen» como hecha" }).click();

  // La tarea y sus subtareas pasan a «Completadas (1)» (solo cuenta el primer nivel).
  await expect(titulosPendientes(page, "Trabajo")).toHaveText(["Llamar al banco"]);
  await page.getByRole("button", { name: "Completadas (1)" }).click();
  await expect(page.getByRole("checkbox", { name: "Marcar «Tema 1» como pendiente" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Marcar «Tema 2» como pendiente" })).toBeVisible();

  // Deshacer: todo vuelve a como estaba, también en el servidor.
  await expect(page.getByText("Tarea completada")).toBeVisible();
  await page.getByRole("button", { name: "Deshacer" }).click();
  await expect(page.getByRole("button", { name: /^Completadas/ })).toBeHidden();
  await page.reload();
  await expect(titulosPendientes(page, "Trabajo")).toHaveText([
    "Llamar al banco",
    "Preparar examen",
  ]);
  await expect(page.getByRole("checkbox", { name: "Marcar «Tema 1» como hecha" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Marcar «Tema 2» como hecha" })).toBeVisible();
});

test("eliminar una tarea y deshacer", async ({ page }) => {
  const trabajo = await crearLista(page.request, "Trabajo");
  await crearTarea(page.request, trabajo, "Preparar examen");
  await crearTarea(page.request, trabajo, "Llamar al banco");
  await page.goto("/");

  await page.getByRole("button", { name: "Más opciones de «Llamar al banco»" }).click();
  await page.getByRole("menuitem", { name: "Eliminar" }).click();

  await expect(page.getByText("Tarea eliminada")).toBeVisible();
  await expect(titulosPendientes(page, "Trabajo")).toHaveText(["Preparar examen"]);

  await page.getByRole("button", { name: "Deshacer" }).click();
  await page.reload();
  await expect(titulosPendientes(page, "Trabajo")).toHaveText([
    "Llamar al banco",
    "Preparar examen",
  ]);
});

test("mover una tarea con su subtarea a otra lista y deshacer", async ({ page }) => {
  const trabajo = await crearLista(page.request, "Trabajo");
  await crearLista(page.request, "Casa");
  const compra = await crearTarea(page.request, trabajo, "Hacer la compra");
  await crearTarea(page.request, trabajo, "Leche", { padre: compra });
  await page.goto("/");

  await page.getByRole("button", { name: "Más opciones de «Hacer la compra»" }).click();
  await page.getByRole("menuitem", { name: "Casa" }).click();

  // La subtarea va con su tarea (spec, apartado 2).
  await expect(page.getByText("Tarea movida a «Casa»")).toBeVisible();
  await expect(titulosPendientes(page, "Trabajo")).toHaveCount(0);
  await expect(titulosPendientes(page, "Casa")).toHaveText(["Hacer la compra"]);
  await expect(
    columna(page, "Casa").getByRole("checkbox", { name: "Marcar «Leche» como hecha" }),
  ).toBeAttached();

  await page.getByRole("button", { name: "Deshacer" }).click();
  await page.reload();
  await expect(titulosPendientes(page, "Trabajo")).toHaveText(["Hacer la compra"]);
  await expect(
    columna(page, "Trabajo").getByRole("checkbox", { name: "Marcar «Leche» como hecha" }),
  ).toBeAttached();
  await expect(titulosPendientes(page, "Casa")).toHaveCount(0);
});

test("borrar una lista con tareas, tras confirmar, y deshacer", async ({ page }) => {
  const trabajo = await crearLista(page.request, "Trabajo");
  await crearTarea(page.request, trabajo, "Preparar examen");
  await crearTarea(page.request, trabajo, "Llamar al banco");
  await page.goto("/");

  await page.getByRole("button", { name: "Opciones de la lista «Trabajo»" }).click();
  await page.getByRole("menuitem", { name: "Eliminar lista" }).click();

  // La confirmación dice cuántas tareas se van con ella. Es un "alertdialog":
  // una ventana que pide confirmar algo serio (no un "dialog" cualquiera).
  const confirmacion = page.getByRole("alertdialog", { name: "¿Eliminar «Trabajo»?" });
  await expect(confirmacion).toContainText("También se eliminarán sus 2 tareas.");
  await confirmacion.getByRole("button", { name: "Eliminar" }).click();

  await expect(page.getByText("Lista «Trabajo» eliminada")).toBeVisible();
  await expect(columna(page, "Trabajo")).toHaveCount(0);

  await page.getByRole("button", { name: "Deshacer" }).click();
  await page.reload();
  await expect(titulosPendientes(page, "Trabajo")).toHaveText([
    "Llamar al banco",
    "Preparar examen",
  ]);
});

test("el aviso con Deshacer se va solo a los 5 segundos", async ({ page }) => {
  // RELOJ FALSO: la página cree que pasa el tiempo cuando la prueba lo dice.
  // Así se comprueban los 5 segundos sin esperarlos de verdad, y sin que un
  // ordenador lento cambie el resultado.
  await page.clock.install();
  const trabajo = await crearLista(page.request, "Trabajo");
  await crearTarea(page.request, trabajo, "Preparar examen");
  await page.goto("/");

  await page.getByRole("checkbox", { name: "Marcar «Preparar examen» como hecha" }).click();
  const aviso = page.getByText("Tarea completada");
  await expect(aviso).toBeVisible();

  await page.clock.fastForward(4000);
  await expect(aviso).toBeVisible(); // a los 4 s sigue ahí…
  await page.clock.fastForward(1500);
  await expect(aviso).toBeHidden(); // …y a los 5,5 s ya no
  // Y la tarea sigue completada: el aviso se fue sin deshacer nada.
  await expect(page.getByRole("button", { name: "Completadas (1)" })).toBeVisible();
});
