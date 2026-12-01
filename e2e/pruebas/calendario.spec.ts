// Recorrido: el calendario (spec, apartado 1 «Calendario»).
//
// RELOJ FIJO: para la página, siempre es el miércoles 18 de noviembre de 2026
// a las 8:00 (en Madrid). Así «hoy», el mes que se ve y qué está vencido no
// dependen del día en que se lancen las pruebas. (El servidor no lo nota: las
// fechas de las tareas se guardan tal cual, como texto.)
import { expect, test, type Page } from "@playwright/test";

import {
  cambiarLista,
  columna,
  crearLista,
  crearTarea,
  irA,
  vaciarCuenta,
} from "./ayudas";

const HOY = "2026-11-18";
const NOMBRE_HOY = "miércoles, 18 de noviembre de 2026";

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-11-18T08:00:00+01:00"));
  await vaciarCuenta(page.request);

  const universidad = await crearLista(page.request, "Universidad");
  const casa = await crearLista(page.request, "Casa");
  const oculta = await crearLista(page.request, "Oculta");
  await cambiarLista(page.request, oculta, { visible: false });

  // Tres para hoy, con y sin hora (creadas en desorden a propósito).
  await crearTarea(page.request, universidad, "Entregar práctica", { fecha: HOY });
  await crearTarea(page.request, universidad, "Reunión", { fecha: HOY, hora: "16:30" });
  await crearTarea(page.request, universidad, "Examen parcial", { fecha: HOY, hora: "09:00" });
  // Otra semana del mismo mes.
  await crearTarea(page.request, casa, "Dentista", { fecha: "2026-11-25" });
  // Estas dos NO salen: completada, y de una lista oculta.
  await crearTarea(page.request, casa, "Ya hecha", { fecha: HOY, completada: true });
  await crearTarea(page.request, oculta, "De lista oculta", { fecha: HOY });
});

/** La casilla de un día en la rejilla (la que contiene el botón de ese día). */
function casilla(page: Page, nombreDia: string) {
  return page
    .getByRole("cell")
    .filter({ has: page.getByRole("button", { name: nombreDia, exact: true }) });
}

test("el mes: hoy resaltado y solo las pendientes de listas visibles", async ({
  page,
  isMobile,
}) => {
  await page.goto("/");
  await irA(page, isMobile, "Calendario");

  await expect(page.getByRole("table", { name: "noviembre de 2026" })).toBeVisible();
  // Hoy, resaltado (aria-current="date": también lo oye el lector de pantalla).
  await expect(page.locator('td[aria-current="date"]')).toHaveCount(1);
  await expect(casilla(page, NOMBRE_HOY)).toHaveAttribute("aria-current", "date");

  const hoy = casilla(page, NOMBRE_HOY);
  if (isMobile) {
    // En el móvil no caben etiquetas con texto: iconos de colores y «+3».
    await expect(hoy).toContainText("3 tareas más: Examen parcial, Reunión, Entregar práctica");
  } else {
    // Por hora; las de todo el día, al final.
    await expect(hoy.getByRole("listitem")).toHaveText([
      /^9:00 Examen parcial/,
      /^16:30 Reunión/,
      // Sin hora, el texto empieza por el espacio que separa hora y título
      // (no se ve en pantalla).
      /^\s*Entregar práctica/,
    ]);
  }
  await expect(casilla(page, "miércoles, 25 de noviembre de 2026")).toContainText("Dentista");

  const rejilla = page.getByRole("table");
  await expect(rejilla).not.toContainText("Ya hecha");
  await expect(rejilla).not.toContainText("De lista oculta");
});

test("la semana: solo los días de esta semana", async ({ page, isMobile }) => {
  await page.goto("/");
  await irA(page, isMobile, "Calendario");

  await page.getByRole("button", { name: "Semana" }).click();
  const semana = page.getByRole("table");
  await expect(semana).toContainText("Examen parcial");
  await expect(semana).not.toContainText("Dentista"); // es de la semana siguiente

  await page.getByRole("button", { name: "Semana siguiente" }).click();
  await expect(semana).toContainText("Dentista");
  await expect(semana).not.toContainText("Examen parcial");
});

test("abrir un día y crear una tarea desde él", async ({ page, isMobile }) => {
  await page.goto("/");
  await irA(page, isMobile, "Calendario");

  await page.getByRole("button", { name: NOMBRE_HOY, exact: true }).click();
  // En el ordenador, un panel a la derecha; en el móvil, a pantalla completa
  // y como ventana (decisión 27 y fase 14B).
  const dia = page.getByRole(isMobile ? "dialog" : "complementary", {
    name: "Miércoles, 18 de noviembre",
  });
  await expect(dia).toBeVisible();
  await expect(dia.getByText("3 tareas")).toBeVisible();
  await expect(dia.locator(".tarea__titulo")).toHaveText([
    "Examen parcial",
    "Reunión",
    "Entregar práctica",
  ]);

  // Nueva tarea para este día, eligiendo la lista.
  await dia.getByLabel("Nueva tarea para este día").fill("Comprar regalo");
  // exact: sin él, «Lista» también encajaría con «… de la lista «Universidad»».
  await dia.getByLabel("Lista", { exact: true }).selectOption({ label: "Casa" });
  await dia.getByRole("button", { name: "Añadir" }).click();
  await expect(dia.getByText("4 tareas")).toBeVisible();
  // Sin hora: va al final.
  await expect(dia.locator(".tarea__titulo").last()).toHaveText("Comprar regalo");

  // Y está en su lista, con la fecha de hoy.
  if (isMobile) {
    await dia.getByRole("button", { name: "Cerrar el día" }).click();
  }
  await irA(page, isMobile, "Tareas");
  await expect(
    columna(page, "Casa").getByRole("button", { name: "Abrir «Comprar regalo»" }),
  ).toContainText("Hoy");
});
