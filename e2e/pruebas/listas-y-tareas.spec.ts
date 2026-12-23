// Recorrido: crear listas y tareas, y editar una tarea desplegada
// (spec, apartado 1 «Listas» y «Tareas», y apartado 5: título vacío).
import { expect, test } from "@playwright/test";

import { columna, crearLista, crearTarea, titulosPendientes, vaciarCuenta } from "./ayudas";

test.beforeEach(async ({ page }) => {
  await vaciarCuenta(page.request);
});

test("crear listas y tareas; siguen ahí al recargar", async ({ page, isMobile }) => {
  await page.goto("/");

  // La primera lista, desde la bienvenida.
  await page.getByLabel("Nombre de la lista").fill("Trabajo");
  await page.getByRole("button", { name: "Crear lista" }).click();
  await expect(columna(page, "Trabajo")).toBeVisible();

  // La segunda, con «Nueva lista» del panel (en el móvil, dentro del menú ☰).
  if (isMobile) {
    await page.getByRole("button", { name: "Abrir el menú" }).click();
  }
  await page.getByRole("button", { name: "Nueva lista" }).click();
  await page.getByLabel("Nombre de la lista").fill("Casa");
  await page.getByRole("button", { name: "Crear", exact: true }).click();
  if (isMobile) {
    await page.getByRole("button", { name: "Cerrar el menú" }).click();
  }
  await expect(columna(page, "Casa")).toBeAttached();

  // Tres tareas en Trabajo. Con orden manual, la nueva sale la primera.
  const anadir = columna(page, "Trabajo").getByLabel("Añadir tarea");
  for (const titulo of ["Preparar examen", "Llamar al banco", "Comprar café"]) {
    await anadir.fill(titulo);
    await anadir.press("Enter");
  }
  const titulos = titulosPendientes(page, "Trabajo");
  await expect(titulos).toHaveText(["Comprar café", "Llamar al banco", "Preparar examen"]);

  // Título vacío (solo espacios): no se crea nada (spec, apartado 5).
  await anadir.fill("   ");
  await anadir.press("Enter");
  await expect(titulos).toHaveCount(3);
  await expect(columna(page, "Trabajo").getByText("3 pendientes")).toBeVisible();

  // Al recargar, todo viene del servidor: sigue igual.
  await page.reload();
  await expect(titulos).toHaveText(["Comprar café", "Llamar al banco", "Preparar examen"]);
  await expect(columna(page, "Casa")).toBeAttached();
});

test("editar una tarea desplegada: título, descripción y fecha", async ({ page }) => {
  const trabajo = await crearLista(page.request, "Trabajo");
  await crearTarea(page.request, trabajo, "Preparar examen");
  await page.goto("/");

  await page.getByRole("button", { name: "Abrir «Preparar examen»" }).click();
  await page.getByLabel("Título").fill("Preparar el examen de física");
  await page.getByLabel("Descripción").fill("Temas 1 a 4");

  // La fecha se elige en la ventana «Fecha y hora» y se guarda al momento.
  await page.getByRole("button", { name: "Añadir fecha" }).click();
  const ventana = page.getByRole("dialog", { name: "Fecha y hora" });
  await ventana.getByRole("button", { name: "Mañana" }).click();
  await expect(ventana).toBeHidden();
  await expect(page.getByRole("button", { name: "Fecha: Mañana" })).toBeVisible();

  // Se guarda sola: plegar no tiene botón de guardar, solo pliega.
  await page.getByRole("button", { name: "Plegar" }).click();
  const fila = page.getByRole("button", { name: "Abrir «Preparar el examen de física»" });
  await expect(fila).toContainText("Temas 1 a 4");
  await expect(fila).toContainText("Mañana");

  // Lo que se ve después de recargar viene del servidor.
  await page.reload();
  await expect(fila).toContainText("Temas 1 a 4");
  await expect(fila).toContainText("Mañana");
});

test("«Mañana» de un toque, descripción sin líneas vacías y plegar al pulsar fuera", async ({
  page,
}) => {
  const trabajo = await crearLista(page.request, "Trabajo");
  await crearTarea(page.request, trabajo, "Preparar examen");
  await page.goto("/");
  const fila = page.getByRole("button", { name: "Abrir «Preparar examen»" });
  const titulo = page.getByLabel("Título");
  await fila.click();

  // Cerrar la ventana de la fecha pulsando su fondo no pliega la tarea.
  await page.getByRole("button", { name: "Añadir fecha" }).click();
  const ventana = page.getByRole("dialog", { name: "Fecha y hora" });
  await expect(ventana).toBeVisible();
  await page.locator(".ventana-fondo").click({ position: { x: 5, y: 5 } });
  await expect(ventana).toBeHidden();
  await expect(titulo).toBeVisible();

  // Con líneas vacías de sobra, el cuadro encoge al salir de él: aun así, el
  // botón de debajo recibe su clic a la primera (aunque el dedo tarde 100 ms).
  await page.getByLabel("Descripción").fill("\n\nTemas 1 a 4\n\nTema 7\n\n\n\n\n\n");
  await page.getByRole("button", { name: "Mañana", exact: true }).click({ delay: 100 });
  await expect(page.getByRole("button", { name: "Fecha: Mañana" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Mañana", exact: true })).toHaveCount(0);
  await expect(page.getByLabel("Descripción")).toHaveValue("Temas 1 a 4\n\nTema 7");

  // Pulsar fuera: en el resumen de la columna.
  await columna(page, "Trabajo").getByText("1 pendiente").click();
  await expect(titulo).toBeHidden();

  await page.reload();
  await expect(fila).toContainText("Mañana");
  await fila.click();
  await expect(page.getByLabel("Descripción")).toHaveValue("Temas 1 a 4\n\nTema 7");
});

test("si se borra el título al editar, vuelve el anterior", async ({ page }) => {
  const trabajo = await crearLista(page.request, "Trabajo");
  await crearTarea(page.request, trabajo, "Preparar examen");
  await page.goto("/");

  await page.getByRole("button", { name: "Abrir «Preparar examen»" }).click();
  const titulo = page.getByLabel("Título");
  await titulo.fill("");
  // Al salir del campo, el título vacío se cambia por el de antes.
  await page.getByLabel("Descripción").click();
  await expect(titulo).toHaveValue("Preparar examen");

  await page.getByRole("button", { name: "Plegar" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Abrir «Preparar examen»" })).toBeVisible();
});
