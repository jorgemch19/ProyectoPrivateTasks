// Recorrido: ordenar tareas y listas arrastrando, y el orden por fecha
// (spec, apartado 1 «Listas» y «Tareas», y apartado 2 «Orden»).
//
// Se arrastra sobre todo con el TECLADO, desde el asa ⠿ (espacio para coger,
// flechas para mover, espacio para soltar): es lo más fiable para un programa
// y usa el mismo código de ordenar que el ratón y el dedo. Hay además una
// prueba con el ratón de verdad. El dedo (pulsación larga y arrastrar) no se
// puede simular de forma fiable: se prueba a mano en el móvil.
import { expect, test, type Locator, type Page } from "@playwright/test";

import { columna, crearLista, crearTarea, titulosPendientes, vaciarCuenta } from "./ayudas";

test.beforeEach(async ({ page }) => {
  await vaciarCuenta(page.request);
});

/**
 * Arrastra con el teclado: foco en el asa, espacio, `pasos` flechas y espacio.
 * Entre tecla y tecla, una pausa breve: dnd-kit mueve las cosas en el
 * siguiente fotograma, no al instante.
 */
async function arrastrarConTeclado(page: Page, asa: Locator, flecha: string, pasos: number) {
  await asa.focus();
  await page.keyboard.press("Space");
  for (let i = 0; i < pasos; i++) {
    await page.waitForTimeout(100);
    await page.keyboard.press(flecha);
  }
  await page.waitForTimeout(100);
  await page.keyboard.press("Space");
}

test("reordenar tareas con el teclado; el orden se guarda", async ({ page }) => {
  const trabajo = await crearLista(page.request, "Trabajo");
  for (const titulo of ["Tercera", "Segunda", "Primera"]) {
    await crearTarea(page.request, trabajo, titulo);
  }
  await page.goto("/");
  const titulos = titulosPendientes(page, "Trabajo");
  await expect(titulos).toHaveText(["Primera", "Segunda", "Tercera"]);

  // «Primera» baja dos puestos: al final.
  await arrastrarConTeclado(
    page,
    page.getByRole("button", { name: "Mover «Primera»" }),
    "ArrowDown",
    2,
  );
  await expect(titulos).toHaveText(["Segunda", "Tercera", "Primera"]);

  await page.reload();
  await expect(titulos).toHaveText(["Segunda", "Tercera", "Primera"]);
});

test("reordenar tareas con el ratón", async ({ page, isMobile }) => {
  test.skip(isMobile, "en el móvil no hay ratón: se arrastra con el dedo (prueba a mano)");
  const trabajo = await crearLista(page.request, "Trabajo");
  for (const titulo of ["Tercera", "Segunda", "Primera"]) {
    await crearTarea(page.request, trabajo, titulo);
  }
  await page.goto("/");
  const titulos = titulosPendientes(page, "Trabajo");
  await expect(titulos).toHaveText(["Primera", "Segunda", "Tercera"]);

  // Se coge «Tercera» por su asa y se suelta encima de «Primera», moviendo
  // el ratón poco a poco (dnd-kit no empieza a arrastrar hasta los 5 px).
  await page.getByRole("button", { name: "Abrir «Tercera»" }).hover();
  const asa = page.getByRole("button", { name: "Mover «Tercera»" });
  const desde = (await asa.boundingBox())!;
  const hasta = (await page.getByRole("button", { name: "Mover «Primera»" }).boundingBox())!;
  await page.mouse.move(desde.x + desde.width / 2, desde.y + desde.height / 2);
  await page.mouse.down();
  await page.mouse.move(hasta.x + hasta.width / 2, hasta.y + hasta.height / 2 - 5, {
    steps: 15,
  });
  await page.mouse.up();

  await expect(titulos).toHaveText(["Tercera", "Primera", "Segunda"]);
  await page.reload();
  await expect(titulos).toHaveText(["Tercera", "Primera", "Segunda"]);
});

test("mover columnas con el teclado (en el móvil no se mueven)", async ({ page, isMobile }) => {
  await crearLista(page.request, "Trabajo");
  await crearLista(page.request, "Casa");
  await page.goto("/");
  // Las columnas son las regiones de la pantalla (cada una, con el nombre de su lista).
  const columnas = page.getByRole("region");
  await expect(columnas).toHaveCount(2);

  if (isMobile) {
    // Decisión 39: en el móvil, deslizar de lado cambia de lista; las
    // columnas no tienen asa.
    await expect(page.getByRole("button", { name: /^Mover la lista/ })).toHaveCount(0);
    return;
  }

  const nombres = () => columnas.evaluateAll((s) => s.map((e) => e.getAttribute("aria-label")));
  expect(await nombres()).toEqual(["Trabajo", "Casa"]);

  await arrastrarConTeclado(
    page,
    page.getByRole("button", { name: "Mover la lista «Casa»" }),
    "ArrowLeft",
    1,
  );
  await expect.poll(nombres).toEqual(["Casa", "Trabajo"]);

  await page.reload();
  await expect(columnas).toHaveCount(2);
  expect(await nombres()).toEqual(["Casa", "Trabajo"]);
});

test("orden por fecha; al arrastrar pasa a manual, con Deshacer", async ({ page }) => {
  const trabajo = await crearLista(page.request, "Trabajo");
  // Fechas lejanas: el resultado no depende del día en que se lance la prueba.
  await crearTarea(page.request, trabajo, "Sin fecha");
  await crearTarea(page.request, trabajo, "Día 20", { fecha: "2030-01-20" });
  await crearTarea(page.request, trabajo, "Día 10 sin hora", { fecha: "2030-01-10" });
  await crearTarea(page.request, trabajo, "Día 10 a las 9", { fecha: "2030-01-10", hora: "09:00" });
  await page.goto("/");
  const titulos = titulosPendientes(page, "Trabajo");
  const trabajoCol = columna(page, "Trabajo");

  // ⇅ → Fecha. Primero por día y hora; en el mismo día, las de todo el día
  // después de las que tienen hora; las que no tienen fecha, al final.
  await page.getByRole("button", { name: "Ordenar las tareas de «Trabajo»" }).click();
  await page.getByRole("menuitemradio", { name: "Fecha" }).click();
  const porFecha = ["Día 10 a las 9", "Día 10 sin hora", "Día 20", "Sin fecha"];
  await expect(titulos).toHaveText(porFecha);
  await expect(trabajoCol.getByText("Por fecha")).toBeVisible();

  // Arrastrar en una lista por fecha: pasa a manual partiendo de lo que se
  // veía, y solo se mueve la tarea arrastrada.
  await arrastrarConTeclado(
    page,
    page.getByRole("button", { name: "Mover «Sin fecha»" }),
    "ArrowUp",
    3,
  );
  await expect(page.getByText("Cambiado a orden manual")).toBeVisible();
  await expect(titulos).toHaveText(["Sin fecha", "Día 10 a las 9", "Día 10 sin hora", "Día 20"]);
  await expect(trabajoCol.getByText("Orden manual")).toBeVisible();

  // Deshacer: vuelve a estar por fecha, como antes.
  await page.getByRole("button", { name: "Deshacer" }).click();
  await page.reload();
  await expect(trabajoCol.getByText("Por fecha")).toBeVisible();
  await expect(titulos).toHaveText(porFecha);
});
