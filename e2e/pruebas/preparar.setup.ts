// Antes de todas las pruebas: iniciar sesión UNA vez y guardar la cookie.
//
// Las pruebas de "escritorio" y "movil" empiezan con esa cookie
// (storageState en playwright.config.ts), así que no tienen que pasar por la
// pantalla de inicio de sesión cada vez.
import { test as preparar } from "@playwright/test";

import { entrarPorApi, SESION_GUARDADA } from "./ayudas";

preparar("iniciar sesión y guardar la cookie", async ({ request }) => {
  await entrarPorApi(request);
  await request.storageState({ path: SESION_GUARDADA });
});
