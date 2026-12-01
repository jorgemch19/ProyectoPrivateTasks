// Las capturas del README (fase 15D), en español y en inglés.
//
// Los datos son INVENTADOS y se crean aquí, por la API, en el mundo de pruebas
// (nunca se ven tus tareas). El reloj está fijo: para la app siempre es el
// miércoles 18 de noviembre de 2026 a las 10:00, así que las capturas salen
// iguales cada vez que se repiten.
import { devices, expect, test, type APIRequestContext, type Page } from "@playwright/test";

import {
  cambiarLista,
  crearLista,
  crearTarea,
  entrarPorApi,
  type Lista,
  type Tarea,
  vaciarCuenta,
} from "../pruebas/ayudas";

/** La carpeta docs/capturas del proyecto, compartida en compose.e2e.yml. */
const CARPETA = "/capturas";
const AHORA = new Date("2026-11-18T10:00:00+01:00");
const HOY = "2026-11-18";

type Idioma = "es" | "en";

// ---------------------------------------------------------------------------
// Los datos de ejemplo
// ---------------------------------------------------------------------------

type TareaEjemplo = {
  titulo: string;
  fecha?: string;
  hora?: string;
  favorita?: boolean;
  completada?: boolean;
  descripcion?: string;
  subtareas?: string[];
};

type ListaEjemplo = {
  nombre: string;
  icono: string;
  color: string;
  visible?: boolean;
  /** En el orden en que se ven (la app pone la nueva la primera). */
  tareas: TareaEjemplo[];
};

const EJEMPLO: Record<Idioma, ListaEjemplo[]> = {
  es: [
    {
      nombre: "Universidad",
      icono: "graduation-cap",
      color: "morado",
      tareas: [
        { titulo: "Entregar la práctica de Redes", fecha: "2026-11-16" },
        { titulo: "Examen parcial de Física", fecha: "2026-11-20", hora: "09:00", favorita: true },
        { titulo: "Repasar los temas 1 a 4", fecha: HOY },
        { titulo: "Tutoría con la profesora", fecha: "2026-11-25", hora: "12:00" },
        { titulo: "Entregar el trabajo final", fecha: "2026-11-27" },
        { titulo: "Matricularse en el segundo cuatrimestre", completada: true },
      ],
    },
    {
      nombre: "Trabajo",
      icono: "briefcase",
      color: "azul",
      tareas: [
        {
          titulo: "Preparar la presentación del proyecto",
          fecha: "2026-11-19",
          favorita: true,
          descripcion: "Resultados del tercer trimestre y próximos pasos",
          subtareas: ["Recopilar los datos", "Diseñar las diapositivas"],
        },
        { titulo: "Reunión con el equipo", fecha: HOY, hora: "16:30" },
        { titulo: "Revisar el presupuesto", fecha: "2026-11-24" },
        { titulo: "Entregar el informe mensual", fecha: "2026-11-13", completada: true },
        { titulo: "Llamar a la gestoría", fecha: "2026-11-27", hora: "09:30" },
        { titulo: "Responder los correos pendientes" },
      ],
    },
    {
      nombre: "Casa",
      icono: "house",
      color: "verde",
      tareas: [
        { titulo: "Hacer la compra", subtareas: ["Leche", "Pan"] },
        { titulo: "Llamar al fontanero", fecha: HOY },
        { titulo: "Comprar el regalo de Ana", fecha: "2026-11-21", favorita: true },
        { titulo: "Dentista", fecha: "2026-11-27", hora: "10:00" },
        { titulo: "Cena con amigos", fecha: "2026-11-27", hora: "21:00" },
        { titulo: "Pagar la factura de la luz", completada: true },
      ],
    },
    {
      nombre: "Viajes",
      icono: "plane",
      color: "turquesa",
      visible: false,
      tareas: [{ titulo: "Reservar el hotel en Lisboa", fecha: "2026-11-27" }],
    },
  ],
  en: [
    {
      nombre: "University",
      icono: "graduation-cap",
      color: "morado",
      tareas: [
        { titulo: "Hand in the networks assignment", fecha: "2026-11-16" },
        { titulo: "Physics midterm exam", fecha: "2026-11-20", hora: "09:00", favorita: true },
        { titulo: "Review units 1 to 4", fecha: HOY },
        { titulo: "Office hours with the professor", fecha: "2026-11-25", hora: "12:00" },
        { titulo: "Hand in the final project", fecha: "2026-11-27" },
        { titulo: "Enrol for the spring term", completada: true },
      ],
    },
    {
      nombre: "Work",
      icono: "briefcase",
      color: "azul",
      tareas: [
        {
          titulo: "Prepare the project presentation",
          fecha: "2026-11-19",
          favorita: true,
          descripcion: "Third-quarter results and next steps",
          subtareas: ["Gather the data", "Design the slides"],
        },
        { titulo: "Team meeting", fecha: HOY, hora: "16:30" },
        { titulo: "Review the budget", fecha: "2026-11-24" },
        { titulo: "Send the monthly report", fecha: "2026-11-13", completada: true },
        { titulo: "Call the accountant", fecha: "2026-11-27", hora: "09:30" },
        { titulo: "Answer pending emails" },
      ],
    },
    {
      nombre: "Home",
      icono: "house",
      color: "verde",
      tareas: [
        { titulo: "Grocery shopping", subtareas: ["Milk", "Bread"] },
        { titulo: "Call the plumber", fecha: HOY },
        { titulo: "Buy Anna's birthday present", fecha: "2026-11-21", favorita: true },
        { titulo: "Dentist", fecha: "2026-11-27", hora: "10:00" },
        { titulo: "Dinner with friends", fecha: "2026-11-27", hora: "21:00" },
        { titulo: "Pay the electricity bill", completada: true },
      ],
    },
    {
      nombre: "Travel",
      icono: "plane",
      color: "turquesa",
      visible: false,
      tareas: [{ titulo: "Book the hotel in Lisbon", fecha: "2026-11-27" }],
    },
  ],
};

/** Cambia lo que no se puede dar al crear (descripción, favorita). */
async function cambiarTarea(api: APIRequestContext, tarea: Tarea, cambios: object) {
  const respuesta = await api.patch(`/api/tasks/${tarea.id}`, { data: cambios });
  expect(respuesta.ok(), `no se ha podido cambiar «${tarea.titulo}»`).toBeTruthy();
}

/** Borra todo y crea los datos de ejemplo en el idioma pedido. */
async function prepararEjemplo(api: APIRequestContext, idioma: Idioma) {
  await vaciarCuenta(api);
  for (const ejemplo of EJEMPLO[idioma]) {
    const lista: Lista = await crearLista(api, ejemplo.nombre);
    await cambiarLista(api, lista, {
      icono: ejemplo.icono,
      color: ejemplo.color,
      visible: ejemplo.visible ?? true,
    });
    // Al revés: cada tarea nueva aparece la primera.
    for (const datos of [...ejemplo.tareas].reverse()) {
      const tarea = await crearTarea(api, lista, datos.titulo, {
        fecha: datos.fecha,
        hora: datos.hora,
      });
      for (const subtarea of datos.subtareas ?? []) {
        await crearTarea(api, lista, subtarea, { padre: tarea });
      }
      const cambios: Record<string, unknown> = {};
      if (datos.descripcion) cambios.descripcion = datos.descripcion;
      if (datos.favorita) cambios.favorita = true;
      if (datos.completada) cambios.completada = true;
      if (Object.keys(cambios).length > 0) await cambiarTarea(api, tarea, cambios);
    }
  }
}

async function ponerAjustes(api: APIRequestContext, idioma: Idioma, tema: "claro" | "oscuro") {
  const respuesta = await api.patch("/api/settings", {
    data: { idioma, tema, zona_horaria: "Europe/Madrid" },
  });
  expect(respuesta.ok(), "no se han podido cambiar los ajustes").toBeTruthy();
}

// ---------------------------------------------------------------------------
// Sacar las capturas
// ---------------------------------------------------------------------------

/** Espera a que la letra esté cargada y guarda la captura. */
async function capturar(page: Page, nombre: string) {
  await page.evaluate(() => document.fonts.ready);
  // El ratón, fuera: que nada salga con el sombreado de "ratón encima".
  await page.mouse.move(0, 0);
  await page.screenshot({ path: `${CARPETA}/${nombre}.png` });
}

/** Abre la app en `ruta` con el reloj fijo y espera a ver las columnas. */
async function abrir(page: Page, ruta: string, primeraLista: string) {
  await page.clock.setFixedTime(AHORA);
  await page.goto(ruta);
  await expect(page.getByRole("heading", { name: primeraLista }).first()).toBeVisible();
}

for (const idioma of ["es", "en"] as const) {
  const locale = idioma === "es" ? "es-ES" : "en-GB";
  const primeraLista = EJEMPLO[idioma][0].nombre;

  test(`capturas en ${idioma}`, async ({ browser }) => {
    // --- Ordenador (1280 × 800) ---
    const ordenador = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale });
    const page = await ordenador.newPage();
    await entrarPorApi(page.request);
    await prepararEjemplo(page.request, idioma);
    await ponerAjustes(page.request, idioma, "claro");

    // Tareas.
    await abrir(page, "/", primeraLista);
    await capturar(page, `tareas-${idioma}`);

    // Lo mismo con el tema oscuro.
    await ponerAjustes(page.request, idioma, "oscuro");
    await abrir(page, "/", primeraLista);
    await capturar(page, `tareas-oscuro-${idioma}`);
    await ponerAjustes(page.request, idioma, "claro");

    // Calendario con el día de hoy abierto. Cambiar solo lo de detrás de «#»
    // no recarga la página: se recarga para que lea el tema claro.
    await page.goto("/#calendario");
    await page.reload();
    await page.locator('td[aria-current="date"]').getByRole("button").click();
    await expect(page.locator("#panel-dia")).toBeVisible();
    await capturar(page, `calendario-${idioma}`);
    await ordenador.close();

    // --- Móvil (Pixel 7) ---
    const movil = await browser.newContext({
      ...devices["Pixel 7"],
      // Nítida pero sin pesar demasiado (el Pixel 7 real tiene 2,6).
      deviceScaleFactor: 2,
      locale,
    });
    const pagina = await movil.newPage();
    await entrarPorApi(pagina.request);
    await abrir(pagina, "/", primeraLista);
    await capturar(pagina, `movil-${idioma}`);
    await movil.close();
  });
}
